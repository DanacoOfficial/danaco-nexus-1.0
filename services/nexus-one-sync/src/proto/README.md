<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           services/nexus-one-sync/src/proto/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# sync/services/nexus-one-sync/src/proto — Klasy protokołu Sync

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

Klasy TypeScript wygenerowane z definicji protobuf protokołu Chromium Sync (`buf generate`, protoc-gen-es, `target=ts`). Katalog `generated/` jest odtwarzany poleceniem `pnpm -C services/nexus-one-sync proto` i nie jest edytowany ręcznie.

## Kto korzysta

Moduł `sync` ([Serwer Sync](../../../../docs/architecture/nexus-one/sync.md)).

## Wykaz

| Plik/katalog                                 | Rola                                               | Kto tworzy     | Trwały |
| -------------------------------------------- | -------------------------------------------------- | -------------- | ------ |
| `README.md`                                  | ten wykaz                                          | człowiek       | tak    |
| `generated/components/sync/protocol/*_pb.ts` | klasy wiadomości, po jednym pliku na plik `.proto` | `buf generate` | tak    |

## Sprzątanie

Przy podniesieniu wersji Chromium pliki generuje się ponownie; klasy po usuniętych definicjach usuwa się przez kosz.

---

_Koniec dokumentu. sync/services/nexus-one-sync/src/proto — Klasy protokołu Sync — Nawigacja, wersja 1.0, 2026-10-12._

---

_Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski_
_© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz._
_Warunki korzystania: [Licencja produktu](../../../../LICENSE). Kontakt: support@danaco-group.pl_

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
