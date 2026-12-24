package expo.modules.tallycapture

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.widget.RemoteViews
import java.text.NumberFormat
import java.util.Locale

/** Home-screen widget: today's spend and how many payments still need a tag. Tap opens the app; the + button opens the Add sheet. */
class TallyWidget : AppWidgetProvider() {
  override fun onUpdate(context: Context, mgr: AppWidgetManager, ids: IntArray) {
    ids.forEach { mgr.updateAppWidget(it, build(context)) }
  }

  companion object {
    fun build(c: Context): RemoteViews {
      val pending = Store.pending(c)
      val spend = NumberFormat.getIntegerInstance(Locale("en", "IN")).format(Math.round(Store.todaySpend(c)))
      val v = RemoteViews(c.packageName, R.layout.tally_widget)
      v.setTextViewText(R.id.tally_spend, "₹$spend")
      v.setTextViewText(R.id.tally_pending, if (pending == 0) "ALL TAGGED" else "$pending TO TAG")
      v.setInt(R.id.tally_pending, "setBackgroundResource", if (pending == 0) R.drawable.tally_pill_ok else R.drawable.tally_pill_warn)
      v.setTextColor(R.id.tally_pending, c.getColor(if (pending == 0) R.color.tally_ok else R.color.tally_accent))
      val open = c.packageManager.getLaunchIntentForPackage(c.packageName)
      if (open != null) v.setOnClickPendingIntent(R.id.tally_root, PendingIntent.getActivity(c, 7, open, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE))
      // The + button opens the Add sheet directly (the app reads tally://add when it comes to the front).
      if (open != null) {
        // React Native only hands a link to JS when the action is VIEW.
        val add = Intent(Intent.ACTION_VIEW, Uri.parse("tally://add")).setComponent(open.component).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP)
        v.setOnClickPendingIntent(R.id.tally_add, PendingIntent.getActivity(c, 8, add, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE))
      }
      return v
    }

    fun update(c: Context) {
      try {
        val mgr = AppWidgetManager.getInstance(c)
        val ids = mgr.getAppWidgetIds(ComponentName(c, TallyWidget::class.java))
        if (ids.isNotEmpty()) mgr.updateAppWidget(ids, build(c))
      } catch (_: Throwable) {}
    }
  }
}
