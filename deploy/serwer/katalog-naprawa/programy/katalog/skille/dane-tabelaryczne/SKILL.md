---
name: dane-tabelaryczne
description: Cztery narzędzia wiersza poleceń do danych tabelarycznych i tekstowych ze środowiska Pythona – frictionless (opis, walidacja, wyciąganie i konwersja CSV, JSON, Excel), petl (przekształcenia tabel wyrażeniem Pythona z funkcjami fromcsv, cut, convert, look), tabulate (ładne tabele tekstowe, Markdown i HTML z CSV lub kolumn) oraz chardetect (rozpoznanie kodowania znaków pliku). Sięgaj po ten skill, gdy trzeba szybko obejrzeć, oczyścić, zwalidować albo sformatować tabelę bez pisania osobnego skryptu, albo gdy plik ma nieznane kodowanie.
license: frictionless – MIT; petl – MIT; tabulate – MIT; chardet (chardetect) – 0BSD. Bez ograniczeń użycia komercyjnego.
---

# dane-tabelaryczne – frictionless, petl, tabulate, chardetect

## 1. Do czego służy i kiedy sięgać

Cztery polecenia z `/danaco/programy/dzwiek/glos/srodowisko/bin/` (katalog w `PATH`). Do metadanych zgodnych ze standardem W3C służy skill `csvw`, do zapytań SQL na plikach – `duckdb` i `qsv`, do kodowania nazw domen i innych drobiazgów – `dane-narzedzia-python`.

| Polecenie | Wersja | Do czego |
|---|---|---|
| `frictionless` | 5.19 | `describe`, `validate`, `extract`, `convert`, `list`, `index`, `query`, `explore` (Visidata), `script`, `publish` na źródłach tabelarycznych |
| `petl` | 1.7 | wyrażenie Pythona (`eval`) z zaimportowanymi funkcjami petl |
| `tabulate` | 0.10 | wydruk tabeli w wybranym formacie z pliku lub standardowego wejścia |
| `chardetect` | chardet 7.6 | kodowanie znaków plików wraz z pewnością rozpoznania |

## 2. Przepisy przetestowane na serwerze

Plik `ludzie.csv` (`id,imie,wiek`, trzy wiersze):

- **frictionless describe**: `frictionless describe ludzie.csv` – tabela zasobu `ludzie` z typami `integer`, `string`, `integer`. `--stats` dodaje liczbę wierszy i sumy kontrolne, a wynik w YAML lub JSON zapisuje się przekierowaniem albo `--yaml`/`--json`.
- **frictionless validate**: `frictionless validate ludzie.csv` → status `VALID`. Walidacja bez schematu sprawdza tylko strukturę (nagłówek, komórki, długości wierszy); reguły wartości (np. wiek ≥ 0) wymagają schematu z ograniczeniami – plik z wiekiem `-5` bez schematu też jest `VALID`.
- **frictionless extract i convert**: `extract` wypisuje wiersze w tabeli, `frictionless convert ludzie.csv --to-path ludzie.json` zapisuje inny format („Succesefully converted to ludzie.json” – pisownia komunikatu jest taka w programie).
- **petl**: `petl "look(fromcsv('ludzie.csv'))"` drukuje tabelę (wartości jako teksty w apostrofach); `petl "look(cut(fromcsv('ludzie.csv'), 'imie'))"` – jedna kolumna; `petl "look(convert(fromcsv('ludzie.csv'), 'wiek', int))"` – kolumna `wiek` jako liczby (wyrównane do prawej, bez apostrofów).
- **tabulate**: domyślny separator to biały znak, więc CSV wymaga `-s ','`: `tabulate -s , -1 -f pipe ludzie.csv` (`-1` – pierwszy wiersz jako nagłówek) daje tabelę Markdown z liczbami wyrównanymi do prawej; `-f html` daje `<table>`. Formaty: `plain`, `simple`, `grid`, `fancy_grid`, `pipe`, `orgtbl`, `rst`, `mediawiki`, `html`, `latex`, `latex_raw`, `latex_booktabs`, `latex_longtable`, `tsv`; `-o PLIK` zapisuje wynik.
- **chardetect**: `chardetect plik.txt` → `plik.txt: Windows-1250 with confidence 0.196…`; `--minimal` wypisuje samą nazwę kodowania, `-l` dodaje język, `-i lista` zawęża kandydatów, `-e era` ogranicza epokę kodowań.

## 3. Pułapki

- `chardetect` na krótkim pliku (kilka słów) często zgaduje źle: próbka `imię;wiek / Żółć;30` w ISO-8859-2 została uznana za `cp1258` z pewnością 0,04. Na dłuższym polskim tekście (ok. 1 kB) poprawnie rozpoznał `ISO-8859-2` i `Windows-1250`, ale z pewnością rzędu 0,2 – niska liczba nie musi oznaczać błędu. Wynik trzeba potwierdzić przez próbne odczytanie pliku w tym kodowaniu (`iconv -f KODOWANIE -t UTF-8`) i obejrzenie polskich znaków.
- `frictionless validate` bez schematu nie znajdzie błędów wartości; kod wyjścia i raport odnoszą się do struktury.
- `petl` wykonuje podane wyrażenie przez `eval` – nie wolno mu przekazywać tekstu z niezaufanego źródła.
- Wyniki `frictionless` są ozdobionymi tabelami terminalowymi; w skryptach lepiej użyć `--json`.
- Pliki wynikowe zapisuje się w katalogu projektu lub `/danaco/cache/konta/<konto>/tmp`, nie w katalogu domowym konta.
