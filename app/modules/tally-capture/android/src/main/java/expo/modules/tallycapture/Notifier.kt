package expo.modules.tallycapture

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import androidx.core.app.NotificationCompat

/** Two notifications: a heads-up per new payment, and one ongoing "N to tag" that can't be swiped away. */
object Notifier {
  private const val CH_NEW = "tally_new"
  private const val CH_PENDING = "tally_pending"
  private const val CH_QUICK = "tally_quick"
  const val SUMMARY_ID = 1
  const val QUICK_ID = 2

  private fun mgr(c: Context) = c.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager

  private fun ensureChannels(c: Context) {
    val m = mgr(c)
    if (m.getNotificationChannel(CH_NEW) == null) {
      m.createNotificationChannel(NotificationChannel(CH_NEW, "New payment", NotificationManager.IMPORTANCE_HIGH)
        .apply { description = "Pops up the moment a payment is detected so you can tag it" })
      m.createNotificationChannel(NotificationChannel(CH_PENDING, "Waiting to be tagged", NotificationManager.IMPORTANCE_LOW)
        .apply { description = "Stays until every payment is tagged"; setShowBadge(true) })
    }
    if (m.getNotificationChannel(CH_QUICK) == null) { // added later, so it is created on its own for existing installs
      m.createNotificationChannel(NotificationChannel(CH_QUICK, "Quick add", NotificationManager.IMPORTANCE_LOW)
        .apply { description = "A standing button that opens the Add sheet"; setShowBadge(false) })
    }
  }

  private fun open(c: Context): PendingIntent {
    val i = c.packageManager.getLaunchIntentForPackage(c.packageName)!!
      .addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP)
    return PendingIntent.getActivity(c, 0, i, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
  }

  fun postNew(c: Context, id: String, amount: Double, merchant: String) {
    ensureChannels(c)
    val n = NotificationCompat.Builder(c, CH_NEW)
      .setSmallIcon(R.drawable.tally_notif)
      .setContentTitle("${rupees(amount)} · $merchant")
      .setContentText("Tap to tag it")
      .setContentIntent(open(c)).setAutoCancel(true)
      .setCategory(NotificationCompat.CATEGORY_REMINDER).setPriority(NotificationCompat.PRIORITY_HIGH).build()
    runCatching { mgr(c).notify(id.hashCode(), n) } // POST_NOTIFICATIONS may be denied: the ongoing one is best-effort too
  }

  /** Tapping the standing notification opens the Add sheet. An explicit VIEW intent is what React Native turns into a link. */
  private fun add(c: Context): PendingIntent {
    val i = Intent(Intent.ACTION_VIEW, android.net.Uri.parse("tally://add")).setComponent(c.packageManager.getLaunchIntentForPackage(c.packageName)!!.component)
      .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP)
    return PendingIntent.getActivity(c, 9, i, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
  }

  /** Posts or removes the standing "add a payment" notification to match the setting. Safe to call any time. */
  fun refreshQuick(c: Context) {
    if (!Store.quickAdd(c)) { mgr(c).cancel(QUICK_ID); return }
    ensureChannels(c)
    val p = add(c)
    val n = NotificationCompat.Builder(c, CH_QUICK)
      .setSmallIcon(R.drawable.tally_notif)
      .setContentTitle("Add a payment").setContentText("Tap to log one by hand")
      .setContentIntent(p).addAction(0, "+ Add", p)
      .setOngoing(true).setOnlyAlertOnce(true).setShowWhen(false).setPriority(NotificationCompat.PRIORITY_LOW).build()
    runCatching { mgr(c).notify(QUICK_ID, n) }
  }

  fun cancel(c: Context, id: String) = mgr(c).cancel(id.hashCode())

  fun refreshSummary(c: Context, pending: Int) {
    if (pending <= 0) { mgr(c).cancel(SUMMARY_ID); return }
    ensureChannels(c)
    val n = NotificationCompat.Builder(c, CH_PENDING)
      .setSmallIcon(R.drawable.tally_notif)
      .setContentTitle(if (pending == 1) "1 payment to tag" else "$pending payments to tag")
      .setContentText("Tag everything to clear this")
      .setContentIntent(open(c)).setOngoing(true).setOnlyAlertOnce(true).setNumber(pending).build()
    runCatching { mgr(c).notify(SUMMARY_ID, n) }
  }

  fun rupees(a: Double): String =
    "₹" + (if (a % 1.0 == 0.0) "%,d".format(java.util.Locale("en", "IN"), a.toLong()) else "%,.2f".format(java.util.Locale("en", "IN"), a))
}
