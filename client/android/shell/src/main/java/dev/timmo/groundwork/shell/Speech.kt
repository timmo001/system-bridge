/**
 * The `recognizeSpeech` request's prompt: the phone's own speech dialog,
 * from whichever app handles `RecognizerIntent`. That app records, so the
 * shell needs no microphone permission.
 */
package dev.timmo.groundwork.shell

import android.app.Activity
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.speech.RecognizerIntent
import androidx.activity.result.contract.ActivityResultContract

/** Asks for one thing said: its text, or null when canceled or nothing was heard. */
class Speech : ActivityResultContract<Speech.Options, Result<String?>>() {
  /** The dialog's prompt and a BCP 47 language such as `en-GB`; the phone's own when null. */
  data class Options(val prompt: String? = null, val language: String? = null)

  override fun createIntent(context: Context, input: Options): Intent =
    Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
      putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
      putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1)
      putExtra(RecognizerIntent.EXTRA_ENABLE_FORMATTING, RecognizerIntent.FORMATTING_OPTIMIZE_QUALITY)
      input.prompt?.let { putExtra(RecognizerIntent.EXTRA_PROMPT, it) }
      input.language?.let { putExtra(RecognizerIntent.EXTRA_LANGUAGE, it) }
    }

  override fun parseResult(resultCode: Int, intent: Intent?): Result<String?> =
    when (resultCode) {
      Activity.RESULT_OK ->
        Result.success(
          intent?.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS)?.firstOrNull()?.takeIf { it.isNotBlank() },
        )
      Activity.RESULT_CANCELED, RecognizerIntent.RESULT_NO_MATCH -> Result.success(null)
      RecognizerIntent.RESULT_NETWORK_ERROR -> failure("Speech recognition couldn't reach the network")
      RecognizerIntent.RESULT_SERVER_ERROR -> failure("The speech service had an error")
      RecognizerIntent.RESULT_AUDIO_ERROR -> failure("Speech recognition couldn't record audio")
      RecognizerIntent.RESULT_CLIENT_ERROR -> failure("The speech app had an error")
      else -> failure("Speech recognition failed with code $resultCode")
    }

  private fun failure(message: String): Result<String?> = Result.failure(IllegalStateException(message))

  companion object {
    /** True when an app on the phone has a speech prompt. */
    fun available(context: Context): Boolean =
      context.packageManager.resolveActivity(
        Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH),
        PackageManager.ResolveInfoFlags.of(PackageManager.MATCH_DEFAULT_ONLY.toLong()),
      ) != null
  }
}
