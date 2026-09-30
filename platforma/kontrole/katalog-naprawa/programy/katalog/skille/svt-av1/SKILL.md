---
name: svt-av1
description: >-
  SVT-AV1 2.3 – samodzielny koder AV1 (SvtAv1EncApp) na serwerze Danaco: surowe wideo Y4M albo YUV na strumień
  IVF, presety 0–13 (im wyższy, tym szybciej i gorzej), stała jakość CRF 1–63, 8 i 10 bitów. Użyj, gdy pada:
  zakoduj wideo do AV1 bezpośrednio z Y4M, sprawdź wpływ presetu na rozmiar i szybkość, koder AV1 bez FFmpeg.
  Do zwykłych plików MP4 i MKV – ffmpeg9 z libsvtav1 albo ab-av1 (dobór CRF do jakości VMAF); do obrazów AVIF –
  avifenc.
license: SVT-AV1 – BSD-3-Clause z grantem patentowym Alliance for Open Media; użycie komercyjne dozwolone.
---

# SvtAv1EncApp – koder AV1 z surowego wideo

## 1. Kiedy ten program

`SvtAv1EncApp` (polecenie w `/danaco/programy/bin`, program w `/usr/bin`) czyta surowe klatki i zapisuje
strumień AV1 w kontenerze IVF. Nie czyta MP4 ani MKV. Do zwykłej konwersji plików wygodniejszy jest `ffmpeg9`
z koderem `libsvtav1` (ten sam silnik), a `ab-av1` dobiera CRF do docelowej jakości. Wersja: `SvtAv1EncApp --version`
(`SVT-AV1 v2.3.0`).

## 2. Przepisy (sprawdzone)

```bash
# 1. wideo źródłowe na Y4M (nagłówek niesie rozmiar i liczbę klatek na sekundę)
ffmpeg9 -i film.mp4 -pix_fmt yuv420p film.y4m

# 2. kodowanie: preset 8, CRF 32, wynik IVF
SvtAv1EncApp -i film.y4m --preset 8 --crf 32 -b film.ivf

# 3. IVF do MP4 bez ponownego kodowania
ffmpeg9 -i film.ivf -c copy film-av1.mp4

# surowe YUV: rozmiar i liczbę klatek trzeba podać
SvtAv1EncApp -i film.yuv -w 320 -h 180 --fps 25 --preset 10 --crf 40 -b film.ivf
```

Próba na klipie 320×180, 25 klatek na sekundę, 1 s (Y4M 2,1 MB): preset 8, CRF 32 dał 29,7 kB i 136 klatek na sekundę
szybkości kodowania; `ffprobe9` pokazał `av1,320,180,25`. Ten sam klip w presecie 4 dał 22,7 kB (42 klatki na
sekundę), a w presecie 12 – 50,0 kB (223 klatki na sekundę): niższy preset to mniejszy plik i wolniejsze kodowanie.

## 3. Opcje istotne w praktyce

| Opcja | Znaczenie |
|---|---|
| `--preset N` | 0–13; domyślnie 10; do produkcji zwykle 4–8 |
| `--crf N` | stała jakość 1–63, domyślnie 35; niżej znaczy lepiej i większy plik |
| `--rc 1` / `--rc 2` | tryb VBR albo CBR zamiast CRF |
| `--keyint N` | odstęp klatek kluczowych; domyślnie około 5 sekund |
| `--fps N`, `-w`, `-h` | szybkość i rozmiar dla surowego YUV (Y4M niesie je w nagłówku) |
| `--input-depth 10` | wejście i wynik 10-bitowe |
| `--lp N` | liczba używanych rdzeni (0 – wszystkie) |
| `--film-grain N` | syntetyczne ziarno filmowe 0–50 |
| `--tune 0/1/2` | metryka strojenia: VQ, PSNR, SSIM |

Pełna pomoc: `SvtAv1EncApp --help`.

## 4. Pułapki

- **Wejście z potoku** (`-i stdin`) nie zadziałało w próbie (kod 1); pracuj na pliku Y4M.
- **Szybkość zależy od obciążenia serwera**: pomiary klatek na sekundę są orientacyjne, rozmiary plików – stałe.
- **Dźwięku koder nie obsługuje** – ścieżkę dźwiękową dołącza `ffmpeg9` przy pakowaniu do MP4 lub MKV.
- **IVF nie jest formatem publikacji**; do przeglądarek zapisz MP4 (krok 3).
- Pliki zapisuj w katalogu projektu albo w `$TMPDIR`, nie w `~`.

## 5. Próba polecenia

`SvtAv1EncApp --version 2>&1 | grep -q SVT-AV1` – kod 0.
