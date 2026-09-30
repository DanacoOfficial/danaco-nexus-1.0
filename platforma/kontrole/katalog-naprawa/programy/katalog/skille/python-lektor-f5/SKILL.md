---
name: python-lektor-f5
description: Synteza mowy po polsku modelem F5-TTS dostrojonym na języku polskim („Marek" — głos męski, punkt kontrolny `model_205500.pt`), z klonem głosu z krótkiej próbki referencyjnej i jej transkrypcji. Sięgaj po ten skill jako trzeci silnik lektorski do porównania z `chatterbox`/`lekkie`, gdy potrzebna jest alternatywna barwa/charakter głosu. UWAGA: na tym serwerze silnik jest OBECNIE NIESPRAWNY offline (dwie blokady: `torchaudio.load` przez `torchcodec` szuka CUDA `libnvrtc.so.13`, oraz brak wag wokodera `charactr/vocos-mel-24khz` w pamięci podręcznej Hugging Face przy wyłączonej sieci). Ten skill podaje sprawdzony monkeypatch na pierwszą blokadę i dokładnie opisuje drugą. Wyzwalacze: „lektor F5-TTS Marek", „klon głosu z próbki i transkrypcji", „trzeci silnik TTS po polsku".
---

# python-lektor-f5 — lektor PL modelem F5-TTS („Marek")

> **Aktualizacja 30.09.2026.** Wokoder `charactr/vocos-mel-24khz` jest już w pamięci Hugging Face (`$HF_HOME`), więc próba `python-lektor-f5` przechodzi i wczytanie wokodera działa offline. Opisy braku wokodera niżej są historyczne. Wczytanie audio przez `torchaudio.load` nadal wymaga obejścia (soundfile).

## 1. Do czego służy, kiedy sięgać, a kiedy NIE — oraz OBECNY STATUS

F5-TTS to model syntezy mowy metodą przepływu (flow-matching) z klonowaniem głosu z próbki
referencyjnej **i jej transkrypcji tekstowej** (nie tylko samego dźwięku) — transkrypcja pomaga
modelowi dokładniej odwzorować prozodię i wymowę wzorca. Na serwerze Danaco zainstalowany jest
model **„Marek"** — dostrojenie F5-TTS specjalnie na języku polskim, głos męski.

Warto rozumieć architekturę, bo to ona tłumaczy obecną awarię. Potok F5-TTS ma DWA modele w serii.
Pierwszy (właściwy F5-TTS, punkt kontrolny `model_205500.pt`, 3,38 GB, lokalny na serwerze)
przekształca tekst i próbkę referencyjną w spektrogram mel — reprezentację częstotliwościową dźwięku.
Drugi, osobny model — **wokoder Vocos** (`charactr/vocos-mel-24khz`) — zamienia ten spektrogram
z powrotem na falę dźwiękową 24 kHz. Wokoder jest MAŁY, ale bez niego z modelu wychodzi tylko
spektrogram, nie plik audio. Na tym serwerze duży model jest na miejscu, a właśnie tego małego,
pobieranego z Hugging Face wokodera brakuje w pamięci podręcznej — dlatego cały potok się urywa
na ostatnim kroku, mimo że najcięższa część (3,38 GB modelu) jest gotowa.

**STATUS NA DZIŚ (zweryfikowany): silnik NIE generuje audio offline.** Rejestr programów oznacza go
`nie-dziala`. Potwierdzone dwie niezależne blokady (sekcja 8):
1. `torchaudio.load` → backend `torchcodec` → `OSError: Could not load ... libtorchcodec_image.so`
   (szuka CUDA `libnvrtc.so.13`, której nie ma na serwerze CPU-only). **Naprawialne** monkeypatchem
   `soundfile` (zweryfikowany, sekcja 5, przepis 2).
2. Wagi wokodera `charactr/vocos-mel-24khz` NIE są w pamięci podręcznej Hugging Face, a sieć jest
   wyłączona → `LocalEntryNotFoundError` przy próbie ich pobrania. **Nienaprawialne bez sieci** — to
   obecny showstopper pełnej syntezy (sekcja 8). Sam pakiet `vocos` (kod) jest zainstalowany; brakuje
   właśnie pobieranych WAG modelu wokodera.

Co DZIAŁA dziś (zweryfikowane): import biblioteki `f5_tts`, wczytanie audio przez monkeypatch,
obecność modelu „Marek" i próbek. Czego NIE da się dziś zrobić: dokończyć `tts.infer()` do pliku
audio (brak wokodera).

**Mocne strony (gdy wokoder będzie dostępny):**
- Dostrojenie specyficznie pod polski (nie ogólny model wielojęzyczny) — lepsza prozodia polska.
- Klon głosu z próbki + dokładnej transkrypcji (`ref_text`) — lepsze oddzielenie treści od barwy.
- Gotowe próbki demonstracyjne w katalogu modelu — materiał referencyjny bez nagrywania własnego.
- Trzeci, niezależny silnik lektorski obok `chatterbox`/`lekkie` do porównania charakteru głosu.

**Kiedy NIE używać i czym zastąpić na tym serwerze:**
- **Dopóki wokoder jest niedostępny — używaj `chatterbox` albo `lekkie`** do syntezy PL; F5-TTS
  wróci do gry po umieszczeniu wag wokodera w pamięci HF.
- **Szybki szkic** → `lekkie` (Supertonic), RTF≈0,13 (F5 zmierzone wcześniej RTF≈7,9 — najwolniejszy).
- **Klon głosu bez wpisywania transkrypcji** → `chatterbox` (przyjmuje samą próbkę audio).
- **Długie narracje/dialogi wielu głosów** → `moss-tts`.
- **Użycie komercyjne** → najpierw wyjaśnij licencję głosu „Marek" (sekcja Licencja).

## 2. Ścieżki na serwerze

| Element | Ścieżka |
|---|---|
| Polecenie (uruchamiacz) | `/danaco/programy/bin/python-lektor-f5` — skrypt `sh`: `exec .../srodowisko/bin/python "$@"` |
| Interpreter środowiska | `/danaco/programy/dzwiek/lektor/f5/srodowisko/bin/python` (Python **3.12.14**) |
| Model „Marek" (punkt kontrolny) | `/danaco/programy/modele/lektor/f5tts-pl-marek/model_205500.pt` (**3,38 GB**) |
| Słownik | `/danaco/programy/modele/lektor/f5tts-pl-marek/vocab.txt` |
| Próbki referencyjne | `/danaco/programy/modele/lektor/f5tts-pl-marek/samples/` (5 plików, sekcja 5) |
| Licencja modelu | `/danaco/programy/modele/lektor/f5tts-pl-marek/LICENSE` (MIT) |
| Rejestr | `/danaco/programy/katalog/rejestr/dzwiek.json`, dział `dzwiek` |

**Ważne:** wołaj `python-lektor-f5` (uruchamiacz), NIE twórz dowiązania do interpretera — Python
szuka `pyvenv.cfg` obok wywołanego pliku, więc dowiązanie z `bin/` uruchamiałoby bazowy interpreter
bez pakietów środowiska (to była historyczna pułapka, naprawiona uruchamiaczem `exec`).

## 3. Pliki tymczasowe, pamięć podręczna Hugging Face

- **Wyniki i próby kieruj do `$TMPDIR` = `/danaco/cache/konta/admin/tmp`.** NIGDY do `~` (od
  29.09.2026 `~` jest 0750 — `Permission denied`) ani do `/danaco/programy`.
- **Pamięć HF: `HF_HOME=/danaco/cache/huggingface`** (współdzielona). To tam F5-TTS szuka wag
  wokodera `charactr/vocos-mel-24khz` — obecnie ich tam BRAK (blokada 2). Aby silnik ruszył offline,
  wagi wokodera muszą trafić do tej pamięci (przez sesję z dostępem do sieci albo ręczne umieszczenie
  plików w strukturze cache HF) — czego nie da się zrobić z odciętego środowiska.
- **Model „Marek" (3,38 GB)** żyje w `/danaco/programy/modele/...`, nie w cache HF — jest lokalny
  i dostępny; problemem jest wyłącznie mały wokoder.
- **Jak wyglądałaby naprawa blokady 2.** Pamięć HF ma strukturę `models--<org>--<repo>/snapshots/<hash>/`.
  Wokoder `charactr/vocos-mel-24khz` to kilka małych plików (`config.yaml`, wagi `.bin`/`.safetensors`).
  Żeby F5 ruszył offline, te pliki muszą znaleźć się w `HF_HOME` we właściwej strukturze snapshotu —
  albo przez jednorazowe pobranie w sesji z dostępem do sieci (`hf_hub_download('charactr/vocos-mel-24khz', ...)`
  bez `local_files_only`), albo przez ręczne skopiowanie kompletu plików z innej maszyny w tę
  strukturę. Z odciętego środowiska (bieżąca sesja) nie da się tego zrobić — dlatego status
  pozostaje `nie-dziala`, a zadania lektorskie realizuj innym silnikiem.

## 4. Środowisko Pythona — pakiety i weryfikacja importów

Interpreter: `/danaco/programy/dzwiek/lektor/f5/srodowisko/bin/python`, **Python 3.12.14**.
Kluczowe pakiety (obecność potwierdzona bezpośrednim importem w tym środowisku, nie deklaracją):

| Pakiet | Wersja / stan | Rola |
|---|---|---|
| `f5_tts` | import OK | API syntezy (`from f5_tts.api import F5TTS`) |
| `torch` | **2.14.0+cpu** | rdzeń obliczeń (CPU-only, bez CUDA) |
| `torchaudio` | **2.11.0+cpu** | wczytywanie audio — patrz blokada torchcodec |
| `torchcodec` | zainstalowany, NIESPRAWNY | domyślny backend `torchaudio.load`, szuka CUDA `libnvrtc.so.13` |
| `vocos` | **0.1.0** (kod) | wokoder mel→fala; KOD obecny, WAGI (HF) brakują |
| `soundfile` | import OK | podstawa monkeypatcha zastępującego torchcodec |
| `huggingface_hub` | import OK | pobieranie/cache wokodera (obecnie blokuje: `LocalEntryNotFoundError`) |

Test importu (zweryfikowany): `python-lektor-f5 -c "import f5_tts, torch, torchaudio; print(torch.__version__, torchaudio.__version__)"` → `2.14.0+cpu 2.11.0+cpu`. Import biblioteki NIE jest
problemem — problemem jest wczytanie audio (torchcodec) i brak wag wokodera.

Dlaczego `torchcodec` psuje wczytywanie audio: nowsze `torchaudio` przeniosło dekodowanie plików do
osobnego pakietu `torchcodec`, który ładuje natywne biblioteki współdzielone. Jedna z nich
(`libtorchcodec_image.so`) jest zbudowana z zależnością od bibliotek CUDA (`libnvrtc.so.13`), których
NIE ma na serwerze CPU-only. Import samego `torchaudio` przechodzi, ale pierwsze wywołanie
`torchaudio.load(...)` próbuje wczytać ten backend i rzuca `OSError`. Ponieważ `f5_tts` wczytuje
próbkę referencyjną właśnie przez `torchaudio.load`, awaria dotyczy KAŻDEGO wejścia audio, nie
konkretnego pliku. Monkeypatch (przepis 2) zastępuje tę funkcję czytnikiem `soundfile`, który
dekoduje WAV bez torchcodec i bez CUDA — to niezawodne obejście dla plików WAV używanych jako
próbki referencyjne.

## 5. Przepisy krok po kroku

Przed pracą: `. /etc/profile.d/51-danaco-cache.sh; . /danaco/programy/katalog/sciezki.sh;
export TMPDIR=/danaco/cache/konta/admin/tmp`. Próby: `$TMPDIR/f5/`. Model AI, CPU-only, wolny —
zawsze `nice -n 19 ionice -c3 timeout ...`.

### Przepis 1 — diagnoza stanu: co działa, co nie — ZWERYFIKOWANE
```bash
python-lektor-f5 -c "import f5_tts, torch, torchaudio; print('import OK', torch.__version__)"
python-lektor-f5 -c "from huggingface_hub import hf_hub_download as d; \
  d('charactr/vocos-mel-24khz','config.yaml',local_files_only=True)"
```
Pierwsze polecenie: `import OK 2.14.0+cpu`. Drugie: `LocalEntryNotFoundError` — potwierdza, że
brakuje wag wokodera offline. To dwa polecenia diagnostyczne rozstrzygające „dlaczego F5 nie
generuje": import przechodzi, wokodera nie ma.

### Przepis 2 — monkeypatch `torchaudio.load` (naprawia blokadę 1) — ZWERYFIKOWANE
```python
import torch, soundfile as sf, torchaudio
def _load_bez_torchcodec(path, *args, **kwargs):
    data, sr = sf.read(str(path), dtype='float32', always_2d=True)
    return torch.from_numpy(data.T), sr
torchaudio.load = _load_bez_torchcodec   # PRZED każdym tts.infer()/wczytaniem audio
```
Zweryfikowano na próbce modelu: po podmianie `torchaudio.load('ref.wav')` zwraca tensor kształtu
`(1, 173312)`, `sr=24000` — bez błędu torchcodec. Ten monkeypatch jest OBOWIĄZKOWY w każdym
skrypcie F5 na tym serwerze; kolejność importu nie ma znaczenia (podmieniamy atrybut modułu
odczytywany dopiero w chwili wywołania). Sam w sobie NIE wystarcza do syntezy — nadal brakuje
wokodera (przepis 1). Uwaga na kształt tensora: `sf.read(..., always_2d=True)` daje macierz
`(próbki, kanały)`, a `torchaudio` oczekuje `(kanały, próbki)`, stąd transpozycja `.T` — bez niej
model dostałby odwrócone wymiary i klon głosu byłby zniekształcony albo funkcja by się wywaliła na
niezgodności wymiarów. `dtype='float32'` jest istotny, bo model pracuje na liczbach
zmiennoprzecinkowych w zakresie [-1, 1], nie na całkowitych próbkach PCM.

### Przepis 3 — pełny skrypt syntezy (wzorzec; NIE dokończy się bez wokodera)
```python
import torch, soundfile as sf, torchaudio
def L(p,*a,**k):
    x,sr=sf.read(str(p),dtype='float32',always_2d=True); return torch.from_numpy(x.T),sr
torchaudio.load = L
from f5_tts.api import F5TTS
tts = F5TTS(
    model='F5TTS_v1_Base',                 # UWAGA: 'model', NIE 'model_type' (patrz sekcja 8)
    ckpt_file='/danaco/programy/modele/lektor/f5tts-pl-marek/model_205500.pt',
    vocab_file='/danaco/programy/modele/lektor/f5tts-pl-marek/vocab.txt',
)
audio, sr, spektrogram = tts.infer(
    ref_file='/danaco/programy/modele/lektor/f5tts-pl-marek/samples/sample_lokomotywa.wav',
    ref_text='Stoi na stacji lokomotywa, ciężka, ogromna i pot z niej spływa.',
    gen_text='Dzień dobry, to jest test polskiego lektora F5-TTS.',
    file_wave='wynik_f5.wav',
)
```
**Status:** wzorzec poprawny (API, ścieżki, monkeypatch), ale na dziś `tts.infer()` przerwie się na
etapie wokodera (`charactr/vocos-mel-24khz`, `LocalEntryNotFoundError`). Skrypt jest gotowy do
uruchomienia, gdy tylko wagi wokodera trafią do pamięci HF.

### Przepis 4 — dostępne próbki referencyjne modelu — ZWERYFIKOWANE (lista plików)
```bash
ls /danaco/programy/modele/lektor/f5tts-pl-marek/samples/
# sample_deszcz.wav  sample_lokomotywa.wav  sample_mickiewicz2.wav
# sample_pan_tadeusz.wav  sample_szymborska.wav
```
Pięć gotowych próbek (zweryfikowane nazwy). Do każdej podaj DOKŁADNĄ transkrypcję w `ref_text` —
model używa jej do wyrównania fonetycznego, więc błędy w transkrypcji psują klon.

### Przepis 5 — klon z własnej próbki (wzorzec)
```python
tts.infer(ref_file='wlasna.wav', ref_text='Dokładna transkrypcja próbki.',
          gen_text=tekst, file_wave='klon.wav')
```
Próbka ~5–15 s czystej mowy + jej wierna transkrypcja. Dokładność `ref_text` jest istotna
(nie metadana) — model używa transkrypcji do wyrównania fonetycznego między tekstem a nagraniem, więc
literówki, brakujące słowa czy inne interpunkcje w `ref_text` przekładają się na gorsze
odwzorowanie barwy i błędy wymowy w wyniku. Próbka powinna być czysta (bez muzyki w tle, bez
nakładających się głosów) i reprezentatywna dla stylu, jaki chcesz uzyskać — model przenosi też
tempo i intonację wzorca, więc próbka czytana monotonnie da monotonny wynik. Unikaj próbek z długą
ciszą na początku/końcu; przytnij je wcześniej (np. `ffmpeg -af silenceremove`).

### Przepis 6 — jednorazowe wczytanie modelu dla wielu zdań (wzorzec)
```python
tts = F5TTS(...)                    # RAZ, ~5–6 s (zmierzone wcześniej)
for i, t in enumerate(teksty):
    tts.infer(ref_file=..., ref_text=..., gen_text=t, file_wave=f'{i}.wav')
```
Wczytanie 3,38 GB modelu to jednorazowy koszt niezależny od liczby zdań — nie inicjalizuj `F5TTS`
w pętli. Jeśli generujesz materiał wieloakapitowy, wczytaj model raz, a w pętli zmieniaj tylko
`gen_text` (i ewentualnie `ref_file`, gdy różne fragmenty mają mieć różny głos). Zapisuj każdy
fragment osobnym `file_wave`, a sklejenie i normalizację zostaw krokowi w `python-dzwiek` — łatwiej
wtedy powtórzyć pojedynczy nieudany akapit bez generowania całości od nowa, co przy RTF≈7,9 oszczędza
realne minuty.

### Przepis 7 — planowanie czasu (RTF≈7,9, zmierzone wcześniej)
```bash
nice -n 19 ionice -c3 timeout 600 python-lektor-f5 skrypt_f5.py
```
Przy RTF≈7,9 minuta docelowego audio to ~8 minut generowania na CPU serwera — `timeout` z dużym
zapasem, a dłuższe teksty dziel na akapity generowane osobno.

### Przepis 8 — weryfikacja wyniku (gdy powstanie)
```bash
ffprobe -v error -show_entries format=duration -show_entries stream=sample_rate,channels \
  -of default=noprint_wrappers=1 wynik.wav
ffmpeg -i wynik.wav -af volumedetect -f null - 2>&1 | grep volume
```
Kontrola długości, częstotliwości (24000 Hz mono) i głośności (realna mowa, nie cisza). Porównaj
długość audio z tempem próbki referencyjnej.

### Przepis 9 — porównanie trzech silników na tym samym tekście
```bash
# gdy F5 zadziała: wygeneruj to samo zdanie w chatterbox, lekkie i f5, porównaj odsłuchowo
```
F5 wnosi inną barwę i prozodię niż `chatterbox` (klon z samego audio) czy `lekkie` (szybki
Supertonic). Do wyboru finalnego głosu materiału wygeneruj DOKŁADNIE to samo zdanie każdym
silnikiem i porównaj odsłuchowo — różne modele różnie radzą sobie z liczbami, skrótami, obcymi
nazwami i długimi zdaniami; dobór jest kwestią materiału, nie jednej „najlepszej" odpowiedzi. Gdy
F5 jest niesprawny, porównujesz na razie dwa silniki i wracasz do F5 po naprawie wokodera.

### Przepis 10 — normalizacja głośności wyniku (python-dzwiek)
```bash
# po syntezie: normalizacja do standardu dystrybucji przez pyloudnorm (skill python-dzwiek)
```
Wygenerowane audio przed publikacją wyrównaj głośnościowo — F5 nie gwarantuje docelowego poziomu
LUFS, a różne zdania z tej samej sesji mogą mieć różną głośność szczytową (w przepisie 1 zmierzono
wcześniej `mean_volume` ok. -20 dB, `max_volume` ok. -2 dB). Dla materiału z wielu fragmentów
sklejanych razem normalizacja do wspólnego poziomu jest konieczna, żeby słuchacz nie musiał
regulować głośności między akapitami.

## 6. Łączenie z innymi programami serwera

- **`chatterbox` / `lekkie` / `moss-tts`** — pozostałe silniki lektorskie; dziś (F5 niesprawny) to
  one realizują syntezę PL. Po naprawie F5 służy do porównania barwy/prozodii.
- **`python-dzwiek`** — normalizacja głośności (`pyloudnorm`), obróbka wygenerowanego audio.
- **`ffprobe`/`ffmpeg`** — weryfikacja wyniku (przepis 8).
- **`huggingface_hub`** — zarządzanie pamięcią HF; to przez nią trzeba dostarczyć wagi wokodera.
- **`bramka`** — sam skrypt syntezy (Python) przechodzi przez `bramka` jak każdy kod, jeśli jest
  częścią repozytorium; model i wagi to dane, nie kod.

## 7. Wydajność

- **RTF ≈ 7,9** (zmierzone wcześniej, gdy wokoder był dostępny): minuta audio ≈ 8 minut liczenia na
  CPU. Najwolniejszy z trzech silników (chatterbox ≈2,8–3,8, lekkie ≈0,13).
- **Wczytanie modelu ~5–6 s** (3,38 GB) — jednorazowo; ponownie używaj obiektu `F5TTS`.
- **Wokoder Vocos** — mały, ale WYMAGANY; jego brak zeruje całą wydajność (nic nie powstaje).
- **CPU-only** — brak CUDA; `nice`/`ionice`/`timeout` obowiązkowe na współdzielonym serwerze.

## 8. Typowe błędy: objaw → przyczyna → naprawa

| Objaw | Przyczyna | Naprawa |
|---|---|---|
| `OSError: Could not load ... libtorchcodec_image.so` / `libnvrtc.so.13` | `torchaudio.load` używa backendu `torchcodec` szukającego CUDA (serwer CPU-only) | monkeypatch `torchaudio.load` na `soundfile` PRZED `tts.infer()` (przepis 2) |
| `LocalEntryNotFoundError` przy `charactr/vocos-mel-24khz` | brak wag wokodera w pamięci HF + sieć wyłączona | dostarcz wagi wokodera do `HF_HOME=/danaco/cache/huggingface` (sesja z siecią / ręczne umieszczenie); bez tego F5 nie generuje |
| `TypeError` przy `F5TTS(model_type=...)` | parametr nazywa się `model`, nie `model_type` (README modelu nieaktualny) | użyj `model='F5TTS_v1_Base'` |
| dowiązanie do interpretera uruchamia bazowy Python bez pakietów | Python szuka `pyvenv.cfg` obok wywołanego pliku | wołaj uruchamiacz `python-lektor-f5`, nie twórz dowiązania |
| synteza urywa fragmenty przy długich zdaniach | model flow-matching gubi treść na bardzo długich wejściach | dziel długie zdania na krótsze |
| generacja trwa „w nieskończoność" | RTF≈7,9, długi tekst | dobierz `timeout` z zapasem, dziel na akapity |

## 9. Checklista

1. Środowisko: `. /etc/profile.d/51-danaco-cache.sh; . /danaco/programy/katalog/sciezki.sh; export TMPDIR=/danaco/cache/konta/admin/tmp`.
2. Diagnoza stanu (przepis 1): import OK? wokoder w cache? — jeśli `LocalEntryNotFoundError`, synteza się nie uda.
3. Monkeypatch `torchaudio.load` na `soundfile` na początku KAŻDEGO skryptu.
4. Konstruktor: `model=` (nie `model_type=`); ścieżki do `model_205500.pt` i `vocab.txt`.
5. Wołanie przez uruchamiacz `python-lektor-f5`, nie przez dowiązanie.
6. `ref_text` dokładnie transkrybuje próbkę; próbka 5–15 s czystej mowy.
7. `nice -n 19 ionice -c3 timeout` z zapasem (RTF≈7,9).
8. Wynik do `$TMPDIR`; weryfikacja `ffprobe`/`volumedetect`; normalizacja głośności.
9. Dopóki wokoder niedostępny — realizuj zadanie `chatterbox`/`lekkie`, zgłoś brak wokodera.
10. Licencja głosu „Marek" wyjaśniona przed użyciem komercyjnym.

## 10. Ścieżka nauki

1. **Najpierw diagnoza (przepis 1).** Zrozum dwie blokady: import (działa) vs wokoder (nie ma).
   Bez tego zmarnujesz czas na szukanie błędu w złym miejscu.
2. **Monkeypatch (przepis 2).** Naucz się, dlaczego `torchaudio.load` pada i jak `soundfile` to
   obchodzi — to wraca w innych skillach audio na tym serwerze CPU-only.
3. **API F5TTS (przepis 3).** `model=`, ścieżki, `ref_file`+`ref_text`+`gen_text`+`file_wave`.
   Zapamiętaj pułapkę `model_type`.
4. **Próbki i klon (przepisy 4–5).** Rola dokładnej transkrypcji `ref_text`.
5. **Wydajność (przepis 7).** RTF≈7,9 — kiedy F5, a kiedy szybszy `lekkie`.
6. **Wokoder (sekcja 3/8).** Co trzeba dostarczyć do HF, by silnik ruszył; dlaczego z odciętego
   środowiska się nie da.
7. **Porównanie silników (przepis 9).** F5 vs chatterbox vs lekkie — kiedy warto sięgnąć po
   wolniejszy F5 dla jego barwy.

## Licencja

Plik `LICENSE` w katalogu modelu to **MIT** (kod F5-TTS, Copyright Yushen Chen). Wcześniejsze notatki
oznaczały jednak sam dostrojony głos „Marek" jako „licencja niekomercyjna/warunkowa — przegląd przed
wydaniem komercyjnym" (dotyczy to prawdopodobnie DANYCH treningowych dostrojenia, nie kodu/architektury
F5-TTS, które są MIT). **Przed użyciem komercyjnym zweryfikuj u źródła (karta modelu, autor
dostrojenia), czy sam punkt kontrolny „Marek" ma prawa do użycia komercyjnego** — nie polegaj wyłącznie
na pliku `LICENSE` kodu przy głosie trenowanym na konkretnym materiale.
