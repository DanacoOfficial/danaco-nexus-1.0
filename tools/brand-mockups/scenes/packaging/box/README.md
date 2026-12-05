<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           tools/brand-mockups/scenes/packaging/box/README.md -->
<!-- Responsibility:   Opisuje scenę box generatora makiet. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.1.0 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Scena box

Składane pudełko produktowe typu tuck-end (domyślnie 80 × 80 × 160 mm) z kartonu 0,5 mm: rękaw z bigowanymi, zaokrąglonymi zagięciami, cięte krawędzie pokazują surowy karton, wnętrze ma kolor spodu kartonu. Jedno pudełko stoi zamknięte, drugie ma otwarte wieczko z językiem i rozchylone klapki przeciwpyłowe (albo leży na boku). Grafika każdej ściany osobno, wykończenie druku z biblioteki wspólnej (mat, satyna, połysk, softtouch, folia, tłoczenie, lakier wybiórczy).

## Opcje
- `--przod` – przód (szer. : wys., na przykład 1000 × 2000 px), `--bok` – boki (głęb. : wys.), `--gora` – wieczko (szer. : głęb.; góra grafiki przy zawiasie, czyli z tyłu), `--tyl` – tył (domyślnie `--bok`).
- `--wymiary 80x80x160` – szer. × głęb. × wys. w mm.
- `--rozmiar-logo` – szerokość znaku na przodzie przy `--logo` (część szerokości, domyślnie 0,46).
- `--kolor-kartonu` – surowy karton na krawędziach cięcia; `--kolor-wnetrza` – spód kartonu.
- `--drugie otwarte|lezace|brak` – drugie pudełko.
- `--folia/--tloczenie/--lakier auto` działają pod znakiem przodu i wieczka (przy `--logo`); przy `--przod` maska z pliku w proporcjach przodu.
- Wspólne opcje: README główne.

## Przykład
```
mockup box --logo tools/brand-mockups/examples/inputs/mark-white-2048.png --kolor '#15131A' --folia auto --ujecie oba -o pudelko.png
mockup box --logo tools/brand-mockups/examples/inputs/logo-vertical-on-light-2048.png --kolor '#FBF9F7' --kolor-tla '#8E8A85' --wykonczenie polysk --drugie lezace --ujecie calosc --podglad -o pd5l.png
```

## Ujęcia
- `calosc` – dwa pudełka na tle studyjnym (cyklorama), 60 mm, f/5,6.
- `detal` – górny narożnik przodu: folia pod znakiem, faktura softtouch, grubość kartonu na krawędzi wieczka, 100 mm.

## Czas renderu
Pomiar: 1600×1067, 160 próbek, Cycles CPU 32 wątki (serwer współdzielony): całość 64 s, detal 137 s.

## Zasoby
- Tło studyjne (`--blat studio`, `--kolor-tla`); HDRI Poly Haven `studio_small_08` – CC0.
- Geometria pudełka modelowana w scenie; bez tekstur zewnętrznych.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
