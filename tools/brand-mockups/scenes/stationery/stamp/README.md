<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           tools/brand-mockups/scenes/stationery/stamp/README.md -->
<!-- Responsibility:   Opisuje scenę stamp generatora makiet. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.1.0 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Scena stamp

Pieczątka stojąca na dokumencie obok swojego odcisku. Budowa: gumowa płyta z reliefem znaku (1,1 mm, z `--logo` przez potrace – od spodu naturalnie w lustrzanym odbiciu), warstwa pianki, uchwyt drewniany (klocek z zaokrąglonymi krawędziami i toczona gałka) albo akrylowy, na wierzchu etykieta z podglądem znaku. Odcisk generowany z maski znaku: postrzępiona krawędź, nierówny nacisk (gradient w losowym kierunku), słabiej odbite plamy, drobne niezadrukowane miejsca i tusz zebrany na krawędziach; tusz jest półprzezroczysty na papierze z fakturą.

## Opcje
- `--logo` (wymagane) – znak mono PNG z przezroczystością albo SVG (na przykład mark-dark-2048.png, logo-horizontal-mono-dark-2048.png).
- `--tusz` – kolor tuszu (domyślnie #34309A).
- `--nasycenie` – średnie nasycenie odcisku 0..1 (domyślnie 0,9; mniej = słabszy, nierówny odcisk).
- `--ziarno` – ziarno losowania nierówności odcisku.
- `--rozmiar` – dłuższy bok znaku na płycie w mm (domyślnie 36).
- `--dokument` – dokument A4 210:297, odcisk w miejscu podpisu; bez niego czysta kartka w kolorze `--kolor`.
- `--uchwyt drewno|akryl` – uchwyt; akryl renderuje się wolniej (szkło).
- `--drewno` – drewno uchwytu (nazwa powierzchni jak dla `--blat`, domyślnie dab).
- `--guma` – kolor gumy.
- `--polozenie stoi|lezy` – pieczątka stoi na płycie albo leży na boku gumą do kamery (widać lustrzany relief).
- `--kat` – nachylenie kamery od pionu w ujęciu całości.
- Wspólne opcje: zobacz README główne biblioteki.

Ograniczenia: kolor tuszu jest przyciemniony i kryje mocniej niż wartość `--tusz` (kompensacja AgX), więc odcień na renderze bywa bardziej niebieski/nasycony niż próbka hex; wariant `--polozenie lezy` jest sprawdzony tylko pobieżnie (pieczątka opiera się na krawędzi klocka).

## Przykład
```
mockup stamp --logo tools/brand-mockups/examples/inputs/mark-dark-2048.png --dokument tools/brand-mockups/examples/inputs/stationery-a4.png --ujecie oba -o pieczatka.png
```
(`mockup stamp --logo mark-dark-2048.png --dokument stationery-a4.png --ujecie oba -o stamp.png`)

## Ujęcia
- `calosc` – pieczątka stojąca na liście obok odcisku przy podpisie, z góry pod kątem 50°.
- `detal` – makro odcisku (ok. 55 mm kadru): ubytki tuszu, krawędzie, faktura papieru.

## Czas renderu
Pomiar: 1600×1067, 160 próbek, Cycles CPU 32 wątki (serwer współdzielony): całość 197 s, detal 276 s (obciążenie serwera ~30; przezroczysty odcisk i makro z głębią ostrości)

## Zasoby
- Blat: Poly Haven `walnut_veneer` (preset `orzech`), CC0; uchwyt: Poly Haven `white_oak_veneer` (preset `dab`), CC0.
- HDRI: Poly Haven `studio_small_08`, CC0.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
