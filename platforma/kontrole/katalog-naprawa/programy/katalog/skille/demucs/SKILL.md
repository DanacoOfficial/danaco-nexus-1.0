---
name: demucs
description: >-
  Demucs 4.1 (HTDemucs) na serwerze Danaco: rozdzielanie utworu na ścieżki – wokal, perkusję, bas i resztę
  (model htdemucs_6s także gitarę i fortepian) – na CPU, kilka razy szybciej niż czas nagrania. Użyj, gdy pada:
  wyciągnij wokal z piosenki, zrób wersję instrumentalną, karaoke, odseparuj perkusję albo bas, stemy z nagrania,
  podkład bez lektora. Modele leżą na dysku serwera, bez sieci działają tylko z HF_HUB_CACHE wskazującym katalog
  modeli. Do usuwania szumu z mowy – deepfilternet; do rozpoznawania mowy – whisperx.
license: Demucs – MIT. Wagi modeli HTDemucs – licencja projektu Demucs, użycie komercyjne dozwolone; prawa do rozdzielanego utworu ma jego właściciel.
---

# Demucs – rozdzielanie utworu na ścieżki

## 1. Do czego służy

`demucs` (polecenie w `/danaco/programy/bin`, uruchamia środowisko `whisperx`) dzieli nagranie na ścieżki:
`vocals`, `drums`, `bass`, `other`, a z modelem `htdemucs_6s` także `guitar` i `piano`. Tryb `--two-stems vocals`
daje dwa pliki: `vocals.wav` i `no_vocals.wav` (podkład bez śpiewu). Obliczenia idą na CPU; próba na
wycinku 9 s (stereo, 44,1 kHz) trwała 5 s.

Kiedy nie: sam szum lub pogłos w mowie – `deepfilternet`; tekst z nagrania – `whisperx`; separacja wielu
mówców – diaryzacja w `whisperx`.

## 2. Wywołanie

Modele są w `/danaco/programy/modele/muzyka/hf/hub` (`htdemucs`, `htdemucs_6s`, `htdemucs_ft`). Bez sieci
zmienna `HF_HUB_CACHE` musi wskazywać ten katalog, a `HF_HUB_OFFLINE=1` chroni przed próbą pobierania:

```bash
export HF_HUB_OFFLINE=1 HF_HUB_CACHE=/danaco/programy/modele/muzyka/hf/hub
demucs --two-stems vocals -o rozdzielone piosenka.mp3
# wynik: rozdzielone/htdemucs/piosenka/vocals.wav  i  no_vocals.wav

demucs -n htdemucs_6s -o rozdzielone piosenka.wav           # 6 ścieżek: gitara i fortepian osobno
demucs -n htdemucs_ft --two-stems vocals --mp3 -o wynik x.wav   # dokładniejszy model, wynik w MP3
```

Opcje: `-n NAZWA` (model), `--two-stems STEM` (jedna ścieżka i reszta), `-d cpu` (urządzenie),
`--shifts N` (więcej przebiegów: lepiej, ale wolniej), `--segment S` (krótszy kawałek: mniej pamięci),
`--int24`, `--float32`, `--flac`, `--mp3` z `--mp3-bitrate`, `-o KATALOG`. Wejściem może być WAV, MP3, FLAC
i inne formaty czytane przez FFmpeg. Pełna pomoc: `demucs --help`.

## 3. Pułapki

- **Brak `HF_HUB_CACHE`** kończy się próbą pobrania modelu z sieci i błędem – zawsze eksportuj zmienną.
- **Wynik ma nazwę modelu w ścieżce** (`rozdzielone/htdemucs/…`); przy `-n htdemucs_6s` katalog nazywa się inaczej.
- **Pasek postępu** trafia na stderr; w skryptach dodaj `2>/dev/null`.
- **Katalog wynikowy** wskaż w katalogu projektu albo w `$TMPDIR`, nie w `~` (katalog domowy jest zamknięty do zapisu).
- Długie utwory zajmują dużo pamięci; przy braku RAM-u zmniejsz `--segment`.

## 4. Próba polecenia

```bash
HF_HUB_OFFLINE=1 HF_HUB_CACHE=/danaco/programy/modele/muzyka/hf/hub \
  /danaco/programy/dzwiek/whisperx/srodowisko/bin/python -c "from demucs.hf import get_hf_model; get_hf_model('htdemucs')"
```
Kod 0 oznacza, że model jest na dysku. Próba `demucs --help` też kończy się kodem 0.
