<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-one/0056-macos-build-and-signing.md -->
<!-- Responsibility:   Documents 0056-macos-build-and-signing.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus One — Budowa, podpis i notaryzacja na macOS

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
| **Tytuł** | Budowa, podpis i notaryzacja na macOS |
| **Klasa dokumentu** | Specyfikacja docelowa |
| **Status decyzji** | Proponowana; wybór sposobu budowy należy do właściciela; kod i skrypty są gotowe, nic nie zbudowano ani nie sprawdzono na Macu |
| **Odbiorcy** | właściciel produktu · wydawca przeglądarki |
| **Przeznaczenie** | Opisuje stan przygotowania wydania macOS, warianty budowy z rekomendacją i listę tego, czego nie sprawdzono. |
| **Zakres** | stan repozytorium, warianty budowy, aktualizacje na macOS, lista niesprawdzonych elementów |
| **Poza zakresem** | platformy pierwszego wydania — [Decyzje właściciela z 30.09.2026](0040-owner-decisions.md); formaty — [Platformy i formaty pierwszego wydania](0057-first-release-platforms.md) |
| **Dokument nadrzędny** | [Rejestr decyzji](decisions.md) |
| **Dokumenty powiązane** | [Decyzje właściciela z 30.09.2026](0040-owner-decisions.md) · [Nexus Updater](0007-updater.md) · [Dostęp do modułów panelu bocznego z menu i klawiatury](0038-sidebar-module-access.md) · Blokady |
| **Źródła normatywne** | `przegladarka/build/args/mac-arm64.gn` · `przegladarka/build/args/mac-x64.gn` · `przegladarka/build/args/mac.gni` · `przegladarka/patches/210-mac-bundle.patch` · `przegladarka/scripts/package-macos.sh` |
| **Zasada nadrzędna** | Sposób budowy macOS wymaga decyzji właściciela i zasobów zewnętrznych: sprzętu albo runnera macOS i konta Apple Developer. |

---

## Spis treści

1. [Kontekst](#1-kontekst)
2. [Stan repozytorium](#2-stan-repozytorium)
3. [Warianty](#3-warianty)
4. [Rekomendacja](#4-rekomendacja)
5. [Aktualizacje](#5-aktualizacje)
6. [Czego nie sprawdzono](#6-czego-nie-sprawdzono)
7. [Do właściciela](#7-do-właściciela)

---

## 1. Kontekst

[Decyzje właściciela z 30.09.2026](0040-owner-decisions.md) wymieniają macOS wśród platform pierwszego wydania i zostawiają
sposób budowy do ustalenia. Chromium nie ma oficjalnej budowy macOS z Linuksa: potrzebuje Xcode z SDK macOS (wersja z
`build/mac_toolchain.py`, obecnie SDK 26.5 z Xcode 26.6), a pliki wynikowe i podpis Apple wymagają narzędzi tego systemu. Serwer
serwer produkcyjny nie ma strefy macOS, a `rcodesign` podpisuje i notaryzuje z Linuksa, ale nie zbuduje przeglądarki.

---

## 2. Stan repozytorium

| Element | Stan |
|---|---|
| Argumenty budowy | `mac-arm64.gn` i `mac-x64.gn` (wspólne `mac.gni`): wersja docelowa systemu zostaje domyślna dla przypiętego Chromium (13.0; wcześniejsze 12.0 było poniżej wymagań kodu), `enable_updater = true` |
| Zasoby | ikony `.icns`, katalog zasobów `AppIcon` i `BRANDING` (`app.nexus-one.NexusOne`, produkt „Nexus One”) są w `overrides/` |
| Łatka `210-mac-bundle.patch` | klucze Keystone w `Info.plist` (`KSProductID` równy identyfikatorowi pakietu) dla każdej budowy z `enable_updater`, bez dawnego adresu Google (`KSUpdateURL`), oraz schemat `nexus://` w `CFBundleURLTypes`; obszar `chrome/BUILD.gn` przeszedł z łatki 010 do 210 |
| Pakowanie | `scripts/package-macos.sh <wariant>` na Macu: podpis Developer ID, notaryzacja i `.dmg` potokiem Chromium (`chrome/installer/mac/sign_chrome.py`, który z `BRANDING` i `VERSION` bierze produkt, identyfikator pakietu i wersję oraz podpisuje pomocnicze aplikacje z ich uprawnieniami); sekrety to pliki `apple-developer-id.p12`, `apple-developer-id-haslo`, `apple-notary.p8` i `apple-notary.env` w katalogu sekretów serwera albo ścieżki ze zmiennych `DANACO_NEXUS_1_ONE_APPLE_*`; bez certyfikatu podpis jest ad hoc (tylko ten Mac), a `--require-signature` kończy się kodem 3 |
| Skrypty budowy | `sync.sh`, `build.sh` i `apply-patches.sh` działają też na macOS (`getconf`, bez `ionice` i `install -D`); zmienne `DANACO_NEXUS_1_CACHE_ROOT`, `DEPOT_TOOLS_DIR` i `CHROMIUM_SRC_PARENT` wskazują katalogi Maca; `export-patches.sh` wymaga bash 4 (Homebrew), bo systemowy bash 3.2 nie ma `mapfile` |
| Łatki na Chromium 157 | łatka `090` przeniesiona na 157.0.8103.78, `210` nakłada się bez zmian; `apply-patches.sh` na drzewie 157 kod 0 (22 z 22), niepotwierdzone budową ([Raport konfliktów Chromium 157.0.8103.78](../../runbooks/nexus-one/chromium-releases/chromium-157.0.8103.78-conflicts.md)) |

---

## 3. Warianty

| Wariant | Zalety | Wady |
|---|---|---|
| A. Własny Mac z Apple silicon (Mac mini albo Studio) jako stały runner dostępny z serwera przez SSH | pełna kontrola, jednorazowy koszt, ciepłe pamięci podręczne skracają kolejne budowy | zakup i utrzymanie sprzętu; wolumin APFS na kilkaset GB i dużo pamięci (pierwsza budowa trwa godziny) |
| B. Dedykowany Mac u dostawcy (runner samohostowany w chmurze) | bez zakupu, wynajem na czas wydań | koszt ciągły; hostowane runnery z limitem czasu zadania i małym dyskiem nie wystarczą na pełną budowę |
| C. Komputer Mac właściciela, ręcznie | brak kosztów | każde wydanie wymaga właściciela, brak powtarzalności |
| D. macOS po pierwszym wydaniu | brak kosztów teraz | zmiana decyzji o platformach pierwszego wydania |

---

## 4. Rekomendacja

Wariant „Własny Mac z Apple silicon”, a do czasu zakupu wariant „Komputer Mac właściciela, ręcznie”. Od decyzji z 12.10.2026 macOS nie należy do pierwszego wydania (Windows x64 i Android,
[Platformy i formaty pierwszego wydania](0057-first-release-platforms.md)), więc wariant „Komputer Mac właściciela, ręcznie” dotyczy wydania macOS, nie pierwszego. Podział pracy: budowa, podpis i notaryzacja na Macu
(`build.sh mac-arm64 chrome chrome/installer/mac`, potem `package-macos.sh mac-arm64`); pliki `.dmg` i sumy trafiają na serwer,
gdzie powstaje wpis w katalogu wydań. Dwie architektury (`mac-arm64`, `mac-x64`) budowane są osobno, obraz uniwersalny nie jest
potrzebny, bo serwer aktualizacji rozróżnia `arm64` i `x64`.

---

## 5. Aktualizacje

Przeglądarka rejestruje się w Nexus One Updater przez `KSProductID` (adres serwera wkompilowuje w aktualizator łatka
`080-updater.patch`, a nie pakiet). Identyfikator aplikacji macOS to identyfikator pakietu, a nie GUID Windows. Serwer aktualizacji
zna platformę `mac` oraz architektury `arm64` i `x64` (`infrastruktura/update-server/src/omaha.ts`). Skrypt publikacji macOS
nie istnieje: wymaga wzorca ładunku (format pliku i operacja instalacji, którą wykona aktualizator macOS) z działającego
aktualizatora, którego bez Maca nie ma. Do tego czasu aktualizacja macOS to ręczne pobranie nowego `.dmg`.

---

## 6. Czego nie sprawdzono

Budowy, łatek `210` i `090` na drzewie Chromium, uruchomienia `sign_chrome.py` z markami Nexus, notaryzacji, działania aktualizatora
na macOS i otwarcia `nexus://` z systemu.

---

## 7. Do właściciela

Wybór wariantu, konto Apple Developer (certyfikat Developer ID Application i klucz App Store Connect do `notarytool`) oraz, dla
wariantu „Własny Mac z Apple silicon”, zakup Maca (Blokady).

---

*Koniec dokumentu. Budowa, podpis i notaryzacja na macOS — Specyfikacja docelowa, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
