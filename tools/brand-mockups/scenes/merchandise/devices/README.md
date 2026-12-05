<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           tools/brand-mockups/scenes/merchandise/devices/README.md -->
<!-- Responsibility:   Opisuje scenę devices generatora makiet. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.1.0 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Scena devices

Laptop 14" (16:10) i telefon na biurku: aluminiowe obudowy z zaokrągleniami i piaskowaną fakturą, klawiatura w czarnej studni, gładzik, zawias, klapa otwarta pod zadanym kątem, ekran z ramką; telefon jako zaokrąglony prostopadłościan z ramą, szybą, wyspą dynamiczną i przyciskami (albo tyłem z wyspą aparatu). Ekrany świecą obrazem pod szybą, która odbija otoczenie. W tle ściana, roślina i kubek (oszczędnie, dla skali).

## Opcje

Wspólne (`--logo`, `--kolor`, `--blat`, `--hdri`, `--przyslona`, `--ujecie` …); opcje wspólne obsługuje biblioteka `mk.py`. Domyślnie: `--blat dab`, `--hdri photo_studio_loft_hall`, `--kolor '#0D0F17'`.

- `--ekran` – obraz ekranu laptopa (16:10, na przykład 2880×1800 px). Bez niego: tapeta `--kolor` ze znakiem `--logo`.
- `--ekran-telefonu` – obraz ekranu telefonu (na przykład 390×844 pt = 780×1688 px). Bez niego: tapeta ze znakiem.
- `--obudowa` – `srebrny` | `grafit` (laptop, telefon, kolor kubka).
- `--jasnosc-ekranu` – mnożnik jasności ekranów (domyślnie 1.0).
- `--otwarcie` – kąt otwarcia klapy (stopnie, domyślnie 108).
- `--telefon` – `przodem` (ekran) | `tylem` (plecy z wyspą aparatu).
- `--rekwizyty` – `tak` | `nie` (roślina i kubek).
- `--sciana` – powierzchnia ściany w tle (jak `--blat`), `studio` albo `brak`.

## Przykład

```
mockup devices --ekran tools/brand-mockups/examples/inputs/screen-laptop.png --ekran-telefonu tools/brand-mockups/examples/inputs/screen-phone.png --ujecie oba -o devices.png
mockup devices --logo tools/brand-mockups/examples/inputs/mark-white-2048.png --obudowa grafit --blat ciemne-drewno --ujecie oba -o devices-grafit.png
```

## Ujęcia

- `calosc` – biurko z przodu z prawej, 24° nad blatem: laptop, telefon, roślina i kubek.
- `detal` – telefon z bliska (85 mm, nisko), laptop rozmyty w tle.

## Czas renderu

Pomiar: 1600×1067, 160 próbek, Cycles CPU 32 wątki (serwer współdzielony): całość 260 s, detal 242 s.

## Zasoby

- Blat: Poly Haven `white_oak_veneer` (preset `dab`), ściana: `white_plaster_02` (preset `tynk`), CC0.
- Model: Poly Haven `potted_plant_02` (skalowany do 36 cm), CC0.
- HDRI: Poly Haven `photo_studio_loft_hall`, CC0.
- Laptop, telefon i kubek – geometria proceduralna w `scene.py`.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
