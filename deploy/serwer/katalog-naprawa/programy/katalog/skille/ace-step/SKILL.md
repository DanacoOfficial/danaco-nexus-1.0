---
name: ace-step
description: Generuje muzykę (piosenki z wokalem — także po polsku, i podkłady instrumentalne) z opisu tekstowego (caption) i opcjonalnie tekstu piosenki, modelem ACE-Step 1.5 (wariant „turbo", 8 kroków dyfuzji) w środowisku `python-muzyka-ace`. Sięgaj po ten skill, gdy trzeba wygenerować podkład muzyczny do filmu/reklamy, utwór z wokalem i tekstem, albo instrumentalne tło — z samego opisu stylu (gatunek, tempo, nastrój) bez potrzeby komponowania nut. Działa CPU-only, generacja jest kosztowna czasowo (dziesiątki sekund na 10 s materiału) — zawsze `nice`/`ionice`/`timeout`, najwyżej jeden taki proces naraz na tym współdzielonym serwerze.
---

# ace-step — generowanie muzyki z opisu (ACE-Step 1.5, Python)

> **Aktualizacja 30.09.2026.** Kod modelu w `modele/muzyka/ace-step-1.5/acestep-v15-turbo` (`configuration_acestep_v15.py`, `modeling_acestep_v15_turbo.py`) zsynchronizowano z pakietem, więc `python-muzyka-ace` nie próbuje go nadpisywać przy starcie (`_check_code_mismatch` zwraca pustą listę); kopie sprzed synchronizacji są w kopii zapasowej katalogu.

## Do czego służy i mocne strony

ACE-Step 1.5 to model generowania muzyki metodą dyfuzji (DiT — Diffusion Transformer) sterowany
opisem tekstowym (`caption`: gatunek, instrumenty, nastrój, tempo) i opcjonalnie tekstem piosenki
(`lyrics`) z podziałem na sekcje. Wariant zainstalowany na serwerze to **`acestep-v15-turbo`** —
zoptymalizowany pod małą liczbę kroków dyfuzji (8, zamiast typowych 32–100 dla modelu bazowego), więc
znacznie szybszy kosztem części jakości względem pełnego modelu.

Mocne strony:
- **Generowanie z samego opisu tekstowego** — nie trzeba MIDI ani nut, wystarczy opis stylu.
- **Wsparcie dla wokalu i tekstu piosenki**, w tym po polsku (`vocal_language`) — nie tylko
  instrumentalne podkłady.
- **Wiele trybów zadania** (`task_type`): `text2music` (od zera), `cover` (reinterpretacja
  istniejącego nagrania), `repaint`/`lego` (edycja fragmentu istniejącego utworu), `extract`
  (wydobycie elementu, np. wokalu/instrumentu), `complete` (dokończenie fragmentu).
- **Kontrola parametrów muzycznych** — `bpm`, `keyscale` (tonacja), `timesignature`, `duration`
  (10–600 s) — albo pozostawienie modelowi automatycznego doboru.
- **Kilka wyjść na jedno wywołanie** (`batch_size`) z różnymi ziarnami losowości — szybkie
  porównanie wariantów tego samego opisu.

## Kiedy NIE używać i czym zastąpić

- **Precyzyjna, nutowa kompozycja** (dokładna melodia, konkretne akordy) — `csound`/`lilypond`+
  `fluidsynth`/`musescore`, nie `ace-step` (który generuje na podstawie opisu stylu, nie dokładnej
  partytury — wynik jest „w duchu" opisu, nie deterministyczną realizacją zadanych nut).
- **Bardzo szybkie generowanie w pętli wielu wariantów** — `acestep-cpp` (silnik C++, bez narzutu
  Pythona/PyTorch) bywa szybszy do masowej generacji — patrz osobny skill `acestep-cpp`.
- **Synteza mowy/lektor** — `chatterbox`/`lekkie`/`python-lektor-f5`/`moss-tts`, nie `ace-step`
  (mimo że `ace-step` też generuje wokal, jest to wokal śpiewany w kontekście utworu muzycznego, nie
  neutralny lektor).
- **Rozdzielenie istniejącego nagrania na wokal/instrumental** — `audio-separator`
  (`python-dzwiek`), zadanie odwrotne do generowania.

## Uruchamianie na serwerze Nexusa

**Polecenie `python-muzyka-ace` działa poprawnie w `/danaco/programy/bin`** (stan po naprawie
28.09 — to skrypt-uruchamiacz `exec .../srodowisko/bin/python "$@"`, nie dowiązanie symboliczne;
zweryfikowano: aktywuje pakiety środowiska poprawnie). Pełna ścieżka interpretera nadal działa
jako równoważny zapis: `/danaco/programy/dzwiek/muzyka/ace-step/srodowisko/bin/python`.
Zweryfikowana wersja: Python 3.12.14.

**Skrypt CLI** `acestep` (`.../ace-step/srodowisko/bin/acestep`) uruchamia domyślnie
**serwer Gradio** (interfejs webowy), nie nadaje się do jednorazowego, bezokiennego wywołania.
**Właściwe, przetestowane narzędzie wsadowe to `cli.py`** w katalogu programu:
```bash
cd /danaco/programy/dzwiek/muzyka/ace-step/program
/danaco/programy/dzwiek/muzyka/ace-step/srodowisko/bin/python cli.py -c config.toml
```
`cli.py` **bez** `-c CONFIG` uruchamia interaktywny kreator pytań (niedziałający w automatyzacji) —
**zawsze podawaj `-c` ze ścieżką do pliku TOML** przygotowanego wcześniej.

**Modele na dysku, jak wskazać lokalizację bez pobierania**: katalog `checkpoints/` wewnątrz
katalogu `program/` (`dzwiek/muzyka/ace-step/program/checkpoints`) **nie istnieje** — rzeczywiste
wagi modelu leżą w (ścieżka `modele/` identyczna stara i nowa):
`/danaco/programy/modele/muzyka/ace-step-1.5/` (podkatalogi `acestep-v15-turbo/`,
`acestep-5Hz-lm-1.7B/`, `vae/`, `Qwen3-Embedding-0.6B/`). Wskaż to jawnie zmienną środowiskową
**przed** uruchomieniem:
```bash
export ACESTEP_CHECKPOINTS_DIR=/danaco/programy/modele/muzyka/ace-step-1.5
```
Potwierdzone testem: z tą zmienną `cli.py` poprawnie znalazł i wczytał model bez żadnej próby
pobrania.

Praca CPU-only (potwierdzone w logu startowym: „No GPU detected, running on CPU", „GPU Memory: 0.00
GiB", „Configuration Tier: tier1"). **Model ciężki (DiT + LM + VAE)** — zawsze `nice -n 19 ionice -c3`
i `timeout` (co najmniej kilkaset sekund), najwyżej jeden taki proces naraz na współdzielonym
serwerze produkcyjnym.

## Format pliku konfiguracyjnego TOML (pola istotne w praktyce)

```toml
task_type = "text2music"
caption = "spokojny instrumentalny podklad fortepianowy, wolne tempo"
instrumental = true          # true = bez wokalu; false + lyrics = piosenka z wokalem
duration = 10.0                # sekundy, 10-600; ujemne/None = model dobiera sam
inference_steps = 8             # 8 dla turbo (domyślne i zalecane); wyższe = wolniej, nieco lepiej dla modelu bazowego (nie turbo)
seed = 42
use_random_seed = false        # UWAGA: patrz pułapka niżej - bez tego seed bywa ignorowany
device = "cpu"
batch_size = 1                  # liczba wariantów na wywołanie; domyślnie (z configu) 2, obniż dla szybszych testów
```

Dodatkowe pola dla piosenki z wokalem:
```toml
instrumental = false
lyrics = "[Verse]\nPierwsza linijka tekstu\nDruga linijka\n[Chorus]\nRefren tutaj"
vocal_language = "pl"
```

Dodatkowe pola dla kontroli muzycznej:
```toml
bpm = 120
keyscale = "C Major"
timesignature = 4
```

## Przepisy krok po kroku

Przepisy niżej pochodzą z etapu przed przeprowadzką serwera (ścieżki i przykłady zaktualizowane 28.09.2026); w tej weryfikacji nie powtórzono ich (model muzyczny — przepisy generujące dźwięk nie są szybkie; obecność binariów `acestep-ace-*` sprawdzona).

**1. Pierwsza generacja — instrumentalny podkład z opisu**
```bash
export ACESTEP_CHECKPOINTS_DIR=/danaco/programy/modele/muzyka/ace-step-1.5
cd /danaco/programy/dzwiek/muzyka/ace-step/program
cat > config.toml <<'EOF'
task_type = "text2music"
caption = "spokojny instrumentalny podklad fortepianowy, wolne tempo"
instrumental = true
duration = 10.0
inference_steps = 8
seed = 42
use_random_seed = false
device = "cpu"
EOF
nice -n 19 ionice -c3 timeout 280 \
  /danaco/programy/dzwiek/muzyka/ace-step/srodowisko/bin/python cli.py -c config.toml
```
Wynik próby: **pełny sukces**, dokładny podział czasu z logu:
- Inicjalizacja handlerów (DiT + LM, choć LM domyślnie nieaktywny na tier1 bez GPU): kilka-kilkanaście s
- **Generacja: 60,18 s całkowitego czasu, w tym DiT: 21,08 s**, dla **2 wariantów po 10 s** (domyślny
  `batch_size` z configu wynosił tu 2, mimo braku jawnego wpisu — patrz pułapka niżej)
- Wynik: 2 pliki FLAC (`output/<uuid>.flac`), **48 000 Hz, stereo, dokładnie 10,000 s**
- Zweryfikowane `ffprobe`+`volumedetect`: `mean_volume: -19,8 dB`, `max_volume: -1,0 dB` — realny,
  niemilczący sygnał muzyczny (nie cisza/szum).

**2. Ograniczenie do jednego wariantu (szybszy test)**
```toml
batch_size = 1
```
Zmniejsza czas generacji proporcjonalnie do liczby wariantów — przy pierwszych testach/iteracji nad
opisem zawsze `batch_size = 1`, zwiększ dopiero przy finalnym wyborze najlepszego wariantu.

**3. Piosenka z wokalem po polsku**
```toml
task_type = "text2music"
caption = "energiczna piosenka pop, gitary elektryczne, radosny nastroj"
instrumental = false
lyrics = "[Verse]\nSlonce wschodzi nad miastem znow\n[Chorus]\nIdziemy razem, nowy dzien"
vocal_language = "pl"
duration = 15.0
inference_steps = 8
batch_size = 1
```
Ten sam wzorzec wywołania co przepis 1 — generowanie z wokalem trwa proporcjonalnie dłużej niż
instrumentalne o tej samej długości (więcej informacji do zakodowania w tym samym czasie audio).

**4. Kontrola parametrów muzycznych zamiast automatycznego doboru**
```toml
bpm = 120
keyscale = "A Minor"
timesignature = 4
```
Dodaj do configu, gdy potrzebne jest dopasowanie do istniejącego materiału (np. tempo zgodne z
montażem wideo) zamiast pozostawiania modelowi swobody.

**5. Zadanie „cover" — reinterpretacja istniejącego nagrania**
```toml
task_type = "cover"
src_audio = "/sciezka/do/oryginalu.wav"
caption = "wersja akustyczna, gitara i wokal"
audio_cover_strength = 0.5
```
`src_audio` **wymagane** dla `task_type` z grupy `cover`/`repaint`/`lego`/`extract`/`complete` —
`cli.py` odmówi uruchomienia bez tego pola dla tych trybów (walidacja w kodzie, potwierdzona lekturą
źródła `cli.py`).

## Tryby zadania (`task_type`) — pełny przegląd

| `task_type` | Co robi | Wymaga `src_audio` |
|---|---|---|
| `text2music` | generowanie od zera z opisu (+ opcjonalnie tekstu) | nie |
| `cover` | reinterpretacja istniejącego nagrania w nowym stylu | tak |
| `repaint` | ponowne wygenerowanie wskazanego fragmentu czasowego (`repainting_start`/`repainting_end`) przy zachowaniu reszty | tak |
| `lego` | edycja/wymiana elementu (np. podmiana instrumentu) przy zachowaniu struktury utworu | tak |
| `extract` | wydobycie wskazanego elementu (np. samego wokalu) z istniejącego miksu | tak |
| `complete` | dokończenie/rozszerzenie istniejącego, niepełnego nagrania | tak |

Dla trybów wymagających `src_audio`, `cli.py` **odmawia uruchomienia bez tego pola** (walidacja przy
starcie, nie dopiero w trakcie długiej generacji) — błąd pojawia się natychmiast, oszczędzając czas
w porównaniu do odkrycia braku dopiero po zakończeniu (długiej) generacji.

## Rola modelu językowego (5Hz LM) i kiedy się włącza

Log startowy pokazuje „Default LM Init: False" na tym serwerze (tier1, brak GPU) — domyślnie model
5Hz LM (`acestep-5Hz-lm-1.7B`, odpowiedzialny za rozumowanie „Chain-of-Thought" nad metadanymi
muzycznymi: automatyczne dobieranie BPM/tonacji/struktury z opisu) **nie jest wczytywany**, żeby
oszczędzić czas i pamięć na słabszym sprzęcie. Włączenie go (`thinking = true` w TOML) daje
potencjalnie lepiej dobrane metadane muzyczne kosztem znacznie dłuższego czasu generacji (dodatkowy
przebieg dużego modelu językowego przed właściwą syntezą dźwięku) — na CPU tego serwera rozważ to
świadomie, nie jako domyślne ustawienie dla każdego zadania.

## Jakość, wydajność, limity i pułapki

- **`acestep` (bez `cli.py`) uruchamia serwer Gradio, nie generuje bezpośrednio** — do wsadowej,
  bezokiennej pracy zawsze `cli.py -c CONFIG`, nigdy sam `acestep`.
- **`checkpoint_dir`/`ACESTEP_CHECKPOINTS_DIR` musi wskazywać `/danaco/programy/modele/muzyka/
  ace-step-1.5`** — katalog `checkpoints/` w katalogu programu **nie istnieje**; bez tej zmiennej
  program spróbuje pobrać model.
- **`seed` w TOML bez jawnego `use_random_seed = false` bywa cicho ignorowany** — potwierdzone w
  kodzie źródłowym `cli.py` (komentarz „issue #1259"): sam wpis `seed = 42` bez `use_random_seed =
  false` może zostać nadpisany domyślnym losowym ziarnem. Zawsze ustawiaj oba pola razem, jeśli
  powtarzalność wyniku ma znaczenie.
- **Domyślny `batch_size` z configu (tu: 2) generuje więcej wariantów niż być może potrzeba** —
  jawnie ustaw `batch_size = 1` dla szybkich testów.
- **Wydajność na CPU**: ok. 60 s na 10 s materiału przy 2 wariantach (~30 s/wariant przy 8 krokach
  turbo) — dla dłuższych utworów (np. 60 s) planuj proporcjonalnie więcej czasu i hojny `timeout`.
- **Model turbo (8 kroków) to kompromis szybkość/jakość** — wyższa liczba `inference_steps` poprawia
  jakość głównie dla modelu bazowego (nie-turbo, niezainstalowanego tu) — na tym serwerze zwiększanie
  `inference_steps` ponad domyślne 8 dla wariantu turbo ma ograniczony sens (nietestowane, poza
  zakresem tej partii testów czasowo).

## Łączenie z innymi programami i weryfikacja wyniku

- **Z `acestep-cpp`**: alternatywny, natywny silnik C++ tej samej rodziny modeli — osobny skill,
  potencjalnie szybszy do masowej generacji bez narzutu PyTorch/Pythona.
- **Z `python-dzwiek`**: normalizacja głośności (`pyloudnorm`) i dalszy miks wygenerowanego podkładu
  z innymi ścieżkami (np. lektorem).
- **Z `fpcalc`**: odcisk akustyczny do porównania wariantów/wykrycia zbyt podobnych wyników przy
  wielu generacjach.
- **Weryfikacja wyniku**: `ffprobe` (czas trwania, częstotliwość próbkowania — 48 000 Hz stereo
  potwierdzone), `ffmpeg -af volumedetect` (realny sygnał, nie cisza) — zawsze też odsłuchowa
  kontrola zgodności stylu z opisem (`caption`), bo model bywa niedosłowny w interpretacji opisu.

## Licencja

ACE-Step — sprawdź aktualną licencję modelu na karcie repozytorium (StepFun/ACE-Step) przed użyciem
w produkcie komercyjnym — modele generowania muzyki tej klasy bywają publikowane z ograniczeniami
użycia komercyjnego i/lub wymogiem oznaczenia treści jako wygenerowanej przez AI. Kod pakietu
(`acestep`) — sprawdź plik `LICENSE` w `/danaco/programy/dzwiek/muzyka/ace-step/program/` dla warunków samego
oprogramowania, niezależnie od licencji wag modelu.
