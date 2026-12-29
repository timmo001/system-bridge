/**
 * The theme picked in the app, kept for native surfaces that draw while the
 * page is closed, such as home screen widgets. The view sends it as
 * `widgetTheme` when it changes.
 */
package dev.timmo.groundwork.shell

import android.appwidget.AppWidgetManager
import android.content.Context
import android.content.Intent
import android.graphics.Color
import org.json.JSONObject

/** One mode's colors as ARGB, each the theme's `--gw-color-*` role of the same name. */
data class ShellColors(
  val surfaceLower: Int,
  val surfaceDefault: Int,
  val surfaceRaised: Int,
  val borderNormal: Int,
  val textStrong: Int,
  val textPrimary: Int,
  val textSecondary: Int,
  val accent: Int,
  val fillAccent: Int,
  val onAccent: Int,
  val info: Int,
  val success: Int,
  val warning: Int,
  val danger: Int,
)

/**
 * The kept theme. [light] and [dark] follow the phone's dark mode; a mode
 * locked in the app gives both the same colors.
 */
data class ShellPalette(
  val light: ShellColors,
  val dark: ShellColors,
  /** `auto`, or the locked `light`, `dark` or `darker`. */
  val mode: String,
  /** Whether the theme is the phone's dynamic color, so it changes with the wallpaper. */
  val dynamic: Boolean,
)

object ShellTheme {
  /**
   * Sent to each of the app's widget providers, by component, when the kept
   * theme changes. No intent filter is needed.
   */
  const val ACTION_CHANGED = "dev.timmo.groundwork.shell.action.THEME_CHANGED"

  private const val PREFS = "groundwork.theme"
  private const val KEY = "palette"

  /** The kept theme, or null until a page has sent one. */
  fun read(context: Context): ShellPalette? =
    prefs(context).getString(KEY, null)?.let { runCatching { parse(JSONObject(it)) }.getOrNull() }

  /** Keeps a `widgetTheme` request's params, throwing when they aren't a theme. */
  internal fun keep(context: Context, params: JSONObject) {
    parse(params)

    val text = params.toString()

    if (prefs(context).getString(KEY, null) == text) return

    prefs(context).edit().putString(KEY, text).apply()
    announce(context)
  }

  private fun announce(context: Context) {
    val widgets = AppWidgetManager.getInstance(context) ?: return

    widgets.getInstalledProvidersForPackage(context.packageName, null).forEach {
      context.sendBroadcast(Intent(ACTION_CHANGED).setComponent(it.provider))
    }
  }

  private fun parse(json: JSONObject) =
    ShellPalette(
      light = colors(json.getJSONObject("light")),
      dark = colors(json.getJSONObject("dark")),
      mode = json.getString("mode"),
      dynamic = json.getBoolean("dynamic"),
    )

  private fun colors(json: JSONObject): ShellColors {
    fun color(name: String) = Color.parseColor(json.getString(name))

    return ShellColors(
      surfaceLower = color("surfaceLower"),
      surfaceDefault = color("surfaceDefault"),
      surfaceRaised = color("surfaceRaised"),
      borderNormal = color("borderNormal"),
      textStrong = color("textStrong"),
      textPrimary = color("textPrimary"),
      textSecondary = color("textSecondary"),
      accent = color("accent"),
      fillAccent = color("fillAccent"),
      onAccent = color("onAccent"),
      info = color("info"),
      success = color("success"),
      warning = color("warning"),
      danger = color("danger"),
    )
  }

  private fun prefs(context: Context) = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
}
