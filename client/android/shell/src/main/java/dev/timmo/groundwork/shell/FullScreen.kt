/**
 * The view the page puts full screen, such as a video's player: over the page
 * in the shell's frame, so the keyboard still pads it, with the system bars
 * hidden. While one shows, this is also the callback that takes Back.
 */
package dev.timmo.groundwork.shell

import android.graphics.Color
import android.view.KeyEvent
import android.view.View
import android.view.ViewGroup.LayoutParams
import android.view.Window
import android.webkit.WebChromeClient.CustomViewCallback
import android.webkit.WebView
import android.widget.FrameLayout
import android.window.OnBackInvokedCallback
import android.window.OnBackInvokedDispatcher
import androidx.activity.OnBackPressedCallback
import androidx.activity.OnBackPressedDispatcher
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat

internal class FullScreen(
  private val window: Window,
  private val frame: FrameLayout,
  private val page: WebView,
  private val dispatcher: OnBackPressedDispatcher,
  private val back: (leave: () -> Unit) -> Unit,
) : OnBackPressedCallback(false) {
  private var shown: FrameLayout? = null
  private var callback: CustomViewCallback? = null
  private var restore = {}
  private var barsBehavior = WindowInsetsControllerCompat.BEHAVIOR_DEFAULT

  // The WebView registers a Back callback of its own in full screen, which
  // would skip the page's overlay. This one, registered after it, hands Back
  // to the activity's callbacks in their usual order
  private val overWebView = OnBackInvokedCallback { dispatcher.onBackPressed() }

  private val bars
    get() = WindowCompat.getInsetsController(window, window.decorView)

  override fun handleOnBackPressed() = back(::leave)

  /** Shows the view the WebView hands over, or refuses it while another shows. */
  fun show(view: View, callback: CustomViewCallback) {
    if (shown != null) return callback.onCustomViewHidden()

    val holder = holderOf(view)
    val url = page.url
    // In CSS pixels, as the page counts them
    val density = page.resources.displayMetrics.density
    val x = page.scrollX / density
    val y = page.scrollY / density

    shown = holder
    this.callback = callback
    restore = { restoreScroll(url, x, y) }
    frame.addView(holder, LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.MATCH_PARENT))
    // The page behind is out of reach of TalkBack, hardware keys and touches
    page.visibility = View.INVISIBLE
    view.requestFocus()
    barsBehavior = bars.systemBarsBehavior
    bars.systemBarsBehavior = WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
    bars.hide(WindowInsetsCompat.Type.systemBars())
    isEnabled = true
    // Posted, so the WebView's own is registered first. The keyboard's comes
    // later still, so Back closes it before anything here
    frame.post {
      if (shown === holder) {
        window.onBackInvokedDispatcher.registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT, overWebView)
      }
    }
  }

  /** Takes the view away, as the WebView asks once the page has left full screen. */
  fun hide() {
    val holder = shown ?: return

    shown = null
    callback = null
    isEnabled = false
    window.onBackInvokedDispatcher.unregisterOnBackInvokedCallback(overWebView)
    holder.removeAllViews()
    frame.removeView(holder)
    page.visibility = View.VISIBLE
    page.requestFocus()
    restore()
    restore = {}
    bars.show(WindowInsetsCompat.Type.systemBars())
    bars.systemBarsBehavior = barsBehavior
  }

  /** Ends full screen from the app's side, telling the page. */
  fun leave() {
    callback?.onCustomViewHidden()
    hide()
  }

  /**
   * The WebView's view on black. Without predictive back, Back is a key that
   * view takes for itself, so this takes it first.
   */
  private fun holderOf(view: View) =
    object : FrameLayout(frame.context) {
      override fun dispatchKeyEvent(event: KeyEvent): Boolean {
        if (event.keyCode != KeyEvent.KEYCODE_BACK) return super.dispatchKeyEvent(event)
        if (event.action == KeyEvent.ACTION_UP && !event.isCanceled) dispatcher.onBackPressed()

        return true
      }
    }.apply {
      setBackgroundColor(Color.BLACK)
      addView(view, LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.MATCH_PARENT))
    }

  /**
   * Puts the page back where it was scrolled to, which the WebView loses in
   * full screen. The page does it, as only it knows when it has left full
   * screen and laid out again, and only if nothing else moved it since.
   */
  private fun restoreScroll(url: String?, x: Float, y: Float) {
    if (page.url != url || (x == 0f && y == 0f)) return

    page.evaluateJavascript(
      """(() => {
        const restore = () => requestAnimationFrame(() => requestAnimationFrame(() => {
          if (!scrollX && !scrollY) scrollTo($x, $y)
        }))
        if (document.fullscreenElement) addEventListener('fullscreenchange', restore, { capture: true, once: true })
        else restore()
      })()""",
      null,
    )
  }
}
