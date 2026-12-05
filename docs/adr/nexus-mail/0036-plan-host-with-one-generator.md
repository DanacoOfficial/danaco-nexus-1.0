<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-mail/0036-plan-host-with-one-generator.md -->
<!-- Responsibility:   Documents 0036-plan-host-with-one-generator.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# ADR-0036: Plan serwera poczty hosta z jednego generatora, dwa etapy

- Status: przyjęta
- Data: 2026-10-11
- Dotyczy: `serwer/packages/stalwart-plan`, `serwer/stalwart/environments/host-production.json`, `serwer/scripts/render-host-plan.sh`, `nexus/deploy/poczta`
- Uzupełnia: ADR-0032

## Kontekst

Plan serwera poczty hosta (`nexus/deploy/poczta/konfiguracja.ndjson`) był utrzymywany ręcznie obok generatora `stalwart-plan` używanego w Compose, więc
oba rozchodziły się (limity Sieve, uwierzytelnianie nadawców, nasłuchy 143/995/4190, webhook). Katalog tokenów poczty jako domyślny wyłącza hasła kont
(ADR-0032), więc plan musi mieć etap przed i po przełączeniu.

## Rozważone warianty

| Kryterium | Plan ręczny w repozytorium `nexus` | Generator dla Compose i osobny dla hosta | Jeden generator, środowisko hosta jako plik |
|---|---|---|---|
| Rozjazd z planem Compose | tak | tak | nie |
| Kontrola zgodności plików z generatorem | brak | brak | `render-host-plan.sh --check` |
| Zmiana limitu lub nasłuchu | w dwóch miejscach | w dwóch miejscach | w jednym pliku |

## Decyzja

`stalwart-plan` generuje plan hosta ze środowiska `host-production.json`. Dwa etapy: pierwszy (`--without-oidc`) ustawia konta systemowe z haseł w plikach
(`{"@plik": ścieżka}`) i katalog wewnętrzny; końcowy ustawia katalog tokenów poczty jako domyślny i nie ustawia poświadczeń kont. Pliki
`konfiguracja-start.ndjson` i `konfiguracja.ndjson` w `nexus/deploy/poczta` są wynikiem generatora; `render-host-plan.sh --check <katalog>` wykrywa rozjazd.
Klucz API konta `administrator` powstaje w trybie recovery (`zarzadzanie.py klucz-api`); po przełączeniu katalogu plan stosuje się tylko przez `--recovery`.

## Konsekwencje

- Zmiana planu hosta to zmiana środowiska, `render-host-plan.sh` i commit obu repozytoriów.
- Nazwy pól `SieveUserInterpreter` i kształt `MtaOutboundThrottle` bez klucza potwierdzono na schemacie wydania (ADR-0111); zachowanie ograniczenia na żywym serwerze wymaga próby po pierwszym nałożeniu planu.
- Przełączenie katalogu na hoście wymaga wcześniejszego rozstrzygnięcia, kto zakłada skrzynki `@nexus.mail.pl` (rozstrzygnięte w [ADR-0100](0100-mailbox-personal-creates-home.md): zakłada Nexus Home): po przełączeniu Stalwart odmawia ustawiania poświadczeń.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
