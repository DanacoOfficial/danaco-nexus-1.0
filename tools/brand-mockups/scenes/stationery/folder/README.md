<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           tools/brand-mockups/scenes/stationery/folder/README.md -->
<!-- Responsibility:   Opisuje scenę folder generatora makiet. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.1.0 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Scena folder

Teczka ofertowa A4 220×310 mm z kartonu 350 g (0,5 mm) z grzbietem 4 mm: zamknięta teczka okładką do góry i obok druga, otwarta (lewa strona uniesiona o 18°), z kieszenią 105 mm na prawej stronie, dokumentami A4 w kieszeni i wizytówką wsuniętą w dwa nacięcia. Wykończenie okładki: `--wykonczenie` (domyślnie softtouch), `--folia` (maska w proporcjach okładki albo `auto`), `--kolor-folii` (domyślnie srebro), `--tloczenie`, `--lakier`. Folię oświetla blenda widoczna tylko w odbiciach, ustawiona osobno dla każdego ujęcia.

## Opcje
- `--okladka` – grafika przedniej okładki 220:310 (na przykład 1760×2480 px); bez niej skład z `--logo` + `--kolor`. Kolor tyłu i grzbietu brany z okładki, jeśli nie podano `--kolor`.
- `--wnetrze` – grafika wnętrza jako rozkład 444:310 (lewa strona, grzbiet, prawa strona).
- `--kolor-wnetrza` – kolor wnętrza i kieszeni bez `--wnetrze` (domyślnie #7B5CFF).
- `--kieszen` – osobna grafika kieszeni 218:105.
- `--dokument` – dokument A4 w kieszeni (210:297); domyślnie papier ze znakiem `--logo` (jasny znak przebarwiany na Ink).
- `--wizytowka` – wizytówka w nacięciach (85:55); domyślnie znak `--logo` na kolorze okładki.
- `--grzbiet` – szerokość grzbietu w mm (3–5).
- `--otwarcie` – kąt otwarcia drugiej teczki (180 = płasko, domyślnie 162).
- `--kat` – nachylenie kamery od pionu w ujęciu całości.
- Wspólne opcje: zobacz README główne biblioteki.

## Przykład
```
mockup folder --okladka tools/brand-mockups/examples/inputs/folder-cover.png --folia tools/brand-mockups/examples/inputs/folder-folia.png --dokument tools/brand-mockups/examples/inputs/stationery-a4.png --logo tools/brand-mockups/examples/inputs/mark-white-2048.png --ujecie oba -o teczka.png
```
(`mockup folder --okladka folder-cover.png --folia folder-folia.png --dokument stationery-a4.png --logo mark-white-2048.png --ujecie oba -o folder.png`; wykończenie softtouch i folia srebrna są domyślne)

## Ujęcia
- `calosc` – teczka zamknięta i otwarta obok (uniesiona okładka rzuca cień na zamkniętą), z góry pod kątem 34°.
- `detal` – znak w folii na okładce softtouch pod niskim kątem, z refleksem blendy.

## Czas renderu
Pomiar: 1600×1067, 160 próbek, Cycles CPU 32 wątki (serwer współdzielony): całość 107 s, detal 139 s (obciążenie serwera ~30)

## Zasoby
- Blat: Poly Haven `brushed_concrete` (preset `beton`), CC0.
- HDRI: Poly Haven `studio_small_08`, CC0.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
