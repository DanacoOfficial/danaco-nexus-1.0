# system-projektowy/packages/nexus-one-design-system-styles/scripts — Budowa arkusza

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

Skrypt `build-css.mjs` zapisuje `dist/nexus.css`: tokeny, podstawy dokumentu i reguły wszystkich komponentów w jednym arkuszu dla portali (React) i dokumentacji.

## Kto korzysta

Polecenie `pnpm -C packages/nexus-one-design-system-styles build`.

## Wykaz

| Plik/katalog    | Rola                               | Kto tworzy | Trwały |
| --------------- | ---------------------------------- | ---------- | ------ |
| `README.md`     | ten wykaz                          | człowiek   | tak    |
| `build-css.mjs` | składanie arkusza `dist/nexus.css` | człowiek   | tak    |

## Sprzątanie

Skrypt pisze wyłącznie do `dist/`.

---

_Koniec dokumentu. system-projektowy/packages/nexus-one-design-system-styles/scripts — Budowa arkusza — Nawigacja, wersja 1.0, 2026-10-12._

---

_Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski_
_© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz._
_Warunki korzystania: [Licencja produktu](../../../../LICENSE). Kontakt: support@danaco-group.pl_
