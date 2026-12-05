// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-android/android/app/src/androidTest/java/pl/danaco/nexus/config/DeviceKeyStoreInstrumentedTest.kt
// Responsibility:   Implements DeviceKeyStoreInstrumentedTest.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
package pl.danaco.nexus.config

import androidx.test.core.app.ApplicationProvider
import androidx.test.ext.junit.runners.AndroidJUnit4
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith

/** Magazyn klucza urządzenia na prawdziwym Android Keystore (AES-256-GCM). */
@RunWith(AndroidJUnit4::class)
class DeviceKeyStoreInstrumentedTest {
    private val context = ApplicationProvider.getApplicationContext<android.content.Context>()
    private val validToken = "nxd_" + "a".repeat(32)

    @Before
    fun setUp() {
        DeviceKeyStore.get(context).clear()
    }

    @After
    fun tearDown() {
        DeviceKeyStore.get(context).clear()
    }

    @Test
    fun kluczPrzezywaOdczytZNowegoObiektuPreferencji() {
        val store = DeviceKeyStore.get(context)
        assertTrue("Keystore musi być dostępny na urządzeniu", store.available)
        assertTrue(store.save(validToken, "id-urzadzenia"))
        assertEquals(validToken, store.token)
        assertEquals("id-urzadzenia", store.deviceId)
        assertTrue(store.hasKey)
    }

    @Test
    fun kluczNieLezyWPlikuPreferencjiOTwartymTekscie() {
        DeviceKeyStore.get(context).save(validToken, null)
        val plik = context.applicationInfo.dataDir + "/shared_prefs/nexus_klucz_urzadzenia.xml"
        val zawartosc = java.io.File(plik).readText()
        assertFalse("Klucz nie może być zapisany jawnie", zawartosc.contains(validToken))
    }

    @Test
    fun nieprawidlowyKluczJestOdrzucany() {
        val store = DeviceKeyStore.get(context)
        assertFalse(store.save("klucz-bez-przedrostka", null))
        assertNull(store.token)
    }

    @Test
    fun czyszczenieUsuwaKlucz() {
        val store = DeviceKeyStore.get(context)
        store.save(validToken, null)
        store.clear()
        assertFalse(store.hasKey)
    }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
