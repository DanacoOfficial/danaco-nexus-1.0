<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-mail/0040-logout-with-nexus-home.md -->
<!-- Responsibility:   Documents 0040-logout-with-nexus-home.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# ADR-0040: Wylogowanie z Nexus Home (back-channel logout)

- Status: przyjęta
- Data: 2026-10-11
- Dotyczy: `serwer/apps/control-plane/src/auth`, `serwer/apps/control-plane/src/home.ts`, migracja `0007_session_revocations`
- Uzupełnia: ADR-0031

## Kontekst

Token poczty (ADR-0031) żyje do 5 minut, ale sesje aplikacji i dostęp konta mogą zakończyć się wcześniej: wylogowanie w Home, usunięcie konta, blokada.
Przed zmianą płaszczyzna sterowania dowiadywała się o tym przy następnej wymianie tokenu lub w pętli `sync-accounts`.

## Rozważone warianty

| Kryterium | Tylko wygaśnięcie tokenów i `sync-accounts` | Odpytywanie Home przy każdym użyciu tokenu | OIDC Back-Channel Logout |
|---|---|---|---|
| Opóźnienie unieważnienia | do godziny | brak | sekundy |
| Obciążenie Home | niskie | wysokie | niskie |
| Zależność od funkcji Home | brak | brak | Home musi wysyłać `logout_token` |

## Decyzja

Płaszczyzna sterowania udostępnia `POST /v1/auth/backchannel-logout` (logout token w formacie `logout+jwt`, weryfikowany wobec wystawcy Home, jednorazowość po `jti`).
Zdarzenie zapisuje się w tabeli `session_revocations`; `userinfo` katalogu OIDC odrzuca tokeny poczty wystawione przed unieważnieniem danego konta
(`iat` starszy niż wpis). Trasa jest publiczna na serwerze Caddy (`/v1/auth/backchannel-logout`). Pętla `sync-accounts` pozostaje.

### Uzupełnienie: wylogowanie jednej sesji (`sid`)

Logout token z `sid` (z `sub` albo bez) kończy jedną sesję Home, nie całe konto (OpenID Connect Back-Channel Logout 1.0, §2.4). Płaszczyzna sterowania
zapisuje identyfikator w tabeli `revoked_sessions` (migracja `0011_revoked_sessions`, wpis żyje 2 dni, dłużej niż jakikolwiek token). Token poczty dostaje
claim `sid` z tokenu Home, z którego wymieniono (jeśli Home go podaje); `userinfo` odrzuca tokeny poczty unieważnionej sesji, a `POST /v1/me/mail-token`
odmawia nowego tokenu dla tej sesji (401). Logout token z `sub` i `sid` także kończy tylko tę sesję: nie zapisuje się w `session_revocations`, więc inne sesje konta i jego pozostałe urządzenia
powiadomień zostają. Tylko token z samym `sub` unieważnia tokeny całego konta (`session_revocations`) i usuwa urządzenia powiadomień zarejestrowane przed wylogowaniem.
Razem z sesją znikają jej urządzenia powiadomień (ADR-0074). Zapis jednorazowości `jti` i skutków wylogowania odbywa się w jednej transakcji.

## Konsekwencje

- Nadawcą jest Nexus Home: klient `nexus-mail-*` musi dostać `backchannel_logout_uri` (zadanie strumienia bezpieczeństwa Home). Do tego czasu odbiorca nie dostaje zdarzeń.
- Tabela rośnie o jeden wiersz na wylogowanie i nie ma jeszcze zadania czyszczącego; wiersze starsze niż czas życia tokenu nie wpływają na wynik.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
