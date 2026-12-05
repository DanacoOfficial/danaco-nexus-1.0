// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-android/android/app/src/androidTest/java/pl/danaco/nexus/settings/SettingsActivityInstrumentedTest.kt
// Responsibility:   Implements SettingsActivityInstrumentedTest.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
package pl.danaco.nexus.settings

import androidx.test.core.app.ActivityScenario
import androidx.test.espresso.Espresso.onView
import androidx.test.espresso.assertion.ViewAssertions.matches
import androidx.test.espresso.matcher.ViewMatchers.isDisplayed
import androidx.test.espresso.matcher.ViewMatchers.withText
import androidx.test.ext.junit.runners.AndroidJUnit4
import org.junit.Test
import org.junit.runner.RunWith

/** Ekran ustawień uruchomiony na urządzeniu: sekcje i przełączniki są widoczne i opisane po polsku. */
@RunWith(AndroidJUnit4::class)
class SettingsActivityInstrumentedTest {
    @Test
    fun ekranPokazujePierwszaSekcjePolaczenia() {
        ActivityScenario.launch(SettingsActivity::class.java).use {
            onView(withText("Połączenie z Nexusem")).check(matches(isDisplayed()))
        }
    }

    @Test
    fun przelacznikPowiadomienPushJestDostepny() {
        ActivityScenario.launch(SettingsActivity::class.java).use { scenario ->
            scenario.onActivity { activity ->
                val widok = activity.window.decorView.findViewWithText("Powiadomienia push (UnifiedPush)")
                org.junit.Assert.assertNotNull("Brak przełącznika UnifiedPush w ustawieniach", widok)
            }
        }
    }

    private fun android.view.View.findViewWithText(tekst: String): android.view.View? {
        val znalezione = ArrayList<android.view.View>()
        findViewsWithText(znalezione, tekst, android.view.View.FIND_VIEWS_WITH_TEXT)
        return znalezione.firstOrNull()
    }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
