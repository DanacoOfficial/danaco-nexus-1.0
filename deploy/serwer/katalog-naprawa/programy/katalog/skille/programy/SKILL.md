---
name: programy
description: programy — wykaz programów serwera Danaco z opisami, czytany wprost z rejestru programów w chwili pytania. Sięgaj po ten skill, zanim powiesz, że na serwerze czegoś nie ma, zanim zainstalujesz własny odpowiednik programu, gdy trzeba dobrać program do zadania (zamiana formatu, obróbka obrazu, testy, SEO), poznać ścieżkę, sposób wywołania i instrukcję (skill) konkretnego programu albo przejrzeć jeden dział (kod, web, grafika, dane…) lub zasoby (modele, kroje, ikony, 3D, dźwięki).
---

# programy na serwerze Nexusa

## Do czego służy i kiedy sięgać

`programy` odpowiada na pytanie „czym to zrobić na tym serwerze”. Czyta rejestr programów
(`/danaco/programy/katalog/rejestr/*.json`) i indeks skilli (`/danaco/programy/katalog/skille/indeks.json`)
w chwili wywołania, więc opis, ścieżka i wywołanie zawsze zgadzają się z tym, co jest na dysku —
wpis, którego programu nie ma na dysku, w ogóle się nie pokazuje.

Typowe sytuacje:

- zadanie wymaga narzędzia, którego nazwy nie znasz — `programy <temat>`,
- znasz nazwę i potrzebujesz ścieżki, wywołania albo instrukcji — `programy -p <nazwa>`,
- chcesz zobaczyć wszystko z jednej dziedziny — `programy -d <dział>`,
- potrzebny jest zasób, a nie program (model AI, krój pisma, ikony, tekstury, dźwięki) — `programy -z`.

Zasada serwera: nie instaluj własnych odpowiedników programów, które już są. Najpierw `programy <temat>`;
dopiero gdy nic nie pasuje, sięgnij po jednorazowe `uvx` (skill `uvx`) albo zgłoś dodanie programu.

## Uruchamianie

Polecenie leży w `/danaco/programy/bin` i jest w PATH, więc wywołuje się je po nazwie.

| Wywołanie | Wynik |
|---|---|
| `programy` | liczba programów i działy z liczbą programów w każdym |
| `programy <fraza>` | programy, których nazwa, opis albo „kiedy używać” zawiera frazę — a gdy całej frazy nie ma nigdzie, wpisy zawierające wszystkie jej słowa |
| `programy -p <nazwa>` | pełny wpis: ścieżka, dział, do czego, kiedy używać, kiedy nie, wywołanie, plik instrukcji (skill) |
| `programy -d <dział>` | programy jednego działu: `kod`, `web`, `tresci`, `seo`, `grafika`, `testy`, `bezpieczenstwo`, `dane`, `devops`, `inne` |
| `programy -z` | katalogi zasobów (modele, kroje, web, 3D, grafika, dźwięki, reguły, środowiska Pythona) z opisem |
| `programy -h` | pomoc |

Przykłady (wynik z serwera):

```
$ programy zamiana pdf
pandoc                       Konwertuje dokumenty miedzy formatami.
potrace                      Zamiana czarno-bialej bitmapy na wektor (SVG, EPS, PDF).

$ programy -p pandoc
polecenie:     pandoc
ścieżka:       /danaco/programy/dokumenty/pandoc/program/bin/pandoc
dział:         Inne
do czego:      Konwertuje dokumenty miedzy formatami.
kiedy używać:  zamiana Markdown na PDF, DOCX lub HTML
wywołanie:     pandoc plik.md -o plik.pdf
instrukcja:    /danaco/programy/katalog/skille/pandoc/SKILL.md
```

Wiersz `instrukcja:` wskazuje skill programu — przeczytaj go przed pierwszym użyciem programu w zadaniu.
Program bez skilla nie ma tego wiersza.

Nazwa wielowyrazowa działa z cudzysłowem i bez niego: `programy -p python 3.12 / 3.13`. Wielkość liter
i polskie znaki nie mają znaczenia przy szukaniu (`laczenie` znajduje „Łączenie”).

## Kody wyjścia

- `0` — są wyniki,
- `1` — nie ma programu, działu albo trafień; na standardowe wyjście błędów idą podpowiedzi
  (podobne nazwy przy literówce: `programy -p pandok` podpowiada `pandoc`),
- `2` — brak argumentu po `-p` albo `-d`.

## PATH i opisy w powłoce

- Powłoka logowania dostaje PATH programów z bloku „programy serwera danaco” w `~/.profile` konta —
  w tym samym bloku jest indeks poleceń według katalogu, w którym powłoka je znajdzie.
- Powłoka bez logowania wczytuje ten sam PATH z `/danaco/programy/katalog/sciezki.sh`.
- Blok w `~/.profile` i `sciezki.sh` buduje `/danaco/programy/katalog/zbuduj_indeks.py` (uruchamiany
  jako root po zmianie rejestru); `programy` nie wymaga przebudowy — czyta rejestr za każdym razem.

## Pułapki

1. **Szukanie jest po fragmencie tekstu, nie po znaczeniu.** Odmiana słów ma znaczenie: „konwersja” nie
   znajdzie „Konwertuje”. Przy braku wyników skróć słowo do rdzenia (`programy konwert`) albo przejrzyj
   dział (`programy -d dane`).
2. **Za dużo trafień przy krótkim słowie** (`programy pdf`) — dodaj drugie słowo (`programy pdf podpis`),
   wtedy zostają wpisy zawierające oba.
3. **Zasoby nie są programami** — modele, kroje i ikony nie mają wpisów w rejestrze; ich katalogi podaje
   `programy -z`, a szukanie w samych zasobach robi `danaco-zasoby szukaj`.
