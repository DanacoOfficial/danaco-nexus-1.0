---
name: python-wideo
description: Środowisko Pythona „wideo" na serwerze Nexusa (MoviePy 2.1.2, PySceneDetect, OpenTimelineIO, auto-editor, stable-ts, ffsubsync) razem z Practical-RIFE (interpolacja klatek, osobny program spoza tego środowiska) — programowy montaż: przycinanie/skalowanie klipów, wykrywanie cięć scen, budowa i odczyt osi czasu (OTIO), automatyczne wycinanie ciszy, transkrypcja z czasami słów, synchronizacja napisów, płynniejszy ruch/zwolnione tempo przez interpolację klatek. Sięgaj po ten skill, gdy montaż/analiza wideo ma być sterowana kodem (nie ręcznie w edytorze), gdy trzeba wykryć cięcia scen, wyciąć ciszę automatycznie, zsynchronizować napisy, albo spłynnić/zwolnić materiał (RIFE).
---

# Środowisko „wideo" (python-wideo) i RIFE na serwerze Nexusa

## Do czego służy i kiedy sięgać

To środowisko Pythona z biblioteką **MoviePy** (programowa edycja: cięcie, skalowanie, kompozycja),
**PySceneDetect** (automatyczne wykrywanie cięć scen), **OpenTimelineIO** (format wymiany osi czasu między
programami montażowymi), **auto-editor** (automatyczne wycinanie ciszy/martwych fragmentów),
**stable-ts**/**ffsubsync** (transkrypcja z dokładnymi czasami słów i synchronizacja napisów). Osobno w tym
samym skillu: **Practical-RIFE** (`/danaco/programy/wideo/rife/program`) — interpolacja klatek (płynniejszy
ruch albo spowolnienie z zachowaniem płynności), program niezależny od tego środowiska Pythona, ale
funkcjonalnie część tego samego etapu montażu.

Sięgaj po ten skill, gdy zadanie to:
- programowy montaż sterowany danymi (np. ta sama operacja cięcia/skalowania na dziesiątkach plików),
- automatyczne wykrycie, gdzie w materiale są cięcia sceny (do dalszego podziału/katalogowania),
- budowa/odczyt pliku osi czasu w formacie wymiennym (OTIO) do przekazania między narzędziami,
- automatyczne wycięcie ciszy/martwych fragmentów z nagrania (podcast, wykład) bez ręcznego przeglądania,
- transkrypcja z precyzyjnymi znacznikami czasu słów, synchronizacja gotowych napisów z nowym montażem,
- spowolnienie materiału albo wygładzenie ruchu przez wygenerowanie dodatkowych klatek (RIFE).

### Kiedy NIE używać i czym zastąpić

- **Proste operacje na jednym pliku** (konwersja formatu, przycięcie jednego zakresu czasu, zmiana
  rozdzielczości) — `ffmpeg` bezpośrednio jest szybszy i prostszy niż uruchamianie interpretera Pythona.
- **Montaż z przejściami/wieloma warstwami/napisami wypalanymi na stałe** — `melt`/Shotcut (oś czasu MLT)
  jest właściwszym narzędziem do złożonego montażu wielościeżkowego; MoviePy sprawdza się do prostszych,
  programowych operacji i przygotowania materiału, nie do pełnego finalnego montażu z efektami.
- **Transkrypcja bez potrzeby precyzyjnych czasów słów, tylko sam tekst** — zwykły `whisperx` bez
  `stable-ts` może wystarczyć, jeśli nie potrzeba dopasowania słowo-po-słowie do montażu.
- **Interpolacja klatek na bardzo długim materiale bez wcześniejszego testu** — RIFE jest kosztowne czasowo
  (patrz przepis 5); zawsze testuj na krótkim wycinku przed pełnym przebiegiem.

## Uruchamianie na serwerze Nexusa

**Stan na serwerze:** polecenie `python-wideo` **istnieje w
`/danaco/programy/bin` i działa poprawnie** (stan po naprawie 28.09 — skrypt-uruchamiacz `exec`,
nie dowiązanie symboliczne; zweryfikowano: `python-wideo -c "import moviepy"` → działa). Równoważna
pełna ścieżka interpretera tego środowiska to
**`/danaco/programy/wideo/python-wideo/srodowisko/bin/python`**.

```
/danaco/programy/wideo/python-wideo/srodowisko/bin/python -c "import moviepy; print(moviepy.__version__)"
→ 2.1.2
```
Środowisko leży pod `/danaco/programy/wideo/python-wideo/srodowisko`.

**RIFE (Practical-RIFE) — również bez wrappera w `bin/`**, uruchamiany bezpośrednio jako skrypt tym samym
interpreterem:
```
/danaco/programy/wideo/python-wideo/srodowisko/bin/python /danaco/programy/wideo/rife/program/inference_video.py [opcje]
```
Modele RIFE: `/danaco/programy/modele/wideo/rife/v4.25/train_log/` — **ważne: `--model` musi wskazywać na
podkatalog `train_log`, nie na katalog wersji** (`v4.25` sam w sobie nie zawiera `flownet.pkl` bezpośrednio
— patrz Pułapki). Program ma też wbudowany, domyślny model w `/danaco/programy/wideo/rife/program/train_log/`
(używany automatycznie, gdy `--model` nie podano).

Piaskownica: MoviePy/PySceneDetect/OTIO pracują lokalnie na plikach, zero sieci. **`auto-editor` może przy
pierwszym użyciu spróbować pobrać dodatkowy plik binarny z internetu — patrz Pułapki.**

## Przepisy krok po kroku (przetestowane na tym serwerze)

Materiał testowy: krótkie klipy wygenerowane przez `ffmpeg` (`testsrc`, kolory jednolite, sinus) — bez
zależności od zewnętrznych plików.

### 1. Przycięcie i przeskalowanie klipu (MoviePy)

```python
from moviepy import VideoFileClip
clip = VideoFileClip("wejscie.mp4")
przycieta = clip.subclipped(0.5, 2.0).resized(0.5)
przycieta.write_videofile("wynik.mp4", fps=25, logger=None)
```
Wynik próby: **0,32 s** dla klipu wejściowego 3 s → wynik 1,5 s, rozmiar zmniejszony do (320, 180) z
(640, 360). MoviePy 2.x zmieniło nazwy metod względem 1.x — `subclipped`/`resized` (z końcówką `-ed`), nie
`subclip`/`resize` ze starszych tutoriali; sprawdzaj wersję biblioteki przy kopiowaniu przykładów z
dokumentacji/internetu, bo API 1.x i 2.x różnią się nazwami metod.

### 2. Wykrycie cięć scen (PySceneDetect)

```python
from scenedetect import detect, ContentDetector
sceny = detect("wejscie.mp4", ContentDetector())
for poczatek, koniec in sceny:
    print(poczatek.get_timecode(), "->", koniec.get_timecode())
```
Wynik próby na klipie złożonym z dwóch 1,5-sekundowych segmentów jednolitego koloru (czerwony→niebieski):
**0,03 s**, dokładnie **2 wykryte sceny**, granica dokładnie na **00:00:01.520** — trafne wykrycie miejsca
cięcia. Użyteczne do automatycznego podziału długiego nagrania na segmenty przed dalszą obróbką/katalogowaniem,
bez ręcznego przeglądania materiału klatka po klatce.

### 3. Budowa i odczyt osi czasu w formacie wymiennym (OpenTimelineIO)

```python
import opentimelineio as otio
timeline = otio.schema.Timeline(name="Projekt")
track = otio.schema.Track(name="V1")
timeline.tracks.append(track)
for nazwa, dlugosc_s in [("intro", 2.0), ("glowna", 5.0), ("outro", 1.5)]:
    klip = otio.schema.Clip(name=nazwa, source_range=otio.opentime.TimeRange(
        start_time=otio.opentime.RationalTime(0, 25),
        duration=otio.opentime.RationalTime(dlugosc_s * 25, 25)))
    track.append(klip)
otio.adapters.write_to_file(timeline, "projekt.otio")
```
Wynik próby: zapis i odczyt pliku `.otio` z 3 klipami, odczytana suma długości **8,5 s** — zgodna z sumą
wejściową (2,0+5,0+1,5). OTIO to format wymiany między programami montażowymi (DaVinci Resolve, Premiere
przez wtyczki, Kdenlive) — buduj oś czasu programowo tutaj, gdy plan montażu pochodzi z danych (np. lista
segmentów z bazy danych materiałów portalu), a finalny montaż ma powstać w pełnoprawnym edytorze.

### 4. Automatyczne wycięcie ciszy (auto-editor) — uwaga na pobranie binarki

```bash
python -m auto_editor wejscie.mp4 --edit audio:threshold=4% -o wynik.mp4 --no-open
```
Wynik próby: **0,92 s**, z 3,0 s materiału (1 s dźwięku + 1 s ciszy + 1 s dźwięku) do **2,4 s** po
wycięciu środkowego fragmentu ciszy (zachowano mały margines, nie wycięto co do klatki). **Zweryfikowana
pułapka:** przy tym uruchomieniu program wypisał `Downloading auto-editor binary for your platform... URL:
https://github.com/WyattBlue/auto-editor/releases/... Download completed successfully!` — pakiet Pythona
`auto-editor` **pobiera dodatkowy plik binarny przy pierwszym użyciu**, jeśli nie jest jeszcze
zbuforowany. Na serwerze z ograniczoną/pośredniczoną siecią sprawdź to zawczasu (pierwsze uruchomienie w
środowisku testowym, nie dopiero w pełnej automatyzacji produkcyjnej) — kolejne uruchomienia po pobraniu
nie generują już tego kroku.

### 5. Interpolacja klatek 2× (RIFE) — płynniejszy ruch / baza pod zwolnione tempo

```bash
python /danaco/programy/wideo/rife/program/inference_video.py \
  --video=wejscie.mp4 --output=wynik.mp4 \
  --model=/danaco/programy/modele/wideo/rife/v4.25/train_log --multi=2
```
Wynik próby: **6,70 s** dla materiału 76 klatek (25 kl/s → **50 kl/s**, długość zachowana: 3,02 s),
przetwarzanie w tempie ~14–15 klatek/s. **Zweryfikowana pułapka:** `--model` musi wskazywać katalog
**zawierający bezpośrednio `flownet.pkl`** — podanie `.../rife/v4.25` (bez końcowego `/train_log`) daje
`FileNotFoundError: .../v4.25/flownet.pkl`, bo plik faktycznie leży w podkatalogu `train_log` tej wersji.
`--multi=N` mnoży liczbę klatek (2 = podwojenie, przydatne zarówno do płynniejszego 50/60 kl/s, jak i jako
baza pod spowolnienie w postprodukcji — wyeksportuj przy oryginalnym `fps`, żeby uzyskać slow motion zamiast
wyższej płynności przy tej samej prędkości).

## Jakość na poziomie studia i wydajność

- Wszystkie operacje MoviePy/PySceneDetect/OTIO na krótkich klipach testowych to ułamki sekund — dla
  długiego materiału (dziesiątki minut) czas rośnie w przybliżeniu liniowo z długością/liczbą klatek;
  testuj na krótkim wycinku przed pełnym przebiegiem na produkcyjnym materiale.
- RIFE jest zauważalnie kosztowniejszy (rząd sekund na sekundę materiału przy `multi=2` na tym CPU) —
  planuj budżet czasu proporcjonalnie do długości materiału i mnożnika `--multi`, nie zakładaj czasu
  rzędu MoviePy dla tego konkretnego kroku.
- `auto-editor` z progiem `audio:threshold=4%` w próbie zachował rozsądny margines wokół ciszy zamiast
  wycinać co do klatki — dostosuj próg do charakteru materiału (nagranie studyjne z niskim szumem tła
  pozwala na niższy próg niż nagranie terenowe).

## Pułapki i typowe błędy

- **`python-wideo` działa poprawnie w PATH** (naprawiono 28.09, wcześniej gubił venv) — obie formy
  (polecenie i pełna ścieżka interpretera, sekcja Uruchamianie) są równoważne.
- **API MoviePy 1.x vs 2.x** — nazwy metod się zmieniły (`subclip`→`subclipped`, `resize`→`resized`);
  sprawdzaj wersję (`moviepy.__version__` = 2.1.2 na tym serwerze) przed kopiowaniem starszych przykładów.
- **`auto-editor` pobiera binarkę przy pierwszym użyciu** — patrz przepis 4, przetestuj to zawczasu.
- **Zła ścieżka `--model` dla RIFE** — patrz przepis 5, potrzebny podkatalog `train_log`.
- **Brak audio w materiale wejściowym RIFE** — program poprawnie to wykrywa i wypisuje informacyjne
  `Source video has no audio stream, nothing to merge` zamiast błędu — nieszkodliwe, jeśli materiał
  faktycznie nie ma dźwięku (jak w próbie), ale sprawdź, czy to zamierzone, jeśli oczekiwałeś ścieżki audio
  w wyniku.

## Łączenie z innymi programami i sprawdzanie wyniku

- **`ffmpeg`/`ffprobe`** — MoviePy/RIFE/auto-editor wewnętrznie korzystają z `ffmpeg`; zawsze weryfikuj
  finalny wynik przez `ffprobe` (długość, klatkaż, obecność ścieżek) niezależnie od logów samego narzędzia.
- **`melt`/Kdenlive** — dalszy, pełny montaż na bazie osi czasu OTIO zbudowanej w przepisie 3.
- **`whisperx`** — alternatywa/uzupełnienie `stable-ts` do transkrypcji, gdy nie są potrzebne aż tak
  precyzyjne czasy pojedynczych słów.
- **`srt`** — dalsza obróbka plików napisów po `ffsubsync`/`stable-ts`.
- **`realesrgan`** — powiększenie rozdzielczości materiału po interpolacji klatek RIFE, jeśli oba kroki są
  potrzebne w tym samym potoku odnawiania starego materiału.
- **Sprawdzanie wyniku**: `ffprobe -show_entries format=duration -show_entries stream=r_frame_rate` po
  każdym kroku (długość i klatkaż zgodne z oczekiwaniem — jak w każdym przepisie powyżej).

## Licencja

MoviePy — **MIT**. PySceneDetect — **BSD-3-Clause**. OpenTimelineIO — **Apache-2.0** (projekt Academy
Software Foundation). auto-editor — **Unlicense**. stable-ts — **MIT**. ffsubsync — **MIT**.
Practical-RIFE — zweryfikowano plik `/danaco/programy/wideo/rife/program/LICENSE`: **MIT** (bez dodatkowych
zastrzeżeń w tym pliku). Oryginalny projekt badawczy RIFE (publikacja ECCV) bywał w przeszłości
dystrybuowany z osobnymi ograniczeniami na wagi modelu w innych repozytoriach — skoro na tym serwerze
towarzyszący plik `LICENSE` jest czystym MIT, traktuj to jako obowiązujące dla tej konkretnej kopii, ale
przy wątpliwościach co do konkretnego pliku wag (`flownet.pkl`) sprawdź, czy repozytorium źródłowe nie
dołącza osobnej noty licencyjnej dla samych wag, zanim uznasz sprawę za w pełni rozstrzygniętą.
