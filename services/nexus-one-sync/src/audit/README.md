# sync/services/nexus-one-sync/src/audit — Dziennik audytowy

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

Zapis zdarzeń bezpieczeństwa konta do tabeli `account.audit_events`. Dziennik jest usuwany razem z kontem.

## Kto korzysta

Moduły `oauth`, `home` i `tokens` oraz dewelopersi usług konta.

## Wykaz

| Plik/katalog       | Rola                     | Kto tworzy | Trwały |
| ------------------ | ------------------------ | ---------- | ------ |
| `README.md`        | ten wykaz                | człowiek   | tak    |
| `audit.service.ts` | zapis zdarzeń audytowych | człowiek   | tak    |

## Sprzątanie

Katalog nie zawiera plików tymczasowych.

---

_Koniec dokumentu. sync/services/nexus-one-sync/src/audit — Dziennik audytowy — Nawigacja, wersja 1.0, 2026-10-12._

---

_Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski_
_© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz._
_Warunki korzystania: [Licencja produktu](../../../../../LICENSE). Kontakt: support@danaco-group.pl_
