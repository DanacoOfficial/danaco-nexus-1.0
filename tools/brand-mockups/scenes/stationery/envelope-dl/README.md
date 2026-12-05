<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           tools/brand-mockups/scenes/stationery/envelope-dl/README.md -->
<!-- Responsibility:   Opisuje scenę envelope-dl generatora makiet. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.1.0 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Scena envelope-dl

Koperta DL 110×220 mm z papieru 120 g: pierwsza leży przodem (adres, znak nadawcy), druga tyłem z otwartą klapką trójkątną (albo prostą) i zadrukowanym wnętrzem. Koperta jest złożona z warstw jak prawdziwa: przednia ścianka, tylna ścianka z wycięciem w kształcie V (klapy sklejone), klapka jako przedłużenie przedniej ścianki, zgięta łukiem ~5 mm. Koperty lekko wybrzuszone (list w środku), na wnętrzu klapki pasek kleju (gładszy, ciemniejszy).

## Opcje
- `--przod` – grafika przodu 220:110 (na przykład 1760×880 px); bez niej skład z `--logo` + `--kolor` (znak w lewym górnym rogu). Kolor papieru brany z lewej krawędzi grafiki, jeśli nie podano `--kolor`.
- `--tyl` – grafika tyłu zamkniętej koperty 220:110 (klapka u góry); bez niej kolor papieru i znak na klapce.
- `--logo-klapka` – znak na klapce przy składzie tyłu (domyślnie `--logo`, `brak` = bez znaku).
- `--wnetrze` – `wzor` (znak `--logo` powtarzany jasnym odcieniem na pełnym kolorze), `#RRGGBB`, `brak` albo obraz rozłożonej koperty 220:(110 + głębokość klapki: 68 mm trójkątna, 38 mm prosta).
- `--kolor-wnetrza` – kolor wzoru wnętrza (domyślnie #7B5CFF).
- `--klapka trojkatna|prosta` – kształt klapki (z nim zmienia się wycięcie tylnej ścianki).
- `--kat-klapki` – otwarcie klapki drugiej koperty w stopniach (0 = zamknięta, < 90 = uchylona ze znakiem na klapce, domyślnie 150).
- `--papier` – podłoże druku (domyślnie papier-offset).
- `--kat` – nachylenie kamery od pionu w ujęciu całości.
- Wspólne opcje: zobacz README główne biblioteki.

## Przykład
```
mockup envelope-dl --przod tools/brand-mockups/examples/inputs/envelope-dl.png --logo tools/brand-mockups/examples/inputs/mark-dark-2048.png --ujecie oba -o envelope-dl.png
```
(`mockup envelope-dl --przod envelope-dl.png --logo mark-dark-2048.png --ujecie oba -o envelope-dl.png`; `--logo` daje wzór wnętrza i znak na klapce)

## Ujęcia
- `calosc` – obie koperty na blacie z góry pod kątem 36°.
- `detal` – otwarta koperta od frontu, nisko: krawędź tylnej ścianki, wnętrze ze wzorem znaku, zaokrąglona krawędź klapki. Przy `--kat-klapki` < 90 – czubek uchylonej klapki ze znakiem.

## Czas renderu
Pomiar: 1600×1067, 160 próbek, Cycles CPU 32 wątki (serwer współdzielony): całość 194 s, detal 163 s (obciążenie serwera ~30)

## Zasoby
- Blat: Poly Haven `walnut_veneer` (preset `orzech`), CC0.
- HDRI: Poly Haven `studio_small_08`, CC0.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
