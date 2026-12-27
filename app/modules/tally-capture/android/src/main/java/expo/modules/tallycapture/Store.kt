package expo.modules.tallycapture

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject
import java.util.UUID

/**
 * On-device transaction ledger (SharedPreferences, JSON). The listener service and the JS app both go
 * through here, so a payment captured while the app is closed is waiting in the Inbox when it opens.
 * Only structured fields are stored (never the raw notification text).
 */
object Store {
  private const val PREFS = "tally"
  private const val KEY = "txns"
  // Balances are derived from the ledger, so dropping old rows makes them drift. At ~8 payments a day this is years of headroom.
  private const val MAX = 20000

  @Volatile var onChange: (() -> Unit)? = null

  private fun prefs(c: Context) = c.applicationContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

  /** Off = the notification listener ignores everything (payments are then added by hand). On by default. */
  fun tracking(c: Context): Boolean = prefs(c).getBoolean("track", true)
  fun setTracking(c: Context, on: Boolean) { prefs(c).edit().putBoolean("track", on).apply() }
  /** An always-there notification whose tap opens the Add sheet. Off until the user asks for it. */
  fun quickAdd(c: Context): Boolean = prefs(c).getBoolean("quickadd", false)
  fun setQuickAdd(c: Context, on: Boolean) { prefs(c).edit().putBoolean("quickadd", on).apply() }

  @Synchronized fun json(c: Context): String = prefs(c).getString(KEY, "[]") ?: "[]"

  private fun read(c: Context) = JSONArray(json(c))

  private fun write(c: Context, a: JSONArray) {
    // keep the newest MAX rows (see MAX)
    val out = if (a.length() > MAX) JSONArray((a.length() - MAX until a.length()).map { a.get(it) }) else a
    prefs(c).edit().putString(KEY, out.toString()).apply()
  }

  /**
   * The same debit can arrive from several places (GPay push, bank push, bank SMS): keep one.
   * Two payments are only "the same" when the evidence says so, never just because the amounts match:
   * equal refs; or an identical re-post from one app within 30 s; or a UPI-app alert plus a bank alert within 30 min;
   * or two bank alerts within 2 min. Differing refs always mean two payments.
   */
  fun isDuplicate(existing: JSONArray, n: Parsed): Boolean {
    for (i in existing.length() - 1 downTo 0) {
      val e = existing.optJSONObject(i) ?: continue
      if (e.optString("source") != "notif") continue
      val gap = Math.abs(e.optLong("ts", 0L) - n.ts)
      val eref = e.optString("ref").takeIf { it.isNotEmpty() }
      if (n.ref != null && eref != null) { if (n.ref == eref && gap <= 6 * 3_600_000L) return true else continue }
      if (e.optDouble("amount", Double.NaN) != n.amount) continue
      val ea = e.optString("app")
      val limit = when {
        ea == n.app -> if (n.app == "Bank") 2 * 60_000L else 30_000L
        (ea == "Bank") != (n.app == "Bank") -> 30 * 60_000L
        else -> 0L
      }
      if (gap <= limit) return true
    }
    return false
  }

  @Synchronized fun addCaptured(c: Context, n: Parsed): JSONObject? {
    val all = read(c)
    if (isDuplicate(all, n)) return null
    val t = JSONObject()
      .put("id", UUID.randomUUID().toString()).put("amount", n.amount).put("merchant", n.merchant)
      .put("app", n.app).put("ts", n.ts).put("source", "notif").put("tag", JSONObject.NULL)
    n.ref?.let { t.put("ref", it) }
    all.put(t); write(c, all)
    changed(c)
    return t
  }

  @Synchronized fun addManual(c: Context, amount: Double, tag: String, merchant: String, account: String?, share: Double, group: String?, note: String?, ts: Long = 0L): JSONObject {
    val all = read(c)
    val t = JSONObject()
      .put("id", UUID.randomUUID().toString()).put("amount", amount).put("merchant", merchant)
      .put("app", "Manual").put("ts", if (ts > 0) ts else System.currentTimeMillis()).put("source", "manual").put("tag", tag)
      .put("account", account ?: JSONObject.NULL).put("share", share)
      .put("group", group ?: JSONObject.NULL).put("note", note ?: JSONObject.NULL)
    all.put(t); write(c, all)
    changed(c)
    return t
  }

  /** Completes a payment: category, which account paid, and my share (< amount for a group bill). */
  @Synchronized fun classify(c: Context, id: String, tag: String, account: String?, share: Double, group: String?, note: String?): Boolean {
    val all = read(c)
    for (i in 0 until all.length()) {
      val t = all.optJSONObject(i) ?: continue
      if (t.optString("id") == id) {
        t.remove("parts")
        t.put("tag", tag).put("account", account ?: JSONObject.NULL)
          .put("share", share.coerceIn(0.0, t.optDouble("amount", share)))
          .put("group", group?.takeIf { it.isNotBlank() } ?: JSONObject.NULL).put("note", note?.takeIf { it.isNotBlank() } ?: JSONObject.NULL)
        write(c, all); Notifier.cancel(c, id); changed(c); return true
      }
    }
    return false
  }

  /**
   * A bill split across categories, cleaned: at least two lines, each with a category and a positive amount, adding up to the
   * payment (within a paisa). Null when it isn't a valid split.
   */
  fun cleanParts(parts: JSONArray?, amount: Double): JSONArray? {
    if (parts == null || parts.length() < 2 || parts.length() > 8) return null
    val out = JSONArray()
    var sum = 0.0
    for (i in 0 until parts.length()) {
      val p = parts.optJSONObject(i) ?: return null
      val tag = p.optString("tag", "").takeIf { it.isNotBlank() } ?: return null
      val a = p.optDouble("amount", Double.NaN)
      if (!a.isFinite() || a <= 0.0) return null
      sum += a
      out.put(JSONObject().put("tag", tag).put("amount", a))
    }
    return if (Math.abs(sum - amount) <= 0.011) out else null
  }

  /** Splits one payment across categories (or clears the split with null). The main `tag` becomes the biggest line, so anything that reads one category still works. */
  @Synchronized fun setParts(c: Context, id: String, json: String?): Boolean {
    val all = read(c)
    for (i in 0 until all.length()) {
      val t = all.optJSONObject(i) ?: continue
      if (t.optString("id") != id) continue
      val parts = cleanParts(json?.let { runCatching { JSONArray(it) }.getOrNull() }, t.optDouble("amount", 0.0))
      if (parts == null) { t.remove("parts"); write(c, all); changed(c); return json == null }
      var best = parts.getJSONObject(0)
      for (k in 1 until parts.length()) if (parts.getJSONObject(k).getDouble("amount") > best.getDouble("amount")) best = parts.getJSONObject(k)
      t.put("parts", parts).put("tag", best.getString("tag"))
      write(c, all); changed(c); return true
    }
    return false
  }

  /** Sets refund / settled / to (where a transfer went) / merchant (the title) / ts (the date it happened, never in the future) on one payment: the fields that can change after tagging. */
  @Synchronized fun patch(c: Context, id: String, json: String): Boolean {
    val p = JSONObject(json)
    val all = read(c)
    for (i in 0 until all.length()) {
      val t = all.optJSONObject(i) ?: continue
      if (t.optString("id") == id) {
        if (p.has("refund")) t.put("refund", p.getDouble("refund").coerceIn(0.0, t.optDouble("amount", 0.0)))
        if (p.has("settled")) t.put("settled", p.getBoolean("settled"))
        if (p.has("merchant")) p.optString("merchant").trim().take(40).takeIf { it.isNotEmpty() }?.let { t.put("merchant", it) }
        if (p.has("to")) {
          val v = if (p.isNull("to")) "" else p.optString("to")
          if (v.isNotBlank() && v != t.optString("account")) t.put("to", v) else t.remove("to")
        }
        if (p.has("ts")) t.put("ts", p.getLong("ts").coerceIn(1L, System.currentTimeMillis()))
        write(c, all); changed(c); return true
      }
    }
    return false
  }

  /** Today's tagged spend (my share less refunds) for the widget. */
  @Synchronized fun todaySpend(c: Context): Double {
    val all = read(c)
    val cal = java.util.Calendar.getInstance().apply { set(java.util.Calendar.HOUR_OF_DAY, 0); set(java.util.Calendar.MINUTE, 0); set(java.util.Calendar.SECOND, 0); set(java.util.Calendar.MILLISECOND, 0) }
    val start = cal.timeInMillis
    var sum = 0.0
    val moves = moveTags(c)
    for (i in 0 until all.length()) {
      val t = all.optJSONObject(i) ?: continue
      if (t.isNull("tag") || t.optLong("ts", 0L) < start) continue
      val amount = t.optDouble("amount", 0.0)
      val parts = t.optJSONArray("parts")
      if (parts != null && amount > 0.0) {
        // A split bill counts the lines that are spending, at my share of the whole.
        var kept = 0.0
        for (k in 0 until parts.length()) parts.optJSONObject(k)?.let { if (it.optString("tag") !in moves) kept += it.optDouble("amount", 0.0) }
        val mineShare = (if (t.has("share") && !t.isNull("share")) t.optDouble("share", 0.0) else amount) / amount
        sum += kept * mineShare - t.optDouble("refund", 0.0) * (kept / amount)
        continue
      }
      if (t.optString("tag") in moves) continue
      sum += (if (t.has("share") && !t.isNull("share")) t.optDouble("share", 0.0) else t.optDouble("amount", 0.0)) - t.optDouble("refund", 0.0)
    }
    return sum.coerceAtLeast(0.0)
  }

  /** Categories in sections flagged as money moves (transfers, EMI, card bills): not spending, so the widget leaves them out. */
  private fun moveTags(c: Context): Set<String> = runCatching {
    val secs = JSONObject(configJson(c)).optJSONArray("sections") ?: return emptySet()
    (0 until secs.length()).mapNotNull { secs.optJSONObject(it) }.filter { it.optBoolean("moves") }
      .flatMap { s -> s.optJSONArray("tags")?.let { a -> (0 until a.length()).map { a.optString(it) } } ?: emptyList() }.toSet()
  }.getOrDefault(emptySet())

  /** User-defined categories, groups and merchant hints, as one JSON blob owned by the JS side. */
  @Synchronized fun configJson(c: Context): String = prefs(c).getString("config", "{}") ?: "{}"
  @Synchronized fun saveConfig(c: Context, json: String) { prefs(c).edit().putString("config", JSONObject(json).toString()).apply(); onChange?.invoke() }

  @Synchronized fun accountsJson(c: Context): String = prefs(c).getString("accounts", "[]") ?: "[]"
  @Synchronized fun saveAccounts(c: Context, json: String) { prefs(c).edit().putString("accounts", JSONArray(json).toString()).apply(); onChange?.invoke() }

  /** One backup row, cleaned: only known fields, right types. Null if it can't be a payment. */
  fun sanitize(o: JSONObject): JSONObject? {
    val id = o.optString("id", "").takeIf { it.isNotBlank() } ?: return null
    val amount = o.optDouble("amount", Double.NaN)
    val ts = o.optLong("ts", 0L)
    if (!amount.isFinite() || amount <= 0.0 || ts <= 0L) return null
    fun str(k: String): Any = if (o.isNull(k) || !o.has(k)) JSONObject.NULL else o.optString(k).takeIf { it.isNotBlank() } ?: JSONObject.NULL
    fun num(k: String): Any = o.optDouble(k, Double.NaN).takeIf { it.isFinite() && it >= 0 } ?: JSONObject.NULL
    val t = JSONObject().put("id", id).put("amount", amount).put("ts", ts)
      .put("merchant", o.optString("merchant", "")).put("app", o.optString("app", ""))
      .put("source", if (o.optString("source") == "manual") "manual" else "notif")
      .put("tag", str("tag")).put("account", str("account")).put("group", str("group")).put("note", str("note"))
    num("share").let { if (it != JSONObject.NULL) t.put("share", (it as Double).coerceAtMost(amount)) }
    num("refund").let { if (it != JSONObject.NULL) t.put("refund", (it as Double).coerceAtMost(amount)) }
    if (o.has("settled")) t.put("settled", o.optBoolean("settled"))
    cleanParts(o.optJSONArray("parts"), amount)?.let { t.put("parts", it) }
    str("ref").let { if (it != JSONObject.NULL) t.put("ref", it) }
    str("to").let { if (it != JSONObject.NULL && it != t.opt("account")) t.put("to", it) }
    return t
  }

  /** Restore: replaces the ledger with a backup's valid rows. Returns how many were kept (bad or duplicate rows are skipped). */
  @Synchronized fun replaceTxns(c: Context, json: String): Int {
    val src = JSONArray(json)
    val seen = HashSet<String>()
    val out = JSONArray()
    for (i in 0 until src.length()) {
      val t = src.optJSONObject(i)?.let { sanitize(it) } ?: continue
      if (seen.add(t.getString("id"))) out.put(t)
    }
    write(c, out); changed(c)
    return out.length()
  }

  /** Deletes payments by id (History's delete). Returns how many were removed. Balances are derived from the ledger, so they follow. */
  @Synchronized fun delete(c: Context, idsJson: String): Int {
    val ids = JSONArray(idsJson).let { a -> (0 until a.length()).map { a.getString(it) }.toSet() }
    val all = read(c)
    val keep = JSONArray()
    var gone = 0
    for (i in 0 until all.length()) {
      val t = all.optJSONObject(i) ?: continue
      if (t.optString("id") in ids) { Notifier.cancel(c, t.optString("id")); gone++ } else keep.put(t)
    }
    if (gone > 0) { write(c, keep); changed(c) }
    return gone
  }

  @Synchronized fun pending(c: Context): Int {
    val all = read(c)
    return (0 until all.length()).count { all.optJSONObject(it)?.isNull("tag") == true }
  }

  private fun changed(c: Context) {
    Notifier.refreshSummary(c, pending(c))
    TallyWidget.update(c)
    onChange?.invoke()
  }
}
