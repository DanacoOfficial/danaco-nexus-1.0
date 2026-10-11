package pl.danaco.nexus.notify

import org.json.JSONException
import org.json.JSONObject

/**
 * Treść powiadomienia push o zakończonym zadaniu (`nexus.push_service.run_finished_message`):
 * `{"title", "body", "url": "/c/<rozmowa>", "run_id", "status"}`. Serwer wysyła ją zaszyfrowaną
 * (Web Push), a dystrybutor UnifiedPush odszyfrowuje dla aplikacji.
 */
data class PushPayload(val runId: String, val conversationId: String, val title: String, val status: String) {
    companion object {
        private const val CONVERSATION_PREFIX = "/c/"

        /** Wynik rozbioru albo `null`, gdy to nie jest powiadomienie o zadaniu (np. próbne z ustawień). */
        fun parse(content: ByteArray): PushPayload? {
            val json = try {
                JSONObject(String(content, Charsets.UTF_8))
            } catch (_: JSONException) {
                return null
            }
            val url = json.optString("url", "")
            if (!url.startsWith(CONVERSATION_PREFIX)) return null
            val status = json.optString("status", "")
            if (status.isBlank()) return null
            return PushPayload(
                runId = json.optString("run_id", ""),
                conversationId = url.removePrefix(CONVERSATION_PREFIX).trimEnd('/'),
                title = json.optString("body", ""),
                status = status,
            )
        }
    }
}
