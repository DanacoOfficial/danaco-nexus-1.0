// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-android/android/app/src/main/java/pl/danaco/nexus/web/NexusWebViewClient.kt
// Responsibility:   Implements NexusWebViewClient.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
package pl.danaco.nexus.web

import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import com.getcapacitor.Bridge
import com.getcapacitor.BridgeWebViewClient
import pl.danaco.nexus.config.NexusConfig

/**
 * Klient WebView okna głównego. Żądania do Nexusa idą prosto do sieci (bez proxy Capacitor,
 * który podmienia nagłówki odpowiedzi HTML, m.in. CSP) – mostek aplikacji wstrzykuje
 * `addDocumentStartJavaScript`. Lokalne pliki Capacitor (strona błędu) obsługuje klasa bazowa.
 */
class NexusWebViewClient(private val bridge: Bridge) : BridgeWebViewClient(bridge) {
    override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? {
        if (NexusConfig.isNexusHost(request.url.host)) return null
        return super.shouldInterceptRequest(view, request)
    }

    override fun onReceivedHttpError(view: WebView, request: WebResourceRequest, errorResponse: WebResourceResponse) {
        // Strona „brak połączenia” tylko dla błędów serwera; 404 itp. pokazuje sama aplikacja.
        if (errorResponse.statusCode >= 500) {
            super.onReceivedHttpError(view, request, errorResponse)
        }
    }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
