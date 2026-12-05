// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-android/android/app/src/androidTest/java/pl/danaco/nexus/notify/NotificationsInstrumentedTest.kt
// Responsibility:   Implements NotificationsInstrumentedTest.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
package pl.danaco.nexus.notify

import android.app.NotificationManager
import android.content.Context
import androidx.test.core.app.ApplicationProvider
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.rule.GrantPermissionRule
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import pl.danaco.nexus.config.AppSettings

/** Powiadomienia o zakończonych zadaniach i przełączanie między push a okresowym odpytywaniem. */
@RunWith(AndroidJUnit4::class)
class PowiadomieniaInstrumentedTest {
    @get:Rule
    val permission: GrantPermissionRule = GrantPermissionRule.grant(android.Manifest.permission.POST_NOTIFICATIONS)

    private val context = ApplicationProvider.getApplicationContext<Context>()
    private val manager = context.getSystemService(NotificationManager::class.java)

    @Before
    fun setUp() {
        Notifications.createChannels(context)
        manager.cancelAll()
        AppSettings(context).apply {
            push = false
            pushEndpoint = ""
            pushStatus = ""
            runNotifications = true
        }
        RunWatch.save(context, emptyList())
    }

    @After
    fun tearDown() {
        manager.cancelAll()
        AppSettings(context).apply {
            push = false
            pushEndpoint = ""
        }
        RunWatch.save(context, emptyList())
    }

    @Test
    fun zakonczoneZadaniePokazujePowiadomienieZTytulemRozmowy() {
        Notifications.runFinished(context, "run-1", "6b0f6f4e-0a6f-4f6b-8b8c-1d0a3c2e9f10", "Raport kwartalny", "done")
        val aktywne = manager.activeNotifications
        assertEquals(1, aktywne.size)
        val tresc = aktywne.single().notification.extras
        assertEquals("Raport kwartalny", tresc.getString("android.title"))
        assertTrue(tresc.getCharSequence("android.text").toString().contains("Gotowe"))
    }

    @Test
    fun powiadomienieZPushaUsuwaZadanieZObserwacji() {
        RunWatch.add(context, "run-2", "6b0f6f4e-0a6f-4f6b-8b8c-1d0a3c2e9f10")
        assertEquals(1, RunWatch.load(context).size)
        RunWatch.remove(context, "run-2")
        assertTrue(RunWatch.load(context).isEmpty())
    }

    @Test
    fun poRejestracjiPushOdpytywanieNieJestPlanowane() {
        RunWatch.add(context, "run-3", "6b0f6f4e-0a6f-4f6b-8b8c-1d0a3c2e9f10")
        val settings = AppSettings(context)
        settings.push = true
        settings.pushEndpoint = "https://ntfy.example/up123"
        assertTrue(settings.pushActive)
        RunWatch.schedule(context)
        val prace = androidx.work.WorkManager.getInstance(context).getWorkInfosForUniqueWork("nexus-obserwacja-zadan").get()
        assertTrue("Przy aktywnym push nie planujemy odpytywania", prace.isEmpty())
    }

    @Test
    fun bezPushaOdpytywanieJestPlanowane() {
        RunWatch.add(context, "run-4", "6b0f6f4e-0a6f-4f6b-8b8c-1d0a3c2e9f10")
        assertFalse(AppSettings(context).pushActive)
        RunWatch.schedule(context)
        val prace = androidx.work.WorkManager.getInstance(context).getWorkInfosForUniqueWork("nexus-obserwacja-zadan").get()
        assertEquals(1, prace.size)
        RunWatch.cancel(context)
    }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
