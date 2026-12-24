package expo.modules.tallycapture

import android.app.Notification
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification

/** Runs whenever the user has granted notification access, even with the app closed. */
class TallyListener : NotificationListenerService() {
  private companion object { val seen = LinkedHashSet<String>() }

  override fun onNotificationPosted(sbn: StatusBarNotification) {
    // One bad notification or ledger row must never take the listener down: it would stop capturing until the next reboot.
    try { handle(sbn) } catch (e: Exception) { android.util.Log.w("Tally", "skipped a notification: ${e.javaClass.simpleName}") }
  }

  private fun handle(sbn: StatusBarNotification) {
    if (!Store.tracking(this)) return
    if (sbn.packageName == packageName) return
    if (sbn.notification.flags and Notification.FLAG_GROUP_SUMMARY != 0) return
    val x = sbn.notification.extras
    val title = x.getCharSequence(Notification.EXTRA_TITLE)?.toString().orEmpty()
    val text = (x.getCharSequence(Notification.EXTRA_BIG_TEXT) ?: x.getCharSequence(Notification.EXTRA_TEXT))?.toString().orEmpty()
    if (title.isEmpty() && text.isEmpty()) return

    // A snoozed or updated notification is posted again with a new post time; the same text from the same app and `when` is the same payment.
    val seenKey = "${sbn.packageName}|${sbn.notification.`when`}|${(title + text).hashCode()}"
    synchronized(seen) { if (!seen.add(seenKey)) return; if (seen.size > 300) seen.remove(seen.first()) }

    val parsed = Parser.parse(sbn.packageName, title, text, sbn.postTime) ?: return
    val txn = Store.addCaptured(this, parsed) ?: return
    Notifier.postNew(this, txn.getString("id"), parsed.amount, parsed.merchant)
  }

  /** Android 14+ lets people swipe away ongoing notifications. These two are meant to stay, so put them back. */
  override fun onNotificationRemoved(sbn: StatusBarNotification, rankingMap: RankingMap, reason: Int) {
    if (sbn.packageName != packageName) return
    if (reason != REASON_CANCEL && reason != REASON_CANCEL_ALL) return // our own cancel() calls are not swipes
    try {
      when (sbn.id) {
        Notifier.QUICK_ID -> Notifier.refreshQuick(this)
        Notifier.SUMMARY_ID -> Notifier.refreshSummary(this, Store.pending(this))
      }
    } catch (e: Exception) { android.util.Log.w("Tally", "could not restore a notification: ${e.javaClass.simpleName}") }
  }

  /** OEM battery managers and app updates can unbind the listener; ask to be bound again or capture silently stops. */
  override fun onListenerDisconnected() {
    super.onListenerDisconnected()
    runCatching { requestRebind(android.content.ComponentName(this, TallyListener::class.java)) }
  }

  override fun onListenerConnected() {
    super.onListenerConnected()
    Upi.refresh(this)
    Notifier.refreshSummary(this, Store.pending(this)) // restore the ongoing reminder after a reboot
    Notifier.refreshQuick(this)
  }
}
