<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           packages/nexus-one-design-system-tokens/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# system-projektowy/packages/nexus-one-design-system-tokens — Tokeny projektowe

|               |                                                                                                                                                                                                    |
| ------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Produkt**   | Nexus One                                                                                                                                                                                          |
| **Rodzaj**    | Przeglądarka internetowa z asystentem Nexus                                                                                                                                                        |
| **Opis**      | Nexus One jest przeglądarką opartą na Chromium (nakładka łatek i własny kod) z kontem Nexus Home, asystentem Nexus, plikami w chmurze Nexus, synchronizacją danych i własnym systemem projektowym. |
| **Producent** | Danaco Holding Group Sp. z o.o.                                                                                                                                                                    |
| **Twórca**    | Danaco Holding Group Sp. z o.o. (Dariusz Naharnowicz)                                                                                                                                              |
| **Wersja**    | 1.0                                                                                                                                                                                                |
| **Status**    | Deweloperski                                                                                                                                                                                       |
| **Data**      | 2026-10-12                                                                                                                                                                                         |

## Cel

Tokeny W3C (prymitywy, semantyczne wspólne i semantyczne motywu) oraz ich budowa do CSS, Tailwind 4, TypeScript i nagłówka C++ dla Chromium; kontrola kontrastu WCAG ([Tokeny](../../docs/architecture/nexus-one/design-system/tokens.md)).

## Kto korzysta

Dewelopersi systemu projektowego i ramy przeglądarki (nagłówek `nexus_design_tokens.h`).

## Wykaz

| Plik/katalog                                           | Rola                                                                              | Kto tworzy   | Trwały |
| ------------------------------------------------------ | --------------------------------------------------------------------------------- | ------------ | ------ |
| `README.md`                                            | ten wykaz                                                                         | człowiek     | tak    |
| `tokens/`                                              | definicje tokenów W3C w JSON                                                      | człowiek     | tak    |
| `scripts/`                                             | budowa tokenów i generator palety                                                 | człowiek     | tak    |
| `src/`                                                 | kod TypeScript: pary kontrastu i obliczenia                                       | człowiek     | tak    |
| `test/`                                                | testy kontrastu, rendererów i wyjść budowy                                        | człowiek     | tak    |
| `package.json`, `tsconfig.json`, `tsconfig.build.json` | pakiet i konfiguracja TypeScript                                                  | człowiek     | tak    |
| `dist/`                                                | wyjścia budowy (CSS, Tailwind, TypeScript, nagłówek C++, JSON), poza repozytorium | `pnpm build` | nie    |

## Sprzątanie

`dist/` odtwarza `pnpm -C packages/nexus-one-design-system-tokens build`; usuwa się go przez kosz.

---

_Koniec dokumentu. system-projektowy/packages/nexus-one-design-system-tokens — Tokeny projektowe — Nawigacja, wersja 1.0, 2026-10-12._

---

_Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski_
_© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz._
_Warunki korzystania: [Licencja produktu](../../LICENSE). Kontakt: support@danaco-group.pl_

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
