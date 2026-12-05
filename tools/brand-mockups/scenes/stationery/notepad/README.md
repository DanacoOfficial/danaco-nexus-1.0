<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           tools/brand-mockups/scenes/stationery/notepad/README.md -->
<!-- Responsibility:   Opisuje scenę notepad generatora makiet. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.1.0 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Scena notepad

Notes A5 w twardej oprawie (okładka 152×214 mm, tektura 2,4 mm, blok 146×208×11 mm) z zaokrąglonymi rogami, pionową gumką zamykającą z połyskiem i splotem, tasiemką zakładki wychodzącą spod bloku i blokiem kartek widocznym z boku. Domyślnie dwa notesy w stosie: górny w kolorze `--kolor`, dolny w kolorze `--kolor-drugiego` (z gumką w kolorze okładki górnego). Wykończenie okładki przez wspólne opcje: `--wykonczenie` (domyślnie softtouch), `--tloczenie auto --tloczenie-typ wklesle`, `--folia auto`, `--lakier auto`.

## Opcje
- `--okladka` – grafika przedniej okładki 152:214 (na przykład 1520×2140 px); bez niej skład z `--logo` + `--kolor` (znak na środku).
- `--kolor-gumki` – kolor gumki (#RRGGBB) albo `brak`; domyślnie Iris #7B5CFF.
- `--zakladka` – kolor tasiemki zakładki (#RRGGBB) albo `brak`.
- `--kolor-kartek` – kolor bloku kartek (domyślnie #F3EEE4).
- `--drugi tak|nie` – drugi notes pod spodem.
- `--kolor-drugiego` – kolor okładki drugiego notesu przy składzie z `--logo` (domyślnie #7B5CFF).
- `--kat` – nachylenie kamery od pionu w ujęciu całości.
- Wspólne opcje (grafika, wykończenia, blat, światło, render): zobacz README główne biblioteki.

Znak `mark-white` na ciemnej okładce daje nadruk biały z tłoczeniem wklęsłym; `mark-dark` na okładce Night daje tłoczenie „na ślepo” (sam relief).

## Przykład
```
mockup notepad --logo tools/brand-mockups/examples/inputs/mark-white-2048.png --tloczenie auto --tloczenie-typ wklesle --ujecie oba -o notes.png
```
(`mockup notepad --logo mark-white-2048.png --tloczenie auto --tloczenie-typ wklesle --ujecie oba -o notepad.png`)

## Ujęcia
- `calosc` – stos dwóch notesów na blacie z góry pod kątem 38°: okładka, gumka, blok kartek, zakładka.
- `detal` – znak z tłoczeniem na okładce softtouch pod niskim kątem, gumka i krawędź okładki.

## Czas renderu
Pomiar: 1600×1067, 160 próbek, Cycles CPU 32 wątki (serwer współdzielony): całość 108 s, detal 141 s (obciążenie serwera ~30)

## Zasoby
- Blat: Poly Haven `white_oak_veneer` (preset `dab`), CC0.
- HDRI: Poly Haven `studio_small_08`, CC0.
- Materiały okładki, kartek, gumki i satyny – proceduralne (Principled BSDF).

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
