<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-one/0073-chromium-156.md -->
<!-- Responsibility:   Documents 0073-chromium-156.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus One — Przejście na Chromium 156.0.8078.25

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
| **Tytuł** | Przejście na Chromium 156.0.8078.25 |
| **Klasa dokumentu** | Specyfikacja docelowa |
| **Status decyzji** | Zastąpiona 2026-11-15 przejściem na Chromium 157.0.8103.78 (pin w `przegladarka/CHROMIUM_VERSION`, [Raport konfliktów Chromium 157.0.8103.78](../../runbooks/nexus-one/chromium-releases/chromium-157.0.8103.78-conflicts.md)); dokument opisuje stan z 2026-10-12 |
| **Odbiorcy** | wydawca przeglądarki · deweloper · administrator serwera budującego |
| **Przeznaczenie** | Ustala przypięcie Chromium 156.0.8078.25, wykaz łatek przeniesionych i sprawdzonych oraz listę tego, czego bez budowy nie sprawdzono. |
| **Zakres** | wybór wersji, pin, zmiana polecenia `bump`, łatki przeniesione, łatki sprawdzone czytaniem kontekstu, poprawki interfejsu, elementy niesprawdzone |
| **Poza zakresem** | procedura ogólna — [Procedura przejścia na nową wersję Chromium](0058-chromium-update-procedure.md) |
| **Dokument nadrzędny** | [Rejestr decyzji](decisions.md) |
| **Dokumenty powiązane** | [Model nakładki na Chromium](0001-chromium-overlay-model.md) · [Procedura przejścia na nową wersję Chromium](0058-chromium-update-procedure.md) · [Stan weryfikacji](../../architecture/nexus-one/validation/gates.md) · [Raport konfliktów Chromium 156.0.8078.25](../../runbooks/nexus-one/chromium-releases/chromium-156.0.8078.25-conflicts.md) |
| **Źródła normatywne** | `przegladarka/CHROMIUM_VERSION` · `przegladarka/CHROMIUM_REVISION` · `przegladarka/overrides/chrome/VERSION` · `przegladarka/patches/series` · `przegladarka/scripts/update-chromium.py` |
| **Zasada nadrzędna** | Dokument historyczny: bieżący pin to 157.0.8103.78. Pin 156.0.8078.25 nie został potwierdzony budową. |

---

## Spis treści

1. [Kontekst](#1-kontekst)
2. [Decyzja](#2-decyzja)
3. [Łatki przeniesione (kontekst zmieniony w 156)](#3-łatki-przeniesione-kontekst-zmieniony-w-156)
4. [Łatki sprawdzone czytaniem kontekstu (hunki pasują bez zmian)](#4-łatki-sprawdzone-czytaniem-kontekstu-hunki-pasują-bez-zmian)
5. [Kod nakładki](#5-kod-nakładki)
6. [Czego nie sprawdzono](#6-czego-nie-sprawdzono)
7. [Konsekwencje](#7-konsekwencje)

---

## 1. Kontekst

Nexus One był przypięty do 154.0.8037.57. Właściciel zdecydował o przejściu na najnowsze stabilne Chromium 156. Stan kanału stabilnego
(`chromiumdash`, 2026-10-12): Android 156.0.8078.25, Windows i Mac 156.0.8078.12, Linux nadal 155.0.8059.39. Wersja 156.0.8078.25 jest
najnowszym wydaniem linii 156 w kanale stabilnym (tag istnieje w `chromium.googlesource.com`); na Linuksie stabilne 156 jeszcze nie wyszło,
więc `update-chromium.py check` może do tego czasu raportować Linuksa jako starszego.

---

## 2. Decyzja

- Pin: `CHROMIUM_VERSION` i `CHROMIUM_REVISION` równe 156.0.8078.25 (commit `1228231501697ff7a4a0150ea8ae6df37bb99331`, pozycja 1706539);
  `overrides/chrome/VERSION`: MAJOR=156, MINOR=0, BUILD=8078; PATCH (licznik wydań Nexus One) bez zmian, podnosi się przy wydaniu. Pliki
  argumentów budowy w `build/args/` nie zawierają wersji Chromium, więc nie wymagały zmian; `scripts/sync.sh` czyta pin.
- `update-chromium.py bump`: pole `source` w `CHROMIUM_REVISION` pochodzi teraz z pętli po czterech platformach (wcześniej tylko z Linuksa,
  więc wersja nowsza niż na Linuksie nie dawała się przypiąć).
- Wszystkie łatki z `series` przeniesiono na kontekst 156 bez drzewa Chromium: pliki upstreamu pobrano do odczytu do katalogu tymczasowego,
  a każdy hunk dopasowano do tekstu pliku 156 (kontekst, liczniki hunków, adresy `@@`).

---

## 3. Łatki przeniesione (kontekst zmieniony w 156)

| Łatka | Zmiana |
|---|---|
| `010-build-hooks` | nowy kontekst `chrome/browser/ui/BUILD.gn` i sąsiednich plików budowy |
| `040-side-panel` | kontekst `chrome_command_ids.h` i `side_panel_ui`; użycie `SidePanelUI::From(BrowserWindowInterface*)` |
| `045-pages` | w `search.cc` wartość `default_is_google` liczona przed `#if`; blok Nexus przeniesiony za nią |
| `050-color-mixers` | kontekst `chrome/browser/ui/color/BUILD.gn` |
| `070-sync-prefs` | `SyncablePrefMetadata` wymaga piątego argumentu `WriteBehavior` (ustawiono `kWriteToBoth`); numeracja wpisów bez zmian |
| `140-module-rail` | `organizer_panel_container_` zastąpiony przez `organizer_tray_` w kontekście destruktora; hunki układu przesunięte |

---

## 4. Łatki sprawdzone czytaniem kontekstu (hunki pasują bez zmian)

`020-url-scheme`, `030-services`, `060-privacy-defaults`, `080-updater`, `090-profiles`, `100-pinned-nexus-actions`, `110-no-api-keys-infobar`,
`120-windows-install-identity`, `130-first-run`, `150-protection-page-action`, `160-profile-policy`, `170-nexus-keyword`, `180-updater-registration`,
`190-omnibox-ask`, `200-android-account` i `210-mac-bundle`. We wszystkich szesnastu otoczenie hunków (±12 wierszy) porównano między tagami 154 i 156;
zmiany dotyczyły tylko wierszy poza hunkami (porządek `#include`, zależności w `BUILD.gn`).

Poprawka dodanego kodu: `190-omnibox-ask` używał `AutocompleteMatchType::SEARCH_OTHER_ENGINE`; w 156 enum jest w przestrzeni `omnibox::` i nazywa się
`kSearchOtherEngine`. Wartości `metrics::OmniboxInputType::URL`, `FeaturedKeywordMode::kFalse`, `StarterPackId::kGemini` i `NTP_REALBOX` istnieją w 156
bez zmian.

---

## 5. Kod nakładki

W 156 `BrowserWindowInterface::GetFeatures().side_panel_ui()` nie istnieje; zastąpiono go wywołaniem `SidePanelUI::From(browser)` w
`nexus_module_rail.cc`, `nexus_side_panel.cc`, `nexus_browsertest.cc` i `nexus_interactive_uitest.cc`.

---

## 6. Czego nie sprawdzono

| Element | Stan |
|---|---|
| Budowa | żadnego celu Chromium nie zbudowano, więc nie ma potwierdzenia, że łatki i nakładka kompilują się w 156; dryf interfejsów poza czytanymi miejscami (inne wywołania Chromium z `browser/`, `services/`, `app/`) wykaże dopiero budowa `linux-x64-testing`; [Stan weryfikacji](../../architecture/nexus-one/validation/gates.md) opisuje to jako niepotwierdzone budową |
| Android | stan `kMigrateAccountManagerDelegate` i `AccountManagerDelegate.java` bez zmian względem 154 (raport konfliktów) |
| Protokół Sync | wykonane 2026-10-12: kopia `.proto` (`sync/apps/api/proto/chromium`, `REVISION` 156.0.8078.25) odświeżona z tagu 156.0.8078.25 i klasy TypeScript wygenerowane `buf generate`; zmiany względem 154: nowy plik `autofill_entity_suppression_specifics.proto`, nowe pola opcjonalne (`context_token`, `pass_view_url`, `issue_time_unix_epoch_micros`, `glic_experimental_triggering_capabilities`, `skill.enabled`), `autofill_offer` i `web_apk` w `EntitySpecifics` oznaczone `deprecated` (`web_apk` jako `EmptySpecifics`); serwer Sync nie używa żadnego z usuniętych kształtów (sprawdzono przeszukaniem kodu), `tsc` serwera bez błędów; testów nie uruchomiono |
| Dokumenty badań | `docs/research/*` opisują drzewo 154.0.8037.57 zainstalowane na serwerze (`tools/check-chromium-paths.py` czyta to drzewo); odświeżyć po instalacji drzewa 156 (`chromium-drzewo --wersja 156.0.8078.25`) |
| Dane testowe WebUI | wersje `154.0.8037.1004` to dane przykładowe, a nie pin |

---

## 7. Konsekwencje

- Do budowy potrzebne jest drzewo 156.0.8078.25 na serwerze (zadanie administratora, [Procedura przejścia na nową wersję Chromium](0058-chromium-update-procedure.md));
  potem `apply-patches.sh`, `export-patches.sh --check`, budowa `linux-x64-testing`, `nexus_unittests` i `browser_tests --gtest_filter='Nexus*'`.
- Po wyjściu stabilnego 156 na Linuksie i po kolejnych wydaniach 156 należy powtórzyć `update-chromium.py conflicts`.

---

*Koniec dokumentu. Przejście na Chromium 156.0.8078.25 — Specyfikacja docelowa, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
