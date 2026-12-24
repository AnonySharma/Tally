package expo.modules.tallycapture

data class Parsed(
  val amount: Double,
  val merchant: String,
  val app: String,
  val ref: String?,
  val ts: Long,
)

/**
 * Turns a notification (UPI app push, bank app push, bank SMS) into a debit, or null when it isn't one.
 * Pure Kotlin so it is unit-tested on the JVM. Only completed debits are kept: credits, OTPs,
 * payment requests, failures and offers are dropped.
 */
object Parser {
  /** Known UPI apps. super.money's id is unverified: check with `adb shell pm list packages | grep -i super`. */
  val UPI_APPS = mapOf(
    "com.google.android.apps.nbu.paisa.user" to "GPay",
    "com.phonepe.app" to "PhonePe",
    "net.one97.paytm" to "Paytm",
    "in.org.npci.upiapp" to "BHIM",
    "com.dreamplug.androidapp" to "CRED",
    "money.super.payments" to "super.money",
  )

  /** Other UPI apps found on this phone at runtime (package -> label). */
  @Volatile var dynamic: Map<String, String> = emptyMap()

  private val APP_HINTS = listOf(
    Regex("super\\.?money", RegexOption.IGNORE_CASE) to "super.money",
    Regex("google pay|gpay", RegexOption.IGNORE_CASE) to "GPay",
    Regex("phonepe", RegexOption.IGNORE_CASE) to "PhonePe",
    Regex("paytm", RegexOption.IGNORE_CASE) to "Paytm",
    Regex("\\bbhim\\b", RegexOption.IGNORE_CASE) to "BHIM",
    Regex("\\bcred\\b", RegexOption.IGNORE_CASE) to "CRED",
  )

  private val I = RegexOption.IGNORE_CASE
  private val AMOUNT = Regex("""(?:₹|rs\.?|inr)\s*([\d,]+(?:\.\d{1,2})?)""", I)
  private val DEBIT = Regex("""\b(paid|sent|debited|spent|purchase|withdrawn|payment of|transferred)\b""", I)
  private val CREDIT = Regex("""\b(received|credited|refund(?:ed)?)\b""", I)
  /** Money coming to me ("Ravi paid you"), and refunds / reversals whatever the order of words. */
  private val INCOMING = Regex("""\b(?:paid|sent|transferred|has sent|has paid)\s+you\b|\brefund|\brevers(?:al|ed)\b|\bcash\s?back (?:credited|received)\b""", I)
  /** Notices about a payment that has not happened: reminders, scheduled AutoPay, bills due. */
  private val NOISE = Regex("""\b(otp|requested|requests you|collect request|declined|failed|unsuccessful|pending|reminder|due on|due by|is due|are due|overdue|bill generated|credit limit|pre-?approved|apply now|will be (?:auto[- ]?)?debited|to be debited|scheduled|upcoming|insufficient)\b""", I)
  /** An offer sentence ("You earned ₹5 cashback") is cut out first, so a real payment that carries one is still kept. */
  private val PROMO = Regex("""[^.!?]*\b(?:cash\s?back|rewards?|scratch|coupon|voucher|offers?)\b[^.!?]*[.!?]?""", I)
  private val AMOUNT_BARE = Regex("""\b(?:debited|spent|paid|sent|withdrawn)\s+(?:by|with|for|of)?\s*([\d,]+\.\d{1,2}|[\d,]{2,})\b""", I)
  private val BANKY = Regex("""\b(a/c|acct?|account|card|upi|vpa)\b""", I)
  private val VPA = Regex("""\b([a-z0-9][\w.\-]+@[a-z][a-z0-9]+)\b""", I)
  private const val END = """(?=\s+(?:on|via|using|from|ref|upi|utr|txn|successful|is|has)\b|[,(]|\.(?:\s|$)|\s*$)"""
  private val TO = Regex("""\b(?:to|at|towards)\s+(?:vpa\s+)?(.+?)$END""", I)
  private val REF = Regex("""(?:ref(?:erence)?(?:\s*(?:no|id))?\.?|utr|rrn)[\s:#\-]*(\d{9,14})""", I)

  /** Messengers, mail and browsers can open upi://pay but their notifications are people talking, not payments. */
  private val NOT_PAYMENT_APPS = setOf(
    "com.whatsapp", "com.whatsapp.w4b", "org.telegram.messenger", "org.thoughtcrime.securesms", "com.truecaller",
    "com.google.android.gm", "com.android.chrome", "com.facebook.orca", "com.instagram.android",
  )

  /** `title` only: a bank SMS that merely mentions Google Pay in its body is still a bank alert. */
  fun appFor(pkg: String, title: String): String {
    UPI_APPS[pkg]?.let { return it }
    dynamic[pkg]?.let { return it }
    for ((re, name) in APP_HINTS) if (re.containsMatchIn(title)) return name
    return "Bank"
  }

  fun parse(pkg: String, title: String, text: String, postedAt: Long): Parsed? {
    if (pkg in NOT_PAYMENT_APPS) return null
    val body = "$title. $text".replace('\u00a0', ' ').replace(PROMO, " ").trim()
    if (NOISE.containsMatchIn(body) || INCOMING.containsMatchIn(body)) return null
    val amount = (AMOUNT.find(body) ?: AMOUNT_BARE.find(body))?.groupValues?.get(1)?.replace(",", "")?.toDoubleOrNull() ?: return null
    if (amount <= 0) return null

    val debit = DEBIT.find(body)
    val credit = CREDIT.find(body)
    if (debit == null) return null                       // credits and anything unrecognised
    if (credit != null && credit.range.first < debit.range.first) return null

    // From a UPI app the text is trusted; from anywhere else (SMS, bank apps) it must look like a bank alert.
    if (pkg !in UPI_APPS && pkg !in dynamic && !BANKY.containsMatchIn(body)) return null
    // An app that merely handles upi://pay (found at runtime) needs a payment-shaped message: a bank-style alert, or "... to <someone>".
    if (pkg !in UPI_APPS && pkg in dynamic && (!(BANKY.containsMatchIn(body) || TO.containsMatchIn(body) || VPA.containsMatchIn(body)))) return null

    val vpa = VPA.find(body)?.groupValues?.get(1)
    var merchant = TO.find(body)?.groupValues?.get(1)?.let(::clean).orEmpty()
    merchant = merchant.replace(Regex("^(?:vpa|a/c)\\s+", I), "")
    if (Regex("^(?:your\\s+)?(?:a/c|account|card|xx)", I).containsMatchIn(merchant)) merchant = vpa.orEmpty()
    if (merchant.count { it.isDigit() } >= 8 && merchant.none { it.isLetter() }) merchant = "" // a phone number, not a shop
    if (merchant.isEmpty()) merchant = vpa ?: "Unknown"

    return Parsed(amount, merchant, appFor(pkg, title), REF.find(body)?.groupValues?.get(1), postedAt)
  }

  private fun clean(s: String) = s.replace(Regex("\\s+"), " ").trimEnd(' ', '.', '-', ':').trim()
}
