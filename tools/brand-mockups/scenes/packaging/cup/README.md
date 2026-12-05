<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           tools/brand-mockups/scenes/packaging/cup/README.md -->
<!-- Responsibility:   Opisuje scenę cup generatora makiet. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.1.0 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Scena cup

Kubek ceramiczny 330 ml (Ø82 × 95 mm, ścianka 3,5 mm, stopka bez szkliwa, ucho o przekroju zaokrąglonego prostokąta) z nadrukiem owiniętym wokół ścianki (UV cylindryczne, bez rozciągania). Obok drugi kubek obrócony uchem w lewo, w tle blat i ściana. Szkliwo zewnętrzne w kolorze `--kolor-kubka` (domyślnie `--kolor`), wnętrze osobnym kolorem, połysk jako warstwa szkliwa (coat) z pionowym refleksem softboxu.

## Opcje
- `--nadruk` – pełny pas wokół kubka w proporcji obwód : wysokość = 257,6 : 95 mm (na przykład 2576 × 950 px). Krawędzie grafiki schodzą się pod uchem, 50% szerokości jest naprzeciw ucha, 75% to bok widoczny w ujęciu (ucho po prawej), 25% – bok po drugiej stronie. Przezroczystość PNG = kolor szkliwa.
- `--szkliwo polysk|satyna|mat` – wykończenie szkliwa.
- `--kolor-kubka`, `--kolor-wnetrza` – kolory szkliwa (domyślnie `--kolor`, wnętrze jak kubek).
- `--strony 1|2` – przy `--logo`: znak na jednym albo obu bokach (typowy nadruk sublimacyjny).
- `--rozmiar-logo` – wysokość znaku jako część wysokości kubka (domyślnie 0,42; logo poziome 0,3 szerokości).
- `--drugi tak|nie` – drugi kubek w tle.
- `--sciana tynk|beton|brak|#RRGGBB` – ściana w tle (przy `--blat studio` tło studyjne zamiast ściany).
- `--folia auto` – złota dekalkomania pod znakiem (`--kolor-folii`); tłoczenie i lakier nie dotyczą ceramiki.
- Wspólne opcje (blat, HDRI, światło, przysłona, render): README główne.

## Przykład
```
mockup cup --logo tools/brand-mockups/examples/inputs/mark-white-2048.png --kolor '#15131A' --kolor-wnetrza '#FBF9F7' --ujecie oba -o kubek.png
mockup cup --logo tools/brand-mockups/examples/inputs/logo-horizontal-on-light-2048.png --kolor '#FBF9F7' --ujecie calosc --podglad -o kb3w.png
```

## Ujęcia
- `calosc` – dwa kubki na blacie, aparat nisko (11°), 70 mm, f/4; ucho kubka głównego po prawej.
- `detal` – górna część kubka z nadrukiem i krawędzią, 100 mm, odbicie softboxu na szkliwie tuż obok znaku.

## Czas renderu
Pomiar: 1600×1067, 160 próbek, Cycles CPU 32 wątki (serwer współdzielony): całość 267 s, detal 392 s.

## Zasoby
- Blat: Poly Haven `washed_grey_oak_veneer` (preset `dab-jasny`), ściana: Poly Haven `white_plaster_02` (preset `tynk`) – CC0.
- HDRI: Poly Haven `studio_small_08` – CC0.
- Geometria kubka i ucha modelowana w scenie (profil toczony, ucho po krzywej Béziera).

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
