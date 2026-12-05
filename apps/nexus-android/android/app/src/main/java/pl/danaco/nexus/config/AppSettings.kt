// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-android/android/app/src/main/java/pl/danaco/nexus/config/AppSettings.kt
// Responsibility:   Implements AppSettings.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
package pl.danaco.nexus.config

import android.content.Context
import android.content.SharedPreferences
import androidx.core.content.edit

/** Ustawienia modułów aplikacji (wszystko wyłączalne; domyślnie wyłączone funkcje wymagające zgód). */
class AppSettings(context: Context) {
    private val prefs: SharedPreferences =
        context.applicationContext.getSharedPreferences("nexus_ustawienia", Context.MODE_PRIVATE)

    /** Języczek przy krawędzi ekranu (nakładka). */
    var edgeTab: Boolean
        get() = prefs.getBoolean("jezyczek", false)
        set(value) = prefs.edit { putBoolean("jezyczek", value) }

    /** Zrzut ekranu (MediaProjection) dla języczka – za każdym razem za zgodą systemową. */
    var screenCapture: Boolean
        get() = prefs.getBoolean("zrzut_ekranu", false)
        set(value) = prefs.edit { putBoolean("zrzut_ekranu", value) }

    /** Szkice odpowiedzi na SMS (odczyt wiadomości na żądanie). */
    var sms: Boolean
        get() = prefs.getBoolean("sms", false)
        set(value) = prefs.edit { putBoolean("sms", value) }

    /** Powiadomienie o zakończeniu zadań rozpoczętych w aplikacji. */
    var runNotifications: Boolean
        get() = prefs.getBoolean("powiadomienia_zadan", true)
        set(value) = prefs.edit { putBoolean("powiadomienia_zadan", value) }

    /** Powiadomienia push przez UnifiedPush zamiast okresowego odpytywania serwera. */
    var push: Boolean
        get() = prefs.getBoolean("push", false)
        set(value) = prefs.edit { putBoolean("push", value) }

    /** Adres push zapisany na serwerze (pusty – urządzenie nie jest zarejestrowane). */
    var pushEndpoint: String
        get() = prefs.getString("push_adres", "").orEmpty()
        set(value) = prefs.edit { putString("push_adres", value) }

    /** Ostatni stan rejestracji push do pokazania w ustawieniach (pusty – brak uwag). */
    var pushStatus: String
        get() = prefs.getString("push_stan", "").orEmpty()
        set(value) = prefs.edit { putString("push_stan", value) }

    /** Push jest czynny, gdy włączono go w ustawieniach i serwer ma adres tego urządzenia. */
    val pushActive: Boolean get() = push && pushEndpoint.isNotBlank()

    /** Wybrany głos rozmowy (pusty – domyślny głos serwera). */
    var voice: String
        get() = prefs.getString("glos", "").orEmpty()
        set(value) = prefs.edit { putString("glos", value) }

    /** Położenie języczka (część wysokości ekranu 0..1). */
    var edgeTabPosition: Float
        get() = prefs.getFloat("jezyczek_pozycja", 0.35f)
        set(value) = prefs.edit { putFloat("jezyczek_pozycja", value.coerceIn(0.05f, 0.9f)) }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
