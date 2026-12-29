/**
 * The files another app shared, each at an unguessable address on the app's
 * own origin: read from their provider only when asked for, and only by an
 * allowed origin.
 */
package dev.timmo.groundwork.shell

import android.content.ContentResolver
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.SystemClock
import android.provider.OpenableColumns
import android.webkit.MimeTypeMap
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import androidx.webkit.WebViewAssetLoader
import java.io.InputStream
import java.net.URL
import java.security.SecureRandom
import org.json.JSONArray
import org.json.JSONObject

class SharedFiles(private val context: Context) {
  private val store = SharedStore(SystemClock::elapsedRealtime)
  // Not the activity's, which a provider that never answers would then hold
  private val resolver = context.applicationContext.contentResolver

  /** The files the intent shares, in order, less any the page mustn't read. */
  fun urisOf(intent: Intent): List<Uri> {
    val streams =
      runCatching {
          if (intent.action == Intent.ACTION_SEND_MULTIPLE) {
            intent.getParcelableArrayListExtra(Intent.EXTRA_STREAM, Uri::class.java)
          } else {
            listOfNotNull(intent.getParcelableExtra(Intent.EXTRA_STREAM, Uri::class.java))
          }
        }
        .getOrNull()
        ?.filterNotNull()
        .orEmpty()

    // Android mirrors EXTRA_STREAM into clipData, so the two are never added
    // up. A share of text may carry a preview thumbnail there and nowhere
    // else, which isn't a file the person shared
    val uris = streams.ifEmpty { if (intent.hasExtra(Intent.EXTRA_TEXT)) emptyList() else clipUris(intent) }

    return uris.distinct().filter(::accepts).take(SharedStore.CAPACITY)
  }

  /** The files before their providers are asked about them. */
  internal fun pending(uris: List<Uri>, intentType: String?) = PendingFiles(resolver, uris, intentType)

  /**
   * Keeps each file and describes it as the view's `SharedFile`, with what's
   * known of it, asking its provider nothing.
   */
  internal fun register(pending: PendingFiles): JSONArray {
    val extensions = MimeTypeMap.getSingleton()
    val files = JSONArray()

    for (file in pending.files) {
      val uri = file.uri
      val given = file.name?.takeUnless { it.isBlank() } ?: uri.lastPathSegment?.takeUnless { it.isBlank() }
      val type =
        SharedRules.typeOf(
          file.type,
          pending.intentType,
          given?.substringAfterLast('.', "")?.lowercase()?.let(extensions::getMimeTypeFromExtension),
        )
      val name = given ?: listOfNotNull("shared-file", extensions.getExtensionFromMimeType(type)).joinToString(".")
      val id = store.add(SharedEntry(type) { resolver.openInputStream(uri) })

      files.put(
        JSONObject()
          .put("id", id)
          .put("name", name)
          .put("type", type)
          .put("url", "${ShellActivity.APP_ORIGIN}$PATH_PREFIX$id")
          .apply { file.size?.let { put("size", it) } },
      )
    }

    return files
  }

  /** Answers a request for a shared file's address; null for every other address. */
  fun intercept(request: WebResourceRequest, allowedOrigins: Set<String>): WebResourceResponse? {
    val url = request.url
    val path = url.path ?: return null

    if (url.scheme != "https" || url.host != WebViewAssetLoader.DEFAULT_DOMAIN || !path.startsWith(PATH_PREFIX)) {
      return null
    }

    val reply =
      SharedRules.answer(request.method, path.removePrefix(PATH_PREFIX), request.requestHeaders, allowedOrigins, store)

    return WebResourceResponse(reply.type, null, reply.status, reply.reason, reply.headers, reply.body)
  }

  fun release(ids: Iterable<String>) = store.release(ids)

  fun clear() = store.clear()

  private fun clipUris(intent: Intent): List<Uri> {
    val clip = intent.clipData ?: return emptyList()

    return (0 until clip.itemCount).mapNotNull { clip.getItemAt(it).uri }
  }

  private fun accepts(uri: Uri): Boolean =
    SharedRules.accepts(uri.scheme, uri.authority, context.packageName) {
      context.packageManager.resolveContentProvider(it, 0)?.packageName
    }

  companion object {
    const val PATH_PREFIX = "/__groundwork_share/"
  }
}

/** One share's files and what their providers have said of them so far. */
internal class PendingFiles(private val resolver: ContentResolver, uris: List<Uri>, val intentType: String?) {
  class File(val uri: Uri) {
    @Volatile var name: String? = null
    @Volatile var size: Long? = null
    @Volatile var type: String? = null
  }

  val files = uris.map(::File)

  /** Asks for each file's name, size and type. Blocks, so call it off the main thread. */
  fun ask() {
    val columns = arrayOf(OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE)

    for (file in files) {
      runCatching {
        resolver.query(file.uri, columns, null, null, null)?.use { cursor ->
          if (!cursor.moveToFirst()) return@use

          val name = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME)
          val bytes = cursor.getColumnIndex(OpenableColumns.SIZE)

          if (name >= 0) file.name = cursor.getString(name)
          if (bytes >= 0 && !cursor.isNull(bytes)) file.size = cursor.getLong(bytes).takeIf { it >= 0 }
        }
      }
      file.type = runCatching { resolver.getType(file.uri) }.getOrNull()
    }
  }
}

internal class SharedEntry(val type: String, val open: () -> InputStream?)

/** The files being served, by token: the newest `CAPACITY`, each for `TTL_MS`. */
internal class SharedStore(private val now: () -> Long) {
  private val entries = LinkedHashMap<String, Pair<SharedEntry, Long>>()
  private val random = SecureRandom()

  @Synchronized
  fun add(entry: SharedEntry): String {
    val token = ByteArray(16).also(random::nextBytes).joinToString("") { "%02x".format(it) }

    entries[token] = entry to now()
    while (entries.size > CAPACITY) entries.remove(entries.keys.first())

    return token
  }

  @Synchronized
  fun get(token: String): SharedEntry? {
    val (entry, added) = entries[token] ?: return null

    if (now() - added < TTL_MS) return entry

    entries.remove(token)
    return null
  }

  @Synchronized
  fun release(tokens: Iterable<String>) {
    tokens.forEach(entries::remove)
  }

  @Synchronized fun clear() = entries.clear()

  companion object {
    const val CAPACITY = 128
    const val TTL_MS = 30 * 60 * 1000L
  }
}

internal class SharedReply(
  val status: Int,
  val reason: String,
  val headers: Map<String, String>,
  val type: String = "text/plain",
  val body: InputStream = ByteArray(0).inputStream(),
)

/** Which files are taken and who may read them, apart from Android so it's tested. */
internal object SharedRules {
  private val token = Regex("[0-9a-f]{32}")
  private val mime = Regex("[\\w.+-]+/[\\w.+-]+")

  fun accepts(scheme: String?, authority: String?, packageName: String, providerPackage: (String) -> String?): Boolean {
    // `file://` would let another app have the page read this app's own storage
    if (!"content".equals(scheme, ignoreCase = true)) return false

    // Android takes `10@authority` for user 10's provider and drops the
    // number when it opens it
    val name = authority?.substringAfterLast('@')?.takeUnless { it.isEmpty() } ?: return false

    if (name == packageName || name.startsWith("$packageName.")) return false

    return providerPackage(name) != packageName
  }

  /** The first of these that's a MIME type, without its parameters. */
  fun typeOf(vararg candidates: String?): String =
    candidates.firstNotNullOfOrNull { it?.substringBefore(';')?.trim()?.takeIf(mime::matches) }
      ?: "application/octet-stream"

  fun originOf(url: String): String? =
    runCatching { URL(url) }
      .getOrNull()
      ?.takeIf { it.host.isNotEmpty() }
      ?.let { "${it.protocol}://${it.host}${if (it.port == -1) "" else ":${it.port}"}" }

  fun answer(
    method: String,
    id: String,
    headers: Map<String, String>,
    allowedOrigins: Set<String>,
    store: SharedStore,
  ): SharedReply {
    val always =
      mapOf(
        "Cache-Control" to "no-store",
        "X-Content-Type-Options" to "nosniff",
        // A shared HTML or SVG file opened as a page would otherwise run as
        // the app itself, with the bridge
        "Content-Security-Policy" to "sandbox; default-src 'none'",
        "Vary" to "Origin",
      )

    if (method != "GET") return SharedReply(405, "Method Not Allowed", always)

    fun header(name: String) = headers.entries.firstOrNull { it.key.equals(name, ignoreCase = true) }?.value

    // WebView leaves Origin off a same-origin GET and shows no Sec-Fetch-Site
    // here, so the Referer is all there is to go on then
    val origin = header("Origin")
    val from = origin ?: header("Referer")?.let(::originOf)

    if (from == null || from == "null" || from !in allowedOrigins) return SharedReply(403, "Forbidden", always)

    val readable = if (origin == null) always else always + ("Access-Control-Allow-Origin" to origin)
    val entry = id.takeIf(token::matches)?.let(store::get) ?: return SharedReply(404, "Not Found", readable)
    val stream = runCatching { entry.open() }.getOrNull() ?: return SharedReply(410, "Gone", readable)

    // No Content-Length: WebView adds the stream's own, and a second one
    // from the provider's claim would be joined to it
    return SharedReply(200, "OK", readable, entry.type, stream)
  }
}
