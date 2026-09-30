---
name: lmms
description: >-
  LMMS 1.2.2 (AppImage) na serwerze Danaco: sekwencer muzyczny z syntezatorami, samplami i wtyczkami,
  używany bez okna do renderowania gotowych projektów .mmp i .mmpz do WAV, OGG albo MP3, także osobno
  ścieżka po ścieżce (rendertracks). Użyj, gdy pada: wyrenderuj projekt LMMS, podkład z pliku .mmpz, zamień
  MIDI na projekt, zrzut struktury projektu do XML. Do składania muzyki ze skryptu – csound, fluidsynth,
  lilypond i musescore; do generowania muzyki z opisu – acestep-cpp albo audiocpp.
license: LMMS – GNU GPL v2 lub nowsza; wyrenderowany dźwięk nie podlega licencji programu, przykładowe projekty mają własne licencje autorów.
---

# LMMS – render projektów muzycznych bez okna

## 1. Co działa na serwerze

Polecenie `lmms` (w `/danaco/programy/bin`, AppImage rozpakowany w `/danaco/programy/dzwiek/lmms/program/app`)
ma trzy tryby wiersza poleceń: `render`, `rendertracks`, `dump` (ten wymaga ekranu – `xvfb-run -a`). Tryb z oknem wymaga ekranu i na serwerze się nie
używa. Wersja: `lmms --version` (linia `LMMS 1.2.2`).

Projekt (`.mmp` – XML, `.mmpz` – skompresowany) tworzy człowiek w edytorze albo powstaje z importu MIDI
(`lmms --import plik.mid -e` w trybie z oknem). Przykładowe projekty leżą w
`/danaco/programy/dzwiek/lmms/program/app/usr/share/lmms/projects/shorties/` (np. `Root84-TrancyLoop.mmpz`).

## 2. Przepisy (sprawdzone)

```bash
lmms render projekt.mmpz -f wav -o podklad.wav -c ./lmmsrc          # WAV 16-bit, 44,1 kHz
lmms render projekt.mmpz -f mp3 -b 192 -o podklad.mp3 -c ./lmmsrc   # MP3 192 kb/s
lmms render projekt.mmpz -f ogg -o podklad.ogg -c ./lmmsrc          # Ogg Vorbis
lmms render projekt.mmpz -f wav -a -o podklad32.wav -c ./lmmsrc      # WAV 32-bit float (-a)
lmms rendertracks projekt.mmpz -f wav -o ./sciezki -c ./lmmsrc       # osobny plik na ścieżkę
xvfb-run -a lmms dump projekt.mmpz > projekt.xml                     # XML projektu; dwie pierwsze linie to komunikaty Carla i Jack – usuń je
python3 -c "import zlib,sys; sys.stdout.write(zlib.decompress(open('projekt.mmpz','rb').read()[4:]).decode())"  # to samo bez LMMS
```

Próba: projekt `Root84-TrancyLoop.mmpz` (9 s) wyrenderował się do WAV 44,1 kHz, stereo, w 0,7 s.
Opcje renderu: `-f` format (`wav`, `ogg`, `mp3`; pomoc wymienia też `flac`, ale ta wersja odpowiada `Invalid output format flac`), `-b` przepływność w kb/s (domyślnie 160), `-s` częstotliwość,
`-i` interpolacja (`linear`, `sincfastest`, `sincmedium`, `sincbest`), `-x` nadpróbkowanie (1, 2, 4, 8), `-l` render jako pętla,
`-m` tryb stereo dla MP3 (`s`, `j`, `m`). Pełna lista: `lmms --help`.

## 3. Pułapki

- **Plik konfiguracji**: katalog domowy konta jest zamknięty do zapisu, więc przy każdym wywołaniu podaje się
  `-c ./lmmsrc` (plik powstaje w katalogu roboczym). Bez niego LMMS próbuje zapisać `~/.lmmsrc`.
- **Komunikat o bibliotece Carla** (`Cannot load library …libcarlabase.so … libcarla_native-plugin.so`) i
  ostrzeżenie o priorytecie czasu rzeczywistego pojawiają się przy każdym starcie i nie przerywają renderu;
  wtyczki Carla w projekcie nie zadziałają.
- **Kod wyjścia 0 nie dowodzi dźwięku**: po renderze sprawdź `soxi plik.wav` (czas trwania) i `sox plik.wav -n stat`
  (amplituda), bo projekt bez działających instrumentów da ciszę.
- **Bez `-o` render nadpisuje plik projektu** – zawsze podawaj `-o`, a oryginał trzymaj w kopii.
- **Wynik zapisuj** w katalogu projektu albo w `$TMPDIR`, nie w `~`.

## 4. Próba polecenia

`timeout 10 lmms --version 2>&1 | grep -q 'LMMS 1'` – kod 0.
