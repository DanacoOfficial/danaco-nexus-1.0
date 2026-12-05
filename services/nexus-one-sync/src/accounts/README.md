<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           services/nexus-one-sync/src/accounts/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->


# sync/services/nexus-one-sync/src/accounts — Konta lokalne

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

Konta lokalne, do których przypięte są dane przeglądarki (Sync, sesje, urządzenia), oraz natychmiastowe usunięcie konta Nexus One po usunięciu konta w Nexus Home
([Natychmiastowe usunięcie konta Nexus One](../../../../docs/adr/nexus-one/0070-immediate-account-erasure.md)).

## Kto korzysta

Moduły `home` i `sync` oraz dewelopersi usług konta.

## Wykaz

| Plik/katalog                 | Rola                                                                                                                                                                                                                         | Kto tworzy | Trwały |
| ---------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- | ------ |
| `README.md`                  | ten wykaz                                                                                                                                                                                                                    | człowiek   | tak    |
| `accounts.service.ts`        | odczyt i tworzenie kont lokalnych                                                                                                                                                                                            | człowiek   | tak    |
| `account-erasure.service.ts` | usunięcie konta z wszystkimi danymi: zapis usunięcia w Valkey (od tej chwili tokeny Home konta dostają 401 `token_revoked`, także konta niepowiązanego), unieważnienie sesji, a potem kasowanie konta i dziennika audytowego | człowiek   | tak    |

## Sprzątanie

Katalog nie zawiera plików tymczasowych.

---

_Koniec dokumentu. sync/services/nexus-one-sync/src/accounts — Konta lokalne — Nawigacja, wersja 1.0, 2026-10-12._

---

_Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski_
_© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz._
_Warunki korzystania: [Licencja produktu](../../../../LICENSE). Kontakt: support@danaco-group.pl_

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
