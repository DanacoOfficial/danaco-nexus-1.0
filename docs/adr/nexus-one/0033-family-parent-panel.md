<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-one/0033-family-parent-panel.md -->
<!-- Responsibility:   Documents 0033-family-parent-panel.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus One — Panel rodzica i dostarczanie filtra rodzinnego (zastąpione)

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
| **Tytuł** | Panel rodzica i dostarczanie filtra rodzinnego (zastąpione) |
| **Klasa dokumentu** | Specyfikacja docelowa |
| **Status decyzji** | Zastąpiona przez [Konta wyłącznie w Nexus Home](0051-accounts-only-in-nexus-home.md) i [Rodziny i organizacje w Nexusie, zasady jako zasady Chromium](0059-families-and-organisations-in-nexus.md) |
| **Odbiorcy** | deweloper · architekt |
| **Przeznaczenie** | Zachowuje pierwotny projekt panelu rodzica i dostarczania filtra przez Sync oraz opisuje, co z niego zostało w kodzie. |
| **Zakres** | pierwotne powiązanie rodzica z dzieckiem, dostarczanie filtra przez Sync, odporność na zdjęcie filtra, stan obecny |
| **Poza zakresem** | obecne zarządzanie rodziną — [Rodziny i organizacje w Nexusie, zasady jako zasady Chromium](0059-families-and-organisations-in-nexus.md) |
| **Dokument nadrzędny** | [Rejestr decyzji](decisions.md) |
| **Dokumenty powiązane** | [Rodzaje profili](0028-profile-kinds-and-family-filter.md) · [Rodziny i organizacje w Nexusie, zasady jako zasady Chromium](0059-families-and-organisations-in-nexus.md) · [Konta wyłącznie w Nexus Home](0051-accounts-only-in-nexus-home.md) · [Kontrola czasu u dziecka](0060-child-screen-time-control.md) |
| **Źródła normatywne** | `sync/apps/api/src/family/family.controller.ts` · `sync/apps/api/src/database/schema.ts` (tabele rodzin) |
| **Zasada nadrzędna** | Rodziny i ich filtry prowadzi Nexus; Sync nie czyta danych dawnych rodzin, a dawne API odpowiada kodem 410 albo pustą listą. |

---

## Spis treści

1. [Kontekst](#1-kontekst)
2. [Pierwotna decyzja](#2-pierwotna-decyzja)
3. [Stan obecny](#3-stan-obecny)

---

## 1. Kontekst

Pierwotnie profil rodzinny filtrował nawigację według preferencji `nexus.family.*` synchronizowanych typem PREFERENCES.
Rodzic miał ustawiać filtr w portalu konta na kontach dzieci, a dziecko nie mogło go zdjąć ani w przeglądarce, ani
czyszcząc dane Sync.

---

## 2. Pierwotna decyzja

| Obszar | Zasada |
|---|---|
| Powiązanie | rodzic tworzył jednorazowy kod (10 znaków, 15 minut, w bazie tylko SHA-256), dziecko wpisywało go na swoim koncie; wielu rodziców na dziecko, jeden filtr na dziecko |
| Źródło prawdy | tabele `family_links` i `family_filters`; serwer odtwarzał z nich encje PREFERENCES w magazynie Sync dziecka (rodzaj profilu, tryb, listy hostów) przy każdym utworzeniu magazynu |
| Odporność | commit dziecka zmieniający zarządzaną preferencję dostawał `CONFLICT`, a serwer nadawał encji nową wersję |
| Hasło synchronizacji | konto dziecka z hasłem synchronizacji dostawało 409 `sync_passphrase_set`, bo serwer nie zapisze czytelnych preferencji |
| Odłączenie rodzica | odłączenie ostatniego rodzica nie zdejmowało filtra |
| Audyt | każda zmiana w dzienniku audytu rodzica i dziecka |

---

## 3. Stan obecny

- Panel rodzica w portalu konta nie istnieje; rodzinę zakłada się w Nexus Home, a ustawienia dziecka przechowuje Nexus
  ([Rodziny i organizacje w Nexusie, zasady jako zasady Chromium](0059-families-and-organisations-in-nexus.md)).
- Filtr trafia do przeglądarki jako zasady Chromium z odpowiedzi `zasady-profilu`, a nie jako preferencje Sync.
- `sync/apps/api/src/family` zostało zaślepką: zapisy odpowiadają kodem 410 (`family_moved`), odczyty zwracają pustą listę.
  Wiersze dawnych tabel rodzin pozostają w bazie, bo ich usunięcie wymaga decyzji właściciela; nic ich nie czyta
  ([Dostęp do Sync a plan płatny; pozostałości kont w Sync](0062-access-plan-and-leftover-account-tables.md)).
- Kontrolę czasu dziecka opisuje [Kontrola czasu u dziecka](0060-child-screen-time-control.md).

---

*Koniec dokumentu. Panel rodzica i dostarczanie filtra rodzinnego (zastąpione) — Specyfikacja docelowa, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
