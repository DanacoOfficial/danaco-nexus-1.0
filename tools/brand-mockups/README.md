<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           tools/brand-mockups/README.md -->
<!-- Responsibility:   Documents the brand mockup renderer. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Generator makiet identyfikacji wizualnej

| Pole | Wartość |
|---|---|
| Ścieżka dokumentu | `tools/brand-mockups/README.md` |
| Klasa dokumentu | Specyfikacja |
| Wersja | 1.1 |
| Data | 2026-12-05 |
| Status | Obowiązujący |
| Odbiorcy | projektanci identyfikacji wizualnej i zespół Danaco Nexus |

## Spis treści

1. Przeznaczenie
2. Parametry
3. Zachowanie
4. Pliki i formaty
5. Polecenia
6. Kryteria odbioru

## 1. Przeznaczenie

Generator renderuje makiety identyfikacji wizualnej Nexus (papeteria, opakowania, oznakowanie, przedmioty firmowe)
w programie Blender 5.2 z rendererem Cycles na procesorze. Każda **scena** — skrypt `scene.py` budujący od zera jeden obiekt
z otoczeniem, światłem i kamerą — przyjmuje grafikę marki i zapisuje plik PNG. Gotowe makiety leżą w
`design/mockups/brand-applications/`.

Wyłączenia: zasoby CC0 (tekstury ambientCG i Poly Haven, modele, HDRI) nie leżą w repozytorium; wskazuje je
zmienna `DANACO_NEXUS_1_PROGRAMS_DIR`.

## 2. Parametry

| Nazwa | Typ | Wartość domyślna | Zakres lub format | Skutek zmiany |
|---|---|---|---|---|
| `DANACO_NEXUS_1_BLENDER` | ścieżka | brak (wymagany do renderu) | plik wykonywalny Blendera 5.2 | inny program renderujący |
| `DANACO_NEXUS_1_MOCKUP_SCENES` | ścieżka | `tools/brand-mockups/scenes` | katalog z podkatalogami grup i scen, każda scena z plikiem `scene.py` | inny zestaw scen |
| `DANACO_NEXUS_1_PROGRAMS_DIR` | ścieżka | brak (wymagany przez `mk.py`) | katalog programów z programem `resvg` w podkatalogu `bin` i zasobami 3D | inne źródło tekstur, modeli i HDRI |
| `-o`, `--wyjscie` | ścieżka | brak (wymagany) | plik `.png` | miejsce zapisu renderu |
| `--ujecie` | wybór | wartość sceny (`scene.py`) | `calosc`, `detal`, `oba` | `oba` zapisuje `<nazwa>-calosc.png` i `<nazwa>-detal.png` |
| `--podglad` | przełącznik | wyłączony | — | połowa rozdzielczości i 32 próbki |

## 3. Zachowanie

| Warunek | Skutek |
|---|---|
| `mockup` bez argumentów albo z `--help` | lista scen z pierwszym wierszem opisu, kod 0 |
| nazwa sceny nie istnieje | komunikat „Brak sceny”, kod 2 |
| `DANACO_NEXUS_1_BLENDER` nieustawione przy renderze | komunikat z nazwą zmiennej, kod 1 |
| render zakończony zapisem pliku | wiersze `MOCKUP …` z dziennika, kod 0, dziennik usunięty |
| błąd Blendera albo brak wiersza `MOCKUP ZAPISANO` | ostatnie 25 wierszy dziennika na stderr, kod 1, dziennik zostaje w `$TMPDIR` |

## 4. Pliki i formaty

| Ścieżka w repozytorium | Rola |
|---|---|
| `tools/brand-mockups/mockup` | polecenie uruchamiające scenę w Blenderze (bash) |
| `tools/brand-mockups/mk.py` | wspólna biblioteka scen: render, otoczenie HDRI, światło, kamera, materiały druku i wykończeń (mat, satyna, połysk, softtouch, folia, tłoczenie, lakier UV), znak 3D z SVG albo PNG |
| `tools/brand-mockups/scenes/<grupa>/<scena>/scene.py` | scena; grupy: `stationery`, `packaging`, `signage`, `merchandise` |
| `tools/brand-mockups/scenes/<grupa>/<scena>/README.md` | opcje i polecenie renderu sceny |
| `tools/brand-mockups/examples/inputs/` | grafiki wejściowe marki do renderów przykładowych |
| `tools/brand-mockups/examples/commands.txt` | polecenia renderów przykładowych: wiersz = nazwa sceny i opcje, `$W` = katalog grafik wejściowych |
| `tools/brand-mockups/examples/build.sh` | render przykładów wszystkich albo wskazanych scen, czasy w pliku `render-times.log` |
| `tools/brand-mockups/test-graphics-sources/` | źródła HTML, SVG i czcionki grafik nakładanych na makiety |

Wynik: plik PNG w sRGB, rozdzielczość zależna od sceny; przy `--ujecie oba` dwa pliki z przyrostkami `-calosc` i `-detal`.

## 5. Polecenia

Katalog roboczy: korzeń repozytorium danaco-nexus-1.0.

| Polecenie | Kody wyjścia | Skutek |
|---|---|---|
| `tools/brand-mockups/mockup` | 0 | lista scen |
| `tools/brand-mockups/mockup business-card --help` | 0 | opcje sceny |
| `tools/brand-mockups/mockup cup --logo tools/brand-mockups/examples/inputs/symbol.svg --ujecie oba -o "$TMPDIR/cup.png"` |
| `tools/brand-mockups/examples/build.sh "$TMPDIR/brand-mockups-examples" cup stamp` | 0, 1 | render przykładów scen `cup` i `stamp` | 0, 1, 2 | render makiety kubka |

## 6. Kryteria odbioru

| Kryterium | Polecenie kontrolne | Wynik oczekiwany |
|---|---|---|
| lista scen | `tools/brand-mockups/mockup` | 19 scen |
| scena ładuje bibliotekę | `DANACO_NEXUS_1_BLENDER=<plik Blendera> tools/brand-mockups/mockup business-card --help` | opis opcji sceny, kod 0 |

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
