# system-projektowy/test-setup — Przygotowanie testów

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

Skrypt `build-tokens.ts` buduje tokeny przed testami, aby testy czytały zawsze świeże wyjścia.

## Kto korzysta

Konfiguracja Vitest (`vitest.config.ts`).

## Wykaz

| Plik/katalog      | Rola                                   | Kto tworzy | Trwały |
| ----------------- | -------------------------------------- | ---------- | ------ |
| `README.md`       | ten wykaz                              | człowiek   | tak    |
| `build-tokens.ts` | globalne przygotowanie: budowa tokenów | człowiek   | tak    |

## Sprzątanie

Skrypt nie zostawia plików poza `dist/` pakietu tokenów.

---

_Koniec dokumentu. system-projektowy/test-setup — Przygotowanie testów — Nawigacja, wersja 1.0, 2026-10-12._

---

_Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski_
_© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz._
_Warunki korzystania: [Licencja produktu](../../../../LICENSE). Kontakt: support@danaco-group.pl_
