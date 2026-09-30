---
name: mkvtoolnix
description: MKVToolNix (mkvmerge, mkvextract, mkvinfo, mkvpropedit) do pracy z kontenerem Matroska (.mkv) na serwerze Danaco Nexus — łączenie ścieżek wideo/audio/napisów w jeden plik MKV, dokładanie napisów SRT/ASS, rozdziałów i okładek, wyciąganie pojedynczych ścieżek, dzielenie i sklejanie plików, edycja metadanych bez ponownego kodowania. Sięgaj po ten skill zawsze, gdy trzeba złożyć finalny kontener z gotowych ścieżek (napisy do filmu, wiele wersji językowych audio, rozdziały), wyciągnąć ścieżkę z istniejącego MKV, albo poprawić tytuł/tagi bez utraty jakości — to jest narzędzie od kontenera, nie od kodowania obrazu/dźwięku (do tego ffmpeg).
---

# MKVToolNix (mkvmerge / mkvextract / mkvinfo / mkvpropedit) — kontener Matroska

## 1. Do czego służy i kiedy sięgać

MKVToolNix to zestaw czterech powiązanych programów do **bezstratnej pracy z kontenerem Matroska (.mkv)** — nie kodują obrazu ani dźwięku, tylko pakują/rozpakowują/opisują istniejące strumienie:

- **`mkvmerge`** — główne narzędzie: muxuje (łączy) ścieżki wideo, audio, napisów, rozdziałów i załączników z różnych plików źródłowych w jeden `.mkv` (albo remuxuje z powrotem do innych formatów, jeśli docelowy kontener to obsługuje), dzieli plik na części, skleja kilka plików w jeden (append), umie identyfikować zawartość pliku (`-i`, `-J` z pełnym JSON-em).
- **`mkvextract`** — odwrotność: wyciąga ze `.mkv` pojedyncze ścieżki (wideo jako surowy strumień, audio jako plik, napisy jako SRT/ASS), rozdziały jako XML, tagi, załączniki, cuesheet.
- **`mkvinfo`** — czytelny, hierarchiczny wydruk struktury pliku Matroska (segmenty, ścieżki, timestampy) — do szybkiej inspekcji bez parsowania JSON.
- **`mkvpropedit`** — edycja metadanych (tytuł, nazwy ścieżek, flagi domyślna/wymuszona, tagi) **w miejscu, bez remuxowania całego pliku** — bardzo szybkie, bo nie przepisuje strumieni audio/wideo.

**Mocne strony**: operacje na kontenerze (mux, split, append, extract, edycja metadanych) są **bezstratne i błyskawiczne** — nie ma ponownego kodowania, więc trwają milisekundy niezależnie od długości materiału (kopiowanie strumieni, nie transkodowanie); najlepsza w tym środowisku obsługa napisów tekstowych i rozdziałów w MKV; dokładny JSON do automatyzacji (`mkvmerge -J`).

**Kiedy NIE używać i czym zastąpić**:
- **Kodowanie/transkodowanie obrazu lub dźwięku** (zmiana kodeka, rozdzielczości, bitrate) → `ffmpeg`/`ffmpeg9` — MKVToolNix nie dotyka próbek, tylko pakuje gotowe strumienie.
- **Docelowy format to MP4, nie MKV** (np. publikacja na platformy wymagające MP4/MOV) → zmuxuj w MKVToolNix do pośredniego `.mkv`, potem `ffmpeg -i wejście.mkv -c copy wyjście.mp4` (kopiowanie strumieni bez rekodowania) — MKVToolNix nie zapisuje bezpośrednio do MP4.
- **Cięcie/wycinanie fragmentu czasowego z rekodowaniem lub filtrami** → `ffmpeg`. `mkvmerge --split` dzieli plik na części po timecode, ale nie przycina „w locie” z dokładnością klatkową bez keyframe'u ani nie stosuje filtrów.
- **Konwersja formatu napisów** (np. ASS z efektami na proste SRT) → `srt`/`ffmpeg` — mkvextract wyciąga napisy w formacie, w jakim są zapisane w kontenerze, nie konwertuje między formatami napisów.
- **Render projektu montażowego (Kdenlive/Shotcut/MLT)** → `melt`/`kdenlive` — to inny etap pracy (montaż), MKVToolNix wchodzi później, przy finalnym pakowaniu.

## 2. Uruchamianie na serwerze Nexusa

`mkvmerge`, `mkvextract`, `mkvinfo` są w `PATH` przez `/danaco/programy/bin/` (dowiązania do paczki AppImage rozpakowanej w `/danaco/programy/wideo/mkvtoolnix/program/app/usr/bin/`). Wersja: **v102.0 „Little Houses”** (`mkvmerge --version`). Licencja: MKVToolNix jest projektem **GPL v2** (Moritz Bunkus i współautorzy) — wolny, ale przy dystrybucji zmodyfikowanej binarki obowiązują warunki copyleft GPL; do wewnętrznego przetwarzania materiałów na serwerze nie ma to znaczenia praktycznego.

**Ważna luka do zgłoszenia opiekunowi rejestru**: `mkvpropedit` **nie jest** dowiązany w `/danaco/programy/bin` (nie ma go w PATH), mimo że jest zainstalowany i działa. Uruchamiaj go pełną ścieżką:
```
/danaco/programy/wideo/mkvtoolnix/program/app/usr/bin/mkvpropedit
```
**Druga pułapka do zapamiętania**: uruchomiony wprost (bez `AppRun` paczki) `mkvpropedit` kończy się błędem `error while loading shared libraries: libboost_filesystem.so.1.85.0: cannot open shared object file` — paczka AppImage ma własne biblioteki w `app/usr/lib`, ale plik binarny wywołany bezpośrednio ich nie widzi. **Rozwiązanie potwierdzone w próbie**: dodaj `LD_LIBRARY_PATH` wskazujący na katalog bibliotek paczki, **tylko dla tego jednego wywołania** (nie eksportuj globalnie w sesji — inne programy, np. `head`/`grep`, też czytają `LD_LIBRARY_PATH` i mogą podłączyć niewłaściwe wersje bibliotek systemowych, co obserwowano jako nieszkodliwe ostrzeżenie „no version information available”, ale lepiej tego uniknąć):
```
LD_LIBRARY_PATH=/danaco/programy/wideo/mkvtoolnix/program/app/usr/lib /danaco/programy/wideo/mkvtoolnix/program/app/usr/bin/mkvpropedit plik.mkv --edit info --set "title=Tytuł"
```
`mkvmerge`, `mkvextract`, `mkvinfo` dowiązane w `bin/` **nie mają tego problemu** — uruchamiają się normalnie bez dodatkowych zmiennych.

Praca w pełni bezokienna, tylko CPU, operacje kontenerowe są tanie pamięciowo i dyskowo (kopiowanie strumieni, nie rekodowanie) — `nice`/`ionice`/`timeout` nie są potrzebne nawet dla długich materiałów, chyba że plik źródłowy jest bardzo duży (setki GB) i sam odczyt/zapis z dysku dominuje czas.

## 3. Przegląd opcji istotnych w praktyce

**`mkvmerge`** — składnia: `mkvmerge -o wyjście.mkv [opcje-pliku-A] plikA [opcje-pliku-B] plikB ...`. Każda opcja poprzedzająca nazwę pliku dotyczy **tylko tego pliku/następnej ścieżki**, nie globalnie:
- `--language N:JĘZYK` — kod ISO 639-2 (`pol`, `eng`) dla ścieżki N (numeracja od 0 w obrębie danego pliku źródłowego).
- `--track-name N:NAZWA` — etykieta ścieżki widoczna w odtwarzaczu.
- `--default-track-flag N:yes|no`, `--forced-display-flag N:yes|no` — która ścieżka gra domyślnie / jest napisami wymuszonymi.
- `--no-audio`, `--no-video`, `--no-subtitles`, `--no-chapters`, `--no-attachments` — pomiń dany typ zawartości z pliku źródłowego.
- `--chapters plik.txt|plik.xml` — dołącz rozdziały (prosty format `CHAPTERxx=czas` / `CHAPTERxxNAME=nazwa`, albo pełny XML Matroska).
- `--attach-file plik --attachment-mime-type typ --attachment-name nazwa` — dołącz załącznik (okładka, font).
- `--split timecodes:CZAS[,CZAS...]` / `--split size:1G` / `--split chapters:all` — podział wyjścia na części.
- `+` między nazwami plików (albo osobne wywołanie z `--append-to`) — sklej pliki jako kontynuację tej samej ścieżki (append), np. `mkvmerge -o out.mkv a.mp4 + b.mp4`.
- `-i plik` — szybka identyfikacja tekstowa; `-J plik` — pełny JSON (ścieżki, kontener, tagi, rozdziały, załączniki) do parsowania w skryptach agenta.

**`mkvextract`** — składnia: `mkvextract plik.mkv tracks ID1:plik1 ID2:plik2 ...` (numeracja ID **taka, jak pokazuje `mkvmerge -i`**, nie zawsze od 0 dla każdego typu — sprawdzaj zawsze przez `-i` przed ekstrakcją). Inne tryby: `mkvextract plik.mkv chapters wyjście.xml`, `mkvextract plik.mkv tags wyjście.xml`, `mkvextract plik.mkv attachments ID:plik`, `mkvextract plik.mkv cuesheet wyjście.cue`.

**`mkvinfo`** — bez opcji wypisuje pełne drzewo EBML/Matroska na stdout; przydatne do szybkiego `| head` przy diagnostyce bez pisania parsera JSON.

**`mkvpropedit`** — `mkvpropedit plik.mkv --edit info --set "title=..."` (metadane kontenera), `--edit track:N --set "name=..." --set "flag-default=1"` (metadane konkretnej ścieżki, `track:N` licząc od 1 w kolejności występowania, albo `track:v1`/`track:a1`/`track:s1` dla pierwszej ścieżki danego typu), `--tags all: --edit info` do czyszczenia tagów. Działa **w miejscu** (edytuje istniejący plik) — rozważ kopię zapasową przy pracy na jedynym egzemplarzu materiału klienta.

## 4. Przepisy krok po kroku (przetestowane na serwerze)

Testy w `mkvtoolnix/proby/`: 3-sekundowy klip testowy H.264/AAC (`ffmpeg9 testsrc`), drugi 2-sekundowy klip, plik SRT z polskimi znakami, mały PNG jako okładka.

**1. Zmuxowanie MP4 (wideo+audio) z napisami SRT w jeden MKV**
```
mkvmerge -o wynik.mkv --language 0:pol --track-name 0:"Nexus wideo" wideo.mp4 --language 0:pol napisy.srt
```
Wynik: 15 ms, plik 49 397 B (kopiowanie strumieni, nie rekodowanie — stąd milisekundy niezależnie od długości materiału).

**2. Wyciągnięcie wszystkich ścieżek osobno (np. do dalszej obróbki audio)**
```
mkvextract wynik.mkv tracks 0:v.h264 1:a.aac 2:n.srt
```
Wynik: 20 ms, trzy pliki: `v.h264` (15 486 B, surowy strumień AVC), `a.aac` (27 216 B, AAC z nagłówkami ADTS), `n.srt` (198 B, napisy w oryginalnym formacie tekstowym).

**3. Dołożenie rozdziałów w prostym formacie tekstowym**
```
mkvmerge -o wynik-rozdz.mkv --chapters rozdzialy.txt wynik.mkv
```
Format `rozdzialy.txt`: `CHAPTER01=00:00:00.000` / `CHAPTER01NAME=Intro` / `CHAPTER02=00:00:01.500` / `CHAPTER02NAME=Sekcja druga`. Wynik: 17 ms, `mkvmerge -J` potwierdza rozdziały w wyjściu.

**4. Wyciągnięcie rozdziałów jako XML do edycji**
```
mkvextract wynik-rozdz.mkv chapters rozdzialy-wyciagniete.xml
```
Zwraca pełny XML zgodny ze standardem Matroska (`<ChapterAtom>`, `<ChapterTimeStart>`, `<ChapterDisplay><ChapterString>`) — edytowalny ręcznie i wgrywalny z powrotem przez `mkvmerge --chapters plik.xml`.

**5. Podział pliku po timecode**
```
mkvmerge -o podzielony.mkv --split timecodes:00:00:01.500 wynik.mkv
```
Wynik: 17 ms, plik `podzielony-001.mkv` (numeracja części w nazwie automatyczna — przy jednym punkcie podziału i materiale 3s powstała jedna część oznaczona `-001`, kolejne części pojawiają się dla każdego kolejnego segmentu).

**6. Sklejenie dwóch plików w jedną ciągłą ścieżkę (append)**
```
mkvmerge -o polaczone.mkv wideo.mp4 + wideo2.mp4
```
Wynik: 14 ms, `mkvmerge -J` potwierdza łączny czas trwania 5,042 s = 3,042 s + 2,0 s — dokładna suma bez utraty klatek. Uwaga z próby: mkvmerge ostrzega „No append mapping was given… default mapping 1:0:0:0 will be used” — przy plikach z jedną ścieżką wideo i jedną audio mapowanie domyślne działa poprawnie, przy wielościeżkowych źródłach podaj `--append-to` jawnie.

**7. Dołożenie okładki (załącznika) do pliku**
```
mkvmerge -o z-okladka.mkv --attachment-mime-type image/png --attachment-name "cover.png" --attach-file cover.png wynik.mkv
```
Wynik: 15 ms, `mkvmerge -J` potwierdza załącznik `{content_type: image/png, file_name: cover.png, size: 316}`.

**8. Wersja bez audio i napisów (tylko obraz — np. do podglądu wizualnego bez dźwięku klienta)**
```
mkvmerge -o tylko-wideo.mkv --no-audio --no-subtitles wynik.mkv
```
Wynik: 15 ms, `mkvmerge -i` potwierdza tylko jedną ścieżkę wideo w wyniku.

**9. Flagi domyślności i nazwa ścieżki napisów przy muxowaniu**
```
mkvmerge -o z-flagami.mkv --language 0:pol --default-track-flag 0:yes --track-name 0:"Polski" wideo.mp4 --language 0:pol --default-track-flag 0:yes --track-name 0:"Polski" napisy.srt
```
Sprawdzone przez `mkvmerge -J`: wideo i napisy oznaczone `default=True` zgodnie z flagą; audio (nieedytowane) też wyszło `default=True` — **mkvmerge domyślnie ustawia pierwszą ścieżkę każdego typu jako domyślną, nawet bez jawnej flagi** — jeśli chcesz jawnie wyłączyć domyślność którejś ścieżki, ustaw `--default-track-flag N:no` wprost, nie polegaj na braku flagi.

**10. Edycja tytułu istniejącego pliku bez remuxowania (mkvpropedit)**
```
LD_LIBRARY_PATH=/danaco/programy/wideo/mkvtoolnix/program/app/usr/lib /danaco/programy/wideo/mkvtoolnix/program/app/usr/bin/mkvpropedit wynik.mkv --edit info --set "title=Materiał testowy Nexus"
```
Wynik: „The file is being analyzed. / The changes are written to the file. / Done.” — potwierdzone odczytem `mkvmerge -J` (`title: "Materiał testowy Nexus"`, polskie „ł” zachowane poprawnie). Operacja modyfikuje plik w miejscu bez dotykania strumieni audio/wideo — praktycznie natychmiastowa niezależnie od rozmiaru pliku.

**11. Weryfikacja wyniku przez ffprobe (kontrola niezależnym narzędziem)**
```
ffprobe9 -v error -show_entries format=duration,size -show_entries stream=codec_name,codec_type -of default=noprint_wrappers=1 wynik.mkv
```
Wynik: trzy strumienie (`h264`/video, `aac`/audio, `subrip`/subtitle), `duration=3.042000`, `size=49397` — zgodne z oczekiwaniem, dobra bramka jakości niezależna od samego MKVToolNix.

**12. Szybka identyfikacja zawartości pliku przed automatycznym przetwarzaniem**
```
mkvmerge -J plik.mkv
```
Zwraca kompletny JSON: kontener, lista ścieżek z ID i właściwościami, tagi, rozdziały, załączniki, błędy — jedna komenda jako bramka „co jest w tym pliku” w skrypcie agenta, wygodniejsza do parsowania niż tekstowe `-i`/`mkvinfo`.

## 5. Jakość studyjna, wydajność, limity, pułapki

- **Zero utraty jakości**: wszystkie operacje mux/split/append/extract/propedit kopiują strumienie bit-w-bit — nie ma tu kwestii „jakości studyjnej” w sensie kompresji, bo MKVToolNix nie koduje obrazu ani dźwięku. Jakość finalnego materiału zależy wyłącznie od jakości strumieni wejściowych (ustal ją na etapie `ffmpeg`).
- **Wydajność**: wszystkie testowane operacje na plikach kilkudziesięciu KB trwały 14–20 ms; dla materiałów rzędu dziesiątek GB czas rośnie liniowo z rozmiarem pliku (odczyt/zapis dysku), ale wciąż jest to rząd sekund-minut, nie godzin — dominuje I/O, nie CPU.
- **Pułapka ID ścieżek**: numeracja w `mkvextract tracks` odpowiada ID z `mkvmerge -i`/`-J`, **nie zawsze zaczyna się od 0 dla każdego typu** przy plikach wielościeżkowych (np. dwie ścieżki audio) — zawsze sprawdzaj `-i` przed budową komendy ekstrakcji, nie zakładaj kolejności.
- **Pułapka `mkvpropedit` i bibliotek AppImage** — opisana w sekcji 2, rozwiązanie: `LD_LIBRARY_PATH` per-wywołanie.
- **Pułapka domyślnych flag ścieżek**: mkvmerge automatycznie oznacza pierwszą ścieżkę każdego typu jako domyślną — przy wielu ścieżkach audio (np. PL/EN) trzeba **jawnie** wyłączyć `default` na tych, które nie mają grać automatycznie.
- **Pułapka append bez mapowania**: `mkvmerge a + b` przy plikach z więcej niż jedną ścieżką każdego typu wymaga jawnego `--append-to`, inaczej dostajesz ostrzeżenie i domyślne (czasem błędne) mapowanie 1:0:0:0.
- **Limit formatu wyjściowego**: `mkvmerge -o plik.XYZ` tworzy kontener zgodny z rozszerzeniem tylko dla formatów, które faktycznie rozumie jako cel (Matroska/WebM/inne pochodne) — nie zapisuje bezpośrednio MP4; do MP4 zawsze przez pośredni krok `ffmpeg -c copy`.

## 6. Łączenie z innymi programami i weryfikacja wyniku

**Łańcuch „napisy do gotowego filmu reklamowego”**: `ffmpeg9` (finalne kodowanie obrazu/dźwięku do MP4/MKV) → `srt` (przygotowanie/normalizacja napisów) → `mkvmerge -o finalny.mkv --language 0:pol --default-track-flag 0:yes wideo.mp4 --language 0:pol napisy.srt` → `mkvpropedit --edit info --set title=...` (metadane) → `ffprobe9`/`mkvmerge -J` (bramka jakości) → w razie potrzeby MP4: `ffmpeg -i finalny.mkv -c copy finalny.mp4`.

**Łańcuch wielojęzycznej wersji materiału**: kilka ścieżek audio (PL/EN/DE) z `python-dzwiek`/lektora → `mkvmerge -o wersja.mkv --language 0:pol --track-name 0:"Polski" wideo.mp4 --language 0:eng --track-name 0:"English" --default-track-flag 0:no lektor-en.aac ...` → `mkvextract` do wyrywkowej kontroli pojedynczej ścieżki bez rozpakowywania całości.

**Weryfikacja wyniku bez GUI**:
- `mkvmerge -J plik.mkv | jq '.tracks, .attachments, .chapters'` — pełna bramka strukturalna.
- `ffprobe9 -v error -show_streams -show_format plik.mkv` — niezależna kontrola krzyżowa (inny silnik parsujący kontener).
- `mkvinfo plik.mkv | grep -iE "duration|track type|language"` — szybki podgląd bez parsowania JSON.
- Kontrola integralności po `--split`/`append`: zsumuj `duration` części i porównaj z oczekiwaną całością (`ffprobe9 -show_entries format=duration`).
- Po `mkvpropedit`: zawsze odczytaj z powrotem `mkvmerge -J` i porównaj pole, które edytowałeś — operacja nie daje żadnego wizualnego potwierdzenia poza logiem „Done.”.

## 7. Licencja

MKVToolNix (mkvmerge, mkvextract, mkvinfo, mkvpropedit): **GNU GPL v2** — wolne oprogramowanie, użycie wewnętrzne do przetwarzania materiałów bez ograniczeń; przy ewentualnej dystrybucji zmodyfikowanej binarki na zewnątrz obowiązują warunki copyleft GPL. Kodeki obsługiwane przez kontener (H.264, AAC itd.) mają własne, osobne licencje patentowe niezwiązane z samym MKVToolNix — to narzędzie tylko pakuje gotowe strumienie, nie koduje ich.

## Wersja okienkowa: `mkvtoolnix-gui`

`mkvtoolnix-gui` (v102.0, AppImage Qt w `wideo/mkvtoolnix/program/app`) to okienkowy mkvmerge do ręcznego
składania plików MKV. Dla agenta i skryptów użyteczne jest tylko jego wywołanie informacyjne bez ekranu:
`QT_QPA_PLATFORM=offscreen mkvtoolnix-gui --version` (bez tej zmiennej i bez `DISPLAY` program kończy
się zrzutem pamięci – brak wtyczki platformy Qt xcb). Pracę na plikach wykonuj wsadowo: `mkvmerge`,
`mkvextract`, `mkvinfo`, `mkvpropedit`.
