# Marka

Decyzja: `docs/adr/0017-logo-direction.md` (repozytorium obszaru roboczego).

| Element                 | Plik                                   | Uwagi                                                           |
| ----------------------- | -------------------------------------- | --------------------------------------------------------------- |
| Ikona aplikacji (jasna) | `packages/brand/src/logo/app-icon.svg` | kafel 512, promień 116 (22,7% — zgodny z siatką Apple i Fluent) |
| Ikona na ciemne tło     | `app-icon-dark.svg`                    | znak w gradiencie na kaflu `#18181f` z konturem 8% bieli        |
| Symbol monochromatyczny | `symbol.svg`                           | `currentColor`; zagięcie jako przerwa 16 px                     |
| Znak słowny             | `wordmark.svg`, `wordmark-dark.svg`    | Manrope 700, krzywe, `letter-spacing` −3                        |
| Lockup poziomy          | `lockup.svg`, `lockup-dark.svg`        | ikona = 1,5 × wysokość znaku słownego, odstęp 0,42 ikony        |

Gradient marki: `palette.violet.500` (#7d6fff) → `palette.blue.500` (#3489ed), kąt 135°.
Pole ochronne: ½ wysokości ikony z każdej strony. Minimalny rozmiar: ikona 16 px, lockup 96 px szerokości.
Zabronione: zmiana proporcji, obrys, cień inny niż w siatce macOS, znak na tle o kontraście < 3:1.

Assety: `pnpm -C packages/brand build` generuje 119 plików (favicony, ICO, ICNS, hicolor, `.desktop`,
splash, banery, sklepy Microsoft/Mac App Store/Flathub/Snap, nadpisania Chromium) i instaluje nadpisania
w `nexus-one-browser/overrides/chrome/app/theme/chromium/`. Makiety czterech kierunków: [mockups/](mockups/) (kopie wyników generatora).
Plik `mac/Assets.car` (katalog zasobów macOS 26) kompiluje `actool` na hoście macOS w pipeline wydania.
