<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-one/0007-updater.md -->
<!-- Responsibility:   Documents 0007-updater.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus One — Nexus Updater: Omaha 4 i repozytoria pakietów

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
| **Tytuł** | Nexus Updater: Omaha 4 i repozytoria pakietów |
| **Klasa dokumentu** | Specyfikacja docelowa |
| **Status decyzji** | Przyjęta (2026-09-29) |
| **Odbiorcy** | deweloper · wydawca przeglądarki · administrator usług |
| **Przeznaczenie** | Ustala mechanizm aktualizacji przeglądarki na każdej platformie: aktualizator Chromium z serwerem Omaha 4 na Windows i macOS, repozytoria pakietów na Linuksie. |
| **Zakres** | mechanizm aktualizacji według platform, aktualizacje różnicowe, kanały, wycofanie wersji, podpis odpowiedzi serwera |
| **Poza zakresem** | serwer aktualizacji — [Serwer aktualizacji](0029-update-server.md); aktualizacje na Windows — [Automatyczne aktualizacje Nexus One na Windows](0050-windows-auto-update.md); budowa macOS — [Budowa, podpis i notaryzacja na macOS](0056-macos-build-and-signing.md) |
| **Dokument nadrzędny** | [Rejestr decyzji](decisions.md) |
| **Dokumenty powiązane** | [Serwer aktualizacji](0029-update-server.md) · [Automatyczne aktualizacje Nexus One na Windows](0050-windows-auto-update.md) · [Budowa, podpis i notaryzacja na macOS](0056-macos-build-and-signing.md) · [Serwer aktualizacji Nexus One](../../../services/nexus-one-update-server/README.md) |
| **Źródła normatywne** | `przegladarka/patches/080-updater.patch` · `przegladarka/patches/180-updater-registration.patch` · `infrastruktura/update-server/` · `infrastruktura/deploy/publish-packages.sh` |
| **Zasada nadrzędna** | Odpowiedzi serwera aktualizacji są podpisane protokołem CUP, a klucz publiczny jest wkompilowany w przeglądarkę. |

---

## Spis treści

1. [Kontekst i problem](#1-kontekst-i-problem)
2. [Decyzja](#2-decyzja)
3. [Porównanie (macOS)](#3-porównanie-macos)
4. [Konsekwencje](#4-konsekwencje)

---

## 1. Kontekst i problem

Aktualizacje muszą być automatyczne, różnicowe, podpisane, z kanałami stabilnym, beta i dev oraz z możliwością
wycofania wersji. Na macOS do wyboru jest `//chrome/updater` albo Sparkle.

---

## 2. Decyzja

| Platforma | Mechanizm |
|---|---|
| Windows | `//chrome/updater` (protokół Omaha 4, JSON) i serwer aktualizacji Nexus (`infrastruktura/update-server`) |
| macOS | `//chrome/updater`: ten sam protokół i serwer co Windows |
| Linux | repozytoria apt i dnf podpisane OpenPGP; pakiet dodaje plik źródła repozytorium i klucz |

Aktualizacje różnicowe: Omaha 4 obsługuje `packages` z łatkami binarnymi `puff` i `zucchini` (`components/zucchini`);
serwer publikuje pełny instalator i łatki różnicowe z trzech poprzednich wersji. Kanał wybiera atrybut `ap`
(`stable`, `beta`, `dev`). Wycofanie wersji: serwer wskazuje wersję niższą, gdy klient zgłosił `rollback_allowed`
po włączeniu zasady `RollbackToTargetVersion`. Odpowiedzi serwera podpisuje CUP (Client Update Protocol,
ECDSA P-256), a klucz publiczny wkompilowuje łatka w konfigurację `components/update_client`.

---

## 3. Porównanie (macOS)

| Kryterium | `//chrome/updater` | Sparkle 2 |
|---|---|---|
| Wspólny serwer z Windows | tak | nie (kanał appcast w XML) |
| Aktualizacje różnicowe | tak (zucchini) | tak (BinaryDelta) |
| Aktualizacje systemowe bez uprawnień administratora | tak | ograniczone |
| Integracja z zasadami przedsiębiorstwa | tak | nie |
| Utrzymanie | upstream Chromium | projekt zewnętrzny w Objective-C i Swift |

---

## 4. Konsekwencje

- Jeden serwer i jeden protokół obsługują Windows i macOS; kod klienta utrzymuje upstream.
- CUP chroni przed podstawieniem odpowiedzi nawet przy przejęciu połączenia TLS.
- `//chrome/updater` wymaga własnych identyfikatorów aplikacji i marki aktualizatora, co zapewnia łatka `080-updater.patch`.
- Rejestrację przeglądarki w aktualizatorze na Windows opisuje [Automatyczne aktualizacje Nexus One na Windows](0050-windows-auto-update.md).

---

*Koniec dokumentu. Nexus Updater: Omaha 4 i repozytoria pakietów — Specyfikacja docelowa, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
