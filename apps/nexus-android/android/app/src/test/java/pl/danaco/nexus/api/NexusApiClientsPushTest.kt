// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-android/android/app/src/test/java/pl/danaco/nexus/api/NexusApiClientsPushTest.kt
// Responsibility:   Implements NexusApiClientsPushTest.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
package pl.danaco.nexus.api

import kotlinx.coroutines.runBlocking
import okhttp3.mockwebserver.MockResponse
import okhttp3.mockwebserver.MockWebServer
import org.json.JSONObject
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test

class NexusApiKlienciPushTest {
    private lateinit var server: MockWebServer
    private var token: String? = "nxd_testowyKluczUrzadzenia123456"
    private lateinit var api: NexusApi

    @Before
    fun setUp() {
        server = MockWebServer()
        server.start()
        api = NexusApi(server.url("/").toString(), { token })
    }

    @After
    fun tearDown() {
        server.shutdown()
    }

    private fun json(body: String) =
        MockResponse().setResponseCode(200).setHeader("Content-Type", "application/json").setBody(body)

    @Test
    fun `wersja ponizej minimum daje komunikat bez klucza urzadzenia`() = runBlocking {
        token = null
        server.enqueue(
            json(
                """{"klient":"android","wersja":"0.9.0","wersja_minimalna":"1.0.0","wymagana_aktualizacja":true,""" +
                    """"komunikat":"Zaktualizuj aplikację.","adres_pobierania":"/download/nexus-android.apk"}""",
            ),
        )
        val check = api.checkClientVersion("0.9.0")
        assertTrue(check.updateRequired)
        assertEquals("Zaktualizuj aplikację.", check.message)
        assertEquals("1.0.0", check.minimum)
        assertEquals("/download/nexus-android.apk", check.downloadPath)
        val request = server.takeRequest()
        assertEquals("/api/clients/minimum-version?klient=android&wersja=0.9.0", request.path)
        assertNull(request.getHeader("Authorization"))
    }

    @Test
    fun `wersja aktualna nie wymaga aktualizacji`() = runBlocking {
        server.enqueue(json("""{"wymagana_aktualizacja":false,"komunikat":"","wersja_minimalna":"1.0.0","adres_pobierania":""}"""))
        assertFalse(api.checkClientVersion("1.0.0").updateRequired)
    }

    @Test
    fun `rejestracja push wysyla adres i klucze szyfrowania`() = runBlocking {
        server.enqueue(json("""{"ok":true}"""))
        api.registerPush("https://ntfy.example/up123", "BPubKey", "AuthSecret", "Android – Pixel")
        val request = server.takeRequest()
        assertEquals("/api/push/subscriptions", request.path)
        assertEquals("Bearer nxd_testowyKluczUrzadzenia123456", request.getHeader("Authorization"))
        val body = JSONObject(request.body.readUtf8())
        assertEquals("https://ntfy.example/up123", body.getString("endpoint"))
        assertEquals("BPubKey", body.getJSONObject("keys").getString("p256dh"))
        assertEquals("AuthSecret", body.getJSONObject("keys").getString("auth"))
        assertEquals("Android – Pixel", body.getString("name"))
    }

    @Test
    fun `klucz publiczny VAPID i wypisanie adresu`() = runBlocking {
        server.enqueue(json("""{"available":true,"public_key":"BKlucz","subscriptions":1}"""))
        server.enqueue(json("""{"ok":true}"""))
        assertEquals("BKlucz", api.pushPublicKey())
        api.unregisterPush("https://ntfy.example/up123")
        assertEquals("/api/push/key", server.takeRequest().path)
        val request = server.takeRequest()
        assertEquals("/api/push/unsubscribe", request.path)
        assertEquals("https://ntfy.example/up123", JSONObject(request.body.readUtf8()).getString("endpoint"))
    }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
