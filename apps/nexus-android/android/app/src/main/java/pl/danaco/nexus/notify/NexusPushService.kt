// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-android/android/app/src/main/java/pl/danaco/nexus/notify/NexusPushService.kt
// Responsibility:   Implements NexusPushService.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
package pl.danaco.nexus.notify

import android.util.Log
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.launch
import org.unifiedpush.android.connector.FailedReason
import org.unifiedpush.android.connector.PushService
import org.unifiedpush.android.connector.data.PushEndpoint
import org.unifiedpush.android.connector.data.PushMessage
import pl.danaco.nexus.Nexus
import pl.danaco.nexus.config.AppSettings

/**
 * Odbiór powiadomień UnifiedPush: dystrybutor (np. ntfy) dostarcza zaszyfrowaną treść, biblioteka ją
 * odszyfrowuje, a usługa pokazuje powiadomienie o zakończonym zadaniu. Adres push trafia na serwer
 * (`/api/push/subscriptions`), który wysyła powiadomienia tym samym kanałem co Web Push przeglądarek.
 */
class NexusPushService : PushService() {
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)

    override fun onDestroy() {
        scope.cancel()
        super.onDestroy()
    }

    override fun onNewEndpoint(endpoint: PushEndpoint, instance: String) {
        val settings = AppSettings(this)
        val keys = endpoint.pubKeySet
        if (endpoint.temporary) return
        if (keys == null) {
            // Dystrybutor bez szyfrowania Web Push: serwer nie mógłby wysłać treści bezpiecznie.
            settings.pushEndpoint = ""
            settings.pushStatus = STATUS_BEZ_SZYFROWANIA
            return
        }
        scope.launch {
            try {
                Nexus.api(applicationContext).registerPush(endpoint.url, keys.pubKey, keys.auth, Nexus.deviceName())
                settings.pushEndpoint = endpoint.url
                settings.pushStatus = ""
            } catch (error: Exception) {
                Nexus.handleFailure(applicationContext, error)
                settings.pushStatus = STATUS_BLAD_SERWERA
                Log.w(TAG, "Nie udało się zapisać adresu push na serwerze: ${error.message}")
            }
        }
    }

    override fun onMessage(message: PushMessage, instance: String) {
        val payload = PushPayload.parse(message.content) ?: return
        if (payload.runId.isNotBlank()) RunWatch.remove(this, payload.runId)
        Notifications.runFinished(this, payload.runId, payload.conversationId, payload.title, payload.status)
    }

    override fun onRegistrationFailed(reason: FailedReason, instance: String) {
        val settings = AppSettings(this)
        settings.pushEndpoint = ""
        settings.pushStatus = when (reason) {
            FailedReason.NETWORK -> STATUS_BRAK_SIECI
            FailedReason.ACTION_REQUIRED -> STATUS_WYMAGANE_DZIALANIE
            FailedReason.VAPID_REQUIRED -> STATUS_BLAD_SERWERA
            FailedReason.INTERNAL_ERROR -> STATUS_BLAD_DYSTRYBUTORA
        }
    }

    override fun onUnregistered(instance: String) {
        val settings = AppSettings(this)
        val endpoint = settings.pushEndpoint
        settings.pushEndpoint = ""
        if (endpoint.isBlank()) return
        scope.launch {
            try {
                Nexus.api(applicationContext).unregisterPush(endpoint)
            } catch (error: Exception) {
                Log.w(TAG, "Nie udało się usunąć adresu push z serwera: ${error.message}")
            }
        }
    }

    companion object {
        private const val TAG = "NexusPush"
        const val INSTANCE = "nexus"
        const val STATUS_BEZ_SZYFROWANIA = "Wybrany dystrybutor nie obsługuje szyfrowania Web Push – wybierz inny (np. ntfy)."
        const val STATUS_BLAD_SERWERA = "Serwer Nexusa nie przyjął rejestracji powiadomień. Spróbuj ponownie później."
        const val STATUS_BRAK_SIECI = "Dystrybutor powiadomień nie ma połączenia z siecią."
        const val STATUS_WYMAGANE_DZIALANIE = "Dystrybutor powiadomień wymaga działania – otwórz jego aplikację."
        const val STATUS_BLAD_DYSTRYBUTORA = "Dystrybutor powiadomień zgłosił błąd. Spróbuj ponownie."
    }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
