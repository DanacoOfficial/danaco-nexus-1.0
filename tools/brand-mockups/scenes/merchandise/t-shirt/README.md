<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           tools/brand-mockups/scenes/merchandise/t-shirt/README.md -->
<!-- Responsibility:   Opisuje scenę t-shirt generatora makiet. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.1.0 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Scena t-shirt

Koszulka (t-shirt, rozmiar M: 52 cm w klatce, 72 cm długości) ułożona płasko na blacie (flat lay). Sylwetka z krzywej obrysu, siatka z triangulacji Delaunaya z gęstym wnętrzem, puchnięcie przy krawędziach, fałdy (grzbiety i doliny) oraz zagłębienie dekoltu, przez które widać tył z metką. Łamówka kolnierza jako osobna taśma z prążkiem 1×1 i ściegiem, szwy wszycia rękawów i podwójne ściegi podłożeń (rękawy, dół) jako mapa wysokości. Nadruk na piersi sitodrukiem (półmatowa farba, faktura dzianiny przebija, podąża za fałdami) albo haftem (wypukły, skośne nitki satynowe, połysk).

## Opcje

Wspólne (`--logo`, `--blat`, `--hdri`, `--przyslona`, `--ujecie` …); opcje wspólne obsługuje biblioteka `mk.py`. Domyślnie: `--blat tynk`, `--przyslona 5.6`.

- `--nadruk` – grafika na piersi (PNG z przezroczystością, dowolne proporcje); domyślnie `--logo`.
- `--kolor-koszulki` – kolor dzianiny (domyślnie `#1D1B22`).
- `--dzianina` – `cotton_jersey` | `jersey_melange` (Poly Haven) | `proceduralna`.
- `--technika` – `sitodruk` | `haft`.
- `--szer-nadruku` – szerokość nadruku w cm (domyślnie 24; wysokość z proporcji, maks. 30 cm).
- `--wys-nadruku` – położenie nadruku: odległość od kolnierza w cm (domyślnie 11).
- `--metka` – `tak` | `nie` (metka tkana z tyłu przy kolnierzu, ze znakiem z `--logo`).
- `--kat` – odchylenie kamery od pionu w ujęciu całości (domyślnie 6°).

## Przykład

```
mockup t-shirt --nadruk tools/brand-mockups/examples/inputs/logo-vertical-on-dark-2048.png --ujecie oba -o t-shirt.png
mockup t-shirt --logo tools/brand-mockups/examples/inputs/monogram-2048.png --kolor-koszulki '#FBF9F7' --technika haft --dzianina jersey_melange --szer-nadruku 10 --ujecie oba -o t-shirt-haft.png
```

## Ujęcia

- `calosc` – flat lay prawie z góry (6° od pionu), światło skośne wydobywa fałdy.
- `detal` – nadruk z bliska (100 mm, 36° nad tkaniną) z widoczną fakturą dzianiny i fałdem przechodzącym przez nadruk.

## Czas renderu

Pomiar: 1600×1067, 160 próbek, Cycles CPU 32 wątki (serwer współdzielony): render końcowy przerwany (proces zatrzymany na serwerze, koniec prac). Podgląd 800×533, 32 próbki: ok. 11–13 s na ujęcie.

## Zasoby

- Dzianina: Poly Haven `cotton_jersey`, `jersey_melange` (1k), CC0.
- Blat: Poly Haven `white_plaster_02` (preset `tynk`), CC0.
- HDRI: Poly Haven `studio_small_08`, CC0.

Ograniczenia: tylko flat lay (bez wieszaka); haft to relief przez mapę wysokości (bez przemieszczenia geometrii), nitki w jednym kierunku.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
