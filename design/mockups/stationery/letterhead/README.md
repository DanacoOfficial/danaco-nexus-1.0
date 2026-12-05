# papier-firmowy

Papier firmowy A4 na biurku: arkusz z listem leży na drugim arkuszu, prawy dolny róg lekko uniesiony, papier delikatnie faluje. Opcjonalnie obok wizytówka. Dobrze wygląda z cieniem okna (`--cien okno`).

## Opcje

- `--arkusz` — grafika arkusza A4 pionowo (proporcje 210:297, np. 2480×3508 px przy 300 dpi). Bez niej znak z `--logo` trafia w lewy górny róg arkusza w kolorze `--kolor`.
- `--drugi` — grafika drugiego arkusza (domyślnie ta sama), `--wizytowka` — grafika wizytówki 85:55 położonej obok.
- `--papier` — podłoże (domyślnie `papier-offset`, niepowlekany), `--kat` — nachylenie kamery od pionu (domyślnie 30°).
- wspólne: `--folia`, `--tloczenie`, `--lakier`, `--wykonczenie`, `--blat` (domyślnie `dab-jasny`), `--cien`, `--przyslona`, `--ujecie` — opis w README głównym.

## Przykład

```bash
W=/danaco-nexus/danaco-programs/zasoby/sceny-mockupow/przyklady/wejscia
mockup papier-firmowy --arkusz $W/papier-a4.png --cien okno --ujecie oba -o papier-firmowy.png
```

## Ujęcia

- `calosc` — oba arkusze z góry pod kątem 30°, obiektyw 50 mm.
- `detal` — nagłówek ze znakiem z bliska (90 mm, f/2,8–4), reszta listu w nieostrości.

## Czas renderu

28.09.2026, 1600×1067, 160 próbek, Cycles CPU 32 wątki (serwer współdzielony): całość 89 s, detal 115 s.

## Zasoby

Blat: Poly Haven `washed_grey_oak_veneer` (CC0); HDRI `studio_small_08` (CC0).
