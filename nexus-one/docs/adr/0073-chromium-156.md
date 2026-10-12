# ADR-0073: Przejście na Chromium 156.0.8078.25

- Status: zaakceptowana (decyzja właściciela z 12.10.2026, pozycja 46 rejestru); przeniesienie łatek wykonane, **niepotwierdzone budową**
- Data: 2026-10-12
- Powiązane: ADR-0058 (procedura przejścia), ADR-0054 (łatki i obszary); `docs/wydania/chromium-156.0.8078.25-konflikty.md`

## Kontekst
Nexus One był przypięty do 154.0.8037.57. Decyzja 46: przejść na najnowsze stabilne Chromium 156. Stan kanału stabilnego
(`chromiumdash`, 12.10.2026): Android 156.0.8078.25, Windows i Mac 156.0.8078.12, Linux nadal 155.0.8059.39. Wersja
156.0.8078.25 jest najnowszym wydaniem linii 156 w kanale stabilnym (tag istnieje w `chromium.googlesource.com`); na Linuksie
stabilne 156 jeszcze nie wyszło, więc `update-chromium.py check` może do tego czasu raportować Linuksa jako starszego.

## Decyzja
- Pin: `CHROMIUM_VERSION` i `CHROMIUM_REVISION` = 156.0.8078.25 (commit `1228231501697ff7a4a0150ea8ae6df37bb99331`, pozycja
  1706539), `overrides/chrome/VERSION`: MAJOR=156, MINOR=0, BUILD=8078 (PATCH, licznik wydań Nexus One, bez zmian: podnosi się
  przy wydaniu). `args.gn` w `build/args/` nie zawiera wersji Chromium, więc nie wymagał zmian; `scripts/sync.sh` czyta pin.
- `update-chromium.py bump`: pole `source` w `CHROMIUM_REVISION` pochodzi teraz z pętli po czterech platformach (wcześniej
  tylko Linux, więc wersja nowsza niż na Linuksie nie dawała się przypiąć).
- Wszystkie łatki z `series` przeniesiono na kontekst 156 bez drzewa Chromium: pliki upstreamu pobrano do odczytu do katalogu
  tymczasowego, każdy hunk dopasowano do tekstu pliku 156 (kontekst, liczniki hunków, adresy `@@`).

### Łatki przeniesione (kontekst zmieniony w 156)
| Łatka | Zmiana |
|---|---|
| `010-build-hooks` | nowy kontekst `chrome/browser/ui/BUILD.gn` i sąsiednich plików budowy |
| `040-side-panel` | kontekst `chrome_command_ids.h`, `side_panel_ui`; użycie `SidePanelUI::From(BrowserWindowInterface*)` |
| `045-pages` | w `search.cc` wartość `default_is_google` liczona przed `#if`; blok Nexus przeniesiony za nią |
| `050-color-mixers` | kontekst `chrome/browser/ui/color/BUILD.gn` |
| `070-sync-prefs` | `SyncablePrefMetadata` wymaga piątego argumentu `WriteBehavior` (ustawiono `kWriteToBoth`); numeracja wpisów bez zmian |
| `140-module-rail` | `organizer_panel_container_` zastąpiony przez `organizer_tray_` w kontekście destruktora; hunki układu przesunięte |

### Łatki sprawdzone czytaniem kontekstu (hunki pasują bez zmian)
`020-url-scheme`, `030-services`, `060-privacy-defaults`, `080-updater`, `090-profiles`, `100-pinned-nexus-actions`,
`110-no-api-keys-infobar`, `120-windows-install-identity`, `130-first-run`, `150-protection-page-action`, `160-profile-policy`,
`170-nexus-keyword`, `180-updater-registration`, `190-omnibox-ask`, `200-android-account`, `210-mac-bundle`. We wszystkich szesnastu
otoczenie hunków (±12 wierszy) porównano między tagami 154 i 156; zmiany dotyczyły tylko wierszy poza hunkami (porządek
`#include`, zależności w `BUILD.gn`).
Poprawka dodanego kodu: `190-omnibox-ask` używał `AutocompleteMatchType::SEARCH_OTHER_ENGINE`; w 156 enum jest w przestrzeni
`omnibox::` i nazywa się `kSearchOtherEngine`. Wartości `metrics::OmniboxInputType::URL`, `FeaturedKeywordMode::kFalse`,
`StarterPackId::kGemini` i `NTP_REALBOX` istnieją w 156 bez zmian.

### Kod nakładki
W 156 `BrowserWindowInterface::GetFeatures().side_panel_ui()` nie istnieje; zastąpiono wywołaniem `SidePanelUI::From(browser)` w
`nexus_module_rail.cc`, `nexus_side_panel.cc`, `nexus_browsertest.cc` i `nexus_interactive_uitest.cc`.

## Czego nie sprawdzono
- Budowy Chromium (ani żadnego celu) nie uruchomiono: zero potwierdzenia, że łatki i nakładka kompilują się w 156. Dryf API poza
  czytanymi miejscami (np. inne wywołania Chromium z `browser/`, `services/`, `app/`) wykryje dopiero budowa `linux-x64-testing`.
  `gates.md` (F8, PRD §6) opisuje to jako niepotwierdzone budową.
- Android: stan `kMigrateAccountManagerDelegate` i `AccountManagerDelegate.java` bez zmian względem 154 (raport konfliktów).
- Protokół Sync (`sync/apps/api/proto/chromium/REVISION`) pozostaje na 154.0.8037.57: pliki `.proto` nie zostały ponownie
  pobrane i porównane, a plik identyfikuje źródło protokołu. Przegląd zmian protokołu w 156 jest zadaniem następnym.
- Dokumenty `docs/research/*` opisują drzewo 154.0.8037.57 zainstalowane na serwerze (`tools/check-chromium-paths.py` czyta to
  drzewo); odświeżyć po instalacji drzewa 156 (`chromium-drzewo --wersja 156.0.8078.25`).
- Wersje w danych testowych WebUI (`154.0.8037.1004`) to dane przykładowe, nie pin.

## Konsekwencje
- Do budowy potrzebne jest drzewo 156.0.8078.25 na serwerze (zadanie admina, ADR-0058 pkt 2); potem `apply-patches.sh`,
  `export-patches.sh --check`, budowa `linux-x64-testing`, `nexus_unittests`, `browser_tests --gtest_filter='Nexus*'`.
- Po wyjściu stabilnego 156 na Linuksie i kolejnych wydań 156 powtórzyć `update-chromium.py conflicts`.
