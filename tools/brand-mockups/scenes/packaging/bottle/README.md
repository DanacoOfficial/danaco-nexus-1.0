<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           tools/brand-mockups/scenes/packaging/bottle/README.md -->
<!-- Responsibility:   Opisuje scenę bottle generatora makiet. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.1.0 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Scena bottle

Szklana butelka (bordoska 750 ml na wino albo 500 ml na oliwę) z płynem w środku, zamknięciem i papierową etykietą owiniętą na cylindrze (grubość papieru 0,18 mm, UV bez rozciągania). Szkło ma grubość ścianki i wypchnięte dno, barwa szkła i płynu pochodzi z absorpcji objętościowej; cienie szkła i płynu są przepuszczalne i barwione (bez kaustyk). Druga butelka w tle, podświetlona ściana za szkłem, dwa pionowe softboxy widoczne tylko w odbiciach.

## Opcje
- `--etykieta` – grafika całej etykiety 90 × 110 mm (szer. × wys., na przykład 1800 × 2200 px); środek etykiety do kamery.
- `--typ wino|oliwa` – kształt butelki.
- `--szklo zielone|oliwkowe|brazowe|bezbarwne|flint-niebieskie|#RRGGBB` – barwa szkła (domyślnie: wino zielone, oliwa bezbarwne).
- `--plyn czerwone-wino|biale-wino|oliwa|brak|#RRGGBB` – płyn w butelce.
- `--zamkniecie kapsel|korek|zakretka`, `--kolor-zamkniecia` – zamknięcie (domyślnie: wino kapsel, oliwa zakrętka).
- `--papier` – podłoże etykiety (domyślnie `bawelniany`, czerpany papier winiarski).
- `--rozmiar-logo` – szerokość znaku jako część szerokości etykiety (przy `--logo`, domyślnie 0,5).
- `--drugi tak|nie`, `--sciana <powierzchnia>|brak|#RRGGBB`.
- Wykończenie etykiety: `--folia`, `--tloczenie`, `--lakier` (`auto` = pod znakiem z `--logo`), `--wykonczenie`.
- Wspólne opcje: README główne.

## Przykład
```
mockup bottle --logo tools/brand-mockups/examples/inputs/mark-white-2048.png --kolor '#15131A' --folia auto --tloczenie auto --rozmiar-logo 0.3 --ujecie oba -o butelka.png
mockup bottle --typ oliwa --logo tools/brand-mockups/examples/inputs/logo-vertical-on-light-2048.png --kolor '#FBF9F7' --ujecie calosc --podglad -o bt4o.png
```

## Ujęcia
- `calosc` – dwie butelki na blacie, 85 mm, f/5,6, aparat na wysokości etykiety.
- `detal` – etykieta z bliska z górną krawędzią i szkłem nad nią, 100 mm (folia i tłoczenie pod światłem bocznym).

## Czas renderu
Pomiar: 1600×1067, 160 próbek, Cycles CPU 32 wątki (serwer współdzielony): całość 205 s, detal 177 s.
Szkło z płynem (transmisja 12 odbić) liczy się ok. 2–3 razy dłużej niż sceny papierowe.

## Zasoby
- Blat: Poly Haven `walnut_veneer` (preset `orzech`) – CC0; ściana: kolor jednolity.
- HDRI: Poly Haven `studio_small_08` – CC0.
- Butelka, płyn, kapsel/korek/zakrętka i etykieta modelowane w scenie (profile toczone); model `wine_bottles_01` nie jest używany (ma cudze etykiety).

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
