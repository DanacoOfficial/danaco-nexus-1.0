---
name: pdftotext
description: >
  Wyciąganie tekstu, metadanych, czcionek, obrazów i pojedynczych stron z plików PDF (pakiet
  Poppler: pdftotext, pdfinfo, pdftoppm, pdfimages, pdffonts, pdfseparate, pdfunite). Sięgaj
  po ten skill, gdy trzeba szybko wydobyć czysty tekst z PDF do analizy/wyszukiwania, zachować
  układ kolumn (`-layout`), pobrać współrzędne słów (`-tsv`/`-bbox`), sprawdzić liczbę stron/
  metadane/szyfrowanie, wyrenderować strony jako PNG, wyciągnąć osadzone obrazy, sprawdzić
  osadzenie czcionek albo rozdzielić/połączyć strony. Wyzwalacze: „tekst z PDF", „ile stron ma
  PDF", „PDF do PNG", „czy czcionki osadzone", „PDF zaszyfrowany hasłem". Nie do skanów bez
  warstwy tekstu (najpierw OCR — `tesseract`) ani do edycji struktury/szyfrowania (`qpdf`).
---

# pdftotext i rodzina Poppler — tekst, obrazy i metadane z PDF

## 1. Do czego służy i kiedy sięgać, a kiedy NIE

Poppler to biblioteka do czytania PDF, a `pdftotext` i jego rodzeństwo to wiersz poleceń do niej —
zestaw małych, szybkich narzędzi, każde robi jedną rzecz i każde jest w `/usr/bin` (wersja 26.01.0):

| Polecenie | Do czego |
|---|---|
| `pdftotext` | wyciąga tekst (z układem lub bez, współrzędne słów, HTML/TSV) |
| `pdfinfo` | metadane: liczba stron, rozmiar, wersja PDF, szyfrowanie, producent |
| `pdftoppm` | renderuje strony do obrazów (PNG/JPEG/TIFF) w zadanym DPI |
| `pdfimages` | wyciąga osadzone obrazy bez ponownego renderowania (oryginalna jakość) |
| `pdffonts` | lista czcionek i status osadzenia (`emb`) oraz podzbioru (`sub`) |
| `pdfseparate` | dzieli PDF na pojedyncze strony jako osobne pliki |
| `pdfunite` | łączy kilka PDF w jeden (bez przetwarzania treści) |

Zastosowania na serwerze Danaco: szybkie wyciągnięcie treści dokumentu klienta do analizy/
streszczenia bez OCR (gdy PDF ma warstwę tekstową), kontrola liczby stron i szyfrowania przed
dalszym przetwarzaniem, podgląd strony jako obrazek, audyt „czy czcionki osadzone" przed drukiem,
proste łączenie/dzielenie stron. To pierwsza rodzina narzędzi, po którą sięgasz przy KAŻDYM nowym
PDF — `pdfinfo` mówi, z czym masz do czynienia, zanim cokolwiek zrobisz.

### Kiedy NIE używać i czym zastąpić na tym serwerze

- **PDF ze skanu bez warstwy tekstowej** — `pdftotext` zwróci PUSTY wynik (nie błąd — po prostu nie
  ma tekstu, tylko obraz strony). Najpierw `tesseract` (OCR) na stronach z `pdftoppm -r 300`.
  Diagnoza „skan czy tekst": `pdfimages -list` (jeśli jeden duży obraz na stronę = skan) albo
  `wc -c` na wyniku `pdftotext` (zero bajtów = brak tekstu).
- **Zmiana struktury PDF** (szyfrowanie, naprawa, łączenie z wyborem zakresów stron z kilku źródeł)
  — `qpdf` (skill `qpdf`), nie `pdfunite`/`pdfseparate` (te są proste, bez wyboru zakresu).
- **Edycja treści wizualnej** — poza rodziną Poppler; `mutool`, Scribus, albo generowanie od nowa
  (`weasyprint`, `typst`, `tectonic`).
- **Precyzyjna rekonstrukcja tabel** — `pdftotext -layout` daje przybliżenie tekstowe;
  `pdftotext -tsv`/`-bbox` (współrzędne słów) to dane wejściowe do własnej rekonstrukcji, a
  `docling` daje pełną, ustrukturyzowaną ekstrakcję. `pdftotext` jest szybszy dla zwykłego tekstu.

## 2. Ścieżki na serwerze

| Element | Ścieżka |
|---|---|
| Polecenia | `/usr/bin/pdftotext`, `pdfinfo`, `pdftoppm`, `pdfimages`, `pdffonts`, `pdfseparate`, `pdfunite` (pakiet systemowy Poppler, w PATH) |
| Wersja | 26.01.0 (`pdftotext -v`) |
| Rejestr | `/danaco/programy/katalog/rejestr/dokumenty.json`, dział `dokumenty` |

Bez nakładek (nakładki `bin/pdftotext` w katalogu programów Danaco nie ma — to czysto systemowe narzędzia).
Praca bez okna, tylko CPU, bez sieci, bez modeli — czysty parser formatu PDF.

## 3. Pliki tymczasowe i cache

Rodzina Poppler jest bezstanowa — nie ma pamięci podręcznej ani konfiguracji, tworzy tylko pliki
wyjściowe wskazane w poleceniu (albo pisze na stdout przy `-`). Dyscyplina:

- **Pliki wyjściowe i próby kieruj do `$TMPDIR` = `/danaco/cache/konta/admin/tmp`** (albo do
  katalogu projektu). NIGDY do `~` (od 29.09.2026 `~` jest 0750 — `Permission denied` przy
  zakładaniu pliku) ani do `/danaco/programy`.
- **`pdftoppm` i `pdfseparate` tworzą WIELE plików** (`prefiks-1.png`, `strona-2.pdf`...) — rób to
  w pustym podkatalogu `$TMPDIR`, żeby nie zgubić się w kilkuset plikach z dużego dokumentu.
- **Duże rendery** (300+ DPI wielostronicowego PDF) potrafią zająć setki MB — generuj w `$TMPDIR`,
  usuwaj po użyciu (dysk serwera zajęty w 91–92%).
- **`-` (stdout)** unika pliku pośredniego całkowicie: `pdftotext dok.pdf - | grep ...`.

## 4. Przegląd opcji istotnych w praktyce

**`pdftotext`** (najbogatszy w opcje): `-layout` (zachowuje fizyczny układ kolumn/wcięć),
`-raw` (kolejność strumienia PDF, bez rekonstrukcji układu), `-f N`/`-l N` (zakres stron:
first/last), `-r DPI` (rozdzielczość dla współrzędnych, domyślnie 72), `-x -y -W -H` (obszar
przycięcia w pikselach przy danym `-r`), `-fixed` (tekst o stałej szerokości/tabularny),
`-nodiag` (odrzuca tekst ukośny), `-tsv` (TSV z ramkami słów: level/page/block/line/word +
współrzędne), `-bbox`/`-bbox-layout` (XHTML ze współrzędnymi słów), `-htmlmeta` (prosty HTML
z metadanymi), `-enc` (kodowanie, `-listenc` listuje 24 dostępne), `-eol unix|dos|mac`,
`-nopgbrk` (bez znaku wysuwu strony `\f` między stronami), `-colspacing` (próg odstępu kolumn),
`-cropbox` (użyj crop box zamiast media box), `-opw`/`-upw` (hasło właściciela/użytkownika dla
zaszyfrowanych), `-q` (bez komunikatów), `-` (stdout).

**`pdftoppm`**: `-png`/`-jpeg`/`-tiff`, `-r DPI` (150 podgląd web, 300 do OCR/druku, 72 miniatura),
`-f`/`-l` (zakres), prefiks nazwy jako ostatni argument (dopisuje `-1`, `-2`...).

**`pdfimages`**: `-list` (tylko zestawienie, bez ekstrakcji — diagnoza „są obrazy?"), `-png`/`-j`
(format zapisu), bez flagi formatu zachowuje oryginał (najlepsza jakość).

**`pdffonts`**: bez opcji — tabela z kolumnami `emb` (osadzona) i `sub` (podzbiór znaków).

**`pdfseparate`**: wzorzec nazwy z `%d`. **`pdfunite`**: pliki wejściowe + wynik jako ostatni.

## 5. Przepisy krok po kroku (przetestowane na serwerze)

Przed pracą: `export TMPDIR=/danaco/cache/konta/admin/tmp`. Próby: `$TMPDIR/pdf/`.

### Przepis 1 — podstawowe wyciągnięcie tekstu — ZWERYFIKOWANE
```bash
pdftotext doc.pdf wynik.txt          # albo: pdftotext doc.pdf -   (na stdout)
```
Zweryfikowano na PDF z polskim tekstem: `Strona pierwsza. Zażółć gęślą jaźń. Kwota: 123 456,78 zł.`
— poprawne polskie znaki bez żadnej flagi kodowania (UTF-8 domyślnie). ~7 ms na stronę.

### Przepis 2 — zachowanie układu wizualnego (`-layout`) — ZWERYFIKOWANE
```bash
pdftotext -layout doc.pdf uklad.txt
```
`-layout` zachowuje fizyczny układ kolumn i wcięć (numer strony trafia z wyrównaniem jak w
oryginale). Dla dokumentów z kolumnami/tabelami daje czytelniejszy wynik niż tryb domyślny; dla
zwykłego tekstu ciągłego różnica jest marginalna. Gdy tabele wychodzą „posklejane", dostrój
`-colspacing` (domyślnie 0,7 wielkości fontu — mniejsza wartość rozdziela ciaśniejsze kolumny).

### Przepis 3 — wyjście na stdout w potoku — ZWERYFIKOWANE
```bash
pdftotext doc.pdf - | grep -i "kwota"          # szukanie frazy bez pliku pośredniego
pdftotext doc.pdf - | wc -w                     # liczba słów dokumentu
```
`-` kieruje tekst na stdout — gotowe do `grep`/`rg`/`wc`/`jq` bez zapisu na dysk.

### Przepis 4 — zakres stron (`-f`/`-l`) — ZWERYFIKOWANE
```bash
pdftotext -f 1 -l 1 doc.pdf strona1.txt        # tylko strona 1
```
Przy dużych dokumentach ogranicza pracę do interesującego fragmentu (strona tytułowa, konkretny
rozdział o znanym numerze).

### Przepis 5 — metadane i szyfrowanie (`pdfinfo`) NAJPIERW — ZWERYFIKOWANE
```bash
pdfinfo doc.pdf
```
Zweryfikowano: `Pages: 2`, `Encrypted: no`, `Page size: 612 x 792 pts (letter)`,
`Producer: xdvipdfmx (0.1)`. To PIERWSZY krok przy każdym nowym PDF — liczba stron i status
szyfrowania decydują o dalszych krokach (np. `-upw` zamiast wprost `pdftotext`, jeśli `Encrypted: yes`).

### Przepis 6 — zaszyfrowany PDF (`-upw`/`-opw`) — ZWERYFIKOWANE
```bash
pdftotext doc.pdf -                    # Command Line Error: Incorrect password  (gdy zaszyfrowany)
pdftotext -upw haslo123 doc.pdf -      # z hasłem użytkownika -> tekst wyciągnięty
```
Zweryfikowano na PDF zaszyfrowanym przez `qpdf --encrypt`: bez hasła `Incorrect password`, z
`-upw haslo123` tekst wychodzi poprawnie. `-upw` = hasło użytkownika (do otwarcia), `-opw` = hasło
właściciela (do zdjęcia ograniczeń). Gdy nie znasz hasła — nie obejdziesz go tym narzędziem.

### Przepis 7 — render stron do PNG (podgląd/OCR) — ZWERYFIKOWANE
```bash
pdftoppm -png -r 150 doc.pdf strona          # strona-1.png, strona-2.png, ...
```
Zweryfikowano: `-r 100` na stronie Letter dał PNG 850×1100 px (612/72×100 = 850). `-r 150` do
podglądu web, `-r 300` przed `tesseract` (lepsza rozpoznawalność), `-r 72` do miniatur. Wynik do
`$TMPDIR` (wiele plików). Zależność wymiaru w pikselach od DPI jest wprost proporcjonalna do
rozmiaru strony w punktach: strona A4 (595×842 pt) przy 150 DPI da ~1240×1754 px. Dlatego do OCR
wybieraj 300 DPI (znaki wystarczająco duże dla `tesseract`), ale nie więcej bez potrzeby — koszt
i rozmiar rosną z kwadratem DPI. `-jpeg` zamiast `-png` da mniejsze pliki dla stron
fotograficznych, `-png` jest lepszy dla stron tekstowych (ostre krawędzie, bezstratny).

### Przepis 8 — lista czcionek i osadzenie (`pdffonts`) — ZWERYFIKOWANE
```bash
pdffonts doc.pdf
```
Zweryfikowano: `LMRoman10-Regular ... CID Type 0C ... emb=yes sub=yes`. **Przed drukiem
profesjonalnym zawsze sprawdź `pdffonts`** — `emb=no` oznacza czcionkę nieosadzoną, która wygląda
poprawnie tylko na komputerze mającym ten krój, a inaczej wszędzie indziej. Kolumna `sub=yes`
(subset) znaczy, że osadzono tylko użyte znaki kroju, nie cały font — to normalne i pożądane
(mniejszy plik), typowe dla PDF z LaTeX/Tectonic. Kolumna `uni` mówi, czy jest mapowanie na Unicode
— jej brak (`uni=no`) bywa przyczyną, że `pdftotext` z takiego PDF zwraca „krzaki" mimo obecnej
warstwy tekstowej (znaki są, ale bez informacji, jakiej literze odpowiadają).

### Przepis 9 — rozdzielenie i połączenie stron — ZWERYFIKOWANE
```bash
pdfseparate doc.pdf str-%d.pdf               # str-1.pdf, str-2.pdf
pdfunite str-1.pdf str-2.pdf zlaczone.pdf    # -> Pages: 2
```
Zweryfikowano roundtrip (`pdfinfo zlaczone.pdf` → `Pages: 2`). Proste łączenie/dzielenie bez wyboru
zakresów; do mieszania konkretnych zakresów z kilku źródeł użyj `qpdf --empty --pages`.

### Przepis 10 — diagnoza obrazów osadzonych (`pdfimages -list`) — ZWERYFIKOWANE
```bash
pdfimages -list doc.pdf                      # pusta tabela = brak rastrów (tekst wektorowy)
pdfimages -png skan.pdf obraz                # ekstrakcja: obraz-000.png, ...
```
Na PDF bez obrazów tabela jest pusta (tekst wektorowy z fontów). Na skanie pokazałaby wymiary,
głębię i format każdego obrazu — szybka diagnoza „skan czy tekst" bez otwierania pliku.

### Przepis 11 — współrzędne słów do analizy układu (`-tsv`) — ZWERYFIKOWANE
```bash
pdftotext -tsv doc.pdf ramki.tsv
```
Zweryfikowano: TSV z kolumnami `level page_num par_num block_num line_num word_num left top width
height conf text` oraz znacznikami `###PAGE###`/`###FLOW###`/`###LINE###`. Podstawa do
programistycznej rekonstrukcji tabel (grupowanie słów po współrzędnych) tam, gdzie `-layout` nie
wystarcza. `-bbox`/`-bbox-layout` dają to samo jako XHTML. Format TSV jest zgodny z wyjściem
`tesseract --tsv`, więc kod przetwarzający pozycje słów z OCR zadziała bez zmian na tekście
wektorowym z `pdftotext` — jeden parser dla obu ścieżek (PDF z tekstem i skan po OCR).

### Przepis 12 — HTML z metadanymi (`-htmlmeta`) — ZWERYFIKOWANE
```bash
pdftotext -htmlmeta doc.pdf meta.html
```
Zweryfikowano: `<title>`, `<meta name="Creator" content="tectonic"/>`, `<meta name="Producer"
content="xdvipdfmx (0.1)"/>` — tekst opakowany w HTML z metadanymi, do szybkiego podglądu w
przeglądarce z zachowaniem informacji o dokumencie.

### Przepis 13 — bez znaków wysuwu strony (`-nopgbrk`) — ZWERYFIKOWANE
```bash
pdftotext -nopgbrk doc.pdf ciagly.txt
```
Zweryfikowano: domyślnie Poppler wstawia znak `\f` (form feed) między stronami (tu 2 znaki dla
2 stron); `-nopgbrk` je usuwa (0 znaków). Przydatne, gdy tekst idzie do narzędzia, które traktuje
`\f` jako śmieciowy znak, albo gdy sklejasz treść wielostronicową w jeden ciągły blok.

### Przepis 14 — kodowanie i koniec wiersza (`-enc`/`-eol`/`-listenc`) — ZWERYFIKOWANE
```bash
pdftotext -listenc                            # 24 kodowania: ASCII7, Latin1, UTF-8, Big5ascii, ...
pdftotext -enc Latin1 doc.pdf latin.txt       # dla starszych narzędzi oczekujących Latin1
pdftotext -eol dos doc.pdf dos.txt            # zakończenia CRLF (zweryfikowane: file -> CRLF)
```
UTF-8 jest domyślne (przepis 1) — `-enc` zmieniaj tylko dla systemu oczekującego innego kodowania.
`-eol dos` daje zakończenia Windows (potwierdzone `file` → „CRLF").

### Przepis 15 — przycięcie obszaru strony (`-x -y -W -H`) — ZWERYFIKOWANE
```bash
pdftotext -x 0 -y 0 -W 300 -H 150 doc.pdf naglowek.txt
```
Wyciąga tekst tylko z prostokąta (współrzędne w pikselach przy `-r`, domyślnie 72 DPI). Uwaga:
obszar musi FAKTYCZNIE zawierać tekst — próba na obszarze nad tekstem dała pusty wynik (tekst
zaczynał się niżej). Przydatne do wyciągania stałego pola (nr faktury z rogu) z serii dokumentów.

### Przepis 16 — tryb `-raw` dla nietypowego układu — ZWERYFIKOWANE
```bash
pdftotext -raw doc.pdf raw.txt
```
`-raw` odzwierciedla kolejność obiektów tekstowych w strumieniu PDF (bez rekonstrukcji wizualnej) —
czasem lepszy dla PDF z nietypowych generatorów, gdzie tryb domyślny gubi kolejność. Porównaj
z domyślnym, gdy wynik wygląda na „pomieszany".

### Przepis 17 — wsadowe wyciąganie tekstu z wielu PDF — ZWERYFIKOWANE (wzorzec)
```bash
for f in "$TMPDIR"/faktury/*.pdf; do
  txt="${f%.pdf}.txt"
  pdftotext -layout "$f" "$txt" && [ -s "$txt" ] || echo "PUSTY (skan?): $f"
done
```
Wsadowa ekstrakcja z kontrolą, czy wynik nie jest pusty (`[ -s ]` = plik ma rozmiar > 0). Puste
wyniki od razu wskazują pliki będące skanami, które wymagają OCR — dzięki temu w partii setek
faktur od razu wiesz, które trzeba przepuścić przez `tesseract`, zamiast odkrywać to później.
Przy `pdftotext` ~7 ms/stronę cała partia to sekundy; dla renderów wsadowych (`pdftoppm`) planuj
z zapasem, bo tam koszt jest o dwa rzędy wielkości wyższy.

### Przepis 18 — pełna diagnoza nieznanego PDF jednym ciągiem — ZWERYFIKOWANE (wzorzec)
```bash
echo "== INFO =="; pdfinfo doc.pdf | grep -iE 'Pages|Encrypted|Page size|Producer'
echo "== CZCIONKI =="; pdffonts doc.pdf
echo "== OBRAZY =="; pdfimages -list doc.pdf | head
echo "== TEKST (100 znaków) =="; pdftotext doc.pdf - | head -c 100
```
Cztery narzędzia w sekwencji dają pełny obraz nowego dokumentu: ile stron i czy zaszyfrowany
(`pdfinfo`), czy czcionki osadzone (`pdffonts`), czy są rastry/to skan (`pdfimages -list`), i czy
w ogóle jest warstwa tekstowa (`pdftotext`). To rutyna „poznaj plik", od której zaczynasz pracę
z każdym PDF od klienta, zanim zdecydujesz o dalszej ścieżce (OCR, odszyfrowanie, ekstrakcja).

## 6. Łączenie z innymi programami serwera

- **`tesseract`** — OCR na stronach z `pdftoppm -r 300`, gdy `pdftotext` zwraca pusty wynik (skan).
- **`qpdf`** — naprawa/szyfrowanie/łączenie zakresów przed lub po Poppler; pamiętaj o profilu
  AppArmor `qpdf` przy pracy poza `$HOME`/`/tmp` (skill `qpdf`) — Poppler tej restrykcji nie ma.
- **`tectonic`/`typst`/`weasyprint`/`pandoc`** — generują PDF; Poppler weryfikuje wynik
  (`pdfinfo` rozmiar strony, `pdffonts` osadzenie, `pdftotext` poprawność znaków, `pdftoppm` podgląd).
- **`rg`/`grep`/`jq`** — przeszukiwanie wyciągniętego tekstu; **`docling`** — pełna ekstrakcja
  strukturalna, gdy płaski tekst nie wystarcza.
- **`identify`/`magick`** — kontrola i obróbka PNG z `pdftoppm`.
- **`bramka`** — Poppler to narzędzia, nie kod; ale skrypt automatyzujący ekstrakcję (Python/JS/Go)
  przechodzi przez `bramka` jak każdy kod.
- **Weryfikacja wyniku**: `wc -c`/`wc -w` (niepusty tekst), `pdfinfo` (zgodna liczba stron),
  `pdffonts` (osadzenie przed drukiem), podgląd `pdftoppm` jako ostateczna kontrola.

## 7. Wydajność

- **`pdftotext`**: ~7 ms na stronę tekstu — praktycznie darmowe; wąskim gardłem bywa dopiero
  dokument o tysiącach stron.
- **`pdftoppm`**: koszt rośnie z KWADRATEM DPI (liczba pikseli). Strona Letter przy 150 DPI to
  ~60 ms; przy 300 DPI licz ~200–250 ms/stronę. Dla OCR wielostronicowego dokumentu to realne
  minuty — renderuj tylko potrzebne strony (`-f`/`-l`) i sprzątaj PNG.
- **`pdfimages` bez re-renderu** jest szybszy i zachowuje oryginalną jakość — zawsze wybieraj go
  zamiast `pdftoppm`, gdy chcesz osadzone obrazy, nie render całej strony.
- **`pdfunite`/`pdfseparate`** kopiują strony bez re-kompresji — szybkie nawet dla dużych plików.

## 8. Typowe błędy: objaw → przyczyna → naprawa

| Objaw | Przyczyna | Naprawa |
|---|---|---|
| pusty plik wynikowy (`wc -c` = 0) | PDF to skan bez warstwy tekstowej | OCR: `pdftoppm -r 300` → `tesseract` |
| `Command Line Error: Incorrect password` | PDF zaszyfrowany | `-upw HASŁO` (użytkownika) / `-opw` (właściciela) — przepis 6 |
| tekst „posklejany" / kolumny zlane | tryb domyślny nie oddał układu | `-layout`; dostrój `-colspacing` (mniejsza wartość) |
| kolejność akapitów pomieszana | nietypowy generator PDF | porównaj `-raw` z domyślnym (przepis 16) |
| krzaki zamiast polskich znaków w innym narzędziu | narzędzie oczekuje innego kodowania niż UTF-8 | `-enc Latin1` (lub inne z `-listenc`) |
| dziwne znaki `\f` w tekście | domyślne znaki wysuwu strony między stronami | `-nopgbrk` (przepis 13) |
| `-x -y -W -H` daje pusty wynik | obszar przycięcia nie zawiera tekstu / złe DPI | dobierz współrzędne do `-r`; sprawdź, gdzie jest tekst (`-bbox`) |
| PDF wygląda źle po druku u innych | czcionki nieosadzone (`emb=no`) | sprawdź `pdffonts` przed drukiem; osadź w narzędziu źródłowym |
| `pdftoppm` zapełnia dysk | wysokie DPI × wiele stron | ogranicz `-f`/`-l`, niższe `-r`, sprzątaj PNG z `$TMPDIR` |
| `Permission denied` przy zapisie | zapis do `~` (0750 od 29.09.2026) | zapisuj do `$TMPDIR` lub katalogu projektu |

## 9. Checklista

1. `export TMPDIR=/danaco/cache/konta/admin/tmp`; pliki wyjściowe tam, nie w `~`.
2. **Zawsze zacznij od `pdfinfo`** — liczba stron, `Encrypted`, rozmiar strony.
3. Zaszyfrowany? → `-upw`/`-opw` z hasłem.
4. Pusty wynik `pdftotext`? → to skan, idź w OCR (`pdftoppm -r 300` + `tesseract`).
5. Tabele/kolumny? → `-layout` (+ `-colspacing`) albo `-tsv`/`-bbox` do rekonstrukcji.
6. Zakres stron `-f`/`-l` przy dużych dokumentach; `-` (stdout) w potoku.
7. Render: `-r 150` podgląd, `-r 300` OCR; do pustego podkatalogu `$TMPDIR`.
8. Przed drukiem: `pdffonts` — wszystkie `emb=yes`.
9. Kodowanie inne niż UTF-8 tylko dla starszych narzędzi (`-enc`, `-listenc`).
10. Sprzątaj rendery/rozdzielone strony po użyciu (dysk 91–92%).

## 10. Ścieżka nauki

1. **`pdfinfo` najpierw.** Przepis 5 — naucz się czytać liczbę stron, szyfrowanie, rozmiar strony
   ZANIM cokolwiek wyciągniesz. To determinuje resztę.
2. **Tekst i potok.** Przepisy 1, 3 — podstawowa ekstrakcja, `-` do `grep`/`wc`. Sprawdzaj `wc -c`
   (pusty = skan).
3. **Układ.** Przepisy 2, 11, 16 — `-layout` vs `-raw` vs `-tsv`; kiedy który. To najczęstsza
   realna trudność (tabele, kolumny).
4. **Szyfrowanie.** Przepis 6 — `-upw`/`-opw`; różnica hasła użytkownika i właściciela.
5. **Render i obrazy.** Przepisy 7, 10 — `pdftoppm` (DPI!) i `pdfimages` (diagnoza skan/tekst,
   ekstrakcja bez re-renderu).
6. **Czcionki i druk.** Przepis 8 — `pdffonts`, dlaczego `emb=no` to ryzyko.
7. **Łączenie z ekosystemem.** Sekcja 6 — OCR (`tesseract`), struktura (`qpdf`/`docling`),
   weryfikacja PDF generowanych przez `tectonic`/`typst`. Poppler to warstwa czytająca; do zmian
   struktury sięgasz po `qpdf`.

## Licencja

Poppler (cała rodzina `pdftotext`/`pdfinfo`/`pdftoppm`/...) jest na licencji **GNU GPL v2/v3** —
użycie i wywoływanie jako zewnętrzny proces na serwerze jest wolne od ograniczeń; redystrybucja
zmodyfikowanego kodu samej biblioteki podlegałaby warunkom GPL.
