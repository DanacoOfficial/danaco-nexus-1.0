// Wygenerowano przez tools/nexus/zdarzenia-sse/generuj.py ze zdarzenia-sse.json; nie edytować ręcznie.
package pl.danaco.nexus.api

/** Typy zdarzeń strumienia zadania (SSE). */
object ZdarzeniaSse {
    val TYPY: Set<String> = setOf(
        "run.started",
        "text.delta",
        "text.block",
        "thinking.delta",
        "tool.pending",
        "tool.started",
        "tool.progress",
        "tool.finished",
        "notice",
        "dopisek",
        "dopisek.odebrany",
        "zaznaczenie",
        "run.completed",
        "run.failed",
        "run.cancelled",
    )

    val KONCOWE: Set<String> = setOf(
        "run.completed",
        "run.failed",
        "run.cancelled",
    )
}
