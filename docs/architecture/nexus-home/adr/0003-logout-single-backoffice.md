<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/architecture/nexus-home/adr/0003-logout-single-backoffice.md -->
<!-- Responsibility:   Documents 0003-logout-single-backoffice.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# ADR-0003: Wylogowanie jednokrotne wywołaniem zwrotnym (back-channel logout)

- Status: przyjęta w kodzie 11.10.2026; do zatwierdzenia przez właściciela
- Data: 2026-10-11
- Dotyczy: `backend/nexus_home/wylogowanie_zaplecza.py`, `oidc/serwis.py`, `oidc/tokens.py`, `api/oidc.py`, `cli.py`, umowa `umowy/konta`
- Uzupełnia: ADR-0040 Nexus Mail (odbiorca), ADR-0051 Nexus One, ADR-0063 Nexus One (odbiorca w Sync)

## Kontekst

Home był jedynym dostawcą tożsamości bez nadawcy wylogowania: aplikacje dowiadywały się o zakończeniu sesji, zmianie hasła, blokadzie i usunięciu konta przez odpytywanie (`/api/dostep`) albo po wygaśnięciu tokenu (15 minut). Odbiorca istnieje w Nexus Mail i w Sync Nexus One.

## Decyzja

| Nr | Decyzja | Uzasadnienie |
|---|---|---|
| 1 | Każde unieważnienie rodziny tokenów (`oidc.serwis._uniewaznij_rodziny`) zapisuje wpis w kolejce `wylogowania_zaplecza` w tej samej transakcji | zdarzenie i wywołanie nie rozjeżdżają się |
| 2 | Wywołanie to `POST` formularza `logout_token` (JWT ES256, `typ=logout+jwt`, `aud` = klient, `events`, bez `nonce`, stałe `iat` i `jti`, ważność 2 godziny) pod adres klienta z `DANACO_NEXUS_1_HOME_OIDC_LOGOUT_BACKEND` | wymaganie odbiorców (OpenID Connect Back-Channel Logout 1.0) |
| 3 | Powody dotyczące konta (hasło, blokada, zmiana adresu, usunięcie) dają token z samym `sub`, jeden na klienta; pozostałe — `sub` i `sid` (rodzina tokenów) | odbiorca kończy tylko właściwą sesję |
| 4 | 2xx kończy wpis, 400 odrzuca bez ponawiania, inne odpowiedzi i błędy połączenia — ponowienie po 1, 10 i 60 minutach, potem porzucenie | zgodne z umową; odbiorcy nie przyjmują tokenów starszych niż dwie godziny |
| 5 | Wywołanie nie blokuje operacji na koncie; pewność daje zawsze pełne sprawdzenie przy odświeżeniu (`/api/dostep`) | niedostępny odbiorca nie psuje wylogowania |
| 6 | `nexus-home-cli wylogowania-zaplecza kontrola|ponow` oraz wejście do `nexus-home-cli kontrola` | jedna kontrola cykliczna |

## Konsekwencje

- Klient bez wpisu adresu dostaje stan `bez_odbiorcy` (wpis zamknięty).
- Odpowiedź odkrywania ogłasza `backchannel_logout_supported` i `backchannel_logout_session_supported` tylko przy niepustej konfiguracji.
- Adresy odbiorców: Nexus Mail `/v1/auth/backchannel-logout` płaszczyzny sterowania; Sync Nexus One `/nexus-one2/konto/oauth2/backchannel-logout` (production pod `api.danaco-nexus.pl`, staging pod `test.danaco-nexus.pl`); Nexus `/api/auth/home/wylogowanie-zaplecza` na hostach `app.` i `test-app.` (`aud=nexus-web`).
- Umowa kont wymaga zmiany `x-stan` nadawcy na `zaimplementowane` (zakres W7).

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
