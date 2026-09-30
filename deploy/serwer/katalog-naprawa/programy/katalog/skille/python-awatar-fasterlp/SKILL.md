---
name: python-awatar-fasterlp
description: >-
  FasterLivePortrait (ONNX Runtime 1.23.2 na CPU, Python 3.10, polecenie python-awatar-fasterlp) —
  przenosi mimikę i ruch głowy z nagrania wzorcowego na zdjęcie twarzy: ożywiony portret, prezenter
  ze zdjęcia ruszający się jak aktor, uśmiech/mrugnięcie/obrót głowy z filmu na obraz. W rejestrze
  „nie-dziala”: run.py nie startuje bez czterech obejść (colorama, atrapa sounddevice, atrapa
  torch.cuda, dowiązania configs/checkpoints/assets w katalogu roboczym) — z nimi działa, sprawdzone
  29.09.2026: 2 s nagrania → 93 s, ok. 1,8 s/klatkę. Użyj, gdy pada „ożyw zdjęcie mimiką z filmu”,
  „awatar ze zdjęcia poruszający się jak aktor”, „przenieś ruch głowy na portret”, „fasterliveportrait”.
  Synchronizacja ust z samym dźwiękiem → python-awatar-musetalk / python-awatar-latentsync;
  zamiana twarzy → python-awatar-facefusion (za pisemną zgodą).
---

# FasterLivePortrait — mimika i ruch głowy z nagrania na zdjęcie

> **Aktualizacja 30.09.2026.** Środowisko ma teraz `colorama` 0.4.6, więc próba `python-awatar-fasterlp` przechodzi. Pozostałe obejścia (atrapa `sounddevice`, skrypt CPU) nadal obowiązują – `run.py` wymusza CUDA.

## 1. Do czego służy, kiedy sięgać, a kiedy nie

FasterLivePortrait (reimplementacja LivePortrait na ONNX/TensorRT) bierze **zdjęcie twarzy** (źródło)
i **nagranie wzorcowe** (film z inną twarzą), wyciąga z nagrania punkty kluczowe ruchu (obrót głowy,
oczy, usta, mimika) i deformuje nimi twarz ze zdjęcia. Wynik ma długość nagrania wzorcowego. Porusza
się cała głowa i twarz — w odróżnieniu od MuseTalk, który zmienia tylko usta według dźwięku.

Kiedy sięgać:
- portret, postać marki albo zdjęcie prezentera ma „ożyć” ruchem aktora z nagrania;
- transfer ekspresji (uśmiech, mrugnięcie, uniesienie brwi, obrót głowy) z filmu na obraz;
- ta sama animacja na wielu zdjęciach (szablon ruchu `.pkl`, przepis 7).

Kiedy NIE — i czym to zrobić na tym serwerze:

| Zadanie | Narzędzie | Uwagi |
|---|---|---|
| usta zgodne z nowym nagraniem głosu (dubbing, mówiące zdjęcie) | `python-awatar-musetalk` (skill `musetalk`) | film 2 s ≈ 105 s, zdjęcie z 3 s mowy 72 s |
| najdokładniejsze usta w bardzo krótkim ujęciu | `python-awatar-latentsync` (skill `latentsync`) | ok. 6–7 min na 1 s filmu |
| ruch z samego dźwięku (JoyVASA) | tylko przez `api.py` tego programu (serwer HTTP uvicorn) — **nietestowane** | modele w `/danaco/programy/modele/wideo/joyvasa` |
| zamiana twarzy, poprawa twarzy | `python-awatar-facefusion` (skill `facefusion`) | tylko za pisemną zgodą osoby z wizerunku |
| podgląd na żywo z kamery (`--realtime`), `webui.py` | brak ekranu i kamery na serwerze | nie używać |
| konfiguracje `trt_*.yaml` (TensorRT) | wymagają GPU — na serwerze brak | tylko `configs/onnx_infer.yaml` |

**Wizerunek:** animowanie cudzej twarzy wymaga prawa do zdjęcia i zgody osoby przedstawionej.
Materiały z `program/assets/examples` służą wyłącznie do prób.

## 2. Ścieżki na serwerze

| Element | Wartość (sprawdzone 29.09.2026) |
|---|---|
| Polecenie | `python-awatar-fasterlp` → `/danaco/programy/bin/python-awatar-fasterlp` (`exec …/fasterliveportrait/srodowisko/bin/python "$@"`) |
| Program (tylko do odczytu) | `/danaco/programy/wideo/awatary/fasterliveportrait/program` (`root:root`): `run.py`, `api.py`, `webui.py`, `src/`, `configs/`, `assets/` |
| Środowisko | `/danaco/programy/wideo/awatary/fasterliveportrait/srodowisko` — Python 3.10.21, onnxruntime 1.23.2 (dostawcy: `AzureExecutionProvider`, `CPUExecutionProvider`), torch 2.14.0+cpu, OpenCV 5.0.0, numpy 2.2.6, mediapipe 1.0.1 (tylko `tasks`, bez `solutions`); **brak `colorama`** |
| Modele | `program/checkpoints` → `/danaco/programy/modele/wideo/fasterliveportrait`: `liveportrait_onnx/` (`appearance_feature_extractor`, `motion_extractor`, `warping_spade(-fix)`, `stitching*`, `landmark`, `retinaface_det_static`, `face_2dpose_106_static` .onnx), `liveportrait_animal_onnx(_v1.1)/` |
| JoyVASA | `/danaco/programy/modele/wideo/joyvasa` (`motion_generator`, `motion_template`, `config.json`) |
| Przykłady | `program/assets/examples/source/s0.jpg…s39.jpg`, `program/assets/examples/driving/d0.mp4…d19.mp4` (d0 bez dźwięku, d3/d6/d9/d10/d14 z dźwiękiem), `d2.pkl`, `d8.pkl` |
| Wpis w rejestrze | `/danaco/programy/katalog/rejestr/wideo.json`, `"status": "nie-dziala"`, próba `python-awatar-fasterlp -c 'import colorama, onnxruntime'` |
| Pliki skilla | `scripts/colorama/` — **pusty katalog** (dawny opis obiecywał tam pakiet i `scripts/uruchom-cpu.py`, których nie ma); działające obejście tworzy przepis 2 |

## 3. Pliki tymczasowe i cache

- `run.py` zapisuje wyniki do `./results/<RRRR-MM-DD-GGMMSS>/` **względem bieżącego katalogu**, a
  konfiguracje wskazują modele i maskę ścieżkami względnymi (`./checkpoints/…`, `./assets/mask_template.png`).
  Katalog programu jest tylko do odczytu, więc pracuj w katalogu roboczym w `$TMPDIR` =
  `/danaco/cache/konta/$USER/tmp` z dowiązaniami `configs`, `checkpoints`, `assets` (przepis 2).
- W jednym przebiegu powstają (sprawdzone): `<zdjęcie>-<wzorzec>-org.mp4` (twarz wklejona w pełne
  zdjęcie, przy `--paste_back`), `…-crop.mp4` (1024×512: kadr wzorca i kadr wyniku obok siebie),
  `<wzorzec>.pkl` (szablon ruchu, ok. 46 KB na 2 s), a gdy nagranie wzorcowe ma dźwięk — także
  `…-org-audio.mp4` i `…-crop-audio.mp4`.
- Obejścia (colorama, atrapa `sounddevice`, skrypt CPU) trzymaj w `$TMPDIR/fasterlp/obejscie` i dołączaj
  przez `PYTHONPATH` — nic nie instaluj w środowisku programu i nie dodawaj całego `site-packages` innego
  środowiska (konflikty `numpy`/`protobuf`).
- Program nie pobiera niczego z sieci przy `onnx_infer.yaml`; nie korzysta z `HF_HOME`/`TORCH_HOME`.

## 4. Przegląd opcji `run.py` i konfiguracji

| Opcja | Domyślnie | Znaczenie |
|---|---|---|
| `--src_image PLIK` | `assets/examples/source/s12.jpg` | zdjęcie źródłowe (twarz do animowania); przykład w nagłówku `run.py` podaje też film (`d13.mp4`) — nietestowane |
| `--dri_video PLIK` | `assets/examples/driving/d14.mp4` | nagranie wzorcowe `.mp4` albo szablon ruchu `.pkl` |
| `--cfg PLIK` | `configs/onnx_infer.yaml` | konfiguracja modeli — na tym serwerze **tylko** `onnx_infer.yaml` |
| `--paste_back` | wył. | wklej animowaną twarz w pełne zdjęcie (bez tego `-org.mp4` zawiera tylko kadr twarzy) |
| `--animal` | wył. | modele dla zwierząt (`liveportrait_animal_onnx`) — nietestowane |
| `--realtime` | wył. | podgląd z kamery — bez ekranu i kamery nie działa |

Konfiguracje w `configs/`: `onnx_infer.yaml` (InsightFace RetinaFace + landmark ONNX) — działa;
`onnx_mp_infer.yaml` (MediaPipe) — `AttributeError: module 'mediapipe' has no attribute 'solutions'`
(mediapipe 1.0.1 ma tylko `tasks`); `trt_infer.yaml`, `trt_mp_infer.yaml` — TensorRT, wymagają GPU.
Parametry animacji (np. `mask_crop_path`, rozmiary kadrów, opcje stitching) są w sekcji `infer_params`
pliku YAML; własną wersję zapisz jako kopię w katalogu roboczym i podaj `--cfg ./moja.yaml`.

## 5. Przepisy krok po kroku (sprawdzone 29.09.2026)

Zmienne używane w przepisach:

```bash
F=/danaco/programy/wideo/awatary/fasterliveportrait/program
O="$TMPDIR/fasterlp/obejscie"     # obejścia
R="$TMPDIR/fasterlp/praca"        # katalog roboczy z wynikami
mkdir -p "$O" "$R"
```

### Przepis 1. Diagnoza: cztery blokery po kolei

```bash
python-awatar-fasterlp -c 'import colorama'
# ModuleNotFoundError: No module named 'colorama'                              ← bloker 1
cd "$R" && ln -sfn "$F/checkpoints" "$F/configs" .
PYTHONPATH="$O" python-awatar-fasterlp "$F/run.py" …   # po dodaniu samego colorama:
# sounddevice.PortAudioError: Error initializing PortAudio: … 'PulseAudio_Initialize: Can't connect to server'  ← bloker 2
#   (mediapipe → tasks.python.audio → sounddevice; mediapipe łapie tylko OSError/ImportError)
# po atrapie sounddevice:
# AssertionError: Torch not compiled with CUDA enabled                         ← bloker 3
#   (src/models/base_model.py: torch.cuda.current_device() i current_stream() bez warunku)
# po atrapie torch.cuda, bez dowiązania assets:
# cv2.error: … (-215:Assertion failed) src.cols > 0 && src.rows > 0 in function 'warpAffine'
# no face in …/s0.jpg! exit!                                                   ← bloker 4 (brak ./assets/mask_template.png)
```

Komunikat „no face” przy bloker 4 jest mylący — twarz jest, brakuje maski z `./assets`.

### Przepis 2. Zbudowanie obejść (raz na 2 dni — `$TMPDIR` jest czyszczony)

```bash
cp -r /danaco/programy/kod/python-jakosc/srodowisko/lib/python3.13/site-packages/colorama "$O/"   # colorama 0.4.6, czysty Python
printf 'raise ImportError("sounddevice wyłączony: brak serwera dźwięku")\n' > "$O/sounddevice.py"
cat > "$O/uruchom-cpu.py" <<'EOF'
"""Uruchamia run.py FasterLivePortrait na CPU: atrapy torch.cuda.current_device/current_stream."""
import runpy, sys, types, torch
torch.cuda.current_device = lambda: "cpu"
torch.cuda.current_stream = lambda *a, **k: types.SimpleNamespace(cuda_stream=0)
PROGRAM = "/danaco/programy/wideo/awatary/fasterliveportrait/program"
sys.path.insert(0, PROGRAM)
sys.argv = [PROGRAM + "/run.py"] + sys.argv[1:]
runpy.run_path(PROGRAM + "/run.py", run_name="__main__")
EOF
cd "$R" && ln -sfn "$F/checkpoints" "$F/configs" "$F/assets" .
```

Nic nie zmienia się w `/danaco/programy`. Atrapa `sounddevice` rzuca `ImportError`, który mediapipe
obsługuje (wyłącza tylko nagrywanie dźwięku, niepotrzebne tutaj). Atrapy CUDA wystarczają, bo przy
`predict_type: ort` modele i tak liczą się w ONNX Runtime na CPU (log: `OnnxRuntime use
['CUDAExecutionProvider', 'CoreMLExecutionProvider', 'CPUExecutionProvider']` — dostępny jest tylko CPU).

### Przepis 3. Pierwsza animacja: zdjęcie + 2 s nagrania (uruchomione)

```bash
ffmpeg -v error -y -i "$F/assets/examples/driving/d0.mp4" -t 2 "$R/wzorzec.mp4"
cd "$R" && PYTHONPATH="$O" nice -n 19 ionice -c3 timeout 900 python-awatar-fasterlp "$O/uruchom-cpu.py" \
  --src_image "$F/assets/examples/source/s0.jpg" --dri_video "$R/wzorzec.mp4" \
  --cfg configs/onnx_infer.yaml --paste_back > "$R/log1.txt" 2>&1
echo $?                                   # 0
grep -E 'median|results/' "$R/log1.txt"
# ./results/2026-09-29-110145/s0.jpg-wzorzec.mp4-crop.mp4
# ./results/2026-09-29-110145/s0.jpg-wzorzec.mp4-org.mp4
# inference median time: 1794.93 ms/frame, mean time: 1802.58 ms/frame
# save driving motion pkl file at : ./results/2026-09-29-110145/wzorzec.mp4.pkl
```

Czas całkowity **93 s** dla 50 klatek (start ok. 3–4 s, reszta to przeliczanie klatek). Na stderr
pojawiają się ostrzeżenia `torchgeometry … UserWarning: Default grid_sample and affine_grid behavior has
changed` i `onnxruntime … MergeShapeInfo` — nieszkodliwe.

### Przepis 4. Kontrola wyniku i podgląd klatki (uruchomione)

```bash
for f in "$R"/results/*/*.mp4; do printf '%s: ' "$(basename "$f")"
  ffprobe -v error -show_entries format=duration:stream=codec_type,width,height -of compact=p=0:nk=1 "$f" | tr '\n' ' '; echo; done
# s0.jpg-wzorzec.mp4-crop.mp4: video|1024|512 2.000000
# s0.jpg-wzorzec.mp4-org.mp4:  video|600|704 2.000000       ← rozmiar zdjęcia s0.jpg
ffmpeg -v error -y -ss 1 -i "$R"/results/*/s0.jpg-wzorzec.mp4-crop.mp4 -frames:v 1 -vf scale=512:-1 "$R/podglad.png"
```

`-crop.mp4` pokazuje obok siebie kadr nagrania wzorcowego i animowaną twarz — najszybszy sposób, by
ocenić, czy mimika została przeniesiona (sprawdzone na klatce: uśmiech i spojrzenie w bok przeniesione
na portret). Wynik obejrzyj w całości; artefakty pojawiają się przy dużych obrotach głowy i zasłonięciach.

### Przepis 5. Nagranie wzorcowe z dźwiękiem (uruchomione)

```bash
ffmpeg -v error -y -i "$F/assets/examples/driving/d3.mp4" -t 2 "$R/wzorzec-audio.mp4"   # d3 ma dźwięk
… uruchom-cpu.py --src_image "$F/assets/examples/source/s0.jpg" --dri_video "$R/wzorzec-audio.mp4" --cfg configs/onnx_infer.yaml --paste_back
ls "$R"/results/2026-09-29-110537/
# s0.jpg-wzorzec-audio.mp4-crop-audio.mp4  s0.jpg-wzorzec-audio.mp4-crop.mp4
# s0.jpg-wzorzec-audio.mp4-org-audio.mp4   s0.jpg-wzorzec-audio.mp4-org.mp4   wzorzec-audio.mp4.pkl
ffprobe -v error -show_entries format=duration:stream=codec_type -of compact=p=0:nk=1 …-org-audio.mp4   # video audio 2.02
```

Czas 114 s (1,84 s/klatkę). Wersje `-audio` mają dźwięk nagrania wzorcowego; pliki bez przyrostka —
tylko obraz. Jeśli wynik ma mówić **innym** głosem, usta trzeba potem dopasować MuseTalkiem (przepis 10).

### Przepis 6. Własne materiały: przygotowanie

```bash
ffmpeg -v error -y -i aktor.mov -t 5 -vf "fps=25,scale=-2:720" -c:v libx264 -an "$R/wzorzec.mp4"   # krótko, 25 kl/s
ffmpeg -v error -y -i portret.png -vf "scale='min(1024,iw)':-2" "$R/portret.jpg"               # rozsądny rozmiar
```

Zasady doboru (z budowy potoku: detekcja twarzy RetinaFace + punkty 106): twarz na zdjęciu en face,
dobrze oświetlona, nieprzysłonięta; w nagraniu wzorcowym twarz w podobnej skali i bez cięć montażowych.
Długość wyniku = długość wzorca, a koszt to ok. 1,6–1,8 s na klatkę — przytnij wzorzec do potrzebnego
fragmentu. Samych poleceń przygotowania nie mierzono w tym potoku; to zwykłe polecenia ffmpeg.

### Przepis 7. Ta sama animacja na innym zdjęciu: szablon `.pkl` (uruchomione)

```bash
PKL=$(ls "$R"/results/*/wzorzec.mp4.pkl | head -1)
cd "$R" && PYTHONPATH="$O" nice -n 19 ionice -c3 timeout 900 python-awatar-fasterlp "$O/uruchom-cpu.py" \
  --src_image "$F/assets/examples/source/s1.jpg" --dri_video "$PKL" --cfg configs/onnx_infer.yaml --paste_back
# ./results/2026-09-29-110331/s1.jpg-wzorzec.mp4.pkl-org.mp4   (1144×1144 — rozmiar s1.jpg)
# inference median time: 1597.45 ms/frame
```

Czas 83 s zamiast 93 s — szablon oszczędza tylko analizę nagrania wzorcowego (ok. 10%), a nie
deformację klatek. Zaletą jest powtarzalność: ta sama sekwencja ruchu dla całej serii portretów, bez
trzymania filmu wzorcowego. Program ma też gotowe szablony `assets/examples/driving/d2.pkl` i `d8.pkl`.

### Przepis 8. Seria zdjęć jednym skryptem

```bash
cd "$R"
for z in "$R"/portrety/*.jpg; do
  PYTHONPATH="$O" nice -n 19 ionice -c3 timeout 1800 python-awatar-fasterlp "$O/uruchom-cpu.py" \
    --src_image "$z" --dri_video "$PKL" --cfg configs/onnx_infer.yaml --paste_back >> "$R/seria.log" 2>&1 \
    || echo "BŁĄD: $z" >> "$R/seria.log"
done
grep -c 'results/.*-org.mp4' "$R/seria.log"
```

Każde wywołanie tworzy nowy katalog `results/<czas>` (nazwa z dokładnością do sekundy). Pętla używa
kroku sprawdzonego w przepisie 7; jej samej jako całości nie uruchamiano. Uruchamiaj kolejno, nie
równolegle — każdy proces i tak zajmuje wiele rdzeni.

### Przepis 9. Czego nie uruchamiać: MediaPipe, TensorRT, podgląd na żywo (sprawdzone)

```bash
… uruchom-cpu.py --cfg configs/onnx_mp_infer.yaml …
# AttributeError: module 'mediapipe' has no attribute 'solutions'     (kod 1 po 2 s)
python-awatar-fasterlp -c "import mediapipe as mp, pkgutil; print([m.name for m in pkgutil.iter_modules(mp.__path__)])"
# ['tasks']
```

`trt_*.yaml` wymagają TensorRT i GPU; `--realtime` otwiera kamerę i okno podglądu. Na tym serwerze
jedyną działającą konfiguracją jest `configs/onnx_infer.yaml`.

### Przepis 10. Ożywiony portret, który mówi nowym tekstem (potok z MuseTalk)

```bash
# 1. ruch głowy i mimika z nagrania wzorcowego (przepis 3) → …-org.mp4
# 2. lektor: echo "Tekst" | piper -m /danaco/programy/modele/piper/pl_PL-gosia-medium.onnx -f lektor.wav
# 3. usta pod lektora: MuseTalk z video_path = …-org.mp4 i audio_path = lektor.wav (skill musetalk, przepis 4)
```

Oba etapy sprawdzono osobno (ten skill i skill `musetalk`); całego łańcucha nie uruchamiano. Długość
wyniku MuseTalk wyznacza nagranie lektora — gdy jest dłuższe niż film z kroku 1, MuseTalk odtwarza
klatki „tam i z powrotem”, więc nagranie wzorcowe dobierz co najmniej tak długie jak tekst lektora.

## 6. Integracja z innymi programami serwera

| Program | Rola |
|---|---|
| `ffmpeg`, `ffprobe` | przycinanie wzorca, skalowanie zdjęć, kontrola wyniku, klatki podglądu (przepisy 3–6) |
| `python-awatar-musetalk` | usta zgodne z nowym nagraniem po animacji ruchu (przepis 10) |
| `piper`, `python-lektor-xtts`, `python-lektor-voxcpm` | głos do potoku z MuseTalk |
| `realesrgan` | powiększenie wyniku, gdy zdjęcie źródłowe jest małe (kadr twarzy ma 512×512) |
| `rembg` | usunięcie tła z portretu przed animacją, gdy tło ma być podmienione w montażu |
| `bramka` | nie dotyczy — to nie narzędzie do kodu; własne skrypty potoku sprawdzaj `ruff` |

## 7. Wydajność

- Pomiar (obciążenie serwera ok. 10–15 na 32 rdzeniach, `nice -n 19`): **1,60–1,84 s na klatkę**,
  czyli ok. **45 s pracy na 1 s nagrania** przy 25 kl/s; start 3–4 s (modele ONNX ładują się szybko).
  2 s → 83–114 s; szacunek: 10 s → ok. 7,5 min, 60 s → ok. 45 min.
- Koszt dominuje deformacja i sklejanie twarzy w każdej klatce; szablon `.pkl` oszczędza ok. 10%.
- Koszt nie zależy istotnie od rozmiaru zdjęcia (twarz jest przetwarzana w kadrze 512×512), ale
  `--paste_back` na bardzo dużym zdjęciu wydłuża wklejanie i kodowanie — zdjęcia powyżej ok. 2000 px
  zmniejsz przed animacją.
- Nie uruchamiaj kilku przebiegów równolegle; dłuższe materiały dziel na odcinki i łącz
  `ffmpeg -f concat` (jak w skillu `musetalk`, przepis 11).

## 8. Typowe błędy: objaw → przyczyna → naprawa

| Objaw | Przyczyna | Naprawa |
|---|---|---|
| `ModuleNotFoundError: No module named 'colorama'` | brak pakietu w środowisku | przepis 2: kopia `colorama` w `$O` + `PYTHONPATH="$O"` |
| `sounddevice.PortAudioError: Error initializing PortAudio … PulseAudio_Initialize: Can't connect to server` | mediapipe importuje `sounddevice`, a serwer nie ma dźwięku | atrapa `sounddevice.py` rzucająca `ImportError` (przepis 2) |
| `AssertionError: Torch not compiled with CUDA enabled` (`base_model.py`, `torch.cuda.current_device()`) | kod zakłada GPU | `uruchom-cpu.py` z atrapami `torch.cuda` (przepis 2) |
| `cv2.error … src.cols > 0 && src.rows > 0 in function 'warpAffine'` + `no face in …! exit!` | brak `./assets/mask_template.png` w katalogu roboczym | `ln -sfn "$F/assets" .` |
| `PermissionError` przy `results/` | uruchomienie z katalogu programu | pracuj w `$R` w `$TMPDIR` |
| `No such file or directory: './checkpoints/…'` | brak dowiązań `checkpoints`/`configs` w katalogu roboczym | `ln -sfn "$F/checkpoints" "$F/configs" .` |
| `AttributeError: module 'mediapipe' has no attribute 'solutions'` | `onnx_mp_infer.yaml` wymaga starego API mediapipe | `--cfg configs/onnx_infer.yaml` |
| konflikty `numpy`/`protobuf`/`tensorflow` po zmianie `PYTHONPATH` | dołączono całe `site-packages` innego środowiska | dołączaj tylko katalog `$O` z pojedynczymi pakietami |
| `no face in …` przy prawdziwym zdjęciu | twarz za mała, profil, zasłonięta | kadr bliżej twarzy, zdjęcie en face (przepis 6) |
| wynik bez dźwięku | nagranie wzorcowe nie ma ścieżki audio (np. `d0.mp4`) | użyj pliku `…-org-audio.mp4`, gdy wzorzec ma dźwięk, albo dołóż dźwięk ffmpeg/MuseTalk |
| ostrzeżenia `UserWarning: Default grid_sample …`, `MergeShapeInfo` | biblioteki zgłaszają zmiany zachowania | nieszkodliwe |

## 9. Checklista

- [ ] Prawo do wizerunku i zgoda osoby na zdjęciu; przykłady z `assets` tylko do prób.
- [ ] Obejścia w `$TMPDIR/fasterlp/obejscie` aktualne (colorama, `sounddevice.py`, `uruchom-cpu.py`).
- [ ] Katalog roboczy w `$TMPDIR` z dowiązaniami `configs`, `checkpoints`, `assets`.
- [ ] `--cfg configs/onnx_infer.yaml`, `--paste_back`, wzorzec przycięty do potrzebnej długości.
- [ ] `nice -n 19 ionice -c3 timeout N` (N ≥ 1,5 × 45 s × sekundy wzorca), log do pliku.
- [ ] Po przebiegu: `…-org.mp4` istnieje, `ffprobe` (rozmiar zdjęcia, długość wzorca), obejrzany `-crop.mp4`.
- [ ] Seria zdjęć — szablon `.pkl` zamiast filmu, przebiegi kolejno.
- [ ] Nowy głos — dopasowanie ust MuseTalkiem po animacji.

## 10. Ścieżka nauki

1. **Diagnoza (20 min).** Przepis 1 — zobacz każdy bloker na własne oczy; zrozum, że program nie jest
   uszkodzony, tylko napisany pod GPU i stację z dźwiękiem.
2. **Obejścia.** Przepis 2 — dlaczego `PYTHONPATH` z jednym pakietem, a nie całe `site-packages`;
   jak działa atrapa modułu i podmiana funkcji przed `runpy.run_path`.
3. **Pierwsze animacje.** Przepisy 3–5 na przykładach z `assets`; porównaj `-crop.mp4` z `-org.mp4`.
4. **Własny materiał.** Przepis 6 — dobór zdjęcia i nagrania; próby na 2-sekundowych wycinkach.
5. **Seria i powtarzalność.** Przepisy 7–8: szablony `.pkl`, pętla, kontrola wyników.
6. **Potok produkcyjny.** Przepis 10: ruch (FasterLivePortrait) + głos (piper/XTTS) + usta (MuseTalk);
   następnie parametry `infer_params` w kopii `onnx_infer.yaml`. JoyVASA przez `api.py` wymaga
   uruchomienia serwera HTTP — przed użyciem sprawdź z administratorem port i zasoby.

## 11. Licencja

Kod FasterLivePortrait — MIT (warmshao 2025, `program/LICENSE`). README programu: „Models: Any machine
learning models used in this project are subject to their respective licenses”; opis w
`/danaco/programy/wideo/awatary/fasterliveportrait/README.md` oznacza program jako „LICENCJA
NIEKOMERCYJNA/WARUNKOWA — przegląd przed wydaniem komercyjnym” (dotyczy wag LivePortrait i modeli
detekcji twarzy). Przed użyciem komercyjnym — przegląd licencji wag.
