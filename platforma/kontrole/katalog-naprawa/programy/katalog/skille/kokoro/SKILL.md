---
name: kokoro
description: Kokoro 82M (polecenie `kokoro`, środowisko dzwiek/glos, CPU) – lekka synteza mowy z tekstu do pliku WAV po angielsku (głosy amerykańskie i brytyjskie) oraz po hiszpańsku, francusku, włosku, portugalsku, hindi, japońsku i chińsku; bez polskiego. Użyj do szybkiego lektora angielskiego albo prób głosu na słabszym sprzęcie. Do polskiego lektora wybierz piper, python-lektor-lekkie, python-lektor-voxcpm albo python-lektor-xtts.
---

# kokoro – lekki lektor (bez polskiego)

## 1. Do czego służy

`kokoro` zamienia tekst na mowę modelem Kokoro-82M (82 mln parametrów). Wagi, konfiguracja i 54 głosy są
w `/danaco/programy/modele/lektor/kokoro-82m`; pamięć podręczna Hugging Face (`hexgrad/Kokoro-82M`) wskazuje
na te pliki, więc program działa offline (`HF_HUB_OFFLINE=1`). Na CPU krótkie zdanie po angielsku trwa kilkanaście sekund; języki inne niż angielski (np. francuski, ok. minuty) trwają dłużej.

Kiedy NIE: tekst po polsku – model nie ma polskiego (użyj `piper`, `python-lektor-lekkie`,
`python-lektor-voxcpm`, `python-lektor-xtts`); klon głosu z próbki – `python-lektor-xtts`.

## 2. Wywołanie

```bash
kokoro -m af_heart -t 'Welcome to our studio.' -o lektor-en.wav
kokoro -m bf_emma -i skrypt.txt -o lektor-gb.wav -s 0.95      # tekst z pliku, wolniej
kokoro -m ff_siwis -l f -t 'Bienvenue au studio.' -o lektor-fr.wav
```

Opcje: `-m` głos, `-l` język (`a` amerykański, `b` brytyjski, `e` hiszpański, `f` francuski, `h` hindi,
`i` włoski, `p` portugalski, `j` japoński, `z` chiński), `-t` tekst albo `-i` plik (domyślnie stdin),
`-o` plik WAV (wymagany), `-s` prędkość (1.0 = normalna).

Głosy: `af_*`, `am_*` (angielski USA), `bf_*`, `bm_*` (angielski UK), `ef_*`, `em_*` (hiszpański), `ff_siwis`,
`hf_*`, `hm_*`, `if_sara`, `im_nicola`, `jf_*`, `jm_kumo`, `pf_dora`, `pm_*`, `zf_*`, `zm_*`. Pełna lista:
`ls /danaco/programy/modele/lektor/kokoro-82m/voices`. Polecany na start: `af_heart`.

## 3. Pułapki

- Wynik zawsze WAV 24 kHz, mono; do MP3 lub OPUS użyj `ffmpeg`.
- Ostrzeżenia `torch.jit.script` i „Defaulting repo_id” są nieszkodliwe.
- Bardzo długie teksty dziel na akapity i skleiwaj wyniki (`ffmpeg -f concat`).
- Start trwa kilkanaście sekund (import torch); dla wielu zdań użyj jednego pliku wejściowego, a dla innych języków niż angielski przewidź dłuższy czas.
