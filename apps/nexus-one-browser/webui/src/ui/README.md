# przegladarka/webui/src/ui — Wspólne części stron WebUI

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

Części interfejsu używane przez więcej niż jedną stronę, zgodne z wzorcem [Wzorzec wizualny: nowa karta](../../../../../docs/architecture/nexus-one/docs/design/wzorzec-nowa-karta.md).

## Kto korzysta

Strony w `src/pages/`.

## Wykaz

| Plik/katalog                    | Rola                                                | Kto tworzy | Trwały |
| ------------------------------- | --------------------------------------------------- | ---------- | ------ |
| `README.md`                     | ten wykaz                                           | człowiek   | tak    |
| `surface.css`, `surface.ts`     | karta szkło z nagłówkiem, wierszami i kapsułą stanu | człowiek   | tak    |
| `segmented.css`                 | wybór jednej wartości pod kapsułą                   | człowiek   | tak    |
| `pill.css`                      | kapsuła stanu                                       | człowiek   | tak    |
| `pane.css`                      | rama, wiersze i karty paneli bocznych               | człowiek   | tak    |
| `page-head.css`, `page-head.ts` | nagłówek strony ze znakiem i tło „Laguna”           | człowiek   | tak    |
| `icons.ts`                      | ikony liniowe                                       | człowiek   | tak    |
| `site-tile.ts`                  | kolor kafelka i host strony                         | człowiek   | tak    |
| `file-badge.ts`                 | typ i kolor pliku                                   | człowiek   | tak    |

## Sprzątanie

Klasy `panel*`, `item*`, `turn*`, `chat-input*` w `../page.css` (asystent, Cloud) nie mają przedrostka komponentu; przy przebudowie przenosi się je do `pane` i plików stron.

---

_Koniec dokumentu. przegladarka/webui/src/ui — Wspólne części stron WebUI — Nawigacja, wersja 1.0, 2026-10-12._

---

_Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski_
_© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz._
_Warunki korzystania: [Licencja produktu](../../../../../LICENSE). Kontakt: support@danaco-group.pl_
