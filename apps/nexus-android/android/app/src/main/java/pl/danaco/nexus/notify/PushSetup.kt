// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-android/android/app/src/main/java/pl/danaco/nexus/notify/PushSetup.kt
// Responsibility:   Implements PushSetup.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
package pl.danaco.nexus.notify

import android.app.Activity
import android.content.Context
import android.util.Log
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch
import org.unifiedpush.android.connector.UnifiedPush
import pl.danaco.nexus.Nexus
import pl.danaco.nexus.config.AppSettings

/** Włączanie i wyłączanie powiadomień UnifiedPush (wybór dystrybutora i rejestracja na serwerze). */
object PushSetup {
    private const val TAG = "NexusPush"
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)

    /**
     * Wybiera dystrybutora (bieżącego, jedynego albo z okna wyboru) i rejestruje urządzenie. [done] dostaje
     * `false`, gdy na telefonie nie ma żadnego dystrybutora UnifiedPush.
     */
    fun enable(activity: Activity, done: (Boolean) -> Unit) {
        UnifiedPush.tryUseCurrentOrDefaultDistributor(activity) { available ->
            if (available) {
                AppSettings(activity).push = true
                register(activity.applicationContext)
            }
            done(available)
        }
    }

    /**
     * Prosi dystrybutora o adres push. Klucz VAPID serwera ogranicza ten adres do wiadomości z Nexusa;
     * adres wraca do [NexusPushService.onNewEndpoint].
     */
    fun register(context: Context) {
        scope.launch {
            val settings = AppSettings(context)
            try {
                val vapid = Nexus.api(context).pushPublicKey()
                if (vapid.isBlank()) {
                    settings.pushStatus = "Powiadomienia push są wyłączone na serwerze Nexusa."
                    return@launch
                }
                UnifiedPush.register(context, NexusPushService.INSTANCE, "Danaco Nexus", vapid)
            } catch (error: Exception) {
                Nexus.handleFailure(context, error)
                settings.pushStatus = NexusPushService.STATUS_BLAD_SERWERA
                Log.w(TAG, "Rejestracja push nie powiodła się: ${error.message}")
            }
        }
    }

    /** Odbiera adres push na serwerze i u dystrybutora; od tej chwili zadania znów obserwuje [RunWatch]. */
    fun disable(context: Context) {
        val settings = AppSettings(context)
        val endpoint = settings.pushEndpoint
        settings.push = false
        settings.pushEndpoint = ""
        settings.pushStatus = ""
        UnifiedPush.unregister(context, NexusPushService.INSTANCE)
        if (endpoint.isBlank()) return
        scope.launch {
            try {
                Nexus.api(context).unregisterPush(endpoint)
            } catch (error: Exception) {
                Log.w(TAG, "Nie udało się usunąć adresu push z serwera: ${error.message}")
            }
        }
    }

    /** Po starcie aplikacji odnawia rejestrację (dystrybutor mógł zmienić adres, a klucz serwera mógł się zmienić). */
    fun refreshIfEnabled(context: Context) {
        if (AppSettings(context).push) register(context.applicationContext)
    }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
