---
name: llama-cpp
description: Dwa niezależne narzędzia oparte o silnik llama.cpp — (1) MOSS-TTS: lektor do długich nagrań/dialogów z klonem głosu z próbki referencyjnej, uruchamiany jako moduł Pythona `moss_tts_delay.llama_cpp` (nie plik `moss-tts` w `bin/`, którego obecnie nie ma); (2) `llama-cli`: lokalny model językowy tekstowy (Qwen3-4B) do generowania tekstu bez wysyłania danych poza serwer. Sięgaj po MOSS-TTS do długiej narracji/audiobooka/dialogu wielu głosów po polsku. `llama-cli`/Qwen3-4B jest oznaczony przez zespół serwera jako słaby i wolny, do usunięcia z rejestru — agent Nexusa pracuje na docelowym modelu agenta, nie na tym lokalnym LLM; NIE proponuj go jako rozwiązania zadań tekstowych.
---

# llama-cpp — MOSS-TTS (lektor) i llama-cli (lokalny LLM tekstowy)

To dwa różne narzędzia zebrane w jednym katalogu `kod/llama-cpp` bo współdzielą silnik inferencji
llama.cpp. Mają zupełnie inne zastosowania — opisane osobno niżej.

## Część 1: MOSS-TTS — lektor do długich nagrań i dialogów

### Do czego służy i mocne strony

MOSS-TTS-Delay to model lektorski zbudowany na architekturze podobnej do dużego modelu językowego
(backbone w formacie GGUF wykonywany przez llama.cpp) + osobny tokenizator/dekoder dźwięku ONNX.
Zaprojektowany pod **długą narrację i dialogi wielu głosów** (audiobook, wielogodzinne nagrania), z
klonem głosu z próbki referencyjnej.

Mocne strony:
- **Architektura pod długie formy** — w przeciwieństwie do `chatterbox`/`python-lektor-f5`
  (pojedyncze krótkie wypowiedzi), MOSS-TTS jest pomyślany pod dłuższe, ciągłe narracje.
- **Klon głosu z próbki** (`--reference`), podobnie jak inne silniki lektorskie serwera.
- **W pełni lokalny, offline** — backbone GGUF + tokenizator/dekoder ONNX, zero zależności od
  zewnętrznego API.

### Kiedy NIE używać i czym zastąpić

- **Krótka, pojedyncza wypowiedź wysokiej jakości** — `chatterbox` (RTF≈2,8–3,8) daje lepszy
  kompromis jakość/czas dla krótkich tekstów.
- **Szybki szkic tekstu** — `lekkie` (RTF≈0,13), zdecydowanie szybszy.
- **Zadanie tekstowe/rozumowanie** (podsumowanie, analiza, kod) — to zadanie dla agenta Nexusa
  opartego na docelowym modelu agenta, nie dla `llama-cli`/lokalnego Qwen3-4B (patrz Część 2 — ten model jest
  oznaczony jako słaby i przeznaczony do usunięcia z rejestru).

### Uruchamianie na serwerze Nexusa

**Polecenia `moss-tts` z rejestru programów (`programy moss-tts`) nie ma w `/danaco/programy/bin`.** Jedyny
potwierdzony, działający sposób uruchomienia to bezpośrednie wywołanie modułu Pythona:
```bash
export PYTHONPATH=/danaco/programy/dzwiek/lektor/moss/program/src
/danaco/programy/dzwiek/lektor/moss/srodowisko/bin/python -m moss_tts_delay.llama_cpp \
  --config /danaco/programy/dzwiek/lektor/moss/program/konfiguracja/cpu.yaml \
  --text "Tekst do wygenerowania" \
  --output wynik.wav
```
Zweryfikowane: pełny, poprawny render — patrz przepis 1. Plik konfiguracyjny
`konfiguracja/cpu.yaml` wskazuje wszystkie modele
(`/danaco/programy/modele/lektor/moss-tts-gguf/`, `/danaco/programy/modele/lektor/moss-audio-tokenizer-onnx/`)
i ustawia parametry CPU (`n_threads: 16`, `n_gpu_layers: 0`).

Praca CPU-only, bez okna, w pełni offline (modele lokalne). **Model ciężki** — `nice -n 19 ionice
-c3` i `timeout` (co najmniej kilkaset sekund — samo wczytanie zajmuje ok. 30 s, patrz przepis 1),
najwyżej jeden taki proces naraz.

### Pola pliku `konfiguracja/cpu.yaml` (co można bezpiecznie dostroić)

| Pole | Znaczenie | Uwaga |
|---|---|---|
| `n_threads` | liczba wątków CPU dla backbone | domyślnie 16; dopasuj do liczby rdzeni serwera przy współdzieleniu z innymi zadaniami |
| `n_ctx` | rozmiar kontekstu (tokeny) | 4096 domyślnie, wystarcza na typowe akapity |
| `n_batch` | rozmiar wsadu podczas prefill | wyższe = szybszy prefill, więcej pamięci |
| `max_new_tokens` | twardy limit kroków generowania | odpowiednik `--max-tokens` z linii poleceń, ale jako wartość domyślna configu |
| `n_gpu_layers` | warstwy na GPU | zawsze `0` na tym serwerze (brak GPU) — nie zmieniaj |
| `text_temperature`/`audio_temperature` | losowość próbkowania tekstu/audio | wyższa `audio_temperature` (domyślnie 1.7) daje więcej naturalnej zmienności barwy, ryzyko artefaktów przy zbyt wysokiej |
| `audio_repetition_penalty` | kara za powtórzenia w strumieniu audio | podnieś, jeśli wynik „zapętla się" na tym samym dźwięku |

Zmiany w `cpu.yaml` wpływają na wszystkie kolejne wywołania korzystające z tego pliku configu — dla
jednorazowego eksperymentu wygodniej skopiować plik i wskazać `--config` na kopię, niż modyfikować
wspólny plik w `.../dzwiek/lektor/moss/program/konfiguracja/` (zasada: nie zmieniaj niczego w
`/danaco/programy`).

### Przegląd opcji istotnych w praktyce

```
python -m moss_tts_delay.llama_cpp --config PLIK.yaml --text "TEKST" [OPCJE]
```
- `--config` — **wymagane**, wskazuje wszystkie ścieżki modeli i parametry silnika (nie da się
  pominąć — nie ma sensownych domyślnych wartości bez niego).
- `--reference PLIK.wav` — klon głosu z próbki (analogicznie do innych silników lektorskich).
- `--output PLIK.wav` — plik wyjściowy.
- `--max-tokens N` — limit kroków generowania (kontroluje maksymalną długość audio i czas
  wykonania — mniejsza wartość = szybszy, ale krótszy wynik, ucięty jeśli tekst wymagał więcej).
- `--text-temp`, `--audio-temp`, `--audio-rep-penalty` — parametry próbkowania osobno dla warstwy
  tekstowej i audio modelu — wyższa temperatura audio = więcej naturalnej zmienności, ryzyko
  artefaktów.
- `--low-memory` — tryb etapowy (mniej pamięci naraz), wolniejszy — do bardzo ograniczonych zasobów;
  na tym serwerze z pełną konfiguracją `cpu.yaml` nie było to potrzebne w testach.
- `--profile` — dodatkowe metryki czasowe w logu.

### Przepisy krok po kroku

Przepisy niżej pochodzą z etapu przed przeprowadzką serwera (ścieżki i przykłady zaktualizowane 28.09.2026); w tej weryfikacji ponownie sprawdzono tylko, że polecenie się uruchamia (`--version`), nie każdy przepis od nowa.

**1. Pierwsza pełna synteza krótkiego zdania**
```bash
export PYTHONPATH=/danaco/programy/dzwiek/lektor/moss/program/src
nice -n 19 ionice -c3 timeout 280 \
  /danaco/programy/dzwiek/lektor/moss/srodowisko/bin/python -m moss_tts_delay.llama_cpp \
  --config /danaco/programy/dzwiek/lektor/moss/program/konfiguracja/cpu.yaml \
  --text "Dzien dobry, to jest krotki test." --output wynik.wav --max-tokens 300
```
Wynik próby, dokładny podział czasu z logu:
- Wczytanie backbone GGUF + LM heads: ~10 s
- Wczytanie tokenizatora/dekodera audio ONNX: ~7 s
- **Całkowita inicjalizacja potoku: 30,03 s** (jednorazowy koszt, niezależny od długości tekstu)
- Generowanie: **66 kroków w 10,19 s (6,5 tokenów/s)**
- Dekodowanie 33 klatek audio do fali: 0,80 s
- **Wynik: 2,64 s audio (24 000 Hz, mono)**, plik 126 764 B
- Czas całkowity polecenia: **43,5 s**

Zweryfikowane `ffprobe`+`volumedetect`: `duration=2,64s`, `mean_volume: -20,0 dB`,
`max_volume: -3,6 dB` — realna, niemilcząca mowa.

**2. Szacowanie czasu dla dłuższego tekstu**
Licząc od zmierzonych 6,5 tokenów/s (po odjęciu jednorazowego kosztu wczytania modelu ~30 s): dla
tekstu potrzebującego np. 600 kroków generowania (dłuższy akapit) spodziewaj się ok. 90 s samego
generowania + 30 s wczytania = ok. **2 minuty** na jeden akapit. Dla wielu akapitów wczytaj model
**raz** i generuj w pętli w ramach jednego procesu (uruchomienie modułu jako biblioteki, nie
wielokrotne wywoływanie CLI), żeby nie płacić 30 s inicjalizacji za każdym razem.

**3. Ograniczenie długości generowania (`--max-tokens`)**
```bash
... --max-tokens 150   # krotszy, szybszy wynik - do szybkiego testu tekstu
```
Niższy limit skraca czas generowania proporcjonalnie, ale **ucina** audio, jeśli tekst wymagał
więcej kroków niż limit — zawsze zweryfikuj `ffprobe` na czas trwania względem oczekiwanej długości
tekstu, nie zakładaj automatycznie pełnego wypowiedzenia.

**4. Weryfikacja wyniku**
```bash
ffprobe -v error -show_entries format=duration -of default=noprint_wrappers=1 wynik.wav
ffmpeg -i wynik.wav -af volumedetect -f null - 2>&1 | grep volume
```
Standardowa kontrola (wyniki w przepisie 1).

### Jakość, wydajność, limity i pułapki

- **Polecenie `moss-tts` z dokumentacji nie istnieje** — zawsze pełne wywołanie modułu Pythona z
  jawnym `PYTHONPATH` i `--config`, patrz sekcja „Uruchamianie".
- **Inicjalizacja modelu to stały koszt ~30 s** niezależny od długości tekstu — dla wielu krótkich
  fragmentów zdecydowanie efektywniej wczytać model raz (import biblioteki w pętli) niż wywoływać
  CLI wielokrotnie.
- **~6,5 tokenów/s generowania na CPU tego serwera** — planuj czas dla dłuższych tekstów z tym
  współczynnikiem jako punktem odniesienia.

## Część 2: llama-cli — lokalny model językowy tekstowy (Qwen3-4B)

### Status: NIE POLECANY, oznaczony do usunięcia z rejestru

**Zespół serwera oznaczył ten wpis rejestru do usunięcia** z notatką: „model Qwen3-4B słaby i wolny;
agent pracuje na modelu docelowym" — czyli agent Nexusa (ten, który czyta ten skill) ma dostęp do
swojego modelu przez właściwy kanał (nie przez to narzędzie) i **nie powinien sięgać po lokalny `llama-cli` do zadań
tekstowych/rozumowania**. Ten skill dokumentuje go wyłącznie dla kompletności wykazu programów, nie
jako polecane narzędzie.

### Potwierdzona pułapka: domyślny tryb konwersacyjny blokuje proste wywołania

Test na tym serwerze: wywołanie z `-p "polecenie" -n 30` **bez** flagi trybu jednoturowego weszło w
tryb interaktywnej konwersacji i wypisywało puste znaki zachęty `>` w pętli przez pełne **81 s**
(limit `timeout 120`), **nie generując żadnego tekstu wynikowego** — najnowsze wersje `llama-cli`
domyślnie traktują modele instrukcyjne (jak Qwen3-4B-Instruct) jako tryb czatu, nie pojedynczego
dokończenia. Jeśli mimo wszystko trzeba użyć tego narzędzia, dodaj `-st`/`--single-turn` (uruchamia
konwersację na jedną turę i kończy) — nieprzetestowane do końca w tej sesji z uwagi na deprecację
narzędzia i koszt czasowy kolejnej próby (~1,5 minuty na uruchomienie).

### Zalecenie

Nie proponuj `llama-cli` jako rozwiązania zadań tekstowych agenta — to zadanie właściwego kanału
modelu agenta. Jeśli w przyszłości wpis zniknie z rejestru (zgodnie z notatką zespołu), ta sekcja
stanie się nieaktualna — sprawdź `programy -p llama-cli` przed poleganiem na obecności tego programu.

### Jedyny uzasadniony przypadek użycia: praca w pełni offline bez żadnego dostępu do modelu agenta

Jedyny scenariusz, w którym sięgnięcie po `llama-cli` mogłoby mieć sens, to całkowita, potwierdzona
niedostępność kanału do modelu agenta (np. diagnostyka awarii samej łączności agenta) — wtedy
lokalny model tekstowy, mimo słabszej jakości, jest jedyną dostępną opcją offline. Poza tym
wąskim przypadkiem traktuj obecność tego narzędzia jako fakt historyczny wykazu programów, nie jako
zalecane narzędzie pracy. Dostępne modele GGUF w `/danaco/programy/modele/obraz/enkodery/`
(`Qwen3-4B-Instruct-2507-Q8_0.gguf`, `Qwen3-4B-Q8_0.gguf`, `Qwen2.5-VL-7B-Instruct-Q4_K_M.gguf` —
ten ostatni wielomodalny, obrazowy) leżą w katalogu enkoderów obrazu, nie w dedykowanym katalogu
modeli tekstowych — kolejny sygnał, że ich rola w bieżącym układzie serwera jest pomocnicza
(np. jako enkoder w innym potoku), nie samodzielny czat tekstowy.

Jeżeli mimo wszystko trzeba wywołać `llama-cli` nieinteraktywnie, zacznij od `-st`/`--single-turn`
razem z `-p`, i zawsze z jawnym, hojnym `timeout` — potwierdzony test bez tej flagi zajął 81 s i nie
dał żadnego wyniku tekstowego, więc bez wcześniejszej weryfikacji poprawnego zestawu flag na małym
przykładzie nie zakładaj, że polecenie zwróci coś użytecznego w rozsądnym czasie.

## Łączenie z innymi programami i weryfikacja wyniku (MOSS-TTS)

- **Z `chatterbox`/`lekkie`/`python-lektor-f5`**: cztery niezależne silniki lektorskie serwera —
  wybór zależy od długości materiału (MOSS-TTS dla długich form) i wymaganego kompromisu
  jakość/prędkość (patrz porównanie RTF w skillach `chatterbox`/`lekkie`/`python-lektor-f5`).
- **Z `python-dzwiek`**: normalizacja głośności/miks wygenerowanego audio.
- **Weryfikacja wyniku**: `ffprobe`+`volumedetect` (przepis 4), oraz porównanie długości audio z
  oczekiwaną długością tekstu przy ograniczonym `--max-tokens` (ryzyko ucięcia, patrz przepis 3).

## Licencja

MOSS-TTS — sprawdź kartę modelu/repozytorium (ResembleAI/OpenMOSS lub odpowiedni autor punktu
kontrolnego GGUF) przed użyciem komercyjnym — modele tej klasy bywają publikowane z ograniczeniami.
Qwen3-4B (`llama-cli`) — licencja Apache-2.0/Qwen (sprawdź dokładną wersję na karcie modelu), ale i
tak niezalecany do użycia w pracy agenta zgodnie z notatką zespołu wyżej.
