// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-android/android/app/src/main/java/pl/danaco/nexus/notify/PushPayload.kt
// Responsibility:   Implements PushPayload.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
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

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
