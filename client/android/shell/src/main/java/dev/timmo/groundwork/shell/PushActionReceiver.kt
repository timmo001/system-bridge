/**
 * Handles background notification action taps and inline replies when
 * `answerInPlace` is enabled: posts the action's request to the service on a
 * background thread, cancels the notification on success, or re-posts it with
 * `answerFailed` so an answer is never silently lost.
 */
package dev.timmo.groundwork.shell

import android.app.NotificationManager
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import androidx.core.app.RemoteInput
import org.json.JSONObject

class PushActionReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    val service = intent.getStringExtra(EXTRA_SERVICE) ?: return
    val path = intent.getStringExtra(EXTRA_PATH) ?: return
    val method = intent.getStringExtra(EXTRA_METHOD)?.ifEmpty { "POST" } ?: "POST"
    val rawBody = intent.getStringExtra(EXTRA_BODY)
    val replyField = intent.getStringExtra(EXTRA_REPLY_FIELD)
    val tag = intent.getStringExtra(EXTRA_TAG)
    val id = intent.getIntExtra(EXTRA_ID, 0)
    val link = intent.getStringExtra(EXTRA_LINK)
    val title = intent.getStringExtra(EXTRA_TITLE).orEmpty()

    val bodyJson =
      if (replyField != null) {
        val replyText =
          RemoteInput.getResultsFromIntent(intent)?.getCharSequence(KEY_REPLY_TEXT)?.toString()
            ?: return
        val merged =
          rawBody?.let { runCatching { JSONObject(it) }.getOrNull() } ?: JSONObject()

        merged.put(replyField, replyText).toString()
      } else {
        rawBody
      }

    val pending = goAsync()
    val appContext = context.applicationContext

    Push.sendActionAsync(appContext, service, method, path, bodyJson) { (status, _) ->
      try {
        if (status in 200..299) {
          appContext.getSystemService(NotificationManager::class.java).cancel(tag, id)
        } else {
          val config = ShellConfig.load(appContext)
          val heading = title.ifEmpty { config.labels.notifications }

          Notifications(appContext, config).showFailure(heading, tag, id, link)
        }
      } finally {
        pending.finish()
      }
    }
  }

  companion object {
    const val KEY_REPLY_TEXT = "groundwork.push.reply"
    const val EXTRA_SERVICE = "groundwork.push.service"
    const val EXTRA_PATH = "groundwork.push.path"
    const val EXTRA_METHOD = "groundwork.push.method"
    const val EXTRA_BODY = "groundwork.push.body"
    const val EXTRA_REPLY_FIELD = "groundwork.push.replyField"
    const val EXTRA_TAG = "groundwork.push.tag"
    const val EXTRA_ID = "groundwork.push.id"
    const val EXTRA_LINK = "groundwork.push.link"
    const val EXTRA_TITLE = "groundwork.push.title"
  }
}
