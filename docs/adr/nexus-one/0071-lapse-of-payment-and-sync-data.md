<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-one/0071-lapse-of-payment-and-sync-data.md -->
<!-- Responsibility:   Documents 0071-lapse-of-payment-and-sync-data.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus One — Brak opłaty subskrypcji a dane Sync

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
| **Tytuł** | Brak opłaty subskrypcji a dane Sync |
| **Klasa dokumentu** | Specyfikacja docelowa |
| **Status decyzji** | Przyjęta w części „dane po 30 dniach są usuwane, a konto zostaje”; odczytanie zakresu danych Sync jest interpretacją do potwierdzenia przez właściciela |
| **Odbiorcy** | deweloper · administrator usług · zespół Nexus Home |
| **Przeznaczenie** | Ustala, które dane Sync wymagają planu płatnego, i opisuje odbiornik zdarzeń konta Home w Sync. |
| **Zakres** | odczytanie cennika i umowy kont, decyzja o danych Sync po braku opłaty, odbiornik `POST /internal/account-events`, kody odpowiedzi, trasa wewnętrzna |
| **Poza zakresem** | usunięcie konta — [Natychmiastowe usunięcie konta Nexus One](0070-immediate-account-erasure.md); dane w plikach Nexusa — po stronie Nexusa |
| **Dokument nadrzędny** | [Rejestr decyzji](decisions.md) |
| **Dokumenty powiązane** | [Dostęp do Sync a plan płatny](0062-access-plan-and-leftover-account-tables.md) · [Natychmiastowe usunięcie konta Nexus One](0070-immediate-account-erasure.md) · [Konta wyłącznie w Nexus Home](0051-accounts-only-in-nexus-home.md) · [Nexus Sync](../../architecture/nexus-one/sync.md) |
| **Źródła normatywne** | `sync/apps/api/src/sync/internal.controller.ts` · `sync/apps/api/src/sync/account-events.ts` · `sync/packages/service-kit/src/plans.ts` · katalog planów Home (`services/nexus-api/nexus_home/payments/plans.py`) · umowa kont (`ZdarzenieKonta`) |
| **Zasada nadrzędna** | Żadne dane Sync nie wymagają planu płatnego, więc zdarzenie „dane ponad plan bezpłatny do usunięcia” niczego w Nexus One nie usuwa. |

---

## Spis treści

1. [Kontekst](#1-kontekst)
2. [Odczytanie cennika i umowy](#2-odczytanie-cennika-i-umowy)
3. [Decyzja](#3-decyzja)
4. [Odbiornik zdarzeń konta w Sync (uzupełnienie z 2026-10-12)](#4-odbiornik-zdarzeń-konta-w-sync-uzupełnienie-z-2026-10-12)
5. [Konsekwencje](#5-konsekwencje)

---

## 1. Kontekst

Decyzja właściciela: po braku opłaty dane konta są zachowane 30 dni; do 30. dnia można opłacić zaległość; po 30 dniach dane są usuwane,
a konto zostaje i przechodzi na plan bezpłatny. Home wysyła aplikacjom zdarzenie „dane ponad plan bezpłatny do usunięcia”. Pytanie dla
Nexus One: które dane Sync wymagają planu płatnego.

---

## 2. Odczytanie cennika i umowy

- Plan `free` w katalogu Home zawiera „Przeglądarkę Nexus One z synchronizacją zakładek i haseł”; limit `synchronizacja` w umowie kont
  (`LimityPlanu`) dotyczy synchronizacji plików z komputerem (pliki Nexusa), a nie protokołu Chromium Sync (komentarz przy `PlanLimits`
  w `sync/packages/service-kit/src/plans.ts`).
- Sync nie odrzuca żadnego żądania według planu ([Dostęp do Sync a plan płatny](0062-access-plan-and-leftover-account-tables.md)): zakładki,
  hasła, historia, karty, kolekcje, przestrzenie robocze i rozszerzenia działają tak samo na planie `free` (`przestrzen_mb` liczy pliki
  Nexusa, a nie dane Sync).
- Kopia profilu z panelu plików ([Kopia profilu: stan i warianty](0055-profile-backup-options.md)) to plik w plikach konta, więc podlega zdarzeniu
  po stronie Nexusa.

---

## 3. Decyzja

Żadne dane Sync konta nie wymagają planu płatnego, więc zdarzenie „dane ponad plan bezpłatny do usunięcia” nie usuwa w Nexus One niczego:
konto, sesje i dane Sync zostają (konto przechodzi na plan bezpłatny, a przeglądarka nadal synchronizuje). Sync nie dostaje osobnego punktu do
tego zdarzenia, bo byłby atrapą bez skutku. Przy zmianie cennika (na przykład limit liczby elementów Sync w planie `free`) dodaje się wewnętrzny
punkt `POST /internal/accounts/{sub}/data-ponad-plan/delete` i kolejkę po stronie Home, analogicznie do
[Natychmiastowe usunięcie konta Nexus One](0070-immediate-account-erasure.md), a usuwanie ogranicza się do danych ponad limit planu bezpłatnego.

---

## 4. Odbiornik zdarzeń konta w Sync (uzupełnienie z 2026-10-12)

Home wysyła zdarzenia konta (`ZdarzenieKonta` w umowie kont; pole `zdarzenie`, a nie `typ`) także do Sync pod adresem
`POST /internal/account-events`. Odbiornik leży w `InternalController` serwera Sync (`sync/apps/api/src/sync/internal.controller.ts`,
schemat `account-events.ts`).

| Obszar | Zasada |
|---|---|
| Sekret | nagłówek `X-Nexus-Sekret`, osobny sekret tej aplikacji (plik Home `sekrety/zdarzenia-sync`, w Sync `ZDARZENIA_KONTA_SEKRET_FILE`, w stosie `ZDARZENIA_KONTA_SEKRET_PLIK`), a nie wspólny sekret pozostałych tras wewnętrznych (`DANACO_NEXUS_1_ONE_SYNC_SECRET_FILE`, nagłówek `X-Nexus-One-Sekret`); porównanie stałoczasowe; sekret jednej trasy nie otwiera drugiej |
| Zły lub brakujący sekret | kod 401 przed sprawdzeniem treści |
| Treść łamiąca umowę | kod 422: nieznane zdarzenie, `sub` nie będący UUID, brak `plan_docelowy` i `limity` przy `dane_ponad_plan_do_usuniecia` |
| `konto_usuniete` | to samo co `POST /internal/accounts/{sub}/delete`: kod 204, także przy powtórzeniu i dla nieznanego `sub` |
| `dane_ponad_plan_do_usuniecia` | kod 200 `{ "wykonano": false }`: zdarzenie dostarczone, dane Sync zostają (mieszczą się w planie bezpłatnym), Home nie ponawia |

Home traktuje kody 400, 404, 410 i 422 jako odmowę trwałą (kończy ponawianie), a kody 401 i 403 jako błąd sekretu do ponowienia, dlatego
odbiornik nie sprawdza formatu pól, których nie używa (na przykład `czas`), i odpowiada 422 tylko na treść łamiącą umowę.

Trasa jest wewnętrzna: serwer Caddy odpowiada 404 na `/nexus-one2/konto/wewnetrzne/*` i `/nexus-one2/sync/wewnetrzne/*` (`platforma/caddy/00-nexus-wspolne.caddy`),
więc adres dla Home to pętla zwrotna serwera Sync (`DANACO_NEXUS_1_HOME_SYNC_URL`, port Sync stosu). Serwer Caddy usuwa dziś z żądań tylko nagłówek
`X-Nexus-One-Sekret`; usunięcie także `X-Nexus-Sekret` jest zadaniem zespołu platformy (obrona w głąb, bo trasa i tak jest zablokowana).

---

## 5. Konsekwencje

- Umowa zdarzeń powinna wymieniać Nexus One Sync jako odbiorcę „bez skutku”, a pliki w Nexusie jako dane usuwane po 30 dniach.
- Reguła „w przeglądarce działają tylko aktywne plany płatne” pozostaje czytana jak w [Dostęp do Sync a plan płatny](0062-access-plan-and-leftover-account-tables.md):
  kontrolą planu jest kod 402 w API Nexusa, a nie dostęp do Sync.
- Właściciel potwierdza, że dane Sync na planie bezpłatnym zostają także po 30 dniach braku opłaty.

---

*Koniec dokumentu. Brak opłaty subskrypcji a dane Sync — Specyfikacja docelowa, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
