# @nexus-mail/brand

Znak Nexus Mail i generator zasobów. **Znak nie jest wybrany.** Obecny znak (dwa łuki jako m na gradiencie Aurora,
ADR-0013) powstał decyzją agenta bez zgody właściciela; właściciel stwierdził, że Nexus Mail nie ma logotypu.
Pięć nowych kierunków czeka na wybór w `dokumentacja/kierunki-2026-10/`. Decyzja właściciela 49 (znak ma być literą m, niebanalnie, z własnym gradientem) dała
cztery warianty litery m w `dokumentacja/kierunki-2026-10-m/`; właściciel odrzucił je decyzją 59 (kształt litery i kolory gradientów). Nowy zestaw, cztery
konstrukcje litery m (po dwie palety każda), leży w `dokumentacja/kierunki-2026-10-m2/` i czeka na wybór.

## Zawartość

| Ścieżka                          | Rola                                                                                                                  |
| -------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| `directions/<id>.json`           | definicja jednego znaku w polu 84 × 84: kafel, glify, paleta, tło ikony aplikacji, uzasadnienie i ocena               |
| `directions/aktywny.txt`         | identyfikator kierunku, z którego generator korzysta bez `--direction`; do decyzji właściciela zostaje `neutralny`   |
| `reference/`                     | znaki rodziny (Danaco Nexus, Nexus One) do testu rodziny na planszach                                                 |
| `source/`                        | znak nadrzędny Danaco Nexus i obrys słowa „mail” (Figtree 500)                                                        |
| `scripts/mark.py`                | biblioteka renderująca znak z definicji (kolor, jasny i ciemny, jeden kolor, logo poziome i pionowe, ikona aplikacji) |
| `scripts/build-assets.py`        | generator kompletu zasobów do `dist/<id>/`                                                                            |
| `scripts/build-logos.py`         | sam zestaw SVG (`build-assets.py --only svg`)                                                                         |
| `scripts/build-directions.py`    | plansze kierunków do wyboru                                                                                           |
| `dokumentacja/kierunki-2026-10/` | plansze, SVG kierunków i opis wyboru                                                                                  |
| `dokumentacja/kierunki-2026-10-m/` | cztery warianty litery m (runda 3): `przeglad.png`, plansze, SVG, definicje w `zrodla/` i opis wyboru               |
| `dokumentacja/zasoby.md`         | wykaz zasobów i docelowe ścieżki w aplikacjach                                                                        |
| `scripts/sync-web.mjs`           | kopiuje do aplikacji web (Account Center, panel administratora) ikony karty i znak aktywnego kierunku                  |

## Polecenia

Wymagane: `python3` i `rsvg-convert` (librsvg).

```bash
pnpm --filter @nexus-mail/brand build                      # dist/<aktywny>/
python3 packages/brand/scripts/build-assets.py --direction adres --out /tmp/adres   # próba innego kierunku
pnpm --filter @nexus-mail/brand build:directions           # plansze do dokumentacja/kierunki-2026-10
```

Generator sam niczego nie wdraża do `apps/*`. Aplikacje pobierają zasoby aktywnego kierunku własnym skryptem (desktop:
`scripts/brand-assets.mjs`, mobile: `scripts/sync-brand.mjs`, Account Center i panel administratora: `pnpm sync-brand`, który
uruchamia `scripts/sync-web.mjs` przed `dev` i `build`). Wszystkie przyjmują tylko kierunek o statusie `zatwierdzony` albo
`tymczasowy`, a pobrane pliki nie są w git. Dopóki właściciel nie wybierze znaku, w użyciu jest kierunek `neutralny`. Po decyzji:
ustawić kierunek w `directions/aktywny.txt`, zbudować zasoby, zaktualizować księgę znaku i ADR, zbudować aplikacje ponownie.
Dotychczasowy znak (kierunek `obecny`, gradient Aurora zatwierdzony tylko dla znaku Danaco Nexus) jest odrzucany przez generator;
próbę można zbudować wyłącznie z `--direction obecny --out <katalog poza dist/>`.

## Dodanie lub zmiana kierunku

Kierunek to jeden plik JSON; pola opisuje nagłówek `scripts/mark.py`. Elementy glifu zapisuje się jako SVG z miejscami
`{ink}`, `{accent}`, `{uid}` i `{squircle}`. Wersja jednobarwna wymaga, by rozróżniające przerwy powstały w masce
(`monoGlyph`, `monoKnock`, `monoOverlay`); plik BIMI (SVG Tiny PS) nie dopuszcza masek, więc kierunek z maską dostaje
`bimiGlyph`. Generator przerywa pracę z komunikatem, gdy `bimi.svg` łamie profil.
