---
name: kodeki-dzwieku
description: >-
  Kodery i dekodery dźwięku z wiersza poleceń na serwerze Danaco: lame (MP3, LAME 3.101), oggenc (Ogg Vorbis),
  opusenc i opusdec (Opus, mowa już od 24 kb/s), flac (FLAC bezstratny, test integralności) i metaflac (znaczniki,
  okładka, ReplayGain bez ponownego kodowania). Użyj, gdy pada: zamień WAV na MP3, mały plik dźwięku na stronę,
  nagranie lektora w Opus, dźwięk bezstratny, ustaw tytuł i wykonawcę, okładka w FLAC, polskie litery w znacznikach
  MP3. Do złożonych operacji na dźwięku (efekty, cięcie, konwersje wielu formatów) – sox i ffmpeg9.
license: LAME – LGPL; vorbis-tools (oggenc) oraz flac i metaflac (programy wiersza poleceń) – GPL, biblioteki libvorbis i libFLAC – BSD; opus-tools (opusenc, opusdec) – BSD. Użycie wygenerowanych plików bez ograniczeń; przy dołączaniu samych programów do własnego produktu sprawdź licencje.
---

# Kodeki dźwięku – lame, oggenc, opusenc, opusdec, flac, metaflac

## 1. Wybór formatu

| Potrzeba | Polecenie | Uwagi |
|---|---|---|
| najszersza zgodność (odtwarzacze, e-mail) | `lame` (MP3) | `-V 2` to jakość zbliżona do 190 kb/s VBR |
| małe pliki dźwięków na stronę i do gier | `oggenc` (Ogg Vorbis) | jakość `-q -1…10`, `-q 6` to dobry kompromis |
| mowa, lektor, niski bitrate | `opusenc` (Opus) | dobra mowa już przy `--bitrate 24`–32 |
| archiwum bez utraty jakości | `flac` | poziomy kompresji `-0…-8`, `-t` sprawdza plik |
| metadane FLAC bez ponownego kodowania | `metaflac` | znaczniki, okładka, ReplayGain |

Wszystkie polecenia są w `PATH` (`/usr/bin`, dowiązania w `/danaco/programy/bin`). Pliki wynikowe zapisuje
się w katalogu projektu albo w `$TMPDIR`, nie w `~`.

## 2. Wejście: 16 bitów

`oggenc` i `opusenc` przyjmują WAV 8, 16 i 24-bitowy oraz zmiennoprzecinkowy 32-bitowy, ale nie 32-bitowy
całkowitoliczbowy. WAV z `sox` ma domyślnie 32 bity, więc kończy się błędem `Unsupported WAV sample size`
albo `nie jest w obsługiwanym formacie`. Naprawa: `sox wejscie.wav -b 16 wejscie16.wav`, a przy
generowaniu `sox -n -r 44100 -b 16 -c 2 t.wav synth 3 sine 440`. `lame` i `flac` przyjmują taki plik bez problemu.

## 3. Przepisy (sprawdzone na serwerze)

```bash
# MP3 z polskimi znakami w znacznikach: --id3v2-utf16 musi stać PRZED --tt/--ta/--tl
lame -V 2 --id3v2-utf16 --tt 'Zażółć' --ta 'Danaco' nagranie.wav nagranie.mp3
lame --decode nagranie.mp3 nagranie-z-mp3.wav          # MP3 z powrotem na WAV

# Ogg Vorbis ze znacznikiem; wejściem może być też FLAC
oggenc -q 6 -t 'Tytuł' dzwiek.wav -o dzwiek.ogg

# Opus dla mowy; opusdec zamienia na WAV 16-bitowy z wybraną częstotliwością
opusenc --bitrate 32 --title 'Nagranie' mowa.wav mowa.opus
opusdec --rate 48000 mowa.opus mowa.wav

# FLAC: kodowanie, test integralności, dekodowanie
flac -8 nagranie.wav -o nagranie.flac
flac -t nagranie.flac                                   # wypisuje „ok” dla pliku bez błędów
flac -d nagranie.flac -o nagranie-z-flac.wav

# Znaczniki FLAC, okładka i ReplayGain bez ponownego kodowania
metaflac --set-tag=TITLE='Tytuł' --set-tag=ARTIST='Danaco' utwor.flac
metaflac --import-picture-from=okladka.jpg utwor.flac
metaflac --add-replay-gain utwor.flac
metaflac --list --block-type=VORBIS_COMMENT utwor.flac  # odczyt znaczników
```

Próba na sinusie 3 s, 44,1 kHz, stereo, 16 bitów (WAV 529 kB): MP3 `-V 2` 34 kB, FLAC `-8` 82 kB,
Opus 32 kb/s 22 kB, Ogg `-q 6` 13 kB. Odczyt: `soxi plik` (częstotliwość, precyzja, czas) albo
`ffprobe9 -show_entries format_tags` (znaczniki).

## 4. Pułapki

- **Krzaki w tytułach MP3**: bez `--id3v2-utf16` przed `--tt`, `--ta`, `--tl` polskie litery zapisują się błędnie.
- **`opusdec --rate`** ustawia częstotliwość próbkowania wyniku (próba: `--rate 48000` dała WAV 48 kHz, 16 bitów).
- **Opus i Vorbis to formaty stratne**: nie koduje się nimi dwa razy tego samego materiału; źródłem jest WAV albo FLAC.
- **Postęp na terminalu**: `oggenc` i `opusenc` piszą pasek postępu na stderr; w skryptach dodaj `2>/dev/null`
  albo `--quiet` (`opusenc`) i `-Q` (`oggenc`).
- **Znaczniki FLAC z WAV** dostają `WAVEFORMATEXTENSIBLE_CHANNEL_MASK`; to normalne.

## 5. Próby poleceń

`lame --version`, `oggenc --version`, `opusenc --version`, `opusdec --version`, `flac --version`,
`metaflac --version` – kod 0.
