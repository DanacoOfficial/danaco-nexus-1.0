<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-mail/0005-desktop-tauri.md -->
<!-- Responsibility:   Documents 0005-desktop-tauri.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# ADR-0005. Aplikacja desktop: Tauri 2

| | |
|---|---|
| **Status** | przyjęta |
| **Data** | 2026-09-29 |

## Rozważone warianty

| Kryterium | Tauri 2.11 | Electron |
|---|---|---|
| RAM w spoczynku (typowo) | 80–150 MB (systemowy WebView) | 250–400 MB (Chromium + Node) |
| Rozmiar instalatora | 5–15 MB | 90–150 MB |
| Powiadomienia natywne | wtyczka `notification` | `Notification` |
| `mailto:` i skojarzenia `.eml`/`.ics` | wtyczka `deep-link`, `fileAssociations` w bundlerze | `setAsDefaultProtocolClient` |
| Tray | wbudowany `tray-icon` | `Tray` |
| Auto-update z podpisem | wtyczka `updater` (podpis minisign obowiązkowy) | `electron-updater` |
| Sekrety w keychainie | crate `keyring` (DPAPI/Keychain/libsecret) | `safeStorage` |
| Spójność renderowania maili | WebView2 (Chromium) / WKWebView / WebKitGTK — różnice | jednolity Chromium |
| Powierzchnia ataku | Rust + uprawnienia capabilities domyślnie odmawiające | Node w procesie głównym |
| Na hoście budowy | `tauri` CLI 2.11.5, `tauri-driver`, `WebKitWebDriver` dostępne | — |

## Decyzja

Tauri 2. Ryzyko różnic renderowania HTML maili ogranicza to, że treść jest sanityzowana do
podzbioru HTML/CSS (ADR-0020 w fazie webmaila) i renderowana w sandboxowanym iframe z CSP — ten sam kod co web.
Testy E2E desktop: WebDriver (`tauri-driver` + `WebKitWebDriver`) pod `Xvfb`.

## Konsekwencje

Budowy Windows/macOS na natywnych wykonawcach uruchamia kontrola lokalna wydań (ADR-0038), nie CI (`docs/architecture/nexus/blokady.md`).

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
