<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           tests/nexus-one-design-system/visual/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# system-projektowy/tests/visual — Specyfikacje testów wizualnych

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

Porównanie zrzutów każdej sekcji komponentów dla każdego motywu i obu implementacji z jednym obrazem bazowym oraz kontrola dostępności axe.

## Kto korzysta

Dewelopersi systemu projektowego i autorzy wydań.

## Wykaz

| Plik/katalog            | Rola                                                       | Kto tworzy | Trwały |
| ----------------------- | ---------------------------------------------------------- | ---------- | ------ |
| `README.md`             | ten wykaz                                                  | człowiek   | tak    |
| `components.spec.ts`    | zrzuty sekcji komponentów w czterech motywach, Lit i React | człowiek   | tak    |
| `accessibility.spec.ts` | kontrola dostępności axe                                   | człowiek   | tak    |
| `vite.config.ts`        | serwer strony testowej                                     | człowiek   | tak    |
| `fixture/`              | strona testowa renderowana obiema implementacjami          | człowiek   | tak    |
| `__snapshots__/`        | obrazy bazowe: 40 plików (10 sekcji × 4 motywy)            | Playwright | tak    |

## Sprzątanie

Obrazy bazowe aktualizuje się tylko po zamierzonej zmianie wyglądu (`--update-snapshots` na projekcie Lit).

---

_Koniec dokumentu. system-projektowy/tests/visual — Specyfikacje testów wizualnych — Nawigacja, wersja 1.0, 2026-10-12._

---

_Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski_
_© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz._
_Warunki korzystania: [Licencja produktu](../../../LICENSE). Kontakt: support@danaco-group.pl_

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
