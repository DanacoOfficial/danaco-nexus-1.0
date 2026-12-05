<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           services/nexus-one-update-server/src/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# infrastruktura/update-server/src — Kod serwera aktualizacji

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

Kod TypeScript serwera Omaha: uruchomienie, trasy, konfiguracja, podpis CUP, wybór wydania, przyjmowanie raportów i lista zagrożeń ([Serwer aktualizacji Nexus One](../../../docs/adr/nexus-one/0029-update-server.md)).

## Kto korzysta

Dewelopersi serwera aktualizacji. Trasy i zmienne: [Serwer aktualizacji Nexus One](../README.md).

## Wykaz

| Plik/katalog        | Rola                                                         | Kto tworzy | Trwały |
| ------------------- | ------------------------------------------------------------ | ---------- | ------ |
| `README.md`         | ten wykaz                                                    | człowiek   | tak    |
| `main.ts`           | punkt wejścia: konfiguracja, start serwera, obsługa `SIGHUP` | człowiek   | tak    |
| `server.ts`         | trasy HTTP                                                   | człowiek   | tak    |
| `config.ts`         | odczyt i walidacja zmiennych środowiskowych                  | człowiek   | tak    |
| `cup.ts`            | podpis odpowiedzi CUP                                        | człowiek   | tak    |
| `omaha.ts`          | żądanie Omaha 4, wybór wydania i odpowiedź                   | człowiek   | tak    |
| `intake.ts`         | zapis raportów awarii i dzienników zdarzeń                   | człowiek   | tak    |
| `threats.ts`        | lista zagrożeń i zgłoszenia błędów                           | człowiek   | tak    |
| `update-threats.ts` | dobowa aktualizacja listy zagrożeń z otwartych źródeł        | człowiek   | tak    |

## Sprzątanie

Wynik kompilacji trafia do `../dist/` (poza repozytorium).

---

_Koniec dokumentu. infrastruktura/update-server/src — Kod serwera aktualizacji — Nawigacja, wersja 1.0, 2026-10-12._

---

_Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski_
_© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz._
_Warunki korzystania: [Licencja produktu](../../../LICENSE). Kontakt: support@danaco-group.pl_

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
