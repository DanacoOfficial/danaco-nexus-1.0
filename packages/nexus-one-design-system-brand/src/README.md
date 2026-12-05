<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           packages/nexus-one-design-system-brand/src/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# system-projektowy/packages/nexus-one-design-system-brand/src — Kod generatora marki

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

Geometria znaku, składanie zasobów pochodnych i kodery formatów obrazów. Każdy zasób pochodny powstaje ze źródeł znaku, nigdy nie jest rysowany ręcznie.

## Kto korzysta

Polecenie `build` pakietu i autorzy wydań.

## Wykaz

| Plik/katalog  | Rola                                                                      | Kto tworzy | Trwały |
| ------------- | ------------------------------------------------------------------------- | ---------- | ------ |
| `README.md`   | ten wykaz                                                                 | człowiek   | tak    |
| `cli.ts`      | punkt wejścia polecenia `build`                                           | człowiek   | tak    |
| `draw.ts`     | geometria znaku, kierunki, wybrany kierunek `SELECTED`, gradient „Laguna” | człowiek   | tak    |
| `compose.ts`  | składanie zasobów pochodnych ze źródeł SVG                                | człowiek   | tak    |
| `generate.ts` | generowanie zestawu zasobów platform i sklepów                            | człowiek   | tak    |
| `png.ts`      | kodowanie PNG                                                             | człowiek   | tak    |
| `ico.ts`      | kodowanie ICO (obrazy PNG)                                                | człowiek   | tak    |
| `icns.ts`     | kodowanie ICNS                                                            | człowiek   | tak    |
| `logo/`       | źródła znaku w SVG (wynik generatora, nie edytowane ręcznie)              | generator  | tak    |

## Sprzątanie

Pliki w `logo/` odtwarza `build`; nie edytuje się ich ręcznie.

---

_Koniec dokumentu. system-projektowy/packages/nexus-one-design-system-brand/src — Kod generatora marki — Nawigacja, wersja 1.0, 2026-10-12._

---

_Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski_
_© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz._
_Warunki korzystania: [Licencja produktu](../../../LICENSE). Kontakt: support@danaco-group.pl_

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
