# sync/services/nexus-one-sync/test/unit — Testy jednostkowe API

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

Testy bez bazy i sieci: konfiguracja Home, plan, schemat, typy danych Sync, funkcje czyste i wylogowanie kanałem zwrotnym.

## Kto korzysta

Dewelopersi usług konta i Sync.

## Wykaz

| Plik/katalog                 | Rola                           | Kto tworzy | Trwały |
| ---------------------------- | ------------------------------ | ---------- | ------ |
| `README.md`                  | ten wykaz                      | człowiek   | tak    |
| `backchannel-logout.test.ts` | wylogowanie kanałem zwrotnym   | człowiek   | tak    |
| `home-config.test.ts`        | konfiguracja integracji z Home | człowiek   | tak    |
| `home-plan.test.ts`          | odczyt planu i limity          | człowiek   | tak    |
| `pure.test.ts`               | funkcje czyste                 | człowiek   | tak    |
| `schema.test.ts`             | schemat bazy                   | człowiek   | tak    |
| `sync-data-types.test.ts`    | typy danych Sync               | człowiek   | tak    |

## Sprzątanie

Testy nie zostawiają plików.

---

_Koniec dokumentu. sync/services/nexus-one-sync/test/unit — Testy jednostkowe API — Nawigacja, wersja 1.0, 2026-10-12._

---

_Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski_
_© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz._
_Warunki korzystania: [Licencja produktu](../../../../../LICENSE). Kontakt: support@danaco-group.pl_
