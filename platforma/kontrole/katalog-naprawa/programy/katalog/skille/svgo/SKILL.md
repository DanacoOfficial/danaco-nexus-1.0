---
name: svgo
description: >
  Optymalizacja plików SVG (usuwanie zbędnych metadanych, komentarzy, precyzji liczbowej, skracanie
  ścieżek) poleceniem `svgo` na serwerze Danaco. Użyj tego skilla, gdy trzeba: zmniejszyć wagę
  logo/ikon/ilustracji wektorowych przed publikacją na stronie (`svgo plik.svg`), przetworzyć cały
  katalog ikon naraz (`svgo -f katalog -r -o wyjście`), przygotować SVG jako Data URI do wstawienia
  bezpośrednio w CSS, zachować konkretne identyfikatory elementów potrzebne do animacji/odwołań przez
  `<use>` (bo domyślna optymalizacja może je usunąć/przemianować), albo zdiagnozować, dlaczego
  zoptymalizowany plik SVG wygląda inaczej niż oryginał (nadmiernie agresywna optymalizacja).
  Sięgaj po ten skill przy KAŻDYM pliku `.svg` trafiającym na stronę web Danaco — jest
  `obowiazkowy_dla: web` w rejestrze programów — zwłaszcza dla plików eksportowanych z Illustratora/
  Figmy, które zawsze zawierają dużo zbędnych danych.
---

# svgo — optymalizacja plików SVG na serwerze Danaco

## 1. Do czego służy, kiedy sięgać, a kiedy nie

SVGO (SVG Optimizer) czyści i minimalizuje pliki SVG, nie zmieniając renderowanego obrazu: usuwa
komentarze i blok `<metadata>`, przestrzenie nazw i atrybuty edytorów (`inkscape:`, `sodipodi:`,
atrybuty Illustratora), zbędną precyzję liczb zmiennoprzecinkowych, niewidoczne elementy (np. obrys
o szerokości bliskiej zeru), skraca zapis ścieżek (`path d="…"`) do równoważnej krótszej formy,
zamienia proste kształty na `<path>` tam, gdzie to krótsze, i spłaszcza zbędne grupy `<g>`. Narzędzie
działa na drzewie XML pliku, jest czysto tekstowo-geometryczne, lokalne i bardzo szybkie (pojedynczy
mały plik w 3–19 ms — patrz sekcja 7).

Kiedy sięgać:

- każdy plik `.svg` przed publikacją na stronie — logo, ikona, ilustracja wektorowa; w rejestrze
  programów svgo ma `obowiazkowy_dla: web`;
- pliki wyeksportowane z Figmy, Illustratora, Sketcha albo Inkscape — te narzędzia z założenia
  zostawiają dużo metadanych, warstw i nadmiarowej precyzji (zmierzone niżej: 77–78% redukcji);
- cały katalog ikon marki naraz (`-f`, `-r`), zwykle z `--multipass`;
- SVG generowany „w locie" przez inny program (np. `qrencode -t SVG`, `potrace`) przed włączeniem go
  do strony;
- gdy zoptymalizowany plik wygląda inaczej niż oryginał — do diagnozy, która wtyczka była zbyt
  agresywna (sekcja 8).

Kiedy NIE — i czym to zrobić zamiast svgo:

| Sytuacja | Zamiast svgo | Dlaczego |
|---|---|---|
| Konwersja rastra (PNG/JPEG) na wektor | `potrace` (bitmapa czarno-biała → SVG) | svgo tylko optymalizuje istniejący SVG, nie wektoryzuje |
| Render SVG do PNG (podgląd, miniatura) | `resvg` (PNG), `rsvg-convert` (PNG/PDF/EPS), `magick` | svgo zawsze zwraca SVG, nigdy rastra |
| Render SVG do PDF/EPS | `rsvg-convert`, `inkscape --export-type=pdf` | svgo nie tworzy formatów innych niż SVG |
| Oczyszczenie SVG z niezaufanego źródła przed osadzeniem (XSS) | dedykowany sanitizer po stronie web | **svgo domyślnie NIE usuwa `<script>` ani `onclick`** (sekcja 5, przepis 21) |
| Generowanie SVG od zera | biblioteka graficzna / generator | svgo optymalizuje, nie tworzy |
| Weryfikacja poprawności składni kodu / lint repozytorium | `bramka` | bramka sprawdza kod, nie grafikę — do plików `.svg` nie ma zastosowania |

## 2. Ścieżki na serwerze

| Element | Wartość (sprawdzone 29.09.2026) |
|---|---|
| Polecenie | `svgo` → `/danaco/programy/kod/node/bin/svgo` |
| Dowiązanie | `bin/svgo` to symlink do `../lib/node_modules/svgo/bin/svgo.js` (skrypt Node w pakiecie npm) |
| **Brak nakładki** | `bin/svgo` w katalogu programów Danaco (poza `kod/node/bin`) **nie istnieje** (`No such file or directory`) — inaczej niż np. `git-lfs`, svgo nie ma nakładki w katalogu `bin` programów Danaco; uruchamiasz go wprost z ekosystemu Node |
| Wersja | `svgo --version` → **4.1.0** |
| Środowisko | Node **v26.8.2** (svgo to aplikacja Node.js) |
| Wpis w rejestrze | `/danaco/programy/katalog/rejestr/grafika.json`, `"polecenie": "svgo"`, `"dzial": "grafika"`, `"obowiazkowy_dla": ["web"]` |
| Wywołanie z rejestru | `svgo -f ikony/ -o ikony-min/ --multipass` |
| Próba z rejestru | `svgo --version >/dev/null 2>&1` (status `dziala`) |
| Konfiguracja globalna | **brak** — nie ma `~/.svgo.config.*`, nie ma zmiennych `SVGO_*`; svgo szuka configu tylko w katalogu roboczym (sekcja 3) |

Ponieważ `~` (`/danaco/uzytkownik/admin`) jest zamknięty do zapisu, a svgo i tak nie pisze niczego do
katalogu domowego, żadna zmienna środowiskowa nie jest potrzebna do jego uruchomienia — w
przeciwieństwie do wielu programów Node svgo nie tworzy w `~` żadnego pliku cache ani configu.

## 3. Pliki tymczasowe i cache ($TMPDIR)

svgo **nie tworzy żadnej pamięci podręcznej ani plików tymczasowych** — całą pracę wykonuje w pamięci
i albo nadpisuje plik wejściowy w miejscu (bez `-o`), albo zapisuje do miejsca wskazanego przez `-o`
(plik, katalog albo `-` = stdout). Nie ma katalogu roboczego do sprzątania, nie ma stanu między
uruchomieniami. To jedna z niewielu aplikacji Node na tym serwerze, której nie trzeba przestawiać
zmienną cache.

Jedyny plik, jakiego svgo szuka automatycznie, to **config w katalogu roboczym**: `svgo.config.mjs`,
`svgo.config.js` albo `svgo.config.cjs`. Zweryfikowane 29.09.2026: gdy w bieżącym katalogu leży
`svgo.config.mjs`, svgo wczytuje go **bez** flagi `--config` (w teście `id="ikona-strzalka"` przetrwał
dzięki plikowi w katalogu, a po jego usunięciu został zminifikowany do `id="a"`). To znaczy, że
przypadkowy `svgo.config.*` w katalogu prób wpływa na kolejne uruchomienia — po eksperymencie z
configiem zawsze go usuwaj, żeby nie „zatruć" następnych testów.

Próby i pliki robocze tego skilla trzymaj wyłącznie w `$TMPDIR`
(`/danaco/cache/konta/admin/tmp`), konkretnie w `/danaco/cache/konta/admin/tmp/skille-proby/svgo/`.
Nigdy nie testuj w katalogu projektu (svgo bez `-o` nadpisuje pliki w miejscu!) ani w `~`. Pamiętaj,
że `$TMPDIR` jest czyszczony po 2 dniach — to dobre miejsce na próby, złe na cokolwiek, co ma przetrwać.

## 4. Przegląd opcji i podkomend

svgo nie ma podkomend — to jedno polecenie z flagami. Pełny zestaw z `svgo --help` (wersja 4.1.0):

| Flaga | Działanie |
|---|---|
| `svgo plik.svg` | Optymalizuje **w miejscu** (nadpisuje oryginał **bez ostrzeżenia i bez kopii zapasowej**), gdy nie podano `-o` |
| `-i, --input <PLIK…>` | Pliki wejściowe; `-` = stdin |
| `-s, --string <SVG>` | Wejście jako string SVG w argumencie (bez pliku na dysku) |
| `-o, --output <CEL…>` | Plik lub katalog wyjściowy; `-` = stdout. **Zawsze przy pierwszym uruchomieniu na nieznanym pliku**, żeby móc porównać przed/po |
| `-f, --folder <KAT>` | Optymalizuje i przepisuje wszystkie `*.svg` w katalogu |
| `-r, --recursive` | Z `-f` — schodzi też do podkatalogów |
| `--exclude <WZORZEC…>` | Z `-f` — pomija pliki pasujące do wyrażenia regularnego |
| `-p, --precision <N>` | Liczba cyfr po przecinku; nadpisuje parametry wtyczek |
| `--multipass` | Kilka przebiegów, aż wynik przestaje się zmieniać |
| `--pretty` | Czytelne, wcięte wyjście (do przeglądu, nie do produkcji) |
| `--indent <N>` | Wielkość wcięcia przy `--pretty` |
| `--datauri <FORMAT>` | Wynik jako Data URI: `base64`, `enc` (URI-encoded), `unenc` (surowy) |
| `--eol <lf\|crlf>` | Znak końca linii w wyjściu |
| `--final-newline` | Wymuś końcowy znak nowej linii |
| `-q, --quiet` | Tylko błędy, bez statystyk redukcji |
| `--config <PLIK>` | Własny config — **tylko** `.js`, `.mjs`, `.cjs` (NIE JSON) |
| `--show-plugins` | Lista wszystkich wtyczek i wyjście |
| `--no-color` | Wyjście bez kolorów ANSI |
| `-v, --version` / `-h, --help` | Wersja / pomoc |

**Uwaga — flagi, których NIE ma w 4.1.0:** nie istnieją `--enable` ani `--disable`. Włączanie i
wyłączanie wtyczek robi się **wyłącznie** przez plik configu (`--config` albo `svgo.config.mjs` w
katalogu). Kto szuka `--enable`/`--disable` (są w niektórych poradnikach dla starszych wersji), nie
znajdzie ich tutaj.

**Wtyczki.** svgo używa domyślnie zestawu `preset-default`. `svgo --show-plugins` (4.1.0) pokazuje
ponad 50 wtyczek; część należy do `preset-default` (oznaczona `(preset-default)`), część jest poza
nim i trzeba je dodać jawnie. Kluczowe w praktyce:

- **W `preset-default`:** `removeComments`, `removeMetadata`, `removeEditorsNSData`, `removeDoctype`,
  `cleanupNumericValues`, `convertColors`, `convertPathData`, `convertShapeToPath`, `collapseGroups`,
  `mergePaths`, `cleanupIds`, `removeUselessStrokeAndFill`, `removeHiddenElems`, `sortAttrs`.
- **Poza `preset-default` (dodaj osobnym wpisem):** `removeViewBox`, `removeDimensions`,
  `removeScripts`, `removeStyleElement`, `removeXMLNS`, `prefixIds`, `addAttributesToSVGElement`,
  `reusePaths`, `removeRasterImages`, `removeOffCanvasPaths`.

Zawsze uruchom `svgo --show-plugins` w zainstalowanej wersji przed pisaniem configu — przynależność
wtyczek do presetu zmienia się między wersjami głównymi svgo.

## 5. Przepisy krok po kroku (sprawdzone 29.09.2026)

Katalog prób: `P="$TMPDIR/skille-proby/svgo"; mkdir -p "$P"; cd "$P"`. Plik `logo.svg` użyty poniżej
to ręcznie napisany SVG w stylu eksportu z Illustratora: deklaracja XML, komentarz edytora, blok
`<metadata>`, przestrzenie nazw `inkscape:`, grupa `id="grupa-zbedna"`, koło z nadmierną precyzją
(`r="40.123456789"`) i niewidocznym obrysem (`stroke-width="0.000001"`), pusty `<rect fill="none">`.
Rozmiar wyjściowy: **888 B**.

### Przepis 1. Wersja i próba dostępności

```bash
svgo --version                       # 4.1.0
svgo --version >/dev/null 2>&1; echo $?   # 0 — próba z rejestru
```

To dokładnie próba zapisana w rejestrze (`svgo --version >/dev/null 2>&1`). Zwraca `4.1.0` i kod
wyjścia `0`, gdy svgo jest sprawny. Użyj jej w skryptach jako lekki test „czy narzędzie działa" przed
przetworzeniem wsadu — nie dotyka żadnego pliku.

### Przepis 2. Podstawowa optymalizacja z zapisem do nowego pliku

```bash
svgo logo.svg -o out.svg
# logo.svg: Done in 19 ms!  0.867 KiB - 77.3% = 0.197 KiB
wc -c logo.svg out.svg               # 888  ->  202
```

Zmierzona redukcja: **888 → 202 B (77,3%) w 19 ms**. W wyniku svgo usunął komentarz, `<metadata>`,
grupę `grupa-zbedna` i atrybuty edytora, przyciął `r="40.123456789"` do `r="40.123"`, skrócił kolor
`fill="#003366"` do `fill="#036"`, zamienił `<rect>` na `<path d="M10 10h80v80H10z"/>`, a niewidoczny
obrys (`stroke-width="0.000001"`) usunął w całości. **`viewBox` oraz `width`/`height` zostały
zachowane** — to bezpieczne domyślne zachowanie. Zawsze używaj `-o` przy pierwszym kontakcie z
nieznanym plikiem, żeby oryginał przetrwał do porównania (przepis 14).

### Przepis 3. Optymalizacja w miejscu (nadpisanie oryginału)

```bash
cp logo.svg wmiejscu.svg
svgo wmiejscu.svg                    # bez -o
wc -c wmiejscu.svg                   # 888  ->  202 (ten sam plik nadpisany)
```

Bez `-o` svgo nadpisuje plik wejściowy: `wmiejscu.svg` zmniejszył się z 888 do 202 B, a **oryginał
przepadł bezpowrotnie** — svgo nie pyta o potwierdzenie i nie robi kopii zapasowej. To pożądane w
haku pre-commit (chcemy, żeby do commita trafiła wersja zoptymalizowana) i w wywołaniu z rejestru
(`-f ikony/ -o ikony-min/` zapisuje obok, ale `svgo ikony/*.svg` bez `-o` nadpisałoby źródła). Przy
ręcznej pracy nad materiałami marki nadpisuj w miejscu dopiero po weryfikacji wizualnej (przepis 14).

### Przepis 4. Cały katalog ikon rekurencyjnie

```bash
mkdir -p ikony/pod ikony-min
cp logo.svg ikony/a.svg; cp logo.svg ikony/pod/b.svg
svgo -f ikony -r -o ikony-min
find ikony-min -type f            # ikony-min/a.svg  ikony-min/pod/b.svg
```

To wariant wywołania z rejestru. Zmierzone: przetworzył `a.svg` i zagnieżdżony `pod/b.svg`, oba do
202 B, **zachowując strukturę podkatalogów** w `ikony-min/`. Używaj tego trybu do jednorazowego
przygotowania całego zestawu ikon przed włączeniem do projektu, zamiast optymalizować pliki
pojedynczo. Bez `-r` svgo pominąłby podkatalog `pod/`.

### Przepis 5. Wsad z pomiarem czasu i sumaryczną redukcją

```bash
mkdir -p wsad100 wsad100-min
for i in $(seq 100); do cp logo.svg wsad100/i$i.svg; done
time svgo -f wsad100 -o wsad100-min -q      # ~0,41 s (wall clock)
du -sb wsad100 wsad100-min                  # 88800  ->  20200
```

Zmierzone: **100 plików w 0,41 s**, redukcja katalogu 88 800 → 20 200 B (≈77%). Nawet zestaw kilkuset
ikon web Danaco optymalizuje się w ułamku sekundy — koszt jest pomijalny, więc svgo można spokojnie
wpiąć w budowę strony albo hak gita. Flaga `-q` wycisza statystyki poszczególnych plików, zostawiając
tylko błędy — przy dużym wsadzie to czytelniejsze.

### Przepis 6. Wiele przebiegów (`--multipass`)

```bash
svgo logo.svg -o out-mp.svg --multipass
wc -c out.svg out-mp.svg             # 202  ==  202 (identyczne)
```

`--multipass` powtarza optymalizację, aż wynik przestaje się zmieniać. Na plikach testowych (proste
logo, a także zagnieżdżone transformacje z przepisu 20) **dawał wynik bajt w bajt identyczny** z
pojedynczym przebiegiem — pojedynczy przebieg już osiągał punkt stały. Mimo to jest w wywołaniu z
rejestru i warto go zostawić: kosztuje kolejne milisekundy, a na złożonych plikach, gdzie jedna
optymalizacja odblokowuje następną, potrafi ściągnąć jeszcze kilka procent. Traktuj go jako tanie
zabezpieczenie, nie jako gwarancję dodatkowej redukcji na każdym pliku.

### Przepis 7. Niższa precyzja liczb (`-p`)

```bash
svgo logo.svg -o out-p1.svg -p 1
# 0.867 KiB - 77.5% = 0.195 KiB ; r="40.1"
wc -c out-p1.svg                     # 200 (vs 202 domyślnie)
```

`-p 1` obniża liczbę cyfr po przecinku do jednej: `r="40.123"` stało się `r="40.1"`, plik zmalał do
200 B (77,5% wobec domyślnych 77,3%). Dla ikon o prostych kształtach `-p 1` zwykle nie wprowadza
widocznych artefaktów, ale dla szczegółowych map, portretów wektorowych i precyzyjnych krzywych niska
precyzja zniekształca kształt — tam zostaw domyślną albo ją podnieś. `-p` nadpisuje parametry wtyczek,
więc działa globalnie na wszystkie liczby w pliku.

### Przepis 8. Czytelny podgląd do code review (`--pretty`)

```bash
svgo logo.svg -o czytelny.svg --pretty --indent 2
wc -c czytelny.svg                   # 210 (większy niż 202!)
```

`--pretty --indent 2` daje sformatowany, wcięty SVG (element w osobnej linii) — łatwy do przejrzenia
w diffie lub PR. Zmierzone: 210 B, czyli **więcej** niż zbite 202 B, bo białe znaki coś ważą. Używaj
go tylko do przeglądu; **finalna wersja publikowana na stronie musi być bez `--pretty`**. To dobre
narzędzie, gdy chcesz zobaczyć, co dokładnie svgo zrobił ze strukturą pliku.

### Przepis 9. Potok stdin → stdout

```bash
cat logo.svg | svgo -i - -o - -q
# <svg …><circle …/><path fill="none" d="M10 10h80v80H10z"/></svg>
```

`-i -` czyta z stdin, `-o -` pisze na stdout — svgo wpina się w potok bez pliku pośredniego. Przydatne,
gdy SVG przychodzi z innego polecenia (przepisy 18–19) albo idzie dalej do kolejnego narzędzia.
Dodaj `-q`, żeby na stdout znalazł się tylko SVG, bez komunikatu statusu miksującego się z danymi.

### Przepis 10. Data URI base64 do CSS

```bash
svgo -i logo.svg -o - --datauri base64 -q
# data:image/svg+xml;base64,PHN2ZyB4bWx…
```

Zwraca gotowy `data:image/svg+xml;base64,…` do wklejenia jako `background-image: url("…")` w CSS —
bez osobnego żądania HTTP o plik. `-q` jest tu konieczne, żeby stdout zawierał wyłącznie Data URI.
Base64 sprawdza się przy małych ikonach wielokrotnie używanych w stylach; dla dużych plików rozważ
wariant `enc` (przepis 11), który bywa krótszy dla SVG.

### Przepis 11. Data URI: `enc` vs `unenc`

```bash
svgo -i logo.svg -o - --datauri enc -q
# data:image/svg+xml,%3Csvg%20xmlns%3D%22…
svgo -i logo.svg -o - --datauri unenc -q
# data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" …>
```

`enc` daje Data URI z procentowym kodowaniem znaków (`%3C` zamiast `<`) — bezpieczne wszędzie,
zwykle krótsze od base64 dla tekstu SVG. `unenc` wstawia surowy SVG po przecinku — najkrótsze, ale
działa tylko tam, gdzie znaki `<`, `>`, `"` nie kolidują ze składnią (np. `url("…")` w CSS z
apostrofami). Do CSS najczęściej wybieraj `enc`; base64 tylko, gdy narzędzie docelowe nie akceptuje
kodowania procentowego.

### Przepis 12. Wejście jako string (`-s`), bez pliku

```bash
svgo -s '<svg xmlns="http://www.w3.org/2000/svg"><rect width="10" height="10" fill="#ff0000"/></svg>' -o - -q
# <svg xmlns="http://www.w3.org/2000/svg"><path fill="red" d="M0 0h10v10H0z"/></svg>
```

`-s` bierze SVG wprost z argumentu — przydatne, gdy grafika powstaje w skrypcie i nie chcesz pliku
pośredniego. Zmierzone przy okazji: `fill="#ff0000"` svgo skrócił do `fill="red"` (nazwa koloru CSS
krótsza niż hex), a `<rect>` zamienił na `<path>`. To pokazuje, że `convertColors` potrafi zamienić
hex na nazwę koloru, jeśli jest krótsza — warto o tym pamiętać, gdy w code review „znika" spodziewany
zapis heksadecymalny.

### Przepis 13. Pominięcie już zoptymalizowanych plików (`--exclude`)

```bash
mkdir -p mix mix-out
cp logo.svg mix/zrodlo.svg; cp out.svg mix/gotowy-min.svg
svgo -f mix -o mix-out --exclude '.*-min\.svg$'
ls mix-out                           # tylko zrodlo.svg
```

`--exclude` przyjmuje wyrażenie regularne i działa z `-f`: powyżej przetworzył `zrodlo.svg`, a
`gotowy-min.svg` pominął. Używaj go, gdy w jednym katalogu mieszają się pliki źródłowe i już
zoptymalizowane (typowe przy iteracyjnej pracy nad zestawem ikon) — unikasz podwójnego przetwarzania.
Wzorzec dopasowuje się do nazwy pliku, więc `.*-min\.svg$` łapie każdy plik kończący się na `-min.svg`.

### Przepis 14. Weryfikacja wizualna: render do PNG i porównanie pikseli

```bash
resvg logo.svg przed.png             # oryginał
resvg out.svg  po.png                # wersja z przepisu 2
magick compare -metric AE przed.png po.png diff.png    # 0
```

To najważniejszy przepis dla materiałów marki. `resvg` renderuje oryginał i wersję zoptymalizowaną do
PNG, a `magick compare -metric AE` liczy piksele różniące się między nimi: **`0` = obrazy identyczne**
(zmierzone dla pary `logo.svg`/`out.svg` z przepisu 2 — oba PNG po 1414 B, różnica 0 pikseli). Rób to zawsze przy pierwszym
pliku z nowego źródła (np. pierwszy eksport z Figmy), zanim zoptymalizujesz cały zestaw bez sprawdzania
każdego. To jedyny obiektywny dowód, że agresywność domyślnej optymalizacji jest bezpieczna dla danego
stylu plików.

### Przepis 15. Realny eksport z Inkscape

```bash
# zrodlo-ink.svg: ręczny SVG 200x200 (koło + zaokrąglony prostokąt), ok. 200 B
inkscape zrodlo-ink.svg --export-type=svg --export-filename=ink-dirty.svg --vacuum-defs
svgo ink-dirty.svg -o ink-min.svg
wc -c ink-dirty.svg ink-min.svg      # 893  ->  194
```

Zmierzone na realnym round-tripie przez Inkscape 1.4.3: zapisany plik miał 893 B i pełny bagaż
(`sodipodi:namedview`, `xmlns:inkscape`, `xmlns:sodipodi`, `id="svg1"`, `docname`), a svgo ściął go do
**194 B — redukcja 78,3%**. To potwierdza regułę: pliki prosto z edytora wektorowego zawsze warto
przepuścić przez svgo, bo edytor zapisuje mnóstwo danych roboczych, których strona nie potrzebuje.
Redukcja 77–78% jest tu typowa, nie wyjątkowa.

### Przepis 16. Responsywność: usuń wymiary, ale ZACHOWAJ viewBox (`removeDimensions`)

```bash
cat > cfg-dim.mjs << 'EOF'
export default { plugins: [ "preset-default", "removeDimensions" ] };
EOF
svgo logo.svg -o out-dim.svg --config cfg-dim.mjs -q
# <svg … viewBox="0 0 100 100"> — bez width/height, z viewBox
```

`removeDimensions` (poza `preset-default`) usuwa `width`/`height`, **zostawiając `viewBox`** —
zmierzone: wynik ma `viewBox="0 0 100 100"` bez sztywnych wymiarów. To pożądane dla ikon i logo
skalowanych przez CSS (`width: 100%`), bo `viewBox` daje proporcje, a brak `width`/`height` pozwala
CSS dyktować rozmiar. To bezpieczna wtyczka „responsywna" — odwrotność pułapki z przepisu 17.

### Przepis 17. Pułapka responsywności: `removeViewBox`

```bash
cat > cfg-vb.mjs << 'EOF'
export default { plugins: [ "preset-default", "removeViewBox" ] };
EOF
svgo logo.svg -o out-novb.svg --config cfg-vb.mjs -q
# <svg … width="100" height="100"> — viewBox USUNIĘTY
```

`removeViewBox` robi coś dokładnie odwrotnego i **łamie skalowanie**: zmierzone — usunął `viewBox`,
zostawił `width`/`height`. SVG bez `viewBox` nie przeskaluje się proporcjonalnie w CSS (`width: 100%`
bez `viewBox` nie zadziała jak trzeba). Domyślnie svgo tego **nie** robi (dlatego `viewBox` przetrwał
w przepisie 2), i słusznie — nie włączaj `removeViewBox` dla ikon/logo skalowanych przez CSS. To
najczęstsza „samobójcza" optymalizacja SVG na web.

### Przepis 18. Zachowanie ID dla odwołań z INNYCH plików (`cleanupIds: false`)

```bash
# sprite.svg: <defs><path id="ikona-strzalka" …/></defs><use href="#ikona-strzalka"/>
svgo sprite.svg -o sprite-def.svg -q
#   -> <defs><path id="a" …/></defs><use href="#a"/>   (ID zminifikowany!)
cat > cfg-ids.mjs << 'EOF'
export default { plugins: [ { name: "preset-default", params: { overrides: { cleanupIds: false } } } ] };
EOF
svgo sprite.svg -o sprite-keep.svg --config cfg-ids.mjs -q
#   -> id="ikona-strzalka" ZACHOWANY
```

Kluczowa zmierzona różnica: domyślnie `cleanupIds` **zminifikował** `id="ikona-strzalka"` do `id="a"`
i jednocześnie poprawił odwołanie `<use href="#a">` — odwołania **wewnątrz tego samego pliku są
bezpieczne**, bo svgo aktualizuje jedno i drugie. Problem powstaje przy odwołaniach z ZEWNĄTRZ: jeśli
inny plik HTML/SVG woła `<use href="sprite.svg#ikona-strzalka">`, po minifikacji ID stanie się `#a`
i odwołanie się zepsuje. Dla sprite'ów/symboli używanych między plikami, dla animacji SMIL/CSS
odwołujących się po nazwie i dla SVG manipulowanego z JS zawsze wyłączaj `cleanupIds` przez `overrides`
(wtyczka jest w `preset-default`, więc `overrides` jest tu właściwą drogą — inaczej niż w przepisie 19).
Dodatkowa obserwacja: nieużywany `id` w `<defs>` (bez żadnego `<use>`) svgo w 4.1.0 **zostawił** bez
zmian — zachowanie bywa subtelne, więc nie zgaduj, tylko sprawdź `grep id= przed/po`.

### Przepis 19. Config w katalogu roboczym (auto-wczytanie, bez `--config`)

```bash
cp cfg-ids.mjs svgo.config.mjs        # nazwa rozpoznawana automatycznie
svgo sprite.svg -o - -q               # id="ikona-strzalka" — config zadziałał bez --config
rm -f svgo.config.mjs                 # posprzątaj, żeby nie wpływał na inne pliki
```

Zweryfikowane: `svgo.config.mjs` w bieżącym katalogu jest wczytywany automatycznie — ID przetrwało bez
podawania `--config`, a po usunięciu pliku svgo znów minifikował je do `id="a"`. To wygodne dla stałej
konfiguracji projektu (jeden `svgo.config.mjs` w korzeniu), ale niebezpieczne w katalogu prób: zapomniany
config po cichu zmienia wynik kolejnych uruchomień. Po każdym eksperymencie z configiem usuwaj plik albo
pracuj w osobnym katalogu.

### Przepis 20. Pułapka konfiguracji: wtyczka spoza presetu przez `overrides`

```bash
cat > cfg-zle.mjs << 'EOF'
export default { plugins: [ { name: "preset-default", params: { overrides: { removeViewBox: false } } } ] };
EOF
svgo logo.svg -o /dev/null --config cfg-zle.mjs
# You are trying to configure removeViewBox which is not part of preset-default.
# Try to put it before or after, for example  plugins: [ {name:'preset-default'}, 'removeViewBox' ]
```

Zmierzone ostrzeżenie (dosłownie): próba sterowania `removeViewBox` przez `overrides` wewnątrz
`preset-default` **nie działa** — svgo wypisuje ostrzeżenie i ignoruje wpis (optymalizacja i tak
przebiega). Powód: `removeViewBox`, `removeDimensions`, `removeScripts`, `prefixIds` i inne są POZA
`preset-default`, więc dodaje się je jako **osobny wpis** w tablicy `plugins` (jak w przepisach 16–17),
a nie przez `overrides`. `overrides` służy tylko do wtyczek NALEŻĄCYCH do presetu (np. `cleanupIds`,
przepis 18). Zawsze sprawdź `--show-plugins`, zanim zdecydujesz, którą drogą skonfigurować wtyczkę.

### Przepis 21. svgo NIE jest sanitizerem: `<script>` i `onclick` zostają

```bash
# zlosliwy.svg: <script>alert('xss')</script><rect onclick="steal()"/><style>.x{fill:red}</style>
svgo zlosliwy.svg -o dom.svg -q
#   -> <script>alert('xss')</script> … onclick="steal()" … <style> — WSZYSTKO ZOSTAJE
cat > cfg-sec.mjs << 'EOF'
export default { plugins: [ "preset-default", "removeScripts", "removeStyleElement" ] };
EOF
svgo zlosliwy.svg -o czysty.svg --config cfg-sec.mjs -q
#   -> <svg …><path d="M0 0h10v10H0z"/></svg> — script, onclick i style usunięte
```

Zmierzone i ważne dla bezpieczeństwa: **domyślny `preset-default` NIE usuwa `<script>`, atrybutów
zdarzeń (`onclick`) ani `<style>`** — wszystko przetrwało pierwsze wywołanie. Dopiero dodanie
`removeScripts` (usuwa `<script>` i atrybuty `on*`) oraz `removeStyleElement` wyczyściło plik. Mimo to
**nie traktuj svgo jako narzędzia bezpieczeństwa**: do SVG z niezaufanego źródła (upload użytkownika)
użyj dedykowanego sanitizera; svgo z tymi wtyczkami to pomoc, nie gwarancja pełnego oczyszczenia z
wektorów XSS.

### Przepis 22. Idempotencja i obsługa błędów

```bash
svgo out.svg -o out2.svg -q; diff out.svg out2.svg && echo IDENTYCZNE   # IDENTYCZNE
echo 'to nie jest svg <<<' > zly.svg; svgo zly.svg -o /dev/null; echo $?
# SvgoParserError: zly.svg:1:1: Non-whitespace before first tag.   exit=1
: > pusty.svg; svgo pusty.svg -o pusty-out.svg; echo $?
# 0 KiB - NaN% = 0 KiB   exit=0   (pusty plik przechodzi po cichu)
```

svgo jest **idempotentny**: ponowna optymalizacja już zoptymalizowanego pliku dała bajt w bajt ten sam
wynik (202 → 202) — dlatego bezpiecznie wpina się w hak pre-commit, który może uruchomić się wielokrotnie.
Na zepsutym pliku zgłasza `SvgoParserError` z numerem linii i **kodem wyjścia 1** (do wychwycenia w
skrypcie). Uwaga na przypadek brzegowy: **pusty plik** nie jest błędem — svgo wypisuje `NaN%`, kończy
z kodem `0` i tworzy pusty wynik; jeśli filtrujesz wsad, sam odrzuć pliki o zerowym rozmiarze.

## 6. Integracja z innymi programami serwera

svgo optymalizuje wektor; sąsiednie narzędzia grafiki na serwerze renderują, wektoryzują i weryfikują.
Typowy łańcuch: **eksport z edytora → `svgo` → weryfikacja renderem → publikacja**.

| Program | Rola względem svgo | Kierunek |
|---|---|---|
| `inkscape` (1.4.3, grafika) | Edytor wektorowy; eksport z niego (round-trip dodaje `sodipodi:`/`inkscape:`) czyści dopiero svgo (przepis 15). Sam robi też SVG→PNG/PDF/EPS i „tekst na krzywe" | wejście do svgo / alternatywa do rastra |
| `resvg` (0.48, grafika) | Wierny render SVG→**PNG** (filtry, maski, gradienty, fonty systemowe). Renderuje tekst, z którym nie radzi sobie prostszy konwerter. Używany do weryfikacji wizualnej (przepis 14) | po svgo |
| `rsvg-convert` | SVG→PNG i **PDF/EPS** (resvg robi tylko PNG) | po svgo |
| `magick` / `convert` (ImageMagick) | `magick compare -metric AE` liczy różnicę pikseli między renderem przed/po (przepis 14); ogólne operacje rastrowe | weryfikacja |
| `qrencode` | `qrencode -t SVG` generuje kod QR jako SVG; svgo go zmniejsza — zmierzone: 19 383 → 4 353 B (77,5%) w 102 ms | wejście do svgo |
| `potrace` (1.16) | Wektoryzacja bitmapy czarno-białej → SVG; wynik warto przepuścić przez svgo | wejście do svgo |
| `logo3d` (3d) | Robi scenę 3D (Blender Cycles) z **SVG albo napisu**; czysty, zoptymalizowany SVG importuje się pewniej niż plik z bagażem edytora | svgo przed logo3d |
| `sd-cpp` (ai) | Generuje **raster** (obrazy/tła, Z-Image/FLUX/Qwen z GGUF na CPU). Formaty się nie stykają — svgo nie dotyka rastra; użycie jest komplementarne: raster jako tło, zoptymalizowany SVG jako wektor na wierzchu | równolegle, nie łańcuch |
| `bramka` | **Nie dotyczy.** bramka sprawdza kod, nie grafikę — do plików `.svg` nie ma zastosowania | — |

Wpięcie w hak gita (`lefthook`, standard na serwerze) jest naturalne dzięki idempotencji (przepis 22):
`svgo --multipass {staged_files} && git add {staged_files}` w `pre-commit` daje zoptymalizowane SVG w
każdym commicie, a wielokrotne uruchomienie niczego nie psuje.

## 7. Wydajność

svgo jest szybki, czysto CPU i lokalny — **bez ruchu sieciowego, bez cache, bez plików tymczasowych**
(sekcja 3). Zmierzone czasy 29.09.2026 na tym serwerze:

- pojedynczy mały plik (logo/ikona): **3–19 ms** (pierwszy plik w partii wolniejszy — rozgrzewka Node);
- **100 ikon**: 0,41 s (wall clock), redukcja katalogu 88 800 → 20 200 B;
- kod QR 19 KB: 102 ms, redukcja do 4 353 B (77,5%).

Typowa redukcja dla plików z narzędzi projektowych (Illustrator, Figma, Inkscape) to **77–78%** bez
straty jakości wizualnej — potwierdzone renderem (przepis 14, różnica 0 pikseli). Koszt jest na tyle
mały, że svgo można trzymać w pętli budowy strony albo w haku pre-commit nawet dla setek plików.
`--multipass` dokłada kolejny przebieg (milisekundy); na prostych plikach nie zmienia wyniku, na
złożonych może ściągnąć jeszcze parę procent. W trybie `-f` svgo przetwarza pliki po kolei (widać to po
osobnym komunikacie statusu dla każdego pliku), a nie ładuje całego katalogu naraz.

## 8. Typowe błędy: objaw → przyczyna → naprawa

| Objaw | Przyczyna | Naprawa |
|---|---|---|
| `SvgoParserError: …: Non-whitespace before first tag.`, exit 1 | Plik nie jest poprawnym SVG (śmieci przed `<svg`, uszkodzony XML) | Sprawdź plik (`head`); to nie SVG albo jest uszkodzony |
| `0 KiB - NaN% = 0 KiB`, exit 0, pusty wynik | Plik wejściowy pusty (0 B) | To nie błąd svgo — odrzuć puste pliki przed wsadem (`find -size +0`) |
| `You are trying to configure X which is not part of preset-default` | Wtyczka spoza presetu (np. `removeViewBox`) sterowana przez `overrides` | Dodaj ją jako osobny wpis w `plugins`, nie przez `overrides` (przepis 20) |
| `--config` ignorowany / błąd wczytania | Config w JSON albo złe rozszerzenie | Config musi być `.js`/`.mjs`/`.cjs` z `export default {…}` — NIE JSON |
| Nie działa `--enable`/`--disable` | Tych flag nie ma w 4.1.0 | Włączaj/wyłączaj wtyczki przez plik configu (sekcja 4, przepis 18) |
| SVG skaluje się źle w CSS, znikł `viewBox` | Włączony `removeViewBox` (albo był w źródle) | Nie włączaj `removeViewBox`; dla responsywnych użyj `removeDimensions` (przepisy 16–17) |
| `<use href="plik.svg#id">` z innego pliku nie działa po optymalizacji | `cleanupIds` zminifikował ID (`#a`) | `cleanupIds: false` przez `overrides` dla sprite'ów/symboli (przepis 18) |
| Element „zniknął" albo zmienił wygląd | Zbyt agresywna wtyczka dla tego pliku | Render przed/po (przepis 14), potem wyłączaj podejrzane wtyczki po kolei (`removeUselessStrokeAndFill`, `convertPathData` z niską `-p`, `inlineStyles`) |
| `<script>`/`onclick` przetrwały w pliku z uploadu | svgo domyślnie NIE sanityzuje | `removeScripts`+`removeStyleElement`, a dla niezaufanych źródeł dedykowany sanitizer (przepis 21) |
| Wynik zależy od katalogu, w którym uruchamiam | W katalogu leży `svgo.config.mjs/.js/.cjs` wczytywany automatycznie | Usuń config albo pracuj w czystym katalogu (przepis 19) |
| Oryginał przepadł | `svgo plik.svg` bez `-o` nadpisał plik w miejscu | Zawsze `-o` przy pierwszym uruchomieniu; nadpisuj po weryfikacji (przepisy 2–3) |

## 9. Checklista

- [ ] Pierwsze uruchomienie na nieznanym pliku: zapis przez `-o` do nowego pliku, nigdy nadpisanie w miejscu.
- [ ] Dla logo i elementów identyfikacji marki: weryfikacja wizualna renderem (`resvg` + `magick compare -metric AE` = 0) przed publikacją.
- [ ] Sprite/symbol odwoływany z innych plików, animacja po ID, SVG sterowany z JS: `cleanupIds: false` przez `overrides`.
- [ ] SVG skalowany przez CSS: `viewBox` zostaje; ewentualnie `removeDimensions`, nigdy `removeViewBox`.
- [ ] Wtyczka spoza `preset-default`: osobny wpis w `plugins`, nie `overrides`; potwierdzone przez `--show-plugins`.
- [ ] Config to `.js`/`.mjs`/`.cjs`, nie JSON; przypadkowy `svgo.config.*` w katalogu usunięty po próbach.
- [ ] SVG z niezaufanego źródła: pamiętać, że svgo nie jest sanitizerem (`removeScripts` to nie wszystko).
- [ ] Wsad katalogu: `-f`, `-r`, `--multipass` (jak w wywołaniu z rejestru), zapis do osobnego katalogu `-o`.
- [ ] Próby wyłącznie w `$TMPDIR/skille-proby/svgo/`, nigdy w projekcie ani w `~`.
- [ ] Kod wyjścia sprawdzony w skryptach (1 = błąd parsera; pusty plik daje 0, filtruj osobno).

## 10. Ścieżka nauki

1. **Podstawa (5 min).** Przepisy 1–3: `--version`/próba, `svgo plik.svg -o out.svg`, świadomość nadpisywania w miejscu bez `-o`.
2. **Wsad i pomiar.** Przepisy 4–5, 15: `-f -r -o`, czas i sumaryczna redukcja, realny eksport z Inkscape (78,3%).
3. **Sterowanie wynikiem.** Przepisy 6–8: `--multipass`, `-p` (precyzja), `--pretty` do przeglądu.
4. **Wyjście do web.** Przepisy 9–12: stdin/stdout, `--datauri base64`/`enc`/`unenc`, `-s`; konwersja `#ff0000`→`red`.
5. **Konfiguracja i pułapki.** Przepisy 16–20: `removeDimensions` vs `removeViewBox` (responsywność), `cleanupIds` a odwołania między plikami, auto-config w katalogu, `overrides` tylko dla wtyczek z presetu.
6. **Bezpieczeństwo i odporność.** Przepisy 13, 21–22: `--exclude`, „svgo to nie sanitizer", idempotencja i kody wyjścia.
7. **Weryfikacja i integracja.** Przepis 14 i sekcja 6: render `resvg` + `magick compare`, łańcuch z `qrencode`/`potrace`/`inkscape`/`logo3d`, wpięcie w hak `lefthook`.

## 11. Licencja

svgo — **MIT**: wolne do użytku komercyjnego, dowolna modyfikacja i redystrybucja pod warunkiem
zachowania noty licencyjnej. Wersja **4.1.0** na tym serwerze to bieżąca gałąź svgo: config wyłącznie
jako `.js`/`.mjs`/`.cjs` (nie JSON), brak flag `--enable`/`--disable` (konfiguracja tylko przez plik),
zestaw `preset-default` z wtyczkami `removeViewBox`, `removeDimensions`, `removeScripts`, `prefixIds`
poza presetem. Silnik uruchomieniowy to Node.js **v26.8.2**; svgo nie wymaga sieci ani żadnej zmiennej
środowiskowej i nie zapisuje niczego poza plikiem wynikowym.
