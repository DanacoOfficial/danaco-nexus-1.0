# Sidebar Nexus One

Decyzja: ADR-0026. Kod: `browser/ui/side_panel/`, `browser/ui/webui/`, `webui/src/pages/`.

| Moduł | Źródło | Strona / panel | Polecenie |
|---|---|---|---|
| Asystent | Nexus | `chrome://nexus-assistant.top-chrome` | `IDC_SHOW_NEXUS_ASSISTANT_SIDE_PANEL` (`Ctrl+Shift+.` przełącza sidebar, `Alt+Shift+1`) |
| Cloud | Nexus | `chrome://nexus-cloud.top-chrome` | `IDC_SHOW_NEXUS_CLOUD_SIDE_PANEL` (`Alt+Shift+2`) |
| Kolekcje (z Workspaces i wyborem motywu) | Nexus | `chrome://nexus-collections.top-chrome` | `IDC_SHOW_NEXUS_COLLECTIONS_SIDE_PANEL` (`Alt+Shift+3`) |
| Notatki | Nexus | `chrome://nexus-notes.top-chrome` | `IDC_SHOW_NEXUS_NOTES_SIDE_PANEL` (`Alt+Shift+4`) |
| Historia | Nexus | `chrome://nexus-history.top-chrome` | `IDC_SHOW_NEXUS_HISTORY_SIDE_PANEL` (`Alt+Shift+5`) |
| Zakładki | upstream | panel zakładek Chromium | `IDC_SHOW_BOOKMARK_SIDE_PANEL` |

Skróty `Alt+Shift+1…5` (Windows i Linux) wynikają z ADR-0038; na macOS skróty `Cmd+Option+1…5` wymagają osobnej tabeli
(`global_keyboard_shortcuts_mac.mm`) i budowy na Macu, więc czekają na B-09.

W pasku adresu strony wewnętrzne wyświetlają się jako `nexus://` (ADR-0011).

## Jak działa panel Nexus

1. `RegisterNexusSidePanelEntries` rejestruje wpis w `SidePanelRegistry` okna.
2. Otwarcie tworzy `SidePanelWebUIViewT` z `WebUIContentsWrapperT` dla strony panelu (top-chrome WebUI
   z włączonym `chrome.send`).
3. Strona po pierwszym renderze wysyła `showUI`; dopiero wtedy panel się pokazuje.
4. Most `NexusBridgeHandler` obsługuje: konfigurację usług, tokeny OAuth per usługa, treść aktywnej karty
   (na żądanie użytkownika), otwieranie adresów, logowanie, kolekcje, Workspaces, historię, wariant
   ciemnego motywu. Każde żądanie ma identyfikator odpowiedzi i jest walidowane.

## Polecenia przeglądarki

W przypiętej wersji Chromium polecenia `IDC_*` przechodzą przez `CommandActionUpdater`: polecenie
działa (i jest włączone) tylko wtedy, gdy ma akcję zmapowaną w `chrome_action_id.h`
(`E(kAction…, IDC_…)`) i zarejestrowaną w `BrowserActions` (`browser_actions.cc`). Samo
`UpdateCommandEnabled` w `BrowserCommandController` nie wystarcza — polecenie pozostaje wyłączone.
Polecenia Nexus: panele sidebara (`SidePanelAction`) i `IDC_SHOW_NEXUS_SETTINGS`
(`kActionShowNexusSettings`, otwiera `chrome://nexus-settings`).

## Dostęp do sieci

Strony WebUI domyślnie nie mogą wysyłać żądań sieciowych — przeglądarka zabija renderer, który
spróbuje. Wyjątek (ADR-0035) mają tylko panele Cloud i asystenta
(`IsNexusWebUIAllowedToMakeNetworkRequests`, łatka 040); cele ogranicza CSP `connect-src`
(API usług z ADR-0034 i lokalny model). Pozostałe moduły korzystają wyłącznie z mostu.

## Zasoby

Strony budowane są przez Vite do `webui/dist` i pakowane przez GRIT. Po zmianie `webui/src` trzeba
przebudować `dist` (`pnpm -C webui build`, robi to `scripts/build.sh`) przed ninja.

## Testy

`pnpm -C webui test` (Vitest w przeglądarce + axe), `nexus_unittests` (most), `browser_tests
--gtest_filter='Nexus*'` (otwieranie modułów, przełączanie, most, kolekcje),
`interactive_ui_tests --gtest_filter='Nexus*'` (skróty klawiszowe `Ctrl+Shift+.` i `Alt+Shift+1…5`).
