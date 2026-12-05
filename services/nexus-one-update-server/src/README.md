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
