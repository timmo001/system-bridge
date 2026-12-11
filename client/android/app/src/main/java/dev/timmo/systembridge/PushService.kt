/**
 * System Bridge's pushes. The shell shows a push as a plain notification;
 * the app shows a paired computer's own: named for the computer it came
 * from, in that computer's category for its kind, with its buttons, and
 * cleared when the one on the computer closes. Ongoing work, such as a
 * backup, shows through the shell, named for its computer and kept apart
 * from the same work on another one. Anything else goes to the shell.
 */
package dev.timmo.systembridge

import android.Manifest
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import dev.timmo.groundwork.shell.Notifications
import dev.timmo.groundwork.shell.ShellConfig
import dev.timmo.groundwork.shell.ShellPushService
import org.json.JSONObject
import org.unifiedpush.android.connector.data.PushMessage

/**
 * A push tag belonging to one computer. Notification ids start at 1 on every
 * computer, so the tag a computer sends, such as `notification-1`, would
 * otherwise be the same notification on the phone for every computer.
 */
internal fun pushTag(serverId: String, tag: String) = "$serverId:$tag"

class PushService : ShellPushService() {
  override fun onMessage(message: PushMessage, instance: String) {
    val payload = runCatching { JSONObject(message.content.decodeToString()) }.getOrNull()
    val server = Servers.forPush(this, instance)

    if (!message.decrypted || payload == null || server == null) {
      super.onMessage(message, instance)
      return
    }

    // Every computer can report the same work, such as the same provider's
    // backup, so its id is made the computer's own
    payload.optJSONObject("ongoing")?.let { ongoing ->
      val title = payload.optString("title").ifEmpty { return }
      val id = ongoing.optString("id").ifEmpty { return }

      Notifications(this, ShellConfig.load(this))
        .showOngoing(
          title,
          JSONObject(ongoing.toString()).put("id", "${server.id}:$id"),
          payload.optString("link").ifEmpty { null },
          server.name,
        )
      return
    }

    // The notification closed on the computer, so it goes from here too.
    // Cancel the scoped tag, and the unscoped one a notification shown
    // before tags were scoped per computer still uses.
    payload.optString("dismiss").ifEmpty { null }?.let { tag ->
      val manager = NotificationManagerCompat.from(this)
      manager.cancel(pushTag(server.id, tag), 0)
      manager.cancel(tag, 0)
      return
    }

    show(this, server, payload)
  }

  companion object {
    /** Shows a computer's push, named for it, with a button for each action. */
    fun show(context: Context, server: Server, payload: JSONObject) {
      val notices = Notifications(context, ShellConfig.load(context))
      val title = payload.optString("title").ifEmpty { return }
      // A computer's own tag, such as notification-1, is only unique on that
      // computer. Two paired computers would otherwise replace each other's
      // notifications, and dismissing one would clear the other.
      val tag =
        payload.optString("tag").ifEmpty { null }?.let { pushTag(server.id, it) }
          ?: "${server.id}:$title"

      if (
        !notices.allowed ||
          context.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED
      ) {
        return
      }

      val channel = Channels.forPush(context, server, payload.optString("kind"))

      val builder =
        NotificationCompat.Builder(context, channel)
          .setSmallIcon(dev.timmo.groundwork.shell.R.drawable.gw_notification_icon)
          .setColor(context.getColor(dev.timmo.groundwork.shell.R.color.gw_notification_color))
          .setContentTitle(title)
          .setSubText(server.name)
          .apply { payload.optString("body").ifEmpty { null }?.let(::setContentText) }
          .setContentIntent(open(context, payload.optString("link").ifEmpty { null }, tag))
          .setAutoCancel(true)
          .setSilent(payload.optString("level") == "passive")

      val notification = payload.optLong("notification")
      val actions = payload.optJSONArray("actions")

      if (notification > 0 && actions != null) {
        for (index in 0 until actions.length()) {
          val action = actions.optJSONObject(index) ?: continue
          val id = action.optString("id").ifEmpty { continue }

          builder.addAction(
            0,
            action.optString("label").ifEmpty { id },
            PressReceiver.intent(context, server.id, notification, id, tag),
          )
        }
      }

      NotificationManagerCompat.from(context).notify(tag, 0, builder.build())
    }

    /** Opens the app on the push's page, as the shell's notifications do. */
    private fun open(context: Context, link: String?, key: String): PendingIntent {
      val intent =
        (context.packageManager.getLaunchIntentForPackage(context.packageName) ?: Intent()).apply {
          flags = Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP
          link?.let {
            action = Intent.ACTION_VIEW
            data = Uri.parse(it)
          }
        }

      return PendingIntent.getActivity(
        context,
        key.hashCode(),
        intent,
        PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
      )
    }
  }
}
