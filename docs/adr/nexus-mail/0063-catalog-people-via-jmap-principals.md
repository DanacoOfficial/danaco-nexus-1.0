<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-mail/0063-catalog-people-via-jmap-principals.md -->
<!-- Responsibility:   Documents 0063-catalog-people-via-jmap-principals.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# ADR-0063. Katalog osób, sale i dostępność przez JMAP Principals

| | |
|---|---|
| **Status** | przyjęta |
| **Data** | 2026-10-11 |

## Kontekst

Pole uczestników, sale i zasoby oraz asystent planowania potrzebują listy osób organizacji, zasobów i
ich zajętości. Płaszczyzna sterowania nie ma endpointu katalogu dostępnego dla zwykłego użytkownika.

## Rozważone warianty

| Kryterium | JMAP Principals z sesji użytkownika | Nowy endpoint płaszczyzny sterowania |
|---|---|---|
| Uprawnienia | te, które serwer nadaje użytkownikowi | nowy model uprawnień do zaprojektowania |
| Zasoby i sale | typ zasobu w `Principal` | do dodania |
| Dostępność | `Principal/getAvailability` | do dodania |

## Decyzja

- Katalog osób, sale i zasoby czytane są przez `Principal/query` i `Principal/get`; zajętość przez
  `Principal/getAvailability` (możliwość `principals:availability`).
- Brak możliwości w sesji ukrywa asystenta planowania, bez błędu.
- Zdjęcia kontaktów są przechowywane w karcie jako `media` w adresie `data:`; wielkość jest ograniczana
  przy wczytywaniu.

## Konsekwencje

- Zakres wyników `Principal/query` i kolejność domyślna w Stalwarcie 0.16.24 nie zostały potwierdzone
  uruchomieniem; katalog jest ograniczony do 500 wpisów.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
