/**
 * The shell's notification channels, the `notify` request and pushes: a
 * Notice from the view or a `PushPayload` becomes a system notification that
 * opens its link on a tap, and its actions' on their buttons, with its
 * picture shown large once fetched, and ongoing work becomes a Live Update
 * on Android 16 and a plain ongoing notification below it.
 */
package dev.timmo.groundwork.shell

import android.Manifest
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.os.Build
import android.webkit.CookieManager
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.app.RemoteInput
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.Executors
import org.json.JSONObject

class Notifications(private val context: Context, private val config: ShellConfig) {
  /** Creates the channels; the system keeps the person's settings for each. */
  fun createChannels() {
    val manager = context.getSystemService(NotificationManager::class.java)

    manager.createNotificationChannels(
      listOf(
        NotificationChannel(
          CHANNEL_NOTICES,
          config.labels.notifications,
          NotificationManager.IMPORTANCE_DEFAULT,
        ),
        NotificationChannel(CHANNEL_ONGOING, config.labels.ongoing, NotificationManager.IMPORTANCE_LOW),
      )
    )
  }

  /**
   * The color behind the small icon, from `gw_notification_color`, read at
   * each post so it follows the phone's light or dark mode.
   */
  private val accent: Int
    get() = context.getColor(R.color.gw_notification_color)

  /** Whether a notification can show now. */
  val allowed: Boolean
    get() =
      config.notifications &&
        context.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) ==
          PackageManager.PERMISSION_GRANTED &&
        NotificationManagerCompat.from(context).areNotificationsEnabled()

  /**
   * Where the phone's permission stands: `granted`, `denied` once the person
   * refused the shell's prompt, and otherwise `default`, as not yet asked.
   * Android doesn't keep that apart itself.
   */
  val permission: String
    get() =
      when {
        NotificationManagerCompat.from(context).areNotificationsEnabled() -> "granted"
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getBoolean(REFUSED, false) -> "denied"
        else -> "default"
      }

  /** Keeps the person's answer to the permission prompt, for [permission]. */
  internal fun keepAnswer(granted: Boolean) =
    context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putBoolean(REFUSED, !granted).apply()

  /**
   * Shows a Notice (`heading`, `body`, `tag`, `link`), or returns false when
   * notifications are off or not allowed, for the view to show it itself.
   */
  fun show(notice: JSONObject): Boolean =
    post(
      heading = notice.optString("heading"),
      body = notice.optString("body").ifEmpty { null },
      tag = notice.optString("tag").ifEmpty { null },
      link = notice.optString("link").ifEmpty { null },
      silent = false,
    ) != null

  /**
   * Shows a push's `PushPayload`: its ongoing work when it has some,
   * otherwise a notification. False when it isn't a payload or can't show.
   * `service` is the base URL the push came from, which a relative `image`
   * resolves against; it falls back to `config.url`. A `PushClose` takes
   * back the notifications and ongoing work with its tags instead. With
   * `expires`, the system takes it away then, and one already expired only
   * takes back what's showing.
   *
   * A notification with an `image` shows at once, then gains the picture
   * once it's fetched, with the WebView's cookies and the subscription's
   * headers so it can sit behind the service's sign-in.
   */
  fun showPush(payload: JSONObject, service: String? = null): Boolean {
    payload.optJSONArray("close")?.let { tags ->
      val manager = context.getSystemService(NotificationManager::class.java)

      for (index in 0 until tags.length()) {
        val tag = tags.optString(index).ifEmpty { continue }

        manager.cancel(tag, 0)
        manager.cancel(ONGOING_TAG + tag, 0)
      }

      return true
    }

    val ongoing = payload.optJSONObject("ongoing")

    if (ongoing != null && ongoing.optBoolean("cancel", false)) {
      val id = ongoing.optString("id").ifEmpty { return false }
      context.getSystemService(NotificationManager::class.java).cancel(ONGOING_TAG + id, 0)
      return true
    }

    val title = payload.optString("title").ifEmpty { return false }
    val link = payload.optString("link").ifEmpty { null }
    val expires = payload.optLong("expires", 0L).takeIf { it > 0 }

    if (ongoing != null) return showOngoing(title, ongoing, link, expires = expires)

    val body = payload.optString("body").ifEmpty { null }
    val tag = payload.optString("tag").ifEmpty { null }
    val timeout = timeLeft(expires)

    if (timeout != null && timeout <= 0) {
      tag?.let { context.getSystemService(NotificationManager::class.java).cancel(it, 0) }
      return true
    }

    val silent = payload.optString("level") == "passive"
    val actions = actionsOf(payload)
    val id =
      post(title, body, tag, link, silent, actions, service = service, timeout = timeout) ?: return false
    val image = imageUrl(payload.optString("image"), service) ?: return true

    pictures.execute {
      val picture = fetchPicture(image, service) ?: return@execute

      // Don't bring back a notification the person already swiped away
      val showing =
        context.getSystemService(NotificationManager::class.java).activeNotifications.any {
          it.tag == tag && it.id == id
        }

      // This post replaces the first one's timeout, so it needs the time left by now
      val remaining = timeLeft(expires)

      if (showing && (remaining == null || remaining > 0)) {
        post(title, body, tag, link, silent, actions, picture, id, service, remaining)
      }
    }

    return true
  }

  /** The milliseconds until `expires`, zero or less once it's passed, or null without one. */
  private fun timeLeft(expires: Long?): Long? = expires?.let { it - System.currentTimeMillis() }

  /** The payload's `image` as a full URL, or null when it has none or nothing to resolve it against. */
  private fun imageUrl(image: String, service: String?): String? {
    if (image.isEmpty()) return null

    val base = service ?: config.url

    return runCatching { if (base == null) URL(image) else URL(URL(base), image) }.getOrNull()?.toString()
  }

  /** Downloads a picture, scaled down to fit a notification, or null on any failure. */
  private fun fetchPicture(url: String, service: String?): Bitmap? =
    runCatching {
        val connection = URL(url).openConnection() as HttpURLConnection

        try {
          connection.connectTimeout = 10_000
          connection.readTimeout = 10_000

          service?.let { Push.headers(context, it) }?.let { headers ->
            headers.keys().forEach { connection.setRequestProperty(it, headers.getString(it)) }
          }

          // The WebView's cookies are fresher than any saved with the subscription
          runCatching { CookieManager.getInstance().getCookie(url) }
            .getOrNull()
            ?.let { connection.setRequestProperty("Cookie", it) }

          if (connection.responseCode !in 200..299) return@runCatching null

          decodePicture(connection.inputStream.use { it.readBytes() })
        } finally {
          connection.disconnect()
        }
      }
      .getOrNull()

  /** Decodes a picture at no more than [PICTURE_WIDTH] wide, keeping the notification's parcel small. */
  private fun decodePicture(bytes: ByteArray): Bitmap? {
    val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }

    BitmapFactory.decodeByteArray(bytes, 0, bytes.size, bounds)

    if (bounds.outWidth <= 0) return null

    var sample = 1

    while (bounds.outWidth / (sample * 2) >= PICTURE_WIDTH) sample *= 2

    return BitmapFactory.decodeByteArray(bytes, 0, bytes.size, BitmapFactory.Options().apply { inSampleSize = sample })
  }

  /** A parsed notification button: either a page link or an in-place request. */
  private sealed class ActionSpec {
    abstract val title: String

    data class Link(override val title: String, val link: String) : ActionSpec()

    data class Request(
      override val title: String,
      val path: String,
      val method: String,
      val body: String?,
      val replyField: String?,
      val replyPlaceholder: String?,
      val link: String?,
    ) : ActionSpec()
  }

  /** A payload's `actions`, each a link button or an in-place request. */
  private fun actionsOf(payload: JSONObject): List<ActionSpec> {
    val actions = payload.optJSONArray("actions") ?: return emptyList()

    return (0 until actions.length()).mapNotNull { index ->
      val action = actions.optJSONObject(index) ?: return@mapNotNull null
      val request = action.optJSONObject("request")
      val reply = action.optJSONObject("reply")
      val link = action.optString("link").ifEmpty { null }

      if (request != null) {
        val path = request.optString("path").ifEmpty { return@mapNotNull null }
        val title =
          action.optString("title").ifEmpty {
            if (reply != null) config.labels.reply else return@mapNotNull null
          }
        val method = request.optString("method").ifEmpty { "POST" }
        val body = request.optJSONObject("body")?.toString()
        val replyField = reply?.let { it.optString("field").ifEmpty { "reply" } }
        val replyPlaceholder =
          reply?.let { it.optString("placeholder").ifEmpty { config.labels.replyHint } }

        ActionSpec.Request(
          title = title,
          path = path,
          method = method,
          body = body,
          replyField = replyField,
          replyPlaceholder = replyPlaceholder,
          link = link,
        )
      } else {
        val title = action.optString("title").ifEmpty { return@mapNotNull null }
        val page = link ?: return@mapNotNull null

        ActionSpec.Link(title = title, link = page)
      }
    }
  }

  /**
   * Ongoing work (`id`, `status`, `progress`, `started`, `done`, `cancel`):
   * each call with the same id updates one notification, promoted to a Live
   * Update on Android 16, or cancels it when `cancel` is true. With `started`,
   * it shows a timer counting up from then. `subText` names where the work
   * runs, such as which of several services it came from, beside the app's name.
   * `expires`, in Unix milliseconds, is when the system takes it away; once
   * passed, it cancels as `cancel` does.
   */
  fun showOngoing(
    title: String,
    ongoing: JSONObject,
    link: String?,
    subText: String? = null,
    expires: Long? = null,
  ): Boolean {
    val id = ongoing.optString("id").ifEmpty { return false }
    val timeout = timeLeft(expires)

    if (ongoing.optBoolean("cancel", false) || (timeout != null && timeout <= 0)) {
      context.getSystemService(NotificationManager::class.java).cancel(ONGOING_TAG + id, 0)
      return true
    }

    if (!allowed) return false

    val status = ongoing.optString("status")
    val done = ongoing.optBoolean("done", false)
    val progress = ongoing.optJSONObject("progress")
    val value = progress?.optInt("value") ?: 0
    val max = progress?.optInt("max") ?: 0
    val started = ongoing.optLong("started", 0L)
    val builder =
      Notification.Builder(context, CHANNEL_ONGOING)
        .setSmallIcon(R.drawable.gw_notification_icon)
        .setColor(accent)
        .setContentTitle(title)
        .setContentText(status)
        .apply { subText?.let(::setSubText) }
        .setContentIntent(tapIntent(link, id))
        .setOngoing(!done)
        .setAutoCancel(done)
        .setOnlyAlertOnce(true)

    timeout?.let(builder::setTimeoutAfter)

    // The system ticks the timer itself, so it needs no push to stay right
    if (started > 0 && !done) {
      builder.setWhen(started).setShowWhen(true).setUsesChronometer(true)
    }

    if (!done && Build.VERSION.SDK_INT >= Build.VERSION_CODES.BAKLAVA) {
      val style = Notification.ProgressStyle().setProgressIndeterminate(progress == null)

      if (progress != null) {
        style.setProgressSegments(listOf(Notification.ProgressStyle.Segment(max.coerceAtLeast(1))))
        style.setProgress(value)
      }

      builder.setStyle(style).setShortCriticalText(status.take(7))

      // Android 16.0 has Live Updates but not this request for one
      if (Build.VERSION.SDK_INT_FULL >= Build.VERSION_CODES_FULL.BAKLAVA_1) {
        builder.setRequestPromotedOngoing(true)
      }
    } else if (!done) {
      builder.setProgress(max, value, progress == null)
    }

    @Suppress("MissingPermission")
    NotificationManagerCompat.from(context).notify(ONGOING_TAG + id, 0, builder.build())

    return true
  }

  /** Re-posts a notification with `answerFailed` and its tap link when an in-place action fails. */
  internal fun showFailure(title: String, tag: String?, id: Int, link: String?) {
    post(
      heading = title,
      body = config.labels.answerFailed,
      tag = tag,
      link = link,
      silent = false,
      id = id,
    )
  }

  private fun post(
    heading: String,
    body: String?,
    tag: String?,
    link: String?,
    silent: Boolean,
    actions: List<ActionSpec> = emptyList(),
    picture: Bitmap? = null,
    id: Int? = null,
    service: String? = null,
    timeout: Long? = null,
  ): Int? {
    if (!allowed || heading.isEmpty()) return null

    val number = id ?: if (tag == null) nextId() else 0
    // Its own for each notification showing: intents that differ only in their
    // extras are one to Android, so with a shared key a button would send the
    // request of a later notification with the same heading
    val key = tag ?: "$heading#$number"

    val notification =
      NotificationCompat.Builder(context, CHANNEL_NOTICES)
        .setSmallIcon(R.drawable.gw_notification_icon)
        .setColor(accent)
        .setContentTitle(heading)
        .apply { body?.let(::setContentText) }
        .setContentIntent(tapIntent(link, key))
        .apply {
          // Android shows the first three
          actions.take(3).forEachIndexed { index, spec ->
            when (spec) {
              is ActionSpec.Link -> addAction(0, spec.title, tapIntent(spec.link, "$key#$index"))
              is ActionSpec.Request -> {
                if (config.answerInPlace && service != null) {
                  val intent =
                    Intent(context, PushActionReceiver::class.java).apply {
                      putExtra(PushActionReceiver.EXTRA_SERVICE, service)
                      putExtra(PushActionReceiver.EXTRA_PATH, spec.path)
                      putExtra(PushActionReceiver.EXTRA_METHOD, spec.method)
                      spec.body?.let { putExtra(PushActionReceiver.EXTRA_BODY, it) }
                      spec.replyField?.let { putExtra(PushActionReceiver.EXTRA_REPLY_FIELD, it) }
                      tag?.let { putExtra(PushActionReceiver.EXTRA_TAG, it) }
                      putExtra(PushActionReceiver.EXTRA_ID, number)
                      (spec.link ?: link)?.let { putExtra(PushActionReceiver.EXTRA_LINK, it) }
                      putExtra(PushActionReceiver.EXTRA_TITLE, heading)
                    }
                  val flags =
                    (if (spec.replyField != null) PendingIntent.FLAG_MUTABLE else PendingIntent.FLAG_IMMUTABLE) or
                      PendingIntent.FLAG_UPDATE_CURRENT
                  val pending = PendingIntent.getBroadcast(context, "$key#$index".hashCode(), intent, flags)
                  val builder = NotificationCompat.Action.Builder(0, spec.title, pending)

                  if (spec.replyField != null) {
                    val remoteInput =
                      RemoteInput.Builder(PushActionReceiver.KEY_REPLY_TEXT)
                        .setLabel(spec.replyPlaceholder ?: config.labels.replyHint)
                        .build()

                    builder.addRemoteInput(remoteInput)
                  }

                  addAction(builder.build())
                } else {
                  addAction(0, spec.title, tapIntent(spec.link ?: link, "$key#$index"))
                }
              }
            }
          }
        }
        .apply {
          // Its first post already made a sound, so adding the picture stays quiet
          picture?.let {
            setLargeIcon(it)
            setStyle(NotificationCompat.BigPictureStyle().bigPicture(it).bigLargeIcon(null as Bitmap?))
            setOnlyAlertOnce(true)
            setSilent(true)
          }
        }
        .setAutoCancel(true)
        .apply { if (picture == null) setSilent(silent) }
        .apply { timeout?.let(::setTimeoutAfter) }
        .build()

    @Suppress("MissingPermission")
    NotificationManagerCompat.from(context).notify(tag, number, notification)

    return number
  }

  /**
   * The next untagged notification's id, saved so a restarted process doesn't
   * replace one still in the shade. With nothing saved yet, as after an update,
   * it starts past those showing.
   */
  private fun nextId(): Int =
    synchronized(idLock) {
      val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
      val last =
        if (prefs.contains(LAST_ID)) {
          prefs.getInt(LAST_ID, 0)
        } else {
          context
            .getSystemService(NotificationManager::class.java)
            .activeNotifications
            .filter { it.tag == null }
            .maxOfOrNull { it.id }
            ?.coerceAtLeast(0) ?: 0
        }
      // Back to 1 after the largest, as 0 is the tagged ones'
      val next = last % Int.MAX_VALUE + 1

      prefs.edit().putInt(LAST_ID, next).apply()
      next
    }

  /** Opens the app's launcher activity, at `link` when there is one. */
  private fun tapIntent(link: String?, key: String): PendingIntent =
    ShellIntents.openAppPendingIntent(context, link, key.hashCode())

  companion object {
    const val CHANNEL_NOTICES = "groundwork.notices"
    const val CHANNEL_ONGOING = "groundwork.ongoing"

    private const val ONGOING_TAG = "groundwork.ongoing."
    private const val PICTURE_WIDTH = 1024
    private const val PREFS = "groundwork.notifications"
    private const val LAST_ID = "lastId"
    private const val REFUSED = "refused"
    private val idLock = Any()
    private val pictures = Executors.newSingleThreadExecutor()
  }
}
