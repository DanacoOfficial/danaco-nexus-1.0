# @nexus-mail/brand

Znak Nexus Mail i generator zasobów. **Znak nie jest wybrany.** Obecny znak (dwa łuki jako m na gradiencie Aurora,
ADR-0013) powstał decyzją agenta bez zgody właściciela; właściciel stwierdził, że Nexus Mail nie ma logotypu.
Pięć nowych kierunków czeka na wybór w `dokumentacja/kierunki-2026-10/`.

## Zawartość

| Ścieżka                          | Rola                                                                                                                  |
| -------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| `directions/<id>.json`           | definicja jednego znaku w polu 84 × 84: kafel, glify, paleta, tło ikony aplikacji, uzasadnienie i ocena               |
| `directions/aktywny.txt`         | identyfikator kierunku, z którego generator korzysta bez `--direction`; do decyzji właściciela zostaje `obecny`       |
| `reference/`                     | znaki rodziny (Danaco Nexus, Nexus One) do testu rodziny na planszach                                                 |
| `source/`                        | znak nadrzędny Danaco Nexus i obrys słowa „mail” (Figtree 500)                                                        |
| `scripts/mark.py`                | biblioteka renderująca znak z definicji (kolor, jasny i ciemny, jeden kolor, logo poziome i pionowe, ikona aplikacji) |
| `scripts/build-assets.py`        | generator kompletu zasobów do `dist/<id>/`                                                                            |
| `scripts/build-logos.py`         | sam zestaw SVG (`build-assets.py --only svg`)                                                                         |
| `scripts/build-directions.py`    | plansze kierunków do wyboru                                                                                           |
| `dokumentacja/kierunki-2026-10/` | plansze, SVG kierunków i opis wyboru                                                                                  |
| `dokumentacja/zasoby.md`         | wykaz zasobów i docelowe ścieżki w aplikacjach                                                                        |
| `svg/`                           | zestaw SVG dotychczasowego znaku sprzed generatora; zostaje do czasu decyzji                                          |

## Polecenia

Wymagane: `python3` i `rsvg-convert` (librsvg).

```bash
pnpm --filter @nexus-mail/brand build                      # dist/<aktywny>/
python3 packages/brand/scripts/build-assets.py --direction adres --out /tmp/adres   # próba innego kierunku
pnpm --filter @nexus-mail/brand build:directions           # plansze do dokumentacja/kierunki-2026-10
```

Generator nie wdraża niczego do `apps/*`. Po decyzji właściciela: ustawić kierunek w `directions/aktywny.txt`, uruchomić
`build`, skopiować pliki według `dokumentacja/zasoby.md`, zaktualizować ADR-0013 i księgę znaku.

## Dodanie lub zmiana kierunku

Kierunek to jeden plik JSON; pola opisuje nagłówek `scripts/mark.py`. Elementy glifu zapisuje się jako SVG z miejscami
`{ink}`, `{accent}`, `{uid}` i `{squircle}`. Wersja jednobarwna wymaga, by rozróżniające przerwy powstały w masce
(`monoGlyph`, `monoKnock`, `monoOverlay`); plik BIMI (SVG Tiny PS) nie dopuszcza masek, więc kierunek z maską dostaje
`bimiGlyph`. Generator przerywa pracę z komunikatem, gdy `bimi.svg` łamie profil.
