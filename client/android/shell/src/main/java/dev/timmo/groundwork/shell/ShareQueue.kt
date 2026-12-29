package dev.timmo.groundwork.shell

import kotlin.concurrent.thread

/**
 * Sends shares in the order they came. One that has to ask another app about
 * its files is sent once that's answered, or after `LIMIT_MS` with what's
 * known. Everything but `ask` runs on the main thread.
 */
internal class ShareQueue(
  private val later: (delayMs: Long, run: () -> Unit) -> Unit,
  private val inBackground: (() -> Unit) -> Unit = { thread(isDaemon = true, name = "gw-share", block = it) },
) {
  private class Share(var send: (() -> Unit)?, var ready: Boolean)

  private val waiting = ArrayDeque<Share>()

  fun add(ask: (() -> Unit)?, send: () -> Unit) {
    val share = Share(send, ask == null)

    waiting.add(share)
    if (ask == null) return flush()

    later(LIMIT_MS) { ready(share) }
    // A thread each, as one that never returns mustn't hold up the next
    inBackground {
      ask()
      later(0) { ready(share) }
    }
  }

  /** Drops every share still waiting. */
  fun close() {
    waiting.forEach { it.send = null }
    waiting.clear()
  }

  private fun ready(share: Share) {
    share.ready = true
    flush()
  }

  private fun flush() {
    while (waiting.firstOrNull()?.ready == true) {
      val share = waiting.removeFirst()
      val send = share.send

      // A thread still asking keeps the share, which mustn't keep the activity
      share.send = null
      send?.invoke()
    }
  }

  companion object {
    const val LIMIT_MS = 5_000L
  }
}
