<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           services/nexus-one-sync/test/integration/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# sync/services/nexus-one-sync/test/integration — Testy integracyjne API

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

Testy z prawdziwą bazą PostgreSQL i Valkey w kontenerach oraz atrapą Nexus Home: OAuth, wymiana tokenu, Sync na poziomie protokołu, trasy wewnętrzne, kontrakt OpenAPI i zgodność z umową kont Home.

## Kto korzysta

Dewelopersi usług konta i Sync oraz kontrola wydań.

## Wykaz

| Plik/katalog              | Rola                                           | Kto tworzy | Trwały |
| ------------------------- | ---------------------------------------------- | ---------- | ------ |
| `README.md`               | ten wykaz                                      | człowiek   | tak    |
| `contract.test.ts`        | odpowiedzi zgodne z opublikowanymi schematami  | człowiek   | tak    |
| `openapi.test.ts`         | generowanie i zgodność `openapi.json`          | człowiek   | tak    |
| `home-contract.test.ts`   | zgodność z umową kont Nexus Home               | człowiek   | tak    |
| `home-signin.test.ts`     | logowanie kontem Home                          | człowiek   | tak    |
| `home-sync-token.test.ts` | token Sync z wymiany tokenu Home               | człowiek   | tak    |
| `oauth.test.ts`           | punkty OAuth fasady Gaia                       | człowiek   | tak    |
| `sync.test.ts`            | dwa profile przeglądarki na poziomie protokołu | człowiek   | tak    |
| `sync-internal.test.ts`   | trasy `/wewnetrzne/*` i zdarzenia konta        | człowiek   | tak    |
| `family.test.ts`          | dawne trasy rodzinne (410)                     | człowiek   | tak    |
| `edge-cases.test.ts`      | przypadki brzegowe                             | człowiek   | tak    |

## Sprzątanie

Kontenery testowe znikają po przebiegu.

---

_Koniec dokumentu. sync/services/nexus-one-sync/test/integration — Testy integracyjne API — Nawigacja, wersja 1.0, 2026-10-12._

---

_Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski_
_© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz._
_Warunki korzystania: [Licencja produktu](../../../../LICENSE). Kontakt: support@danaco-group.pl_

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
