// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-android/android/app/src/main/java/pl/danaco/nexus/config/NexusConfig.kt
// Responsibility:   Implements NexusConfig.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
package pl.danaco.nexus.config

import android.net.Uri
import pl.danaco.nexus.BuildConfig

/** Adresy serwera Nexusa używane przez aplikację. */
object NexusConfig {
    val BASE_URL: String = BuildConfig.NEXUS_URL.trimEnd('/')

    /** Kompaktowy czat do osadzania (tryb osadzony, umowa `?widok=panel`). */
    val PANEL_URL: String = "$BASE_URL/?widok=panel"

    val ORIGIN: String = BASE_URL

    val HOST: String = Uri.parse(BASE_URL).host ?: "app.danaco-nexus.pl"

    /**
     * Domena witryny: host aplikacji bez pierwszej etykiety (app.danaco-nexus.pl → danaco-nexus.pl).
     * Logowanie prowadzi przez Nexus Home pod domeną główną, a chmura i jej pliki leżą w osobnej
     * poddomenie z tym samym ciasteczkiem sesji, więc obie muszą zostać „swoje”.
     */
    val SITE: String = siteOf(HOST)

    /** Czy adres należy do Nexusa (aplikacja, Nexus Home, API, chmura) – wtedy zostaje w oknie aplikacji. */
    fun isNexusHost(host: String?): Boolean {
        if (host == null) return false
        val normalized = host.lowercase()
        return normalized == SITE || normalized.endsWith(".$SITE")
    }

    internal fun siteOf(host: String): String {
        val labels = host.lowercase().split('.')
        if (labels.size < 3 || labels.all { label -> label.isNotEmpty() && label.all(Char::isDigit) }) return labels.joinToString(".")
        return labels.drop(1).joinToString(".")
    }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
