# Typografia

Rodzina: fonty systemowe (`system-ui`, Segoe UI Variable, SF, Roboto, Ubuntu, Cantarell, Noto Sans).
Uzasadnienie: strony WebUI nie mogą pobierać fontów z sieci, a rama przeglądarki musi wyglądać natywnie
w każdym systemie. Kod: `ui-monospace`, Cascadia Code, SF Mono, Menlo, Consolas.

| Token                 | Rozmiar / interlinia | Grubość | Zastosowanie                      |
| --------------------- | -------------------- | ------- | --------------------------------- |
| `typography.display`  | 40/48                | 600     | powitanie na stronie startowej    |
| `typography.headline` | 28/36                | 600     | tytuł strony WebUI                |
| `typography.title-lg` | 22/28                | 600     | nagłówek sekcji w portalu         |
| `typography.title`    | 18/24                | 600     | nagłówek dialogu, karty dużej     |
| `typography.title-sm` | 15/20                | 600     | nagłówek karty, grupy ustawień    |
| `typography.body-lg`  | 16/24                | 400     | teksty ciągłe w portalu           |
| `typography.body`     | 14/20                | 400     | domyślny tekst interfejsu         |
| `typography.body-sm`  | 13/18                | 400     | opisy pod ustawieniami            |
| `typography.label`    | 13/16                | 500     | przyciski, etykiety pól, zakładki |
| `typography.caption`  | 12/16                | 400     | podpowiedzi, meta, liczniki       |
| `typography.code`     | 13/20                | 400     | kod, adresy URL w listach         |

Reguły: maksymalnie dwie grubości w jednym widoku (400 + 600 lub 400 + 500); wersaliki tylko w skrótach
klawiszowych; liczby w tabelach `font-variant-numeric: tabular-nums`.

Znak słowny marki używa fontu Manrope 700 zamienionego na krzywe (plik `wordmark.svg`) — font nie jest
dołączany do produktu.
