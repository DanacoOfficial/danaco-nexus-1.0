---
name: python-mowa
description: Środowisko Pythona „mowa" na serwerze Nexusa — biblioteka faster-whisper (silnik CTranslate2) do transkrypcji i tłumaczenia mowy z modeli Whisper już przekonwertowanych na dysku (model 464 MB „szybki" i whisper-large-v3-turbo 1,6 GB „dokładny", oba z polskim), plus PyAV do programowego czytania/dekodowania dźwięku i wideo bez wywoływania `ffmpeg` jako podprocesu, plus konwertery `ct2-*-converter` do formatu CTranslate2. Sięgaj po ten skill, gdy trzeba WŁASNY SKRYPT Pythona z transkrypcją mowy (znaczniki czasu słów, wykrywanie ciszy VAD, tłumaczenie na inny język, przetwarzanie audio jako tablicy numpy bez plików pośrednich) — nie do gotowego polecenia CLI z diaryzacją mówców (to `whisperx`, osobny skill i osobne środowisko). Słowa kluczowe: transkrypcja, napisy, Whisper, faster-whisper, CTranslate2, PyAV, VAD, mowa na tekst.
---

# Środowisko „mowa" (faster-whisper + PyAV + ct2-*) na serwerze Nexusa

> **Aktualizacja 30.09.2026.** Środowisko `mowa` ma teraz `torch` 2.14.0 (CPU) i `transformers` 5.17.0, więc działają `ct2-transformers-converter` i `ct2-opennmt-py-converter`. Konwertery `ct2-fairseq-converter`, `ct2-opennmt-tf-converter` i konwerter modeli TensorFlow (wymagają fairseq, OpenNMT-tf, TensorFlow) usunięto z katalogu programów – bez tych pakietów nie konwertują.

## 1. Do czego służy, mocne strony, kiedy NIE używać

To środowisko Pythona (23 pakiety), nie jeden program — udostępnia bibliotekę `faster_whisper`
(transkrypcja mowy silnikiem CTranslate2, znacznie szybszym niż referencyjny `openai-whisper` na
CPU), `av` (PyAV — bindingi FFmpeg jako biblioteka Pythona, dekodowanie/odczyt audio-wideo bez
uruchamiania podprocesu `ffmpeg`) oraz siedem poleceń `ct2-*-converter` (konwersja różnych
formatów modeli sekwencyjnych do formatu CTranslate2). To jest **niższy poziom** niż `whisperx`
(osobny skill/środowisko) — `whisperx` dodaje diaryzację mówców (`pyannote`) i wyrównanie
fonemowe na bazie tego samego silnika Whisper; to środowisko przydaje się, gdy **własny skrypt**
ma bezpośrednią kontrolę nad każdym parametrem transkrypcji albo gdy dźwięk trzeba przetworzyć
programowo (numpy) bez zapisywania plików pośrednich.

**Mocne strony (sprawdzone na tym serwerze, rozdział 4):**
- **Transkrypcja PO POLSKU działa dobrze od razu** — model domyślny (`/danaco/programy/modele/mowa`,
  464 MB, format CTranslate2 int8) rozpoznaje polski tekst z fonetycznymi błędami na trudnych
  słowach (test celowo trudny: „Zażółć gęślą jaźń"), ale poprawnie w prostszych fragmentach zdania.
- **Model `whisper-large-v3-turbo` (1,6 GB) daje wyraźnie lepszą jakość** przy wciąż akceptowalnym
  czasie na CPU — w teście dał najbliższy oryginałowi wynik ze wszystkich wariantów (przepis 11).
- **`word_timestamps=True`** daje znacznik czasu i **prawdopodobieństwo (`probability`) każdego
  słowa osobno** — pozwala programowo wykryć niepewne fragmenty transkrypcji bez czytania całości.
- **`BatchedInferencePipeline`** (faster-whisper 1.2+) przetwarza długie nagrania w równoległych
  fragmentach zamiast liniowo — realne przyspieszenie na nagraniach dłuższych niż kilkadziesiąt
  sekund (na 6-sekundowym pliku testowym różnica jest w granicy szumu pomiaru, patrz przepis 5).
- **`av` czyta dowolny kontener/kodek, jaki umie FFmpeg** (test: `.wav` i `.mka` z tym samym
  strumieniem PCM dały identyczny wynik transkrypcji), bez potrzeby konwersji plikiem pośrednim
  ani wywoływania `ffmpeg` jako osobnego procesu — przydatne w skrypcie, który ma zostać jednym
  procesem Pythona, np. pod `accelerate`/serwisem WWW.

**Kiedy NIE używać / czym zastąpić:**
- **Diaryzacja mówców („kto mówił kiedy"), automatyczne wyrównanie fonemowe** — `whisperx`
  (osobny skill), zbudowany na tym samym silniku, ale z gotowym potokiem tych funkcji; nie
  odtwarzaj tego ręcznie w tym środowisku.
- **Konwersja modelu Transformers do CTranslate2 przez `ct2-transformers-converter`** — **NIE
  DZIAŁA w tym środowisku**, brakuje `torch` (zweryfikowane, przepis 12) — **zweryfikowany
  obejście: środowisko `whisperx`** (`/danaco/programy/dzwiek/whisperx/srodowisko`) ma
  jednocześnie `torch` (2.8.0+cpu) i `ctranslate2` (4.8.2); konwerter tam uruchom jako moduł
  (`.../whisperx/srodowisko/bin/python -m ctranslate2.converters.transformers --model ... `),
  nie przez brakujące polecenie `ct2-transformers-converter` z `bin/` (przepis 12) — zadziałało.
- **Synteza mowy (tekst na głos)** — to środowiska `glos`/`lektor-*` (`python-lektor-lekkie`,
  `chatterbox`, `xtts`, `f5`, `voxcpm` — osobne skille), nie `mowa` (które tylko rozpoznaje mowę,
  nie generuje).
- **Rozdzielenie nagrania na wokal/instrumenty, odszumianie muzyczne** — `demucs`/`deep-filter`
  (osobne programy/skille), nie faster-whisper.
- **Proste odtworzenie/przycięcie/konwersja formatu bez transkrypcji** — zwykły `ffmpeg`/`sox`
  z wiersza poleceń jest prostszy niż pisanie skryptu PyAV dla samej konwersji kontenera.

## 2. Uruchamianie na serwerze Nexusa

To środowisko leży pod `/danaco/programy/dzwiek/mowa/srodowisko`. **W chwili testowania
na `ns341156` polecenie `python-mowa` w `/danaco/programy/bin` jeszcze NIE istniało** (instalacja
serwera trwa równolegle — rejestr programu już opisuje docelowe polecenie `python-mowa`, ale
wrapper nie był jeszcze podlinkowany) — testy uruchomiono bezpośrednio przez pełną ścieżkę
interpretera:
```bash
/danaco/programy/dzwiek/mowa/srodowisko/bin/python skrypt.py
```
**Stan po naprawie 28.09: `python-mowa` z PATH działa poprawnie** — `which python-mowa` je
znajduje i to teraz skrypt-uruchamiacz (`exec .../srodowisko/bin/python "$@"`), nie dowiązanie
symboliczne, więc aktywuje pakiety środowiska (zweryfikowano: `python-mowa -c "import
faster_whisper"` → działa). Wcześniej (do rana 28.09) to było dowiązanie symboliczne do
dowiązania symbolicznego venv, które gubiło `pyvenv.cfg` i dawało `ModuleNotFoundError` — ten sam
mechanizm dotyczył całej rodziny `python-<dziedzina>` poza `python-dane` (jedynym wyjątkiem od
początku). Jeśli kiedyś ponownie zobaczysz ten błąd mimo obecności w PATH, sprawdź `file
/danaco/programy/bin/python-mowa` i w razie regresji użyj pełnej ścieżki jako obejścia.

**Wersje (sprawdzone):** Python 3.13.15, `faster-whisper` **1.2.1**, `ctranslate2` **4.8.2**,
`av` (PyAV) **18.1.0**, `onnxruntime` **1.30.0** (używane wewnętrznie przez opcjonalny filtr VAD
oparty o Silero VAD, nie trzeba go wywoływać bezpośrednio).

**Modele na dysku (format CTranslate2, gotowe do użycia bez konwersji):**
| Ścieżka | Rozmiar | Charakterystyka |
|---|---|---|
| `/danaco/programy/modele/mowa` | 464 MB | szybszy, domyślny wybór do zadań wsadowych/szybkiego podglądu |
| `/danaco/programy/modele/whisper-large-v3-turbo` | 1,6 GB | wyraźnie lepsza jakość (przepis 11), wolniejsze ładowanie |

Oba modele mają `license: mit` w swoim `README.md` (karta modelu OpenAI Whisper). **Nie pobieraj
dodatkowych modeli** — dysk serwera ma ograniczoną przestrzeń, a te dwa pokrywają zdecydowaną
większość zadań transkrypcji.

**Piaskownica, CPU, brak GPU:** wszystkie testy poniżej na `compute_type="int8"` (kwantyzacja
całkowitoliczbowa — jedyny sensowny wybór bez GPU) albo `"float32"` do porównania jakości/czasu
(przepis 4). Bez sieci — oba modele są już lokalnie, transkrypcja nie łączy się z niczym.

## 3. Przegląd opcji `WhisperModel.transcribe()` istotnych w praktyce

| Parametr | Działanie |
|---|---|
| `language="pl"` | wymuszenie języka — pomija (szybszy) krok autodetekcji, zalecane gdy język jest znany z góry |
| `task="translate"` | tłumaczenie NA ANGIELSKI zamiast transkrypcji w oryginalnym języku (przepis 7) |
| `word_timestamps=True` | znaczniki czasu i pewność (`probability`) każdego słowa osobno (przepis 1) |
| `vad_filter=True`, `vad_parameters=dict(...)` | filtr ciszy (Silero VAD) przed transkrypcją — pomija odcinki bez mowy (przepis 2) |
| `initial_prompt="..."` | podpowiedź słownictwa/stylu — pomaga na nazwach własnych/terminach domenowych (przepis 8) |
| `condition_on_previous_text` | domyślnie `True` — transkrypcja bieżącego fragmentu warunkowana poprzednim tekstem; na długich nagraniach z halucynacjami/pętlami warto ustawić `False` |
| `compute_type` (w `WhisperModel(...)`) | `"int8"` (szybko, mały spadek jakości), `"int8_float32"`, `"float32"` (wolniej, najdokładniej) — przepis 4 |
| `beam_size` | domyślnie 5; większy = wolniej, potencjalnie dokładniej, mały zysk przy krótkich nagraniach |

## 4. Przepisy krok po kroku (przetestowane na tym serwerze)

Plik próbny: `test.wav` (22 050 Hz, mono, PCM, 5,99 s) — wygenerowany lokalnie przez
`espeak-ng -v pl -s 150 -w test.wav 'Zażółć gęślą jaźń, to jest test nagrania po polsku dla
programu whisper.'` (celowo trudna fraza z pełnym zestawem polskich diakrytyków, żeby nie
zawyżać sztucznie jakości wyniku). Model: `/danaco/programy/modele/mowa`, `compute_type="int8"`,
chyba że zaznaczono inaczej.

### 1. Transkrypcja podstawowa + znaczniki czasu i pewność każdego słowa

```python
from faster_whisper import WhisperModel
model = WhisperModel("/danaco/programy/modele/mowa", device="cpu", compute_type="int8")
segments, info = model.transcribe("test.wav", language="pl", word_timestamps=True)
for s in segments:
    for w in s.words:
        print(f"{w.start:.2f}-{w.end:.2f} '{w.word}' p={w.probability:.2f}")
```
Wynik próby: `info.language == "pl"` z pewnością **1.0** (mimo `language="pl"` podanego jawnie —
`info` i tak zwraca wykryty/potwierdzony język). Załadowanie modelu **0,35 s**, transkrypcja
**0,83 s** dla 6-sekundowego nagrania. Słowa z niską pewnością (`p=0.20`, `p=0.36`) odpowiadały
dokładnie tym fragmentom, które model przekręcił fonetycznie („Mając" zamiast „Zażółć",
„historycznych" zamiast „Whisper") — **`probability` per-słowo jest realnym sygnałem do
automatycznego wykrywania niepewnych fragmentów** bez czytania całego tekstu.

### 2. Filtr ciszy (VAD) przed transkrypcją

```python
segments, info = model.transcribe(
    "test.wav", language="pl", vad_filter=True,
    vad_parameters=dict(min_silence_duration_ms=300),
)
```
Wynik próby: **1 segment**, **1,75 s** łącznie (ładowanie modelu w tym czasie pominięte, model już
w pamięci) — na materiale bez długich cisz VAD nie zmienia liczby segmentów, ale na nagraniach
z przerwami w mowie (rozmowa, wykład z pauzami) odcina martwe fragmenty PRZED transkrypcją, co
realnie skraca czas przetwarzania proporcjonalnie do udziału ciszy w nagraniu.

### 3. Zapis wyniku do pliku `.srt` (napisy)

```python
def to_srt_time(t):
    h, m = int(t // 3600), int((t % 3600) // 60)
    return f"{h:02d}:{m:02d}:{t % 60:06.3f}".replace(".", ",")

segments, info = model.transcribe("test.wav", language="pl")
with open("wynik.srt", "w", encoding="utf-8") as f:
    for i, s in enumerate(segments, 1):
        f.write(f"{i}\n{to_srt_time(s.start)} --> {to_srt_time(s.end)}\n{s.text.strip()}\n\n")
```
Wynik próby: plik `.srt` zapisany poprawnie, jeden segment, format zgodny ze standardem SubRip
(przecinek jako separator milisekund, nie kropka — częsta pomyłka). Do dalszej obróbki napisów
(łączenie, przesunięcie czasu, deduplikacja) przekaż wynik do programu `srt` (osobny skill) —
ten skrypt tylko generuje plik wyjściowy z segmentów faster-whisper.

### 4. Porównanie `compute_type`: `int8` kontra `float32`

```python
for ct in ("int8", "float32"):
    m = WhisperModel("/danaco/programy/modele/mowa", device="cpu", compute_type=ct)
    list(m.transcribe("test.wav", language="pl")[0])
```
Wynik próby: `int8` — ładowanie **0,67 s**, transkrypcja **1,79 s**; `float32` — ładowanie
**0,56 s**, transkrypcja **2,77 s**. `int8` był szybszy w transkrypcji o ok. 35% przy identycznym
tekście wynikowym na tej próbce — na CPU bez GPU **`int8` to sensowny domyślny wybór**, `float32`
warto włączyć tylko gdy `int8` realnie gubi jakość na konkretnym materiale (rzadkie na współczesnych
modelach Whisper, różnica kwantyzacji jest niewielka).

### 5. `BatchedInferencePipeline` — potok wsadowy dla dłuższych nagrań

```python
from faster_whisper import BatchedInferencePipeline
batched = BatchedInferencePipeline(model=model)
segments, info = batched.transcribe("test.wav", language="pl", batch_size=8)
```
Wynik próby: **1,89 s** na 6-sekundowym pliku — porównywalnie do trybu liniowego (różnica w
granicy szumu pomiaru na tak krótkim materiale). `BatchedInferencePipeline` dzieli długie
nagranie na fragmenty i przetwarza je grupami — realna przewaga pojawia się dopiero na materiale
rzędu minut, nie sekund; na krótkich klipach (< 30 s) zwykły `model.transcribe()` wystarczy i jest
prostszy.

### 6. Odczyt metadanych audio przez PyAV (bez `ffprobe`)

```python
import av
with av.open("test.wav") as c:
    stream = c.streams.audio[0]
    print(stream.codec.name, stream.rate, stream.channels, float(c.duration) / 1e6)
```
Wynik próby: `pcm_s16le 22050 1 5.99` (kodek, częstotliwość próbkowania, liczba kanałów, czas
trwania w sekundach — `c.duration` jest w mikrosekundach, stąd dzielenie przez `1e6`). Przydatne,
gdy skrypt ma zostać jednym procesem Pythona (np. pod `gradio`/serwisem WWW) bez wywoływania
`ffprobe` jako podprocesu tylko po metadane.

### 7. Tłumaczenie mowy PL → tekst angielski (`task="translate"`)

```python
segments, info = model.transcribe("test.wav", language="pl", task="translate")
```
Wynik próby: *„Do you have any idea what is a test for Polish program in history?"* — tłumaczenie
ZAWSZE na angielski (Whisper nie tłumaczy między dwoma dowolnymi językami, tylko X→EN) i jakość
tłumaczenia dziedziczy błędy transkrypcji źródłowej (skoro model przekręcił „Zażółć" na fonetyczne
przybliżenie, tłumaczenie tego fragmentu też jest nietrafne) — dla tłumaczenia inne niż na
angielski potrzebny osobny model tłumaczący (np. rodzina opus-mt, wymaga innego środowiska z
`torch`, patrz rozdział 6).

### 8. `initial_prompt` — podpowiedź słownictwa domenowego

```python
segments, info = model.transcribe(
    "test.wav", language="pl",
    initial_prompt="Nagranie testowe programu Whisper: zazolc, gesla, jazn.",
)
```
Wynik próby: *„To jest testa grania po polsku dla programu Whisper."* — słowo „Whisper" tym razem
rozpoznane poprawnie (bez promptu model zgadywał „historycznych"/„Pfister" w tym miejscu w innych
próbach) — `initial_prompt` realnie naprowadza model na oczekiwane słownictwo (nazwy własne, żargon
branżowy, nazwy produktów Danaco), ale NIE gwarantuje poprawy całego zdania — reszta transkrypcji
w tej próbie pozostała fonetycznie zbliżona, nie idealna.

### 9. Transkrypcja z tablicy numpy (bez pliku pośredniego) — Z PUŁAPKĄ RESAMPLINGU

```python
import av, numpy as np
with av.open("test.wav") as c:
    stream = c.streams.audio[0]
    resampler = av.AudioResampler(format="s16", layout="mono", rate=16000)  # OBOWIĄZKOWO 16 kHz mono
    frames = [f.to_ndarray() for frame in c.decode(stream) for f in resampler.resample(frame)]
    audio_np = np.concatenate(frames, axis=1).flatten().astype(np.float32) / 32768.0
segments, info = model.transcribe(audio_np, language="pl")
```
Wynik próby PO poprawnym resamplingu do 16 kHz: identyczny tekst co transkrypcja bezpośrednio
z pliku — **„Mając genślą jajń, to jest testa grańa po polsku dla programów historycznych."**
**Zweryfikowana pułapka:** bez resamplingu (podanie danych w oryginalnej częstotliwości 22 050 Hz
prosto do `transcribe()`) wynik był WYRAŹNIE gorszy — *„Zasłuszken śląb jasiń, co jest testa
prania po polsku dla programu Pfister"* — `faster_whisper.transcribe()` **milcząco akceptuje**
tablicę numpy w dowolnej częstotliwości, nie sprawdza i nie ostrzega, że oczekuje **16 kHz mono
float32**, po prostu daje gorszy wynik bez żadnego błędu. Zawsze resampluj jawnie przez
`av.AudioResampler(format="s16", layout="mono", rate=16000)` przed podaniem tablicy do modelu.

### 10. Transkrypcja bezpośrednio z kontenera innego niż `.wav`

```bash
ffmpeg -y -v error -i test.wav -c:a copy test.mka
```
```python
segments, info = model.transcribe("test.mka", language="pl")
```
Wynik próby: tekst identyczny jak z oryginalnego `.wav` (ten sam strumień PCM, inny kontener) —
`faster_whisper` dekoduje przez wbudowany FFmpeg dowolny format wejściowy, nie trzeba osobno
konwertować do `.wav` przed transkrypcją; przekazuj plik źródłowy (nawet `.mp4`/`.mkv` z wideo)
bezpośrednio, biblioteka sama wyciągnie ścieżkę audio.

### 11. Model duży (`whisper-large-v3-turbo`) — jakość kontra czas

```python
model_big = WhisperModel("/danaco/programy/modele/whisper-large-v3-turbo", device="cpu", compute_type="int8")
segments, info = model_big.transcribe("test.wav", language="pl")
```
Wynik próby: załadowanie **2,27 s** (wobec 0,35–0,67 s małego modelu — model 3,5× większy),
transkrypcja **4,74 s** (wobec ok. 0,8–1,8 s), wynik: *„Zarzuć gęślą jaźń, to jest test nagrania
po polsku dla programów Hisper."* — **najbliższy oryginałowi ze wszystkich testowanych wariantów**
(poprawne „gęślą jaźń", „test nagrania po polsku"; jedyny błąd na „Zarzuć"/„Zażółć" i
„Hisper"/„Whisper"). Dla zadań, gdzie jakość transkrypcji ma znaczenie produkcyjne (napisy
publikowane, transkrypcja materiału klienta) — **warto zapłacić 3–6× dłuższym czasem ładowania i
przetwarzania za wyraźnie mniej błędów**; dla szybkiego podglądu/draftu mały model wystarcza.

### 12. `ct2-transformers-converter` NIE działa w środowisku `mowa` — zweryfikowane obejście przez `whisperx`

```bash
ct2-transformers-converter --model hf-internal-testing/tiny-random-gpt2 \
  --output_dir tiny-ct2 --quantization int8
```
Wynik próby w środowisku `mowa`: awaria natychmiastowa (0,27 s) — `NameError: name 'torch' is not
defined` w `ctranslate2/converters/transformers.py`. **Zweryfikowany brak:** środowisko `mowa` ma
`ctranslate2` (silnik inferencji), ale NIE ma `torch` (potrzebny konwerterowi do wczytania modelu
źródłowego Transformers przed konwersją) — sprawdzone w pełnej liście pakietów środowiska (23
pozycji, rozdział 2), `torch` nie występuje.

**Zweryfikowane działające obejście — środowisko `whisperx`** (`/danaco/programy/dzwiek/whisperx/
srodowisko`, osobny skill) ma jednocześnie `torch` **2.8.0+cpu** i `ctranslate2` **4.8.2**. Brak
tam też polecenia `ct2-transformers-converter` w `bin/`, ale ten sam konwerter uruchamia się jako
moduł tego samego pakietu `ctranslate2`:
```bash
HF_HUB_OFFLINE=0 TRANSFORMERS_OFFLINE=0 \
/danaco/programy/dzwiek/whisperx/srodowisko/bin/python -m ctranslate2.converters.transformers \
  --model hf-internal-testing/tiny-random-gpt2 --output_dir tiny-ct2 --quantization int8
```
Wynik próby: **zakończone poprawnie w 7,4 s** (`config.json`, `model.bin` 176 074 B,
`vocabulary.json` zapisane) — potwierdza, że konwersja modeli do CTranslate2 na tym serwerze JEST
możliwa, tylko nie w środowisku `mowa` samym w sobie — właściwe miejsce to `whisperx`, nie
instalowanie `torch` do `mowa` (poza zakresem tego zadania — nie instalować własnych
odpowiedników, patrz `CLAUDE.md`). Ten sam wzorzec dotyczy pozostałych sześciu poleceń
`ct2-*-converter` z rejestru — wszystkie są tym samym pakietem `ctranslate2.converters`, różnym
tylko modułem (`fairseq`/`marian`/`openai_gpt2`/`opennmt_py`/`opennmt_tf`/`opus_mt`).

## 5. Jakość na poziomie studia i wydajność

- **Do transkrypcji produkcyjnej (napisy publikowane, materiał klienta) używaj
  `whisper-large-v3-turbo`**, nie domyślnego małego modelu — różnica jakości w przepisie 11 jest
  wyraźna, a koszt (kilka sekund więcej na krótkim materiale) akceptowalny na CPU serwera.
- **`word_timestamps=True` + próg `probability`** (np. `< 0.5`) to tani, automatyczny sposób
  oznaczenia fragmentów transkrypcji do ręcznej weryfikacji przed publikacją napisów — nie trzeba
  odsłuchiwać całego nagrania, tylko fragmenty z niską pewnością.
- **Zawsze `language="pl"` jawnie**, gdy język jest znany — pomija krok autodetekcji (który sam w
  sobie kosztuje czas dekodowania próbki audio) i eliminuje ryzyko błędnej autodetekcji na krótkich
  / niejednoznacznych nagraniach.
- **`int8` jako domyślny `compute_type`** na tym serwerze bez GPU (przepis 4) — różnica jakości
  względem `float32` na testowanej próbce była niewidoczna w tekście wynikowym, a różnica czasu
  realna (35% szybciej).
- **`BatchedInferencePipeline` dopiero od materiału rzędu minut** — na krótkich klipach dodaje
  narzut inicjalizacji bez korzyści (przepis 5); dla typowych klipów social media (15–60 s) zwykły
  `model.transcribe()` jest prostszy i równie szybki.

## 6. Pułapki i typowe błędy

- **`ct2-transformers-converter` (i pokrewne `ct2-*-converter`) w środowisku `mowa` rzucają
  `NameError: torch`** — brak zależności w tym środowisku, nie błąd użycia; zweryfikowane
  obejście przez środowisko `whisperx` (przepis 12), nie próbuj naprawiać samymi argumentami
  wywołania.
- **Numpy array w złej częstotliwości próbkowania daje CICHO gorszy wynik, nie błąd** (przepis 9)
  — `transcribe()` nie waliduje częstotliwości wejściowej tablicy; zawsze resampluj jawnie do
  16 kHz mono float32 przez `av.AudioResampler` przed podaniem surowych próbek.
- **`polecenie python-mowa` działa poprawnie w PATH** (naprawiono 28.09, wcześniej gubiło
  `pyvenv.cfg` — rozdział 2) — obie formy są teraz równoważne.
- **`task="translate"` tłumaczy WYŁĄCZNIE na angielski** (przepis 7), nie między dowolną parą
  języków — dla innych par potrzebny osobny model tłumaczący w innym środowisku (ma `torch`,
  np. `python-wiedza`/`python-obrazy`), nie sam faster-whisper.
- **Pewność (`probability`) per-słowo nie jest tym samym co poprawność transkrypcji języka
  ogólnie** — w przepisie 1 słowo o `p=0.97` bywało poprawne, ale nie traktuj jednego progu jako
  absolutnej gwarancji; to sygnał priorytetyzujący ręczną weryfikację, nie automatyczny wyrok.

## 7. Łączenie z innymi programami i weryfikacja wyniku

- **`whisperx`** (osobny skill/środowisko) — gdy zadanie wymaga diaryzacji mówców albo
  dokładniejszego wyrównania fonemowego niż standardowe znaczniki czasu Whisper.
- **`srt`** (osobny skill) — dalsza obróbka pliku `.srt` wygenerowanego w przepisie 3: łączenie
  napisów, przesunięcie czasu, deduplikacja powtórzeń.
- **`ffmpeg`/`sox`** — normalizacja głośności, odszumienie WSTĘPNE przed transkrypcją (czystszy
  sygnał = mniej błędów fonetycznych); `deep-filter`/`demucs` do bardziej zaawansowanego
  odszumiania/separacji przed transkrypcją trudnego materiału.
- **Weryfikacja wyniku:** `info.language_probability` (pewność wykrytego/potwierdzonego języka —
  wartość `1.0` w testach przy jawnym `language="pl"`) i per-słowo `probability` (przepis 1) to
  jedyne wbudowane, programowe sygnały jakości — biblioteka nie daje ogólnej metryki „jak dobra
  jest ta transkrypcja"; przy krytycznych materiałach zawsze porównaj wynik małego i dużego modelu
  (przepis 11) — rozbieżność w tekście jest sama w sobie sygnałem niepewności.

## 8. Licencja

`faster-whisper` — **MIT**. `ctranslate2` — **MIT** (zweryfikowano w metadanych pakietu: `License:
MIT`). `av` (PyAV) — **BSD-3-Clause**. Oba modele na dysku (`modele/mowa`,
`modele/whisper-large-v3-turbo`) — **MIT** (zweryfikowano w `README.md` każdego modelu: `license:
mit`, karta modelu OpenAI Whisper) — wolne użycie komercyjne, bez ograniczeń. Brak komponentów
niekomercyjnych w tym środowisku.
