---
name: wideo-metryki-i-pakowanie
description: Dwa narzędzia post-produkcji technicznej wideo uzupełniające `ffmpeg9` — obiektywne metryki jakości VMAF/PSNR/SSIM/VIF/MSAD nagrania względem wzorca do doboru CRF/bitrate i porównania koderów (`ffmpeg-quality-metrics`), oraz pełne pakowanie/przygotowanie kontenera MP4 przez GPAC — napisy jako ścieżka, fast start, fragmentacja, DASH (`MP4Box`). Sięgaj po ten skill przy: „dobierz CRF filmu promocyjnego bez utraty widocznej jakości", „porównaj x264 z AV1 liczbowo, nie na oko", „dodaj napisy jako ścieżkę MP4 zamiast wypalać w obrazie", „przygotuj streaming DASH/HLS na stronę". Zawiera przetestowane, potwierdzone ograniczenie: łączenie metryk `vif`+`msad` w jednym wywołaniu `ffmpeg-quality-metrics` KOŃCZY SIĘ AWARIĄ — patrz sekcja 3.
license: ffmpeg-quality-metrics — MIT (VMAF, biblioteka Netflix libvmaf, BSD-2-Clause). MP4Box (GPAC) — GNU LGPL v2.1+, wolne komercyjnie.
---

# Metryki jakości i pakowanie wideo: ffmpeg-quality-metrics, MP4Box

## 1. Do czego służy ta paczka i kiedy sięgać

Dwa narzędzia post-produkcji technicznej dopełniające `ffmpeg9` (który koduje/filtruje, ale nie
ocenia liczbowo jakości ani nie pakuje zaawansowanie kontenera MP4):

| Narzędzie | Funkcja | Zamiast czego |
|---|---|---|
| `ffmpeg-quality-metrics` | Liczbowa ocena jakości (VMAF, PSNR, SSIM, VIF, MSAD) nagrania względem wzorca | Oceny „na oko" przy doborze ustawień kompresji |
| `MP4Box` (GPAC) | Pakowanie/przepakowanie kontenera MP4: napisy jako ścieżka, fast start, fragmentacja, DASH | Ręcznego multipleksowania przez `ffmpeg -c copy` dla zaawansowanych operacji kontenerowych |

**Kiedy NIE używać i czym zastąpić:**
- Samo kodowanie/filtrowanie obrazu (nie ocena ani pakowanie) → `ffmpeg9` — obie te narzędzia
  **zakładają już gotowe** pliki wideo jako wejście.
- Kontener **MKV** (nie MP4) → `mkvmerge`/`mkvextract` — `MP4Box` operuje wyłącznie na rodzinie
  formatów ISOBMFF (MP4/3GP/ISMA), nie na Matroska.
- Subiektywna ocena estetyczna obrazu (nie techniczna zgodność z wzorcem) → środowisko `ocena`
  (pyiqa, ImageReward) — metryki VMAF/PSNR/SSIM/VIF mierzą **podobieństwo do konkretnego wzorca**,
  nie ogólną „ładność" obrazu bez wzorca odniesienia.
- Naprawa uszkodzonego/nieprawidłowego MP4 od klienta (nie budowa od zera) → `MP4Box` **potrafi** to
  częściowo (rewrite kontenera), ale dla poważnie uszkodzonych plików rozważ najpierw
  `ffmpeg9 -i uszkodzony.mp4 -c copy naprawiony.mp4` jako pierwszą próbę.

**Zamienniki na serwerze:** `ffmpeg9`/`ffprobe9` (kodowanie, inspekcja podstawowa), `mkvmerge`/
`mkvextract`/`mkvinfo` (kontener Matroska), `mediainfo` (inspekcja parametrów bez modyfikacji),
środowisko `ocena` (metryki jakości obrazu bez wzorca).

## 2. Uruchamianie na serwerze Nexusa

```
ffmpeg-quality-metrics --help | head -1   # v3.12.2
MP4Box -version                            # GPAC version 26.07
```

`/danaco/programy/bin/ffmpeg-quality-metrics` (Python, zależność `ffmpeg9` — jawnie odnotowana w
rejestrze, silnik libvmaf wbudowany w tę konkretną kompilację FFmpeg 9 na serwerze), `/danaco/
programy/bin/MP4Box` (natywny binary GPAC, **build MINI** — potwierdzone `-version`: „encoders,
decoders, audio and video output disabled" — MP4Box na tym serwerze **wyłącznie pakuje/przepakowuje
kontener**, nie koduje/dekoduje strumieni, zgodnie zresztą z jego przeznaczeniem w tym zestawie
narzędzi). Oba działają lokalnie na plikach, CPU, bez sieci. Czas obu narzędzi na materiale testowym
(320×240, 2 s, 50 klatek) to ułamki sekund — dla materiału produkcyjnego (pełna rozdzielczość,
minuty trwania) VMAF w szczególności jest obliczeniowo kosztowny (analiza wielu skal częstotliwości
per klatka) i czas rośnie proporcjonalnie do liczby klatek i rozdzielczości.

## 3. ffmpeg-quality-metrics — obiektywne metryki jakości

### Opcje istotne w praktyce

```
ffmpeg-quality-metrics PLIK_ZNIEKSZTALCONY PLIK_WZORCOWY -m METRYKA... -of json|csv -o WYJŚCIE
```

| Opcja | Działanie |
|---|---|
| `dist ref` (pozycyjne) | **Kolejność ma znaczenie**: najpierw plik **zniekształcony/testowany**, potem **wzorzec**. |
| `-m, --metrics {vmaf,psnr,ssim,vif,msad}` | Jedna lub więcej metryk — **uważaj na kombinację `vif`+`msad` razem, patrz pułapka niżej**. |
| `-of {json,csv}` | Format wyjścia. |
| `-o PLIK` | Plik wyjściowy (bez tego wynik tylko na stdout). |
| `-n, --dry-run` | **Udokumentowane jako „pokaż polecenia bez wykonania" — potwierdzone testem: NIE działa zgodnie z opisem (patrz pułapka niżej).** |
| `-t, --threads N` | Liczba wątków. |
| `--vmaf-subsample N` | Oblicza VMAF co N-tą klatkę zamiast każdej (przyspieszenie kosztem dokładności na długim materiale). |
| `-r, --framerate N` | Wymusza klatkarz wejścia (przydatne, gdy metadane klatkarza są niewiarygodne). |

### Przepisy przetestowane

Materiał: wzorzec 320×240/25fps/2s zakodowany `libx264 -crf 18` (16 395 B), oraz dwie wersje testowe
tego samego źródła: `-crf 30` (9875 B) i `-crf 40` (7604 B, mocniejsza kompresja).

**1. VMAF + PSNR + SSIM naraz, wyjście JSON.**
```bash
ffmpeg-quality-metrics skompresowany-crf30.mp4 wzorzec.mp4 -m vmaf psnr ssim -of json -o wynik.json
```
Wynik próby: **0,14 s**, plik JSON z kluczami `vmaf`/`psnr`/`ssim` (po 50 wpisów, jeden na klatkę) +
`global` (statystyki zbiorcze: `average`/`median`/`stdev`/`min`/`max` per submetryka). VMAF sam w
sobie rozbity na komponenty wewnętrzne (`integer_adm2`, `integer_vif_scale0-3`, `integer_motion2/3`
itd.) — **pole `vmaf.vmaf.average`** to ostateczny, pojedynczy wynik VMAF (0–100) używany w praktyce
branżowej, reszta to składowe diagnostyczne.

**2. Porównanie dwóch poziomów kompresji tego samego źródła — konkretne, zmierzone liczby.**
```bash
ffmpeg-quality-metrics skompresowany-crf40.mp4 wzorzec.mp4 -m vmaf psnr ssim -of json -o wynik-crf40.json
```
Wynik próby — zestawienie z przepisem 1:

| Metryka | CRF 30 | CRF 40 |
|---|---|---|
| VMAF (0–100) | **94,19** | **85,21** |
| PSNR śr. (dB) | **43,03** | **34,92** |
| SSIM śr. (0–1) | **0,995** | **0,966** |

Konkretna, zmierzona degradacja jakości przy wyższym CRF (mocniejsza kompresja) — dokładnie ten
rodzaj liczbowego uzasadnienia decyzji „jaki CRF wybrać dla filmu promocyjnego klienta" (np. próg
akceptowalności VMAF > 90 dla materiału hero, > 80 dla materiału pomocniczego, do ustalenia z
klientem/wewnętrznym standardem jakości Nexusa).

**3. PUŁAPKA potwierdzona testem: pliki identyczne — PSNR pokazuje 0,0, nie nieskończoność.**
```bash
ffmpeg-quality-metrics wzorzec.mp4 wzorzec.mp4 -m psnr ssim -of json -o wynik.json
```
Wynik: ostrzeżenie narzędzia `Reference and distorted files are the same!`, `mse_avg: 0.0` (poprawne
— zero błędu), ale **`psnr_avg: 0.0`** — matematycznie PSNR dla MSE=0 powinien dążyć do
nieskończoności (zabezpieczenie przed dzieleniem przez zero w bibliotece zwraca `0` zamiast `inf`/
błędu). `ssim_avg: 1.0` (poprawne, bez tej pułapki). **Nigdy nie interpretuj `psnr_avg: 0` jako
„najgorsza możliwa jakość"** — sprawdź **najpierw** `mse_avg`: `0` oznacza „pliki identyczne" (PSNR
niezdefiniowany/nieskończony, biblioteka zwraca 0 jako wartość zastępczą), dowolna inna wartość MSE
oznacza normalną, interpretowalną skalę PSNR.

**4. Format CSV — jeden wiersz na klatkę.**
```bash
ffmpeg-quality-metrics skompresowany-crf30.mp4 wzorzec.mp4 -m ssim -of csv -o wynik.csv
```
Wynik: nagłówek `n,ssim_avg,ssim_u,ssim_v,ssim_y,input_file_dist,input_file_ref` + 50 wierszy —
gotowe do wczytania przez `duckdb`/arkusz kalkulacyjny do analizy **rozkładu** jakości w czasie (np.
znalezienie **konkretnych** klatek o najgorszym SSIM, nie tylko średniej całego materiału).

**5. PUŁAPKA KRYTYCZNA potwierdzona testem: `vif` + `msad` RAZEM powodują awarię narzędzia.**
```bash
ffmpeg-quality-metrics skompresowany-crf30.mp4 wzorzec.mp4 -m vif msad -of json -o wynik.json
```
Wynik: **awaria** — `KeyError: 'scale_0'` wewnątrz `get_global_stats()` biblioteki, **żaden plik
wyjściowy nie powstaje**. **Zdiagnozowane i potwierdzone testem osobno**: każda z tych dwóch metryk
**osobno** działa bez zarzutu —
```bash
ffmpeg-quality-metrics skompresowany-crf30.mp4 wzorzec.mp4 -m vif -of json -o wynik-vif.json    # OK
ffmpeg-quality-metrics skompresowany-crf30.mp4 wzorzec.mp4 -m msad -of json -o wynik-msad.json  # OK
```
— błąd pojawia się **wyłącznie** przy ich połączeniu w jednym wywołaniu `-m vif msad` (prawdopodobnie
kolizja nazw kluczy wewnętrznych między dwiema metrykami przy agregacji statystyk zbiorczych w tej
wersji 3.12.2). **Zasada praktyczna: nigdy nie łącz `vif` i `msad` w jednym poleceniu** — jeśli
potrzebne obie, uruchom **dwa osobne** wywołania do dwóch osobnych plików wyjściowych. Kombinacje
`vmaf`+`psnr`+`ssim` (przepisy 1–2) są bezpieczne i w pełni przetestowane.

**6. PUŁAPKA potwierdzona testem: `--dry-run`/`-n` NIE działa zgodnie z opisem w `--help`.**
```bash
ffmpeg-quality-metrics skompresowany-crf30.mp4 wzorzec.mp4 -m vmaf -n
```
Wynik: **awaria** — `FfmpegQualityMetricsError("ffmpeg output is empty!")`, mimo że `--help` opisuje
`-n` jako „Do not run commands, just show what would be done". W tej wersji flaga **nie nadaje się**
do bezpiecznego podglądu polecenia bez wykonania — **nie polegaj na `-n`** do weryfikacji składni
przed realnym uruchomieniem; zamiast tego przetestuj na bardzo krótkim/małym pliku próbnym (jak w
tym skillu) albo po prostu uruchom właściwe polecenie wprost.

**7. `--vmaf-subsample` — przyspieszenie VMAF na długim materiale kosztem gęstości próbkowania.**
```bash
ffmpeg-quality-metrics skompresowany-crf30.mp4 wzorzec.mp4 -m vmaf --vmaf-subsample 5 -of json -o wynik.json
```
Wynik próby: analiza **co 5. klatkę** zamiast każdej (**10** klatek ocenionych zamiast pełnych 50) —
wynik VMAF średni praktycznie identyczny (**94,190** vs **94,191** przy pełnej analizie) na tym
jednorodnym materiale testowym. Na **realnym, dłuższym** materiale (minuty, nie sekundy)
`--vmaf-subsample 5`–`10` daje wielokrotne przyspieszenie przy zachowaniu statystycznie
reprezentatywnego wyniku — używaj do **szybkiego** porównania wielu wariantów kodowania w pętli
(wybór kandydata), a pełną analizę (bez subsample) zostaw dla **finalnego**, jednego wybranego
wariantu przed publikacją.

## 4. MP4Box — pakowanie kontenera MP4 (GPAC)

### Opcje istotne w praktyce

| Opcja | Działanie |
|---|---|
| `-info PLIK` | Pełna inspekcja: ścieżki, kodeki, profile, wymiary, hashe SPS/PPS, obecność rozdziałów/fragmentacji. |
| `-add PLIK[:lang=KOD]` | Dodaje ścieżkę (wideo/audio/napisy `.srt`) do nowego/istniejącego pliku; `:lang=` ustawia znacznik języka ISO 639-2 (np. `pol`). |
| `-new` | Wymusza utworzenie nowego pliku wyjściowego (z `-add`). |
| `-flat` | Zapis „flat" (wszystkie dane mediów najpierw, bez przeplotu) — szybszy zapis, **gorszy** do stopniowego odtwarzania podczas pobierania. |
| `-inter N` (domyślnie 0,5 s) | Przeplot z podaną granulacją — **domyślny tryb**, zoptymalizowany pod odtwarzanie podczas pobierania (progresywne HTTP). |
| `-frag N` | Fragmentacja na fragmenty o długości N ms — wyłącza przeplot, krok w stronę DASH/CMAF. |
| `-dash N -rap -segment-name PREFIKS -out manifest.mpd` | Pełne generowanie DASH: segmentacja co N ms z cięciem na klatkach kluczowych (`-rap`), manifest `.mpd` + segmenty `.m4s`. |
| `-single TYP` | Eksportuje **tylko** wskazaną ścieżkę (`video`/`audio`/`text`) do nowego pliku. |
| `-chap PLIK.txt` | Import rozdziałów z pliku tekstowego (format `CHAPTERx=czas` / `CHAPTERxNAME=nazwa`). |
| `-out PLIK` | Plik wyjściowy (bez tego MP4Box **nadpisuje wejście** — zawsze podawaj jawnie przy pracy na oryginale klienta). |

### Przepisy przetestowane

**1. Informacje o pliku.**
```bash
MP4Box -info wzorzec.mp4
```
Wynik: pełny raport — `Major Brand isom`, `50 Media Samples - CFR 25/sec`, `AVC/H264 ... Profile
High @ Level 1.3`, hashe SPS/PPS (do porównania, czy dwa pliki mają identyczne parametry kodowania
bez dekodowania obrazu), `RFC6381 Codec Parameters: avc1.64000D` (gotowy ciąg do atrybutu `codecs`
znacznika `<video>`/manifestu DASH w HTML5).

**2. Dodanie napisów jako osobnej ścieżki z tagiem językowym.**
```bash
MP4Box -add wzorzec.mp4 -add napisy.srt:lang=pol -new z-napisami.mp4
```
Wynik: sukces, plik wynikowy z **2 ścieżkami** — `-info` potwierdza `Track 2 ... Media Type:
text:tx3g` (`QT/3GPP text` — MP4Box **konwertuje** SRT do formatu `tx3g` natywnego dla MP4, nie
zostawia surowego SRT jako blob). Napisy jako **ścieżka** (nie wypalone w obrazie) pozwalają
użytkownikowi włączać/wyłączać je w odtwarzaczu i zmieniać ścieżkę bez ponownego kodowania wideo.

**3. Zapis `-flat` (szybszy zapis, bez przeplotu) — porównanie rozmiaru z domyślnym.**
```bash
MP4Box -flat -out flat.mp4 wzorzec.mp4
```
Wynik: **16 497 B** (`flat`) vs **16 395 B** (oryginał, domyślny przeplot 0,5 s) — różnica minimalna
na tym małym pliku testowym, ale zasada ważna: **domyślny tryb przeplotu jest lepszy dla
odtwarzania podczas pobierania** (progresywne HTTP) — używaj `-flat` **wyłącznie**, gdy plik trafi
od razu na CDN/serwer wspierający pełny range-request (przeglądarka i tak pobierze całość przed
odtworzeniem), albo gdy liczy się wyłącznie szybkość samego zapisu (pliki pośrednie w pipeline).

**4. Fragmentacja — krok w stronę DASH/CMAF bez pełnej segmentacji.**
```bash
MP4Box -frag 1000 -out fragmentowany.mp4 wzorzec.mp4
```
Wynik: sukces, **16 455 B**, plik podzielony na fragmenty ruchome co 1000 ms (widoczne w logu
`Fragmenting: X%` z przyrostem co 2%) — pośredni krok, gdy docelowy odtwarzacz/CDN wymaga
fragmentowanego MP4 (`fMP4`), ale **pełny** DASH z osobnymi plikami segmentów (przepis 5) nie jest
potrzebny.

**5. Generowanie pełnego DASH — manifest + segmenty.**
```bash
mkdir dash-wyjscie
MP4Box -dash 2000 -rap -segment-name segment_ -out dash-wyjscie/manifest.mpd wzorzec.mp4
```
Wynik: sukces, **3 pliki**: `manifest.mpd` (deskryptor DASH XML), `segment_init.mp4` (nagłówek/
inicjalizacja wspólna dla wszystkich segmentów), `segment_1.m4s` (jeden segment — materiał 2 s
podzielony na segmenty 2000 ms dał dokładnie 1 segment, zgodnie z oczekiwaniem). Log potwierdza
`[Dasher] End of MPD` — gotowe do wystawienia na serwer statyczny obsługujący DASH (Caddy z prostym
`file_server`, bez specjalnej konfiguracji poza nagłówkami CORS, jeśli odtwarzacz jest na innej
domenie).

**6. Ekstrakcja pojedynczej ścieżki z pliku wielościeżkowego.**
```bash
MP4Box -single video -out wyekstrahowane.mp4 z-napisami.mp4
```
Wynik: sukces, **16 375 B** — z pliku z 2 ścieżkami (wideo + napisy z przepisu 2) wyodrębniona
**wyłącznie** ścieżka wideo, gotowa np. do wysłania do platformy, która sama zarządza napisami
osobno (niektóre platformy streamingowe wymagają rozdzielonych plików wideo/napisów zamiast
zmultipleksowanego kontenera).

**7. Rozdziały (chapters) z prostego pliku tekstowego.**
```bash
cat > rozdzialy.txt << 'EOF'
CHAPTER1=00:00:00.000
CHAPTER1NAME=Poczatek
CHAPTER2=00:00:01.000
CHAPTER2NAME=Srodek
EOF
MP4Box -chap rozdzialy.txt -out z-rozdzialami.mp4 wzorzec.mp4
```
Wynik: sukces, `-info` potwierdza sekcję `Chapters:` w wynikowym pliku — format tekstowy
`CHAPTERx=czas`/`CHAPTERxNAME=nazwa` (ten sam prosty format co obsługiwany przez wiele odtwarzaczy/
`ffmpeg`) importowany bezpośrednio jako metadane rozdziałów w kontenerze MP4, bez potrzeby
ręcznego budowania struktury `chpl`/`chap` atomów.

**8. Zmiana głównego brandu kontenera — kompatybilność z odtwarzaczami wymagającymi konkretnego znacznika.**
```bash
cp wzorzec.mp4 kopia.mp4    # -out pominięty celowo, patrz pułapka in-place niżej
MP4Box -brand mp42:1 kopia.mp4
```
Wynik: log `In-place rewrite` (**potwierdzenie** pułapki „bez `-out` nadpisuje wejście" — tu
zademonstrowane świadomie na kopii), `-info` po operacji: `Major Brand mp42 - version 1 -
compatible brands: isom iso2 avc1 mp41 mp42` — **nowy brand DOPISANY** do listy zgodności
(`compatible brands`), nie zastępujący całej listy — plik nadal deklaruje zgodność ze wszystkimi
poprzednimi markerami **plus** nowym. Przydatne, gdy konkretna platforma/urządzenie odtwarzające
sprawdza obecność konkretnego brandu (np. `mp42`) przed akceptacją pliku, a domyślny eksport
(`isom`/`avc1`) nie wystarcza.

## 4a. qt-faststart i gpac — pozostałe narzędzia kontenera

- **`qt-faststart`** (paczka FFmpeg, polecenie w `PATH`) przenosi indeks `moov` na początek pliku MP4/MOV bez
  ponownego kodowania, dzięki czemu film w przeglądarce startuje przed pobraniem całości.
  `qt-faststart film.mp4 film-web.mp4` – próba: kolejność bloków przed `ftyp, free, mdat, moov`, po
  `ftyp, moov, free, mdat`. Bez argumentów wypisuje `Usage` (kod 0). To samo daje przy kodowaniu
  `ffmpeg9 … -movflags +faststart`; `qt-faststart` przydaje się dla pliku, który już istnieje.
- **`gpac`** – silnik filtrów, na którym działa MP4Box: przepakowanie, DASH i HLS, analiza strumieni.
  Fragmentacja do HLS: `gpac -p=0 -i film.mp4 -o hls/index.m3u8:segdur=4` (powstają `index.m3u8`,
  `index_1.m3u8`, segmenty `.m4s` i `_dashinit.mp4`); analiza: `gpac -p=0 -i film.mp4 inspect`
  (kodek, rozmiar, klatki na sekundę). Opcja `-p=0` jest na tym koncie konieczna: bez niej `gpac` zgłasza błąd zapisu `GPAC.cfg` w katalogu domowym. Komunikat
  `Cannot create directory …/.gpac` na stderr jest nieszkodliwy (katalog domowy konta jest zamknięty do
  zapisu), a polecenie kończy się kodem 0. Do prostego pakowania MP4 i napisów wystarcza MP4Box (sekcja wyżej).

## 5. Jakość studyjna, wydajność, limity, pułapki — zbiorczo

- **Wydajność**: oba narzędzia na materiale testowym (2 s, 320×240) to operacje **poniżej sekundy**
  do kilkunastu sekund (VMAF najkosztowniejszy obliczeniowo z pięciu metryk); dla materiału
  produkcyjnego pełnej rozdzielczości/dłuższego czasu trwania rozważ `--vmaf-subsample` przy VMAF na
  bardzo długich materiałach (przegląd co N-tą klatkę zamiast każdej), oraz `flock`+`nice`+`timeout`
  dla `MP4Box -dash`/`-frag` na dużych, wielogodzinnych plikach.
- **Dwie potwierdzone, realne pułapki `ffmpeg-quality-metrics`**: kombinacja `vif`+`msad` w jednym
  wywołaniu **zawsze** kończy się awarią (sekcja 3, przepis 5) — uruchamiaj osobno; `-n`/`--dry-run`
  **nie działa** zgodnie z dokumentacją (przepis 6) — nie buduj na niej logiki „bezpiecznego
  podglądu" w skrypcie agenta.
- **`psnr_avg: 0` dla plików identycznych to pułapka interpretacyjna** (przepis 3), nie błąd —
  zawsze krzyżowo sprawdzaj `mse_avg` przy nietypowo niskich/wysokich wynikach PSNR.
- **`MP4Box` bez `-out` nadpisuje plik wejściowy** — zawsze podawaj `-out` jawnie przy pracy na
  oryginałach klienta, nigdy nie polegaj na domyślnym zachowaniu przy pierwszym teście nowego
  polecenia na wartościowym pliku.
- **Build „MINI" `MP4Box` na tym serwerze nie koduje/dekoduje** — jeśli operacja wymaga
  transkodowania (nie samego przepakowania kontenera), zawsze `ffmpeg9` jako pierwszy krok.
- **Poziom studyjny**: dla materiałów Nexusa ustal **próg VMAF** jako formalne kryterium akceptacji
  przed publikacją (np. VMAF ≥ 90 dla materiału hero na stronie głównej, ≥ 80 dla materiału
  pomocniczego w treści) zamiast polegać wyłącznie na ocenie wizualnej „wygląda dobrze" — liczbowy
  próg jest odtwarzalny i łatwy do wpięcia w automatyczną bramkę jakości.

## 6. Łączenie z innymi programami i weryfikacja wyniku

**Łańcuch doboru ustawień kompresji filmu promocyjnego**: źródło surowe → `ffmpeg9` koduje kilka
wariantów CRF/bitrate → `ffmpeg-quality-metrics WARIANT.mp4 zrodlo.mp4 -m vmaf -of json` dla każdego
→ wybór najniższego bitrate/CRF spełniającego próg VMAF → ten wariant do publikacji.

**Łańcuch przygotowania do streamingu na stronę klienta**: finalny plik MP4 → `MP4Box -dash 4000
-rap` (segmentacja DASH) → `caddy`/CDN serwujący `manifest.mpd` + segmenty → biblioteka odtwarzacza
JS (dash.js/Video.js z pluginem DASH, poza zakresem tego skilla) osadzona na stronie.

**Łańcuch napisów wielojęzycznych bez wypalania w obrazie**: tłumaczenie napisów (kilka plików
`.srt`, jeden na język) → `MP4Box -add wideo.mp4 -add napisy-pl.srt:lang=pol -add
napisy-en.srt:lang=eng -new wynik.mp4` (wiele ścieżek napisów naraz) → odtwarzacz pozwala widzowi
wybrać język.

**Weryfikacja wyniku**:
- `ffmpeg-quality-metrics ... -of json` + próg VMAF/PSNR/SSIM jako bramka automatyczna (parsuj pole
  `global.vmaf.vmaf.average` w skrypcie agenta).
- `MP4Box -info plik.mp4` po **każdej** operacji pakowania — potwierdzenie liczby ścieżek,
  obecności rozdziałów/napisów, poprawności profilu kodeka, zanim plik trafi dalej.
- `ffprobe9 -v error plik.mp4` (skill `ffmpeg9`) jako niezależna, druga kontrola strukturalnej
  poprawności kontenera po operacjach `MP4Box`.
- Dla wyników DASH: otwarcie `manifest.mpd` w prostym odtwarzaczu testowym (np. stronie HTML z
  `dash.js`) albo choćby walidacja składni XML (`xmllint --noout manifest.mpd`, skill `xmllint`)
  jako szybka kontrola przed wdrożeniem na serwer produkcyjny klienta, zanim odeślesz link do zatwierdzenia przez klienta.

## 7. Licencja

`ffmpeg-quality-metrics` — **MIT**; wbudowana biblioteka **libvmaf** (Netflix) — **BSD-2-Clause
Patent** — obie wolne komercyjnie. `MP4Box` (GPAC) — **GNU LGPL v2.1+** — wolne komercyjnie do
używania gotowego binarium; warunki kopyleft LGPL dotyczą dystrybucji zmodyfikowanego kodu **samego
GPAC**, nie plików wideo przez nie przepakowanych. Brak modeli AI, brak wymaganych kluczy API, praca
w pełni lokalna.
