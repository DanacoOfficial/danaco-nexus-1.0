---
name: whisperx
description: Transkrypcja mowy na tekst z dokładnymi czasami słów i podziałem na mówców (WhisperX na silniku faster-whisper, CPU, offline). Sięgaj po ten skill zawsze, gdy trzeba zrobić napisy do wideo (SRT/VTT), transkrypcję nagrania/spotkania/wywiadu, rozpoznać KTO mówi w nagraniu wielu osób (diaryzacja mówców) albo uzyskać dokładne znaczniki czasu pojedynczych słów (do synchronizacji z animacją/montażem). Działa w pełni offline na modelach już zapisanych na dysku serwera — wymaga jawnego podania modelu (`--model medium` albo `turbo`) i **jawnego ustawienia `HF_HOME`** wskazującego na katalog z modelami (bez tego narzędzie próbuje pobrać model z sieci i kończy błędem `LocalEntryNotFoundError`, mimo że model fizycznie jest na dysku — patrz sekcja 2).
---

# whisperx — transkrypcja mowy z czasami słów i podziałem na mówców

## 1. Do czego służy, mocne strony, kiedy NIE używać

WhisperX to nakładka na model Whisper (a konkretnie na jego szybszą implementację `faster-whisper`),
dodająca trzy rzeczy, których nie ma zwykły Whisper: (1) **precyzyjne znaczniki czasu na poziomie
pojedynczego słowa** (nie tylko całego zdania) przez dodatkowy model wyrównania (forced alignment),
(2) **diaryzację mówców** (kto mówi, kiedy) przez model pyannote, (3) szybsze przetwarzanie wsadowe
dzięki batchowaniu segmentów mowy wykrytych przez detektor aktywności głosowej (VAD).

**Mocne strony:**
- **Dokładne czasy słów** — sprawdzone w próbie: każde słowo w transkrypcji ma własny `start`/`end`/
  `score` (pewność dopasowania) — niezbędne do synchronizacji napisów z ruchem ust (lip-sync) albo
  podświetlania słów w czasie odtwarzania (karaoke-style captions).
- **Diaryzacja mówców offline** — sprawdzone w próbie: `--diarize` z modelem
  `pyannote/speaker-diarization-community-1` (już na dysku) oznaczył wypowiedź jako `SPEAKER_00` bez
  kontaktu z siecią i **bez tokenu Hugging Face** (ostrzeżenie o braku `--hf_token` jest tylko
  informacyjne — model wczytał się poprawnie z lokalnego cache).
- **Bezpośredni eksport do formatów napisów** (`srt`, `vtt`) — gotowe do wgrania do edytora wideo bez
  dodatkowej konwersji.
- **Praca w pełni offline** na modelach już pobranych — brak zależności od sieci w trakcie transkrypcji
  (o ile `HF_HOME` wskazuje właściwy katalog — patrz sekcja 2).

**Kiedy NIE używać / czym zastąpić:**
- **Do prostej, szybkiej transkrypcji bez potrzeby czasów słów/mówców** — jeśli wystarczy sam tekst,
  zwykły `faster-whisper`/Whisper bez WhisperX byłby lżejszy, ale na tym serwerze `whisperx` jest
  jedynym gotowym poleceniem transkrypcji — używaj go, po prostu z `--no_align` (pomija krok
  wyrównania, szybciej — patrz przepis 2) gdy słowa-po-słowie nie są potrzebne.
- **Do syntezy mowy (tekst→audio)** — to kierunek odwrotny; od tego są programy `python-lektor-*`
  (Chatterbox, XTTS, VoxCPM, F5, lekkie ONNX) — osobne skille.
- **Do tłumaczenia całych dokumentów tekstowych** — `--task translate` tłumaczy TYLKO mowę wykrytą w
  audio na angielski (ograniczenie samego modelu Whisper — tłumaczy zawsze na angielski, nie na dowolny
  język docelowy); do tłumaczenia tekstu użyj innego narzędzia.
- **Bez `--language pl`przy nagraniach polskich** — bez jawnego języka model próbuje sam go wykryć z
  pierwszych sekund audio, co bywa zawodne przy krótkich/cichych nagraniach — zawsze podawaj `pl` jawnie,
  gdy język nagrania jest znany.

## 2. Uruchamianie na serwerze Nexusa — KLUCZOWA PUŁAPKA `HF_HOME`

```
/danaco/programy/bin/whisperx --help
```
Polecenie jest w PATH jako `whisperx`. W nowym układzie katalogów środowisko leży pod
`/danaco/programy/dzwiek/whisperx/srodowisko` (mapa: `srodowiska/audio → dzwiek/whisperx/srodowisko`).

**Modele na dysku (sprawdzone przez odnalezienie plików):**
- `/danaco/programy/modele/muzyka/hf/hub/models--Systran--faster-whisper-medium` (alias `--model medium`)
- `/danaco/programy/modele/muzyka/hf/hub/models--mobiuslabsgmbh--faster-whisper-large-v3-turbo`
- `/danaco/programy/modele/muzyka/hf/hub/models--openai--whisper-tiny` (alias `--model tiny` — **NIE zadziałał**
  w próbie, bo `faster-whisper` szuka innego repo ID pod tą nazwą niż to co jest w cache — patrz pułapki)
- `/danaco/programy/modele/muzyka/hf/hub/models--pyannote--speaker-diarization-community-1` (do `--diarize`)

**Domyślna zmienna `HF_HOME` w środowisku powłoki (`/danaco/cache/huggingface`) NIE zawiera tych modeli**
(sprawdzone: `ls` tego katalogu pokazuje inne modele — MOSS-TTS, stable-audio — nie Whisper). Bez
nadpisania tej zmiennej `whisperx --model medium ... --model_cache_only True` kończy się błędem:
```
huggingface_hub.errors.LocalEntryNotFoundError: Cannot find an appropriate cached snapshot folder...
```
mimo że model FIZYCZNIE jest na dysku — po prostu w innym katalogu niż ten, którego szuka biblioteka.
**Zawsze uruchamiaj z jawnie ustawionym `HF_HOME`:**
```bash
HF_HOME=/danaco/programy/modele/muzyka/hf whisperx nagranie.wav --model medium --language pl ...
```
Sprawdzone w próbie: z tym ustawieniem `--model medium` i `--diarize` wczytały się poprawnie z lokalnego
cache bez żadnego ruchu sieciowego. W nowym układzie katalogów dostosuj ścieżkę do nowej lokalizacji
modeli (`/danaco/programy/modele/...` zgodnie z mapą — zweryfikuj dokładną ścieżkę `hf/hub` po
przeprowadzce, bo to jest katalog zasobów, nie programu, i może mieć osobne mapowanie).

**Praca bez okna, tylko CPU, piaskownica:** zawsze `--device cpu` (na tym serwerze nie ma GPU).
Zawsze `--model_cache_only True`, żeby narzędzie NIGDY nie próbowało pobierać modelu z sieci przy
literówce w nazwie modelu — z tą flagą błąd braku modelu jest natychmiastowy i czytelny zamiast próby
(i niepowodzenia) pobrania przez pośrednika sieciowego piaskownicy. Zgodnie z zasadami serwera: `nice -n
19 ionice -c3` i `timeout` dla każdego uruchomienia (transkrypcja to obciążenie CPU, choć przy krótkich
nagraniach szybkie).

## 3. Przegląd opcji istotnych w praktyce

| Opcja | Działanie |
|---|---|
| `--model {tiny,base,small,medium,large-v2,large-v3,turbo,...}` | Rozmiar modelu — **zawsze podawaj jawnie** (rejestr programu: brak modelu domyślnego godnego zaufania offline). Na tym serwerze potwierdzono działanie `medium` w cache; `turbo`/`tiny` jako alias NIE zadziałały mimo obecności pokrewnych plików (patrz pułapki) — sprawdź dokładną nazwę repo w `hf/hub` przed poleganiem na aliasie. |
| `--language pl` | Wymusza język (kod ISO) zamiast autodetekcji — zawsze podawaj dla nagrań polskich. |
| `--task {transcribe,translate}` | `transcribe` = tekst w języku oryginalnym; `translate` = zawsze na angielski (ograniczenie modelu Whisper). |
| `--compute_type int8` | Kwantyzacja obliczeń — `int8` najszybszy na CPU kosztem niewielkiej precyzji; `float32` dokładniejszy, wyraźnie wolniejszy bez GPU. Na CPU zawsze zaczynaj od `int8`. |
| `--device cpu` | Wymagane na tym serwerze (brak GPU). |
| `--threads N` | Liczba wątków CPU dla inferencji — dopasuj do liczby dostępnych rdzeni, ale nie maksymalizuj bezrefleksyjnie na współdzielonym serwerze produkcyjnym (zostaw margines innym usługom). |
| `--no_align` | Pomija krok wyrównania słów (szybciej), zostawiając tylko czasy na poziomie segmentu/zdania — używaj, gdy nie potrzeba dokładności co do słowa. |
| `--diarize` | Włącza podział na mówców (wymaga `--diarize_model`, patrz niżej). |
| `--diarize_model pyannote/speaker-diarization-community-1` | Model diaryzacji — ta nazwa repo odpowiada modelowi potwierdzonemu jako obecny w lokalnym cache. |
| `--min_speakers N` / `--max_speakers N` | Ogranicza zakres liczby mówców, jeśli znany z góry — przyspiesza i stabilizuje diaryzację. |
| `--output_dir KATALOG` | Katalog wyjściowy plików. |
| `--output_format {all,srt,vtt,txt,tsv,json,aud}` | Format(y) wyjścia — `all` generuje wszystkie naraz (sprawdzone w próbie: `.json`, `.srt`, `.tsv`, `.txt`, `.vtt` jednym uruchomieniem). |
| `--vad_method {pyannote,silero}` | Silnik detekcji aktywności głosowej (wykrywanie, gdzie w audio w ogóle jest mowa) przed transkrypcją segmentów — domyślnie `pyannote`. |
| `--initial_prompt TEKST` | Podpowiedź kontekstowa dla modelu (np. lista nazw własnych/terminologii branżowej, których model może nie znać) — poprawia rozpoznawanie specyficznego słownictwa. |
| `--hotwords TEKST` | Lista słów/fraz, które model powinien preferować przy niepewności — podobne zastosowanie do `--initial_prompt`. |
| `--max_line_width N` / `--max_line_count N` | Kontrola zawijania linii w napisach SRT/VTT — do dopasowania do standardu czytelności napisów (typowo 42 znaki/linię, 2 linie). |
| `--print_progress True` | Pasek postępu podczas przetwarzania długich nagrań. |

## 4. Przepisy krok po kroku (przetestowane na serwerze, nagranie próbne z espeak-ng)

Nagranie testowe
wygenerowane offline poleceniem `espeak-ng -v pl -s 150 -w proba.wav "..."` (5,7 s mowy syntetycznej
po polsku) — sensowne minimum do sprawdzenia mechaniki narzędzia bez potrzeby prawdziwego nagrania.

Przepisy z linią „Wynik próby" zostały faktycznie uruchomione na tym serwerze w tej sesji (1–4); pozostałe
(5–12) to udokumentowane wzorce poleceń oparte na opcjach z sekcji 3, nieprzetestowane osobnym
uruchomieniem — rozróżniaj je po obecności tej linii.

### Przepis 1 — podstawowa transkrypcja polskiego nagrania do wszystkich formatów napisów

```bash
HF_HOME=/danaco/programy/modele/muzyka/hf nice -n 19 ionice -c3 timeout 300 whisperx proba.wav \
  --model medium --language pl --compute_type int8 --device cpu --threads 4 \
  --output_dir wynik --output_format all --model_cache_only True --no_align
```
Wynik próby: `real 0m9.110s` dla 5,7 s audio (model medium, VAD + transkrypcja, bez wyrównania słów).
Wygenerowane pliki: `proba.json`, `proba.srt`, `proba.tsv`, `proba.txt`, `proba.vtt`. Treść rozpoznana
bezbłędnie: „To jest krótkie zdanie testowe do sprawdzenia transkrypcji mowy po polsku.” — potwierdza
poprawną obsługę polskich znaków diakrytycznych w wyjściu.

### Przepis 2 — napisy SRT gotowe do wgrania do edytora wideo

```bash
cat wynik/proba.srt
```
Wynik próby:
```
1
00:00:00,031 --> 00:00:05,735
To jest krótkie zdanie testowe do sprawdzenia transkrypcji mowy po polsku.
```
Standardowy format SRT z numeracją i znacznikami czasu `GG:MM:SS,mss` — bezpośrednio importowalny do
`ffmpeg` (wypalenie napisów), Kdenlive/Shotcut, albo dowolnego odtwarzacza wspierającego napisy zewnętrzne.

### Przepis 3 — czasy na poziomie pojedynczego słowa (do lip-sync/animacji)

```bash
HF_HOME=/danaco/programy/modele/muzyka/hf nice -n 19 ionice -c3 timeout 300 whisperx proba.wav \
  --model medium --language pl --compute_type int8 --device cpu --threads 4 \
  --output_dir wynik-align --output_format json --model_cache_only True
```
(bez `--no_align` — krok wyrównania włączony domyślnie). Wynik próby (`real 0m8.111s`): każde słowo w
`proba.json` ma własny obiekt `{"word": "To", "start": 0.071, "end": 0.192, "score": 0.976}` —
`score` to pewność dopasowania (0–1), warto filtrować/oznaczać słowa poniżej progu (np. 0.5) jako
niepewne przy dalszej automatycznej obróbce (np. generowaniu animacji ust modelem `wav2lip`/
`musetalk`/`latentsync`, gdzie te znaczniki czasu są wejściem sterującym).

### Przepis 4 — podział na mówców (diaryzacja) bez tokenu Hugging Face

```bash
HF_HOME=/danaco/programy/modele/muzyka/hf nice -n 19 ionice -c3 timeout 300 whisperx proba.wav \
  --model medium --language pl --compute_type int8 --device cpu --threads 4 \
  --diarize --diarize_model pyannote/speaker-diarization-community-1 \
  --output_dir wynik-diar --output_format srt --model_cache_only True --no_align
```
Wynik próby (`real 0m7.909s`): `[SPEAKER_00]: To jest krótkie zdanie testowe...` — model diaryzacji
wczytał się z lokalnego cache mimo ostrzeżenia „No --hf_token provided” (to ostrzeżenie jest wyłącznie
informacyjne — pyannote OSTRZEGA, że BEZ tokenu może nie pobrać modelu z sieci, ale skoro model jest już
lokalnie, brak tokenu nie przeszkodził). Dla nagrania wielu osób etykiety `SPEAKER_00`, `SPEAKER_01`
itd. pozwalają rozdzielić wypowiedzi w transkrypcji spotkania/wywiadu.

### Przepis 5 — ograniczenie znanej liczby mówców (szybsza, stabilniejsza diaryzacja)

```bash
HF_HOME=/danaco/programy/modele/muzyka/hf whisperx nagranie-dwoje.wav \
  --model medium --language pl --diarize --diarize_model pyannote/speaker-diarization-community-1 \
  --min_speakers 2 --max_speakers 2 --output_dir wynik --output_format srt --model_cache_only True
```
Gdy liczba mówców jest znana z góry (np. wywiad jeden na jeden, panel z 3 osobami), `--min_speakers`/
`--max_speakers` ograniczają przestrzeń poszukiwań modelu diaryzacji — mniej błędnych podziałów
pojedynczej osoby na dwóch „mówców” przy zmianach tonu głosu.

### Przepis 6 — szybka transkrypcja robocza bez wyrównania (podgląd treści)

```bash
HF_HOME=/danaco/programy/modele/muzyka/hf whisperx nagranie.wav \
  --model medium --language pl --no_align --output_format txt \
  --output_dir podglad --model_cache_only True
```
Wzorzec do szybkiego sprawdzenia „o czym jest to nagranie” bez pełnego przetwarzania (bez kroku
wyrównania i bez diaryzacji) — najkrótszy czas do wyniku, gdy dokładne czasy słów/mówcy nie są jeszcze
potrzebne (np. pierwszy przegląd dużej partii nagrań przed wybraniem, które przetworzyć w pełni).

### Przepis 7 — podpowiedź terminologii branżowej/nazw własnych

```bash
HF_HOME=/danaco/programy/modele/muzyka/hf whisperx nagranie.wav \
  --model medium --language pl \
  --initial_prompt "Danaco, Nexus, PostgreSQL, Qdrant, FrankenPHP" \
  --output_format srt --output_dir wynik --model_cache_only True
```
Podpowiedź kontekstowa poprawia rozpoznawanie specyficznych nazw własnych/terminów technicznych, których
model może nie znać z ogólnego treningu (np. nazwy własne produktów Danaco, nietypowe nazwiska klientów)
— szczególnie przydatne przy transkrypcji nagrań wewnętrznych z powtarzalnym słownictwem.

### Przepis 8 — tłumaczenie mowy na angielski

```bash
HF_HOME=/danaco/programy/modele/muzyka/hf whisperx nagranie-pl.wav \
  --model medium --language pl --task translate \
  --output_format txt --output_dir tlumaczenie --model_cache_only True
```
`--task translate` produkuje transkrypcję PO ANGIELSKU niezależnie od `--language` wejścia (to
ograniczenie architektury modelu Whisper — tłumaczy zawsze na angielski, nie na dowolny język docelowy).
Do napisów dwujęzycznych/wielojęzycznych potrzebny dodatkowy krok tłumaczenia maszynowego z wyniku
`--task transcribe` na inne języki niż angielski.

### Przepis 9 — kontrola szerokości linii napisów (standard czytelności)

```bash
HF_HOME=/danaco/programy/modele/muzyka/hf whisperx nagranie.wav \
  --model medium --language pl --max_line_width 42 --max_line_count 2 \
  --output_format srt --output_dir wynik --model_cache_only True
```
Standard branżowy napisów (ok. 42 znaki/linię, maksymalnie 2 linie na klatkę napisów) — bez tej kontroli
WhisperX może wygenerować bardzo długie pojedyncze linie niewygodne do czytania w typowym odtwarzaczu
wideo.

### Przepis 10 — przetworzenie wielu plików jednym wywołaniem

```bash
HF_HOME=/danaco/programy/modele/muzyka/hf whisperx nagranie1.wav nagranie2.wav nagranie3.wav \
  --model medium --language pl --output_format srt --output_dir wynik --model_cache_only True
```
Argument `audio` przyjmuje wiele plików naraz (`audio [audio ...]` w `--help`) — model wczytywany raz
do pamięci, potem przetwarza kolejne pliki, co jest wyraźnie szybsze niż osobne uruchomienie procesu dla
każdego nagrania (unika ponownego ładowania modelu z dysku przy każdym pliku).

### Przepis 11 — sprawdzenie, że narzędzie NIE próbuje sięgać do sieci (bezpiecznik)

```bash
HF_HOME=/danaco/programy/modele/muzyka/hf whisperx nagranie.wav \
  --model nazwa-ktorej-na-pewno-nie-ma --model_cache_only True 2>&1 | tail -5
```
Z `--model_cache_only True` błąd braku modelu jest natychmiastowy (`LocalEntryNotFoundError`) i JASNO
komunikuje brak modelu lokalnie, zamiast próby połączenia z siecią przez pośrednika piaskownicy (co
mogłoby trwać długo i zakończyć się mylącym błędem sieciowym zamiast czytelnego błędu braku modelu).
Zawsze ta flaga w skryptach automatycznych, żeby literówka w nazwie modelu dawała szybki, czytelny błąd.

### Przepis 12 — łańcuch: napisy → wypalenie w wideo przez ffmpeg

```bash
HF_HOME=/danaco/programy/modele/muzyka/hf whisperx wideo-zrodlowe.mp4 \
  --model medium --language pl --output_format srt --output_dir napisy --model_cache_only True
ffmpeg9 -i wideo-zrodlowe.mp4 -vf "subtitles=napisy/wideo-zrodlowe.srt:force_style='FontSize=24'" \
  -c:a copy wideo-z-napisami.mp4
```
WhisperX akceptuje bezpośrednio plik wideo jako wejście (sam wyciąga ścieżkę audio) — nie trzeba osobno
konwertować do WAV przed transkrypcją. Wzorzec pełnego łańcucha produkcyjnego: transkrypcja → SRT →
wypalone napisy w finalnym pliku wideo (`ffmpeg9`, bo ma filtr `subtitles` i `drawtext` — zwykły
domyślny `ffmpeg 7` na tym serwerze go nie ma, zgodnie z `programy -p ffmpeg9`).

## 5. Jakość, wydajność, limity i pułapki

- **Wydajność na CPU (z prób, model `medium`, `int8`, 4 wątki):** 5,7 s audio → ok. 8–9 s przetwarzania
  (transkrypcja + opcjonalnie wyrównanie/diaryzacja) — dla krótkich nagrań rząd wielkości „czas
  przetwarzania ≈ 1,5× czas nagrania” na tym modelu/sprzęcie. Dla dłuższych nagrań (minuty/godziny)
  szacuj proporcjonalnie i ZAWSZE używaj `timeout` dopasowanego do oczekiwanej długości (np. `timeout
  1800` dla nagrania godzinnego), żeby nie zawiesić zadania w nieskończoność przy nietypowym pliku wejściowym.
- **Skrócenie czasu:** `--no_align` (pomija wyrównanie, gdy słowa-po-słowie niepotrzebne), `--compute_type
  int8` (już domyślnie zalecane), mniejszy model (`small`/`base` zamiast `medium`, kosztem jakości
  rozpoznawania — sprawdź dostępność w lokalnym cache przed poleganiem na mniejszym modelu, bo `tiny`
  jako alias nie zadziałał w tej instalacji).
- **KLUCZOWA PUŁAPKA — `HF_HOME`.** Patrz sekcja 2. To najczęstsza przyczyna pozornego „braku modelu”
  na tym serwerze, mimo że modele fizycznie są na dysku.
- **Pułapka — nie każdy alias modelu działa w tej instalacji.** `--model tiny` i `--model turbo` zawiodły
  w próbach mimo obecności pokrewnych plików w `hf/hub` (biblioteka `faster-whisper` mapuje alias na
  konkretne repo ID, które może nie odpowiadać dokładnie nazwie katalogu w cache) — **`--model medium`
  potwierdzone jako działające**; przed poleganiem na innym aliasie sprawdź go osobno małym plikiem
  próbnym, zamiast zakładać, że każdy wymieniony w `--help` alias ma odpowiednik w lokalnym cache.
- **Pułapka — ostrzeżenie o `torchcodec`/`libavutil`** na stderr przy każdym uruchomieniu — nieszkodliwe,
  narzędzie i tak używa alternatywnej ścieżki dekodowania audio; nie świadczy o niepowodzeniu.
- **Pułapka — diaryzacja na pojedynczym mówcy** — model zawsze przypisze etykietę (`SPEAKER_00`) nawet
  przy jednej osobie w nagraniu; obecność etykiety `SPEAKER_00` sama w sobie NIE potwierdza, że w
  nagraniu faktycznie jest więcej niż jedna osoba — weryfikuj liczbę unikalnych etykiet w wyniku, nie
  sam fakt, że etykiety istnieją.
- **Limit — model tłumaczy tylko na angielski** (`--task translate`) — patrz przepis 8.
- **Limit dysku/pamięci:** modele `medium`/`large`/`turbo` mają po kilkaset MB–GB; przy wielu
  równoległych zadaniach transkrypcji na współdzielonym serwerze (ograniczone miejsce na dysku) unikaj
  jednoczesnego uruchamiania wielu ciężkich transkrypcji — zgodnie z zasadą „najwyżej jeden ciężki
  proces naraz”.

## 6. Łączenie z innymi programami serwera

- **`espeak-ng`** — generowanie audio testowego bez potrzeby prawdziwego nagrania (użyte w tym skillu
  do wszystkich prób) — NIE do produkcji lektorska (głos syntetyczny, mechaniczny), tylko do testów.
- **`ffmpeg9`/`ffprobe9`** — wyciąganie/konwersja ścieżki audio z wideo przed transkrypcją (choć
  WhisperX akceptuje wideo bezpośrednio, patrz przepis 12), wypalanie napisów w finalnym materiale.
- **`srt`/`srt-normalise`/`srt-fixed-timeshift`** (`/danaco/programy/bin/srt*`) — dalsza obróbka
  wygenerowanych plików SRT (przesunięcie czasu, normalizacja, deduplikacja linii).
- **`wav2lip`/`musetalk`/`latentsync`** — modele synchronizacji ust wykorzystujące dokładne znaczniki
  czasu słów z przepisu 3 jako sygnał sterujący.
- **`ffsubsync`** (część `python-wideo`) — automatyczna synchronizacja istniejących napisów z nowym
  wideo, jeśli transkrypcja i materiał wideo nie są idealnie zgrane czasowo.

## 7. Weryfikacja wyniku

1. **Treść transkrypcji ma sens** — szybki przegląd `.txt`/`.srt` pod kątem oczywistych błędów
   rozpoznania (homofony, urwane słowa na końcu zdań, mylone nazwy własne — poprawiane przez
   `--initial_prompt`/`--hotwords`, przepis 7).
2. **Znaczniki czasu rosną monotonicznie i mieszczą się w długości nagrania** — sprawdź `end` ostatniego
   segmentu względem realnego czasu trwania pliku (`ffprobe9 -show_entries format=duration`) — poważne
   rozjechanie sygnalizuje problem z detekcją aktywności głosowej (VAD) na nietypowym nagraniu (szum tła,
   muzyka w tle).
3. **`score` słów w trybie z wyrównaniem** — przegląd słów z `score` poniżej ok. 0.5 jako kandydatów do
   ręcznej weryfikacji przy zastosowaniach wymagających wysokiej precyzji (lip-sync, napisy prawne).
4. **Liczba unikalnych etykiet `SPEAKER_NN`** przy diaryzacji odpowiada rzeczywistej liczbie osób w
   nagraniu (osłuchaj próbkę nagrania w kilku miejscach oznaczonych różnymi etykietami, żeby potwierdzić).
5. **Plik SRT/VTT jest poprawny składniowo** — `ffmpeg9 -i wideo.mp4 -vf subtitles=plik.srt -f null -`
   (bez zapisu, tylko sprawdzenie parsowania) zwróci błąd, jeśli format napisów jest uszkodzony.

## 8. Licencja

WhisperX jest udostępniony na licencji **BSD-2-Clause** (wolna, permisywna), oparty na modelu **Whisper**
OpenAI (licencja **MIT**, wagi modelu dostępne bez ograniczeń komercyjnych). Model diaryzacji
**pyannote/speaker-diarization-community-1** ma licencję **MIT** dla samego kodu, ale **wagi modelu
wymagają akceptacji warunków na Hugging Face** (gate — dostęp bez opłat, ale wymaga zalogowanego konta
zaakceptowującego regulamin) — na tym serwerze wagi są już pobrane i zapisane lokalnie, więc dalsze
użycie offline nie wymaga ponownej akceptacji, ale przy odtwarzaniu środowiska od zera na nowym serwerze
ten krok akceptacji trzeba wykonać ponownie przy pierwszym pobraniu modelu.
