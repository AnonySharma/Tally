package expo.modules.tallycapture

import android.app.AlarmManager
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.Build
import android.provider.Settings
import androidx.core.app.NotificationCompat
import java.util.Calendar

/** The nightly "check and tag everything" alarm. Uses an alarm-clock alarm so it fires on time in Doze (needs USE_EXACT_ALARM on Android 13+). */
object Review {
  private const val PREFS = "tally_review"
  private const val CH = "tally_review"

  fun save(c: Context, on: Boolean, hour: Int, minute: Int, takeover: Boolean) {
    c.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit()
      .putBoolean("on", on).putInt("h", hour).putInt("m", minute).putBoolean("takeover", takeover).apply()
    schedule(c)
  }

  private fun launchIntent(c: Context) = c.packageManager.getLaunchIntentForPackage(c.packageName)!!
    .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP)

  private fun openPi(c: Context) =
    PendingIntent.getActivity(c, 2, launchIntent(c), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)

  private fun firePi(c: Context) =
    PendingIntent.getBroadcast(c, 1, Intent(c, ReviewReceiver::class.java), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)

  fun schedule(c: Context) {
    val am = c.getSystemService(Context.ALARM_SERVICE) as AlarmManager
    val p = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
    am.cancel(firePi(c))
    if (!p.getBoolean("on", false)) return
    val cal = Calendar.getInstance().apply {
      set(Calendar.HOUR_OF_DAY, p.getInt("h", 22)); set(Calendar.MINUTE, p.getInt("m", 30)); set(Calendar.SECOND, 0); set(Calendar.MILLISECOND, 0)
      if (timeInMillis <= System.currentTimeMillis() + 1000) add(Calendar.DAY_OF_YEAR, 1)
    }
    // Never let a refused alarm take the app down: fall back to a roughly-on-time alarm.
    try {
      am.setAlarmClock(AlarmManager.AlarmClockInfo(cal.timeInMillis, openPi(c)), firePi(c))
    } catch (e: SecurityException) {
      runCatching { am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, cal.timeInMillis, firePi(c)) }
    }
  }

  fun canFullScreen(c: Context): Boolean =
    Build.VERSION.SDK_INT < 34 || (c.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager).canUseFullScreenIntent()

  fun canOverlay(c: Context) = Settings.canDrawOverlays(c)

  fun fire(c: Context) {
    val takeover = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getBoolean("takeover", true)
    val nm = c.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
    if (nm.getNotificationChannel(CH) == null)
      nm.createNotificationChannel(NotificationChannel(CH, "Nightly check", NotificationManager.IMPORTANCE_HIGH).apply { description = "Your daily time to check and tag everything" })
    val b = NotificationCompat.Builder(c, CH)
      .setSmallIcon(R.drawable.tally_notif).setContentTitle("Nightly check").setContentText("Tag today's spends before you sleep")
      .setCategory(NotificationCompat.CATEGORY_ALARM).setPriority(NotificationCompat.PRIORITY_MAX)
      .setContentIntent(openPi(c)).setAutoCancel(true)
    if (takeover) b.setFullScreenIntent(openPi(c), true)
    nm.notify(2, b.build())
    // With "display over other apps" granted, Android lets us open the screen straight away even while another app is in use.
    if (takeover && canOverlay(c)) runCatching { c.startActivity(launchIntent(c)) }
  }
}

class ReviewReceiver : BroadcastReceiver() {
  override fun onReceive(c: Context, i: Intent) { Review.schedule(c); Review.fire(c) }
}

class BootReceiver : BroadcastReceiver() {
  override fun onReceive(c: Context, i: Intent) { Review.schedule(c) }
}
