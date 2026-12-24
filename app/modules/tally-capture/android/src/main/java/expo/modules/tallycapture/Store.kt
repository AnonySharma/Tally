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
  private const val MAX = 3000

  @Volatile var onChange: (() -> Unit)? = null

  private fun prefs(c: Context) = c.applicationContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

  @Synchronized fun json(c: Context): String = prefs(c).getString(KEY, "[]") ?: "[]"

  private fun read(c: Context) = JSONArray(json(c))

  private fun write(c: Context, a: JSONArray) {
    // keep the newest MAX rows
    val out = if (a.length() > MAX) JSONArray((a.length() - MAX until a.length()).map { a.get(it) }) else a
    prefs(c).edit().putString(KEY, out.toString()).apply()
  }

  /** Same payment arrives from several places (GPay push + bank push + bank SMS): keep one. */
  fun isDuplicate(existing: JSONArray, n: Parsed): Boolean {
    for (i in existing.length() - 1 downTo 0) {
      val e = existing.getJSONObject(i)
      if (e.optString("source") != "notif") continue
      val gap = Math.abs(e.getLong("ts") - n.ts)
      if (gap > 10 * 60_000) continue
      if (n.ref != null && n.ref == e.optString("ref")) return true
      if (e.getDouble("amount") != n.amount) continue
      val sameApp = e.optString("app") == n.app
      if (gap <= (if (sameApp) 2 * 60_000 else 10 * 60_000)) return true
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

  @Synchronized fun addManual(c: Context, amount: Double, tag: String, merchant: String, account: String?, share: Double, group: String?, note: String?): JSONObject {
    val all = read(c)
    val t = JSONObject()
      .put("id", UUID.randomUUID().toString()).put("amount", amount).put("merchant", merchant)
      .put("app", "Manual").put("ts", System.currentTimeMillis()).put("source", "manual").put("tag", tag)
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
      val t = all.getJSONObject(i)
      if (t.getString("id") == id) {
        t.put("tag", tag).put("account", account ?: JSONObject.NULL)
          .put("share", share.coerceIn(0.0, t.getDouble("amount")))
          .put("group", group?.takeIf { it.isNotBlank() } ?: JSONObject.NULL).put("note", note?.takeIf { it.isNotBlank() } ?: JSONObject.NULL)
        write(c, all); Notifier.cancel(c, id); changed(c); return true
      }
    }
    return false
  }

  /** Sets refund / settled on one payment (the only fields that change after tagging). */
  @Synchronized fun patch(c: Context, id: String, json: String): Boolean {
    val p = JSONObject(json)
    val all = read(c)
    for (i in 0 until all.length()) {
      val t = all.getJSONObject(i)
      if (t.getString("id") == id) {
        if (p.has("refund")) t.put("refund", p.getDouble("refund").coerceIn(0.0, t.getDouble("amount")))
        if (p.has("settled")) t.put("settled", p.getBoolean("settled"))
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
    for (i in 0 until all.length()) {
      val t = all.getJSONObject(i)
      if (t.isNull("tag") || t.getLong("ts") < start) continue
      sum += (if (t.has("share") && !t.isNull("share")) t.getDouble("share") else t.getDouble("amount")) - t.optDouble("refund", 0.0)
    }
    return sum.coerceAtLeast(0.0)
  }

  /** User-defined categories, groups and merchant hints, as one JSON blob owned by the JS side. */
  @Synchronized fun configJson(c: Context): String = prefs(c).getString("config", "{}") ?: "{}"
  @Synchronized fun saveConfig(c: Context, json: String) { prefs(c).edit().putString("config", JSONObject(json).toString()).apply(); onChange?.invoke() }

  @Synchronized fun accountsJson(c: Context): String = prefs(c).getString("accounts", "[]") ?: "[]"
  @Synchronized fun saveAccounts(c: Context, json: String) { prefs(c).edit().putString("accounts", JSONArray(json).toString()).apply(); onChange?.invoke() }

  /** Restore: replaces the ledger with a backup's rows. */
  @Synchronized fun replaceTxns(c: Context, json: String) { write(c, JSONArray(json)); changed(c) }

  /** Deletes payments by id (History's delete). Returns how many were removed. Balances are derived from the ledger, so they follow. */
  @Synchronized fun delete(c: Context, idsJson: String): Int {
    val ids = JSONArray(idsJson).let { a -> (0 until a.length()).map { a.getString(it) }.toSet() }
    val all = read(c)
    val keep = JSONArray()
    var gone = 0
    for (i in 0 until all.length()) {
      val t = all.getJSONObject(i)
      if (t.getString("id") in ids) { Notifier.cancel(c, t.getString("id")); gone++ } else keep.put(t)
    }
    if (gone > 0) { write(c, keep); changed(c) }
    return gone
  }

  @Synchronized fun pending(c: Context): Int {
    val all = read(c)
    return (0 until all.length()).count { all.getJSONObject(it).isNull("tag") }
  }

  private fun changed(c: Context) {
    Notifier.refreshSummary(c, pending(c))
    TallyWidget.update(c)
    onChange?.invoke()
  }
}
