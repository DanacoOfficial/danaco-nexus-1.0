# sync/services/nexus-one-sync/src/common — Elementy wspólne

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

Drobne elementy używane przez wiele modułów: zegar wstrzykiwany do testów, identyfikatory UUIDv7, ogranicznik żądań i metadane żądania.

## Kto korzysta

Wszystkie moduły aplikacji.

## Wykaz

| Plik/katalog          | Rola                                                     | Kto tworzy | Trwały |
| --------------------- | -------------------------------------------------------- | ---------- | ------ |
| `README.md`           | ten wykaz                                                | człowiek   | tak    |
| `clock.ts`            | zegar (podmieniany w testach)                            | człowiek   | tak    |
| `ids.ts`              | identyfikatory UUIDv7 (RFC 9562), uporządkowane w czasie | człowiek   | tak    |
| `rate-limit.guard.ts` | strażnik limitów żądań                                   | człowiek   | tak    |
| `request-meta.ts`     | adres, agent użytkownika i inne metadane żądania         | człowiek   | tak    |

## Sprzątanie

Katalog nie zawiera plików tymczasowych.

---

_Koniec dokumentu. sync/services/nexus-one-sync/src/common — Elementy wspólne — Nawigacja, wersja 1.0, 2026-10-12._

---

_Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski_
_© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz._
_Warunki korzystania: [Licencja produktu](../../../../../LICENSE). Kontakt: support@danaco-group.pl_
