---
name: austin
description: >-
  austin 4.0.0 — zewnętrzny profiler próbkujący CPython (bez zmian w kodzie, znikomy wpływ na
  program): czas zegarowy, tylko CPU (-c), pamięć (-m), procesy potomne (-C), ograniczenie czasu
  (-x), gęste próbkowanie do 100 µs. Wynik w binarnym formacie MOJO — do odczytu potrzebne narzędzia
  austin-python (mojo2austin, austin2speedscope, austin2pprof), których nie ma w środowisku; przepis
  instalacji w $TMPDIR przez uv jest w skillu. Na tym serwerze NIE podłączy się do działającego
  procesu (-p, -w — brak uprawnień ptrace), tylko uruchamia program sam. Czytelne drzewo bez
  narzędzi — pyinstrument.
---

# austin — zewnętrzny profiler próbkujący Pythona

## 1. Do czego służy i kiedy sięgać

austin to mała binarka w C, która **z zewnątrz** czyta pamięć procesu Pythona i co zadany odstęp
(domyślnie 100 µs) zapisuje stosy wszystkich wątków. Program profilowany nie jest instrumentowany —
nie wie, że jest mierzony — więc narzut jest bardzo mały, a wynik obejmuje także procesy potomne
(`-C`), zużycie pamięci (`-m`) i odfiltrowanie czekania (`-c`).

Na skrypcie próbnym (60 000 rekordów, SHA-256 z `json.dumps`, 0,3 s czekania) austin zebrał 2 797
próbek w 0,58 s (średnio 4,83 kHz, 0,89% błędnych próbek), a po konwersji do tekstu najcięższe miejsca
to: `czekaj_na_api:13` 300 061 µs, `JSONEncoder.iterencode` 83 681 µs, `podpis:10` 38 620 µs,
`re.sub` 30 176 µs — te same wnioski co z pyinstrument, ale z dokładnością do linii.

Kiedy sięgać:
- trzeba profilu z **numerami linii** i z bardzo gęstym próbkowaniem;
- program uruchamia **podprocesy** (multiprocessing, pule procesów) — `-C` obejmuje je wszystkie;
- potrzebny profil **pamięci** (przyrosty/spadki na liniach) albo **samego CPU** bez czekania;
- chcesz przenieść profil do speedscope, pprof lub wykresu płomieniowego.

### Ograniczenia na tym serwerze (sprawdzone)

| Funkcja | Wynik | Powód |
|---|---|---|
| `austin -p PID` (podłączenie do działającego procesu) | `🔒 Insufficient permissions. Austin requires the use of sudo on Linux in order to attach to a running Python process. Alternatively, you need to grant the Austin binary the CAP_SYS_PTRACE capability.` | jądro: `kernel.yama.ptrace_scope = 1` — śledzić można tylko własne procesy potomne |
| `austin -w PID` (zrzut stosów) | to samo | jw. |
| `austin python3 skrypt.py` (uruchomienie przez austin) | działa | proces jest potomkiem austina |
| `py-spy dump --pid PID` (dla porównania) | `Permission Denied: Try running again with elevated permissions` | ten sam powód |

Wpis w rejestrze obiecuje „podłączenie do działającego procesu (-p PID)” — **na tym serwerze nie
działa bez uprawnień roota**. Nie próbuj `sudo`; uruchamiaj program pod austinem od początku.

### Czym różni się od podobnych narzędzi na serwerze

| Narzędzie | Różnica | Kiedy wybrać |
|---|---|---|
| `austin` | zewnętrzny, linie, pamięć, CPU, potomne, MOJO + narzędzia konwersji | profile precyzyjne, wieloprocesowe, pamięć na liniach |
| `pyinstrument` | działa w procesie, od razu czytelne drzewo, HTML, bez dodatkowych narzędzi | pierwsze „dlaczego wolno” |
| `py-spy` | zewnętrzny jak austin, wykresy SVG, `top`; tu też bez podłączania | gdy wolisz gotowy wykres płomieniowy |
| `scalene` | CPU/pamięć/GPU na liniach, rozróżnia Python/C | kod z numpy/pandas |
| `memray` | szczegółowe alokacje, wycieki | problemy z pamięcią |
| `cProfile` | deterministyczny, duży narzut | liczba wywołań |

### Współpraca z `bramka`

`bramka` nie profiluje. austin przydaje się przy wolnych testach wieloprocesowych (pytest z `-n`,
`bramka` używa xdist przy dłuższych przebiegach): `austin -C -o … python -m pytest …` obejmie
procesy robocze xdist. Zwykle jednak wystarczy `pyinstrument` na pojedynczym wolnym teście.

## 2. Instalacja i ścieżki na serwerze

| Element | Wartość |
|---|---|
| Polecenie | `austin` → nakładka `/danaco/programy/bin/austin` → `/danaco/programy/kod/narzedzia/python-analiza-kodu/srodowisko/bin/austin` (binarka ELF, pakiet `austin-dist` 4.0.0) |
| Wersja | `austin 4.0.0` |
| Wariant | `austinp` w tym samym katalogu (poza `PATH`; ta sama składnia, próbkowanie z ramkami natywnymi) |
| Rejestr | `/danaco/programy/katalog/rejestr/kod.json`, wpis `"polecenie": "austin"`, wywołanie `austin -o $TMPDIR/austin.txt python skrypt.py` |
| Narzędzia do odczytu | **brak** w środowisku (`austin-python` nie jest zainstalowany) — przepis 1 |

Uwaga: nazwa pliku z rejestru (`austin.txt`) jest myląca — w wersji 4 zapis `-o` to **binarny format
MOJO** (nagłówek `MOJ`, sprawdzone `od -c`), nie tekst.

## 3. Pliki tymczasowe i cache

- Pliki próbek (`-o`) zapisuj do `$TMPDIR` = `/danaco/cache/konta/$USER/tmp` — mają od setek KB do
  wielu MB przy długich przebiegach.
- Narzędzia konwersji instaluj w środowisku tymczasowym `uv` w `$TMPDIR` (0,5 s z cache `UV_CACHE_DIR`,
  przepis 1) — nie w środowiskach serwera (tylko do odczytu).
- austin nie ma własnego cache.

## 4. Pełny przegląd opcji

| Opcja | Znaczenie |
|---|---|
| `austin [opcje] polecenie argumenty` | uruchamia program i próbkuje go (jedyny tryb działający tu) |
| `-i, --interval=n` | odstęp próbkowania w µs (domyślnie 100); jednostki `s`, `ms`, `us` |
| `-c, --cpu` | tylko stosy na CPU (bez czekania) |
| `-m, --memory` | profil pamięci (wartości w bajtach) |
| `-f, --full` | pełny zestaw: czas, przyrost i spadek pamięci |
| `-g, --gc` | stan odśmiecacza |
| `-C, --children` | także procesy potomne |
| `-x, --exposure=n` | próbkuj tylko n sekund, potem zakończ |
| `-t, --timeout=n` | czas oczekiwania na start Pythona (domyślnie 3000 ms) |
| `-o, --output=PLIK` | zapis próbek (MOJO); bez `-o` na stdout |
| `-P, --pipe` | tryb potoku (bez ekranu powitalnego, dane na stdout) |
| `-p, --pid=PID`, `-w, --where=PID` | podłączenie / zrzut stosów — **niedostępne tu** (sekcja 1) |
| `-V`, `-?`, `--usage` | wersja, pomoc |

Po zakończeniu austin wypisuje na stderr statystyki: `Total duration`, `Average sampling rate`,
`Error rate` (próbki nieudane — przy niskim odsetku bez znaczenia).

## 5. Format MOJO i narzędzia `austin-python`

Z pakietu `austin-python` (2.3.0, instalacja w przepisie 1):

| Narzędzie | Działanie (sprawdzone) |
|---|---|
| `mojo2austin wej.mojo wyj.txt` | MOJO → tekst „collapsed stacks”: nagłówki `# austin: 4.0.0`, `# interval: 100`, `# mode: wall`, potem wiersze `P<pid>;T<wątek>;plik:funkcja:linia;… wartość` (wartość w µs lub bajtach) — 2 806 linii dla skryptu próbnego |
| `austin2speedscope wej.txt wyj.json` | tekst → speedscope (88 KB) — **wejście tekstowe**, nie MOJO (MOJO daje `UnicodeDecodeError`) |
| `austin2pprof wej.txt wyj.pprof` | tekst → pprof (94 KB) dla `go tool pprof`, Pyroscope itp. |
| `austin-compress wej.txt wyj.txt` | łączy identyczne stosy: 2 806 → 120 linii |
| `mojo-compress`, `mojodbg`, `austinp-resolve` | kompresja MOJO, podgląd surowy, rozwiązywanie symboli natywnych |

## 6. Przepisy krok po kroku (sprawdzone 29.09.2026)

### Przepis 1. Narzędzia do odczytu wyników (jednorazowo, w `$TMPDIR`)
```bash
. /etc/profile.d/51-danaco-cache.sh
V="$TMPDIR/venv-austin"
uv venv -q --python /danaco/programy/kod/python/srodowiska/narzedzia/bin/python "$V"
uv pip install -q --python "$V/bin/python" austin-python
ls "$V/bin" | grep -E 'mojo|austin'
# austin-compress austin-diff austin2pprof austin2speedscope austinp-resolve mojo-compress mojo2austin mojodbg
```
Wymaga sieci (PyPI); ~0,5 s przy ciepłym cache uv. `$TMPDIR` jest sprzątany po 2 dniach — przy częstym
użyciu środowisko trzymaj w katalogu projektu (`.venv-austin`, w `.gitignore`).

### Przepis 2. Profil czasu zegarowego i najcięższe linie
```bash
austin -o "$TMPDIR/pi/austin.mojo" python3 raport.py
# … Total duration 0.58s, Average sampling rate 4.83 kHz, Error rate 25/2797 (0.89%)
"$V/bin/mojo2austin" "$TMPDIR/pi/austin.mojo" "$TMPDIR/pi/austin.txt"
lisc() { grep -v '^#' "$1" | grep -v '^$' | awk '{n=$NF; $NF=""; split($0,a,";"); leaf=a[length(a)]; sub(/^.*\//,"",leaf); t[leaf]+=n} END{for(k in t) print t[k], k}' | sort -rn | head -${2:-6}; }
lisc "$TMPDIR/pi/austin.txt"
# 300061 raport.py:czekaj_na_api:13
#  83681 encoder.py:JSONEncoder.iterencode:263
#  38620 raport.py:podpis:10
#  30176 __init__.py:sub:208
```
Funkcja `lisc` sumuje czas **ostatniej ramki** (liścia) — odpowiednik widoku „self” — z nazwą pliku,
funkcji i linii. Wartości to mikrosekundy (tryb `wall`).

### Przepis 3. Tylko CPU — czekanie znika
```bash
austin -c -o c.mojo python3 raport.py && "$V/bin/mojo2austin" c.mojo c.txt
head -3 c.txt | tail -1        # # mode: cpu
lisc c.txt 4
# 60658 encoder.py:JSONEncoder.iterencode:263
# 22117 __init__.py:sub:208
# 20243 raport.py:podpis:10
# 20058 __init__.py:dumps:242           ← czekaj_na_api (sleep) nie występuje
```
Porównanie `wall` i `cpu` odpowiada na pytanie, czy optymalizować obliczenia, czy czekanie (sieć, dysk).

### Przepis 4. Profil pamięci
```bash
austin -m -o m.mojo python3 raport.py && "$V/bin/mojo2austin" m.mojo m.txt
sed -n 3p m.txt                 # # mode: memory
lisc m.txt 3
# 20021248 raport.py:wczytaj:4                 ← ~20 MB na budowę listy słowników
#  3465216 encoder.py:JSONEncoder.iterencode:263
#  3026944 <frozen importlib._bootstrap>:_call_with_frames_removed:488
```
Wartości w bajtach przyrostu pamięci przypisane liniom. `-f` daje osobno przyrosty i spadki; do
wycieków i szczegółów alokacji — `memray`.

### Przepis 5. Programy wieloprocesowe
```python
# mp.py
from multiprocessing import Pool
def praca(n): return sum(i * i for i in range(n))
if __name__ == "__main__":
    with Pool(3) as p: print(sum(p.map(praca, [2_000_000] * 6)))
```
```bash
austin -C -o mp.mojo python3 mp.py && "$V/bin/mojo2austin" mp.mojo mp.txt
grep -v '^#' mp.txt | cut -d';' -f1 | sort | uniq -c | sort -rn
#   2960 P1778172        ← proces nadrzędny
#    231 P1778176        ← trzy procesy robocze puli
#    231 P1778174
#    230 P1778175
```
Bez `-C` zobaczysz tylko proces nadrzędny czekający na wyniki — praca robotników byłaby niewidoczna.

### Przepis 6. Długie programy — ograniczenie czasu
```bash
austin -x 1 -o x.mojo python3 -c "import time
while True: sum(range(10000))"
echo $?          # 254 — austin zakończył próbkowanie po 1 s
"$V/bin/mojo2austin" x.mojo x.txt && lisc x.txt 2     # 989049 <string>:<module>:2
```
`-x` pozwala próbkować wycinek działania usługi uruchomionej pod austinem (np. pierwszą minutę pod
obciążeniem z `locust`), bez gromadzenia gigabajtów próbek.

### Przepis 7. Speedscope i pprof
```bash
"$V/bin/austin2speedscope" "$TMPDIR/pi/austin.txt" "$TMPDIR/pi/austin.speedscope.json"   # 88 KB
"$V/bin/austin2pprof" "$TMPDIR/pi/austin.txt" "$TMPDIR/pi/austin.pprof"                   # 94 KB
go tool pprof -top "$TMPDIR/pi/austin.pprof" | head      # Go jest na serwerze
```
Konwertery przyjmują **tekst** z `mojo2austin`; podanie pliku MOJO kończy się `UnicodeDecodeError:
'utf-8' codec can't decode byte 0x9b`. Speedscope otwórz w przeglądarce (plik lokalny, bez wysyłania).

### Przepis 8. Mniejsze pliki do archiwum i porównań
```bash
"$V/bin/austin-compress" austin.txt skompr.txt
wc -l austin.txt skompr.txt       # 2806 → 120
```
Skompresowany plik łączy identyczne stosy — nadaje się do trzymania w zgłoszeniu i do porównań
ręcznych (`diff` po `sort`). Narzędzie `austin-diff` z tej wersji zakończyło się `AssertionError` na
plikach próbnych — porównuj wyniki funkcją `lisc` z przepisu 2.

### Przepis 9. Porównanie przed i po zmianie
```bash
austin -o przed.mojo python3 raport.py    && "$V/bin/mojo2austin" przed.mojo przed.txt
austin -o po.mojo    python3 raport_po.py && "$V/bin/mojo2austin" po.mojo po.txt
# suma czasu na „funkcja:linia” (bez nazwy pliku), rozdzielana tabulatorem — odporna na spacje w nazwach ramek
liscf() { grep -v '^#' "$1" | grep -v '^$' | awk '{n=$NF; $NF=""; sub(/ $/,""); k=split($0,a,";"); leaf=a[k];
  sub(/^.*\//,"",leaf); sub(/^[^:]*:/,"",leaf); t[leaf]+=n} END{for(x in t) printf "%s\t%d\n", x, t[x]}' | sort -t$'\t' -k1,1; }
join -t$'\t' <(liscf przed.txt) <(liscf po.txt) | sort -t$'\t' -k2,2 -rn | head -5 | awk -F'\t' '{printf "%-35s %8d -> %8d\n", $1, $2, $3}'
# czekaj_na_api:13                      300061 ->   300098
# podpis:10                              38620 ->    41982
# wczytaj:4                              16900 ->    12738
# main:18                                 9198 ->     2247
```
Sprawdzone na skrypcie przed i po optymalizacji: czas liści `podpis:10` prawie się nie zmienił, bo
zniknął za to cały koszt `JSONEncoder.iterencode` (osobna ramka, której w drugim profilu nie ma — nie
pojawia się w złączeniu). Porównując, patrz więc i na złączenie, i na listy `lisc` obu profili.
Nie dziel wierszy na spacjach: nazwy ramek w rodzaju `<frozen importlib._bootstrap>` zawierają spacje
i rozbijają pola — dlatego funkcja używa tabulatora jako separatora.

### Przepis 10. Gęstość próbkowania
```bash
austin -i 50us -o g.mojo python3 raport.py     # gęściej: więcej próbek, większe pliki
austin -i 10ms -o r.mojo python3 dlugie_zadanie.py   # rzadziej: zadania wielogodzinne
```
Domyślne 100 µs daje tysiące próbek na sekundę (4,8 kHz w próbie). Dla zadań trwających godziny
zwiększ odstęp, inaczej plik próbek rośnie o setki MB.

### Przepis 11. Testy pod austinem
```bash
austin -C -o testy.mojo python3 -m pytest -q -n 4 tests/     # z procesami roboczymi xdist
```
Wymaga, by `python3` w `PATH` miał pytest (środowisko `python-narzedzia` po `sciezki.sh`). Wynik łączy
proces główny i robocze (identyfikatory `P…` w tekście).

## 6a. Jak czytać tekst „collapsed stacks”

Jeden wiersz = jeden unikalny stos i łączna wartość (µs w trybie `wall`/`cpu`, bajty w `memory`):
```
P1727515;T0:1727515;raport.py:<module>:24;raport.py:main:19;raport.py:podpis:10 152
```
- `P1727515` — PID procesu (przy `-C` różne procesy mają różne `P…`);
- `T0:1727515` — wątek;
- dalej ramki od najbardziej zewnętrznej do najgłębszej: `plik:funkcja:linia` — tu wywołanie
  `podpis` z linii 19 funkcji `main`, a sam czas zmierzono w linii 10 funkcji `podpis`;
- `152` — czas (µs) spędzony dokładnie w tym stosie.

W skrypcie próbnym plik ma 2 797 takich wierszy, najgłębszy stos — 36 poziomów (importy biblioteki
standardowej). Suma wartości dla wierszy zaczynających się od `P…;T…;raport.py:<module>` to czas
całego programu; suma dla ostatniej ramki (funkcja `lisc` z przepisu 2) — czas „własny” funkcji.
Nagłówki `#` opisują przebieg: wersję, `interval`, `mode` (`wall`, `cpu`, `memory`, `full`), `gc: on`
(przy `-g`), wersję Pythona.

### Przepis 12. Tryby dodatkowe i ich ograniczenia
```bash
austin -f -o f.mojo python3 raport.py && "$V/bin/mojo2austin" f.mojo f.txt && sed -n 3p f.txt   # # mode: full
austin -g -o gc.mojo python3 raport.py && "$V/bin/mojo2austin" gc.mojo gc.txt && head -4 gc.txt # … # gc: on
PYTHONPATH=…/dane/lib/python3.13/site-packages /danaco/programy/kod/narzedzia/python-analiza-kodu/srodowisko/bin/austinp -o n.mojo python3 np.py
"$V/bin/mojo2austin" n.mojo n.txt
# austin.format.mojo.MojoParseError: Invalid byte sequence at offset 16387 (last read: 1)
```
Tryby `-f` (czas + przyrost + spadek pamięci) i `-g` (stan odśmiecacza w nagłówku i próbkach) działają,
ale ich wynik jest trudniejszy w obróbce — do pamięci zwykle wystarcza `-m`. `austinp` (ramki natywne,
np. wnętrze numpy) zapisał plik, którego `mojo2austin` 2.3.0 **nie odczytał** — do rozbicia czasu na kod
C użyj `scalene` albo `py-spy record --native`.

### Przepis 13. To samo przez py-spy (bez dodatkowych narzędzi)
```bash
py-spy record -o "$TMPDIR/pi/pyspy.svg" -- python3 raport.py
# py-spy> Stopped sampling because process exited
# py-spy> Wrote flamegraph data to '…/pyspy.svg'. Samples: 17 Errors: 0
py-spy record -f raw -o "$TMPDIR/pi/pyspy.txt" -- python3 raport.py
# <module> (raport.py:24);main (raport.py:19);podpis (raport.py:10);dumps (json/__init__.py:242);… 
```
py-spy 0.4.2 w trybie uruchamiania działa tu bez uprawnień (jak austin) i od razu daje wykres
płomieniowy SVG (21 KB) albo tekst w formacie „collapsed”. Domyślnie próbkuje 100 razy na sekundę
(17 próbek na 0,5 s programu) — austin przy 100 µs zebrał ok. 2 800. Do krótkich programów i
szczegółu linii — austin z `-i`; do szybkiego obrazka — py-spy (`-r 1000` zagęszcza, `--native` dodaje
ramki C).

### Przepis 14. Potok bez pliku pośredniego
```bash
austin -P python3 raport.py 2>/dev/null | "$V/bin/mojo2austin" /dev/stdin potok.txt
wc -l < potok.txt       # 3324
head -1 potok.txt       # # austin: 4.0.0
```
`-P` wyłącza ekran powitalny i statystyki na wyjściu, a dane MOJO płyną wprost do konwertera — wygodne w
skryptach, które od razu liczą najcięższe linie (`lisc potok.txt`). Sprawdzone: w trybie `-P`
standardowe wyjście programu profilowanego **nie** trafia do strumienia (tekst `HALO` z `print` nie
pojawił się ani w danych, ani na ekranie), a jego stderr przechodzi normalnie (`BLAD`). Jeśli wynik
programu jest potrzebny, używaj `-o PLIK` — wtedy `print` programu działa jak zwykle.

## 7. Integracja z innymi programami serwera

- **`pyinstrument`** — czytelne drzewo bez dodatkowych narzędzi; austin — linie, pamięć, potomne.
- **`uv`** — środowisko z `austin-python` (przepis 1).
- **`go tool pprof`** — analiza pliku pprof (przepis 7).
- **`locust`**, **`k6`** — obciążenie usługi uruchomionej pod `austin -x` (przepis 6).
- **`memray`**, **`scalene`** — pamięć i rozbicie Python/C w szczegółach.
- **`hyperfine`** — liczby do raportu po optymalizacji.

## 8. Wydajność i narzut

- Narzut dla profilowanego programu: skrypt próbny 0,58 s pod austinem wobec 0,54 s bez profilera.
- Próbkowanie 100 µs: ~5 tys. próbek/s; plik MOJO dla 0,6 s — kilkadziesiąt KB, tekst po konwersji
  2 806 linii. Dla długich przebiegów: `-i` większy, `-x`, `austin-compress`.
- `Error rate` poniżej kilku procent jest normalny (próbki pobrane w trakcie zmiany stosu).

## 9. Typowe błędy: objaw → przyczyna → naprawa

| Objaw | Przyczyna | Naprawa |
|---|---|---|
| `🔒 Insufficient permissions … sudo … CAP_SYS_PTRACE` | `-p`/`-w` na procesie, który nie jest potomkiem (ptrace_scope=1) | uruchom program przez `austin …`; nie używaj sudo |
| Plik `-o` „nieczytelny”, zaczyna się od `MOJ` | format binarny MOJO | `mojo2austin` (przepis 1) |
| `UnicodeDecodeError … 0x9b` w konwerterze | podany plik MOJO zamiast tekstu | najpierw `mojo2austin` |
| W profilu tylko czekanie na pulę procesów | brak `-C` | `austin -C` |
| Kod wyjścia 254 | koniec po `-x` | oczekiwane przy ograniczeniu czasu |
| Ogromne pliki próbek | długi program, gęste próbkowanie | `-i 10ms`, `-x`, kompresja |
| `ModuleNotFoundError` w profilowanym programie | austin uruchamia wskazany interpreter | podaj właściwy `python` (np. `python-narzedzia`, `…/srodowisko/bin/python`) |
| `austin-diff` kończy się `AssertionError` | błąd narzędzia na tych danych | porównanie przez `lisc` + `join` (przepis 9) |
| `MojoParseError: Invalid byte sequence` przy `mojo2austin` | plik z `austinp` (ramki natywne) | `scalene` lub `py-spy record --native` dla kodu C |

## 10. Checklista

- [ ] Program uruchamiany przez austin (podłączanie niedostępne).
- [ ] Właściwy interpreter w poleceniu (środowisko z bibliotekami programu).
- [ ] Próbki w `$TMPDIR`; `mojo2austin` przed analizą.
- [ ] Porównane tryby `wall` i `-c`, przy pamięci `-m`.
- [ ] Wieloprocesowe — `-C`; długie — `-x` i większy `-i`.
- [ ] Wynik potwierdzony pomiarem całości (`hyperfine`) po zmianie.
- [ ] Przy `-P` pamiętam, że stdout programu nie jest widoczny; gdy potrzebny — `-o PLIK`.
- [ ] Do ramek natywnych (C, numpy) — `scalene` lub `py-spy --native`, nie `austinp` (wynik nieczytelny dla `mojo2austin`).

## 11. Ścieżka nauki

1. **Start:** przepisy 1 i 2 — narzędzia, konwersja, najcięższe linie.
2. **Tryby:** przepisy 3 i 4 — CPU i pamięć.
3. **Procesy:** przepis 5 — potomne; przepis 11 — testy.
4. **Długie przebiegi:** przepisy 6 i 10 — ekspozycja, gęstość.
5. **Wizualizacja:** przepis 7 — speedscope, pprof.
6. **Zaawansowane:** przepisy 8 i 9 — kompresja i porównania, `austinp` z ramkami natywnymi,
   połączenie z testami obciążeniowymi.

## 12. Licencja

austin — licencja **GPL-3.0**; austin-python — GPL-3.0. Użycie do profilowania nie nakłada obowiązków
na profilowany kod.
