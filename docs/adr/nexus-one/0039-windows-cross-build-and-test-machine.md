<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-one/0039-windows-cross-build-and-test-machine.md -->
<!-- Responsibility:   Documents 0039-windows-cross-build-and-test-machine.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus One — Budowa Windows na serwerze Linux i maszyna testowa Windows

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
| **Tytuł** | Budowa Windows na serwerze Linux i maszyna testowa Windows |
| **Klasa dokumentu** | Specyfikacja docelowa |
| **Status decyzji** | Przyjęta (2026-09-30) |
| **Odbiorcy** | wydawca przeglądarki · administrator serwera budującego |
| **Przeznaczenie** | Ustala sposób budowy przeglądarki dla Windows na serwerze Linux i maszynę testową do sprawdzania instalacji i uruchomienia. |
| **Zakres** | pakiet narzędzi Microsoftu na serwerze, konfiguracja `.gclient`, maszyna testowa Windows 11, ograniczenia budowy krzyżowej |
| **Poza zakresem** | aktualizacje na Windows — [Automatyczne aktualizacje Nexus One na Windows](0050-windows-auto-update.md); instalator MSI — [Szablony zasad i instalator MSI dla administratorów IT](0061-enterprise-deployment-templates.md) |
| **Dokument nadrzędny** | [Rejestr decyzji](decisions.md) |
| **Dokumenty powiązane** | [Automatyczne aktualizacje Nexus One na Windows](0050-windows-auto-update.md) · [Szablony zasad i instalator MSI dla administratorów IT](0061-enterprise-deployment-templates.md) · Blokady |
| **Źródła normatywne** | `przegladarka/scripts/env.sh` · `przegladarka/scripts/sync.sh` · `przegladarka/scripts/package-windows.sh` · programy serwera `msvc` i `maszyna-windows` |
| **Zasada nadrzędna** | Narzędzia Microsoftu są zasobem serwera poza repozytorium; repozytorium zawiera tylko skrypty ich użycia. |

---

## Spis treści

1. [Kontekst](#1-kontekst)
2. [Decyzja](#2-decyzja)
3. [Konsekwencje](#3-konsekwencje)

---

## 1. Kontekst

Właściciel pracuje na Windows, więc wersja tylko dla Linuksa nie wystarcza. Chromium buduje Windows krzyżowo z Linuksa
(`docs/win_cross.md` w drzewie Chromium), ale wymaga pakietu narzędzi Microsoftu (MSVC i Windows SDK z narzędziami
debugowania) w układzie `package_from_installed.py`, który normalnie powstaje na maszynie z Windows. Sprawdzenie uruchomienia
i obsługi aplikacji wymaga ekranu Windows.

---

## 2. Decyzja

| Element | Rozwiązanie |
|---|---|
| Narzędzia | zasób serwera `$DANACO_NEXUS_1_PROGRAMS_DIR/code/msvc`: MSVC 14.51 z VS 2026 pobrany od Microsoftu przez `msvc-wine` (`vsdownload.py --only-unpack`) i Windows SDK 10.0.28000.2270 (ta sama wersja co pakiet Google) z oficjalnego obrazu ISO rozpakowanego `msiextract`; `zbuduj-pakiet-chromium.py` składa z nich pakiet `<skrót>.zip` według reguł depot_tools |
| Zmienne budowy | `pakiet-chromium/chromium.env` mapuje skrót Google (`GYP_MSVS_HASH_3bfcb536c8`) na pakiet serwera; `scripts/env.sh` go wczytuje |
| System plików | rozpakowany pakiet trzyma `ciopfs` (system plików bez rozróżniania wielkości liter) w `$DANACO_NEXUS_1_HOST_CACHE_DIR/msvc-chromium`; profil AppArmor `fusermount3` ma lokalny wyjątek tylko dla `<katalog hosta>/**/win_toolchain/vs_files/` |
| `.gclient` | `target_os = ["linux", "win"]`; `scripts/sync.sh` przyjmuje `DANACO_NEXUS_1_TARGET_OS=linux,win` |
| Maszyna testowa | Windows 11 Enterprise (wersja ewaluacyjna, 90 dni) w kontenerze `dockur/windows` na KVM, zasób `$DANACO_NEXUS_1_PROGRAMS_DIR/kod/maszyna-windows`, polecenie `maszyna-windows` (uruchomienie i zatrzymanie, zrzut ekranu, mysz i klawiatura przez VNC, PowerShell przez SSH, folder wymiany); porty tylko na `127.0.0.1` |

---

## 3. Konsekwencje

- Budowa `out/win-x64` (`chrome`, `mini_installer`) odbywa się na tym samym hoście co budowa Linuksa.
- Testy `browser_tests` dla Windows buduje się na serwerze, a uruchamia w maszynie testowej.
- W budowie krzyżowej Crashpad nie wysyła raportów (pliki `.asm` zastąpione); dla wydania dla klientów trzeba to rozwiązać osobno.
- Bez certyfikatu Authenticode SmartScreen ostrzega przy instalacji (Blokady).
- Wersja ewaluacyjna Windows wygasa po 90 dniach; odnowienie to ponowna instalacja maszyny (robi to skrypt) albo klucz licencyjny właściciela.

---

*Koniec dokumentu. Budowa Windows na serwerze Linux i maszyna testowa Windows — Specyfikacja docelowa, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
