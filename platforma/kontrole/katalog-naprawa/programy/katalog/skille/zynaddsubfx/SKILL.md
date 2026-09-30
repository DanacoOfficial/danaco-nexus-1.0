---
name: zynaddsubfx
description: >-
  ZynAddSubFX 3.0.6 na serwerze Danaco: programowy syntezator (addytywny, subtraktywny, PAD) z bankami gotowych
  brzmień, uruchamiany bez okna (-U) jako instrument JACK sterowany MIDI albo OSC. Użyj, gdy pada: syntezator
  programowy, brzmienia z banku Pads, Bass albo Brass, instrument sterowany po OSC, dokumentacja poleceń OSC
  syntezatora. Nie renderuje pliku sam – dźwięk wychodzi przez JACK, więc do nagrania potrzebny jest serwer JACK
  (na serwerze bez karty dźwiękowej: jackd -d dummy). Do renderu próbek z plików SFZ i SF2 – sfizz i fluidsynth;
  do przetwarzania plików – lv2apply.
license: ZynAddSubFX – GNU GPL v2 lub nowsza; banki brzmień w /usr/share/zynaddsubfx/banks mają własne, wolne licencje autorów; wygenerowany dźwięk nie podlega licencji programu.
---

# ZynAddSubFX – syntezator bez okna

## 1. Co jest na serwerze

Polecenie `zynaddsubfx` (w `/danaco/programy/bin`, program w `/usr/bin`). Wersja: `zynaddsubfx --version`.
Banki brzmień (32 katalogi: Pads, Bass, Brass, Organ, Drums i inne, pliki `.xiz`) leżą w
`/usr/share/zynaddsubfx/banks/`. Bez `-U` program otwiera okno i na serwerze się nie uruchamia.

## 2. Uruchomienie

```bash
# serwer JACK bez karty dźwiękowej (bez uprawnień czasu rzeczywistego pojawiają się tylko ostrzeżenia)
export JACK_NO_AUDIO_RESERVATION=1
jackd -d dummy -r 48000 -p 1024 &

# syntezator z brzmieniem z banku, bez okna, port OSC 47302, wyjście do JACK, bez wejścia MIDI
zynaddsubfx -U -O jack -I null -P 47302 -L '/usr/share/zynaddsubfx/banks/Pads/0001-Sine Pad.xiz'
```

Bez serwera JACK do prób poprawności wystarcza wyjście zerowe: `zynaddsubfx -U -O null -I null -P 47301`
(w logu: `lo server running on 47301`, `Starting Audio: NULL`, `Audio Started`); proces działa do przerwania.

Opcje: `-U` bez okna, `-O` silnik wyjścia (`jack`, `null`), `-I` silnik wejścia MIDI (`jack`, `null`),
`-P PORT` port OSC, `-r` częstotliwość (np. `-r 48000`), `-b` bufor w próbkach, `-l plik.xmz` cały zestaw,
`-L plik.xiz` pojedynczy instrument, `-M plik.xlz` uczenie MIDI, `-e skrypt` polecenia po starcie,
`-A N` zapis automatyczny co N sekund. Pełna lista: `zynaddsubfx --help`.

## 3. Sterowanie OSC

Syntezator nasłuchuje na porcie UDP z `-P`. Pakiet nuty można wysłać z Pythona bez dodatkowych bibliotek:

```python
import socket, struct
def pad(b): return b + b"\0" * (-len(b) % 4)
pakiet = pad(b"/noteOn\0") + pad(b",iii\0") + struct.pack(">iii", 0, 60, 100)   # kanał, nuta, głośność
socket.socket(socket.AF_INET, socket.SOCK_DGRAM).sendto(pakiet, ("127.0.0.1", 47302))
```

Próba: pakiet wysłany do działającego syntezatora (JACK `dummy`) nie powodował błędu. Pełną listę ścieżek OSC
zapisuje opcja `-d plik.xml` (dokumentacja w XML, ok. 120 kB); po zapisie program działa dalej do przerwania
(`timeout 20 zynaddsubfx -U -O null -I null -d oscdoc.xml`). Schemat JSON daje `-D plik.json`.

## 4. Pułapki

- **Ciche wyjście**: dźwięk trafia do portów JACK `zynaddsubfx`; bez połączenia z kartą lub nagrywarką nikt go
  nie usłyszy ani nie zapisze. Do wsadowego przetwarzania pliku wybierz `lv2apply`, do renderu partytury – `scsynth`.
- **Ścieżka z odstępem** (`0001-Sine Pad.xiz`) wymaga cudzysłowu.
- **Ostrzeżenia** `Can not lock memory` i `AcquireSelfRealTime error` wynikają z braku uprawnień czasu
  rzeczywistego i nie przeszkadzają.
- **Port OSC** dobieraj wolny; drugi egzemplarz na tym samym porcie się nie uruchomi.

## 5. Próba polecenia

`timeout 10 zynaddsubfx --version 2>&1 | grep -q ZynAddSubFX` – kod 0.
