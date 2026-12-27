package expo.modules.tallycapture

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.provider.Settings
import androidx.core.app.NotificationManagerCompat
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class TallyCaptureModule : Module() {
  private val ctx: Context get() = appContext.reactContext ?: throw IllegalStateException("No context")

  private fun launch(i: Intent) = ctx.startActivity(i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))

  override fun definition() = ModuleDefinition {
    Name("TallyCapture")
    Events("changed")

    OnCreate { Store.onChange = { sendEvent("changed", mapOf<String, Any?>()) } }
    OnDestroy { Store.onChange = null }

    /** All transactions as a JSON array string. */
    Function("list") { Store.json(ctx) }
    Function("classify") { id: String, tag: String, account: String?, share: Double, group: String?, note: String? ->
      Store.classify(ctx, id, tag, account, share, group, note)
    }
    Function("setParts") { id: String, json: String? -> Store.setParts(ctx, id, json) }
    Function("addManual") { amount: Double, tag: String, merchant: String, account: String?, share: Double, group: String?, note: String?, ts: Double ->
      Store.addManual(ctx, amount, tag, merchant, account, share, group, note, ts.toLong()).toString()
    }
    Function("config") { Store.configJson(ctx) }
    Function("saveConfig") { json: String -> Store.saveConfig(ctx, json) }
    Function("accounts") { Store.accountsJson(ctx) }
    Function("saveAccounts") { json: String -> Store.saveAccounts(ctx, json) }
    /** Re-syncs the ongoing notification (call on app start). */
    Function("refresh") { Notifier.refreshSummary(ctx, Store.pending(ctx)) }

    Function("scheduleReview") { on: Boolean, hour: Int, minute: Int, takeover: Boolean -> Review.save(ctx, on, hour, minute, takeover) }
    Function("canOverlay") { Review.canOverlay(ctx) }
    Function("canFullScreen") { Review.canFullScreen(ctx) }
    Function("openOverlaySettings") { launch(Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:${ctx.packageName}"))) }
    Function("openFullScreenSettings") {
      if (android.os.Build.VERSION.SDK_INT >= 34) launch(Intent(Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT, Uri.parse("package:${ctx.packageName}")))
    }
    /** Show over the lock screen only while the nightly check is due. */
    Function("lockScreen") { on: Boolean ->
      appContext.currentActivity?.let { a -> a.runOnUiThread { a.setShowWhenLocked(on); a.setTurnScreenOn(on) } }
    }

    /** Writes a file into the public Downloads folder (no storage permission needed on Android 10+). */
    Function("saveToDownloads") { name: String, content: String, mime: String ->
      if (android.os.Build.VERSION.SDK_INT < 29) throw IllegalStateException("Export needs Android 10 or newer")
      val v = android.content.ContentValues().apply {
        put(android.provider.MediaStore.Downloads.DISPLAY_NAME, name)
        put(android.provider.MediaStore.Downloads.MIME_TYPE, mime)
        put(android.provider.MediaStore.Downloads.RELATIVE_PATH, android.os.Environment.DIRECTORY_DOWNLOADS)
      }
      val uri = ctx.contentResolver.insert(android.provider.MediaStore.Downloads.EXTERNAL_CONTENT_URI, v) ?: throw IllegalStateException("Could not create the file")
      ctx.contentResolver.openOutputStream(uri)!!.use { it.write(content.toByteArray(Charsets.UTF_8)) }
      name
    }

    Function("patchTxn") { id: String, json: String -> Store.patch(ctx, id, json) }
    Function("deleteTxns") { idsJson: String -> Store.delete(ctx, idsJson) }
    Function("restoreTxns") { json: String -> Store.replaceTxns(ctx, json) }

    /** UPI apps installed on this phone, found the way web checkouts do it: who can handle a upi://pay intent. */
    Function("installedUpi") {
      val found = Upi.discover(ctx)
      Upi.refresh(ctx)
      org.json.JSONArray(found.map { (p, l) -> org.json.JSONObject().put("pkg", p).put("label", l).put("known", Parser.UPI_APPS.containsKey(p)) }).toString()
    }

    Function("isTracking") { Store.tracking(ctx) }
    Function("setTracking") { on: Boolean -> Store.setTracking(ctx, on) }
    Function("isQuickAdd") { Store.quickAdd(ctx) }
    Function("setQuickAdd") { on: Boolean -> Store.setQuickAdd(ctx, on); Notifier.refreshQuick(ctx) }

    Function("hasAccess") { NotificationManagerCompat.getEnabledListenerPackages(ctx).contains(ctx.packageName) }
    Function("openAccessSettings") { launch(Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS)) }
    /** Sideloaded apps must be allowed "restricted settings" here before Android lets the user enable access. */
    /** In-app update: download a release APK (this project's GitHub only), check its SHA-256, then open Android's installer. */
    Function("apkStart") { url: String, sha: String -> ApkUpdater.start(ctx, url, sha) }
    AsyncFunction("apkProgress") { ApkUpdater.progress(ctx) }
    Function("apkInstall") { ApkUpdater.install(ctx) }
    Function("openAppInfo") { launch(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:${ctx.packageName}"))) }
  }
}
