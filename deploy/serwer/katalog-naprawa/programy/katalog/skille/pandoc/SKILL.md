---
name: pandoc
description: Konwertuje dokumenty między formatami — Markdown, Word (.docx), PDF, HTML, EPUB, CSV, LaTeX, reStructuredText, ODT, PowerPoint i wiele innych — zachowując strukturę (nagłówki, listy, tabele, cytaty, kod). Użyj tego skilla ZAWSZE, gdy trzeba zamienić dokument z jednego formatu na inny (np. Markdown na PDF/docx do wysłania klientowi, docx na Markdown do dalszej edycji przez agenta, CSV na czytelną tabelę), zbudować raport/dokumentację z metadanymi (tytuł, autor, data) w jednym poleceniu, albo przetworzyć treść własnym filtrem (Lua) w trakcie konwersji. Dla samego składu PDF z pełną kontrolą typograficzną od zera (bez punktu wyjścia w innym formacie) — raczej typst bezpośrednio; dla PDF z HTML/CSS o dokładnym układzie strony — weasyprint bezpośrednio (pandoc może użyć obu jako silnika, patrz sekcja 3).
---

# pandoc — uniwersalny konwerter dokumentów

> **Aktualizacja 30.09.2026.** Polecenie `pandoc-server` usunięto z katalogu programów: binarka Pandoc 3.9 ma RTS bez wątków i serwer zrywa każde połączenie (curl: kod 56). Konwersje wołaj jako proces `pandoc`.

## 1. Do czego służy i kiedy sięgać

Pandoc czyta dokument w jednym z ~40 formatów wejściowych, buduje wewnętrzną reprezentację
struktury dokumentu (drzewo: nagłówki, akapity, listy, tabele, bloki kodu, cytaty, metadane) i
zapisuje w jednym z ~65 formatów wyjściowych. To narzędzie pierwszego wyboru w Danaco za każdym
razem, gdy treść trzeba przenieść między formatem roboczym (zwykle Markdown — łatwy do edycji
przez agenta) a formatem dostarczanym klientowi (PDF, docx) albo formatem wejściowym od klienta
(docx, html) a Markdown do dalszej obróbki.

**Mocne strony:**
- Zachowuje **strukturę**, nie tylko tekst — tabela w Markdown zostaje tabelą w docx/PDF/HTML,
  nie jednym zlepionym akapitem.
- **Wiele silników PDF do wyboru** przez `--pdf-engine` — sprawdzone na tym serwerze: `typst`
  (najszybszy, 0,18 s dla małego dokumentu), `weasyprint` (HTML/CSS→PDF, 0,37 s, dobra kontrola
  stylu przez CSS), `tectonic` (pełny silnik LaTeX, wolniejszy — 7,9 s przy pierwszym użyciu,
  ale najdokładniejsza typografia matematyczna/naukowa). Domyślny silnik (`pdflatex`) **nie jest
  zainstalowany** na tym serwerze — zawsze podawaj `--pdf-engine` jawnie (przepis 1-3).
- Filtry Lua (`pandoc-lua`, wbudowany interpreter) do programowej transformacji treści w trakcie
  konwersji, bez pisania osobnego programu (przepis 11).
- Metadane YAML na początku Markdown (tytuł, autor, data, język) trafiają do właściwych pól
  dokumentu wyjściowego (nagłówek docx, `<title>` HTML, metadane PDF) automatycznie.

**Kiedy NIE używać / czym zastąpić:**
- Skład PDF od zera z pełną kontrolą typografii (marginesy, siatka, wielostronicowe układy
  precyzyjne) — `typst` bezpośrednio jest wygodniejszy niż przepuszczanie przez Markdown.
- PDF z gotowego HTML/CSS o dokładnym, "pikselowym" układzie (np. księga znaku, ulotka) —
  `weasyprint` bezpośrednio, bez pośredniczącej konwersji przez Markdown (Markdown gubi
  drobiazgowe style CSS).
- Wyciąganie tekstu z PDF/skanów (kierunek odwrotny — PDF jako **źródło**) — `pdftotext`,
  `docling`, `tika`, `mutool` są celowane w ten kierunek; pandoc czyta PDF bardzo ograniczenie.
- Operacje na samym PDF (łączenie, dzielenie, szyfrowanie) — `qpdf`, `mutool`, `pdfcpu`.

## 2. Uruchamianie na serwerze Nexusa

### 2.1. Wersja

```
$ pandoc --version
pandoc 3.9
Features: +server +lua
```

Polecenie `pandoc` w `PATH` przez `/danaco/programy/bin` (fizycznie
`/danaco/programy/dokumenty/pandoc/program/bin/pandoc`). Towarzyszące narzędzia: `pandoc-lua` (interpreter Lua do
filtrów), `pandoc-server` (ten sam pandoc jako usługa HTTP — przydatne, gdy trzeba wykonać wiele
konwersji bez kosztu startu procesu za każdym razem, nie testowane osobno w tym skillu, bo
pojedyncze wywołania CLI już są rzędu dziesiątek-setek milisekund).

### 2.2. Silniki PDF — żaden nie jest domyślnie gotowy bez jawnego wyboru

```
pandoc dokument.md -o wynik.pdf                                    # BŁĄD: pdflatex not found
pandoc dokument.md -o wynik.pdf --pdf-engine=/danaco/programy/dokumenty/typst/program/typst      # działa
pandoc dokument.md -o wynik.pdf --pdf-engine=/danaco/programy/dokumenty/tectonic/program/tectonic  # działa
pandoc dokument.md -o wynik.pdf --pdf-engine=/danaco/programy/bin/weasyprint     # działa
```
**Zawsze podawaj `--pdf-engine` jawnie** — domyślny `pdflatex` nie jest zainstalowany na tym
serwerze (Danaco celowo nie trzyma pełnej dystrybucji TeX, ma nowocześniejsze alternatywy).
Ścieżki silników: `typst` w `/danaco/programy/dokumenty/typst/program/typst`, `tectonic` w
`/danaco/programy/dokumenty/tectonic/program/tectonic` (katalog `.../tectonic/program/` zawiera sam
plik `tectonic` — podanie samego katalogu jako `--pdf-engine` kończy się błędem pandoca „Argument of
--pdf-engine must be one of …”, bo to nie jest plik wykonywalny), `weasyprint` w
`/danaco/programy/bin/weasyprint` — wszystkie trzy też bezpośrednio w `PATH` pod własną nazwą
polecenia, więc `--pdf-engine=typst` (sama nazwa) też działa, jeśli PATH jest ustawiony jak w
`run_program`.

### 2.3. Wywołanie przez `run_program`

- `polecenie`: `"pandoc"`
- `argumenty`: np. `["dokument.md", "-o", "wynik.pdf", "--pdf-engine=typst"]`
- `pliki`/`pliki_tekstowe`: dokument źródłowy (Markdown/docx/html…) w katalogu roboczym
- `zwroc`: `["wynik.pdf"]` (albo wzorzec pasujący do formatu wyjściowego)
- Praca bez okna (pandoc nie ma GUI), tylko CPU, sieć niepotrzebna (chyba że dokument źródłowy
  odwołuje się do obrazów zdalnych przez URL — wtedy sieć przez pośrednika). Katalog danych
  użytkownika pandoc (`$HOME/.local/share/pandoc` — filtry/szablony niestandardowe) jest
  nietrwały w piaskownicy zadania, tak jak w innych programach.

## 3. Przegląd opcji istotnych w praktyce

| Flaga | Znaczenie |
|---|---|
| `-f, --from FORMAT` | format wejściowy (auto-wykrywany z rozszerzenia pliku, jeśli pominięty) |
| `-t, --to FORMAT` | format wyjściowy (auto z rozszerzenia `-o`, ale jawne `-t` bywa potrzebne przy tym samym rozszerzeniu różnych wariantów, np. `-t gfm` vs `-t markdown_strict`) |
| `-o plik` | plik wyjściowy |
| `-s, --standalone` | pełny dokument (nagłówek HTML, preambuła LaTeX) zamiast samego fragmentu treści |
| `--pdf-engine=` | patrz sekcja 2.2 |
| `--metadata klucz=wartość` | nadpisz/dodaj metadane (tytuł, autor…) z linii poleceń |
| `--lua-filter plik.lua` | filtr transformujący drzewo dokumentu w locie (przepis 11) |
| `--reference-doc plik.docx` | szablon stylów Word dla wyjścia `.docx` (własna czcionka, kolory, nagłówek firmowy) |
| `--print-default-data-file reference.docx` | wyciąga domyślny szablon referencyjny jako punkt startowy do modyfikacji |
| `--wrap=none` | wyjście Markdown bez zawijania długich linii — czytelniejsze diffy w git |
| `--toc` | automatyczny spis treści w formatach, które go wspierają (PDF, HTML, docx) |
| `--citeproc` + `--bibliography=plik.bib` | przypisy i bibliografia naukowa |
| `-t gfm` | Markdown w stylu GitHuba — czytelne tabele w formacie potokowym zamiast domyślnej siatki znaków (przepis 6) |

## 4. Przepisy (przetestowane na tym serwerze)

Testowano 28.09.2026 w katalogu tymczasowym poza repozytorium, `pandoc 3.9`, na dokumencie
Markdown z polskimi znakami, listą, tabelą, cytatem i blokiem kodu.

### Przepis 1 — Markdown → PDF przez `typst` (najszybszy)

```
pandoc dokument.md -o wynik.pdf --pdf-engine=/danaco/programy/dokumenty/typst/program/typst
```
Wynik: **0,18 s**, plik 32 KB. Domyślny wybór dla szybkich raportów/podglądów — polskie znaki
(`ąćęłńóśźż`) poprawnie w PDF bez dodatkowej konfiguracji fontów (typst ma wbudowane, szerokie
wsparcie Unicode).

### Przepis 2 — ten sam dokument przez `tectonic` (pełny LaTeX)

```
pandoc dokument.md -o wynik.pdf --pdf-engine=/danaco/programy/dokumenty/tectonic/program/tectonic
```
Wynik: **1,7 s**, plik 23 KB (sprawdzone w piaskownicy bez sieci — pakiety LaTeX potrzebne do tego
dokumentu są już w wspólnej pamięci podręcznej `/danaco/cache/tectonic`, `TECTONIC_CACHE_DIR` z
`/etc/environment`). **Pamięć podręczna tectonica jest wspólna i tylko do odczytu dla agenta** — gdy
dokument potrzebuje pakietu LaTeX, którego jeszcze nikt nie pobrał, `tectonic` w `run_program` nie
może go ani ściągnąć (sieć agenta idzie przez pośrednika, nie każdy adres), ani zapisać do
`/danaco/cache` (montowane tylko do odczytu w piaskownicy) — kończy się `LaTeX Error: File 'X' not
found` mimo poprawnej ścieżki silnika. Jeśli to się zdarzy, pobierz i skompiluj raz z konta admina
(zwykła sesja, z siecią, `TECTONIC_CACHE_DIR=/danaco/cache/tectonic pandoc … --pdf-engine=…/tectonic`),
żeby pakiet trafił do wspólnej pamięci podręcznej na przyszłość — nie da się tego zrobić z samej
piaskownicy agenta. Wybieraj ten silnik, gdy dokument ma wzory matematyczne (LaTeX math) albo gdy
klient wymaga typografii "klasycznie naukowej" — dla zwykłych raportów firmowych `typst` wystarcza,
jest szybszy i nie ma tego ograniczenia pamięci podręcznej (wbudowane fonty, żadnych pakietów do
doczytania).

### Przepis 3 — ten sam dokument przez `weasyprint` (HTML/CSS)

```
pandoc dokument.md -o wynik.pdf --pdf-engine=/danaco/programy/bin/weasyprint
```
Wynik: **0,37 s**, plik 15 KB (najmniejszy z trzech — mniej złożone osadzanie fontów niż typst
przy tym prostym dokumencie). Kilka ostrzeżeń o nieznanych właściwościach CSS w domyślnym
szablonie pandoc→HTML (`text-rendering: optimizeLegibility`, media queries) — nieszkodliwe,
WeasyPrint po prostu je ignoruje. Ten silnik ma sens, gdy chcesz **własny arkusz CSS** wpleciony
przez `--css plik.css` — daje najdokładniejszą kontrolę wyglądu spośród trzech silników.

### Przepis 4 — Markdown → docx

```
pandoc dokument.md -o wynik.docx
```
Wynik: **0,03 s**, plik 11 KB, otwiera się poprawnie w Wordzie/LibreOffice z zachowaną
strukturą (nagłówki jako style Word "Heading 1/2", tabela jako prawdziwa tabela Worda, nie
obrazek).

### Przepis 5 — docx → Markdown (odczyt dokumentu od klienta) i pułapka formatu tabel

```
pandoc wynik.docx -o odczytany.md
```
Wynik: treść poprawna, ALE tabela wychodzi w domyślnym formacie "siatki znaków" (wielowierszowe
ramki z `---`/`===`), nieczytelnym i trudnym do dalszej edycji przez agenta. **Napraw jawnym
`-t gfm`:**
```
pandoc wynik.docx -t gfm -o odczytany.md
```
Wynik: tabela jako czysta tabela potokowa Markdown (`| Kolumna A | Kolumna B |`) — **zawsze
używaj `-t gfm` (nie samego `-o plik.md`) przy odczycie docx/html do Markdown**, jeśli dokument
ma jakiekolwiek tabele, inaczej dalsza edycja przez agenta jest dużo trudniejsza.

### Przepis 6 — Markdown → HTML samodzielny ze zmienionym tytułem

```
pandoc dokument.md -o wynik.html -s --metadata title="Raport"
```
Wynik: kompletny dokument HTML (`<!DOCTYPE html>`, `<head>` z `<title>Raport</title>`, wbudowany
CSS), 8,2 KB, z zachowaną tabelą jako `<table>`. `-s` jest kluczowe — bez niego pandoc zwraca
tylko fragment `<body>` bez otoczki, co przy otwarciu bezpośrednio w przeglądarce wygląda na
niesformatowaną treść.

### Przepis 7 — Markdown → EPUB

```
pandoc dokument.md -o wynik.epub --metadata title="Raport"
```
Wynik: 6,5 KB, poprawny plik EPUB (otwiera się w czytnikach e-booków) — przydatne przy
dostarczaniu dłuższych materiałów (dokumentacja, poradnik) w formie do czytania na czytniku/
tablecie, nie tylko jako PDF/docx.

### Przepis 8 — HTML → Markdown (import gotowej tabeli HTML)

```
pandoc tabela.html -f html -t gfm -o tabela.md
```
Wynik: `<table>` z HTML zamienia się w czystą tabelę potokową Markdown z zachowanymi polskimi
znakami (`Łódź`). Przydatne przy imporcie treści wyciągniętej ze strony WWW/CMS do formatu
roboczego agenta.

### Przepis 9 — CSV → czytelna tabela Markdown

```
pandoc dane.csv -f csv -t gfm -o dane.md
```
Wynik: plik CSV z nagłówkiem zamienia się bezpośrednio w tabelę Markdown z wyrównanymi kolumnami
— szybszy sposób pokazania danych tabelarycznych w rozmowie z użytkownikiem niż ręczne
formatowanie, i przy okazji poprawny z polskimi znakami w danych (`Łódź`).

### Przepis 10 — własny filtr Lua (transformacja w locie)

```lua
-- filtr.lua: pogrub wszystkie nagłówki drugiego poziomu
function Header(el)
  if el.level == 2 then
    el.content = {pandoc.Strong(el.content)}
  end
  return el
end
```
```
pandoc dokument.md --lua-filter filtr.lua -t markdown
```
Wynik: nagłówki `## Lista` i `## Tabela` w wyjściu stają się `## **Lista**`/`## **Tabela**` —
filtr Lua dostaje drzewo dokumentu jako obiekty (`Header`, `Para`, `Table`…) i może je
dowolnie przekształcać przed zapisem. Wzorzec dla automatycznych reguł stylu Danaco (np.
"każdy akapit z frazą UWAGA ma być wytłuszczony", "usuń wszystkie obrazy przed eksportem do
tekstu") bez pisania osobnego programu przetwarzającego Markdown ręcznie.

### Przepis 11 — szablon stylów docx (`--reference-doc`)

```
pandoc -o szablon-referencyjny.docx --print-default-data-file reference.docx
```
Wynik: wyciąga domyślny szablon stylów pandoc jako zwykły plik `.docx` (11 KB) — otwórz go w
Wordzie/LibreOffice, zmień style (czcionka, kolory nagłówków, marginesy) zgodnie z identyfikacją
wizualną Danaco, zapisz, i używaj przy każdej kolejnej konwersji:
```
pandoc dokument.md -o wynik.docx --reference-doc szablon-danaco.docx
```
Bez tego kroku każdy dokument docx wygenerowany przez pandoc ma neutralny, domyślny wygląd — dla
materiałów wychodzących do klienta Danaco warto raz przygotować firmowy szablon referencyjny i
trzymać go jako zasób wielokrotnego użytku (nie generować od zera przy każdym zadaniu).

### Przepis 12 — wybór formatu wyjściowego, gdy rozszerzenie nie wystarcza (`-t`)

```
pandoc dokument.md -t markdown_strict -o wynik.txt
```
Rozszerzenie `.txt` nie mówi pandocowi, jaki to ma być Markdown (pełny z rozszerzeniami pandoc,
`gfm`, czy ścisły `markdown_strict`) — bez jawnego `-t` pandoc domyślnie użyje pełnego dialektu
z własnymi rozszerzeniami składni, co może zaskoczyć, jeśli docelowy odbiorca (inny program,
inny agent) oczekuje ściślejszego, bardziej przenośnego podzbioru.

## 5. Jakość, wydajność, limity i typowe błędy

- **Zawsze jawny `--pdf-engine`** — brak tego to najczęstszy błąd przy pierwszym użyciu na tym
  serwerze (`pdflatex not found`).
- **Zawsze `-t gfm` przy eksporcie do Markdown, gdy dokument ma tabele** — domyślny format
  Markdown pandoc dla tabel jest nieczytelny i trudny do dalszej edycji.
- **`-s`/`--standalone` przy HTML/LaTeX** — bez tego dostajesz tylko fragment treści, nie
  kompletny dokument.
- **Tectonic wolniejszy przy pierwszym użyciu** (kompilacja/pobranie pakietów LaTeX) —
  planuj z zapasem czasu albo używaj `typst`/`weasyprint` dla zadań z krótkim limitem czasu.
- **Obrazy w dokumencie źródłowym** muszą być dostępne (lokalna ścieżka względna albo URL przez
  pośrednika sieciowego) w momencie konwersji, inaczej trafiają jako brakujące/puste w wyniku.
- **Duże dokumenty (setki stron)** — pandoc sam w sobie jest szybki, ale silnik PDF (szczególnie
  `tectonic`/LaTeX) może dominować czas całości; dla bardzo długich raportów testuj czas na
  reprezentatywnym fragmencie przed pełnym przebiegiem.

## 6. Łączenie z innymi programami i weryfikacja wyniku

- **Łańcuch "od Worda klienta do gotowego raportu Danaco":** `pandoc klient.docx -t gfm -o
  robocze.md` → edycja/uzupełnienie treści przez agenta → `pandoc robocze.md -o raport.pdf
  --pdf-engine=typst --reference-doc szablon-danaco.docx` (dla wersji docx równolegle).
- **Weryfikacja wyniku PDF:** `pdftotext wynik.pdf - | head` (czy tekst faktycznie się wyciąga,
  czy polskie znaki nie zamieniły się w krzaki), `pdfinfo wynik.pdf` (liczba stron, rozmiar),
  podgląd pierwszej strony przez `pdftoppm -png -f 1 -l 1 wynik.pdf podglad` do pokazania
  użytkownikowi bez otwierania całego PDF.
- **Weryfikacja wyniku docx:** `libreoffice --headless --convert-to pdf wynik.docx` jako
  niezależny test, że plik otwiera się i renderuje poprawnie w prawdziwym edytorze biurowym.
- **Uzupełnienie o OCR/ekstrakcję źródłową:** gdy materiał źródłowy to skan/PDF bez warstwy
  tekstowej, najpierw `tesseract`/`rapidocr`/`docling`, dopiero wynik tamtych narzędzi (tekst,
  Markdown) podaj na wejście pandoc.

## 7. Licencja

Pandoc jest na licencji **GPL 2.0-or-later** — open source, użycie (w tym komercyjne, jako
narzędzie linii poleceń bez dystrybucji zmodyfikowanego kodu pandoc dalej) jest dozwolone; przy
dystrybucji własnych modyfikacji kodu pandoc obowiązują warunki GPL (nie dotyczy zwykłego użycia
jako zewnętrzny program przez Nexusa).
