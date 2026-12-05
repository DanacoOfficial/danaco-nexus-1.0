<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-one/0062-access-plan-and-leftover-account-tables.md -->
<!-- Responsibility:   Documents 0062-access-plan-and-leftover-account-tables.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus One — Dostęp do Sync a plan płatny; pozostałości kont w Sync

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
| **Tytuł** | Dostęp do Sync a plan płatny; pozostałości kont w Sync |
| **Klasa dokumentu** | Specyfikacja docelowa |
| **Status decyzji** | Proponowana (interpretacja zgodna z decyzjami właściciela; potwierdza właściciel w raporcie końcowym) |
| **Odbiorcy** | deweloper · właściciel produktu |
| **Przeznaczenie** | Rozstrzyga, jak plan płatny wpływa na dostęp do Sync i co robić z punktami i tabelami pozostałymi po usunięciu portalu konta. |
| **Zakres** | dwie warstwy dostępu i planu, punkty `/v1/me/sync` i `/v1/me/family/*`, tabele pozostałe po portalu, zapas limitów planów, odczyt uprawnień przez strony WebUI |
| **Poza zakresem** | usunięcie konta — [Natychmiastowe usunięcie konta Nexus One](0070-immediate-account-erasure.md); płatności — Nexus Home |
| **Dokument nadrzędny** | [Rejestr decyzji](decisions.md) |
| **Dokumenty powiązane** | [Nexus One jako część pakietu połączonych aplikacji Nexus](0043-connected-nexus-suite.md) · [Konta wyłącznie w Nexus Home](0051-accounts-only-in-nexus-home.md) · [Rodziny i organizacje w Nexusie, zasady jako zasady Chromium](0059-families-and-organisations-in-nexus.md) · [Asystent w przeglądarce](0054-assistant-models-documents-plan.md) |
| **Źródła normatywne** | `sync/apps/api/src/oauth/oauth.service.ts` · `sync/apps/api/src/tokens/tokens.service.ts` · `sync/packages/service-kit/src/plans.ts` · `sync/apps/api/src/family/family.controller.ts` |
| **Zasada nadrzędna** | Plany i płatności prowadzi wyłącznie Nexus Home; Sync wymaga dostępu do aplikacji, ale nie sprawdza planu płatnego. |

---

## Spis treści

1. [Kontekst](#1-kontekst)
2. [Decyzja](#2-decyzja)
3. [Konsekwencje](#3-konsekwencje)

---

## 1. Kontekst

Decyzje właściciela: każde aktywne konto ma dostęp do Nexusa, Nexus One i Nexus Mail; w przeglądarce działają tylko aktywne plany płatne
(próbne i gość dostają kod 402); plany i płatności prowadzi wyłącznie Nexus Home. Pytania z audytu: czy Sync ma odrzucać konta bez planu
płatnego, czy ma zostać punkt `/v1/me/sync` po usunięciu portalu, co z nieużywanymi tabelami (hasła, drugi składnik, klucze dostępu,
organizacje, płatności, `subscriptions`).

---

## 2. Decyzja

| Numer | Obszar | Rozstrzygnięcie |
|---|---|---|
| 1 | Dostęp i plan | dwie warstwy: logowanie, wymiana tokenu i Sync wymagają `dostep` z Home (`oauth.service.ts`); kontrolę planu płatnego egzekwuje API Nexusa odpowiedzią 402 dla asystenta i plików; Sync nie odrzuca kont według planu, a plan z Home jest tylko informacją (`Principal.plan`, `Principal.limits`); kontrola planu w Sync została odrzucona, bo byłaby drugą polityką planów obok Home |
| 2 | Punkty `/v1/me/sync` i `/v1/me/family/*` | zostają: zakres `nexus.account` mapuje `SCOPE_AUDIENCES` (`tokens.service.ts`), więc fasada może wydać taki token przy odświeżeniu, a testy kontraktu i OpenAPI na nich polegają; zaślepki rodzin (kod 410) chronią starych klientów; wewnętrzne punkty Sync dla Home są dodatkiem, a nie zamiennikiem |
| 3 | Tabele | zostają (rodziny, hasła, TOTP, klucze dostępu, organizacje, płatności, `subscriptions`): usunięcie jest nieodwracalne i należy do właściciela; kolumna `account.subscriptions.plan` ma od migracji `0005` zestaw planów Home, a nic jej nie zapisuje ani nie czyta |
| 4 | Zapas `PLAN_LIMITS` | `sync/packages/service-kit/src/plans.ts` to kopia katalogu Home używana, gdy odpowiedź Home nie ma `limity`; zmienia się razem z katalogiem Home i nie jest drugim źródłem planów |
| 5 | Odczyt uprawnień | `/api/nexus-one/permissions` zostaje po stronie stron WebUI: ustawienia czytają plan przy otwarciu i co 15 minut, a asystent i nowa karta reagują na kod 402 z przyciskiem planów ([Asystent w przeglądarce](0054-assistant-models-documents-plan.md)); odczyt w procesie przeglądarki bez otwartej strony nie miałby odbiorcy w interfejsie i byłby martwym kodem, więc wraca dopiero z funkcją, która go potrzebuje (na przykład powiadomienie o końcu planu) |

---

## 3. Konsekwencje

- Umowa `Dostep` (umowa kont w repozytorium głównym) pozostaje jedynym miejscem definicji dostępu i planu.
- Blokowanie Sync na kontach bez planu płatnego wymaga nowej decyzji właściciela i zmiany umowy `Dostep`.

---

*Koniec dokumentu. Dostęp do Sync a plan płatny; pozostałości kont w Sync — Specyfikacja docelowa, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
