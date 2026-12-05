<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           tools/brand-mockups/scenes/merchandise/sticker/README.md -->
<!-- Responsibility:   Opisuje scenę sticker generatora makiet. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.1.0 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Scena sticker

Naklejki winylowe wycięte po obrysie znaku (die-cut): obrys z kanału alfa `--logo` poszerzony o `--margines` mm (odległość euklidesowa, zaokrąglone narożniki), otwory wewnątrz wypełnione, bliskie części znaku połączone w jeden kształt, gładki kontur z potrace. Winyl z połyskiem, biała krawędź i matowy spód z klejem; jedna naklejka ma odklejony, zawinięty róg. Ułożenie: naklejka na zamkniętym laptopie i dwie luzem na blacie. Wariant holo: tęczowa folia holograficzna zmieniająca barwę z kątem patrzenia.

## Opcje

Wspólne (`--logo`, `--wykonczenie`, `--folia`, `--kolor-folii`, `--tloczenie`, `--lakier`, `--blat`, `--hdri`, `--przyslona`, `--ujecie` …); opcje wspólne obsługuje biblioteka `mk.py`. Domyślnie: `--blat dab-jasny`, `--wykonczenie polysk`.

- `--logo` (wymagane) – znak z przezroczystym tłem (PNG/SVG); jasny znak na białym marginesie będzie niewidoczny – wtedy `--kolor-marginesu` ciemny albo `--kolor-folii holo`.
- `--wzory` – dodatkowe znaki na pozostałych naklejkach (1. na blacie obok, 2. na laptopie).
- `--margines` – margines wokół znaku w mm (domyślnie 3).
- `--kolor-marginesu` – kolor winylu (domyślnie `#FFFFFF`).
- `--szer-naklejki` – szerokość największej naklejki w cm (domyślnie 7).
- `--laptop` – `grafit` | `srebrny` | `brak`.
- `--odklejenie` – siła odklejenia rogu (0 = płasko, domyślnie 1).
- Holo: `--kolor-folii holo` bez `--folia` = folia pod znakiem (jak `--folia auto`); `--folia caly` = cała naklejka holograficzna.

## Przykład

```
mockup sticker --logo tools/brand-mockups/examples/inputs/monogram-2048.png --ujecie oba -o sticker.png
mockup sticker --logo tools/brand-mockups/examples/inputs/mark-white-2048.png --wzory tools/brand-mockups/examples/inputs/monogram-2048.png tools/brand-mockups/examples/inputs/logo-horizontal-on-light-2048.png --kolor-folii holo --ujecie oba -o sticker-holo.png
```

## Ujęcia

- `calosc` – laptop z naklejką i naklejki na blacie z góry pod kątem ~38°.
- `detal` – odklejony róg nisko z boku (100 mm, f/10): widać grubość winylu, białą krawędź i spód z klejem.

## Czas renderu

Pomiar: 1600×1067, 160 próbek, Cycles CPU 32 wątki (serwer współdzielony): render końcowy przerwany (proces zatrzymany na serwerze, koniec prac). Podgląd 800×533, 32 próbki: ok. 11–13 s na ujęcie.

## Zasoby

- Blat: Poly Haven `washed_grey_oak_veneer` (preset `dab-jasny`), CC0.
- HDRI: Poly Haven `studio_small_08`, CC0.
- Obrys: `potrace` (GeoJSON), triangulacja `mathutils.geometry.delaunay_2d_cdt`; laptop proceduralny.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
