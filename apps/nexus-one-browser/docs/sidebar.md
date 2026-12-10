<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           apps/nexus-one-browser/docs/sidebar.md -->
<!-- Responsibility:   Documents sidebar.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus One — Panel boczny

| | |
|---|---|
| **Produkt** | Nexus One |
| **Rodzaj** | Przeglądarka internetowa z asystentem Nexus |
| **Opis** | Nexus One jest przeglądarką opartą na Chromium (nakładka łatek i własny kod) z kontem Nexus Home, asystentem Nexus, plikami w chmurze Nexus, synchronizacją danych i własnym systemem projektowym. |
| **Producent** | Danaco Holding Group Sp. z o.o. |
| **Twórca** | Danaco Holding Group Sp. z o.o. (Dariusz Naharnowicz) |
| **Wersja** | 1.0 |
| **Status** | Deweloperski |
| **Data** | 2026-10-12 |

**Informacje szczegółowe dokumentu:**

| | |
|---|---|
| **Tytuł** | Panel boczny |
| **Klasa dokumentu** | Stan wdrożenia |
| **Odbiorcy** | deweloper przeglądarki · deweloper WebUI |
| **Przeznaczenie** | Opisuje moduły panelu bocznego Nexus One, polecenia i skróty, działanie panelu Nexus, dostęp do sieci stron WebUI, zasoby i testy. |
| **Zakres** | moduły panelu, skróty, działanie panelu, polecenia przeglądarki, dostęp do sieci, zasoby, testy |
| **Poza zakresem** | wygląd stron panelu — [Wzorzec wizualny: nowa karta](../../../design/brand/nexus-one/patterns/pattern-new-card.md); katalog komponentów — [Komponenty](../../../design/brand/nexus-one/design-system/components.md) |
| **Dokument nadrzędny** | [Przeglądarka Nexus One](../README.md) |
| **Dokumenty powiązane** | [Budowa stron WebUI i panel boczny](../../../docs/adr/nexus-one/0026-webui-build-and-side-panel.md) · [Dostęp do modułów panelu bocznego z menu i klawiatury](../../../docs/adr/nexus-one/0038-sidebar-module-access.md) · [Dostęp paneli WebUI Nexus do sieci](../../../docs/adr/nexus-one/0035-webui-network-access.md) · [Schemat nexus:// dla stron wewnętrznych](../../../docs/adr/nexus-one/0011-nexus-url-scheme.md) |
| **Źródła normatywne** | `apps/nexus-one-browser/browser/ui/side_panel/` · `apps/nexus-one-browser/browser/ui/webui/` · `apps/nexus-one-browser/webui/src/pages/` · `apps/nexus-one-browser/patches/040-side-panel.patch` |
| **Zasada nadrzędna** | Strony paneli nie wysyłają żądań sieciowych poza wyjątkiem paneli Cloud i asystenta; resztę obsługuje most przeglądarki. |

---

## Spis treści

1. [Moduły](#1-moduły)
2. [Działanie panelu Nexus](#2-działanie-panelu-nexus)
3. [Polecenia przeglądarki](#3-polecenia-przeglądarki)
4. [Dostęp do sieci](#4-dostęp-do-sieci)
5. [Zasoby](#5-zasoby)
6. [Testy](#6-testy)

---

## 1. Moduły

| Moduł | Źródło | Strona / panel | Polecenie |
|---|---|---|---|
| Asystent | Nexus | `chrome://nexus-assistant.top-chrome` | `IDC_SHOW_NEXUS_ASSISTANT_SIDE_PANEL` (`Ctrl+Shift+.` przełącza panel, `Alt+Shift+1`) |
| Cloud | Nexus | `chrome://nexus-cloud.top-chrome` | `IDC_SHOW_NEXUS_CLOUD_SIDE_PANEL` (`Alt+Shift+2`) |
| Kolekcje (z przestrzeniami roboczymi i wyborem motywu) | Nexus | `chrome://nexus-collections.top-chrome` | `IDC_SHOW_NEXUS_COLLECTIONS_SIDE_PANEL` (`Alt+Shift+3`) |
| Notatki | Nexus | `chrome://nexus-notes.top-chrome` | `IDC_SHOW_NEXUS_NOTES_SIDE_PANEL` (`Alt+Shift+4`) |
| Historia | Nexus | `chrome://nexus-history.top-chrome` | `IDC_SHOW_NEXUS_HISTORY_SIDE_PANEL` (`Alt+Shift+5`) |
| Zakładki | Chromium | panel zakładek Chromium | `IDC_SHOW_BOOKMARK_SIDE_PANEL` |

Skróty `Alt+Shift+1…5` (Windows i Linux) wynikają z decyzji [Dostęp do modułów panelu bocznego z menu i klawiatury](../../../docs/adr/nexus-one/0038-sidebar-module-access.md); na macOS skróty `Cmd+Option+1…5` wymagają osobnej tabeli
(`global_keyboard_shortcuts_mac.mm`) i budowy na Macu, więc czekają na komputer Mac (Blokady). W pasku adresu strony wewnętrzne wyświetlają się jako `nexus://`
([Schemat nexus:// dla stron wewnętrznych](../../../docs/adr/nexus-one/0011-nexus-url-scheme.md)).

---

## 2. Działanie panelu Nexus

1. `RegisterNexusSidePanelEntries` rejestruje wpis w `SidePanelRegistry` okna.
2. Otwarcie tworzy `SidePanelWebUIViewT` z `WebUIContentsWrapperT` dla strony panelu (top-chrome WebUI z włączonym `chrome.send`).
3. Strona po pierwszym renderze wysyła `showUI`; dopiero wtedy panel się pokazuje.
4. Most `NexusBridgeHandler` obsługuje: konfigurację usług, tokeny OAuth dla usługi, treść aktywnej karty (na żądanie użytkownika), otwieranie adresów, logowanie, kolekcje, przestrzenie robocze, historię, wariant
   ciemnego motywu. Każde żądanie ma identyfikator odpowiedzi i jest walidowane.

---

## 3. Polecenia przeglądarki

W przypiętej wersji Chromium polecenia `IDC_*` przechodzą przez `CommandActionUpdater`: polecenie działa (i jest włączone) tylko wtedy, gdy ma akcję zmapowaną w `chrome_action_id.h` (`E(kAction…, IDC_…)`) i zarejestrowaną
w `BrowserActions` (`browser_actions.cc`). Samo `UpdateCommandEnabled` w `BrowserCommandController` nie wystarcza, bo polecenie pozostaje wyłączone. Polecenia Nexus: panele boczne (`SidePanelAction`) i `IDC_SHOW_NEXUS_SETTINGS`
(`kActionShowNexusSettings`, otwiera `chrome://nexus-settings`).

---

## 4. Dostęp do sieci

Strony WebUI domyślnie nie mogą wysyłać żądań sieciowych; przeglądarka zabija renderer, który spróbuje. Wyjątek mają tylko panele Cloud i asystenta (`IsNexusWebUIAllowedToMakeNetworkRequests`, łatka
`040-side-panel.patch`, [Dostęp paneli WebUI Nexus do sieci](../../../docs/adr/nexus-one/0035-webui-network-access.md)); cele ogranicza CSP `connect-src` (API usług z [Przełączniki adresów usług Nexus w czasie uruchomienia](../../../docs/adr/nexus-one/0034-service-endpoint-switches.md)
i lokalny model). Pozostałe moduły korzystają wyłącznie z mostu.

---

## 5. Zasoby

Strony budowane są przez Vite do `webui/dist` i pakowane przez GRIT. Po zmianie `webui/src` trzeba przebudować `dist` (`pnpm -C webui build`, robi to `scripts/build.sh`) przed ninja.

---

## 6. Testy

`pnpm -C webui test` (Vitest w przeglądarce i axe), `nexus_unittests` (most), `browser_tests --gtest_filter='Nexus*'` (otwieranie modułów, przełączanie, most, kolekcje), `interactive_ui_tests --gtest_filter='Nexus*'`
(skróty klawiszowe `Ctrl+Shift+.` i `Alt+Shift+1…5`).

---

*Koniec dokumentu. Panel boczny — Stan wdrożenia, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
