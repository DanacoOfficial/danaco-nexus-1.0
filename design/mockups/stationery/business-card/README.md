# wizytowka

Wizytówka 85×55 mm na blacie: karta przodem na wierzchu, karta tyłem obok i stosik siedmiu kart z widoczną grubością papieru. Obsługuje folię metaliczną (także holograficzną), tłoczenie wypukłe i wklęsłe, lakier wybiórczy UV, barwione krawędzie oraz gotową mapę normalnych (zgodność z pierwszą wersją sceny).

## Opcje

- `--front`, `--tyl` — grafika stron w proporcjach 85:55 (np. 1700×1100 px). Bez nich grafika składa się z `--logo` na `--kolor` (przód) i `--kolor-tyl` (tył, znak `--logo-tyl`).
- `--normal` — mapa normalnych tłoczenia zgodna z `--front` (np. `deepbump maska-rgb.png normal.png color_to_normals`).
- `--papier` — podłoże: `papier`, `papier-offset`, `karton`, `kraft`, `bawelniany`, `plastik`.
- `--grubosc` — grubość karty w mm (domyślnie 0,45), `--kolor-krawedzi` — barwienie krawędzi.
- `--kat` — nachylenie kamery od pionu w ujęciu całości (domyślnie 38°).
- wspólne: `--folia`, `--kolor-folii`, `--tloczenie`, `--tloczenie-typ`, `--lakier`, `--wykonczenie`, `--blat`, `--hdri`, `--cien`, `--przyslona`, `--ujecie` — opis w README głównym.

## Przykład

```bash
W=/danaco-nexus/danaco-programs/zasoby/sceny-mockupow/przyklady/wejscia
mockup wizytowka --logo $W/mark-white-2048.png --kolor '#15131A' --logo-tyl $W/logo-vertical-on-light-2048.png \
       --folia auto --kolor-folii zloto --tloczenie auto --wykonczenie softtouch --ujecie oba -o wizytowka.png
```

## Ujęcia

- `calosc` — trzy elementy z góry pod kątem `--kat`, obiektyw 55 mm, ostrość na karcie przodem.
- `detal` — makro 100 mm na znak pod kątem 42°, płytka głębia ostrości.

## Czas renderu

28.09.2026, 1600×1067, 160 próbek, Cycles CPU 32 wątki (serwer współdzielony): całość 51 s, detal 44 s.

## Zasoby

Blat: Poly Haven `brushed_concrete` (CC0); HDRI `studio_small_08` (CC0).
