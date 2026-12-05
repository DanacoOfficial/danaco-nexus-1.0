<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-mail/0009-design-system.md -->
<!-- Responsibility:   Documents 0009-design-system.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# ADR-0009. Nexus Mail Design System jako rozszerzenie tokenów Danaco Nexus

| | |
|---|---|
| **Status** | przyjęta |
| **Data** | 2026-09-29 |

## Kontekst

Repozytorium `nexus-design-system` nie istnieje pod tą nazwą, ale Danaco Nexus ma tokeny w formacie
W3C Design Tokens (`nexus/design-tokens/*.json`) i dokument
`design/brand/nexus/design-system/design-system.md`.

## Rozważone warianty

| Kryterium | Rozszerzenie tokenów Nexusa | System od zera |
|---|---|---|
| Spójność marki ekosystemu | tak | ryzyko rozjazdu |
| Niezależność wydawnicza | kopia warstwy bazowej z sumą kontrolną źródła | pełna |

## Decyzja

`packages/design-system/tokens/base/` zawiera **wierną kopię** warstwy bazowej i marki Nexusa
(skrypt `sync-nexus-tokens` z weryfikacją sumy SHA-256 źródła); warstwa `mail/` dodaje tokeny
pocztowe (stany wiadomości, kategorie, kolory kalendarzy, gęstość listy) i cztery motywy
(Light, Dark, AMOLED, Midnight). Budowa: Style Dictionary 5 prowadzi do CSS, TypeScript, React Native.

## Konsekwencje

Zmiana w tokenach Nexusa wymaga uruchomienia `sync-nexus-tokens`; test porównuje sumę źródła.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
