/**
 * The one way to open a page of the app from outside it: notifications, the
 * quick settings tile, shortcuts and widgets all build their tap here.
 */
package dev.timmo.groundwork.shell

import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.net.Uri

object ShellIntents {
  /**
   * Opens the app's launcher activity, at [link] when there is one: a URL on
   * an allowed origin or the app's own scheme, as `deepLinkUrl` reads it. An
   * app already open keeps its activity, which gets the link.
   */
  fun openApp(context: Context, link: String? = null): Intent =
    page(context.packageManager.getLaunchIntentForPackage(context.packageName) ?: Intent(), link)

  /**
   * [openApp] for a notification, tile or widget to send. Two with the same
   * [requestCode] and [link] are one, so give each tap without a link its own.
   */
  fun openAppPendingIntent(context: Context, link: String? = null, requestCode: Int = 0): PendingIntent =
    PendingIntent.getActivity(
      context,
      requestCode,
      openApp(context, link),
      PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
    )

  /** [intent] set to bring its activity to the front, at [link] when there is one. */
  internal fun page(intent: Intent, link: String?): Intent =
    intent.apply {
      flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP
      link?.let {
        action = Intent.ACTION_VIEW
        data = Uri.parse(it)
      }
    }
}
