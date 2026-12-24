package expo.modules.tallycapture

import android.content.Context
import android.content.Intent
import android.net.Uri

/** Finds UPI apps the way web checkouts do: whoever can handle a upi://pay intent. Needs the <queries> in the manifest. */
object Upi {
  /** package -> label for every installed app that can pay over UPI, plus the known list if installed. */
  fun discover(c: Context): Map<String, String> {
    val pm = c.packageManager
    val found = LinkedHashMap<String, String>()
    runCatching {
      pm.queryIntentActivities(Intent(Intent.ACTION_VIEW, Uri.parse("upi://pay?pa=test@upi&pn=Test&cu=INR")), 0)
        .forEach { found[it.activityInfo.packageName] = it.loadLabel(pm).toString() }
    }
    Parser.UPI_APPS.keys.forEach { p -> if (!found.containsKey(p)) runCatching { pm.getApplicationLabel(pm.getApplicationInfo(p, 0)).toString() }.onSuccess { found[p] = it } }
    found.remove(c.packageName)
    return found
  }

  /** Teach the parser about every installed UPI app so a new one is captured with no code change. */
  fun refresh(c: Context) { Parser.dynamic = discover(c).filterKeys { it !in Parser.UPI_APPS } }
}
