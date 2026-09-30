---
name: scsynth
description: >-
  scsynth 3.13 – serwer syntezy dźwięku SuperCollider na serwerze Danaco. W trybie bez czasu rzeczywistego (-N)
  renderuje partyturę OSC do pliku WAV albo AIFF bez karty dźwiękowej i bez okna. Użyj, gdy pada: syntezator
  programowy w skrypcie, dźwięk z partytury OSC, renderowanie syntezy do pliku, SuperCollider, synthdef. Na
  serwerze nie ma języka sclang, więc definicję syntezatora trzeba zapisać bajtowo (gotowy skrypt w references).
  Do gotowych efektów na pliku – lv2apply i sox; do muzyki z opisu – acestep-cpp i audiocpp; do języka DSP –
  faust.
license: SuperCollider – GNU GPL v3; wyrenderowany dźwięk nie podlega licencji programu.
---

# scsynth – synteza dźwięku z partytury OSC

## 1. Co jest na serwerze

Jest tylko serwer syntezy `scsynth` (polecenie w `/danaco/programy/bin`, `scsynth -v` daje `scsynth 3.13.0`).
Nie ma `sclang` ani edytora, więc definicje syntezatorów (`.scsyndef`) trzeba przygotować samemu.
Tryb bez czasu rzeczywistego składa dźwięk z pliku partytury i nie potrzebuje serwera JACK ani karty dźwiękowej.

## 2. Renderowanie partytury

```bash
scsynth -D 0 -N partytura.osc _ wynik.wav 48000 WAV int16 -o 2
```

Argumenty po `-N`: plik partytury, plik wejściowy (`_` oznacza brak), plik wyjściowy, częstotliwość, format
nagłówka (`WAV`, `AIFF`), format próbki (`int16`, `float`, sprawdzone). `-o 2` ustawia dwa kanały wyjścia,
`-D 0` nie wczytuje syntezatorów z katalogu użytkownika (bez tego pojawia się komunikat
`open directory failed …/.local/share/SuperCollider/synthdefs`, nieszkodliwy). Długość pliku wynikowego
to czas ostatniego pakietu w partyturze.

Partytura to ciąg pakietów OSC: przed każdym stoi 32-bitowa długość, a pakiet ma znacznik czasu w sekundach.
Typowa kolejność: `/d_recv` (definicja syntezatora jako blob), potem `/s_new` (nuta), `/n_free` (koniec nuty)
i na końcu dowolny pakiet z czasem zamykającym plik (np. `/c_set 0 0.0`).

## 3. Gotowy skrypt: synthdef i partytura bez sclang

`references/partytura-nrt.py` buduje definicję `sinus` (sinus o parametrze `freq`, głośność 0,2) w formacie
SCgf v2 i trzy nuty (440, 550, 660 Hz po pół sekundy), a wynik zapisuje w pliku podanym jako argument (domyślnie `partytura.osc` w bieżącym katalogu):

```bash
python3 /danaco/programy/katalog/skille/scsynth/references/partytura-nrt.py partytura.osc
scsynth -D 0 -N partytura.osc _ wynik.wav 48000 WAV int16 -o 2
sox wynik.wav -n stat        # Maximum amplitude: 0.199982
```

Próba: powstaje plik stereo 48 kHz, 16 bitów, 1,6 s, o szczytowej amplitudzie 0,2. W skrypcie widać układ
formatu: w wersji 2 liczby stałych, parametrów, wtyczek UGen i wejść są 32-bitowe (`>i`), a numer źródła
wejścia to `-1` dla stałej. Kolejne UGeny dopisuje się funkcją `ug(nazwa, tryb, wejścia, liczba_wyjść, indeks)`;
tryb `2` to audio, `1` sterowanie; `BinaryOpUGen` z indeksem `2` mnoży.

## 4. Pułapki

- **Cisza w wyniku** oznacza zwykle błąd w bajtach definicji: `/s_new` znajdzie definicję, a wtyczki dostaną
  złe wejścia. Nagłówek wersji 2 z 16-bitowymi liczbami zamiast 32-bitowych daje właśnie ciszę bez żadnego komunikatu (tak wyglądała pierwsza, błędna wersja skryptu).
  Zawsze sprawdzaj `sox wynik.wav -n stat` (amplituda większa od zera).
- **`SynthDef … not found`** w wyjściu: nazwa w `/s_new` różni się od nazwy w definicji albo `/d_recv` nie wszedł
  do partytury przed nutą.
- **Czas ostatniego pakietu** decyduje o długości pliku; nuta zwolniona przez `/n_free` przed nim kończy się w
  ciszy do końca partytury.
- **Pliki** zapisuj w katalogu projektu albo w `$TMPDIR`, nie w `~`.
- Tryb czasu rzeczywistego (`scsynth -u PORT`) wymaga serwera JACK; bez karty dźwiękowej: `jackd -d dummy`.

## 5. Próba polecenia

`scsynth -v 2>&1 | grep -q 'scsynth 3'` – kod 0.
