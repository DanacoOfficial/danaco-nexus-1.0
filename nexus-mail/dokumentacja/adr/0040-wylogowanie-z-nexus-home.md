# ADR-0040: Wylogowanie z Nexus Home (back-channel logout)

- Status: przyjęta
- Data: 2026-10-11
- Dotyczy: `serwer/apps/control-plane/src/auth`, `serwer/apps/control-plane/src/home.ts`, migracja `0007_session_revocations`
- Uzupełnia: ADR-0031

## Kontekst

Token poczty (ADR-0031) żyje do 5 minut, ale sesje aplikacji i dostęp konta mogą zakończyć się wcześniej: wylogowanie w Home, usunięcie konta, blokada.
Do tej pory płaszczyzna sterowania dowiadywała się o tym przy następnej wymianie tokenu lub w pętli `sync-accounts`.

## Rozważone warianty

| Kryterium | Tylko wygaśnięcie tokenów i `sync-accounts` | Odpytywanie Home przy każdym użyciu tokenu | OIDC Back-Channel Logout |
|---|---|---|---|
| Opóźnienie unieważnienia | do godziny | brak | sekundy |
| Obciążenie Home | niskie | wysokie | niskie |
| Zależność od funkcji Home | brak | brak | Home musi wysyłać `logout_token` |

## Decyzja

Płaszczyzna sterowania udostępnia `POST /v1/auth/backchannel-logout` (logout token w formacie `logout+jwt`, weryfikowany wobec wystawcy Home, jednorazowość po `jti`).
Zdarzenie zapisuje się w tabeli `session_revocations`; `userinfo` katalogu OIDC odrzuca tokeny poczty wystawione przed unieważnieniem danego konta
(`iat` starszy niż wpis). Trasa jest publiczna na bramie (`/v1/auth/backchannel-logout`). Pętla `sync-accounts` pozostaje.

### Uzupełnienie: wylogowanie jednej sesji (`sid`)

Logout token z samym `sid` (bez `sub`) kończy jedną sesję Home, nie całe konto (OpenID Connect Back-Channel Logout 1.0, §2.4). Płaszczyzna sterowania
zapisuje identyfikator w tabeli `revoked_sessions` (migracja `0011_revoked_sessions`, wpis żyje 2 dni, dłużej niż jakikolwiek token). Token poczty dostaje
claim `sid` z tokenu Home, z którego wymieniono (jeśli Home go podaje); `userinfo` odrzuca tokeny poczty unieważnionej sesji, a `POST /v1/me/mail-token`
odmawia nowego tokenu dla tej sesji (401). Logout token z `sub` i `sid` unieważnia sesję i, jak dotąd, wcześniej wydane tokeny konta. Razem z sesją znikają jej urządzenia
powiadomień (ADR-0074).

## Konsekwencje

- Nadawcą jest Nexus Home: klient `nexus-mail-*` musi dostać `backchannel_logout_uri` (zadanie strumienia bezpieczeństwa Home). Do tego czasu odbiorca nie dostaje zdarzeń.
- Tabela rośnie o jeden wiersz na wylogowanie i nie ma jeszcze zadania czyszczącego; wiersze starsze niż czas życia tokenu nie wpływają na wynik.
