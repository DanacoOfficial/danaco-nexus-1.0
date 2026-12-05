<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-one/0052-no-appimage.md -->
<!-- Responsibility:   Documents 0052-no-appimage.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus One — Brak formatu AppImage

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
| **Tytuł** | Brak formatu AppImage |
| **Klasa dokumentu** | Specyfikacja docelowa |
| **Status decyzji** | Przyjęta (decyzja właściciela z 2026-10-12): Linux dostaje `.deb` i `.rpm` z repozytoriów z aktualizacjami, bez AppImage |
| **Odbiorcy** | wydawca przeglądarki · osoba prowadząca stronę pobierania |
| **Przeznaczenie** | Rozstrzyga, że pierwsze wydanie nie zawiera formatu AppImage, i wskazuje formaty pakietów Linuksa. |
| **Zakres** | powody braku AppImage, formaty pakietów Linuksa, skutki dla dokumentów i strony pobierania |
| **Poza zakresem** | pakowanie dla innych platform — [Platformy i formaty pierwszego wydania](0057-first-release-platforms.md) |
| **Dokument nadrzędny** | [Rejestr decyzji](decisions.md) |
| **Dokumenty powiązane** | [Domknięcie luk z decyzji właściciela](0047-closing-owner-gaps.md) · [Platformy i formaty pierwszego wydania](0057-first-release-platforms.md) · [Wymagania produktu](../../architecture/nexus-one/architecture/prd.md) |
| **Źródła normatywne** | `przegladarka/scripts/package.sh` · `infrastruktura/deploy/publish-packages.sh` · `przegladarka/build/linux/` |
| **Zasada nadrzędna** | Format Linuksa to `.deb` i `.rpm` z podpisanych repozytoriów apt i dnf; archiwum `.tar.xz` służy innym dystrybucjom. |

---

## Spis treści

1. [Kontekst](#1-kontekst)
2. [Decyzja](#2-decyzja)
3. [Konsekwencje](#3-konsekwencje)

---

## 1. Kontekst

Pierwotna wersja wymagań wymieniała AppImage wśród formatów Linuksa. Decyzje właściciela z 2026-09-30
([Decyzje właściciela z 30.09.2026](0040-owner-decisions.md)) mówią tylko o platformach, bez formatów. Linux dostaje pakiety
`.deb` i `.rpm` w repozytoriach apt i dnf podpisanych kluczem OpenPGP ([Domknięcie luk z decyzji właściciela](0047-closing-owner-gaps.md))
oraz archiwum `.tar.xz`. Automatyczne aktualizacje realizują `apt upgrade` i `dnf upgrade`.

---

## 2. Decyzja

Nexus One nie wytwarza AppImage w pierwszym wydaniu. Powody:

- AppImage nie ma własnego mechanizmu aktualizacji w obecnym stosie; wymagałby osobnego kanału (AppImageUpdate) obok repozytoriów
  pakietów, bez korzyści dla użytkowników dystrybucji z apt i dnf;
- przeglądarka Chromium używa `chrome-sandbox` z bitem setuid albo przestrzeni nazw użytkownika, co w AppImage (system plików FUSE
  bez setuid) wymusza tryb bez piaskownicy albo zależność od przestrzeni nazw;
- utrzymanie trzeciego formatu dla `linux-x64` nie ma zgłoszonej potrzeby użytkowników.

Użytkownik dystrybucji innej niż Debian, Ubuntu, Fedora, RHEL i openSUSE korzysta z archiwum `.tar.xz` (rozpakowanie do `/opt`).

---

## 3. Konsekwencje

- Wymaganie AppImage z wymagań produktu jest wykreślone ([Wymagania produktu](../../architecture/nexus-one/architecture/prd.md)); `gates.md`
  ([Stan weryfikacji](../../architecture/nexus-one/validation/gates.md)) i rejestr decyzji nie wymieniają AppImage jako wymagania.
- Strona pobierania w Nexus Home (zakres prac Nexus Home) nie oferuje AppImage.
- Powrót do tematu wymaga nowej decyzji właściciela.

---

*Koniec dokumentu. Brak formatu AppImage — Specyfikacja docelowa, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
