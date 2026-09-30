---
name: chatterbox
description: >-
  Chatterbox Multilingual (chatterbox-tts 0.1.7, Resemble AI, licencja MIT) w środowisku
  python-lektor-chatterbox (Python 3.11, CPU) — lektor po polsku i w 22 innych językach z klonem głosu
  z próbki (audio_prompt_path) i sterowaniem ekspresją (exaggeration, cfg_weight, temperature);
  wynik 24 kHz mono ze znakiem wodnym Perth. W rejestrze „nie-dziala”: wczytanie modelu zakłada
  ~/.pkuseg (PermissionError przy zamkniętym ~) — działa z PKUSEG_HOME w katalogu konta albo z atrapą
  spacy_pkuseg (sprawdzone 29.09.2026, mowa rozpoznana poprawnie przez whisperx). Użyj, gdy pada
  „lektor po polsku z emocją”, „przeczytaj tekst głosem z tej próbki (za zgodą)”, „zapowiedź reklamowa
  bardziej ekspresyjnie”. Szybki szkic → lekkie/piper; klon z 6 s → python-lektor-xtts; głos z opisu
  → python-lektor-voxcpm; długie audiobooki → moss-tts.
---

# chatterbox — lektor PL z klonem głosu (Chatterbox Multilingual)

> **Aktualizacja 30.09.2026.** Nakładka `python-lektor-chatterbox` ustawia `PKUSEG_HOME=/danaco/cache/pkuseg`, gdzie leży `spacy_ontonotes.zip`, więc próba rejestru przechodzi i tokenizator nie sięga do zamkniętego `~/.pkuseg`. Przepisy z obejściami niżej są historyczne; pełnej generacji w tej naprawie nie uruchamiano.

## 1. Do czego służy, kiedy sięgać, a kiedy nie

Chatterbox Multilingual to model zamiany tekstu na mowę (T3 — model tokenów mowy, S3Gen — dekoder
dźwięku, koder głosu) z klonowaniem barwy z kilkusekundowej próbki bez trenowania i parametrem
ekspresji. Działa lokalnie na CPU, nie wysyła tekstu ani głosu na zewnątrz. Każde nagranie dostaje
niesłyszalny znak wodny Perth (sprawdzone: detektor zwraca 1,0 dla wyników, 0,0 dla nagrania z piper).

Kiedy sięgać:
- finalne nagrania lektorskie po polsku z naturalną intonacją i emocją (reklama, zapowiedź, film);
- głos konkretnej osoby z próbki — **tylko za jej zgodą** (zasada rejestru serwera);
- wiele języków tym samym głosem (23 kody: `ar da de el en es fi fr he hi it ja ko ms nl no pl pt ru sv sw tr zh`).

Kiedy NIE — i czym to zrobić na tym serwerze:

| Zadanie | Narzędzie | Uwagi |
|---|---|---|
| szybki szkic, próba tekstu, komunikaty systemowe | `piper` (ok. 0,2 s na zdanie), `python-lektor-lekkie` | chatterbox: kilkanaście sekund na zdanie |
| klon głosu z krótkiej próbki, szybciej | `python-lektor-xtts` (klon od 6 s, RTF 1,1–1,6) | rejestr wskazuje jako zamiennik |
| głos opisany słowami, bez próbki | `python-lektor-voxcpm` | — |
| audiobooki, długie dialogi wielu głosów | skill `moss-tts` | — |
| zmiana głosu w istniejącym nagraniu | `seed-vc` (skill `seed-vc`), klasa `ChatterboxVC` | konwersja, nie synteza |
| usta zsynchronizowane z nagraniem | `python-awatar-musetalk` (skill `musetalk`) | po syntezie |
| klon głosu bez zgody właściciela | **nigdy** | — |

## 2. Ścieżki na serwerze

| Element | Wartość (sprawdzone 29.09.2026) |
|---|---|
| Polecenie | `python-lektor-chatterbox` → `/danaco/programy/bin/python-lektor-chatterbox` (`exec /danaco/programy/dzwiek/lektor/chatterbox/srodowisko/bin/python "$@"`) |
| Środowisko | `/danaco/programy/dzwiek/lektor/chatterbox/srodowisko` — Python 3.11.16, `chatterbox-tts 0.1.7` (MIT), `perth` (znak wodny), `spacy_pkuseg`, torch CPU |
| Modele (13 GB) | `/danaco/programy/modele/lektor/chatterbox`: `t3_mtl23ls_v2/v3.safetensors`, `t3_23lang.safetensors`, `s3gen*.safetensors`, `ve.safetensors`, `conds.pt` (domyślny głos), `mtl_tokenizer.json`, `grapheme_mtl_merged_expanded_v1.json`, `Cangjie5_TC.json`, `README.md` (`license: mit`) |
| Wpis w rejestrze | `/danaco/programy/katalog/rejestr/dzwiek.json`, `"status": "nie-dziala"` (powód: `~/.pkuseg`); próba rejestru sprawdza `$PKUSEG_HOME/spacy_ontonotes.zip` |
| Liczby słownie | `num2words` w `/danaco/programy/dzwiek/glos/srodowisko/bin/` (wpis rejestru przypięty do tego skilla) |
| Inne potrzebne | `ffmpeg`/`ffprobe`, `whisperx` (kontrola), `piper` (próbki testowe) |

## 3. Pliki tymczasowe i cache

- **Przyczyna niedziałania:** przy wczytaniu modelu tokenizator inicjuje `spacy_pkuseg` (segmentacja
  chińska), który pobiera model do `os.getenv('PKUSEG_HOME', '~/.pkuseg')`. `~` jest zamknięty →
  `PermissionError: [Errno 13] Permission denied: '/danaco/uzytkownik/admin/.pkuseg'`, a kod chatterbox
  łapie tylko `ImportError`.
- **Naprawa trwała (decyzja właściciela serwera):** zmienna `PKUSEG_HOME=/danaco/cache/konta/$USER/pkuseg`
  (albo wspólne `/danaco/cache/pkuseg`) dopisana do OBU plików: `/etc/security/pam_env.conf`
  i `/etc/profile.d/51-danaco-cache.sh`. Do tego czasu podawaj ją przy wywołaniu (przepis 2).
- Pierwsze użycie z `PKUSEG_HOME` pobiera `spacy_ontonotes.zip` (34,6 MB, GitHub) i rozpakowuje obok.
- `from_local` czyta modele z dysku, bez sieci; komunikat „unauthenticated requests to the HF Hub”
  jest nieszkodliwy. `HF_HOME=/danaco/cache/huggingface` (profile.d).
- Nagrania, próbki i skrypty prób trzymaj w `$TMPDIR` = `/danaco/cache/konta/$USER/tmp`; próbek głosu
  klientów nie zostawiaj w katalogach tymczasowych dłużej, niż to konieczne.

## 4. API i parametry

```python
from chatterbox import ChatterboxMultilingualTTS
m = ChatterboxMultilingualTTS.from_local('/danaco/programy/modele/lektor/chatterbox', 'cpu')  # NIE from_pretrained (pobiera z sieci)
m.sr                             # 24000
m.get_supported_languages()      # słownik 23 języków, m.in. 'pl'
wav = m.generate(tekst, language_id='pl', audio_prompt_path=None,
                 exaggeration=0.5, cfg_weight=0.5, temperature=0.8,
                 repetition_penalty=1.2, min_p=0.05, top_p=1.0)   # torch.Tensor [1, N]
m.prepare_conditionals('probka.wav', exaggeration=0.5)   # próbka raz, potem generate bez audio_prompt_path
```

| Parametr | Znaczenie |
|---|---|
| `language_id` | wymagany; nieobsługiwany kod → `ValueError: Unsupported language_id '…'. Supported languages: …` |
| `audio_prompt_path` | próbka głosu do klonu; bez niej — domyślny głos z `conds.pt` (sprawdzone: działa bez próbki) |
| `exaggeration` | ekspresja: ok. 0,3 spokojnie, 0,5 domyślnie, 0,7–0,8 wyraziście |
| `cfg_weight` | trzymanie się tekstu/próbki; wyżej = wierniej, wolniej w tempie mówienia |
| `temperature`, `top_p`, `min_p`, `repetition_penalty` | próbkowanie: niższa temperatura = stabilniej |

## 5. Przepisy krok po kroku (sprawdzone 29.09.2026)

Katalog prób: `P="$TMPDIR/chatterbox-proba"; mkdir -p "$P"; cd "$P"`.

### Przepis 1. Diagnoza stanu

```bash
python-lektor-chatterbox -c "import sys, importlib.metadata as m; print(sys.version.split()[0], m.version('chatterbox-tts'))"
# 3.11.16 0.1.7
python-lektor-chatterbox -c "from chatterbox import ChatterboxMultilingualTTS as C; C.from_local('/danaco/programy/modele/lektor/chatterbox','cpu')"
# … spacy_pkuseg/download.py … os.makedirs(model_dir)
# PermissionError: [Errno 13] Permission denied: '/danaco/uzytkownik/admin/.pkuseg'
```

### Przepis 2. Obejście A: `PKUSEG_HOME` w katalogu konta (jednorazowe pobranie)

```bash
mkdir -p "/danaco/cache/konta/$USER/pkuseg"
PKUSEG_HOME="/danaco/cache/konta/$USER/pkuseg" python-lektor-chatterbox -c "
from spacy_pkuseg import pkuseg; print(pkuseg().cut('我爱北京天安门'))"
# Downloading: "https://github.com/explosion/spacy-pkuseg/releases/download/v0.0.26/spacy_ontonotes.zip" …
# ['我', '爱', '北京', '天安门']
PKUSEG_HOME="/danaco/cache/konta/$USER/pkuseg" python-lektor-chatterbox -c "
from chatterbox import ChatterboxMultilingualTTS as C
m = C.from_local('/danaco/programy/modele/lektor/chatterbox','cpu'); print('zaladowano, sr', m.sr)"   # zaladowano, sr 24000
```

Pełna funkcjonalność (także chiński). Wymaga dostępu do GitHuba przy pierwszym uruchomieniu.

### Przepis 3. Obejście B: atrapa `spacy_pkuseg` (bez sieci)

```bash
mkdir -p "$P/obejscie/spacy_pkuseg"
printf 'raise ImportError("spacy_pkuseg wylaczony (atrapa) - segmentacja chinska niedostepna")\n' > "$P/obejscie/spacy_pkuseg/__init__.py"
PYTHONPATH="$P/obejscie" python-lektor-chatterbox skrypt.py
# WARNING:chatterbox.models.tokenizers.tokenizer:pkuseg not available - Chinese segmentation will be skipped
```

Chatterbox obsługuje `ImportError` i pomija tylko segmentację chińską — polski i pozostałe języki działają.

### Przepis 4. Pierwsza synteza po polsku

```bash
cat > lektor.py <<'EOF'
import sys, time, torchaudio
from chatterbox import ChatterboxMultilingualTTS as C
t0 = time.time()
m = C.from_local('/danaco/programy/modele/lektor/chatterbox', 'cpu')
t1 = time.time(); print(f'model: {t1-t0:.1f} s, sr={m.sr}', flush=True)
tekst, wyj = sys.argv[1], sys.argv[2]; probka = sys.argv[3] if len(sys.argv) > 3 else None
kw = dict(language_id='pl')
if probka: kw['audio_prompt_path'] = probka
wav = m.generate(tekst, **kw)
t2 = time.time(); dl = wav.shape[-1] / m.sr
torchaudio.save(wyj, wav, m.sr)
print(f'generacja: {t2-t1:.1f} s, audio: {dl:.2f} s, RTF={(t2-t1)/dl:.2f}')
EOF
PYTHONPATH="$P/obejscie" nice -n 19 ionice -c3 timeout 600 python-lektor-chatterbox lektor.py \
  "Dzień dobry, witamy w sklepie Danaco. Zapraszamy do zakupów." wynik1.wav
# model: 10.6 s, sr=24000
# generacja: 20.9 s, audio: 4.04 s, RTF=5.17
```

Bez próbki model używa domyślnego głosu (`conds.pt`). Łącznie 36 s procesu przy obciążeniu serwera ok. 11–15.

### Przepis 5. Kontrola: głośność i rozpoznanie mowy

```bash
ffprobe -v error -show_entries format=duration:stream=sample_rate,channels -of compact=p=0 wynik1.wav
# sample_rate=24000|channels=1   duration=4.040000
ffmpeg -hide_banner -i wynik1.wav -af volumedetect -f null - 2>&1 | grep -E 'mean_volume|max_volume'
# mean_volume: -19.1 dB   max_volume: -0.4 dB
HF_HOME=/danaco/programy/modele/muzyka/hf whisperx wynik1.wav --model turbo --language pl --compute_type int8 --no_align --output_dir asr --output_format txt
cat asr/wynik1.txt   # Dzień dobry, witamy w sklepie Danaco. Zapraszamy do zakupów.
```

Porównanie transkrypcji z tekstem źródłowym wyłapuje pominięte słowa i przekręcone liczby.
`--no_align` jest potrzebne — model wyrównania dla polskiego nie jest dostępny offline.

### Przepis 6. Klon głosu z próbki i ekspresja

```bash
echo "Nazywam się Gosia i czytam ten tekst jako próbkę głosu. Mówię spokojnie i wyraźnie." \
  | piper -m /danaco/programy/modele/piper/pl_PL-gosia-medium.onnx -f probka.wav -q    # próbka testowa (głos syntetyczny)
cat > klon.py <<'EOF'
import time, torchaudio
from chatterbox import ChatterboxMultilingualTTS as C
m = C.from_local('/danaco/programy/modele/lektor/chatterbox', 'cpu')
tekst = 'Zamówienie numer sto dwadzieścia trzy zostało wysłane. Dziękujemy za zakupy!'
for exag in (0.3, 0.8):
    t = time.time()
    wav = m.generate(tekst, language_id='pl', audio_prompt_path='probka.wav', exaggeration=exag, cfg_weight=0.5)
    torchaudio.save(f'klon_{exag}.wav', wav, m.sr)
    print(f'exaggeration={exag}: generacja {time.time()-t:.1f} s, audio {wav.shape[-1]/m.sr:.2f} s', flush=True)
EOF
PYTHONPATH="$P/obejscie" nice -n 19 ionice -c3 timeout 900 python-lektor-chatterbox klon.py
# exaggeration=0.3: generacja 22.4 s, audio 5.56 s
# exaggeration=0.8: generacja 17.9 s, audio 5.16 s
```

whisperx rozpoznał oba jako „Zamówienie numer 123 zostało wysłane. Dziękujemy za zakupy.” Próbka
powinna mieć 5–15 s czystej mowy, bez muzyki i pogłosu. W produkcji — wyłącznie nagranie osoby,
która zgodziła się na klon głosu (zgodę zachowaj).

### Przepis 7. Liczby, kwoty, skróty — słownie przed syntezą

```bash
/danaco/programy/dzwiek/glos/srodowisko/bin/python -c "
from num2words import num2words as n
print(n(123, lang='pl'), '|', n(1234.56, lang='pl', to='currency', currency='PLN'), '|', n(3, lang='pl', to='ordinal'))"
# sto dwadzieścia trzy | tysiąc dwieście trzydzieści cztery złote, pięćdziesiąt sześć groszy | trzeci
```

Model lepiej czyta liczby zapisane słownie z poprawną odmianą. Skróty (`ul.`, `nr`, `zł`) i daty
rozwiń w tekście przed syntezą. Przy trudnym tekście: `cfg_weight` ok. 0,7 i `temperature` 0,6.

### Przepis 8. Wiele zdań: jeden proces, jedno wczytanie modelu

```python
import sys, torch, torchaudio
from chatterbox import ChatterboxMultilingualTTS as C
m = C.from_local('/danaco/programy/modele/lektor/chatterbox', 'cpu')
m.prepare_conditionals('probka.wav', exaggeration=0.5)      # próbka raz
cisza = torch.zeros(1, int(0.4 * m.sr))
czesci = []
for zdanie in (l.strip() for l in open(sys.argv[1], encoding='utf-8') if l.strip()):
    czesci += [m.generate(zdanie, language_id='pl'), cisza]
torchaudio.save(sys.argv[2], torch.cat(czesci, dim=1), m.sr)
```

Wczytanie modelu (10–130 s zależnie od obciążenia dysku i CPU) płaci się raz. Łącz bardzo krótkie
zdania w dłuższe fragmenty — w próbach dwa przebiegi zaczynające się od samego „Dzień dobry.” nie
skończyły się w 400–600 s przy obciążeniu serwera 50–66 (krok próbkowania 1–11 s zamiast ok. 0,1 s).
Tego wzorca w całości nie ukończono z powodu obciążenia — elementy (wczytanie, `generate`, zapis) są
sprawdzone w przepisach 4 i 6.

### Przepis 9. Znak wodny — sprawdzenie pochodzenia nagrania

```bash
python-lektor-chatterbox -c "
import perth, librosa
w = perth.PerthImplicitWatermarker()
for f in ['wynik1.wav', 'klon_0.8.wav', 'probka.wav']:
    a, sr = librosa.load(f, sr=None); print(f, w.get_watermark(a, sample_rate=sr))"
# wynik1.wav 1.0   klon_0.8.wav 1.0   probka.wav 0.0
```

Znak wodny pozwala później wykazać, że nagranie jest syntetyczne. Silna kompresja i obróbka mogą go
osłabić — sprawdzaj na pliku końcowym, jeśli ma to znaczenie.

### Przepis 10. Nagranie do publikacji: głośność i format

```bash
ffmpeg -v error -y -i wynik1.wav -af loudnorm=I=-16:TP=-1.5:LRA=11 -ar 48000 lektor-48k.wav   # −16 LUFS (web, podcast)
ffmpeg -v error -y -i lektor-48k.wav -c:a libopus -b:a 64k lektor.opus
ffmpeg -v error -y -i lektor-48k.wav -c:a libmp3lame -q:a 2 lektor.mp3
```

Wynik modelu ma ok. −19 dB średnio i szczyty do −0,4 dB — normalizacja do docelowej głośności
kanału jest potrzebna przed montażem. Sprawdzone: jednoprzebiegowy `loudnorm` dał −16,9 LUFS
(`ffmpeg -i lektor-48k.wav -af ebur128 -f null -`), pliki: WAV 388 KB, MP3 49 KB, Opus 34 KB; dla
dokładnego −16 LUFS użyj dwóch przebiegów (pomiar `print_format=json`, potem wartości `measured_*`).

### Przepis 11. Obciążenie serwera a czas generowania

```bash
cat /proc/loadavg        # np. 11–15: zdanie 4–6 s audio w 18–22 s; 50–66: kroki 1–11 s, przebieg praktycznie stoi
OMP_NUM_THREADS=8 nice -n 10 timeout 400 python-lektor-chatterbox lektor.py "…" wynik.wav
```

Model liczy na CPU i jest wrażliwy na zajętość serwera. Przy obciążeniu powyżej liczby rdzeni (32)
odłóż generowanie albo zmniejsz liczbę wątków (`OMP_NUM_THREADS`); zawsze `timeout`, żeby przebieg nie
wisiał godzinami. Najwyżej jeden taki proces naraz.

### Przepis 12. Języki i walidacja kodu języka

```python
m.get_supported_languages()   # {'ar': 'Arabic', … 'de': 'German', 'en': 'English', … 'pl': 'Polish', … 'zh': 'Chinese'}
m.generate('Dobrý den.', language_id='cs')
# ValueError: Unsupported language_id 'cs'. Supported languages: ar, da, de, el, en, es, fi, fr, he, hi, it, ja, ko, ms, nl, no, pl, p…
```

Czeskiego, słowackiego i ukraińskiego nie ma na liście — dla nich `python-lektor-xtts` (17 języków)
albo inny silnik. Ta sama próbka głosu może mówić w każdym z 23 języków (klon międzyjęzykowy); przy
obciążeniu serwera 145 próba zdania angielskiego z polską próbką nie zmieściła się w 500 s i została
przerwana — do powtórzenia przy normalnym obciążeniu.

### Przepis 13. Przygotowanie próbki głosu z nagrania telefonem

```bash
ffmpeg -v error -y -i nagranie.m4a -ss 0.3 -t 12 -ac 1 -ar 24000 -af "highpass=f=80,loudnorm=I=-20" probka-czysta.wav
ffprobe -v error -show_entries format=duration:stream=sample_rate,channels -of compact=p=0 probka-czysta.wav
# sample_rate=24000|channels=1   duration=8.941542
ffmpeg -hide_banner -i probka-czysta.wav -af silencedetect=noise=-40dB:d=0.5 -f null - 2>&1 | grep silence_
```

Utnij ciszę i oddechy z brzegów (`-ss`, `-t`), zostaw jeden kanał, usuń dudnienie (`highpass`),
wyrównaj głośność. `silencedetect` bez wyników oznacza brak długich przerw w próbce. Próbka z muzyką,
pogłosem lub kilkoma głosami daje gorszy klon — nagraj ją w cichym pomieszczeniu, 5–15 s naturalnej mowy
w stylu, jaki ma mieć lektor.

## 6. Integracja z innymi programami serwera

| Program | Połączenie |
|---|---|
| `piper`, `python-lektor-lekkie` | szkic tekstu i tempa przed finalnym nagraniem |
| `python-lektor-xtts`, `python-lektor-voxcpm` | zamienniki (inny głos, szybciej, bez obejść) |
| `num2words` | liczby i kwoty słownie (przepis 7) |
| `whisperx` | kontrola treści nagrania (przepis 5) |
| `ffmpeg` | głośność, formaty, montaż (przepis 10) |
| `rubberband` | dopasowanie tempa nagrania do długości ujęcia bez zmiany wysokości |
| `python-awatar-musetalk` | usta awatara zsynchronizowane z nagraniem |
| `seed-vc` | zmiana barwy gotowego nagrania |
| `bramka` | nie dotyczy (to nie narzędzie do kodu) |

## 7. Wydajność

| Pomiar | Wynik |
|---|---|
| wczytanie modelu | 10,6–13,2 s; 131 s przy obciążonym serwerze |
| zdanie → 4,04 s audio (bez próbki) | 20,9 s (RTF 5,2) |
| zdanie z klonem → 5,56 s / 5,16 s audio | 22,4 s / 17,9 s |
| obciążenie 50–66 | krok próbkowania 1–11 s (normalnie ok. 0,1 s) — przebieg nieużyteczny |
| pamięć procesu | 4,3 GB RSS w trakcie generowania (`top`) |

- Koszt wczytania rozkładaj na wiele zdań (przepis 8); długie teksty dziel na akapity.
- Minuta mowy to przy spokojnym serwerze kilka minut generowania — planuj z zapasem.
- Przed długim zadaniem sprawdź obciążenie i odłóż pracę, gdy serwer jest zajęty (sprawdzone polecenie):

```bash
obc=$(cut -d' ' -f1 /proc/loadavg)
awk -v o="$obc" 'BEGIN{exit (o < 32) ? 0 : 1}' || { echo "Serwer zajęty (load $obc) — generowanie później"; exit 0; }
```

## 8. Typowe błędy: objaw → przyczyna → naprawa

| Objaw | Przyczyna | Naprawa |
|---|---|---|
| `PermissionError: … '/danaco/uzytkownik/admin/.pkuseg'` | `spacy_pkuseg` pisze do zamkniętego `~` | `PKUSEG_HOME` (przepis 2) albo atrapa (przepis 3) |
| próba z rejestru kończy się `AssertionError` | brak `$PKUSEG_HOME/spacy_ontonotes.zip` | przepis 2; trwale — zmienna w obu plikach środowiska |
| `WARNING … pkuseg not available - Chinese segmentation will be skipped` | działa atrapa | dla polskiego bez znaczenia; chiński — obejście A |
| pobieranie z HuggingFace, długi start | `from_pretrained` | `from_local('/danaco/programy/modele/lektor/chatterbox', 'cpu')` |
| `ValueError: Unsupported language_id` | kod spoza 23 języków | `get_supported_languages()` |
| przebieg „stoi” na `Sampling: 3%` | przeciążony serwer, bardzo krótki tekst | `timeout`, sprawdź `loadavg`, łącz krótkie zdania |
| zła wymowa liczb, skrótów | tekst nieprzygotowany | `num2words`, rozwinięte skróty, `cfg_weight` 0,7 |
| whisperx: `align_model … could not be found` | brak modelu wyrównania PL offline | `--no_align` |
| za cicho / za głośno w montażu | surowy poziom modelu | `loudnorm` (przepis 10) |

## 9. Checklista

- [ ] Zgoda właściciela głosu przy klonowaniu; próbka czysta, 5–15 s.
- [ ] Obejście `~/.pkuseg` (A lub B) do czasu naprawy w środowisku serwera.
- [ ] `from_local` z katalogu modeli; model wczytywany raz na wiele zdań.
- [ ] Tekst przygotowany: liczby słownie, skróty rozwinięte.
- [ ] `nice`, `ionice`, `timeout`; `loadavg` poniżej liczby rdzeni.
- [ ] Kontrola: `ffprobe`, `volumedetect`, transkrypcja `whisperx --no_align`, odsłuch.
- [ ] Znak wodny sprawdzony na pliku końcowym, gdy pochodzenie nagrania ma znaczenie (przepis 9).
- [ ] Normalizacja głośności i format docelowy; próbki i wyniki pośrednie w `$TMPDIR`.

## 10. Ścieżka nauki

1. **Uruchomienie (30 min).** Przepisy 1–4: diagnoza, obejście, pierwsze zdanie, czasy.
2. **Kontrola jakości.** Przepisy 5, 9: głośność, transkrypcja, znak wodny.
3. **Głos i ekspresja.** Przepisy 6–7: klon z próbki, `exaggeration`, przygotowanie tekstu.
4. **Produkcja.** Przepisy 8, 10–11: wiele zdań w jednym procesie, normalizacja, planowanie przy obciążeniu.
5. **Porównanie.** Ten sam tekst w `python-lektor-xtts` i `python-lektor-voxcpm` — wybór silnika do
   projektu; następnie synchronizacja z obrazem (`musetalk`) i montaż (`ffmpeg`, `rubberband`).

## 11. Licencja

Kod `chatterbox-tts` 0.1.7 — MIT (metadane pakietu); modele Chatterbox Multilingual — MIT (karta modelu
`README.md`: „Licensed under MIT”). Wyniki mają znak wodny Perth. Niezależnie od licencji: klon głosu
tylko za zgodą osoby, a nagrania syntetyczne oznaczaj zgodnie z wymaganiami odbiorcy i prawa.
