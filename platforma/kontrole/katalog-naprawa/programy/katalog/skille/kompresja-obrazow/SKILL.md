---
name: kompresja-obrazow
description: Nowoczesne kodery obrazu z projektu libjxl (cjxl — JPEG XL, cjpegli — jpegli/JPEG nowej generacji) i wsadowy koder wieloformatowy rimage (MozJPEG, WebP, AVIF, OxiPNG, JPEG XL, QOI) do przygotowania zdjęć i grafiki pod stronę WWW, e-mail albo archiwum bez utraty jakości. Sięgaj po ten skill, gdy trzeba: dociążyć zdjęcia klienta na stronę mniejszymi plikami niż zwykły JPEG/PNG przy tej samej jakości, bezstratnie przepakować istniejące JPEG-i (mniejszy plik, ten sam bit po dekompresji), wsadowo przeskalować i skonwertować cały katalog zdjęć do AVIF/WebP jednym poleceniem, albo dobrać docelowy format i jakość dla nowego eksportu grafiki. Nie do poprawy jakości już skompresowanego, zniszczonego pliku (kompresja jest zawsze stratna w jedną stronę) — do tego brak narzędzia na tym serwerze poza ręczną korektą w `gimp`/`magick`.
---

# kompresja-obrazow — cjxl, cjpegli, rimage

## 1. Do czego służy ta paczka i kiedy sięgać

Trzy programy tworzą razem **linię produkcyjną nowoczesnej kompresji obrazu** — od pojedynczego,
precyzyjnie dobranego pliku po wsadowe przetworzenie całego katalogu:

- **`cjxl`** (koder JPEG XL, projekt libjxl) — najbardziej uniwersalny format nowej generacji:
  potrafi być **matematycznie bezstratny** (w tym bezstratne przepakowanie istniejącego JPEG-a,
  odwracalne co do bitu), **wizualnie bezstratny** (niewidoczna strata przy realnej oszczędności
  miejsca) albo świadomie stratny z precyzyjną kontrolą przez parametr dystansu percepcyjnego.
- **`cjpegli`** (koder jpegli, też projekt libjxl) — zwykły **JPEG**, ale kodowany silnikiem
  jpegli zamiast klasycznego libjpeg: przy tej samej jakości wizualnej plik wychodzi zwykle o
  20–30% mniejszy, a format wynikowy to nadal zwyczajny `.jpg` czytany przez każdą przeglądarkę i
  każdy stary program — bez potrzeby wspierania nowego formatu po stronie odbiorcy.
- **`rimage`** — jeden wiersz poleceń, wiele koderów (MozJPEG, WebP, AVIF, JPEG XL, OxiPNG, QOI,
  Farbfeld, PPM) z wbudowanym **skalowaniem, kwantyzacją palety i przetwarzaniem wsadowym całych
  katalogów** — narzędzie z wyboru, gdy trzeba przygotować **wiele plików naraz** w jednym
  poleceniu zamiast wywoływać osobny koder dla każdego formatu.

**Mocne strony całej paczki:**

- Wszystkie trzy to natywne binaria (C++/Rust), zero zależności od sieci czy modeli AI, działają
  na CPU w ułamkach sekundy dla zdjęć rzędu megapiksela (potwierdzone w przepisach niżej: 20–200 ms
  na plik).
- `cjxl`/`cjpegli` dają **pomiarowo lepszy stosunek jakości do rozmiaru** niż klasyczne kodery: w
  teście z sekcji 5 ten sam plik przy widocznie mniejszym rozmiarze osiąga wyższy wynik
  SSIMULACRA2 niż JPEG z `magick -quality 85`.
- `rimage` **skaluje i konwertuje w jednym poleceniu** — nie trzeba osobno wywoływać `magick
  -resize` przed każdym koderem.
- Bezstratne przepakowanie JPEG przez `cjxl --lossless_jpeg=1` daje **realną oszczędność miejsca
  (w teście ok. 19%) bez żadnej straty jakości i bez utraty możliwości odzyskania identycznego
  pliku JPEG** — dobre do archiwizacji dużych bibliotek zdjęć klienta.

**Kiedy NIE używać tej paczki i czym zastąpić:**

- **Dowolna edycja treści obrazu** (kadrowanie, znak wodny, tekst, kompozycja) — to robi `magick`
  albo `gimp`; ta paczka tylko koduje/dekoduje piksele, które już masz gotowe.
- **Ostateczna optymalizacja PNG bez zmiany formatu** — `oxipng`/`pngquant`/`optipng` mają skille
  własne (`rimage oxipng` też to potrafi, ale jeśli PNG to jedyny format docelowy, samodzielne
  narzędzie bywa wygodniejsze w prostych skryptach).
- **Klasyczny JPEG z pełną kontrolą przez libjpeg-turbo/MozJPEG bez jpegli** — `jpegoptim` (dogniata
  istniejące JPEG-i) albo `magick -quality`; `cjpegli` **zastępuje** `jpegoptim` tylko przy **nowym**
  eksporcie z grafiki źródłowej, nie przy douszczelnianiu gotowego JPEG-a (patrz `kiedy_NIE_uzywac`
  w rejestrze programu — dosłownie: „optymalizacja już istniejących JPEG — jpegoptim”).
- **WebP/AVIF z bardzo drobną kontrolą pojedynczych parametrów kodeka** (np. film grain w AVIF) —
  `cwebp`/`avifenc` mają więcej surowych przełączników niż `rimage`, który celowo upraszcza API
  kosztem części zaawansowanych opcji.
- **Ocena, czy kompresja faktycznie nie zepsuła obrazu** — to osobny skill **`jakosc-obrazu-metryki`**
  (`butteraugli`, `ssimulacra2`, `ocena-estetyki`) — naturalne uzupełnienie tej paczki, patrz
  sekcja 7.

## 2. Uruchamianie na serwerze Nexusa

| Program | Polecenie w PATH | Wersja (zweryfikowana) | Program źródłowy |
|---|---|---|---|
| `cjxl` | `/danaco/programy/bin/cjxl` | libjxl **0.12.0** (`cjxl --version`) | `/danaco/programy/grafika/libjxl/program/cjxl` |
| `djxl`, `jxlinfo` | `/danaco/programy/bin/djxl`, `jxlinfo` | ten sam pakiet libjxl 0.12.0 | tamże |
| `cjpegli` / `djpegli` | `/danaco/programy/bin/cjpegli` | libjxl **0.11.2** (silnik jpegli, numeracja wydania niezależna od `cjxl`) | tamże |
| `rimage` | `/danaco/programy/bin/rimage` | **0.14.0** (`rimage --version`) | `/danaco/programy/grafika/rimage/program/rimage` |

Wszystkie trzy to samodzielne pliki binarne bez modeli AI i bez własnych plików konfiguracyjnych —
nie potrzebują `python-<nazwa>` ani żadnego środowiska domenowego. Praca w pełni bezokienna, tylko
CPU, bez dostępu do sieci (nie łączą się z niczym same z siebie).

## 3. Warunki pracy agenta (piaskownica)

Zgodnie z instrukcją Nexusa agent widzi wyłącznie katalog roboczy zadania (do zapisu, znika po
zadaniu), `/danaco/programy` (programy, modele, materiały), `/usr` i `/etc` tylko do odczytu, oraz
własny `/tmp`; sieć wyłącznie przez pośrednika na portach 80/443 (tu niepotrzebna — te trzy programy
nie łączą się z siecią). Liczy się tylko CPU. Limity `run_program`: domyślnie 600 s (do 3600 s przy
jawnym podniesieniu), najwyżej 40 plików i 1,5 GB wyników łącznie, z wyjścia programu wraca ostatnie
6000 znaków.

Dla tej paczki praktyczne znaczenie ma głównie limit **plików i rozmiaru wyników**: `rimage` przy
przetwarzaniu całego katalogu zdjęć klienta (setki plików) łatwo przekroczy 40 plików wynikowych w
jednym wywołaniu `run_program` — dziel duże partie na mniejsze wsady (np. po 30 plików) albo pakuj
wynik do ZIP przed zwróceniem (`jako_zip` po stronie mechanizmu wywołania). Same programy są na tyle
lekkie (patrz czasy w sekcji 5 — pojedyncze zdjęcie to dziesiątki–setki milisekund), że limit czasu
600 s praktycznie nigdy nie jest problemem nawet dla kilkuset plików w jednym wywołaniu `rimage`;
problemem bywa wyłącznie limit **liczby/rozmiaru plików wynikowych**, nie czas. `nice`/`ionice` nie
są potrzebne — żaden z trzech programów nie obciąża procesora na tyle, by wymagało to ograniczenia
(to nie są modele AI ani renderery).

## 4. Przegląd opcji istotnych w praktyce

### 4.1 `cjxl` — JPEG XL

| Opcja | Działanie |
|---|---|
| `--distance=D` (`-d`) | docelowy dystans percepcyjny w jednostkach JND: `0.0` = matematycznie bezstratne (domyślne dla wejścia JPEG/GIF), `1.0` = wizualnie bezstratne (domyślne dla innych formatów), zalecany zakres `0.5`–`3.0` |
| `--quality=Q` (`-q`) | alternatywa dla `--distance` w skali 0–100 (100 = bezstratne, 90 ≈ wizualnie bezstratne), wzajemnie wykluczające się z `-d` |
| `--lossless_jpeg=1` | **kluczowa opcja przy wejściu JPEG**: przepakowanie bez rekompresji pikseli — wynik da się odtworzyć bit po bicie przez `djxl` z powrotem do tego samego JPEG-a |
| `--effort=E` (`-e`) | wysiłek kodera 1–10 (domyślnie 7) — wyżej = wolniej, ale mniejszy plik przy tej samej jakości |
| `--buffering` | kontrola buforowania wejścia (pamięć vs jakość kompresji przy dużych obrazach) |

### 4.2 `cjpegli` — jpegli (JPEG nowej generacji)

| Opcja | Działanie |
|---|---|
| `--distance=D` (`-d`) | maks. dystans Butteraugli, `1.0` = wizualnie bezstratne (domyślne), zalecane `0.5`–`3.0` |
| `--quality=Q` (`-q`) | jakość w skali zbliżonej do libjpeg (domyślnie 90), wzajemnie wykluczająca z `-d` |
| `--chroma_subsampling=444\|440\|422\|420` | podpróbkowanie chrominancji — `444` zachowuje pełną rozdzielczość koloru (tekst/grafika płaska z ostrymi krawędziami koloru), domyślne ustawienie kodera zwykle wybiera mocniejsze podpróbkowanie |
| `--progressive_level=N` (`-p`) | 0 = sekwencyjny JPEG, 2 (domyślnie) = najwięcej przebiegów progresywnych — lepsze ładowanie „od rozmytego do ostrego” na wolnym łączu |

### 4.3 `rimage` — wiele koderów w jednym poleceniu

Składnia: `rimage <koder> [opcje kodera] [opcje ogólne] PLIKI...`. Kodery: `mozjpeg`, `jpeg`, `webp`,
`avif`, `oxipng`, `png`, `qoi`, `jpeg_xl`, `farbfeld`, `ppm`.

| Opcja ogólna | Działanie |
|---|---|
| `-d, --directory KATALOG` | katalog docelowy (bez zachowania struktury, chyba że `-r`) |
| `-t, --threads N` | ile obrazów naraz równolegle (domyślnie 1 — jeden obraz na raz, bezpieczne dla pamięci na współdzielonym serwerze) |
| `--resize` | `100x100` (dokładny rozmiar), `100w`/`100h` (proporcjonalnie wg szerokości/wysokości), `100l`/`100s` (wg dłuższego/krótszego boku — spójny rozmiar dla mieszanych orientacji portret/pejzaż w jednej partii), `@1.5`/`150%` (mnożnik) |
| `--no-downscale` / `--no-upscale` | ogranicz kierunek skalowania (tylko pomniejszaj / tylko powiększaj) |
| `--filter` | filtr skalowania, domyślnie `lanczos3` (najwyższa jakość) |
| `--quantization [Q]` / `--dithering [Q]` | ograniczenie palety kolorów (redukcja rozmiaru) + wygładzenie banding-u |
| `-x, --strip` | usuń metadane |
| `--metadata [PLIK]` | zrzut metadanych przetworzonych obrazów do JSON |

Opcje specyficzne dla kodera `mozjpeg`: `-q` (60–80 zalecane, domyślnie 75), `--subsample 1` (4:4:4,
pełna wierność koloru kosztem rozmiaru — domyślnie koder wybiera 4:2:0, co przy nasyconych barwach
marki, np. jaskrawej czerwieni, bywa zauważalnie stłumione), `--qtable` (domyślnie `NRobidoux`,
faworyzuje mniejszy plik; inne tabele jak `AnnexK` bliżej odpowiadają temu, czego używa
`magick`/ImageMagick). Dla `avif`: `-q` (domyślnie 50, znacznie niżej niż JPEG-owe umowne 75–85, bo
skala jakości AVIF jest inna), `--speed` (1 = najwolniej/najmniejszy plik, 10 = najszybciej,
domyślnie 6). Dla `webp`: `--lossless`, `-q` (domyślnie 75).

### 4.4 `benchmark_xl` — porównanie kodeków na zestawie obrazów

`benchmark_xl` (libjxl 0.12.0, polecenie w `/danaco/programy/bin`) koduje i dekoduje każdy obraz wskazanymi
kodekami i zestawia rozmiar, bity na piksel, szybkość oraz miary jakości (Butteraugli, SSIMULACRA2, PSNR).
Służy do wyboru ustawień, zanim cała biblioteka zdjęć przejdzie przez `cjxl` albo `cjpegli`.

```bash
benchmark_xl --input='zdjecia/*.png' --codec=jxl:d1,jxl:d2,jpeg:q85 --num_threads=4
```

Wynik to tabela: wiersz na kodek i wiersz `Aggregate`. Próba na dwóch obrazach 256×192: `jxl:d1` – 2,23 bpp,
SSIMULACRA2 83,5, `jpeg:q85` – 2,53 bpp, SSIMULACRA2 80,7, czyli JPEG XL był mniejszy i wierniejszy.
Kod wyjścia 0. Kodeki zapisuje się jako `kodek:parametr` (`jxl:d1`, `jxl:d2`, `jpeg:q85`); pełna lista
opcji: `benchmark_xl --help`. Obrazy wejściowe podaje się we wzorcu w apostrofach, żeby powłoka go nie rozwijała.

## 5. Przepisy krok po kroku (przetestowane na ns341156)

Materiał testowy w `~/tmp/skille-proby/kompresja-obrazow/`: `zdjecie.png` (900×600, plazma+rozmycie
jako zastępnik zdjęcia — faktura i gradienty tonalne) i `logo.png` (900×600, gradient marki z
tekstem „DANACO” jako zastępnik grafiki płaskiej, 24,2 KB, bez zmian między próbami). Serwer:
ns341156, 32 wątki. Kopie próbek (kilka KB) w `proby/`. **Uwaga o dwóch generacjach `zdjecie.png`**:
przepisy 1–3 i 6–8 użyły pierwszej generacji (16-bit, 2,53 MB nieskompresowane); po recenzji
merytorycznej plik odtworzono z jawnym `-depth 8` (8-bit, 565 KB) do przepisów 4–5 i 9–13, żeby
zmierzyć spójną tabelę porównawczą z metrykami ze skilla `jakosc-obrazu-metryki` — stąd inne
bezwzględne rozmiary wejścia między pierwszą a drugą grupą przepisów (procenty oszczędności i
wnioski jakościowe pozostają aktualne w obu grupach, każda wewnętrznie spójna).

**1. Bezstratne przepakowanie istniejącego JPEG-a (`cjxl --lossless_jpeg=1`)**
```
cjxl zdjecie_ref.jpg zdjecie_lossless.jxl --lossless_jpeg=1
```
Wynik próby: 0,021 s, **137 401 B → 111 175 B (−19,1%)**, log potwierdza „lossless transcode”.
Weryfikacja odwracalności: `djxl zdjecie_lossless.jxl zdjecie_lossless_out.jpg` + `cmp` z
oryginałem — **plik wyjściowy identyczny bit po bicie** z `zdjecie_ref.jpg`. To najbezpieczniejszy
możliwy krok optymalizacji: nigdy nie psuje obrazu, bo w każdej chwili można odtworzyć dokładnie ten
sam JPEG. Dobre do archiwum dużej biblioteki zdjęć klienta, gdzie każdy odzyskany bajt się liczy, a
oryginalny JPEG musi pozostać dostępny „na żądanie”.

**2. Stratne kodowanie JPEG XL z kontrolą dystansu percepcyjnego**
```
cjxl zdjecie.png zdjecie_d1.0.jxl --distance=1.0 -e 7
cjxl zdjecie.png zdjecie_d3.0.jxl --distance=3.0 -e 7
```
Wynik próby: `d1.0` → 52 171 B (0,773 bpp) w 0,136 s; `d3.0` → 21 763 B (0,322 bpp) w 0,181 s —
ponad dwukrotnie mniejszy plik za cenę wyższego, wciąż umiarkowanego dystansu. Do materiałów
webowych zacznij od `-d 1.0` (wizualnie bezstratne) i podnoś dystans tylko, jeśli rozmiar pliku
musi zejść niżej — sprawdzaj wynik metryką (skill `jakosc-obrazu-metryki`), nie okiem.

**3. Dekodowanie i inspekcja pliku JXL**
```
djxl zdjecie_d1.0.jxl podglad.png
jxlinfo zdjecie_lossless.jxl
```
Wynik próby: dekodowanie 900×600 w ułamku sekundy (43,9 MP/s na 32 wątkach); `jxlinfo` potwierdza
`JPEG bitstream reconstruction data available` dla pliku z przepisu 1 — dowód, że plik faktycznie
niesie dane do bezstratnego odtworzenia oryginalnego JPEG-a, nie tylko zdekodowane piksele.

**4. Kodowanie jpegli z dwoma poziomami jakości — i uczciwe porównanie z klasycznym JPEG-em**
```
cjpegli zdjecie.png zdjecie_jpegli_d1.0.jpg -d 1.0
cjpegli zdjecie.png zdjecie_jpegli_d2.0.jpg -d 2.0
magick zdjecie.png -quality 85 zdjecie_magick85.jpg
```
Wynik próby (metryki `butteraugli`/`ssimulacra2` zmierzone w skillu `jakosc-obrazu-metryki`,
przepis 4 tamtego skilla — pełna, zmierzona tabela, nie deklaracja):

| Wariant | Rozmiar | SSIMULACRA2 (wyżej = lepiej) | Butteraugli (niżej = lepiej) |
|---|---|---|---|
| `cjxl -d 1.0` | 52 282 B | **89,79** | **1,082** |
| `cjpegli -d 1.0` | 67 108 B | 88,36 | 1,588 |
| `magick -quality 85` | 60 331 B | 82,92 | 2,157 |
| `cjpegli -d 2.0` | 41 501 B | 81,22 | 2,318 |

Uczciwy wniosek z pomiaru: **`cjxl -d 1.0` wygrywa z `magick -quality 85` na obu osiach naraz**
(mniejszy plik **i** lepsza jakość) — to najmocniejszy, jednoznaczny wynik. `cjpegli -d 2.0` jest
**mniejszy** od `magick -quality 85` (41,5 KB vs 60,3 KB, o 31%), ale ma **nieznacznie niższą**
jakość w obu metrykach (81,2 vs 82,9 SSIMULACRA2) — to nie „wygrana na obu frontach”, tylko
świadomy kompromis: jpegli przy niższym ustawieniu jakości daje wyraźnie mniejszy plik kosztem
niewielkiego, ale mierzalnego spadku jakości względem klasycznego kodera przy jego typowym
ustawieniu. `cjpegli -d 1.0` (jakość ustawiona wyżej) jest większy niż `magick 85`, ale ma wyraźnie
lepsze metryki — wybór między `-d 1.0` a `-d 2.0` to decyzja „jakość czy rozmiar”, nie darmowy zysk
w obie strony. Zawsze mierz metryką na docelowym materiale zamiast zakładać z góry, który wariant
wygra — jak pokazuje przepis 5, wynik potrafi zaskoczyć.

**5. Podpróbkowanie chrominancji — zmierzony wynik zaprzecza intuicji na tym materiale**
```
cjpegli logo.png logo_444.jpg --chroma_subsampling=444 -d 1.0
cjpegli logo.png logo_420.jpg --chroma_subsampling=420 -d 1.0
```
Wynik próby: `444` → 11 831 B, `420` → 11 033 B (420 mniejszy, zgodnie z oczekiwaniem — mniej
danych chrominancji). **Zaskoczenie zmierzone metryką**: SSIMULACRA2 względem `logo.png` dał
**86,62 dla `444`** i **87,67 dla `420`** — na **tym konkretnym** obrazie (gradient marki z
tekstem, bez dużych płaskich pól w jednym nasyconym kolorze) wariant `420` wypadł metrycznie
**minimalnie lepiej**, nie gorzej. Wniosek nie jest „420 jest lepszy niż 444” w ogólności — to
sygnał, że **SSIMULACRA2 nie zawsze wychwytuje konkretnie utratę nasycenia koloru**, na którą
teoretycznie najbardziej narażone jest podpróbkowanie 4:2:0, zwłaszcza na gradientach zamiast
płaskich, jednolitych plam czystego koloru. **Dla prawdziwego logo z dużym, jednolitym polem
mocno nasyconego koloru (czysta czerwień/zieleń marki) zrób własny test na tym konkretnym
materiale** i dodatkowo obejrzyj wynik okiem powiększony 4×–8× — nie ufaj ślepo jednej metryce przy
ocenie tego konkretnego zjawiska; to jedna z niewielu sytuacji w tej paczce, gdzie zalecamy kontrolę
wzrokową ponad automatyczną.

**6. Wsadowa konwersja katalogu do MozJPEG ze zmianą rozmiaru**
```
mkdir -p wyn && rimage mozjpeg -q 80 --resize 600w -d wyn/ wej/*.png
```
Wynik próby (2 pliki, `zdjecie.png` 2,53 MB + `logo.png` 24,19 kB): `zdjecie.jpg` **22,72 kB
(−99,10%)**, `logo.jpg` **5,81 kB (−75,97%)**, razem 0,095 s. Log `rimage` sam wypisuje tabelę
rozmiar-przed/rozmiar-po z procentową oszczędnością — gotowa do wklejenia w raport dla klienta bez
dodatkowego liczenia.

**7. Ten sam katalog do WebP i do AVIF**
```
rimage webp -q 75 -d wyn_webp/ wej/*.png
rimage avif -q 60 -d wyn_avif/ wej/*.png
```
Wynik próby: WebP — `zdjecie.webp` 21,38 kB, `logo.webp` 5,40 kB, 0,123 s. AVIF — `zdjecie.avif`
**16,21 kB**, `logo.avif` **2,24 kB**, ale **1,795 s** — zauważalnie wolniej niż MozJPEG/WebP (koder
AVIF jest z natury cięższy obliczeniowo); dla większych partii rozważ podniesienie `--speed` (np. 8)
kosztem nieco większego pliku, jeśli czas ma znaczenie. AVIF dał tu najmniejsze pliki ze wszystkich
trzech formatów przy porównywalnej jakości wejściowej — dobry domyślny wybór do nowoczesnych
przeglądarek z fallbackiem WebP/JPEG dla starszych klientów (`<picture>` z wieloma `<source>`).

**8. Ostrzeżenie EXIF przy wejściu PNG — nieszkodliwe**
Podczas przepisów 6–7 `rimage` wypisał na każdym pliku PNG: `[WARN rimage] ...: failed to read EXIF
metadata: No metadata found!` — **to nie błąd**: PNG nie ma standardowego bloku EXIF jak JPEG, więc
komunikat informuje tylko, że nie było czego skopiować. Nie wpływa na wynik ani kod wyjścia; nie
traktuj tego ostrzeżenia jako powodu do przerwania skryptu wsadowego (analogicznie do nieszkodliwych
ostrzeżeń `liblangtag`/`PangoFT2FontMap` opisanych w innych skillach Nexusa).

**9. Kwantyzacja palety z wygładzeniem dla dużej redukcji rozmiaru**
```
rimage mozjpeg -q 70 --quantization 80 --dithering 75 -d wyn_kwant/ wej/zdjecie.png
```
Wynik próby: **565,03 kB → 29,11 kB (−94,85%)**, 0,308 s — do zastosowania, gdy sam spadek `-q` nie
wystarcza, a obraz toleruje ograniczenie palety (tła, tekstury, miniatury); `--quantization` obcina
liczbę kolorów przed kodowaniem, `--dithering` rozprasza błąd kwantyzacji, żeby uniknąć widocznych
pasm (banding) na gradientach nieba/tła marki.

**10. Bezstratny WebP kontra bezstratny OxiPNG dla grafiki z przezroczystością**
```
rimage webp --lossless -d wyn_bezstratny/ wej/logo.png
rimage oxipng -d wyn_oxi/ wej/logo.png
```
Wynik próby na tym samym pliku `logo.png` (24,19 kB): WebP bezstratny → **4,47 kB (−81,5%)** w
0,023 s; OxiPNG → **19,09 kB (−21,1%)** w 0,089 s. Na tym konkretnym materiale (gradient +
tekst) **WebP bezstratny dał ponad 4× mniejszy plik niż OxiPNG** — różnica jest tak duża, że dla
grafiki z przezroczystością bez wymogu formatu PNG warto zawsze sprawdzić oba warianty, zamiast z
góry zakładać, który wygra (dla innej zawartości, np. dużych jednolitych płaszczyzn koloru, OxiPNG
potrafi wypaść relatywnie lepiej niż tutaj).

**11. Przetwarzanie równoległe większej partii**
```
rimage mozjpeg -q 80 --resize 600w -t 8 -d wyn_partia/ wej_partia/*.png
```
Wynik próby na 8 kopiach `zdjecie.png` (565,03 kB każda, 4,52 MB łącznie): **180,48 kB łącznie
(−96,01%) w 0,037 s** — `-t 8` przetwarza do 8 obrazów naraz (domyślnie 1 — po kolei); na
współdzielonym serwerze Nexusa nie ustawiaj wyżej niż kilka wątków dla pojedynczego zadania, żeby
nie zdominować procesora innym autorom pracującym równolegle (patrz warunki pracy w sekcji 3).

**12. Lista plików z pliku zamiast argumentów wiersza poleceń — nazwa pliku ma znaczenie**
```
printf '%s\n' wej/zdjecie.png wej/logo.png > file.list
rimage mozjpeg -q 80 -d wyn_filelist/ file.list
```
Wynik próby: **589,22 kB → 52,62 kB (−91,07%)** — zadziałało dopiero pod nazwą **`file.list`**.
**Pułapka potwierdzona testem**: identyczna zawartość zapisana jako `lista.txt` (rozszerzenie `.txt`
zamiast `.list`) kończy się błędem `is a image file, but no decoder for this format is implemented`
— `rimage` próbuje wtedy otworzyć sam plik tekstowy **jako obraz do zakodowania**, zamiast
rozpoznać go jako listę ścieżek. Rozszerzenie pliku z listą musi być dokładnie `.list` (albo nazwa
dokładnie `file.list`), nie dowolne rozszerzenie tekstowe — inaczej mechanizm listy plików w ogóle
się nie aktywuje i program zgłasza mylący błąd „nieobsługiwany format obrazu”.

**13. Pułapka potwierdzona testem — nadpisanie w miejscu bez `-d`, gdy format wejścia = wyjścia**
```
rimage jpeg zdjecie_ref.jpg
```
Wynik próby: plik **`zdjecie_ref.jpg` (137 039 B) został nadpisany w miejscu wynikiem 55 101 B** —
bez żadnego pytania, bez sufiksu, bez kopii zapasowej. Zasada: gdy koder wyjściowy zapisuje w **tym
samym rozszerzeniu** co plik wejściowy (tu: koder `jpeg` na wejściu `.jpg`) i nie podano `-d`
(katalog docelowy) ani `-s`/`--suffix`, `rimage` **zapisuje wynik pod tą samą nazwą, nadpisując
oryginał**. Gdy format wyjścia różni się od wejścia (np. koder `mozjpeg`/`webp`/`avif` na wejściu
`.png` — jak w przepisach 6–7), nowy plik dostaje naturalnie inne rozszerzenie i nie ma ryzyka
nadpisania. **Zawsze podawaj `-d KATALOG_DOCELOWY` w skryptach wsadowych** (jak we wszystkich
pozostałych przepisach tej paczki) — to jedyny w pełni niezawodny sposób uniknięcia utraty oryginału,
niezależny od tego, czy koder akurat zmienia rozszerzenie pliku.

## 6. Jakość studyjna, wydajność, limity, pułapki

- **Poziom studyjny**: dla materiałów marki Nexus zaczynaj od `cjxl -d 1.0` / `cjpegli -d 1.0` /
  `rimage mozjpeg -q 85 --subsample 1` (pełna chrominancja) — dopiero po wizualnej i metrycznej
  akceptacji (skill `jakosc-obrazu-metryki`) obniżaj jakość/dystans dla dalszej oszczędności miejsca.
  Nie schodź poniżej `-d 2.0`/`-q 70` na grafice z tekstem lub ostrymi krawędziami bez sprawdzenia
  wyniku metryką SSIMULACRA2 — poniżej ok. 80 punktów wady bywają widoczne (patrz skala w skillu
  metryk).
- **Wydajność zmierzona**: `cjxl`/`cjpegli` na zdjęciu 900×600 to 20–180 ms zależnie od dystansu i
  efforta; `rimage` MozJPEG/WebP to ok. 0,1 s na 2 pliki, AVIF wyraźnie wolniejszy (1,8 s na 2 pliki
  przy `--speed 6` domyślnym) — dla dużych partii AVIF licz z tym mnożnikiem albo podnieś `--speed`.
  Żaden z trzech programów nie wymaga `nice`/`ionice`/`timeout` dla pojedynczych zdjęć — to nie są
  procesy ciężkie w rozumieniu zasad serwera (nie ładują modeli AI, nie renderują sceny).
- **Pułapka: dwie różne skale jakości**. `cjxl -q` i `cjpegli -q` używają umownej skali zbliżonej do
  libjpeg (68–96 zalecane), ale **nie są tym samym**, co `-q` w `rimage avif` (domyślnie 50, inna
  skala kodeka AV1) ani `-q` w `rimage mozjpeg`/`webp` (60–80 zalecane, bliżej klasycznego JPEG).
  Nie przenoś liczby jakości między programami bez ponownego sprawdzenia metryką — ta sama liczba
  `-q` daje zupełnie inny efekt w różnych kodekach.
- **Pułapka: `--distance` i `--quality` wzajemnie się wykluczają** w `cjxl`/`cjpegli` — podanie obu
  naraz kończy się błędem parsera, nie cichym nadpisaniem jednej wartości drugą.
- **Pułapka: `rimage` bez `-d` może nadpisać plik wejściowy w miejscu** (przepis 13) — konkretnie
  wtedy, gdy koder wyjściowy zachowuje to samo rozszerzenie co wejście (np. koder `jpeg`/`mozjpeg`
  na wejściu `.jpg`); przy zmianie formatu (PNG→JPEG/WebP/AVIF) ryzyka nadpisania nie ma, bo
  rozszerzenie się zmienia. Nie polegaj na tym rozróżnieniu w skrypcie — zawsze podawaj jawnie `-d
  KATALOG_WYJŚCIOWY`, tak jak we wszystkich przepisach tej paczki.
- **Pułapka: domyślne podpróbkowanie chrominancji** w `mozjpeg`/`cjpegli` (zwykle 4:2:0) tłumi
  nasycone kolory marki na płaskiej grafice — dla logotypów i grafiki wektorowej rastrowanej ustawiaj
  jawnie pełną chrominancję (`--subsample 1` w `rimage mozjpeg`, `--chroma_subsampling=444` w
  `cjpegli`), patrz przepis 5.
- **Limit**: żaden z trzech koderów nie edytuje treści obrazu (brak kadrowania, tekstu, kompozycji) —
  to zawsze osobny krok w `magick`/`gimp` przed kompresją, nie po niej (kompresja jako ostatni krok
  łańcucha, patrz sekcja 7).
- **Limit `rimage`**: PSD, TIFF i BMP tylko jako wejście (bez zapisu w tych formatach) — do konwersji
  PSD/TIFF na wyjściu użyj `magick`/`vips` jako pośredniego kroku.

## 7. Łączenie z innymi programami i weryfikacja wyniku

**Łańcuch przygotowania zdjęć klienta na stronę:**
`magick`/`gimp` (kadrowanie, korekta koloru, znak wodny — treść obrazu) → `rimage mozjpeg/webp/avif
--resize ...` (wsadowe skalowanie + konwersja finalna do 2–3 formatów naraz dla `<picture>`) →
`jakosc-obrazu-metryki` (`ssimulacra2`/`butteraugli` — bramka automatyczna: czy wynik nadal wygląda
jak oryginał) → wdrożenie.

**Łańcuch archiwizacji biblioteki zdjęć:**
`cjxl *.jpg *.jxl --lossless_jpeg=1` (wsadowo przez pętlę powłoki albo `find -exec`) → porównanie
sumy rozmiarów przed/po (`du -sh`) → zachowanie `.jxl` jako archiwum, z możliwością odtworzenia
identycznego `.jpg` w każdej chwili przez `djxl` (przepis 1).

**Łańcuch doboru jakości eksportu nowej grafiki:**
źródło wektorowe/PSD → `magick`/`inkscape` (rasteryzacja w wysokiej rozdzielczości) → pętla `cjpegli
-d {0.5,1.0,1.5,2.0}` → `ssimulacra2 zrodlo.png wariant.jpg` dla każdego wariantu → wybór
najmniejszego pliku, który wciąż mieści się nad przyjętym progiem jakości (np. ≥ 90) — w pełni
automatyzowalne bez oglądania obrazów.

**Weryfikacja wyniku bez GUI:**
- `identify wynik.jpg` / `ffprobe wynik.avif` — potwierdzenie wymiarów i formatu po konwersji.
- `jxlinfo plik.jxl` — inspekcja struktury pliku JPEG XL (czy niesie dane do bezstratnego
  odtworzenia JPEG-a, przestrzeń barw, białe punkty).
- `cmp oryginal.jpg odtworzony.jpg` — potwierdzenie identyczności bit po bicie po
  `cjxl --lossless_jpeg=1` + `djxl` (przepis 1) — jedyny pewny sposób sprawdzenia, że przepakowanie
  bezstratne faktycznie nic nie zmieniło.
- **Metryki jakości** (`butteraugli`, `ssimulacra2`, ewentualnie `ocena-estetyki` dla samej estetyki
  bez odniesienia) — osobny skill `jakosc-obrazu-metryki`; to *jedyny* wiarygodny sposób
  automatycznego sprawdzenia „czy ten plik nadal wygląda jak oryginał”, oglądanie miniatur okiem nie
  wystarcza przy setkach plików.

## 8. Licencja

- **libjxl** (`cjxl`, `djxl`, `cjpegli`, `djpegli`, `jxlinfo`): licencja BSD-3-Clause (plik
  `LICENSE.jpeg-xl` w katalogu programu, „Copyright (c) the JPEG XL Project Authors”) — wolna,
  komercyjne użycie bez ograniczeń. Zależności wbudowane w projekt (brotli, highway, libpng,
  libjpeg, zlib, skcms) mają własne, permisywne licencje (BSD/MIT/zlib) — bez wpływu na możliwość
  użycia samego kodera w materiałach komercyjnych.
- **rimage**: projekt open source publikowany na crates.io (rejestr pakietów Rust) na podwójnej
  licencji **MIT / Apache-2.0** (do wyboru), potwierdzone w README programu na serwerze — wolne,
  komercyjne użycie bez ograniczeń niezależnie od wybranego wariantu.
- Żaden z trzech programów nie zawiera modeli AI ani danych z osobną licencją — to samodzielne
  kodery działające wyłącznie na dostarczonych plikach obrazu.
