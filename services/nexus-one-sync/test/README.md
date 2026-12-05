# sync/services/nexus-one-sync/test — Testy API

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

Testy jednostkowe i integracyjne fasady konta i serwera Sync; integracyjne używają kontenerów PostgreSQL i Valkey (Testcontainers) oraz atrapy Nexus Home.

## Kto korzysta

Dewelopersi usług konta i Sync oraz kontrola wydań (próg pokrycia 95%).

## Wykaz

| Plik/katalog    | Rola                                                                    | Kto tworzy | Trwały |
| --------------- | ----------------------------------------------------------------------- | ---------- | ------ |
| `README.md`     | ten wykaz                                                               | człowiek   | tak    |
| `unit/`         | testy jednostkowe                                                       | człowiek   | tak    |
| `integration/`  | testy integracyjne z bazą i Valkey                                      | człowiek   | tak    |
| `support/`      | uruchomienie aplikacji testowej, ustawienia globalne, atrapa Nexus Home | człowiek   | tak    |
| `tsconfig.json` | konfiguracja TypeScript testów                                          | człowiek   | tak    |

## Sprzątanie

Kontenery testowe znikają po przebiegu.

---

_Koniec dokumentu. sync/services/nexus-one-sync/test — Testy API — Nawigacja, wersja 1.0, 2026-10-12._

---

_Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski_
_© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz._
_Warunki korzystania: [Licencja produktu](../../../../LICENSE). Kontakt: support@danaco-group.pl_
