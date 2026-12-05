// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-android/android/app/src/main/java/pl/danaco/nexus/MainActivity.kt
// Responsibility:   Implements MainActivity.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
package pl.danaco.nexus

import android.content.Intent
import android.net.Uri
import android.os.Bundle
import androidx.activity.OnBackPressedCallback
import androidx.appcompat.app.AlertDialog
import androidx.core.splashscreen.SplashScreen.Companion.installSplashScreen
import androidx.lifecycle.lifecycleScope
import com.getcapacitor.BridgeActivity
import kotlinx.coroutines.launch
import pl.danaco.nexus.api.ApiException
import pl.danaco.nexus.config.DeviceKeyStore
import pl.danaco.nexus.config.NexusConfig
import pl.danaco.nexus.notify.PushSetup
import pl.danaco.nexus.notify.RunWatch
import pl.danaco.nexus.overlay.EdgeTabService
import pl.danaco.nexus.web.BridgeMessage
import pl.danaco.nexus.web.NexusAndroidPlugin

/** Główne okno: aplikacja https://app.danaco-nexus.pl w WebView (Capacitor) z mostkiem natywnym. */
class MainActivity : BridgeActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        installSplashScreen()
        registerPlugin(NexusAndroidPlugin::class.java)
        super.onCreate(savedInstanceState)
        onBackPressedDispatcher.addCallback(
            this,
            object : OnBackPressedCallback(true) {
                override fun handleOnBackPressed() {
                    val webView = bridge?.webView
                    if (webView != null && webView.canGoBack()) {
                        webView.goBack()
                    } else {
                        moveTaskToBack(true)
                    }
                }
            },
        )
        if (savedInstanceState == null) openFromIntent(intent)
        verifyDeviceKey()
        checkMinimumVersion()
        PushSetup.refreshIfEnabled(this)
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        openFromIntent(intent)
    }

    override fun onStart() {
        super.onStart()
        RunWatch.cancel(this)
        EdgeTabService.startIfEnabled(this)
    }

    override fun onStop() {
        super.onStop()
        RunWatch.schedule(this)
    }

    private fun openFromIntent(intent: Intent?) {
        val link = intent?.data?.takeIf { intent.action == Intent.ACTION_VIEW && NexusConfig.isNexusHost(it.host) }
        val conversation = intent?.getStringExtra(EXTRA_CONVERSATION)
            ?: link?.path?.removePrefix("/c/")?.trimEnd('/')
        val path = when {
            BridgeMessage.isUuid(conversation) -> "/c/$conversation"
            intent?.action == ACTION_NEW_CONVERSATION -> "/"
            else -> return
        }
        intent?.removeExtra(EXTRA_CONVERSATION)
        bridge?.webView?.loadUrl(NexusConfig.BASE_URL + path)
    }

    /** Klucz cofnięty na serwerze jest usuwany – mostek poprosi o nowy przy następnym wejściu. */
    private fun verifyDeviceKey() {
        if (!DeviceKeyStore.get(this).hasKey) return
        lifecycleScope.launch {
            try {
                Nexus.api(this@MainActivity).me()
            } catch (error: ApiException) {
                Nexus.handleFailure(this@MainActivity, error)
            } catch (_: Exception) {
                // Brak sieci – sprawdzenie przy następnym uruchomieniu.
            }
        }
    }

    /**
     * Pyta serwer, czy ta wersja aplikacji jest jeszcze obsługiwana. Wersja poniżej minimalnej dostaje
     * okno z prośbą o aktualizację (odnośnik do instalatora), a brak odpowiedzi nie przeszkadza w pracy.
     */
    private fun checkMinimumVersion() {
        lifecycleScope.launch {
            val check = try {
                Nexus.api(this@MainActivity).checkClientVersion(BuildConfig.VERSION_NAME)
            } catch (_: Exception) {
                return@launch
            }
            if (!check.updateRequired || isFinishing) return@launch
            val builder = AlertDialog.Builder(this@MainActivity)
                .setTitle("Aplikacja wymaga aktualizacji")
                .setMessage(check.message)
                .setNegativeButton("Później", null)
            if (check.downloadPath.isNotBlank()) {
                builder.setPositiveButton("Pobierz") { _, _ ->
                    startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(NexusConfig.BASE_URL + check.downloadPath)))
                }
            }
            builder.show()
        }
    }

    companion object {
        const val EXTRA_CONVERSATION = "pl.danaco.nexus.ROZMOWA"
        const val ACTION_NEW_CONVERSATION = "pl.danaco.nexus.NOWA_ROZMOWA"
    }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
