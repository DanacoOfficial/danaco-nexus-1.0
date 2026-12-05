// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-android/android/app/src/test/java/pl/danaco/nexus/notify/PushPayloadTest.kt
// Responsibility:   Implements PushPayloadTest.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
package pl.danaco.nexus.notify

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Test

class PushPayloadTest {
    private fun bytes(json: String) = json.toByteArray(Charsets.UTF_8)

    @Test
    fun `powiadomienie o zadaniu daje rozmowe tytul i status`() {
        val payload = PushPayload.parse(
            bytes(
                """{"title":"Zadanie zakończone","body":"Raport kwartalny","url":"/c/6b0f6f4e-0a6f-4f6b-8b8c-1d0a3c2e9f10",""" +
                    """"tag":"run-1","run_id":"3c1c8a7e-5d0f-4f29-8f49-1b7a1e6f0a11","status":"done"}""",
            ),
        )
        assertNotNull(payload)
        assertEquals("6b0f6f4e-0a6f-4f6b-8b8c-1d0a3c2e9f10", payload!!.conversationId)
        assertEquals("Raport kwartalny", payload.title)
        assertEquals("done", payload.status)
        assertEquals("3c1c8a7e-5d0f-4f29-8f49-1b7a1e6f0a11", payload.runId)
    }

    @Test
    fun `powiadomienie probne bez zadania jest pomijane`() {
        assertNull(PushPayload.parse(bytes("""{"title":"Danaco Nexus","body":"Powiadomienia działają.","url":"/czat"}""")))
    }

    @Test
    fun `tresc niebedaca json jest pomijana`() {
        assertNull(PushPayload.parse(bytes("to nie jest json")))
        assertNull(PushPayload.parse(ByteArray(0)))
    }

    @Test
    fun `brak statusu jest pomijany`() {
        assertNull(PushPayload.parse(bytes("""{"url":"/c/abc","body":"x"}""")))
    }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
