<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-mail/0014-tokens.md -->
<!-- Responsibility:   Documents 0014-tokens.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# ADR-0014: Budowa tokenów design systemu

- Status: przyjęta
- Data: 2026-09-29
- Faza: marka

## Kontekst

Web (Next.js, Tailwind), desktop (Tauri, ten sam kod interfejsu) i mobile (React Native) muszą korzystać
z jednego źródła kolorów, typografii, odstępów i ruchu w czterech motywach: Light, Dark, AMOLED,
Midnight. Kontrast WCAG 2.2 AA ma być sprawdzany automatycznie.

## Decyzja

- Źródło: pliki W3C Design Tokens (DTCG, `$value` / `$type`, aliasy `{…}`) w
  `aplikacja/packages/design-system/tokens/`: prymitywy + jeden plik tokenów semantycznych na motyw.
- Budowa: Style Dictionary 5 (`usesDtcg`), jeden przebieg na motyw prowadzi do CSS custom properties `--nm-*`
  z selektorem `[data-theme]` (motyw jasny również `:root`), moduł TS dla webu, moduł RN z liczbami.
- Kontrast: własny, testowany czytnik DTCG (`src/tokens.ts`) rozwiązuje aliasy, a test
  `src/themes.test.ts` sprawdza każdą rolę tekstu na każdym tle (4,5:1) oraz fokus, obramowanie
  i wypełnienie akcentu (3:1) w każdym motywie.
- Ruch: czasy i krzywe jako tokeny; `prefers-reduced-motion: reduce` zeruje czasy w CSS.

## Porównanie

| Kryterium | Style Dictionary + DTCG | Tokens Studio / Figma jako źródło | Stałe TS pisane ręcznie |
|---|---|---|---|
| Standard formatu | W3C DTCG | własny + eksport | brak |
| Wyjścia CSS / TS / RN z jednego źródła | tak | przez Style Dictionary | ręcznie |
| Niezależność od narzędzia płatnego | tak | nie | tak |
| Automatyczny test kontrastu | tak | nie | tak |

## Konsekwencje

Zmiana koloru to edycja jednego pliku JSON; test kontrastu blokuje motyw niespełniający AA.
Gradient marki jest tokenem dekoracyjnym — tekst nigdy nie leży bezpośrednio na gradiencie.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
