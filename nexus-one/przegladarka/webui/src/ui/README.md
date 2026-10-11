# Wspólne części stron WebUI

## Cel

Części interfejsu używane przez więcej niż jedną stronę, zgodne z wzorcem `docs/design/wzorzec-nowa-karta.md`.

## Kto korzysta

Strony w `src/pages/`.

## Wykaz

| Plik/katalog                    | Rola                                                | Kto tworzy | Trwały |
| ------------------------------- | --------------------------------------------------- | ---------- | ------ |
| `surface.css`, `surface.ts`     | karta szkło z nagłówkiem, wierszami i kapsułą stanu | człowiek   | tak    |
| `segmented.css`                 | wybór jednej wartości pod kapsułą                   | człowiek   | tak    |
| `pill.css`                      | kapsuła stanu                                       | człowiek   | tak    |
| `pane.css`                      | rama, wiersze i karty paneli bocznych               | człowiek   | tak    |
| `page-head.css`, `page-head.ts` | nagłówek strony ze znakiem i tło „Laguna”           | człowiek   | tak    |
| `icons.ts`                      | ikony liniowe                                       | człowiek   | tak    |
| `site-tile.ts`                  | kolor kafelka i host strony                         | człowiek   | tak    |
| `file-badge.ts`                 | typ i kolor pliku                                   | człowiek   | tak    |

## Sprzątanie

Klasy `panel*`, `item*`, `turn*`, `chat-input*` w `../page.css` (asystent, Cloud) nie mają przedrostka komponentu;
przy przebudowie przenieść je do `pane` i plików stron.
