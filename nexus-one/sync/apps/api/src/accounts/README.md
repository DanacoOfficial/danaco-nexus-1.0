<!-- Danaco Agent [danaco-agent-5-0] · Danaco Code CLI by Danaco Official -->

# sync/apps/api/src/accounts — Konta lokalne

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
([Natychmiastowe usunięcie konta Nexus One](../../../../../docs/adr/0070-immediate-account-erasure.md)).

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

_Koniec dokumentu. sync/apps/api/src/accounts — Konta lokalne — Nawigacja, wersja 1.0, 2026-10-12._

---

_Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski_
_© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz._
_Warunki korzystania: [Licencja produktu](../../../../../LICENSE). Kontakt: support@danaco-group.pl_
