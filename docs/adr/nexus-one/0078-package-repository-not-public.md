<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-one/0078-package-repository-not-public.md -->
<!-- Responsibility:   Documents 0078-package-repository-not-public.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus One — Repozytorium apt i dnf niedostępne publicznie do wydania Linuksa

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
| **Tytuł** | Repozytorium apt i dnf niedostępne publicznie do wydania Linuksa |
| **Klasa dokumentu** | Specyfikacja docelowa |
| **Status decyzji** | Przyjęta (rozdz. 3.2a rejestru decyzji właściciela, pozycja 71: rozstrzygnięcie według rekomendacji, właściciel odpowiedział „bez preferencji” 2026-10-12) |
| **Odbiorcy** | wydawca przeglądarki · administrator serwera · zespół platformy (serwer Caddy) |
| **Przeznaczenie** | Ustala, że repozytoria apt i dnf Nexus One (`api.danaco-nexus.pl/nexus-one2/update/repo/`) nie są publiczne do wydania Linuksa, a pakiety zostają na serwerze, oraz wskazuje, kto to egzekwuje i co zostaje po stronie Nexus One. |
| **Zakres** | miejsce egzekwowania (serwer Caddy), niezmieniony serwer aktualizacji, skutek dla istniejących instalacji Linuksa, instrukcje użytkownika, zdjęcie blokady przy wydaniu Linuksa |
| **Poza zakresem** | budowa i publikacja pakietów Linuksa — `infrastruktura/deploy/publish-packages.sh`; konfiguracja serwera Caddy — repozytorium główne (`platforma/caddy`) |
| **Dokument nadrzędny** | [Rejestr decyzji](decisions.md) |
| **Dokumenty powiązane** | [Platformy i formaty pierwszego wydania](0057-first-release-platforms.md) · [Brak formatu AppImage](0052-no-appimage.md) · [Publikacja pliku APK Androida na serwer i wpis w wykazie pobrań](0077-android-apk-publication.md) · [Usługi na przedsionku i produkcji Danaco Nexus oraz jedno logowanie](0046-nexus-one2-staging-services.md) · [Stos etapu i wydania](../../../tools/nexus-one-stack/README.md) |
| **Źródła normatywne** | `platforma/caddy/00-nexus-wspolne.caddy` (repozytorium główne, gałąź `realizacja-caddy`) · `infrastruktura/update-server/src/server.ts` · `infrastruktura/deploy/stos/compose.yaml` |
| **Zasada nadrzędna** | Do wydania Linuksa serwer Caddy odpowiada 404 na ścieżki repozytorium apt i dnf oraz archiwum Linuksa; pliki leżą dalej na dysku, a Nexus One nie zmienia swojej konfiguracji. |

---

## Spis treści

1. [Kontekst](#1-kontekst)
2. [Decyzja](#2-decyzja)
3. [Skutki](#3-skutki)
4. [Czego nie sprawdzono](#4-czego-nie-sprawdzono)

---

## 1. Kontekst

Repozytorium apt i dnf z pakietami 154.0.8037.57, 1002 i 1003 (`.deb`, `.rpm`) było opublikowane 2026-10-12 i odpowiadało kodem 200 na `nexus-one.repo`, `dists/stable/InRelease` i `nexus-one.asc`, na produkcji
(`api.danaco-nexus.pl`) i na przedsionku (`test.danaco-nexus.pl`). Pierwsze wydanie obejmuje Windows x64 i Android; Linux wchodzi później
([Platformy i formaty pierwszego wydania](0057-first-release-platforms.md)). Właściciel zdecydował, że repozytorium nie jest dostępne publicznie do wydania Linuksa, a pakiety zostają na serwerze.
Serwer aktualizacji podaje cały katalog wydań `releases/nexus-one/repo` jako `/repo/`; pod tym samym przedrostkiem leżą też pakiety CRX3 aktualizatora Windows (`windows/<etap>/`),
plik APK (`android/<etap>/`) i `wydania.json`, które muszą zostać dostępne.

---

## 2. Decyzja

| Obszar | Rozstrzygnięcie |
|---|---|
| Miejsce egzekwowania | serwer Caddy platformy: blok `handle /nexus-one2/update/*` we fragmencie `(danaco-nexus-one2)` pliku `platforma/caddy/00-nexus-wspolne.caddy` repozytorium głównego (gałąź `realizacja-caddy`, zainstalowana kopia `/etc/caddy/witryny/00-nexus-wspolne.caddy`) odpowiada 404 na `/nexus-one2/update/repo` oraz na ścieżki `dists`, `pool`, `rpm`, `linux`, `nexus-one.asc` i `nexus-one.repo` pod nim, dla hostów `api.danaco-nexus.pl` i `test.danaco-nexus.pl`; odmowa zapada przed zdjęciem przedrostka i przed serwerem aktualizacji |
| Co zostaje dostępne | `repo/windows/` (instalatory i pakiety CRX3 aktualizatora), `repo/android/` (plik APK) i `repo/wydania.json` |
| Nexus One | konfiguracja serwera aktualizacji i stosu bez zmian: jedna reguła w jednym miejscu, żeby wydanie Linuksa nie wymagało zmian w dwóch warstwach; pakiety zostają na dysku (`releases/nexus-one/repo`), żaden plik nie został usunięty |
| Pakiety i skrypty | `publish-packages.sh` działa jak dotąd i nie jest uruchamiany przy pierwszym wydaniu |
| Wydanie Linuksa | zdjęcie reguły `@repo_linux` w konfiguracji serwera Caddy i wdrożenie pliku konfiguracji Caddy; instrukcje Linuksa w [Instalacja i pierwsze uruchomienie](../../architecture/nexus-one/installation-user.md) dostają polecenia dodania repozytorium |

---

## 3. Skutki

Istniejące instalacje Linuksa z wydaniami 1002 i 1003 przestają widzieć repozytorium (`apt update` kończy się błędem 404 dla tego źródła); nowszych wydań Linuksa i tak nie ma,
a nowa instalacja Linuksa do czasu jego wydania nie jest możliwa. Instrukcje użytkownika i właściciela nie podają poleceń apt i dnf jako działających
([Instalacja i pierwsze uruchomienie](../../architecture/nexus-one/installation-user.md), [Instalacja i sprawdzenie](../../architecture/nexus-one/installation-owner.md)).
Dokumenty architektury opisujące `GET /repo/*` mówią o całym katalogu wydań i wskazują tę decyzję.

---

## 4. Czego nie sprawdzono

| Element | Stan |
|---|---|
| Działanie reguły | reguła jest w gałęzi platformy i nie jest zainstalowana: odczyt 2026-10-12 pokazał kod 200 na `nexus-one.repo`, `dists/stable/InRelease` i `nexus-one.asc` na obu hostach; zadanie wdrożenia należy do sesji z prawami roota (lista kroków platformy) |

---

*Koniec dokumentu. Repozytorium apt i dnf niedostępne publicznie do wydania Linuksa — Specyfikacja docelowa, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
