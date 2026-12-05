<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-one/0070-immediate-account-erasure.md -->
<!-- Responsibility:   Documents 0070-immediate-account-erasure.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus One — Natychmiastowe usunięcie konta Nexus One po usunięciu konta w Nexus Home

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
| **Tytuł** | Natychmiastowe usunięcie konta Nexus One po usunięciu konta w Nexus Home |
| **Klasa dokumentu** | Specyfikacja docelowa |
| **Status decyzji** | Przyjęta (decyzja właściciela z 2026-10-12) |
| **Odbiorcy** | deweloper · administrator usług · osoba odpowiedzialna za ochronę danych |
| **Przeznaczenie** | Ustala, że usunięcie konta w Nexus Home kasuje w Nexus One konto ze wszystkimi danymi, w tym dziennikiem audytowym, natychmiast i bez wpisu o samym usunięciu. |
| **Zakres** | punkt `POST /internal/accounts/{sub}/delete`, zakres kasowanych danych, idempotencja, karencja, skutki dla umowy Sync |
| **Poza zakresem** | dane Sync po braku opłaty — [Brak opłaty subskrypcji a dane Sync](0071-lapse-of-payment-and-sync-data.md); blokada prawna — po stronie Nexus Home |
| **Dokument nadrzędny** | [Rejestr decyzji](decisions.md) |
| **Dokumenty powiązane** | [Konta wyłącznie w Nexus Home](0051-accounts-only-in-nexus-home.md) · [Dostęp do Sync a plan płatny](0062-access-plan-and-leftover-account-tables.md) · [Brak opłaty subskrypcji a dane Sync](0071-lapse-of-payment-and-sync-data.md) · [Nexus Sync](../../architecture/nexus-one/sync.md) |
| **Źródła normatywne** | `sync/apps/api/src/accounts/account-erasure.service.ts` · `sync/apps/api/src/sync/internal.controller.ts` · `sync/apps/api/test/integration/sync-internal.test.ts` |
| **Zasada nadrzędna** | Po usunięciu konta w Nexus Home w Nexus One nie zostaje żaden ślad konta, także wpis o samym usunięciu. |

---

## Spis treści

1. [Kontekst](#1-kontekst)
2. [Decyzja](#2-decyzja)
3. [Konsekwencje](#3-konsekwencje)

---

## 1. Kontekst

Wcześniej usunięcie konta w Home kasowało w Sync tylko magazyn synchronizacji i urządzenia Sync; konto lokalne, sesje, powiązanie z Home,
pozostałe urządzenia i wpisy dziennika audytowego zostawały, a samo usunięcie dopisywało do dziennika wpis `sync_data_cleared`.
Decyzja właściciela: konto użytkownika i wszystkie jego dane we wszystkich aplikacjach, także wpisy dziennika audytowego, są usuwane
natychmiast, bez karencji.

---

## 2. Decyzja

| Obszar | Rozstrzygnięcie |
|---|---|
| Punkt | `POST /internal/accounts/{sub}/delete` (sekret `X-Nexus-One-Sekret`, wywołuje go kolejka usunięć Home, [Konta wyłącznie w Nexus Home](0051-accounts-only-in-nexus-home.md)) usuwa konto Nexus One powiązane z `sub` |
| Kolejność | najpierw zapisuje usunięcie w Valkey (`home-logout:sub:<sub>` z chwilą usunięcia, 16 minut: tokeny Home konta wydane do tej chwili dostają 401 `token_revoked`, także gdy konto nigdy nie logowało się do Nexus One), potem unieważnia otwarte sesje (tokeny dostępu przestają działać od razu przez listę odrzuceń w Valkey), potem kasuje wiersz `account.accounts` |
| Zakres | wszystkie tabele wskazujące na konto mają `ON DELETE CASCADE`, więc znikają: magazyn Sync i jego elementy, wszystkie urządzenia, sesje i tokeny odświeżania, powiązanie z Home, rodziny, subskrypcje, kody autoryzacji i dziennik audytowy |
| Ślad | usunięcie nie zapisuje nic w dzienniku audytowym, bo wpis byłby jedynym śladem konta; odpowiedź to 204, także dla nieznanego `sub` i przy powtórzeniu (idempotencja kolejki Home) |
| Karencja | Sync jej nie ma; okres karencji, jeśli istnieje, leży po stronie Home: kolejka usunięć wysyła wywołanie w chwili, gdy Home uzna konto za usunięte (`DANACO_NEXUS_1_HOME_SYNC_INTERVAL_S` to jedyne opóźnienie) |

Kod: `sync/apps/api/src/accounts/account-erasure.service.ts`; test integracyjny `sync-internal.test.ts`.

---

## 3. Konsekwencje

- Decyzja o zachowaniu starych tabel rodzin dotyczy tabel i danych kont, które istnieją; wiersze usuwanego konta znikają razem z kontem.
- Metoda `SyncService.deleteAccountData` została usunięta jako nieużywana. Umowa `umowy/sync` (opis `usunDaneKonta`: „inne urządzenia konta zostają”,
  audyt `sync_data_cleared`) wymaga aktualizacji: konto i wszystkie dane, bez audytu.
- Czyszczenie danych Sync na prośbę osoby (`DELETE /internal/accounts/{sub}/sync`) zostaje bez zmian i nadal zapisuje audyt `home_panel`,
  bo konto istnieje dalej.

---

*Koniec dokumentu. Natychmiastowe usunięcie konta Nexus One po usunięciu konta w Nexus Home — Specyfikacja docelowa, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
