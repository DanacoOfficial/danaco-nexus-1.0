<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/architecture/nexus-one/design-system/guide.md -->
<!-- Responsibility:   Documents guide.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# system-projektowy/docs/design-system — Dokumentacja systemu projektowego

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

Dokumentacja systemu projektowego Nexus One: zasady, tokeny, kolor, typografia, układ, ruch, komponenty, dostępność, marka i testy. Opisuje to, co kod pakietów `@nexus/tokens`, `@nexus/styles`, `@nexus/lit`,
`@nexus/react` i `@nexus/brand` wymusza testami.

## Kto korzysta

Projektanci interfejsu, dewelopersi WebUI przeglądarki i portali, autorzy wydań (zasoby marki).

## Wykaz

| Plik/katalog       | Rola                                                                                                     | Kto tworzy      | Trwały |
| ------------------ | -------------------------------------------------------------------------------------------------------- | --------------- | ------ |
| `README.md`        | ten wykaz                                                                                                | człowiek        | tak    |
| `principles.md`    | [Zasady projektowe](principles.md): zasady łączące Fluent, Apple HIG, Material 3 i język Arc jako reguły | człowiek        | tak    |
| `tokens.md`        | [Tokeny](tokens.md): architektura tokenów W3C, wyjścia budowy, dodawanie tokenu                          | człowiek        | tak    |
| `color.md`         | [Kolor](color.md): paleta OKLCH, role semantyczne, cztery motywy, pary kontrastu                         | człowiek        | tak    |
| `typography.md`    | [Typografia](typography.md): skala typograficzna, fonty systemowe, zastosowania                          | człowiek        | tak    |
| `layout.md`        | [Układ](layout.md): siatka 4 px, odstępy, promienie, elewacja, z-index, wymiary ramy                     | człowiek        | tak    |
| `motion.md`        | [Ruch](motion.md): krzywe, czasy, choreografia, reguła transform i opacity, ograniczenie ruchu           | człowiek        | tak    |
| `components.md`    | [Komponenty](components.md): katalog komponentów, interfejs wspólny dla Lit i React, wzorce ARIA         | człowiek        | tak    |
| `accessibility.md` | [Dostępność](accessibility.md): wymagania i sposób weryfikacji                                           | człowiek        | tak    |
| `brand.md`         | [Marka](brand.md): znak, kolory marki, pole ochronne, generowanie zasobów                                | człowiek        | tak    |
| `testing.md`       | [Testy](testing.md): testy jednostkowe, przeglądarkowe, wizualne i ich uruchamianie                      | człowiek        | tak    |
| `mockups/`         | makiety czterech kierunków znaku (kopie wyników generatora)                                              | generator marki | tak    |

## Sprzątanie

Katalog zawiera tylko dokumenty i makiety; makiety odtwarza generator marki.

---

_Koniec dokumentu. system-projektowy/docs/design-system — Dokumentacja systemu projektowego — Nawigacja, wersja 1.0, 2026-10-12._

---

_Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski_
_© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz._
_Warunki korzystania: [Licencja produktu](../../../../LICENSE). Kontakt: support@danaco-group.pl_

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
