package expo.modules.tallycapture

import android.app.Notification
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification

/** Runs whenever the user has granted notification access, even with the app closed. */
class TallyListener : NotificationListenerService() {
  override fun onNotificationPosted(sbn: StatusBarNotification) {
    if (sbn.packageName == packageName) return
    if (sbn.notification.flags and Notification.FLAG_GROUP_SUMMARY != 0) return
    val x = sbn.notification.extras
    val title = x.getCharSequence(Notification.EXTRA_TITLE)?.toString().orEmpty()
    val text = (x.getCharSequence(Notification.EXTRA_BIG_TEXT) ?: x.getCharSequence(Notification.EXTRA_TEXT))?.toString().orEmpty()
    if (title.isEmpty() && text.isEmpty()) return

    val parsed = Parser.parse(sbn.packageName, title, text, sbn.postTime) ?: return
    val txn = Store.addCaptured(this, parsed) ?: return
    Notifier.postNew(this, txn.getString("id"), parsed.amount, parsed.merchant)
  }

  override fun onListenerConnected() {
    super.onListenerConnected()
    Upi.refresh(this)
    Notifier.refreshSummary(this, Store.pending(this)) // restore the ongoing reminder after a reboot
  }
}
