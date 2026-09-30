---
name: verthor
description: >-
  verthor 0.1 (Auto Vertical Reframe) na serwerze Danaco: film poziomy zamienia na pionowy 9:16 (Reels, TikTok,
  Shorts) z automatycznym kadrowaniem – śledzi osobę lub obiekt, dzieli film na sceny, umie kadrować dwie osoby;
  presety talking_head, sports, pets, cars; działa na CPU. Użyj, gdy pada: przerób wywiad na pionowy film, wideo
  9:16 z poziomego nagrania, kadr śledzący mówcę, wersja na Reels i Shorts. Do zwykłego kadrowania i skalowania
  bez śledzenia – ffmpeg9; do ręcznego montażu – shotcut.
license: verthor – licencja projektu; zależności (YOLO, ByteTrack, MediaPipe, FFmpeg) mają własne licencje – przy użyciu komercyjnym sprawdź licencję modelu wykrywania.
---

# verthor – automatyczne kadrowanie do 9:16

## 1. Co robi

`verthor` (polecenie w `/danaco/programy/bin`) czyta film poziomy, wykrywa sceny, w każdej wybiera kadr pionowy
podążający za głównym obiektem (osoba, zwierzę, samochód według presetu), wygładza ruch kadru i zapisuje
film pionowy. Dźwięk zostaje. Wyjście domyślnie ma 1080×1920.

## 2. Przepisy (sprawdzone)

```bash
verthor wywiad.mp4 wywiad-9x16.mp4 --preset talking_head --crf 20
```

Próba: klip poziomy 640×360, 3 s (75 klatek), preset `talking_head`, CRF 23. Wynik: H.264 1080×1920 z dźwiękiem AAC,
3,0 s, kod wyjścia 0; całość trwała 1 min 58 s na obciążonym serwerze (wczytanie modeli i analiza dominują nad krótkim
klipem). W podsumowaniu na końcu logu widać liczbę klatek, resetów scen i klatek z wykrytym obiektem.

Ważniejsze opcje (pełna lista: `verthor --help`):

| Opcja | Znaczenie |
|---|---|
| `--preset {talking_head,sports,pets,cars}` | zestaw ustawień i klas obiektów |
| `--output-width`, `--output-height` | rozmiar wyniku (domyślnie 1080×1920) |
| `--two-person-framing` | kadr obejmujący dwie osoby (wywiad) |
| `--lock-first-subject` | trzymanie pierwszego wykrytego obiektu |
| `--min-zoom`, `--max-zoom` | granice zbliżenia |
| `--scene-threshold`, `--min-scene-len` | czułość podziału na sceny |
| `--crf`, `--video-encoder`, `--audio-bitrate` | ustawienia kodowania wyniku |
| `--save-debug-preview` | podgląd z zaznaczonym kadrem (z `--debug-path`) |
| `--log-level` | `DEBUG`, `INFO`, `WARNING`, `ERROR` |

## 3. Pułapki

- **Brak obiektu w kadrze** (`frames_with_subject: 0` w podsumowaniu, tak jest dla sztucznego obrazu testowego)
  oznacza kadrowanie środkiem z mapą ważności obrazu; dla filmów z ludźmi wynik jest wyraźnie lepszy.
- **Ostrzeżenie o MediaPipe** (`face detection is unavailable`) – kadrowanie działa bez priorytetu twarzy.
- **Czas**: film trwający minuty liczy się kilkanaście minut na CPU; próbę zrób najpierw na 10–20 sekundach
  (`ffmpeg9 -t 15 -i film.mp4 -c copy proba.mp4`).
- **Wynik jest nowym plikiem** – wejście pozostaje bez zmian; nazwy plików podawaj bez odstępów albo w cudzysłowie.
- Pliki zapisuj w katalogu projektu albo w `$TMPDIR`, nie w `~`.

## 4. Próba polecenia

`verthor --help >/dev/null 2>&1` – kod 0.
