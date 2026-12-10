<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/runbooks/nexus-one/chromium-releases/chromium-156.0.8078.25-conflicts.md -->
<!-- Responsibility:   Documents chromium-156.0.8078.25-conflicts.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus One — Raport konfliktów łatek: Chromium 156.0.8078.25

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
| **Tytuł** | Raport konfliktów łatek: Chromium 156.0.8078.25 |
| **Klasa dokumentu** | Stan wdrożenia |
| **Odbiorcy** | wydawca przeglądarki · deweloper |
| **Przeznaczenie** | Zapisuje wynik polecenia `update-chromium.py conflicts 156.0.8078.25` z 2026-10-12 oraz wynik przeniesienia sześciu łatek na kontekst Chromium 156. |
| **Zakres** | wynik nakładania 22 łatek przed przeniesieniem, nadpisania z `overrides/`, stan AccountManagerDelegate na Androidzie, wynik przeniesienia |
| **Poza zakresem** | opis przeniesienia i wykaz poprawek interfejsu — [Przejście na Chromium 156](../../../adr/nexus-one/0073-chromium-156.md) |
| **Dokument nadrzędny** | [Wydania Nexus One](README.md) |
| **Dokumenty powiązane** | [Przejście na Chromium 156](../../../adr/nexus-one/0073-chromium-156.md) · [Raport konfliktów łatek: Chromium 155.0.8059.39](chromium-155.0.8059.39-conflicts.md) · [Procedura przejścia na nową wersję Chromium](../../../adr/nexus-one/0058-chromium-update-procedure.md) · Android — plan |
| **Źródła normatywne** | `apps/nexus-one-browser/scripts/update-chromium.py` · `apps/nexus-one-browser/patches/series` |
| **Zasada nadrzędna** | Tabela łatek opisuje stan sprzed przeniesienia; po przeniesieniu każdy hunk wszystkich łatek jest dopasowany do plików 156, niepotwierdzone budową. |

---

## Spis treści

1. [Przejście z Chromium 154.0.8037.57 na 156.0.8078.25](#1-przejście-z-chromium-1540803757-na-1560807825)
2. [Łatki](#2-łatki)
3. [Nadpisania (`overrides/`), których plik zmienił się w Chromium](#3-nadpisania-overrides-których-plik-zmienił-się-w-chromium)
4. [Android: AccountManagerDelegate](#4-android-accountmanagerdelegate)
5. [Wynik przeniesienia (2026-10-12)](#5-wynik-przeniesienia-2026-10-12)

---

## 1. Przejście z Chromium 154.0.8037.57 na 156.0.8078.25

Raport polecenia `scripts/update-chromium.py conflicts 156.0.8078.25` z 2026-10-12.

---

## 2. Łatki

| Łatka | Wynik | Uwagi |
|---|---|---|
| `010-build-hooks.patch` | CONFLICT | error: patch failed: chrome/browser/ui/BUILD.gn:179 |
| `020-url-scheme.patch` | ok | 4 pliki |
| `030-services.patch` | ok | 3 pliki |
| `040-side-panel.patch` | CONFLICT | error: patch failed: chrome/app/chrome_command_ids.h:293 |
| `045-pages.patch` | CONFLICT | error: patch failed: chrome/browser/search/search.cc:175 |
| `050-color-mixers.patch` | CONFLICT | error: patch failed: chrome/browser/ui/color/BUILD.gn:52 |
| `060-privacy-defaults.patch` | ok | 5 plików |
| `070-sync-prefs.patch` | CONFLICT | error: patch failed: chrome/browser/sync/prefs/chrome_syncable_prefs_database.cc:449 |
| `080-updater.patch` | ok | 5 plików |
| `090-profiles.patch` | ok | 3 pliki |
| `100-pinned-nexus-actions.patch` | ok | 1 plik |
| `110-no-api-keys-infobar.patch` | ok | 1 plik |
| `120-windows-install-identity.patch` | ok | 1 plik |
| `130-first-run.patch` | ok | 1 plik |
| `140-module-rail.patch` | CONFLICT | error: patch failed: chrome/browser/ui/views/frame/browser_view.cc:1139 |
| `150-protection-page-action.patch` | ok | 4 pliki |
| `160-profile-policy.patch` | ok | 2 pliki |
| `170-nexus-keyword.patch` | ok | 3 pliki |
| `180-updater-registration.patch` | ok | 3 pliki |
| `190-omnibox-ask.patch` | ok | 4 pliki |
| `200-android-account.patch` | ok | 3 pliki |
| `210-mac-bundle.patch` | ok | 3 pliki |

---

## 3. Nadpisania (`overrides/`), których plik zmienił się w Chromium

Brak zmian.

---

## 4. Android: AccountManagerDelegate

| Element | Stan |
|---|---|
| `kMigrateAccountManagerDelegate` (przypięta 154.0.8037.57) | `base::FEATURE_DISABLED_BY_DEFAULT` |
| `kMigrateAccountManagerDelegate` (nowa 156.0.8078.25) | `base::FEATURE_DISABLED_BY_DEFAULT` |
| `AccountManagerDelegate.java` | bez zmian |

Zmiana domyślnej wartości funkcji albo kształtu interfejsu wymaga poprawki `NexusAccountManagerDelegate` (sekcja „Ryzyka” w Android — plan).
Obrazy (ikony, grafiki) nie są porównywane. Łatka z wynikiem CONFLICT albo MISSING wymaga ręcznego przeniesienia; po jej poprawie `scripts/export-patches.sh --check` w drzewie
z nową wersją sprawdza, że każdy zmieniony plik należy do obszaru z `patches/areas.txt`.

---

## 5. Wynik przeniesienia (2026-10-12)

Sześć łatek z wynikiem CONFLICT (`010`, `040`, `045`, `050`, `070`, `140`) przeniesiono na kontekst 156.0.8078.25 czytaniem plików z `chromium.googlesource.com` (tylko odczyt).
Wszystkie hunki wszystkich łatek z `series` dopasowano tekstowo do plików 156 (zero niedopasowań, liczniki hunków i adresy `@@` zgodne). Szczegóły, lista łatek sprawdzonych
czytaniem kontekstu i poprawki interfejsów: [Przejście na Chromium 156](../../../adr/nexus-one/0073-chromium-156.md). Budowy Chromium nie wykonano.

---

*Koniec dokumentu. Raport konfliktów łatek: Chromium 156.0.8078.25 — Stan wdrożenia, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
