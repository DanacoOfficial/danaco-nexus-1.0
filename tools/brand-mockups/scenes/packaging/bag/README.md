<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           tools/brand-mockups/scenes/packaging/bag/README.md -->
<!-- Responsibility:   Opisuje scenę bag generatora makiet. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.1.0 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Scena bag

Papierowa torba (domyślnie 240 × 100 × 320 mm) z fałdami bocznymi zagiętymi do środka, lekko wybrzuszonym przodem, zagięciem górnej krawędzi do wewnątrz (45 mm) i uchwytami skręcanymi (sznurek trzyżyłowy) albo płaskimi (pasek papieru), przyklejonymi od środka pod łatą wzmacniającą. Dwie torby na posadzce przy ścianie: jedna przodem, druga pod kątem z widocznym fałdem. Faktura papieru z tekstury Paper004 (ambientCG) mnoży kolor nadruku, więc farba na krafcie wygląda jak drukowana.

## Opcje
- `--nadruk` – przód torby (szer. : wys., na przykład 1500 × 2000 px dla 240 × 320 mm); `--nadruk-tyl` (domyślnie jak przód), `--nadruk-bok` (fałd, głęb. : wys.).
- `--papier-torby kraft|bialy|kolor` – papier (kolor = `--kolor`, papier barwiony w masie).
- `--uchwyty skrecane|plaskie`, `--kolor-uchwytow`.
- `--wymiary 240x100x320` – szer. × głęb. × wys. w mm.
- `--rozmiar-logo` – szerokość znaku przy `--logo` (część szerokości przodu, domyślnie 0,34).
- `--sciana <powierzchnia>|brak|#RRGGBB` – ściana w tle.
- `--folia/--tloczenie/--lakier` na nadruku przodu (`auto` pod znakiem); `--wykonczenie`.
- Wspólne opcje: README główne.

## Przykład
```
mockup bag --logo tools/brand-mockups/examples/inputs/mark-dark-2048.png --ujecie oba -o torba.png
mockup bag --logo tools/brand-mockups/examples/inputs/mark-white-2048.png --papier-torby kolor --kolor '#15131A' --uchwyty plaskie --folia auto --kolor-folii srebro --ujecie oba --podglad -o tb4.png
```

## Ujęcia
- `calosc` – dwie torby na betonowej posadzce przy ścianie, 50 mm, f/5,6.
- `detal` – znak, faktura papieru, górne zagięcie i nasady uchwytów, 100 mm.

## Czas renderu
Pomiar: 1600×1067, 160 próbek, Cycles CPU 32 wątki (serwer współdzielony): całość 223 s, detal 255 s.

## Zasoby
- Faktura papieru: ambientCG `Paper004` (kolor i normalne) – CC0.
- Posadzka: Poly Haven `brushed_concrete` (preset `beton`), ściana: Poly Haven `white_plaster_02` (preset `tynk`) – CC0.
- HDRI: Poly Haven `studio_small_08` – CC0.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
