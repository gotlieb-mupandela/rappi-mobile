package expo.modules.savetodownloads

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.ContentValues
import android.content.Context
import android.content.Intent
import android.os.Build
import android.os.Environment
import android.provider.MediaStore
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.functions.Coroutine
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.File

private const val CHANNEL_ID = "downloads"

class SaveToDownloadsModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("SaveToDownloads")

    AsyncFunction("saveAsync") Coroutine { filename: String, bytes: ByteArray, mimeType: String ->
      if (bytes.isEmpty()) {
        throw SaveFailedException("The file is empty.")
      }
      val name = safeFilename(filename)
      withContext(Dispatchers.IO) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
          saveWithMediaStore(name, bytes, mimeType)
        } else {
          saveLegacy(name, bytes, mimeType)
        }
      }
    }
  }

  @android.annotation.SuppressLint("NewApi")
  private fun saveWithMediaStore(filename: String, bytes: ByteArray, mimeType: String) {
    val resolver = context.contentResolver
    val collection = MediaStore.Downloads.EXTERNAL_CONTENT_URI
    val name = uniqueDisplayName(filename) { candidate ->
      resolver.query(
        collection,
        arrayOf(MediaStore.Downloads._ID),
        "${MediaStore.Downloads.DISPLAY_NAME}=?",
        arrayOf(candidate),
        null,
      )?.use { it.moveToFirst() } ?: false
    }
    val values = ContentValues().apply {
      put(MediaStore.Downloads.DISPLAY_NAME, name)
      put(MediaStore.Downloads.MIME_TYPE, mimeType)
      put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS)
      put(MediaStore.Downloads.IS_PENDING, 1)
    }
    val uri = resolver.insert(collection, values) ?: throw SaveFailedException("Could not create the download.")
    try {
      resolver.openOutputStream(uri)?.use { stream -> stream.write(bytes) }
        ?: throw SaveFailedException("Could not write the download.")
      val published = ContentValues().apply { put(MediaStore.Downloads.IS_PENDING, 0) }
      if (resolver.update(uri, published, null, null) == 0) {
        throw SaveFailedException("Could not finish the download.")
      }
      showDownloadNotification(uri, name, mimeType)
    } catch (error: Exception) {
      resolver.delete(uri, null, null)
      throw error
    }
  }

  private fun saveLegacy(filename: String, bytes: ByteArray, mimeType: String) {
    val directory = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS)
    if (!directory.exists() && !directory.mkdirs()) {
      throw SaveFailedException("Could not open Downloads.")
    }
    val name = uniqueDisplayName(filename) { candidate -> File(directory, candidate).exists() }
    val file = File(directory, name)
    file.outputStream().use { it.write(bytes) }
    val uri = android.net.Uri.fromFile(file)
    showDownloadNotification(uri, name, mimeType)
  }

  private fun showDownloadNotification(uri: android.net.Uri, filename: String, mimeType: String) {
    try {
      val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        val channel = NotificationChannel(CHANNEL_ID, "Downloads", NotificationManager.IMPORTANCE_DEFAULT)
        manager.createNotificationChannel(channel)
      }
      val view = Intent(Intent.ACTION_VIEW).apply {
        setDataAndType(uri, mimeType)
        addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK)
      }
      val pending = PendingIntent.getActivity(
        context,
        (System.currentTimeMillis() and 0xffffL).toInt(),
        view,
        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
      )
      val notification = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        android.app.Notification.Builder(context, CHANNEL_ID)
      } else {
        @Suppress("DEPRECATION")
        android.app.Notification.Builder(context)
      }
        .setSmallIcon(android.R.drawable.stat_sys_download_done)
        .setContentTitle(filename)
        .setContentText("Download complete")
        .setAutoCancel(true)
        .setContentIntent(pending)
        .build()
      manager.notify((filename.hashCode() xor uri.hashCode()) and 0x7fffffff, notification)
    } catch (_: Exception) {
      // The file is already in Downloads. A missing notification permission should not fail the save.
    }
  }
}

private class SaveFailedException(message: String) : CodedException(message)

private fun safeFilename(name: String): String {
  val base = name.substringAfterLast('/').substringAfterLast('\\')
  val cleaned = base.replace(Regex("[^A-Za-z0-9._ ()-]"), "")
  if (cleaned.isEmpty()) return "quotation.pdf"
  return if (cleaned.endsWith(".pdf", ignoreCase = true)) cleaned else "$cleaned.pdf"
}

private fun uniqueDisplayName(filename: String, taken: (String) -> Boolean): String {
  val dot = filename.lastIndexOf('.')
  val stem = if (dot > 0) filename.substring(0, dot) else filename
  val ext = if (dot > 0) filename.substring(dot) else ".pdf"
  var candidate = filename
  var index = 1
  while (index < 100 && runCatching { taken(candidate) }.getOrDefault(false)) {
    candidate = "$stem ($index)$ext"
    index += 1
  }
  return candidate
}
