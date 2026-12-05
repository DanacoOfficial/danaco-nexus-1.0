<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-mail/0081-limits-pace-tasks-and-address-client.md -->
<!-- Responsibility:   Documents 0081-limits-pace-tasks-and-address-client.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# ADR-0081: Limity tempa żądań i prawdziwy adres klienta za serwerem Caddy

- Status: przyjęta
- Data: 2026-10-11
- Dotyczy: `serwer/apps/control-plane/src/rate-limit/`, `administracja/apps/admin-api/src/rate-limit.ts`, `aplikacja/packages/bff/src/{client-address,rate-limit}.ts`, `serwer/packages/stalwart-plan` (`Http.useXForwarded`)
- Zastępuje: wpis w `docs/architecture/nexus/api.md` „płaszczyzna sterowania nie ogranicza ogólnie tempa żądań”

## Kontekst

Zlecenie (faza kont i faza bezpieczeństwa) wymaga ograniczania tempa żądań i blokad po nieudanych logowaniach. Usługi stoją za jednym serwerem Caddy, więc bez zaufanego nagłówka
`X-Forwarded-For` każdy klient ma adres serwera Caddy, a limity po adresie i listy dozwolonych adresów konta administratora obejmują wszystkich albo nikogo.

## Rozważone warianty

| Kryterium | Brak limitów w usługach (limity tylko w konfiguracji serwera Caddy) | Liczniki w pamięci procesu | Liczniki we wspólnym Valkey |
|---|---|---|---|
| Działa bez dodatkowej infrastruktury | tak | tak | wymaga Valkey i hasła |
| Poprawne przy jednej instancji etapu | nie dotyczy | tak | tak |
| Przy wielu instancjach | nie dotyczy | limit rośnie razy liczba instancji | dokładny |
| Aplikacje web (BFF) | brak | nie, bo sesje i tak w Valkey | tak, istniejące Valkey |

## Decyzja

1. **Płaszczyzna sterowania i `admin-api`:** liczniki okien stałych w pamięci procesu (etap ma jedną instancję). Osoba (`sub` tokenu Home): 600 żądań na minutę; wymiana
   tokenu poczty: 30 na minutę na osobę; odrzucone tokeny: 60 na minutę na adres klienta; token strony rezerwacji: 120 na minutę na osobę; dokumenty
   wystawcy tokenów (poza `userinfo`, które Stalwart pyta przy każdym żądaniu), autokonfiguracja domen klientów i odbiornik push: limity na adres albo urządzenie. Odmowa
   to 429 Problem Details z nagłówkiem `Retry-After`.
2. **BFF aplikacji web (Valkey):** logowanie 20 na 5 minut, powrót z logowania 30 na 5 minut, proxy JMAP 1200 na minutę, trasy sterujące 120 na minutę, na adres klienta.
   Wpięcie w aplikacje (`runtime`, `handlers`) należy do zakresu klientów.
3. **Adres klienta:** `TRUSTED_PROXY_HOPS` (płaszczyzna sterowania, `admin-api`, aplikacje) mówi, ile serwerów pośredniczących stoi z przodu; adres to wpis `X-Forwarded-For`
   tyle miejsc od końca, więc wpisy dopisane przez klienta nie liczą się. W Compose wartość to 1 (serwer Caddy).
4. **Serwer poczty:** `Http.useXForwarded` włączane polem `forwardedHeaders` planu (`TRUST_FORWARDED_HEADERS` w kontenerze), tylko tam, gdzie nasłuch webowy jest dostępny wyłącznie przez serwer Caddy.
   Host: `host-production.json` ma `forwardedHeaders: true`, a nasłuch `127.0.0.1:8080` obsługuje serwer Caddy.

## Konsekwencje

- Nazwa pola `Http.useXForwarded` w Stalwarcie 0.16.24 nie została potwierdzona na serwerze (`docs/architecture/nexus/blokady.md`).
- Zmiana liczby instancji usługi wymaga przeglądu limitów (albo przejścia na wspólne liczniki).
- Trasy chronione tokenem usługi (administracja, zadania okresowe) nie mają limitów; chroni je sieć wewnętrzna i token.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
