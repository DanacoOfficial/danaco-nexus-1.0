<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           services/nexus-one-sync/src/family/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# sync/services/nexus-one-sync/src/family — Dawny panel rodzica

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

Kontroler dawnych tras panelu rodzica. Rodziny i filtry prowadzi Nexus ([Rodziny i organizacje w Nexusie](../../../../docs/adr/nexus-one/0059-families-and-organisations-in-nexus.md)): zapisy odpowiadają 410, odczyty puste. Wiersze starych tabel
zostają do decyzji właściciela, nic ich nie czyta.

## Kto korzysta

Starsze wydania przeglądarki, które mogą jeszcze wywołać te trasy.

## Wykaz

| Plik/katalog           | Rola                                                         | Kto tworzy | Trwały |
| ---------------------- | ------------------------------------------------------------ | ---------- | ------ |
| `README.md`            | ten wykaz                                                    | człowiek   | tak    |
| `family.controller.ts` | trasy `/v1/me/family/*` z odpowiedzią 410 albo pustym stanem | człowiek   | tak    |

## Sprzątanie

Katalog do usunięcia razem ze starymi tabelami po decyzji właściciela.

---

_Koniec dokumentu. sync/services/nexus-one-sync/src/family — Dawny panel rodzica — Nawigacja, wersja 1.0, 2026-10-12._

---

_Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski_
_© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz._
_Warunki korzystania: [Licencja produktu](../../../../LICENSE). Kontakt: support@danaco-group.pl_

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
