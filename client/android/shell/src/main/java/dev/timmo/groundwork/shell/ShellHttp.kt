/**
 * A signed-in request the app makes without its view, such as a widget's
 * data, with the same rules as the shell's push actions: only the service's
 * own origin gets the sign-in. Push sends through it too.
 */
package dev.timmo.groundwork.shell

import android.content.Context
import android.webkit.CookieManager
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL

/** How a [ShellHttp.request] ended. */
sealed interface ShellHttpResult {
  /** A 2xx answer. */
  class Ok(val status: Int, val bytes: ByteArray, val contentType: String?) : ShellHttpResult

  /** A 401, a 403 or a redirect, such as to a sign-in page. */
  data object SignedOut : ShellHttpResult

  /** Any other status, with the response's text. */
  data class HttpError(val status: Int, val body: String) : ShellHttpResult

  /** No answer, such as offline, a timeout, or a request refused before it was sent. */
  data class NetworkError(val cause: Throwable) : ShellHttpResult
}

object ShellHttp {
  /**
   * Sends [method] to [path], relative to the [service] URL (end it with `/`
   * to keep its own path). Blocks, so call it off the main thread.
   *
   * The sign-in is the headers [Push] stored for [service], then [headers]
   * over them. Without an `Authorization` header, the WebView's cookies for
   * the target are sent. A target on another origin than [service] is refused
   * with nothing sent, and a redirect is never followed.
   *
   * A [body] is sent as `application/json` unless [headers] name another
   * `content-type`. `PATCH` isn't supported by the platform.
   */
  fun request(
    context: Context,
    service: String,
    path: String,
    method: String = "GET",
    headers: Map<String, String> = emptyMap(),
    body: String? = null,
    connectTimeoutMs: Int = 5_000,
    readTimeoutMs: Int = 10_000,
  ): ShellHttpResult =
    try {
      val (base, target) = resolve(service, path)

      if (!sameOrigin(base, target)) {
        ShellHttpResult.NetworkError(IOException("Cross-origin request refused"))
      } else {
        send(
          method.uppercase(),
          target,
          signedHeaders(Push.storedHeaders(context, service), headers) { cookie(target) },
          body,
          contentType = "application/json".takeUnless { headers.keys.any { it.equals("content-type", ignoreCase = true) } },
          connectTimeoutMs,
          readTimeoutMs,
        )
      }
    } catch (error: Exception) {
      ShellHttpResult.NetworkError(error)
    }

  internal fun resolve(service: String, path: String): Pair<URL, URL> {
    val base = URL(service)

    return base to URL(base, path)
  }

  internal fun sameOrigin(a: URL, b: URL): Boolean {
    val protocol = b.protocol.lowercase()
    if (protocol != "http" && protocol != "https") return false
    if (listOf(a, b).any { it.host.isEmpty() || it.userInfo != null }) return false

    val portA = if (a.port != -1) a.port else a.defaultPort
    val portB = if (b.port != -1) b.port else b.defaultPort

    return a.protocol.equals(b.protocol, ignoreCase = true) &&
      a.host.equals(b.host, ignoreCase = true) &&
      portA == portB
  }

  /**
   * [stored] with [headers] over them, and [cookie] when that leaves neither an
   * `Authorization` nor a `Cookie` header.
   */
  internal fun signedHeaders(
    stored: Map<String, String>,
    headers: Map<String, String> = emptyMap(),
    cookie: () -> String?,
  ): Map<String, String> {
    val own = headers.keys.mapTo(mutableSetOf()) { it.lowercase() }
    val signed = LinkedHashMap(stored.filterKeys { it.lowercase() !in own })

    signed.putAll(headers)

    if (signed.keys.none { it.equals("authorization", ignoreCase = true) || it.equals("cookie", ignoreCase = true) }) {
      cookie()?.takeIf { it.isNotEmpty() }?.let { signed["Cookie"] = it }
    }

    return signed
  }

  /** The WebView's cookies for [url], or null without a WebView to ask. */
  internal fun cookie(url: URL): String? = runCatching { CookieManager.getInstance().getCookie(url.toString()) }.getOrNull()

  /** One exchange, as a [ShellHttpResult]. */
  internal fun send(
    method: String,
    url: URL,
    headers: Map<String, String>,
    body: String?,
    contentType: String?,
    connectTimeoutMs: Int,
    readTimeoutMs: Int,
  ): ShellHttpResult =
    exchange(method, url, headers, body, contentType, connectTimeoutMs, readTimeoutMs) { connection, status ->
      when {
        status in 200..299 ->
          ShellHttpResult.Ok(status, connection.inputStream.use { it.readBytes() }, connection.contentType)
        status == 401 || status == 403 || status in REDIRECTS -> ShellHttpResult.SignedOut
        else -> ShellHttpResult.HttpError(status, text(connection, status))
      }
    }

  /**
   * Never follows a redirect: the platform would send `Cookie` and headers such
   * as `X-API-Key` on to another origin.
   */
  internal fun <T> exchange(
    method: String,
    url: URL,
    headers: Map<String, String>,
    body: String?,
    contentType: String?,
    connectTimeoutMs: Int,
    readTimeoutMs: Int,
    read: (HttpURLConnection, Int) -> T,
  ): T {
    val connection = url.openConnection() as HttpURLConnection

    try {
      connection.requestMethod = method
      connection.connectTimeout = connectTimeoutMs
      connection.readTimeout = readTimeoutMs
      connection.instanceFollowRedirects = false
      headers.forEach { (name, value) -> connection.setRequestProperty(name, value) }

      if (body != null) {
        connection.doOutput = true
        contentType?.let { connection.setRequestProperty("content-type", it) }
        connection.outputStream.use { it.write(body.toByteArray()) }
      }

      return read(connection, connection.responseCode)
    } finally {
      connection.disconnect()
    }
  }

  internal fun text(connection: HttpURLConnection, status: Int): String =
    (if (status < 400) connection.inputStream else connection.errorStream)?.bufferedReader()?.use { it.readText() } ?: ""

  private val REDIRECTS = setOf(301, 302, 303, 307, 308)
}
