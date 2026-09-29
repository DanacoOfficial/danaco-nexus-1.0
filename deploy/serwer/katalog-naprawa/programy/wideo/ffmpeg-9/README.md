# ffmpeg-9

RobustVideoMatting (oryginalny inference.py): usuwa tlo z filmu z osoba bez green screenu, na CPU; kompozycja, maska alfa, pierwszy plan. Wprost: /danaco/programy/wideo/python-wideo/srodowisko/bin/python /danaco/programy/wideo/rvm/program/inference.py (--help).

## Polecenia

- `rvm` — RobustVideoMatting (oryginalny inference.py): usuwa tlo z filmu z osoba bez green screenu, na CPU; kompozycja, maska alfa, pierwszy plan. Wprost: /danaco/programy/wideo/python-wideo/srodowisko/bin/python /danaco/programy/wideo/rvm/program/inference.py (--help). Kiedy: wyciecie osoby z tla filmu; film z przezroczystym tlem do montazu.
- `ffmpeg9` — FFmpeg 9.0 (BtbN): SVT-AV1, libplacebo, filtr whisper, tekst na obrazie (drawtext - w domyslnym ffmpeg 7 go nie ma). Kiedy: kodowanie AV1, nowe filtry.
- `ffprobe9` — FFprobe 9.0 — parametry plikow wideo i audio. Kiedy: analiza pliku.
- `ffmpeg` — Konwertuje i obrabia pliki wideo oraz audio. Kiedy: zmiana formatu nagrania; przyciecie, skalowanie, sciezka dzwiekowa.
- `ffprobe` — Odczytuje parametry pliku wideo albo audio. Kiedy: sprawdzenie kodeka, dlugosci, rozdzielczosci.

Polecenia uruchamiaj z `/danaco/programy/bin` (są w PATH); nie wołaj plików z tego katalogu wprost.

## Zawartość

- `program/` — pliki programu w postaci z wydania — nie zmieniać ręcznie
- modele: `/danaco/programy/modele/wideo/rvm`

## Sprawdzenie działania

```bash
/danaco/programy/wideo/python-wideo/srodowisko/bin/python /danaco/programy/wideo/rvm/program/inference.py --help >/dev/null 2>&1
ffmpeg9 -version >/dev/null 2>&1
ffprobe9 -version >/dev/null 2>&1
ffmpeg -version >/dev/null 2>&1
ffprobe -version >/dev/null 2>&1
```

## Uwagi

- wpis: scalić z ffmpeg — FFmpeg 9 przejmuje nazwę ffmpeg; rozmiar przy ffmpeg
- wpis: scalić z ffprobe; rozmiar przy ffmpeg
- na ns341156 FFmpeg 9 (BtbN) pod tą nazwą i ścieżką /danaco/programy/wideo/ffmpeg/program/ffmpeg; FFmpeg 7 odpada — ma ponad 9 tylko filtry dnn_*, sr, pp (sprawdzone -filters)
- FFprobe 9 pod tą nazwą i ścieżką; rozmiar przy ffmpeg
