---
name: faust
description: >-
  FAUST 2.81 – kompilator języka DSP Faust na serwerze Danaco: efekt albo syntezator opisany w pliku .dsp
  zamienia na kod C++, C, Rust, WebAssembly, LLVM i inne, generuje opis JSON i schemat blokowy SVG, a skrypt
  faust2plot buduje z niego program wypisujący próbki. Użyj, gdy pada: napisz efekt dźwiękowy w Faust, filtr
  lub pogłos jako kod DSP, skompiluj .dsp do C++ albo Rust, moduł WebAssembly z syntezatora, sprawdź wartości
  próbek generatora. Uwaga: skrypty faust2lv2, faust2ladspa i faust2sndfile nie budują się na tym serwerze
  (brak nagłówków i bibliotek). Do gotowych wtyczek LV2 – lv2apply; do syntezy z partytury – scsynth.
license: FAUST – GNU GPL v2 lub nowsza dla kompilatora; kod wygenerowany z własnego .dsp można używać zgodnie z wyjątkiem licencyjnym architektur (bez ograniczeń dla wyniku); biblioteki Faust – licencje wolne wskazane w plikach .lib.
---

# FAUST – kompilator języka DSP

## 1. Co jest na serwerze

Polecenie `faust` (w `/danaco/programy/bin`, program w `/usr/bin`); `faust --version` podaje
`FAUST Version 2.81.10` oraz listę wbudowanych generatorów: C, C++, Cmajor, Codebox, C#, D, FIR, interpreter,
Java, JAX, Julia, JSFX, LLVM IR, Rust, SDF3, VHDL i WebAssembly. Biblioteki (`stdfaust.lib`, `filters.lib`,
`oscillators.lib` i inne) leżą w `/usr/share/faust`. Dołączone są skrypty `faust2*` (ponad sto).

## 2. Przepisy (sprawdzone)

Plik `efekt.dsp` – filtr dolnoprzepustowy drugiego rzędu i wzmocnienie 0,8:

```faust
import("stdfaust.lib");
process = _ : fi.lowpass(2, 800) : *(0.8);
```

```bash
faust -lang cpp efekt.dsp -o efekt.cpp        # kod C++ klasy dsp (4,8 kB)
faust -lang c efekt.dsp -o efekt.c            # kod C
faust -lang rust efekt.dsp -o efekt.rs        # kod Rust
faust -lang wasm efekt.dsp -o efekt.wasm      # moduł WebAssembly + efekt.json z opisem parametrów
faust -json efekt.dsp > /dev/null             # opis JSON (wejścia, wyjścia, suwaki) w pliku efekt.dsp.json
faust -svg efekt.dsp -o /dev/null             # schemat blokowy w katalogu efekt-svg/
```

Próba wartości próbek generatora (skrypt `faust2plot` buduje program z `g++`, bez dodatkowych bibliotek):

```bash
cat > sinus.dsp <<'X'
import("stdfaust.lib");
process = os.osc(440) * 0.3;
X
faust2plot sinus.dsp && ./sinus -n 6     # wypisuje 6 próbek w formacie Octave: 0; 0.0187694114; 0.0374938175; …
```

`faust2plot` działa tylko dla programu bez wejść (`no inputs allowed` przy efekcie, który je ma – dla efektu
sprawdza się kod C++ albo generator jak wyżej). Wynik jest w katalogu bieżącym, więc pracuj w katalogu projektu.

## 3. Co nie działa na tym serwerze

- `faust2sndfile` – kończy się błędem konsolidacji `cannot find -lmp3lame`.
- `faust2lv2` – `faust include files not found` (brak nagłówków Faust dla skryptu).
- `faust2ladspa` – błąd kompilacji z powodu brakującego nagłówka LADSPA.
- `faust2wasm` – nie zadziałał w próbie (`failed to execute process`); moduł WebAssembly powstaje poleceniem `faust -lang wasm`.

Gotowy kod C++ z `faust -lang cpp` można włączyć do własnego projektu (np. wtyczki albo programu z
biblioteką dźwiękową), pisząc architekturę samodzielnie.

## 4. Pułapki

- **`-o` z kodem wyjścia 0 nie dowodzi poprawnego dźwięku** – kompilator sprawdza składnię, nie brzmienie.
  Wartości próbek sprawdza `faust2plot` albo własny program z kodu C++.
- **Biblioteki są w przestrzeniach nazw** (`fi.` filtry, `os.` oscylatory, `re.` pogłosy, `ba.` podstawy):
  po `import("stdfaust.lib")` piszesz `fi.lowpass(2, 800)`, nie `lowpass`.
- **Pliki wynikowe** trafiają do katalogu bieżącego lub wskazanego `-o`; nie zapisuj w `~`.

## 5. Próba polecenia

`faust --version 2>&1 | grep -q 'FAUST Version'` – kod 0.
