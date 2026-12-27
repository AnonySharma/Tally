package expo.modules.tallycapture

import android.app.DownloadManager
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Environment
import android.provider.Settings
import androidx.core.content.FileProvider
import java.io.File
import java.security.MessageDigest

/** Keeps its own FileProvider class so it can never clash with another library's. */
class TallyFileProvider : FileProvider()

/**
 * Downloads a new Tally APK from this project's GitHub releases and hands it to Android's installer.
 * The system DownloadManager does the transfer (so it survives the app being closed). The file is checked against the SHA-256 GitHub
 * published for the asset, and nothing is installed unless it matches. The user still taps Android's own Install prompt.
 */
object ApkUpdater {
  /** Downloads are only ever taken from this project. Compared in lower case: GitHub is not strict about case in these paths. */
  const val REPO_PREFIX = "https://github.com/anonysharma/tally/"
  private const val FILE = "Tally-update.apk"
  private const val PREFS = "tally_update"

  private fun prefs(ctx: Context) = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
  private fun file(ctx: Context) = File(ctx.getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS), FILE)
  private fun dm(ctx: Context) = ctx.getSystemService(Context.DOWNLOAD_SERVICE) as DownloadManager

  fun allowed(url: String) = url.startsWith("https://") && url.lowercase().startsWith(REPO_PREFIX) && url.lowercase().substringBefore('?').endsWith(".apk")

  fun sha256(f: File): String {
    val md = MessageDigest.getInstance("SHA-256")
    f.inputStream().use { s -> val buf = ByteArray(64 * 1024); while (true) { val n = s.read(buf); if (n < 0) break; md.update(buf, 0, n) } }
    return md.digest().joinToString("") { "%02x".format(it) }
  }

  /** Queues the download. Returns null when started, or a short reason it was refused. */
  fun start(ctx: Context, url: String, sha: String): String? {
    if (!allowed(url)) return "That download is not from the Tally releases page"
    if (!Regex("^[0-9a-fA-F]{64}$").matches(sha)) return "The release has no checksum to verify"
    prefs(ctx).getLong("id", -1).let { if (it >= 0) dm(ctx).remove(it) }
    file(ctx).delete()
    val req = DownloadManager.Request(Uri.parse(url))
      .setTitle("Tally update")
      .setDescription("Downloading")
      .setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE)
      .setDestinationInExternalFilesDir(ctx, Environment.DIRECTORY_DOWNLOADS, FILE)
      .setAllowedOverMetered(true)
    val id = dm(ctx).enqueue(req)
    prefs(ctx).edit().putLong("id", id).putString("sha", sha.lowercase()).putLong("ok", -1).apply()
    return null
  }

  /** {state: idle|running|done|failed, pct, error}. Verifies the file once the download has finished. */
  fun progress(ctx: Context): Map<String, Any?> {
    val p = prefs(ctx)
    val id = p.getLong("id", -1)
    if (id < 0) return mapOf("state" to "idle", "pct" to 0, "error" to null)
    if (p.getLong("ok", -1) == id && file(ctx).exists()) return mapOf("state" to "done", "pct" to 100, "error" to null)
    val c = dm(ctx).query(DownloadManager.Query().setFilterById(id))
    c.use {
      if (!it.moveToFirst()) return mapOf("state" to "failed", "pct" to 0, "error" to "The download was cancelled")
      val status = it.getInt(it.getColumnIndexOrThrow(DownloadManager.COLUMN_STATUS))
      val got = it.getLong(it.getColumnIndexOrThrow(DownloadManager.COLUMN_BYTES_DOWNLOADED_SO_FAR))
      val total = it.getLong(it.getColumnIndexOrThrow(DownloadManager.COLUMN_TOTAL_SIZE_BYTES))
      return when (status) {
        DownloadManager.STATUS_SUCCESSFUL -> {
          val f = file(ctx)
          if (f.exists() && sha256(f) == p.getString("sha", "")) {
            p.edit().putLong("ok", id).apply()
            mapOf("state" to "done", "pct" to 100, "error" to null)
          } else {
            f.delete(); dm(ctx).remove(id); p.edit().putLong("id", -1).apply()
            mapOf("state" to "failed", "pct" to 0, "error" to "The file did not match the published checksum, so it was thrown away")
          }
        }
        DownloadManager.STATUS_FAILED -> { dm(ctx).remove(id); p.edit().putLong("id", -1).apply(); mapOf("state" to "failed", "pct" to 0, "error" to "The download failed. Check your connection") }
        else -> mapOf("state" to "running", "pct" to if (total > 0) (got * 100 / total).toInt().coerceIn(0, 99) else 0, "error" to null)
      }
    }
  }

  /** "ok" once Android's installer was opened, "permission" when the user must first allow installs from Tally, else a refusal reason. */
  fun install(ctx: Context): String {
    val p = prefs(ctx)
    val f = file(ctx)
    if (!f.exists()) return "missing"
    // Only a file that passed the checksum in progress() is ever handed to the installer.
    if (p.getLong("ok", -1) != p.getLong("id", -2)) return "unverified"
    if (!ctx.packageManager.canRequestPackageInstalls()) {
      ctx.startActivity(Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:${ctx.packageName}")).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
      return "permission"
    }
    val uri = FileProvider.getUriForFile(ctx, "${ctx.packageName}.tallyfiles", f)
    ctx.startActivity(Intent(Intent.ACTION_VIEW).setDataAndType(uri, "application/vnd.android.package-archive").addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK))
    return "ok"
  }
}
