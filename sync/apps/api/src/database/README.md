# sync/apps/api/src/database — Baza danych

## Cel
Połączenie z PostgreSQL, schemat Drizzle (schematy `account` i `sync`) i uruchamianie migracji ([Model danych](../../../../docs/architecture/data-model.md)).

## Kto korzysta
Wszystkie moduły aplikacji oraz skrypt migracji stosu.

## Wykaz
| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten wykaz | człowiek | tak |
| `db.ts` | token i typ połączenia z bazą | człowiek | tak |
| `schema.ts` | schemat Drizzle tabel | człowiek | tak |
| `migrate.ts` | uruchamianie migracji z katalogu `drizzle/` | człowiek | tak |
| `migrate-main.ts` | punkt wejścia jednorazowego procesu migracji | człowiek | tak |

## Sprzątanie
Katalog nie zawiera plików tymczasowych.

| | |
|---|---|
| **Produkt** | Nexus One |
| **Rodzaj** | Przeglądarka internetowa z asystentem Nexus |
| **Opis** | Nexus One jest przeglądarką opartą na Chromium (nakładka łatek i własny kod) z kontem Nexus Home, asystentem Nexus, plikami w chmurze Nexus, synchronizacją danych i własnym systemem projektowym. |
| **Producent** | Danaco Holding Group Sp. z o.o. |
| **Twórca** | Danaco Holding Group Sp. z o.o. (Dariusz Naharnowicz) |
| **Wersja** | 1.0 |
| **Status** | Deweloperski |
| **Data** | 2026-10-12 |



---

*Koniec dokumentu. sync/apps/api/src/database — Baza danych

## Cel
Połączenie z PostgreSQL, schemat Drizzle (schematy `account` i `sync`) i uruchamianie migracji ([Model danych](../../../../docs/architecture/data-model.md)).

## Kto korzysta
Wszystkie moduły aplikacji oraz skrypt migracji stosu.

## Wykaz
| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten wykaz | człowiek | tak |
| `db.ts` | token i typ połączenia z bazą | człowiek | tak |
| `schema.ts` | schemat Drizzle tabel | człowiek | tak |
| `migrate.ts` | uruchamianie migracji z katalogu `drizzle/` | człowiek | tak |
| `migrate-main.ts` | punkt wejścia jednorazowego procesu migracji | człowiek | tak |

## Sprzątanie
Katalog nie zawiera plików tymczasowych. — Nawigacja, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../../../LICENSE). Kontakt: support@danaco-group.pl*
