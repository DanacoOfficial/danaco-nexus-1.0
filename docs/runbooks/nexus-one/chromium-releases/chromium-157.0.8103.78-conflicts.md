<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/runbooks/nexus-one/chromium-releases/chromium-157.0.8103.78-conflicts.md -->
<!-- Responsibility:   Documents chromium-157.0.8103.78-conflicts.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus One — Raport konfliktów łatek: Chromium 157.0.8103.78

| | |
|---|---|
| **Produkt** | Nexus One |
| **Rodzaj** | Przeglądarka internetowa z asystentem Nexus |
| **Opis** | Nexus One jest przeglądarką opartą na Chromium (nakładka łatek i własny kod) z kontem Nexus Home, asystentem Nexus, plikami w chmurze Nexus, synchronizacją danych i własnym systemem projektowym. |
| **Producent** | Danaco Holding Group Sp. z o.o. |
| **Twórca** | Danaco Holding Group Sp. z o.o. (Dariusz Naharnowicz) |
| **Wersja** | 1.0 |
| **Status** | Deweloperski |
| **Data** | 2026-11-15 |

**Informacje szczegółowe dokumentu:**

| | |
|---|---|
| **Tytuł** | Raport konfliktów łatek: Chromium 157.0.8103.78 |
| **Klasa dokumentu** | Stan wdrożenia |
| **Odbiorcy** | wydawca przeglądarki · deweloper |
| **Przeznaczenie** | Zapisuje wynik polecenia `update-chromium.py conflicts 157.0.8103.78` z 2026-11-15, przeniesienie pięciu łatek na Chromium 157 oraz wynik `apply-patches.sh`, `export-patches.sh --check`, `gn gen` i `gn check` w drzewie 157. |
| **Zakres** | wybór wersji, wynik nakładania 22 łatek przed przeniesieniem, nadpisania z `overrides/`, stan AccountManagerDelegate na Androidzie, przeniesienie łatek, nowy cel `//nexus:chrome_browser_ui`, konfiguracja budowy trzech wariantów, przygotowanie drzewa |
| **Poza zakresem** | kompilacja i testy przeglądarki (plan wykonawczy Nexus 1.0, decyzja: tylko łatki i konfiguracja) |
| **Dokument nadrzędny** | [Wydania Nexus One](README.md) |
| **Dokumenty powiązane** | [Raport konfliktów łatek: Chromium 156.0.8078.25](chromium-156.0.8078.25-conflicts.md) · [Procedura przejścia na nową wersję Chromium](../../../adr/nexus-one/0058-chromium-update-procedure.md) · Android — plan |
| **Źródła normatywne** | `apps/nexus-one-browser/scripts/update-chromium.py` · `apps/nexus-one-browser/patches/series` · `apps/nexus-one-browser/patches/areas.txt` · `apps/nexus-one-browser/BUILD.gn` |
| **Zasada nadrzędna** | Tabela łatek w rozdziale 3 opisuje stan sprzed przeniesienia; po przeniesieniu wszystkie 22 łatki nakładają się na drzewo 157.0.8103.78, a `gn gen` i `gn check '//nexus/*'` kończą się kodem 0 dla `linux-x64`, `win-x64` i `android-arm64`; kodu nie skompilowano. |

---

## Spis treści

1. [Wybór wersji](#1-wybór-wersji)
2. [Przejście z Chromium 156.0.8078.25 na 157.0.8103.78](#2-przejście-z-chromium-1560807825-na-1570810378)
3. [Łatki](#3-łatki)
4. [Nadpisania (`overrides/`), których plik zmienił się w Chromium](#4-nadpisania-overrides-których-plik-zmienił-się-w-chromium)
5. [Android: AccountManagerDelegate](#5-android-accountmanagerdelegate)
6. [Wynik przeniesienia (2026-11-15)](#6-wynik-przeniesienia-2026-11-15)
7. [Przygotowanie drzewa](#7-przygotowanie-drzewa)
8. [Kryteria odbioru](#8-kryteria-odbioru)

---

## 1. Wybór wersji

`scripts/update-chromium.py check --json` (2026-11-15) zakończył się kodem 11: pin 156.0.8078.25 był po terminie
(łatka bezpieczeństwa 156.0.8078.47 stabilna na wszystkich platformach od 2026-10-20, termin 48 h; wersja 157.0.8103.38
od 2026-11-03, termin 7 dni). Najnowsze wydania kanału Stable: Linux 157.0.8103.78, Windows i Mac 158.0.8127.37,
Android 158.0.8127.36. Jedno drzewo źródeł obsługuje wszystkie platformy, więc pin to najnowsze wydanie stabilne na
każdej z nich: **157.0.8103.78** (commit `4b3d0dabb8250b6f152d2d85d79e7706e309d087`, pozycja gałęzi 1717349). Wersja 158
wejdzie do porównania po wydaniu stabilnym na Linuksa.

---

## 2. Przejście z Chromium 156.0.8078.25 na 157.0.8103.78

Raport polecenia `scripts/update-chromium.py conflicts 157.0.8103.78` z 2026-11-15 (pliki pobrane z tagu, bez drzewa
źródeł). `scripts/update-chromium.py bump 157.0.8103.78` zapisał `CHROMIUM_VERSION`, `CHROMIUM_REVISION` i
`overrides/chrome/VERSION` (PATCH wydania Nexus One bez zmian).

---

## 3. Łatki

| Łatka | Wynik | Uwagi |
|---|---|---|
| `010-build-hooks.patch` | CONFLICT | error: patch failed: chrome/browser/ui/BUILD.gn:2641 |
| `020-url-scheme.patch` | ok | 4 pliki |
| `030-services.patch` | ok | 3 pliki |
| `040-side-panel.patch` | CONFLICT | error: patch failed: chrome/app/chrome_command_ids.h:293 |
| `045-pages.patch` | ok | 4 pliki |
| `050-color-mixers.patch` | ok | 3 pliki |
| `060-privacy-defaults.patch` | ok | 5 plików |
| `070-sync-prefs.patch` | ok | 1 plik |
| `080-updater.patch` | ok | 5 plików |
| `090-profiles.patch` | CONFLICT | warning: components/policy/tools/generate_policy_source.py has type 100644, expected 100755 |
| `100-pinned-nexus-actions.patch` | ok | 1 plik |
| `110-no-api-keys-infobar.patch` | ok | 1 plik |
| `120-windows-install-identity.patch` | ok | 1 plik |
| `130-first-run.patch` | ok | 1 plik |
| `140-module-rail.patch` | ok | 4 pliki |
| `150-protection-page-action.patch` | ok | 4 pliki |
| `160-profile-policy.patch` | ok | 2 pliki |
| `170-nexus-keyword.patch` | ok | 3 pliki |
| `180-updater-registration.patch` | ok | 3 pliki |
| `190-omnibox-ask.patch` | CONFLICT | error: patch failed: components/omnibox/browser/featured_search_provider.cc:71 |
| `200-android-account.patch` | CONFLICT | error: patch failed: chrome/android/BUILD.gn:1033 |
| `210-mac-bundle.patch` | ok | 3 pliki |

---

## 4. Nadpisania (`overrides/`), których plik zmienił się w Chromium

Brak zmian.

---

## 5. Android: AccountManagerDelegate

| Element | Stan |
|---|---|
| `kMigrateAccountManagerDelegate` (przypięta 156.0.8078.25) | `base::FEATURE_DISABLED_BY_DEFAULT` |
| `kMigrateAccountManagerDelegate` (nowa 157.0.8103.78) | `base::FEATURE_DISABLED_BY_DEFAULT` |
| `AccountManagerDelegate.java` | bez zmian |

`NexusAccountManagerDelegate` nie wymaga poprawki (sekcja „Ryzyka” w Android — plan).

---

## 6. Wynik przeniesienia (2026-11-15)

| Łatka | Zmiana w Chromium 157 | Przeniesienie |
|---|---|---|
| `010` | `//chrome/browser/ui:ui` (biblioteka z cyklicznymi dołączeniami) nie istnieje; `//chrome/browser:browser` tylko agreguje zależności; w `chrome/test/BUILD.gn` zmieniły się listy `sources` celów `browser_tests` i `interactive_ui_tests` | źródła `nexus_chrome_browser_ui_sources` kompiluje nowy cel `//nexus:chrome_browser_ui` (`apps/nexus-one-browser/BUILD.gn`, tylko poza Androidem) z jawnymi zależnościami nagłówków Chromium; `//chrome/browser:browser` zależy od niego (`chrome/browser/BUILD.gn`); import `sources.gni` w `chrome/browser/ui/BUILD.gn` usunięty; listy testów przeniesione na nowy układ |
| `040` | `IDC_SHOW_TABS_FROM_OTHER_DEVICES_SIDE_PANEL` i akcja `kActionSidePanelShowTabsFromOtherDevices` usunięte; nowy skrót w `accelerator_table.cc` | identyfikatory 49902–49907 po `IDC_SHOW_TTC_MENU`, akcje Nexus po `kActionSidePanelShowMerchantTrust`, skróty po `IDC_FOCUS_LOCATION`, moduły panelu po bloku listy czytelniczej |
| `090` | wcięcie słownika `PLATFORM_STRINGS` w `generate_policy_source.py` | ten sam wiersz `CHROMIUM_POLICY_KEY` (klucz `SOFTWARE\Policies\Danaco\NexusOne`) |
| `190` | usunięte sugestie IPH (`kIphRelevance`) | `kNexusAskRelevance = 450` po `kFeaturedEnterpriseSearchRelevance`; `GetFeaturedKeywordMode()`, `FindStarterPackTemplateURL`, `kSearchOtherEngine` istnieją w 157 |
| `200` | nowy blok `enable_extensions_core` po liście zależności Java | `//nexus/browser/android:screens_java` na końcu tej samej listy; źródła Androida nadal w `source_set("android")` |

Po przeniesieniu `scripts/apply-patches.sh` nałożył 22 z 22 łatek, a `scripts/export-patches.sh` zapisał wszystkie
łatki na nowo z drzewa 157 (kontekst i numery wierszy). Kodu nie skompilowano: zgodność wywołań interfejsów Chromium
157 w kodzie `apps/nexus-one-browser/browser` potwierdzi dopiero budowa (etap następny planu).

---

## 7. Przygotowanie drzewa

| Krok | Wynik |
|---|---|
| pobranie | `git fetch --depth=1 origin 4b3d0dab…` w `src` (96 s), potem `DANACO_NEXUS_1_TARGET_OS=linux,win,android scripts/sync.sh` — gclient bierze commit już obecny i nie pobiera wszystkich gałęzi i tagów |
| CIPD | klient w `depot_tools` serwera jest tylko do wykonania (`root`, `0711`): `scripts/env.sh` ustawia `CUSTOM_CIPD_CLIENT`, gdy `depot_tools` nie jest zapisywalny |
| pliki `root` | część plików drzewa to twarde dowiązania konta `root` do źródeł serwera; haki gclient zapisują w miejscu pliki generowane (`.landmines`, `build/win_toolchain.json`, `chromeos/tast_control.gni`, `win_toolchain/data.json` i inne nieśledzone, ignorowane przez git) — zastąpione kopiami konta `danaco-official` (kopia i `mv`) |
| narzędzia Windows | `win_toolchain/vs_files.ciopfs` wskazuje `$DANACO_NEXUS_1_HOST_CACHE_DIR/msvc-chromium/vs_files.ciopfs` (katalog odtworzony, 4,5 GB po rozpakowaniu pakietu `8c7fa958ee`) |
| wynik | `sync.sh` kod 0; `git -C src rev-parse HEAD` = `4b3d0dabb8250b6f152d2d85d79e7706e309d087`; drzewo 68 GB |

---

## 8. Kryteria odbioru

| Kryterium | Polecenie | Wynik |
|---|---|---|
| łatki nakładają się na 157 | `scripts/apply-patches.sh` | kod 0, „patches: 22 applied” |
| każdy zmieniony plik ma obszar | `scripts/export-patches.sh --check` | kod 0 |
| konfiguracja budowy | `gn gen out/<wariant>` dla `linux-x64`, `win-x64`, `android-arm64` | kod 0 (36625, 37745 i 102298 celów) |
| zależności nagłówków kodu Nexus One | `gn check out/<wariant> '//nexus/*'` | kod 0, „Header dependency check OK” dla trzech wariantów |
| pin drzewa | `git -C src rev-parse HEAD` | równy `commit=` z `CHROMIUM_REVISION` |

---

*Koniec dokumentu. Raport konfliktów łatek: Chromium 157.0.8103.78 — Stan wdrożenia, wersja 1.0, 2026-11-15.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
