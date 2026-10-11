# Marka

Decyzja: ADR-0042 (1.10.2026) — figura „Satelita” na gradiencie „Laguna”; zastępuje „Bramę” z ADR-0020
(`docs/adr/0020-logo-danaco-nexus-family.md`, status: zastąpiona). Wybrany kierunek to `SELECTED = '5-satelita'`
w `packages/brand/src/draw.ts`. Opisy „Bramy” i gradientu Aurora w tabelach poniżej zachowano jako historię kierunku;
obowiązuje geometria z generatora.
Znak Nexus One należy do rodziny znaku Danaco Nexus i stosuje jego reguły konstrukcyjne
(`/danaco-nexus/danaco-projects/danaco-nexus-1.0/repositories/nexus/marka/logo/LOGO_CONCEPTS.md`, rozdz. 4–8). Geometria jest zapisana w kodzie:
`packages/brand/src/draw.ts`; pliki SVG w `src/logo/` są wynikiem generatora i nie wolno ich edytować ręcznie.

| Element               | Plik                                   | Konstrukcja                                                                 |
| --------------------- | -------------------------------------- | --------------------------------------------------------------------------- |
| Ikona aplikacji       | `packages/brand/src/logo/app-icon.svg` | kafel-superelipsa n = 4,6, gradient Laguna 135°, blask radialny, znak biały |
| Favicon (< 24 px)     | `favicon.svg`                          | jak ikona, bez blasku (reguła rodzica)                                      |
| Glif monochromatyczny | `symbol.svg`                           | sama figura w `currentColor` (ikona okna prywatnego, zasobnik systemowy)    |
| Znak jednobarwny      | `directions/3-gate-{dark,mono}.svg`    | kafel pełny (`#FFFFFF` albo `brand.ink` `#1D1B22`), figura wycięta          |
| Logotyp poziomy       | `lockup.svg`, `lockup-dark.svg`        | kafel 84, odstęp 22, napis 72 j., linia bazowa y = 60                       |
| Krzywe napisu         | `wordmark-curves.json`                 | Figtree: _nexus_ Medium 500, _one_ Bold 700; `scripts/wordmark-curves.sh`   |

## Figura „Satelita” (obowiązuje) i „Brama” (kierunek zastąpiony)

„Satelita”: łuk „o” o promieniu osi 19 i grubości 12, otwarty w prawym górnym rogu (kąty −2° do 262°), punkt r 6,5
w środku (42; 42) i satelita — koło o promieniu 6 (połowa grubości) na orbicie pod kątem −50°. Gradient „Laguna”
135°: `#14D2B8` 0%, `#1FA8F0` 40%, `#5B6CFF` 75%, `#8B4DFF` 100% (`BRAND.laguna`).

Poniższa siatka opisuje „Bramę”. Siatka 84 × 84 j. (kafel od krawędzi do krawędzi; w plikach przeskalowana do 512).

| Element  | Wartość                                                                                         |
| -------- | ----------------------------------------------------------------------------------------------- |
| Łuk      | środek (42; 41), oś R 19, grubość 12 (krawędzie R 25 i R 13) — identyczny z łukiem Danaco Nexus |
| Nogi     | krawędzie x 17–29 i 55–67, do y 63                                                              |
| Podstawa | pas grubości 12 (y 57–69), zewnętrzne narożniki zaokrąglone r 6                                 |
| Punkt    | koło r 6,5, środek (42; 41) = środek łuku                                                       |
| Światło  | 26 × 29 j.; punkt odsunięty od łuku o 6,5 = promień punktu                                      |

## Kolory

| Rola                                      | Wartość                                       | Token rodzica                 |
| ----------------------------------------- | --------------------------------------------- | ----------------------------- |
| Laguna 0% / 40% / 75% / 100% (obowiązuje) | `#14D2B8` / `#1FA8F0` / `#5B6CFF` / `#8B4DFF` | `BRAND.laguna`                |
| Aurora (historia kierunku „Brama”; gradient znaku Nexusa, pozycja 15) | `#FF8A5B` / `#F2528F` / `#7B5CFF` / `#3BA7FF` | `brand.apricot/rose/iris/sky` |
| _one_ (jasne tło) / _nexus_ (jasne tło)   | `#1D1B22` / `#787B87`                         | `brand.ink` / `neutral.500`   |
| _one_ (ciemne tło) / _nexus_ (ciemne tło) | `#F9FAFE` / `#9A9EA9`                         | `neutral.50` / `neutral.400`  |

Pole ochronne: ¼ boku kafla z każdej strony. Minimalny rozmiar: ikona 16 px, logotyp poziomy 48 px wysokości.
Zabronione: zmiana grubości figury, przesunięcie punktu poza środek łuku, obrys kafla, inny gradient
niż Laguna (nazwa wariantu `aurora` w `draw.ts` oznacza tylko identyfikator gradientu, kolory są z palety Laguna), odwracanie wag lub barw części napisu, kafel w gradiencie na tle w gradiencie.

Assety: `pnpm -C packages/brand build` najpierw rysuje źródła z geometrii, potem generuje 119 plików
(favicony, ICO, ICNS, hicolor, `.desktop`, splash, banery, sklepy Microsoft/Mac App Store/Flathub/Snap,
nadpisania Chromium) i instaluje nadpisania w `przegladarka/overrides/chrome/app/theme/chromium/`.
Makiety czterech kierunków: [mockups/](mockups/) (kopie wyników generatora).
Plik `mac/Assets.car` (katalog zasobów macOS 26) kompiluje `actool` na hoście macOS w pipeline wydania.
