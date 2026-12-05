# naklejka

Naklejki winylowe wycięte po obrysie znaku (die-cut): obrys z kanału alfa `--logo` poszerzony o `--margines` mm (odległość euklidesowa, zaokrąglone narożniki), otwory wewnątrz wypełnione, bliskie części znaku połączone w jeden kształt, gładki kontur z potrace. Winyl z połyskiem, biała krawędź i matowy spód z klejem; jedna naklejka ma odklejony, zawinięty róg. Ułożenie: naklejka na zamkniętym laptopie i dwie luzem na blacie. Wariant holo: tęczowa folia holograficzna zmieniająca barwę z kątem patrzenia.

## Opcje

Wspólne (`--logo`, `--wykonczenie`, `--folia`, `--kolor-folii`, `--tloczenie`, `--lakier`, `--blat`, `--hdri`, `--przyslona`, `--ujecie` …) – zob. README główne. Domyślnie: `--blat dab-jasny`, `--wykonczenie polysk`.

- `--logo` (wymagane) – znak z przezroczystym tłem (PNG/SVG); jasny znak na białym marginesie będzie niewidoczny – wtedy `--kolor-marginesu` ciemny albo `--kolor-folii holo`.
- `--wzory` – dodatkowe znaki na pozostałych naklejkach (1. na blacie obok, 2. na laptopie).
- `--margines` – margines wokół znaku w mm (domyślnie 3).
- `--kolor-marginesu` – kolor winylu (domyślnie `#FFFFFF`).
- `--szer-naklejki` – szerokość największej naklejki w cm (domyślnie 7).
- `--laptop` – `grafit` | `srebrny` | `brak`.
- `--odklejenie` – siła odklejenia rogu (0 = płasko, domyślnie 1).
- Holo: `--kolor-folii holo` bez `--folia` = folia pod znakiem (jak `--folia auto`); `--folia caly` = cała naklejka holograficzna.

## Przykład

```
mockup naklejka --logo przyklady/wejscia/monogram-2048.png --ujecie oba -o naklejka.png
mockup naklejka --logo przyklady/wejscia/mark-white-2048.png --wzory przyklady/wejscia/monogram-2048.png przyklady/wejscia/logo-horizontal-on-light-2048.png --kolor-folii holo --ujecie oba -o naklejka-holo.png
```

## Ujęcia

- `calosc` – laptop z naklejką i naklejki na blacie z góry pod kątem ~38°.
- `detal` – odklejony róg nisko z boku (100 mm, f/10): widać grubość winylu, białą krawędź i spód z klejem.

## Czas renderu

28.09.2026, 1600×1067, 160 próbek, Cycles CPU 32 wątki (serwer współdzielony): render końcowy przerwany (proces zatrzymany na serwerze, koniec prac). Podgląd 800×533, 32 próbki: ok. 11–13 s na ujęcie.

## Zasoby

- Blat: Poly Haven `washed_grey_oak_veneer` (preset `dab-jasny`), CC0.
- HDRI: Poly Haven `studio_small_08`, CC0.
- Obrys: `potrace` (GeoJSON), triangulacja `mathutils.geometry.delaunay_2d_cdt`; laptop proceduralny.
