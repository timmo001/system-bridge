/**
 * The shell's activity: a WebView on the app's bundled web build, or its dev
 * server in debug builds, with the bridge and every default `mobile.config`
 * turns on. An app subclasses it, registers its own handlers in
 * `onBridgeReady`, and overrides any hook rather than editing this file.
 */
package dev.timmo.groundwork.shell

import android.Manifest
import android.annotation.SuppressLint
import android.app.DownloadManager
import android.content.ActivityNotFoundException
import android.content.Intent
import android.content.pm.ApplicationInfo
import android.content.pm.PackageManager
import android.content.res.Configuration
import android.graphics.Bitmap
import android.net.Uri
import android.os.Bundle
import android.os.Environment
import android.os.Handler
import android.os.Looper
import android.provider.MediaStore
import android.view.View
import android.view.ViewGroup
import android.webkit.CookieManager
import android.webkit.PermissionRequest
import android.webkit.RenderProcessGoneDetail
import android.webkit.URLUtil
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.widget.FrameLayout
import androidx.activity.ComponentActivity
import androidx.activity.OnBackPressedCallback
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.core.content.FileProvider
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.updatePadding
import androidx.webkit.WebResourceErrorCompat
import androidx.webkit.WebSettingsCompat
import androidx.webkit.WebViewAssetLoader
import androidx.webkit.WebViewClientCompat
import androidx.webkit.WebViewFeature
import org.json.JSONObject
import java.io.File
import java.net.URL

/**
 * Hands the camera a file to write a capture to. A subclass, so it can't
 * merge in the manifest with a `FileProvider` of the app's own.
 */
class CaptureProvider : FileProvider()

open class ShellActivity : ComponentActivity() {
  lateinit var webView: WebView
    private set

  lateinit var config: ShellConfig
    private set

  lateinit var bridge: Bridge
    private set

  lateinit var notifications: Notifications
    private set

  /** The launcher's shortcuts, for the app's own handlers too. */
  val shortcuts by lazy { Shortcuts(this) }

  /** Saves files the page makes itself to Downloads, for the app's own handlers too. */
  val downloads by lazy { Downloads(this) }

  private lateinit var assetLoader: WebViewAssetLoader
  private lateinit var fullScreen: FullScreen
  private val sharedFiles by lazy { SharedFiles(this) }
  private val shareQueue by lazy {
    val main = Handler(Looper.getMainLooper())

    ShareQueue({ delay, run -> main.postDelayed(run, delay) })
  }
  private var lastTheme: String? = null
  private var pendingFiles: ValueCallback<Array<Uri>>? = null
  private var pendingCapture: Uri? = null
  private var pendingPermission: PermissionRequest? = null

  /** The names of the captures the page on screen may still be holding. */
  private val captures = mutableSetOf<String>()

  /** True in debug builds of the app. */
  val dev: Boolean
    get() = applicationInfo.flags and ApplicationInfo.FLAG_DEBUGGABLE != 0

  /**
   * The page the shell opens: the dev server in debug builds when the app's
   * manifest names one in `groundwork.devUrl`, then the hosted page in
   * `config.url`, otherwise the bundled build under `assets/web/`. Override
   * it to pick one at run time, such as a service the person paired with.
   */
  open val startUrl: String
    get() = devUrl.takeIf { dev } ?: config.url ?: "$APP_ORIGIN/index.html"

  /** The app's own origin, always allowed to use the bridge. */
  val appOrigin: String
    get() = originOf(startUrl)

  private val devUrl: String?
    get() =
      packageManager
        .getApplicationInfo(packageName, PackageManager.GET_META_DATA)
        .metaData
        ?.getString("groundwork.devUrl")
        ?.ifBlank { null }

  private val chooseFiles =
    registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { result ->
      val clip = result.data?.clipData
      val files =
        if (result.resultCode == RESULT_OK && clip != null && clip.itemCount > 0) {
          Array(clip.itemCount) { clip.getItemAt(it).uri }
        } else {
          WebChromeClient.FileChooserParams.parseResult(result.resultCode, result.data)
        }
      finishFiles(files)
    }

  // The camera writes to the file it was given, so the result holds nothing
  private val camera =
    registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { result ->
      // Null once a newer file input took this one's place, which this result mustn't answer
      val capture = pendingCapture ?: return@registerForActivityResult

      pendingCapture = null
      finishFiles(arrayOf(capture).takeIf { result.resultCode == RESULT_OK })
    }

  private val askMedia =
    registerForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) { granted ->
      keepAnswers(granted)

      val request = pendingPermission ?: return@registerForActivityResult
      pendingPermission = null
      val allowed = request.resources.filter { granted[permissionFor(it)] == true }.toTypedArray()

      if (allowed.isEmpty()) request.deny() else request.grant(allowed)
    }

  override fun onCreate(savedInstanceState: Bundle?) {
    enableEdgeToEdge()
    super.onCreate(savedInstanceState)

    config = loadConfig()
    notifications = Notifications(this, config).also { if (config.notifications) it.createChannels() }
    bridge = Bridge { allowedOrigins() }
    assetLoader =
      WebViewAssetLoader.Builder()
        .addPathHandler("/", WebViewAssetLoader.AssetsPathHandler(this).let { assets ->
          // Any page in the app falls back to index.html, as a static host
          // set up for a single-page app would
          WebViewAssetLoader.PathHandler { path ->
            // A missing asset answers with a response that holds nothing
            assets.handle("web/${path.ifEmpty { "index.html" }}")?.takeIf { it.data != null }
              ?: assets.handle("web/index.html")
          }
        })
        .build()

    WebView.setWebContentsDebuggingEnabled(dev && config.devTools)
    webView = createWebView()
    // The page draws under the system bars and cutout and pads itself with
    // `env(safe-area-inset-*)`, which the WebView fills in; only the
    // keyboard pads the frame, so the page resizes above it. The WebView
    // gets the insets less that padding, so with the keyboard open the
    // navigation bar under it no longer pads the page's bottom as well
    val frame = FrameLayout(this).apply { addView(webView) }

    setContentView(frame)
    ViewCompat.setOnApplyWindowInsetsListener(frame) { view, insets ->
      val keyboard = insets.getInsets(WindowInsetsCompat.Type.ime())
      view.updatePadding(bottom = keyboard.bottom)
      insets.inset(0, 0, 0, keyboard.bottom)
    }

    registerShellHandlers()
    onBridgeReady(bridge)
    bridge.attach(webView)

    if (config.back) onBackPressedDispatcher.addCallback(this, backCallback)

    // Added last, so it's asked first while something is full screen, and it
    // leaves full screen with `config.back` off too
    fullScreen =
      FullScreen(window, frame, webView, onBackPressedDispatcher) { leave ->
        if (config.back) unlessOverlayCloses(leave) else leave()
      }
    onBackPressedDispatcher.addCallback(this, fullScreen)

    if (savedInstanceState == null || webView.restoreState(savedInstanceState) == null) {
      webView.loadUrl(deepLinkUrl(intent) ?: startUrl)
      shareOf(intent)?.let { sendShare(intent, it) }
    }
  }

  /** Reads `mobile.config`; override to build one in code. */
  protected open fun loadConfig(): ShellConfig = ShellConfig.load(this)

  /**
   * Every origin the bridge answers: the app's own and `config.origins`. Also
   * asked off the main thread, for a shared file's address.
   */
  protected open fun allowedOrigins(): Set<String> = setOf(appOrigin) + config.origins

  /** Registers the app's own handlers, or replaces the shell's, by name. */
  protected open fun onBridgeReady(bridge: Bridge) = Unit

  /** Makes the WebView; override to change its settings after calling this. */
  @SuppressLint("SetJavaScriptEnabled")
  protected open fun createWebView(): WebView =
    WebView(this).apply {
      layoutParams = ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT)
      // The window's own color until the page paints, so starting doesn't flash
      setBackgroundColor(getColor(R.color.gw_splash_background))
      settings.javaScriptEnabled = true
      settings.domStorageEnabled = true
      settings.mediaPlaybackRequiresUserGesture = false
      settings.allowFileAccess = false
      settings.allowContentAccess = false

      // The page follows the theme's isLightTheme through prefers-color-scheme
      // and is never darkened by the WebView.
      if (WebViewFeature.isFeatureSupported(WebViewFeature.ALGORITHMIC_DARKENING)) {
        WebSettingsCompat.setAlgorithmicDarkeningAllowed(settings, false)
      }

      CookieManager.getInstance().setAcceptThirdPartyCookies(this, false)
      webViewClient = ShellWebViewClient()
      webChromeClient = ShellChromeClient()
      if (config.downloads) setDownloadListener(::download)
    }

  private fun registerShellHandlers() {
    bridge.handle("info") { _, reply ->
      reply.ok(JSONObject().put("dev", dev).put("version", VERSION))
    }
    bridge.handle("releaseShare") { request, reply ->
      request.paramsObject.optJSONArray("ids")?.let { ids ->
        sharedFiles.release((0 until ids.length()).map(ids::getString))
      }
      reply.ok(true)
    }
    bridge.handle("openExternal") { request, reply ->
      reply.ok(openExternal(Uri.parse(request.paramsObject.getString("url"))))
    }
    bridge.handle("notify") { request, reply ->
      reply.ok(notifications.show(request.paramsObject))
    }
    bridge.handle("requestNotifications") { _, reply ->
      if (!config.notifications) reply.ok("denied")
      else withNotificationPermission { reply.ok(if (notifications.allowed) "granted" else "denied") }
    }
    bridge.handle("androidTheme") { _, reply -> reply.ok(currentTheme()) }
    bridge.handle("systemBars") { request, reply ->
      if (config.systemBars) setSystemBars(request.paramsObject.getString("scheme") == "light")
      reply.ok(config.systemBars)
    }
    bridge.handle("widgetTheme") { request, reply ->
      ShellTheme.keep(this, request.paramsObject)
      reply.ok(true)
    }
    bridge.handle("localNetwork") { _, reply -> withLocalNetwork { reply.ok(it) } }
    bridge.handle("discoverServices") { request, reply ->
      val params = request.paramsObject
      val type = params.getString("type")
      val timeoutMs = params.optLong("timeoutMs", ServiceDiscovery.DEFAULT_TIMEOUT_MS)
      val run = { picker: Boolean ->
        discovery.discover(type, picker, timeoutMs) { result ->
          result.fold({ reply.ok(it) }, { reply.error(it.message ?: "Discovery failed") })
        }
      }

      // The picker unless asked not to, or the app may browse already
      when {
        params.optString("mode") == "picker" -> run(true)
        params.optString("mode") == "browse" ->
          withLocalNetwork {
            when (it) {
              "granted" -> run(false)
              "denied" -> reply.error("Local network access was refused")
              else -> reply.error("The app's manifest doesn't declare the ACCESS_LOCAL_NETWORK permission")
            }
          }
        !discovery.localNetworkGated ||
          checkSelfPermission(ACCESS_LOCAL_NETWORK) == PackageManager.PERMISSION_GRANTED -> run(false)
        else -> run(true)
      }
    }
    bridge.handle("scanQr") { request, reply ->
      scanQr(request.paramsObject.optString("hint").ifBlank { null }) { result ->
        result.fold({ reply.ok(it) }, { reply.error(it.message ?: "Scanning failed") })
      }
    }
    bridge.handle("cameraAvailable") { _, reply -> reply.ok(cameraAvailable()) }
    bridge.handle("speechAvailable") { _, reply -> reply.ok(speechAvailable()) }
    bridge.handle("recognizeSpeech") { request, reply ->
      val params = request.paramsObject

      recognizeSpeech(
        params.optString("prompt").ifBlank { null },
        params.optString("language").ifBlank { null },
      ) { result ->
        result.fold({ reply.ok(it) }, { reply.error(it.message ?: "Speech recognition failed") })
      }
    }
    bridge.handle("setShortcuts") { request, reply ->
      reply.ok(shortcuts.set(request.paramsObject.getJSONArray("shortcuts")))
    }
    bridge.handle("pinShortcut") { request, reply -> reply.ok(shortcuts.pin(request.paramsObject)) }
    bridge.handle("saveFile") { request, reply ->
      downloads.save(request.paramsObject)
      reply.ok(true)
    }
    bridge.handle("disableShortcuts") { request, reply ->
      val params = request.paramsObject
      val ids = params.getJSONArray("ids").let { list -> (0 until list.length()).map(list::getString) }

      shortcuts.disable(ids, params.optString("message").ifBlank { null })
      reply.ok(true)
    }

    if (!config.push) {
      bridge.handle("pushState") { _, reply -> reply.ok("unsupported") }
      bridge.handle("subscribePush") { _, reply -> reply.ok("unsupported") }
      bridge.handle("unsubscribePush") { _, reply -> reply.ok(false) }
      return
    }

    bridge.handle("pushState") { _, reply -> reply.ok(Push.state(this)) }
    bridge.handle("subscribePush") { request, reply ->
      withNotificationPermission { granted ->
        if (granted) Push.subscribe(this, request.paramsObject) { reply.ok(it) } else reply.ok("denied")
      }
    }
    bridge.handle("unsubscribePush") { request, reply ->
      Push.unsubscribe(this, request.paramsObject) { reply.ok(true) }
    }
  }

  private var pendingPermissionResult: ((Boolean) -> Unit)? = null
  private var askedPermission: String? = null

  // The multiple permissions contract, as an interrupted prompt answers it
  // with nothing, which mustn't count as the person refusing
  private val askPermission =
    registerForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) { answers ->
      keepAnswers(answers)
      pendingPermissionResult?.invoke(answers[askedPermission] == true)
      pendingPermissionResult = null
    }

  private val refusals
    get() = getSharedPreferences(PERMISSION_PREFS, MODE_PRIVATE)

  private fun keepAnswers(answers: Map<String, Boolean>) =
    answers.forEach { (permission, granted) ->
      if (permission == Manifest.permission.POST_NOTIFICATIONS) {
        notifications.keepAnswer(granted)
      } else {
        refusals.edit().putBoolean(permission, !granted).apply()
      }
    }

  /**
   * Where `permission` stands: `granted`, `denied` once the person refused it,
   * and otherwise `default`, as not yet asked. Notifications answer as
   * [Notifications.permission].
   */
  fun permissionState(permission: String): String =
    when {
      permission == Manifest.permission.POST_NOTIFICATIONS -> notifications.permission
      checkSelfPermission(permission) == PackageManager.PERMISSION_GRANTED -> "granted"
      // Android stops suggesting a rationale after the second refusal
      refusals.getBoolean(permission, false) || shouldShowRequestPermissionRationale(permission) -> "denied"
      else -> "default"
    }

  private var pendingScan: ((String?) -> Unit)? = null

  private val scan =
    registerForActivityResult(ScanActivity.Scan()) { text ->
      pendingScan?.invoke(text)
      pendingScan = null
    }

  private var pendingSpeech: ((Result<String?>) -> Unit)? = null

  private val speech =
    registerForActivityResult(Speech()) { result ->
      pendingSpeech?.invoke(result)
      pendingSpeech = null
    }

  private val discovery by lazy { ServiceDiscovery(this) }

  /** True when the app's manifest declares `permission`. */
  protected fun declares(permission: String): Boolean =
    packageManager
      .getPackageInfo(packageName, PackageManager.PackageInfoFlags.of(PackageManager.GET_PERMISSIONS.toLong()))
      .requestedPermissions
      ?.contains(permission) == true

  /** Asks for `permission` when it isn't granted yet, then calls `then`. */
  protected fun withPermission(permission: String, then: (Boolean) -> Unit) {
    if (checkSelfPermission(permission) == PackageManager.PERMISSION_GRANTED) {
      then(true)
      return
    }

    pendingPermissionResult?.invoke(false)
    pendingPermissionResult = then
    askedPermission = permission
    askPermission.launch(arrayOf(permission))
  }

  /** Asks for notifications when they aren't allowed yet, then calls `then`. */
  protected fun withNotificationPermission(then: (Boolean) -> Unit) =
    withPermission(Manifest.permission.POST_NOTIFICATIONS, then)

  /**
   * Local network access: `granted` where it isn't gated (before Android 17,
   * or an app targeting less) or the person allowed it, `denied`, or
   * `undeclared` when the app's manifest lacks ACCESS_LOCAL_NETWORK.
   */
  protected fun withLocalNetwork(then: (String) -> Unit) {
    if (!discovery.localNetworkGated) return then("granted")
    if (!declares(ACCESS_LOCAL_NETWORK)) return then("undeclared")

    withPermission(ACCESS_LOCAL_NETWORK) { then(if (it) "granted" else "denied") }
  }

  /** Opens the QR scanner, with the camera permission, and passes on its text or null. */
  protected fun scanQr(hint: String?, then: (Result<String?>) -> Unit) {
    if (!declares(Manifest.permission.CAMERA)) {
      then(Result.failure(IllegalStateException("The app's manifest doesn't declare the CAMERA permission")))
      return
    }

    withPermission(Manifest.permission.CAMERA) { granted ->
      if (!granted) return@withPermission then(Result.success(null))

      pendingScan?.invoke(null)
      pendingScan = { then(Result.success(it)) }
      scan.launch(hint)
    }
  }

  /** True when `files` is on and a file input with `capture` can take a photo. */
  protected fun cameraAvailable(): Boolean = config.files && canCapture(Intent(MediaStore.ACTION_IMAGE_CAPTURE))

  private fun canCapture(intent: Intent): Boolean =
    packageManager.hasSystemFeature(PackageManager.FEATURE_CAMERA_ANY) &&
      intent.resolveActivity(packageManager) != null

  /** True when `speech` is on and the phone has an app with a speech prompt. */
  protected fun speechAvailable(): Boolean = config.speech && Speech.available(this)

  /** Opens the phone's speech prompt and passes on what was said, or null. */
  protected fun recognizeSpeech(prompt: String?, language: String?, then: (Result<String?>) -> Unit) {
    if (!config.speech) {
      then(Result.failure(IllegalStateException("The app's mobile.config turns speech off")))
      return
    }

    pendingSpeech?.invoke(Result.success(null))
    pendingSpeech = then

    try {
      speech.launch(Speech.Options(prompt, language))
    } catch (_: ActivityNotFoundException) {
      pendingSpeech = null
      then(Result.failure(IllegalStateException("This phone has no speech recognition app")))
    }
  }

  /**
   * Applies a change to `allowedOrigins` and opens `url`, such as a service
   * the person just paired with. The WebView only reads the origins when the
   * bridge is injected, so it's injected again before the page loads.
   */
  fun refreshOrigins(url: String = startUrl) {
    bridge.reattach(webView)
    webView.loadUrl(url)
  }

  /**
   * A share from another app (text, a link or files), as the view's
   * `ShellShare` less its `files`, with the id of the sharing shortcut it was
   * sent to. Null when the intent isn't one, holds nothing to take, is an old
   * one Android hands back from Recents or `shares` is off.
   *
   * It runs on the main thread, so ask no other app anything here. The shell
   * adds the intent's files to what this returns and sends it, so an override
   * that sends the share itself and returns null gets no `files`.
   */
  protected open fun shareOf(intent: Intent?): JSONObject? {
    val multiple = intent?.action == Intent.ACTION_SEND_MULTIPLE

    if (!config.shares || intent == null || (!multiple && intent.action != Intent.ACTION_SEND)) return null
    if (intent.flags and Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY != 0) return null

    // Several files at once come with a list of texts, not one
    val text =
      intent.getStringExtra(Intent.EXTRA_TEXT)
        ?: intent.getCharSequenceArrayListExtra(Intent.EXTRA_TEXT)
          ?.takeIf { multiple }
          ?.joinToString("\n")
          ?.ifBlank { null }

    if (text == null && sharedFiles.urisOf(intent).isEmpty()) return null

    val title = intent.getStringExtra(Intent.EXTRA_SUBJECT) ?: intent.getStringExtra(Intent.EXTRA_TITLE)
    val share = JSONObject()

    title?.let { share.put("title", it) }
    intent.getStringExtra(Intent.EXTRA_SHORTCUT_ID)?.let { share.put("shortcutId", it) }

    if (text != null) {
      if (URLUtil.isNetworkUrl(text.trim())) share.put("url", text.trim()) else share.put("text", text)
    }

    return share
  }

  /** Adds the intent's files to the share and sends it after those that came before. */
  private fun sendShare(intent: Intent, share: JSONObject) {
    val pending = sharedFiles.pending(sharedFiles.urisOf(intent), intent.type)
    val hasFiles = pending.files.isNotEmpty()

    shareQueue.add(if (hasFiles) pending::ask else null) {
      if (hasFiles) share.put("files", sharedFiles.register(pending))
      bridge.send("share", share)
    }
  }

  private fun currentTheme(): JSONObject =
    if (config.androidTheme) AndroidTheme.read(this) else AndroidTheme.none

  /**
   * Gives the status and navigation bars dark icons over a light page and
   * light ones over a dark page, as the view reports the page's scheme.
   * Until it does, they follow the phone's dark mode. Override it to style
   * the bars another way.
   */
  protected open fun setSystemBars(light: Boolean) {
    WindowCompat.getInsetsController(window, window.decorView).apply {
      isAppearanceLightStatusBars = light
      isAppearanceLightNavigationBars = light
    }
  }

  /** Sends the dynamic color again when it changed, such as with a new wallpaper. */
  private fun sendThemeIfChanged() {
    if (!config.androidTheme) return

    val theme = currentTheme()
    val text = theme.toString()

    if (lastTheme != null && lastTheme != text) bridge.send("androidTheme", theme)
    lastTheme = text
  }

  override fun onResume() {
    super.onResume()
    sendThemeIfChanged()
  }

  override fun onConfigurationChanged(newConfig: Configuration) {
    super.onConfigurationChanged(newConfig)
    sendThemeIfChanged()
  }

  override fun onNewIntent(intent: Intent) {
    super.onNewIntent(intent)
    setIntent(intent)

    shareOf(intent)?.let {
      sendShare(intent, it)
      return
    }

    val url = deepLinkUrl(intent) ?: return

    // A page that can't be told, such as one that failed to load or a sign-in
    // page, makes way for the link's
    if (bridge.connected) bridge.send("deepLink", JSONObject().put("url", url)) else webView.loadUrl(url)
  }

  override fun onSaveInstanceState(outState: Bundle) {
    super.onSaveInstanceState(outState)
    webView.saveState(outState)
  }

  override fun onDestroy() {
    fullScreen.leave()
    shareQueue.close()
    sharedFiles.clear()
    webView.destroy()
    super.onDestroy()
  }

  /**
   * The page a deep link or App Link opens: links on an allowed origin open
   * as they are, the app's own scheme maps onto its pages. Null when the
   * intent isn't one, or `deepLinks` is off.
   */
  protected open fun deepLinkUrl(intent: Intent?): String? {
    if (!config.deepLinks || intent?.action != Intent.ACTION_VIEW) return null

    val data = intent.data ?: return null

    if (isAllowed(data)) return data.toString()

    // A relative link, such as a push's `./#page`, is relative to where the
    // app starts, as it is to a PWA's scope
    if (data.isRelative && data.authority == null) {
      return URL(URL(URL(startUrl), "."), data.toString()).toString()
    }

    // `my-app://#page` has an empty host and path, which mustn't leave a `//`
    val path = listOfNotNull(data.host, data.path?.trimStart('/')).filter { part -> part.isNotEmpty() }.joinToString("/")
    val query = data.encodedQuery?.let { "?$it" } ?: ""
    val fragment = data.encodedFragment?.let { "#$it" } ?: ""

    return "$appOrigin/$path$query$fragment"
  }

  /** Opens a URL in the browser or the app that handles it. */
  protected open fun openExternal(uri: Uri): Boolean =
    try {
      startActivity(Intent(Intent.ACTION_VIEW, uri).addCategory(Intent.CATEGORY_BROWSABLE))
      true
    } catch (_: ActivityNotFoundException) {
      false
    }

  private fun isAllowed(uri: Uri): Boolean = originOf(uri.toString()) in allowedOrigins()

  private fun download(url: String, userAgent: String, disposition: String, mimeType: String, length: Long) {
    val name = URLUtil.guessFileName(url, disposition, mimeType)
    val request =
      DownloadManager.Request(Uri.parse(url))
        .setMimeType(mimeType)
        .addRequestHeader("User-Agent", userAgent)
        .addRequestHeader("Cookie", CookieManager.getInstance().getCookie(url) ?: "")
        .setTitle(name)
        .setDescription(config.labels.downloadFinished)
        .setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED)
        .setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, name)

    getSystemService(DownloadManager::class.java).enqueue(request)
  }

  /**
   * Back closes the page's open sheet, dialog or menu first, as it would in
   * a browser, since the gesture never reaches the page's close watchers:
   * the page takes `gw-close-request` by canceling it. Only when nothing
   * took it does Back step through the page's history, then leave the app.
   * [FullScreen] comes before the history too.
   */
  private val backCallback =
    object : OnBackPressedCallback(true) {
      override fun handleOnBackPressed() = unlessOverlayCloses(::goBack)

      private fun goBack() {
        if (webView.canGoBack()) {
          webView.goBack()
          return
        }

        isEnabled = false
        onBackPressedDispatcher.onBackPressed()
        isEnabled = true
      }
    }

  /** Runs [otherwise] unless an overlay open on an allowed page takes Back. */
  private fun unlessOverlayCloses(otherwise: () -> Unit) {
    val page = webView.url?.let(Uri::parse)

    if (page == null || !isAllowed(page)) return otherwise()

    // True when an overlay canceled it
    webView.evaluateJavascript("!dispatchEvent(new Event('gw-close-request', { cancelable: true }))") { closed ->
      if (closed != "true") otherwise()
    }
  }

  /** Serves the bundled build, keeps allowed pages in the app and opens the rest outside. */
  protected open inner class ShellWebViewClient : WebViewClientCompat() {
    override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? =
      sharedFiles.intercept(request, allowedOrigins()) ?: assetLoader.shouldInterceptRequest(request.url)

    override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
      val uri = request.url

      if (isAllowed(uri)) return false

      val scheme = uri.scheme?.lowercase()
      val external =
        (scheme == "http" || scheme == "https") && config.externalLinks ||
          scheme in config.externalSchemes

      if (external) openExternal(uri)

      return true
    }

    override fun onPageStarted(view: WebView, url: String?, favicon: android.graphics.Bitmap?) {
      fullScreen.leave()
      bridge.detach()
      captures.clear()
    }

    // A load that fails shows an error page without starting one
    override fun onReceivedError(view: WebView, request: WebResourceRequest, error: WebResourceErrorCompat) {
      if (request.isForMainFrame) bridge.detach()
    }

    override fun onRenderProcessGone(view: WebView, detail: RenderProcessGoneDetail): Boolean {
      fullScreen.leave()

      return super.onRenderProcessGone(view, detail)
    }
  }

  /**
   * Full screen, such as a video's, and, when the config allows them, the
   * camera and microphone and the file chooser or a capture.
   */
  protected open inner class ShellChromeClient : WebChromeClient() {
    override fun onShowCustomView(view: View, callback: CustomViewCallback) = fullScreen.show(view, callback)

    override fun onHideCustomView() = fullScreen.hide()

    private val noPoster by lazy { Bitmap.createBitmap(1, 1, Bitmap.Config.ARGB_8888) }

    // The WebView's own is a gray play picture, stretched over a video with no
    // poster or no frame to show
    override fun getDefaultVideoPoster(): Bitmap? = noPoster

    override fun onPermissionRequest(request: PermissionRequest) {
      val wanted = request.resources.mapNotNull(::permissionFor)

      if (!config.media || !isAllowed(request.origin) || wanted.isEmpty()) {
        request.deny()
        return
      }

      pendingPermission?.deny()
      pendingPermission = request
      askMedia.launch(wanted.toTypedArray())
    }

    override fun onShowFileChooser(
      webView: WebView,
      callback: ValueCallback<Array<Uri>>,
      params: FileChooserParams,
    ): Boolean {
      if (!config.files) return false

      pendingFiles?.onReceiveValue(null)
      pendingFiles = callback
      pendingCapture = null

      val capture = captureIntent(params)?.takeIf(::canCapture) ?: return pickFiles(params)
      val take = { granted: Boolean ->
        // Another input may have taken this one's place while the person decided
        if (pendingFiles === callback) {
          if (granted) takeCapture(capture, params) else finishFiles(null)
        }
      }

      // Android refuses the camera app to one that declares CAMERA without holding it
      if (declares(Manifest.permission.CAMERA)) withPermission(Manifest.permission.CAMERA, take) else take(true)

      return true
    }
  }

  /** Answers the file input that's waiting, with null when nothing was chosen. */
  private fun finishFiles(files: Array<Uri>?) {
    pendingFiles?.onReceiveValue(files)
    pendingFiles = null
  }

  /** Opens the picker for the waiting input. False, giving the input up, when no app can. */
  private fun pickFiles(params: WebChromeClient.FileChooserParams): Boolean =
    try {
      chooseFiles.launch(fileChooserIntent(params))
      true
    } catch (_: ActivityNotFoundException) {
      pendingFiles = null
      false
    }

  private fun takeCapture(intent: Intent, params: WebChromeClient.FileChooserParams) {
    val video = intent.action == MediaStore.ACTION_VIDEO_CAPTURE
    val folder = File(cacheDir, "capture").apply { mkdirs() }

    // The page reads a capture's file when it uses it, not when it's taken,
    // so only those of pages since left go
    folder.listFiles()?.filterNot { it.name in captures }?.forEach { it.delete() }

    val name = "${if (video) "video" else "photo"}-${System.currentTimeMillis()}.${if (video) "mp4" else "jpg"}"
    val uri = FileProvider.getUriForFile(this, "$packageName.groundwork.capture", File(folder, name))

    captures.add(name)
    pendingCapture = uri
    intent
      .putExtra(MediaStore.EXTRA_OUTPUT, uri)
      .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_GRANT_WRITE_URI_PERMISSION)

    try {
      camera.launch(intent)
    } catch (_: ActivityNotFoundException) {
      val callback = pendingFiles

      pendingCapture = null
      if (!pickFiles(params)) callback?.onReceiveValue(null)
    }
  }

  /**
   * The camera for a file input with `capture`: a photo when it accepts only
   * images, a video when only videos, and otherwise null, which leaves it to
   * [fileChooserIntent]. The shell adds where the camera writes, as a `.mp4`
   * for `ACTION_VIDEO_CAPTURE` and a `.jpg` for anything else. Override it to
   * change what the camera is asked for.
   */
  protected open fun captureIntent(params: WebChromeClient.FileChooserParams): Intent? {
    val accepted = acceptedTypes(params)

    return when {
      !params.isCaptureEnabled || accepted.isEmpty() -> null
      accepted.all { it.startsWith("image/") } -> Intent(MediaStore.ACTION_IMAGE_CAPTURE)
      accepted.all { it.startsWith("video/") } -> Intent(MediaStore.ACTION_VIDEO_CAPTURE)
      else -> null
    }
  }

  /** A file input's `accept`, as distinct lower case types and extensions. */
  private fun acceptedTypes(params: WebChromeClient.FileChooserParams): List<String> =
    params.acceptTypes.orEmpty().map { it.trim().lowercase() }.filter { it.isNotEmpty() }.distinct()

  /**
   * The picker for a file input: the WebView's own intent, with the types
   * it may pick set from the input's `accept`. The WebView sets the first
   * type alone as the intent's, so accepting any image then PDFs opens the
   * photo picker, which shows only pictures, and it drops extensions it doesn't
   * know, such as `.md`. Here a single type stays the intent's, several go
   * in `EXTRA_MIME_TYPES` with the intent open to any type, and any
   * extension lets every file through, since the app providing a file
   * decides its type and the page checks what it gets. Override it to
   * choose differently.
   */
  protected open fun fileChooserIntent(params: WebChromeClient.FileChooserParams): Intent {
    val intent = params.createIntent()

    if (params.mode == WebChromeClient.FileChooserParams.MODE_OPEN_MULTIPLE) {
      intent.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true)
    }

    // A folder or a new file to save takes no types
    if (intent.action != Intent.ACTION_GET_CONTENT && intent.action != Intent.ACTION_OPEN_DOCUMENT) return intent

    val accepted = acceptedTypes(params)

    intent.removeExtra(Intent.EXTRA_MIME_TYPES)

    when {
      accepted.isEmpty() || accepted.any { it.startsWith(".") || '/' !in it } -> intent.type = "*/*"
      accepted.size == 1 -> intent.type = accepted.single()
      else -> {
        intent.type = "*/*"
        intent.putExtra(Intent.EXTRA_MIME_TYPES, accepted.toTypedArray())
      }
    }

    return intent
  }

  companion object {
    /** The bundled build's origin, served from `assets/web/` by the asset loader. */
    const val APP_ORIGIN = "https://${WebViewAssetLoader.DEFAULT_DOMAIN}"

    /** The shell's version, reported to the view by `info`. */
    const val VERSION = "0.14.0"

    /** Android 17's local network permission, by name so older SDKs compile. */
    const val ACCESS_LOCAL_NETWORK = "android.permission.ACCESS_LOCAL_NETWORK"

    private const val PERMISSION_PREFS = "groundwork.permissions"

    private fun originOf(url: String): String =
      Uri.parse(url).let { uri ->
        val port = if (uri.port == -1) "" else ":${uri.port}"
        "${uri.scheme}://${uri.host}$port"
      }

    private fun permissionFor(resource: String): String? =
      when (resource) {
        PermissionRequest.RESOURCE_VIDEO_CAPTURE -> Manifest.permission.CAMERA
        PermissionRequest.RESOURCE_AUDIO_CAPTURE -> Manifest.permission.RECORD_AUDIO
        else -> null
      }
  }
}
