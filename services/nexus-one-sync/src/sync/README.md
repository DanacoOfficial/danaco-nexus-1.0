<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           services/nexus-one-sync/src/sync/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# sync/services/nexus-one-sync/src/sync — Serwer Sync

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

Kod serwera protokołu Chromium Sync i tras wewnętrznych wywoływanych przez Nexus Home ([Serwer Sync](../../../../docs/architecture/nexus-one/sync.md)).

## Kto korzysta

Dewelopersi serwera Sync; moduł uruchamia proces `sync-main.ts`.

## Wykaz

| Plik/katalog              | Rola                                                                                        | Kto tworzy | Trwały |
| ------------------------- | ------------------------------------------------------------------------------------------- | ---------- | ------ |
| `README.md`               | ten wykaz                                                                                   | człowiek   | tak    |
| `sync.module.ts`          | moduł serwera Sync                                                                          | człowiek   | tak    |
| `sync.controller.ts`      | `POST /command/` (protobuf)                                                                 | człowiek   | tak    |
| `sync.service.ts`         | `GET_UPDATES`, `COMMIT`, `CLEAR_SERVER_DATA`, szyfrowanie end-to-end                        | człowiek   | tak    |
| `sync-data.controller.ts` | widok danych Sync konta dla panelu konta Home                                               | człowiek   | tak    |
| `internal.controller.ts`  | trasy `/wewnetrzne/*` (loopback; serwer Caddy zwraca 404): usunięcie konta, dane Sync konta | człowiek   | tak    |
| `account-events.ts`       | zdarzenia konta Home (`konto_usuniete`, `dane_ponad_plan_do_usuniecia`)                     | człowiek   | tak    |
| `home-token.verifier.ts`  | weryfikator tokenu Home z odczytem planu                                                    | człowiek   | tak    |
| `data-types.ts`           | stałe typów danych Sync (własne typy Nexus nieużywane)                                      | człowiek   | tak    |

## Sprzątanie

Katalog nie zawiera plików tymczasowych.

---

_Koniec dokumentu. sync/services/nexus-one-sync/src/sync — Serwer Sync — Nawigacja, wersja 1.0, 2026-10-12._

---

_Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski_
_© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz._
_Warunki korzystania: [Licencja produktu](../../../../LICENSE). Kontakt: support@danaco-group.pl_

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
