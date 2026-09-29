---
name: python-biuro
description: >
  Środowisko Pythona 3.13 z bibliotekami biurowymi na serwerze Danaco Nexus: `camelot` (wyciąganie
  tabel z PDF do CSV/Excel/JSON/Markdown), `docxcompose` (łączenie wielu plików DOCX z zachowaniem
  stylów i numeracji), `extract_msg` (odczyt wiadomości Outlook .msg — treść, nagłówki, załączniki)
  i `vobject` (wizytówki vCard i zdarzenia iCalendar). Sięgaj po ten skill, gdy zadanie mówi „wyciągnij
  tabelę z PDF do Excela/CSV”, „połącz te pliki Worda w jeden”, „otwórz/przeczytaj plik .msg z Outlooka”,
  „zaimportuj kontakty z pliku vCard/.vcf” albo „przeczytaj zdarzenie z pliku .ics”.
license: >
  camelot-py — MIT. docxcompose i python-docx (biblioteka pomocnicza) — MIT. vobject — Apache-2.0.
  extract-msg — GNU GPL-3.0, silny copyleft — zaznaczone wyraźnie w sekcji 8.
---

# python-biuro — Camelot, docxcompose, extract_msg, vobject

## 1. Do czego służy i kiedy sięgać

`python-biuro` to **jedno środowisko Pythona** (interpreter 3.13 z zestawem bibliotek), analogiczne
do innych środowisk dziedzinowych serwera (`python (dane)`, `python (druk)`, `python (dzwiek)`) —
NIE cztery osobne programy, tylko jeden interpreter ze wspólnym zestawem bibliotek do pracy z
dokumentami biurowymi. W jego skład wchodzą cztery biblioteki, każda z osobnym, wąskim zadaniem:

- **`camelot`** (import `camelot`, polecenie CLI `camelot`) — wyciąga tabele z plików PDF **z
  warstwą tekstu** (nie ze skanów) do CSV, Excela, JSON, Markdown, HTML albo SQLite.
- **`docxcompose`** (polecenie CLI `docxcompose`, biblioteka `docxcompose.composer.Composer`) —
  łączy wiele plików `.docx` w jeden, zachowując style i numerację list **każdego** źródłowego pliku
  (patrz ważne zastrzeżenie o numeracji w sekcji 6).
- **`extract_msg`** (polecenie CLI `extract_msg`, biblioteka `extract_msg`) — odczytuje pliki `.msg`
  zapisane przez Microsoft Outlook: temat, nadawcę, odbiorców, treść, załączniki, nagłówki. Tylko
  **odczyt** — to nie jest narzędzie do tworzenia nowych plików `.msg` od zera (sekcja 6).
- **`vobject`** (tylko biblioteka, bez własnego CLI) — parsuje i buduje wizytówki **vCard** (`.vcf`)
  i zdarzenia **iCalendar** (`.ics`).

**Typowe zadania klienta:**
- Klient przysyła fakturę/zestawienie w PDF i prosi o dane w Excelu/CSV do dalszej obróbki →
  `camelot`.
- Umowa główna + kilka załączników jako osobne pliki `.docx`, klient chce jeden gotowy dokument →
  `docxcompose`.
- Klient przekazuje korespondencję z Outlooka jako plik `.msg` (albo eksport wielu wiadomości) i
  prosi o wyciągnięcie treści/załączników → `extract_msg`.
- Import/eksport książki adresowej z systemu pocztowego (`.vcf`) albo odczyt zaproszenia kalendarza
  (`.ics`) → `vobject`.

**Mocne strony:**
- Wszystkie cztery biblioteki pracują **w pełni lokalnie, bez sieci** — dobra baza pod piaskownicę
  agenta (sekcja 3).
- `camelot` w wersji zainstalowanej tu (2.0.0, aktywnie rozwijany następca oryginalnego
  `camelot-py`) używa domyślnie `pypdfium2` i `opencv-python-headless`, **nie Ghostscriptu** — nie
  dotyczą go typowe problemy z brakującą/niekompletną instalacją Ghostscriptu na serwerach Linux.
- `docxcompose` faktycznie zachowuje definicje numeracji Worda (`word/numbering.xml`) ze
  **wszystkich** łączonych plików — zweryfikowane bezpośrednim testem (sekcja 5.7).

**Kiedy NIE używać i czym zastąpić:**
- **PDF ze skanu, bez warstwy tekstu** → `camelot` zwraca `Found 0 tables` (potwierdzone testem,
  sekcja 5.4) — najpierw OCR (`tesseract -l pol ... pdf`, `rapidocr`, albo `docling`), dopiero potem
  `camelot` na pliku z dodaną warstwą tekstu.
- **Tworzenie PDF od zera z HTML/Markdown** (żeby potem wyciągnąć z niego dane testowe) →
  `weasyprint`/`pandoc`/`typst` — to punkt wyjścia do przygotowania materiału testowego dla
  `camelot`, nie część tego skilla.
- **Edycja treści DOCX poza łączeniem plików** (podmiana tekstu, wstawianie obrazów) → `python-docx`
  wprost (biblioteka pomocnicza `docxcompose`, dostępna też samodzielnie w tym środowisku) albo
  `python (druk)` z `pikepdf`/PyMuPDF dla PDF.
- **Tworzenie NOWEGO pliku `.msg`** (nie tylko odczyt istniejącego) → biblioteka `extract_msg` tego
  nie oferuje (sprawdzone: konstruktor `Message` wymaga istniejącej ścieżki/źródła, nie ma trybu
  „pusta wiadomość od zera”) — do wysyłki nowej wiadomości pocztowej użyj protokołu SMTP wprost albo
  zapisz `.eml` (format MIME, prostszy, obsługiwany przez standardową bibliotekę `email` Pythona).
- **OCR samego obrazu/skanu** → `tesseract`/`rapidocr`/`easyocr`/`docling` — nieobjęte tym skillem,
  ale naturalny krok poprzedzający `camelot` na skanach (sekcja 5.4).
- **Duże, ustrukturyzowane zbiory danych tabelarycznych** (nie z PDF) → `mlr`/`csvw*`/`pandas` w innym
  środowisku — `camelot` ma sens konkretnie wtedy, gdy dane **zaczynają się w PDF**.

## 2. Uruchamianie na serwerze Nexusa

```
python-biuro -c "import sys; print(sys.version)"
# 3.13.15 (main, Sep  1 2026, 14:18:08) [Clang 22.1.3 ]
```

`/danaco/programy/bin/python-biuro` to wrapper `sh` wywołujący bezpośrednio interpreter środowiska:
```
exec /danaco/programy/dokumenty/python-biuro/srodowisko/bin/python "$@"
```
Katalog rejestru/domeny: **dokumenty/python-biuro**
(`/danaco/programy/dokumenty/python-biuro/srodowisko/`). Same biblioteki mają też cienkie
uruchamialne skrypty w PATH — `camelot`, `docxcompose`, `extract_msg` można wywołać wprost jako
polecenia (bez `python-biuro -m ...`), bo ich pakiety instalują własne skrypty `console_scripts` w
`srodowisko/bin/`. `vobject` nie ma CLI — używaj go zawsze przez `python-biuro -c "..."` albo skrypt
`.py` uruchomiony `python-biuro skrypt.py`.

**Zainstalowane wersje** (zweryfikowane `importlib.metadata` — w tym środowisku **nie ma modułu
`pip`**, więc `pip show` nie zadziała; sprawdzaj wersje i licencje przez
`importlib.metadata.metadata("nazwa-pakietu")`):

| Pakiet | Wersja | Uwaga |
|---|---|---|
| Python | 3.13.15 | — |
| `camelot-py` (import `camelot`) | 2.0.0 | aktywnie rozwijany następca oryginalnego `camelot-py` |
| `docxcompose` | 2.2.0 | zależy od `python-docx` |
| `python-docx` (import `docx`) | 1.2.0 | biblioteka pomocnicza `docxcompose`, dostępna też samodzielnie |
| `extract-msg` (import `extract_msg`) | 0.56.1 | tylko odczyt `.msg` |
| `vobject` | 0.9.9 | vCard i iCalendar |
| `opencv-python-headless` | 5.0.0.93 | zależność `camelot` (detekcja linii w trybie `lattice`) |

Przykład sprawdzenia wersji bez `pip`:
```python
import importlib.metadata as m
print(m.metadata("camelot-py")["Version"], m.metadata("camelot-py")["License"])
```

## 3. Warunki pracy agenta

Dokładny tekst środowiska pracy agenta Nexusa (`run_program`):

> **Środowisko pracy**
> - `run_program` uruchamia program w piaskownicy. Widzi: katalog roboczy zadania (bieżący katalog,
>   do zapisu; znika po zadaniu, a nowe pliki wracają jako wyniki), `/danaco/programy` z programami,
>   modelami i materiałami, `/usr` i `/etc` — te trzy tylko do odczytu — oraz własny `/tmp`. Z
>   parametrem `strona` dochodzi szkic strony w `strona/`, z `projekt` projekt modułu Kod w
>   `projekt/` (tylko do odczytu). Nie widzi plików innych kont, danych i usług Nexusa (baza, chmura,
>   poczta), kodu serwera ani kluczy — nie szukasz ich.
> - Sieć tylko przez pośrednika: adresy publiczne na portach 80 i 443 (pakiety, dane, API). Sieci
>   prywatne, usługi i adresy serwera oraz inne porty dostają odmowę. Przeglądarce podajesz
>   `--proxy-server=http://127.0.0.1:3128`.
> - Liczy tylko procesor (wątków: liczba rdzeni dostępnych agentowi), bez karty graficznej: w
>   programach z modelami wybierasz CPU (`--device cpu`), a liczbę wątków ustawiasz według tej
>   liczby. Ciężkie modele serwer uruchamia po jednym, reszta czeka w kolejce; pamięć serwera jest
>   wspólna, więc duże dane dzielisz na części.
> - Limity `run_program`: czas `limit_s` domyślnie 600 s, najwyżej 3600 s; wyników najwyżej 40 plików
>   (więcej — `jako_zip`) i razem 1,5 GB; `pliki_tekstowe` razem do 200 000 znaków; z wyjścia programu
>   wraca ostatnie 6000 znaków — długie dzienniki zapisuj do pliku.
> - Modele AI leżą w katalogu modeli (według dziedzin: obraz, wideo, lektor, muzyka…) i programy
>   biorą je z dysku, bez pobierania. Materiały do projektów (kroje, ikony, szablony, grafika,
>   dźwięki, 3D) leżą w katalogach zasobów.
> - Ekranu serwera w piaskownicy nie ma: program z oknem uruchamiasz przez `xvfb-run -a`, który daje
>   mu własny ekran na czas wywołania.
> - Kosza też nie ma: `rm` kasuje od razu, ale tylko w katalogu roboczym. Pliki użytkownika dostajesz
>   jako kopie, więc oryginałów w rozmowie i w chmurze nie zmienisz ani nie usuniesz.

(W oryginalnym szablonie instrukcji agenta liczba wątków, katalog modeli i katalogi zasobów są
zmiennikami `{rdzenie}`/`{modele}`/`{zasoby}` wypełnianymi w locie przy starcie zadania — tu podane
opisowo dla czytelności, treść merytoryczna jest identyczna.)

**Co to znaczy konkretnie dla `python-biuro`:**

- **Wszystkie cztery biblioteki działają w 100% bez sieci przy normalnym użyciu** — `camelot`
  (parsowanie lokalnego pliku PDF), `docxcompose` (łączenie lokalnych `.docx`), `extract_msg`
  (parsowanie lokalnego `.msg`) i `vobject` (parsowanie/budowanie lokalnych `.vcf`/`.ics`) nie
  wykonują żadnego zapytania sieciowego w swojej normalnej pracy — to najprostszy pod względem
  sieci skill w tej partii, nie trzeba w ogóle myśleć o pośredniku `127.0.0.1:3128` przy typowym
  użyciu. Jedyny scenariusz sieciowy w tym skillu to **pozyskanie materiału testowego** (np.
  przykładowy plik `.msg` pobrany z publicznego repozytorium projektu narzędzia — sekcja 5.9) —
  nie jest to część normalnej pracy biblioteki, tylko sposób zdobycia próbki do testu.
- **Tylko CPU — bez strat**: `camelot` korzysta z `opencv-python-headless` do detekcji linii w
  trybie `lattice`, ale to zwykłe przetwarzanie obrazu na CPU, nie model uczenia maszynowego — nie
  ma trybu GPU do wybrania ani utraty jakości przy pracy na CPU.
  Rozszerzenie `extra == "ml"` biblioteki `camelot-py` (analiza tabel modelem uczącym, `torch`)
  **nie jest zainstalowane** w tym środowisku — dostępne są tylko domyślne tryby geometryczne
  (`lattice`/`stream`/`network`/`hybrid`), nieużywające żadnego modelu.
- **Bez okna** — żadna z czterech bibliotek nie otwiera GUI, `xvfb-run` niepotrzebny.
- **Limit 6000 znaków wyjścia**: duża tabela wyciągnięta przez `camelot` do JSON/CSV wypisana wprost
  na stdout może przekroczyć ten limit przy kilkudziesięciu wierszach — **zawsze zapisuj wynik do
  pliku** (`-o wynik.csv`, `.save('wynik.xlsx')`) i wypisuj na stdout co najwyżej krótki podgląd
  (`.head()`, kilka pierwszych wierszy), nie całą tabelę.
- **Limit 40 plików / 1,5 GB wyników**: `camelot` z wieloma tabelami na wielu stronach tworzy
  osobny plik na każdą wykrytą tabelę (`<nazwa>-page-<P>-table-<T>.<ext>`) — przy dokumencie z
  dziesiątkami tabel rozważ `-z`/`--zip` (archiwum ZIP) zamiast dziesiątek osobnych plików.
- **Brak `pip` w tym środowisku** (potwierdzone: `python-biuro -m pip show ...` →
  `No module named pip`) — sprawdzaj wersje/licencje pakietów przez `importlib.metadata`, nie przez
  `pip show`; nie instaluj nic dodatkowego do tego środowiska (środowisko jest przygotowane z góry,
  zgodnie z ogólną zasadą serwera „Nie instaluj własnych odpowiedników” — najpierw `programy <temat>`).
- **Brak dostępu do sekretów/kont pocztowych**: `extract_msg` czyta tylko pliki `.msg` **dostarczone
  przez użytkownika** w katalogu roboczym zadania — nie ma i nie szuka dostępu do żadnej skrzynki
  pocztowej ani konta Exchange/Outlook.

## 4. Przegląd opcji istotnych w praktyce

**`camelot`** (CLI, cztery „metody” — `flavor` w API, podkomenda w CLI):

| Element | Działanie |
|---|---|
| `camelot lattice PLIK.pdf` | Wykorzystuje **widoczne linie siatki** tabeli — najdokładniejsza metoda, gdy tabela ma rzeczywiste obramowanie w PDF. |
| `camelot stream PLIK.pdf` | Wykorzystuje odstępy między tekstem (bez linii) — do tabel bez obramowania. |
| `camelot network PLIK.pdf` | Wyrównania tekstu (nowsza metoda w Camelot 2.x, następca prostego `stream`) — też bez linii, ale inny algorytm grupowania. |
| `camelot hybrid PLIK.pdf` | Łączy `network` i `lattice`. |
| `-o ŚCIEŻKA` | Plik wyjściowy — traktowany jako szablon, każda wykryta tabela trafia do `<rdzeń>-page-<P>-table-<T>.<rozszerzenie>`; format wnioskowany z rozszerzenia, jeśli nie podano `-f`. |
| `-f {csv,excel,html,json,markdown,sqlite}` | Wymuszenie formatu wyjścia niezależnie od rozszerzenia w `-o`. |
| `-p STRONY` | Które strony przetworzyć (`1,3,4` / `1,4-end` / `all`). |
| `-z`/`--zip` | Pakuje wynik do jednego archiwum ZIP zamiast osobnych plików. |
| `-T x1,y1,x2,y2` | Ogranicza obszar tabeli do wskazanego prostokąta — ratuje sytuacje jak w 5.3 (tabela pomyłkowo złapana razem z tytułem nad nią). |
| Python: `camelot.read_pdf(plik, flavor=...)` | Zwraca listę obiektów `Table`; `tables[i].df` (ramka danych pandas), `tables[i].parsing_report` (metryki jakości — sekcja 6). |

**`docxcompose`** (CLI):

| Element | Działanie |
|---|---|
| `docxcompose [-o WYNIK] MASTER PLIK...` | **Pierwszy plik pozycyjny to „master"** — z niego biorą się style/nagłówki bazowe; kolejne pliki są doklejane do niego po kolei. Bez `-o` narzędzie **modyfikuje/zapisuje w miejscu wskazanym jako master** (zawsze podawaj `-o`, żeby nie nadpisać przypadkiem wejściowego pliku). |
| `--preserve-styles` | Próbuje zachować style każdego doklejanego pliku takimi, jakie były (zamiast przemapowania na style mastera) — warto wypróbować, gdy scalony dokument wygląda niespójnie stylistycznie. |
| Python: `docxcompose.composer.Composer(Document(master))` | Obiekt `Composer` z metodą `.append(Document(inny_plik))` (można wywołać wielokrotnie) i `.save(wyjście)` — daje pełną kontrolę, np. wstawienie podziału strony między dokumentami przed `.append()` (sekcja 5.8). |

**`extract_msg`** (CLI — pełna lista flag: `extract_msg --help`; najważniejsze w praktyce):

| Flaga | Działanie |
|---|---|
| `--dump-stdout` | Wypisuje samą treść wiadomości (zwykły tekst) na stdout, bez zapisu plików. |
| `--json` | Zapisuje wynik jako JSON zamiast domyślnego zestawu plików tekstowych. |
| `--out KATALOG` | Katalog docelowy zapisu (domyślnie bieżący). |
| `--use-filename` | Nazywa katalog/plik wynikowy na podstawie nazwy pliku `.msg`, nie tematu wiadomości — **unika dziwnej nazwy typu `00-00-00_0000 Temat wiadomości`, gdy wiadomość nie ma poprawnej daty**. |
| `--attachments-only` | Zapisuje tylko załączniki, pomija treść/nagłówki. |
| `--html` / `--raw` / `--rtf` | Wymusza konkretny format treści (jeśli wiadomość go zawiera). |
| `--overwrite-existing` | Nadpisuje pliki wynikowe zamiast dopisywać sufiks przy konflikcie nazw. |
| Python: `extract_msg.openMsg(sciezka)` | Zwraca obiekt `Message` z atrybutami `.subject`, `.sender`, `.to`, `.cc`, `.date`, `.body`, `.attachments`, `.recipients` (lista z `.name`/`.email`/`.type`). **Zawsze `msg.close()`** po użyciu (plik `.msg` to złożony kontener OLE, trzymany otwarty do czasu zamknięcia). |

**`vobject`** (tylko biblioteka):

| Wzorzec | Działanie |
|---|---|
| `vobject.readOne(tekst)` | Parsuje **jeden** komponent (jedną wizytówkę/jedno zdarzenie) z tekstu. |
| `vobject.readComponents(tekst)` | Generator wielu komponentów z jednego pliku (np. eksport całej książki adresowej w jednym `.vcf`). |
| `vobject.vCard()` | Tworzy pustą wizytówkę do wypełnienia programowo. |
| `karta.add('pole').value = ...` | Dodaje pole (np. `fn`, `email`, `tel`, `org`, `note`) — pola proste mają `.value` jako tekst, pola **strukturalne** (`n`, `adr`, `org`) mają `.value` jako listę/obiekt złożony (patrz pułapka w sekcji 6). |
| `karta.serialize()` | Zwraca tekst `.vcf`/`.ics` gotowy do zapisu do pliku. |

## 5. Przepisy krok po kroku (przetestowane na ns341156)

Próby w `python-biuro/proby/`. Katalog roboczy: `~/tmp/skille-proby/python-biuro/`. Plik testowy
`tabela.pdf` wygenerowany z prostego HTML przez `weasyprint` (tabela kosztorysu z polskimi znakami).

### 5.1 Wersje środowiska
```
python-biuro -c "import camelot, docxcompose, extract_msg, vobject; print('OK')"
camelot --version
```
Wynik: `OK` (import wszystkich czterech bibliotek bez błędu), `camelot, version 2.0.0`.

### 5.2 Wyciągnięcie tabeli z PDF do CSV/Excel/JSON/Markdown (`lattice`)
```
camelot lattice -o wynik.csv tabela.pdf
camelot lattice -o wynik.xlsx tabela.pdf
camelot lattice -o wynik.json tabela.pdf
camelot lattice -o wynik.md tabela.pdf
```
Wynik: każde wywołanie `Found 1 tables`, poniżej sekundy. CSV:
```
"Pozycja","Ilość","Cena jedn.","Wartość"
"Licencja Nexus","1","1200,00","1200,00"
"Wdrożenie","10","150,00","1500,00"
```
Polskie znaki (`ość`, `że`, `łę`) poprawne we wszystkich czterech formatach (JSON zapisuje je jako
`ś`/`ż` itd. — poprawny, w pełni odwracalny zapis Unicode, nie uszkodzenie danych).
**Pułapka**: eksport Markdown/CSV nie promuje automatycznie pierwszego wiersza na nagłówek kolumn
pandas — kolumny w `.md`/surowej ramce danych to `0,1,2,3`, a właściwy nagłówek tabeli PDF ląduje
jako zwykły wiersz `0`. Do dalszego przetwarzania w Pythonie ustaw nagłówek ręcznie:
`df.columns = df.iloc[0]; df = df[1:].reset_index(drop=True)`.

### 5.3 Porównanie `lattice` kontra `network` — kiedy brak linii szkodzi
```
camelot network -o wynik_network.csv tabela.pdf
```
Wynik: `network` (bez linii, wyrównanie tekstu) błędnie dołączył do tabeli nagłówek strony
(`"Zestawienie kosztów – wrzesień 2026","","",""`) jako dodatkowy pierwszy wiersz, bo bez
rzeczywistych linii granicznych metoda oparła się na bliskości tekstu, a tytuł nad tabelą był
wystarczająco blisko. **`lattice` na tym samym pliku (5.2) dał czysty wynik bez tego zanieczyszczenia**
— gdy tabela w PDF ma realne linie siatki, `lattice` jest domyślnym, bezpieczniejszym wyborem;
`network`/`stream` zostaw na tabele bez żadnego obramowania, i w razie zanieczyszczenia sąsiednim
tekstem doprecyzuj obszar przez `-T x1,y1,x2,y2`.

### 5.4 PDF ze skanu (bez warstwy tekstu) — dlaczego `camelot` nie wystarczy
```
pdftoppm -png -r 100 tabela.pdf skan
magick skan-1.png skan_bez_tekstu.pdf
camelot lattice -o brak.csv skan_bez_tekstu.pdf
echo "kod wyjścia: $?"
```
Wynik: ostrzeżenie `UserWarning: page-1 is image-based, camelot only works on text-based pages.` i
`Found 0 tables`. **Kod wyjścia to mimo to `0`** — camelot nie traktuje braku tabel jako błędu
procesu. **Wniosek praktyczny: do automatycznej bramki „czy naprawdę coś wyciągnąłem” nie wystarczy
sprawdzić kodu wyjścia — trzeba sprawdzić liczbę znalezionych tabel** (tekst `Found N tables` w
logu CLI, albo `len(tables)` w API Pythona — zero oznacza brak wyniku, nie błąd).

### 5.5 Naprawa: OCR przed `camelot` na skanie
```
tesseract skan-1.png skan_ocr -l pol pdf
camelot lattice -o po_ocr.csv skan_ocr.pdf
```
Wynik: `tesseract ... pdf` tworzy `skan_ocr.pdf` (obraz oryginalny + niewidoczna warstwa tekstu OCR),
`camelot lattice` na tym pliku znajduje **1 tabelę** i wyciąga treść ze 100% zgodnością ze
źródłem (te same cztery pozycje kosztorysu, poprawne polskie znaki) — pełny, działający łańcuch
„skan → warstwa tekstu → tabela” w dwóch krokach.

### 5.6 Jakość ekstrakcji programowo (`parsing_report`) — Python API
```python
import camelot
tables = camelot.read_pdf("tabela.pdf", flavor="lattice")
print(len(tables), tables[0].parsing_report)
```
Wynik: `1 {'accuracy': 100.0, 'whitespace': 0.0, 'order': 1, 'page': 1, 'confidence': 1.0}` —
`accuracy` bliskie 100 i niskie `whitespace` to sygnał dobrej ekstrakcji; niska `accuracy` albo
wysokie `whitespace` przy realnym dokumencie klienta to sygnał, żeby spróbować innego `flavor`
albo doprecyzować `table_areas`, zanim zwrócisz wynik jako gotowy.

### 5.7 Połączenie dwóch DOCX z zachowaniem stylów i numeracji list
```
pandoc czesc1.md -o czesc1.docx
pandoc czesc2.md -o czesc2.docx
docxcompose -o razem.docx czesc1.docx czesc2.docx
```
(`czesc1.md`/`czesc2.md` — proste pliki Markdown z nagłówkami i listami numerowanymi). Wynik:
**0,14 s**, `successfully composed file at razem.docx`. Weryfikacja `python-docx`: wszystkie
nagłówki (`Heading 1`/`Heading 2`) i elementy list z **obu** plików obecne po kolei, polskie znaki
nienaruszone. Rozpakowanie `razem.docx` (to zwykłe archiwum ZIP) potwierdza obecność
`word/numbering.xml` — definicje numeracji list z obu plików źródłowych przetrwały scalenie.
**Pułapka kolejności argumentów**: pierwszy plik pozycyjny to **master** (dostarcza style bazowe),
reszta to pliki doklejane — `docxcompose razem.docx czesc1.docx czesc2.docx` (bez `-o`) próbuje
użyć `razem.docx` jako mastera i kończy się błędem `file not found razem.docx`, jeśli taki plik
jeszcze nie istnieje. Poprawna forma: `docxcompose -o WYJŚCIE MASTER DOŁĄCZANE...`.

### 5.8 Ciągłość numeracji między scalonymi dokumentami — czego docxcompose NIE robi
```
soffice --headless --convert-to pdf razem.docx
pdftotext -layout razem.pdf -
```
Wynik: lista z `czesc1.md` ponumerowana poprawnie `1., 2., 3.`, a lista z `czesc2.md` (mimo że w
tym samym, scalonym pliku, zaraz po pierwszej) zaczyna się **od nowa: `1., 2., 3., 4.`**, nie
kontynuuje jako `4., 5., 6., 7.`. **To jest zachowanie do świadomego zakomunikowania klientowi**:
`docxcompose` scala treść i **poprawnie zachowuje numerację wewnątrz każdego źródłowego dokumentu**,
ale nie scala dwóch osobnych definicji numeracji w jeden ciągły licznik. Jeśli klient chce jednej,
ciągłej numeracji przez cały złożony dokument, trzeba to poprawić ręcznie po scaleniu (w Wordzie
przez „Kontynuuj numerację”, albo programowo edycją `numPr`/`w:numId` przez `python-docx` już po
`docxcompose`) — samo narzędzie tego celu nie realizuje automatycznie.

### 5.9 Łączenie z podziałem strony — Python API `Composer`
```python
from docx import Document
from docx.enum.text import WD_BREAK
from docxcompose.composer import Composer

master = Document("czesc1.docx")
master.add_paragraph().add_run().add_break(WD_BREAK.PAGE)
composer = Composer(master)
composer.append(Document("czesc2.docx"))
composer.save("razem_api.docx")
```
Wynik: plik zapisany poprawnie, drugi dokument zaczyna się od nowej strony — CLI `docxcompose` nie
ma opcji „wstaw podział strony między dokumentami”, ale API Pythona daje pełną kontrolę nad tym, co
wstawiasz do mastera przed doklejeniem kolejnego pliku.

### 5.10 Odczyt pliku `.msg` — CLI i Python API
Plik testowy: mały, publiczny przykład `.msg` z zestawu testowego projektu narzędzia
(`example-msg-files/strangeDate.msg`, repozytorium `TeamMsgExtractor/msg-extractor` na GitHub —
patrz sekcja 6 o pochodzeniu tego pliku).
```
extract_msg --dump-stdout strangeDate.msg
```
```python
import extract_msg
msg = extract_msg.openMsg("strangeDate.msg")
print(msg.subject)          # 'MSG Test File'
print(msg.to)                # 'time2talk@online-convert.com <...>'
print(msg.sender)            # None (ta konkretna próbka nie ma wypełnionego nadawcy)
print(len(msg.attachments))  # 0 (ta konkretna próbka nie ma załączników)
msg.close()
```
Wynik: temat, odbiorca i treść odczytane poprawnie, zgodnie z zawartością pliku. **Uczciwie**:
próbka użyta do testu nie ma wypełnionego nadawcy ani żadnych załączników — nie jest to ograniczenie
biblioteki, tylko cecha akurat tego konkretnego, minimalnego pliku testowego. Do pracy z
załącznikami użyj `att.save(customPath="katalog")` na każdym elemencie `msg.attachments`.

### 5.11 Wielu odbiorców i typy odbiorców (Do/DW/UDW)
```python
import extract_msg
msg = extract_msg.openMsg("multi-to.msg")
for r in msg.recipients:
    print(r.name, r.email, r.type)
msg.close()
```
Wynik — surowe wyjście pętli (**uczciwie, bez ukrywania powtórzeń**):
```
Alice Smith   alice@example.com    1
Dave Jones    dave@example.com     2
Carol Wilson  carol@example.com    1
Alice Smith   alice@example.com    1
Dave Jones    dave@example.com     2
```
Każdy `name`/`email` odczytany poprawnie, `type` jako liczba MAPI (`1` = Do, `2` = DW, `3` = UDW) —
do czytelnego raportu zamień na etykietę słownikiem `{1: "Do", 2: "DW", 3: "UDW"}` zamiast wypisywać
surowy kod. **Zwróć uwagę na duplikaty**: ta konkretna próbka testowa zwraca listę `recipients` z
Alice i Dave'em wymienionymi dwukrotnie (trzy unikalne osoby, pięć wpisów) — zanim zbudujesz raport
„do kogo wysłano”, rozważ deduplikację po adresie e-mail (`{r.email for r in msg.recipients}`),
zamiast zakładać, że długość `msg.recipients` równa się liczbie unikalnych odbiorców.

### 5.12 Nazywanie wyniku po pliku źródłowym, nie po temacie
```
extract_msg --use-filename --out wynik strangeDate.msg
```
Wynik: katalog wyjściowy nazwany `wynik/strangeDate/` (od nazwy pliku), zamiast domyślnego
zachowania opartego na dacie i temacie wiadomości (które przy braku poprawnej daty w wiadomości daje
niewygodną nazwę w rodzaju `00-00-00_0000 MSG Test File`). Przy przetwarzaniu wsadowym wielu plików
`.msg` `--use-filename` daje przewidywalniejsze, unikalne nazwy katalogów wynikowych.

### 5.13 Odczyt i budowa wizytówki vCard
```python
import vobject
with open("kontakt.vcf", encoding="utf-8") as f:
    karta = vobject.readOne(f.read())
print(karta.fn.value)     # 'Jan Kowalski'
print(karta.org.value)    # ['Danaco Sp. z o.o.']  <- pole strukturalne, lista!
print(karta.tel.value)    # '+48 600 100 200'
```
Wynik: wszystkie pola odczytane poprawnie, polskie znaki (w adresie, notatce) zachowane. **Pułapka**:
pola strukturalne wg specyfikacji vCard (`n`, `org`, `adr`) mają `.value` jako **listę/obiekt
złożony**, nie zwykły string — `karta.org.value` zwraca `['Danaco Sp. z o.o.']`, nie
`'Danaco Sp. z o.o.'`. Pola proste (`fn`, `email`, `tel`, `note`, `title`) mają `.value` jako zwykły
tekst. Sprawdź typ pola przed założeniem formatu wartości.

### 5.14 Budowa nowej wizytówki od zera i zapis
```python
import vobject
c = vobject.vCard()
c.add('fn').value = 'Anna Nowak'
n = c.add('n'); n.value = vobject.vcard.Name(family='Nowak', given='Anna')
e = c.add('email'); e.value = 'anna.nowak@danaco-group.pl'; e.type_param = 'WORK'
c.add('tel').value = '+48 601 111 222'
print(c.serialize())
```
Wynik: poprawny tekst `.vcf` (`BEGIN:VCARD` … `END:VCARD`) gotowy do zapisania do pliku i
zaimportowania w dowolnym kliencie pocztowym/kontaktowym.

### 5.15 Plik z wieloma wizytówkami naraz (eksport książki adresowej)
```python
import vobject
with open("wiele.vcf", encoding="utf-8") as f:
    karty = list(vobject.readComponents(f.read()))
print(len(karty), [k.fn.value for k in karty])
```
Wynik: poprawna liczba wizytówek i lista imion/nazwisk — `vobject.readComponents` (w
przeciwieństwie do `readOne`) to generator obsługujący plik `.vcf` z dowolną liczbą złączonych
wizytówek, dokładnie tak, jak eksportują je typowe klienty pocztowe.

### 5.16 Bonus: odczyt zdarzenia iCalendar (`.ics`) — ta sama biblioteka
```python
import vobject
with open("spotkanie.ics", encoding="utf-8") as f:
    kalendarz = vobject.readOne(f.read())
ev = kalendarz.vevent
print(ev.summary.value, ev.dtstart.value, ev.location.value)
```
Wynik: `Spotkanie wdrożeniowe Nexus`, `2026-10-05 09:00:00+00:00` (poprawnie sparsowana data ze
strefą czasową), `Wrocław` — `vobject` obsługuje oba formaty tej samej rodziny (vCard i iCalendar)
tym samym zestawem funkcji `readOne`/`readComponents`, przydatne przy zaproszeniach na spotkania
przesyłanych razem z pocztą (`.ics` jako załącznik obok/wewnątrz `.msg`).

## 6. Jakość, wydajność, limity, pułapki

- **Wydajność**: ekstrakcja tabeli z małego, jednostronicowego PDF — poniżej sekundy (5.2); łączenie
  dwóch małych DOCX — 0,14 s (5.7); odczyt `.msg` kilkudziesięciu KB — natychmiastowo. Dla
  wielostronicowych PDF-ów z wieloma tabelami czas rośnie proporcjonalnie do liczby stron/tabel —
  `-p` (zakres stron) pozwala ograniczyć pracę do faktycznie potrzebnego fragmentu dużego dokumentu.
- **Kod wyjścia `0` przy `Found 0 tables` (camelot)** — najważniejsza pułapka automatyzacji w tym
  skillu (5.4): brak wyniku to nie błąd procesu. Zawsze sprawdzaj liczbę znalezionych tabel, nie
  tylko `$?`.
  Wykrycie napisu `page-N is image-based` w logu to jednoznaczny sygnał „to skan, potrzebny OCR”
  (5.4–5.5), zamiast zgadywania, dlaczego wynik jest pusty.
- **`docxcompose` nie łączy numeracji list w jeden ciągły licznik** (5.8) — sprawdzone empirycznie
  soffice+pdftotext, nie tylko odczytem struktury XML. To realna różnica, którą klient zauważy przy
  odbiorze złożonego dokumentu (np. umowa + załącznik, oba z własną listą „1, 2, 3”) — zapowiedz to
  z góry albo popraw numerację ręcznie po scaleniu, zamiast zakładać, że `docxcompose` załatwia to
  automatycznie.
- **`docxcompose`: kolejność argumentów ma znaczenie** (5.7) — pierwszy plik pozycyjny to master,
  zawsze podawaj `-o`, żeby uniknąć nadpisania pliku wejściowego wskazanego jako master.
  `--preserve-styles` warto wypróbować, gdy po scaleniu dokument wygląda niespójnie.
- **`extract_msg` to wyłącznie odczyt** — nie próbuj budować nowej wiadomości `.msg` od zera tą
  biblioteką (konstruktor `Message` wymaga istniejącego źródła). Do prawdziwego testu z
  załącznikami/nadawcą potrzebny jest **realny plik klienta** albo publiczna próbka z zewnętrznego
  zestawu testowego (5.10) — bez tego można jedynie zademonstrować kod na podstawie dokumentacji, co
  ten skill uczciwie odróżnia (5.10 wprost mówi, czego akurat użyta próbka nie ma).
- **Pola strukturalne w vCard (`n`, `org`, `adr`) zwracają listy/obiekty, nie proste stringi** (5.13)
  — częsta pomyłka przy pierwszym kontakcie z `vobject`; sprawdź `.value` na przykładzie przed
  założeniem formatu w kodzie produkcyjnym.
- **Nagłówek tabeli `camelot` nie jest promowany automatycznie** (5.2) — pierwszy wiersz wynikowej
  ramki danych to zwykle nagłówek tabeli PDF, ale pandas nadaje kolumnom domyślne indeksy liczbowe;
  ustaw nagłówek ręcznie przed dalszym przetwarzaniem danych.
- **Brak `pip`** w tym środowisku (sekcja 3) — do sprawdzania wersji/licencji używaj
  `importlib.metadata`, nie próbuj `pip install` niczego dodatkowego.
- **Limit wyjścia `run_program` (6000 znaków)** — duże tabele/dokumenty JSON wypisane wprost na
  stdout łatwo go przekroczą; zawsze zapisuj do pliku i pokazuj tylko krótki podgląd.

## 7. Łączenie z innymi programami i weryfikacja wyniku

- **Przygotowanie materiału testowego dla `camelot`**: `weasyprint plik.html plik.pdf` albo
  `pandoc plik.md -o plik.pdf` (przez pośredni silnik) — szybki sposób zbudowania PDF-a z tabelą do
  przetestowania przepisu na materiale zbliżonym do tego, co przyśle klient, zanim dotkniesz
  prawdziwego dokumentu.
- **OCR przed `camelot`**: `tesseract skan.png wynik -l pol pdf` (5.5) albo `rapidocr`/`docling` dla
  bardziej złożonych skanów — dodaje niewidoczną warstwę tekstu, którą `camelot` potem widzi jak
  zwykły PDF tekstowy.
- **Generowanie plików DOCX do złączenia**: `pandoc plik.md -o plik.docx` (5.7) — szybki sposób
  przygotowania realistycznego materiału testowego z nagłówkami i listami numerowanymi.
- **Weryfikacja wyniku DOCX bez Worda**: `soffice --headless --convert-to pdf plik.docx` +
  `pdftotext -layout plik.pdf -` (5.8) — sprawdzenie faktycznej treści i układu bez otwierania
  dokumentu w edytorze; `python-docx` (`docx.Document(plik).paragraphs`) do programowej inspekcji
  struktury (nagłówki, style, obecność `numPr`).
  `unzip -l plik.docx` — DOCX to zwykłe archiwum ZIP, szybki sposób sprawdzenia, czy
  `word/numbering.xml` w ogóle istnieje w wyniku.
- **Weryfikacja wyniku `.msg`/`.vcf`/`.ics`**: dla `.msg` porównaj `msg.subject`/`msg.to`/długość
  `msg.body` z oczekiwaniem; dla `.vcf`/`.ics` sparsuj wynik z powrotem tą samą biblioteką
  (`vobject.readOne`) i sprawdź kluczowe pola — najprostszy, pewny test „czy plik, który właśnie
  zapisałem, jest w ogóle poprawny” to odczytanie go z powrotem tym samym narzędziem.
- **Dalsza obróbka danych z `camelot`**: wynik CSV/Excel można od razu podać dalej do `mlr`
  (przetwarzanie tabelaryczne w potoku) albo wczytać `pandas`/`openpyxl` w innym środowisku Pythona,
  jeśli dalsza analiza wykracza poza to, co oferuje `python-biuro`.

## 8. Licencja

- **`camelot-py`** — **MIT**, potwierdzone `importlib.metadata.metadata("camelot-py")["License"]`.
  Bez ograniczeń komercyjnych.
- **`docxcompose`** i **`python-docx`** (biblioteka pomocnicza) — **MIT** (potwierdzone tą samą
  metodą, obie z klasyfikatorem `License :: OSI Approved :: MIT License`). Bez ograniczeń.
- **`vobject`** — **Apache License 2.0** (klasyfikator `License :: OSI Approved :: Apache Software
  License`, potwierdzone). Bez ograniczeń komercyjnych, wymaga zachowania informacji o prawach
  autorskich przy redystrybucji kodu źródłowego.
- **`extract-msg`** — **GNU General Public License v3.0 (GPL-3.0)** — potwierdzone zarówno
  `importlib.metadata` (`License: GPL`), jak i pełną treścią pliku `LICENSE.txt` w katalogu
  `dist-info` pakietu na serwerze (nagłówek „GNU GENERAL PUBLIC LICENSE Version 3”). **To silny
  copyleft** — jeśli wynik pracy tej biblioteki (albo zmodyfikowany kod samej biblioteki) miałby
  trafić do dystrybuowanego produktu klienta, a nie zostać tylko wewnętrznym krokiem przetwarzania
  danych na serwerze Nexusa, zaznacz to klientowi wprost przed użyciem w kontekście komercyjnym.
  Samo wywołanie biblioteki do jednorazowego odczytania pliku `.msg` na potrzeby zadania agenta (tak
  jak w tym skillu) nie rodzi obowiązku publikacji żadnego kodu — obowiązki GPL aktywują się przy
  dystrybucji/łączeniu z innym kodem w jeden program, nie przy zwykłym uruchomieniu narzędzia.
- **Plik testowy `strangeDate.msg`** użyty w przepisie 5.10 pochodzi z publicznego zestawu
  testowego projektu `TeamMsgExtractor/msg-extractor` (ten sam projekt, którego bibliotekę
  `extract_msg` opisuje ten skill) — to materiał testowy narzędzia, nie treść tworzona ani
  rozpowszechniana przez ten skill; jego własna treść (fragment tekstu Wikipedii o pochodzeniu
  nazwy „John Doe”) niesie w sobie notatkę o licencji CC BY-SA 3.0 tego konkretnego akapitu
  przykładowego, niezwiązaną z licencją samej biblioteki `extract_msg`.
