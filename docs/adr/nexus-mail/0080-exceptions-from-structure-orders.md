<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-mail/0080-exceptions-from-structure-orders.md -->
<!-- Responsibility:   Documents 0080-exceptions-from-structure-orders.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# ADR-0080: Odstępstwa od struktury zlecenia: jedno repozytorium i serwer Caddy

- Status: przyjęta (zapis stanu; odstępstwa wprowadzono wcześniej bez ADR)
- Data: 2026-10-11
- Dotyczy: `CLAUDE.md`, `infrastruktura/compose/caddy/Caddyfile`, `order.md`, rozdział „Struktura”

## Kontekst

Zlecenie (rozdz. 5, Definicja Ukończenia) wymaga sześciu repozytoriów (klienci, serwer, konta, asystent, administracja, infrastruktura) i serwera pośredniczącego Nginx. W
wykonaniu powstało jedno repozytorium `nexus-mail` z pięcioma składnikami w katalogach, a serwerem pośredniczącym jest Caddy. Odstępstwa nie miały ADR.

## Rozważone warianty

| Kryterium | Sześć repozytoriów | Jedno repozytorium, składniki w katalogach |
|---|---|---|
| Zgodność ze zleceniem | tak | nie |
| Spójność wydań na jednym hoście (jedna kontrola wydania) | wymaga koordynacji wersji | jedna wersja |
| Wspólne pakiety (`bff`, kontrakty) | publikowane pakiety | przestrzenie robocze |
| Serwer pośredniczący: Nginx | ręczne certyfikaty | — |
| Serwer pośredniczący: Caddy | — | ACME i certyfikaty na żądanie dla domen klientów (ADR-0035) |

## Decyzja

Zostaje jedno repozytorium z katalogami `aplikacja/`, `serwer/`, `asystent/`, `administracja/`, `infrastruktura/` (konta wyłącznie w Nexus Home, ADR-0031).
Serwerem pośredniczącym jest Caddy: certyfikaty na żądanie dla nazw usług domen klientów wymagają mechanizmu `on_demand_tls`, którego Nginx nie ma w podstawowej postaci.

## Konsekwencje

- Zapis nie jest decyzją właściciela; jeśli właściciel zażąda sześciu repozytoriów, podział katalogów jest gotowy do wydzielenia.
- Wskazania „repozytorium” w zleceniu odczytuje się jako „składnik w katalogu”.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
