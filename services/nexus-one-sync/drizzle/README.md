<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           services/nexus-one-sync/drizzle/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# sync/services/nexus-one-sync/drizzle — Migracje bazy danych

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

Migracje SQL schematów `account` i `sync` w kolejności stosowania oraz migawki Drizzle ([Model danych](../../../docs/architecture/nexus-one/architecture/data-model.md)).

## Kto korzysta

Proces migracji stosu (`migrate-main.ts`) i dewelopersi usług konta.

## Wykaz

| Plik/katalog                                | Rola                                                           | Kto tworzy  | Trwały |
| ------------------------------------------- | -------------------------------------------------------------- | ----------- | ------ |
| `README.md`                                 | ten wykaz                                                      | człowiek    | tak    |
| `0000_extensions.sql`                       | rozszerzenia PostgreSQL                                        | drizzle-kit | tak    |
| `0001_initial.sql`                          | schematy `account` i `sync`                                    | drizzle-kit | tak    |
| `0002_organization_domain_verification.sql` | weryfikacja domen organizacji (tabele nieużywane)              | drizzle-kit | tak    |
| `0003_sync_keystore_key.sql`                | zaszyfrowany klucz keystore w `sync.stores`                    | drizzle-kit | tak    |
| `0004_family.sql`                           | tabele rodzinne (nieużywane po przeniesieniu rodzin do Nexusa) | drizzle-kit | tak    |
| `0005_plans_nexus_home.sql`                 | kody planów zgodne z Nexus Home                                | drizzle-kit | tak    |
| `meta/`                                     | migawki i dziennik migracji Drizzle                            | drizzle-kit | tak    |

## Sprzątanie

Zastosowanych migracji nie zmienia się ani nie usuwa; każda zmiana schematu to nowa migracja.

---

_Koniec dokumentu. sync/services/nexus-one-sync/drizzle — Migracje bazy danych — Nawigacja, wersja 1.0, 2026-10-12._

---

_Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski_
_© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz._
_Warunki korzystania: [Licencja produktu](../../../LICENSE). Kontakt: support@danaco-group.pl_

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
