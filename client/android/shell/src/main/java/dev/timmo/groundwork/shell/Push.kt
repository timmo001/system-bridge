/**
 * Pushes through UnifiedPush, with the embedded FCM distributor where the
 * phone has no distributor. The shell registers one instance per service,
 * then posts the endpoint and its keys to the service's `push/subscriptions`
 * as the push contract describes, and shows each `PushPayload` it receives.
 */
package dev.timmo.groundwork.shell

import android.app.Activity
import android.content.Context
import android.os.Handler
import android.os.Looper
import android.webkit.CookieManager
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.Executors
import org.json.JSONObject
import org.unifiedpush.android.connector.FailedReason
import org.unifiedpush.android.connector.PushService
import org.unifiedpush.android.connector.UnifiedPush
import org.unifiedpush.android.connector.data.PushEndpoint
import org.unifiedpush.android.connector.data.PushMessage

object Push {
  private const val PREFS = "groundwork.push"
  private val io = Executors.newSingleThreadExecutor()
  private val main = Handler(Looper.getMainLooper())
  private val waiting = ConcurrentHashMap<String, (String) -> Unit>()

  /**
   * Subscribes to a service's pushes with `{ service, client, headers }`, the
   * view's `MobilePushOptions`, and calls `done` with the push state once the
   * service has the endpoint.
   */
  fun subscribe(activity: Activity, params: JSONObject, done: (String) -> Unit) {
    val service = params.getString("service")
    val headers = params.optJSONObject("headers") ?: JSONObject()

    io.execute {
      val key =
        runCatching {
            val (status, body) = request("GET", resolve(service, "push/vapid-key"), headers, null)
            if (status in 200..299) JSONObject(body).getString("publicKey") else null
          }
          .getOrNull()

      main.post {
        if (key == null) return@post done("default")

        // Subscribing again keeps the endpoint until the new one arrives, so
        // `state` stays subscribed meanwhile and `unsubscribe` can still reach
        // the service
        val endpoint = saved(activity, service)?.optString("endpoint")?.ifEmpty { null }
        val record = JSONObject(params.toString()).apply { endpoint?.let { put("endpoint", it) } }

        prefs(activity).edit().putString(service, record.toString()).apply()
        waiting[service] = done
        UnifiedPush.tryUseCurrentOrDefaultDistributor(activity) { found ->
          // No distributor app on the phone: use the one embedded in the app
          if (!found) UnifiedPush.saveDistributor(activity, activity.packageName)
          UnifiedPush.register(
            activity,
            service,
            params.optJSONObject("client")?.optString("name"),
            key,
          )
        }
      }
    }
  }

  /** Stops a service's pushes, here and at the service. */
  fun unsubscribe(context: Context, params: JSONObject, done: () -> Unit) {
    val service = params.getString("service")
    val saved = saved(context, service)

    UnifiedPush.unregister(context, service)
    prefs(context).edit().remove(service).apply()
    io.execute {
      saved?.optString("endpoint")?.ifEmpty { null }?.let { endpoint -> forget(service, saved, endpoint) }
      main.post(done)
    }
  }

  /** `subscribed` when any service has the endpoint, as the view's `pushState`. */
  fun state(context: Context): String =
    if (prefs(context).all.values.any { (it as? String)?.let(::JSONObject)?.has("endpoint") == true })
      "subscribed"
    else "default"

  internal fun onEndpoint(context: Context, service: String, endpoint: PushEndpoint) {
    val saved = saved(context, service) ?: return
    val keys = endpoint.pubKeySet ?: return finish(service, "default")
    val subscription =
      JSONObject()
        .put("endpoint", endpoint.url)
        .put("keys", JSONObject().put("p256dh", keys.pubKey).put("auth", keys.auth))
        .put("client", saved.optJSONObject("client") ?: JSONObject())

    io.execute {
      val (status, _) =
        runCatching {
            request(
              "POST",
              resolve(service, "push/subscriptions"),
              saved.optJSONObject("headers") ?: JSONObject(),
              subscription.toString(),
            )
          }
          .getOrDefault(0 to "")
      val ok = status in 200..299

      if (ok) prefs(context).edit().putString(service, saved.put("endpoint", endpoint.url).toString()).apply()
      finish(service, if (ok) "subscribed" else "default")
    }
  }

  /** The headers a service's subscription was made with, such as its sign-in, or null when it has none. */
  fun headers(context: Context, service: String): JSONObject? = saved(context, service)?.optJSONObject("headers")

  /**
   * Sends a notification action's request in place of the shell, for an app
   * that keeps its own client and sign-in. Install one in [actionSender].
   */
  fun interface ActionSender {
    /**
     * Sends [method] (`POST`, `PUT` or `DELETE`, upper case) to [path],
     * relative to the [service] URL the push was subscribed under, with
     * [bodyJson] as the JSON body when it isn't null. Returns the HTTP status
     * and response text; a 2xx status clears the notification, anything else
     * shows it again as failed.
     *
     * Called on the shell's push I/O thread, never the main thread, so it can
     * block on the request. Resolving [path] and refusing targets outside the
     * service's origin is up to the sender. A thrown exception counts as a
     * failure, `0 to ""`.
     */
    fun send(context: Context, service: String, method: String, path: String, bodyJson: String?): Pair<Int, String>
  }

  /**
   * The app's own [ActionSender] for in-place notification actions, or null
   * (the default) for the shell's, which posts with the subscription's stored
   * headers. Set it before a push can arrive, such as in
   * `Application.onCreate`. The shell still refuses methods other than
   * `POST`, `PUT` and `DELETE` before calling it.
   */
  @Volatile var actionSender: ActionSender? = null

  /**
   * Sends an in-place notification action back to its service, through
   * [actionSender] when one is set. Without one, refuses cross-origin targets
   * so stored auth headers cannot leak, and falls back to the WebView's
   * cookies only when no `Authorization` header is stored.
   */
  internal fun sendAction(
    context: Context,
    service: String,
    method: String,
    path: String,
    bodyJson: String?,
  ): Pair<Int, String> =
    runCatching {
        val verb =
          when (method.uppercase()) {
            "POST",
            "PUT",
            "DELETE" -> method.uppercase()
            else -> return 0 to "Unsupported method"
          }

        actionSender?.let {
          return@runCatching it.send(context, service, verb, path, bodyJson)
        }

        val base = URL(service)
        val target = URL(base, path)

        if (!sameOrigin(base, target)) return 0 to "Cross-origin action refused"

        val requestHeaders = JSONObject()
        var hasAuth = false

        headers(context, service)?.let { stored ->
          stored.keys().forEach { key ->
            if (key.equals("authorization", ignoreCase = true)) hasAuth = true
            requestHeaders.put(key, stored.getString(key))
          }
        }

        if (!hasAuth) {
          runCatching { CookieManager.getInstance().getCookie(target.toString()) }
            .getOrNull()
            ?.takeIf { it.isNotEmpty() }
            ?.let { requestHeaders.put("Cookie", it) }
        }

        request(verb, target, requestHeaders, bodyJson)
      }
      .getOrDefault(0 to "")

  /** Runs [sendAction] on the push I/O executor and passes the result to [done]. */
  internal fun sendActionAsync(
    context: Context,
    service: String,
    method: String,
    path: String,
    bodyJson: String?,
    done: (Pair<Int, String>) -> Unit,
  ) {
    io.execute { done(sendAction(context, service, method, path, bodyJson)) }
  }

  private fun sameOrigin(a: URL, b: URL): Boolean {
    val protocol = b.protocol.lowercase()
    if (protocol != "http" && protocol != "https") return false

    val portA = if (a.port != -1) a.port else a.defaultPort
    val portB = if (b.port != -1) b.port else b.defaultPort

    return a.protocol.equals(b.protocol, ignoreCase = true) &&
      a.host.equals(b.host, ignoreCase = true) &&
      portA == portB
  }

  internal fun onFailed(service: String) = finish(service, "default")

  internal fun onUnregistered(context: Context, service: String) {
    val saved = saved(context, service) ?: return

    prefs(context).edit().remove(service).apply()
    io.execute { saved.optString("endpoint").ifEmpty { null }?.let { forget(service, saved, it) } }
  }

  private fun finish(service: String, state: String) {
    val done = waiting.remove(service) ?: return

    main.post { done(state) }
  }

  private fun forget(service: String, saved: JSONObject, endpoint: String) {
    runCatching {
      request(
        "DELETE",
        resolve(service, "push/subscriptions"),
        saved.optJSONObject("headers") ?: JSONObject(),
        JSONObject().put("endpoint", endpoint).toString(),
      )
    }
  }

  private fun saved(context: Context, service: String): JSONObject? =
    prefs(context).getString(service, null)?.let(::JSONObject)

  private fun prefs(context: Context) = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

  private fun resolve(service: String, route: String) = URL(URL(service), route)

  private fun request(method: String, url: URL, headers: JSONObject, body: String?): Pair<Int, String> {
    val connection = url.openConnection() as HttpURLConnection

    try {
      connection.requestMethod = method
      connection.connectTimeout = 15_000
      connection.readTimeout = 15_000
      // A redirected write is sent again as a GET, so an expired sign-in's
      // login page would read as the service taking it
      connection.instanceFollowRedirects = method == "GET"
      headers.keys().forEach { connection.setRequestProperty(it, headers.getString(it)) }

      if (body != null) {
        connection.doOutput = true
        connection.setRequestProperty("content-type", "application/json")
        connection.outputStream.use { it.write(body.toByteArray()) }
      }

      val status = connection.responseCode
      val text =
        (if (status < 400) connection.inputStream else connection.errorStream)
          ?.bufferedReader()
          ?.use { it.readText() } ?: ""

      return status to text
    } finally {
      connection.disconnect()
    }
  }
}

/**
 * Receives UnifiedPush's endpoints and messages. Each message is a
 * `PushPayload`, shown as a notification or a Live Update.
 */
open class ShellPushService : PushService() {
  override fun onNewEndpoint(endpoint: PushEndpoint, instance: String) =
    Push.onEndpoint(this, instance, endpoint)

  override fun onMessage(message: PushMessage, instance: String) {
    if (!message.decrypted) return

    val payload = runCatching { JSONObject(message.content.decodeToString()) }.getOrNull() ?: return

    Notifications(this, ShellConfig.load(this)).showPush(payload, instance)
  }

  override fun onRegistrationFailed(reason: FailedReason, instance: String) = Push.onFailed(instance)

  override fun onUnregistered(instance: String) = Push.onUnregistered(this, instance)
}
