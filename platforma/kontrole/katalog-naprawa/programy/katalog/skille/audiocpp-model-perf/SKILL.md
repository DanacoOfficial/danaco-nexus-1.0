---
name: audiocpp-model-perf
description: audiocpp-model_perf – deweloperski pomiar wydajności silnika audio.cpp (czasy zimnego i ciepłego startu oraz RTF modeli dźwiękowych) według przypadków tests/perf/*.json. Użyj tylko przy strojeniu lub porównywaniu wydajności audio.cpp, gdy modele wszystkich mierzonych rodzin są na dysku. Do zwykłej pracy z dźwiękiem służą audiocpp-audiocpp_cli, audiocpp-audiocpp_server i audiocpp-audiocpp_gguf.
---

# audiocpp-model_perf – pomiar wydajności audio.cpp

## 1. Do czego służy

Program uruchamia przypadki z `tests/perf/model_perf_cases.json` (21 przypadków: ace_step, qwen3_tts,
chatterbox, seed_vc i inne) i dla każdego zapisuje czasy zimnego oraz ciepłego przebiegu i RTF.
Wymaga modeli danej rodziny; przypadki bez modelu kończą pomiar błędem. To narzędzie deweloperskie,
nie do generowania dźwięku.

## 2. Wywołanie

Uruchamiaj z katalogu źródeł (ścieżki przypadków są względne) i zawsze podawaj własny plik wyniku – domyślny
katalog `build/logs/perf` w `/danaco/programy` jest tylko do odczytu:

```bash
cd /danaco/programy/dzwiek/audio-cpp/src
audiocpp-model_perf --backend cpu --threads 4 --id <przypadek> --summary-out "$TMPDIR/perf/summary.json"
```

Opcje: `--backend` (`cpu`, domyślnie `cuda`, którego serwer nie ma), `--threads`, `--device`, `--id`
(jeden przypadek), `--perf-cases` i `--request-cases` (inne pliki przypadków), `--summary-out` (plik JSON
z wynikiem; jego katalog zostanie utworzony). Wynik: linie `<id> cold_avg_ms=… cold_rtf=… warm_avg_ms=… warm_rtf=…`
oraz `summary_json=<ścieżka>`.

Sprawdzenie, że program startuje i czyta przypadki, bez pomiaru: `--id brak-przypadku` (żaden przypadek
się nie uruchomi, powstanie pusty `summary.json`).

## 3. Pułapki

- Bez `--backend cpu` program próbuje CUDA i kończy się błędem.
- Bez `--summary-out` kończy się `Permission denied` na `build/logs/perf`.
- Pomiar pełnego zestawu trwa długo i zajmuje CPU – nie uruchamiaj go równolegle z innymi zadaniami.
