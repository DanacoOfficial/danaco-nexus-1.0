<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           tools/brand-mockups/scenes/merchandise/badge/README.md -->
<!-- Responsibility:   Opisuje scenę badge generatora makiet. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.1.0 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Scena badge

Identyfikator na smyczy ułożony na blacie: karta PVC 54×86 mm (CR80, grubość 0,76 mm, zaokrąglone rogi, rdzeń widoczny na krawędzi, satynowy połysk) z wyciętym otworem 13×3 mm, metalowy karabińczyk z obrotową tuleją i oczkiem, zacisk łączący oba końce taśmy oraz smycz tekstylna 20 mm z powtarzanym nadrukiem, ułożona w naturalną pętlę ze skrętem o 180°. Opcjonalnie przezroczyste etui ze zgrzewem.

## Opcje

Wspólne (`--logo`, `--kolor`, `--wykonczenie`, `--folia`, `--tloczenie`, `--lakier`, `--blat`, `--hdri`, `--przyslona`, `--ujecie` …); opcje wspólne obsługuje biblioteka `mk.py`. Domyślnie: `--blat dab-jasny`, `--wykonczenie satyna`, `--kolor '#FBF9F7'`.

- `--karta` – grafika karty w proporcjach 54:86 (pionowo, na przykład 648×1032 px); górne ~7 mm zostaw na otwór. Bez niej karta składana z `--logo` na tle `--kolor`.
- `--kolor-smyczy` – kolor taśmy (domyślnie `#15131A`).
- `--smycz-nadruk` – motyw nadruku smyczy (PNG z przezroczystością, na przykład logo poziome) powtarzany wzdłuż taśmy; domyślnie `--logo`.
- `--kolor-nadruku` – przebarwienie motywu na jeden kolor.
- `--odstep` – odstęp między motywami (mm, domyślnie 30).
- `--metal` – `chrom` | `czarny` | `mosiadz` (karabińczyk i zacisk).
- `--etui` – przezroczyste etui PVC na kartę.
- `--obrot` – obrót całego układu na blacie (stopnie, domyślnie −48).
- `--kat` – nachylenie kamery od pionu w ujęciu całości (domyślnie 34°).

## Przykład

```
mockup badge --karta tools/brand-mockups/examples/inputs/badge.png --smycz-nadruk tools/brand-mockups/examples/inputs/logo-horizontal-mono-white-2048.png --ujecie oba -o badge.png
mockup badge --logo tools/brand-mockups/examples/inputs/mark-dark-2048.png --kolor-smyczy '#7B5CFF' --etui --ujecie oba -o badge-etui.png
```

## Ujęcia

- `calosc` – karta i początek pętli smyczy z góry pod kątem 34°, pętla wychodzi poza kadr.
- `detal` – otwór, karabińczyk i krawędź karty z bliska (100 mm, nisko, f/6,4) – widać grubość PVC i ścianki otworu.

## Czas renderu

Pomiar: 1600×1067, 160 próbek, Cycles CPU 32 wątki (serwer współdzielony): całość 149 s, detal 179 s.

## Zasoby

- Blat: Poly Haven `washed_grey_oak_veneer` (preset `dab-jasny`), CC0.
- HDRI: Poly Haven `studio_small_08`, CC0.
- Geometria (karta, karabińczyk, zacisk, taśma) i materiały taśmy – proceduralne w `scene.py`.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
