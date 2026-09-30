---
name: profilowanie-aplikacji
description: Cztery profilery wydajności do różnych języków i warstw — `heaptrack` (wycieki i szczyty pamięci C/C++ ze stosem alokacji), `memray` (zużycie pamięci Pythona linia po linii, wykres płomieniowy), `asprof`/async-profiler (profil CPU, alokacji i blokad JVM) oraz `samply` (profiler próbkujący dla programów natywnych — niedziałający w tej piaskownicy, z udokumentowanym zamiennikiem). Sięgaj po ten skill przy „znajdź wyciek pamięci w tym programie C”, „sprawdź co zużywa najwięcej pamięci w tym skrypcie Pythona”, „zrób profil CPU tej aplikacji Javy”, „dlaczego ten proces zużywa tyle RAM-u”, „profiluj natywny program bez rekompilacji”, „która funkcja trzyma najwięcej pamięci”, „znajdź rywalizację o blokadę w wielowątkowym kodzie Javy”.
---

# profilowanie-aplikacji — heaptrack, memray, asprof, samply

## 1. Do czego służą i kiedy sięgać

Cztery niezależne profilery, każdy dla innej warstwy stosu technologicznego. Nie zastępują się
nawzajem — dobór zależy wyłącznie od języka/środowiska profilowanego programu.

| Narzędzie | Profiluje | Język/środowisko celu | Status w tej piaskownicy |
|---|---|---|---|
| `heaptrack` | pamięć sterty (alokacje, wycieki, szczyty) | C/C++ (i inne binarne z `malloc`/`free`) | **działa w pełni** dla świeżo uruchamianych programów |
| `memray` | pamięć (szczyt, alokacje ze stosem wywołań) | Python (CPython) | **działa w pełni** |
| `asprof` (async-profiler) | CPU, alokacje, blokady, pamięć natywna | JVM (Java/Kotlin/Scala) | **działa w pełni**, w tym dołączanie do już działającego procesu |
| `samply` | CPU (próbkowanie sprzętowe) | dowolny program natywny | **nie działa** — piaskownica blokuje liczniki sprzętowe (sekcja 2), zamiennik: `gprof` |

### heaptrack — kiedy sięgać

Program C/C++ zużywa za dużo pamięci, rośnie w czasie (wyciek) albo trzeba wiedzieć, które
wywołanie odpowiada za szczyt zużycia. `heaptrack` przechwytuje każde wywołanie
`malloc`/`calloc`/`realloc`/`free`/`new`/`delete` przez `LD_PRELOAD`, zapisuje stos wywołań przy
każdej alokacji i pozwala potem policzyć: ile zostało niezwolnione (wyciek), gdzie był szczyt, które
miejsce w kodzie alokuje najczęściej. **Kiedy NIE używać:** program bez dostępu do symboli debugowania
(skompilowany bez `-g`) da czytelny wynik tylko częściowo (adresy zamiast nazw funkcji) — dokompiluj
z `-g`, `heaptrack` tego nie wymaga bezwzględnie, ale bez tego traci największą wartość. Do wykrywania
naruszeń pamięci (przepełnienia bufora, use-after-free), a nie samego rozmiaru/wycieku, użyj
`valgrind --tool=memcheck` albo `-fsanitize=address` (skille `sledzenie-i-profilowanie`,
`narzedzia-c-cpp`) — `heaptrack` nie wykrywa błędnego dostępu, tylko rozliczenie alokacji.

### memray — kiedy sięgać

Skrypt/serwis Pythona zużywa za dużo RAM-u albo trzeba ustalić, która linia/funkcja trzyma najwięcej
obiektów. `memray` śledzi alokacje na poziomie CPythona (i opcjonalnie natywne, `--native`) z pełnym
stosem wywołań aż do linii kodu źródłowego. **Kiedy NIE używać:** profil CPU (czas, nie pamięć) → `py-spy`
(skill `python-kod`) albo `scalene` (skill `profilery-wydajnosci`) — `memray` mierzy wyłącznie pamięć.
Do prostego pomiaru szczytu RSS całego procesu bez szczegółów, `/usr/bin/time -v` wystarczy i jest
tańsze (patrz `sledzenie-i-profilowanie`).

### asprof (async-profiler) — kiedy sięgać

Aplikacja JVM (Java/Kotlin/Scala) działa wolno, alokuje za dużo albo wątki się blokują nawzajem.
`asprof` dołącza się do **już działającego** procesu JVM (bez restartu, bez przebudowy) i profiluje
CPU (`-e cpu`), zegar ścienny bez obciążania CPU (`-e itimer`), alokacje (`-e alloc`), rywalizację
o blokady (`-e lock`) albo pamięć natywną JVM (`-e nativemem`). **Kiedy NIE używać:** to wyłącznie
profiler JVM — kod natywny wywoływany przez JNI widać tylko częściowo (nazwy symboli bibliotek `.so`,
bez atrybucji do konkretnej linii C). Do analizy statycznej bajtkodu (nie wydajności w czasie
wykonania) użyj `javap`/`jdeps` (rejestr JDK).

### samply — kiedy sięgać (i dlaczego tu nie zadziała)

`samply` to próbkujący profiler CPU dla dowolnego programu natywnego (Rust, C/C++, Go — cokolwiek
skompilowanego), z wynikiem otwieranym w interfejsie Firefox Profiler. **W tej piaskownicy nie
nagrywa** — patrz krytyczna pułapka w sekcji 2 i przepisy 1–3. Gdy klient prosi o „profil CPU programu
natywnego bez rekompilacji”, uczciwa odpowiedź to: to konkretne narzędzie nie zadziała tu, ale `gprof`
(wymaga jednej rekompilacji z `-pg`) albo `valgrind --tool=callgrind` (zero rekompilacji, wolniejsze,
skill `sledzenie-i-profilowanie`, przepis 9) dają równoważną odpowiedź na pytanie „która funkcja zjada
czas CPU”.

## 2. Uruchamianie na serwerze Nexusa

Wersje potwierdzone na serwerze testowym (`<narzędzie> --version` / `-v`):

```
samply 0.13.1        /danaco/programy/bin/samply   (skrypt wywołuje /danaco/programy/kod/cargo-narzedzia-p2a/program/bin/samply)
heaptrack 1.5.0      /usr/bin/heaptrack              (pakiet systemowy, poza /danaco/programy)
Async-profiler 4.5   /danaco/programy/bin/asprof    (skrypt wywołuje /danaco/programy/kod/async-profiler/program/bin/asprof)
memray 1.20.0        /danaco/programy/bin/memray    (skrypt wywołuje /danaco/programy/kod/memray/srodowisko/bin/memray)
```

Wszystkie cztery polecenia są w `PATH` przez `/danaco/programy/bin` (poza `heaptrack`, pakiet
systemowy Ubuntu). `asprof` to skrypt powłoki, który sam ustawia `JAVA_HOME` na JDK 21
(`/danaco/programy/kod/java/jdk-21`) — nie trzeba tego robić ręcznie. `memray` to skrypt wskazujący
na własne środowisko wirtualne z dedykowanym CPythonem 3.13.15
(`/danaco/programy/kod/memray/srodowisko/bin/python`) — **profilowany skrypt nie musi** być
kompatybilny z jakąś inną domeną Pythona z rejestru, `memray run` uruchamia go tym własnym
interpreterem. Praca w pełni bezokienna, wyłącznie CPU, bez modeli/danych zewnętrznych.

**Ścieżki w tym dokumencie pochodzą z bezpośrednich testów na ns341156** (`which`, `find`,
`programy <nazwa>` na tym serwerze), nie z jakiejkolwiek innej kopii rejestru — katalogi domen
Pythona (`kod/`, `obraz/`, `dzwiek/`...) bywają reorganizowane, więc zawsze sprawdzaj
`programy -p <nazwa>` na serwerze docelowym, nie poleganiem na pamięci z innego zadania (próba
użycia nieaktualnej ścieżki kończy się zwykłym „No such file or directory”).

### Krytyczna pułapka nr 1 — `perf_event_paranoid=4` blokuje `samply` (i `perf`)

```
$ cat /proc/sys/kernel/perf_event_paranoid
4
$ samply record -- ./program
'/proc/sys/kernel/perf_event_paranoid' is currently set to 4.
In order for samply to work with a non-root user, this level needs
to be set to 1 or lower.
```
**Próg dokładny dla `samply` to `<= 1`**, nie `<= 3` — to ważne rozróżnienie: `rr` (skill
`narzedzia-c-cpp`) wymaga `<= 3` i też nie działa przy `4`, ale próg `samply` jest jeszcze
bardziej restrykcyjny. Obniżenie wymaga `sudo` (`echo 1 | sudo tee /proc/sys/kernel/perf_event_paranoid`)
— **poza uprawnieniami agenta**, nie próbuj obejść flagami wiersza poleceń (nie ma takiej flagi —
ograniczenie jest na poziomie jądra). `perf record` (pakiet systemowy, niezależny narzędzie) pada z
**tego samego powodu** z innym komunikatem („Failure to open event 'cpu/cycles/Pu' on PMU 'cpu'”) —
potwierdzone testem, patrz przepis 2. To oznacza: **żaden profiler oparty na próbkowaniu sprzętowym
(`perf_event_open`) nie zadziała w tej piaskownicy**, niezależnie od narzędzia, które go opakowuje
(dotyczy to też `flamegraph`/`cargo-flamegraph` z rejestru — potwierdzone w skillu
`sledzenie-i-profilowanie` — z tego samego powodu).

### Krytyczna pułapka nr 2 — `yama/ptrace_scope=1` blokuje dołączanie do CUDZEGO procesu (poza JVM)

```
$ cat /proc/sys/kernel/yama/ptrace_scope
1
$ heaptrack -p <PID_juz_dzialajacego_procesu>
Cannot runtime-attach, you need to set /proc/sys/kernel/yama/ptrace_scope to 0
$ memray attach <PID>
Failed to attach a debugger to the process.
You most likely do not have permission to trace the process.
```
Druga, niezależna restrykcja jądra (moduł Yama LSM): ogranicza `ptrace()` do procesów potomnych
wywołującego. Blokuje **dołączanie do już uruchomionego, obcego procesu** zarówno w
`heaptrack -p PID`, jak i `memray attach PID` — oba mechanizmy wstrzykują się przez ptrace/debugger
API. **`asprof` nie ma tego problemu**, bo JVM ma własny, niezależny od ptrace mechanizm dołączania
(HotSpot Dynamic Attach przez gniazdo Unix w `/tmp`, ten sam co `jcmd`/`jattach`) — dlatego w tej
piaskownicy **jedynym** z czterech narzędzi, które realnie dołącza się do już działającego procesu,
jest `asprof`. Dla `heaptrack`/`memray` jedyna droga to **uruchomienie programu od razu pod
profilerem** (`heaptrack ./program`, `memray run skrypt.py`) — co i tak jest normalnym, zalecanym
trybem pracy dla tych dwóch narzędzi.

### Krytyczna pułapka nr 3 — brak GUI, w tym `heaptrack_gui` **nie jest w ogóle zainstalowany**

`heaptrack_gui` to nie kwestia braku ekranu (którą rozwiązałby `xvfb-run -a`) — pakiet Ubuntu
zainstalowany na serwerze to wyłącznie `heaptrack` + `libheaptrack` (potwierdzone `dpkg -l`), bez
pakietu `heaptrack-gui`. Polecenie `heaptrack_gui` **nie istnieje na dysku** (`command not found`,
potwierdzone też pod `xvfb-run -a heaptrack_gui`). Cała analiza heaptracka w tej piaskownicy idzie
przez `heaptrack_print` (tekst) — patrz przepisy 4–8. Podobnie `memray tree` i `memray live` **nie są
prostym tekstem** — `tree` to interaktywny interfejs pełnoekranowy (biblioteka Textual), patrz
krytyczna pułapka nr 4 niżej.

### Krytyczna pułapka nr 4 — `memray tree` zawiesza się bez prawdziwego terminala

Potwierdzone bezpośrednim testem: `memray tree wynik.bin` uruchamia **interaktywną aplikację
pełnoekranową** (kody ANSI trybu alternatywnego ekranu, obsługa klawisza `q` do wyjścia) — bez
prawdziwego terminala (np. wywołanie przez potok, przez narzędzie agenta bez TTY) proces **nie kończy
się sam i zajmuje jeden rdzeń CPU w pętli odświeżania w nieskończoność**. W teście proces trzeba było
ręcznie zakończyć (`kill -9`) po kilku minutach przy 99,9% CPU; kontrolowane potwierdzenie przez
`timeout 5 memray tree wynik.bin < /dev/null` kończy się kodem **124** (timeout), nie zwykłym
zakończeniem. **Nie uruchamiaj `memray tree` w kontekście bezinteraktywnym (narzędzie `run_program`
agenta) — w piaskownicy z limitem czasu zjadałoby cały budżet `limit_s` bez żadnego użytecznego
wyniku.** Zamiast tego, do tego samego celu (widok drzewa alokacji) użyj `memray summary` albo
`memray stats` — obie dają statyczny, w pełni tekstowy wynik bez TTY (przepisy 16–17).

## 3. Przegląd opcji istotnych w praktyce

### heaptrack / heaptrack_print

| Polecenie/flaga | Działanie |
|---|---|
| `heaptrack <program> [argumenty]` | uruchamia program pod profilerem, zapisuje `heaptrack.<program>.<PID>.zst` w katalogu bieżącym |
| `heaptrack -o <nazwa>` | własna nazwa pliku wyjściowego (rozszerzenie `.zst` dodawane automatycznie) |
| `heaptrack -p <PID>` | dołączenie do działającego procesu — **niedziałające w tej piaskownicy** (pułapka nr 2) |
| `heaptrack --analyze <plik.zst>` | wygodny skrót: normalnie próbowałby otworzyć `heaptrack_gui`, przy jego braku spada do tego samego tekstowego raportu co `heaptrack_print` |
| `heaptrack_print -f <plik>` | analiza tekstowa: szczyty, najwięcej wywołań, tymczasowe alokacje (te trzy sekcje domyślnie WŁĄCZONE) |
| `heaptrack_print -l` / `--print-leaks` | sekcja „MEMORY LEAKS” ze stosami wywołań — **domyślnie WYŁĄCZONE** (pułapka, przepis 5) |
| `heaptrack_print -n <N>` | limit liczby zgłaszanych szczytów (domyślnie 10) |
| `heaptrack_print -d/--diff <plik2>` | różnica względem drugiego pliku — porównanie przed/po (przepis 6) |
| `heaptrack_print -F <plik.txt>` | eksport foldowanych stosów zgodny z `flamegraph.pl` — brak lokalnego renderera na tym serwerze (przepis 7) |
| `heaptrack_print -M <plik>` | eksport zbliżony do formatu `massif` — **niezgodny wprost z `ms_print`** (potwierdzone: „missing 'cmd' line”), patrz sekcja 5 |
| `heaptrack_print --filter-bt-function <wzorzec>` | ogranicz wynik do alokacji, których stos zawiera daną funkcję |

### memray

| Podpolecenie | Działanie |
|---|---|
| `memray run [-o plik.bin] skrypt.py` | nagrywa profil; też `-m modul`, `-c "kod"`, `--native` (stosy C), `--follow-fork` |
| `memray flamegraph <plik.bin>` | wykres płomieniowy HTML; `--no-web` = samodzielny plik (offline), domyślnie mniejszy plik z odwołaniami do CDN (przepis 15); `--leaks` zamiast szczytu pokazuje niezwolnioną pamięć |
| `memray table <plik.bin>` | tabela HTML wszystkich alokacji ze szczytu (te same flagi co `flamegraph`) |
| `memray summary <plik.bin>` | ranking funkcji/lokalizacji wg pamięci, w terminalu (`-s` sortowanie, `-r` liczba wierszy) |
| `memray stats <plik.bin>` | szczyt, histogram rozmiarów, top-N lokalizacji; `--json -o plik.json` do dalszego przetwarzania |
| `memray tree <plik.bin>` | **interaktywne TUI — nie używać bez terminala** (pułapka nr 4) |
| `memray attach <PID>` | dołączenie do działającego procesu — **niedziałające w tej piaskownicy** (pułapka nr 2) |
| `memray live` / `--live` przy `run` | podgląd na żywo — wymaga interaktywnego klienta, **nieprzetestowane** (ten sam rodzaj ograniczenia co `tree`, nie zalecane bez potwierdzenia) |

### asprof (async-profiler)

| Flaga | Działanie |
|---|---|
| `asprof -e <zdarzenie> <PID>` | zdarzenie: `cpu`, `itimer` (zegar bez liczników sprzętowych), `alloc`, `lock`, `nativemem`, `cache-misses` |
| `asprof -d <sekundy> <PID>` | czas trwania profilowania (domyślnie do ręcznego `stop`) |
| `asprof -f <plik> <PID>` | plik wyjściowy — rozszerzenie decyduje o formacie: `.txt`→tekst, `.html`→wykres płomieniowy interaktywny, `.jfr`→Java Flight Recorder, `.collapsed`→foldowane stosy |
| `asprof -o <format> <PID>` | wymuszenie formatu niezależnie od rozszerzenia: `flat\|traces\|collapsed\|flamegraph\|tree\|jfr\|otlp` |
| `asprof --alloc <bajty> -e alloc <PID>` | próg próbkowania alokacji (co ile bajtów próbka) |
| `asprof --lock <czas> -e lock <PID>` | próg czasu oczekiwania na blokadę, od którego zdarzenie jest liczone |
| `asprof -I <wzorzec>` / `-X <wzorzec>` | filtruj wynik do/z pominięciem stosów zawierających wzorzec |
| `asprof <PID>` bez zdarzenia | domyślnie `cpu`, akcja domyślna `collect` (profiluj przez `-d` sekund i zatrzymaj) |
| `<PID>` jako `jps` | zamiast numeru PID, automatyczne znalezienie jedynej działającej JVM |

### samply (dla porządku — nagrywanie niefunkcjonalne, patrz sekcja 2)

| Podkomenda | Działanie wg `--help` |
|---|---|
| `samply record [-r Hz] [-d sek] -- program` | nagraj profil i otwórz UI (Firefox Profiler) — **pada w tej piaskownicy** |
| `samply record -o profile.json.gz --save-only` | zapis bez otwierania przeglądarki — dotyczy tego samego, niedziałającego tu nagrywania |
| `samply load <plik>` | wczytaj i wyświetl już istniejący profil (nieprzydatne bez działającego `record`) |
| `samply import perf.data` | zaimportuj gotowy plik `perf.data` — teoretyczna droga obejścia, ale `perf record` też tu nie działa (przepis 2), więc nie ma czym wygenerować wejścia |

## 4. Przepisy krok po kroku (przetestowane na ns341156)

Wszystkie testy w `profilowanie-aplikacji/proby/<narzędzie>/`. Serwer testowy: 32 wątki, 125 GiB RAM
— programy testowe celowo małe i krótkie (pętle rzędu sekund, alokacje rzędu kilku–kilkudziesięciu MB),
zgodnie z zasadami tego zlecenia.

### Przepis 1 — samply: potwierdzenie dokładnego błędu nagrywania

```
gcc -O2 -g -o petla petla.c   # dowolny szybki program (prosta pętla sumująca)
samply record -- ./petla
```
**Wynik potwierdzony testem:** kod wyjścia `1`, komunikat dokładnie:
```
'/proc/sys/kernel/perf_event_paranoid' is currently set to 4.
In order for samply to work with a non-root user, this level needs
to be set to 1 or lower.
You can execute the following command and then try again:
    echo '1' | sudo tee /proc/sys/kernel/perf_event_paranoid
```
To ten sam mechanizm co awaria `rr` w skillu `narzedzia-c-cpp`, ale próg jest ostrzejszy (`<=1`, nie
`<=3`). Bez `sudo` nie ma sposobu na obejście — nie trać czasu na flagi wiersza poleceń `samply`, nie
istnieje żadna, która obchodzi wymóg liczników sprzętowych.

### Przepis 2 — sprawdzenie, czy `perf record` (niezależne narzędzie) daje furtkę — nie daje

```
perf record -o wynik.data -- ./petla
```
**Wynik potwierdzony testem:** kod wyjścia `255`,
`Failure to open event 'cpu/cycles/Pu' on PMU 'cpu' which will be removed... perf_event_paranoid
setting is 4... Failure to open any events for recording.` — ten sam rdzenny problem jądra, niezależny
od `samply`. **Wniosek:** w tej piaskownicy nie ma żadnego działającego profilera opartego na
`perf_event_open` — ani `samply`, ani surowy `perf`, ani (potwierdzone w `sledzenie-i-profilowanie`)
`flamegraph`/`cargo-flamegraph`. To ustalony, stały fakt środowiska (kontener ogranicza jądro), nie
usterka pojedynczego narzędzia.

### Przepis 3 — gprof jako działający zamiennik profilu CPU natywnego

```c
/* cpu_test.c — dwie funkcje o różnym obciążeniu, wywoływane naprzemiennie */
int main() { for (int i=0;i<2000;i++){ praca_a(); praca_b(); } return 0; }
void praca_a(void){ volatile long s=0; for(long i=0;i<300000L;i++) s+=i; }
void praca_b(void){ volatile long s=1; for(long i=0;i<900000L;i++) s*=1; }
```
```
gcc -pg -O0 -g -o cpu_test cpu_test.c
./cpu_test
gprof cpu_test gmon.out > profil_gprof.txt
```
**Wynik potwierdzony testem:** `gmon.out` (2535 B) powstał automatycznie w katalogu bieżącym po
uruchomieniu binarki skompilowanej z `-pg`; `gprof` poprawnie przypisał czas: `praca_b` 64,18%
(0,43 s, 2000 wywołań), `praca_a` 35,82% (0,24 s, 2000 wywołań) — dokładnie proporcjonalnie do liczby
iteracji w każdej funkcji. **`gprof` działa całkowicie niezależnie od `perf_event_paranoid`**, bo
opiera się na instrumentacji kompilatora (`-pg` wstawia liczniki wywołań) i próbkowaniu przez
`ITIMER_PROF`, nie na `perf_event_open`. Różnica względem `samply`: wymaga **jednej rekompilacji**
z `-pg` — jeśli agent nie ma dostępu do źródeł (tylko gotowa binarka), `gprof` nie pomoże; wtedy
jedyną opcją pozostaje `valgrind --tool=callgrind` (zero rekompilacji, ale wolniej — skill
`sledzenie-i-profilowanie`, przepis 9, potwierdzone tam jako w pełni działające).

### Przepis 4 — heaptrack: nagranie wycieku pamięci C

```c
/* wyciek.c */
#include <stdlib.h>
#include <string.h>
int main() {
    for (int i = 0; i < 1000; i++) {
        char *p = malloc(1024);
        memset(p, 0, 1024);
        if (i % 3 != 0) free(p); /* i%3==0 NIGDY nie jest zwalniane -> wyciek */
    }
    return 0;
}
```
```
gcc -g -O0 -o wyciek wyciek.c
heaptrack ./wyciek
```
**Wynik potwierdzony testem:** plik zapisany jako `heaptrack.wyciek.<PID>.zst` (**rozszerzenie `.zst`
— zstd, nie `.gz`** jak w starszych wersjach heaptracka) — 558 B dla tego małego programu.
`heaptrack` sam wypisuje podsumowanie od razu po zakończeniu:
```
heaptrack stats:
    allocations:           1001
    leaked allocations:    334
    temporary allocations: 666
```
334 alokacje (te z `i%3==0`, czyli i=0,3,6,…,999 → dokładnie 334 wartości) nigdy nie trafiają do
`free()` — heaptrack poprawnie zliczył to jako `leaked allocations`, zgodnie z celowym błędem w
kodzie. 666 pozostałych to `temporary` (przydzielone i zwolnione w obrębie tego samego przebiegu).

### Przepis 5 — heaptrack_print: pułapka `-l` domyślnie wyłączone, wykrycie wycieku

```
heaptrack_print -f heaptrack.wyciek.<PID>.zst > analiza_domyslna.txt
heaptrack_print -f heaptrack.wyciek.<PID>.zst -l 1 > analiza_wycieki.txt
```
**Wynik potwierdzony testem:** w `analiza_domyslna.txt` (bez `-l`) **nie ma sekcji „MEMORY LEAKS”**
w ogóle — mimo to na samym końcu pliku, w podsumowaniu zbiorczym, zawsze pojawia się linia
`total memory leaked: 342.02K` (334 × 1024 B ≈ 342 016 B — dokładnie zgodne z 334 wykrytymi
przeciekami). Dopiero z jawnym `-l 1` pojawia się pełna sekcja ze stosem wywołań:
```
MEMORY LEAKS
342.02K leaked over 1000 calls from
main
  at .../wyciek.c:5
```
**Pułapka:** `-l`/`--print-leaks` w `heaptrack_print --help` ma domyślną wartość `(=0)` — łatwo
przeoczyć, że zbiorcza liczba na końcu raportu pojawia się zawsze, ale **szczegółowy stos wywołań
odpowiedzialny za wyciek wymaga jawnego `-l 1`**. Bez tego agent może błędnie wywnioskować „raport nie
pokazuje żadnego wycieku”, patrząc tylko na domyślne sekcje (Peak/Allocators/Temporary).

### Przepis 6 — heaptrack na programie naprawionym + `--diff` do potwierdzenia poprawki

```
heaptrack ./naprawiony        # ta sama pętla, ale zawsze free(p) — bez warunku
heaptrack_print -f heaptrack.wyciek.<PID1>.zst -d heaptrack.naprawiony.<PID2>.zst
```
**Wynik potwierdzony testem:** dla `naprawiony` heaptrack sam zaraportował `leaked allocations: 0`,
`heaptrack_print` potwierdził `total memory leaked: 0B`. Tryb `--diff` (`-d`) porównuje dwa pliki i
wypisuje różnicę per-lokalizacja z prefiksem `+`/`-` (np. `1000 calls... from wyciek` kontra
`-1000 calls... from naprawiony`) — **gotowy sposób na automatyczną bramkę jakości „czy mój fix
naprawdę usunął przeciek”**: uruchom heaptrack przed i po zmianie w kodzie, porównaj przez `--diff`,
sprawdź że linia dla naprawionej funkcji ma zerowe albo ujemne saldo `leaked`.

### Przepis 7 — eksport foldowanych stosów (`-F`) i jego rzeczywisty limit

```
heaptrack_print -f heaptrack.wyciek.<PID>.zst -F stacks.txt
```
**Wynik potwierdzony testem:** plik tekstowy w formacie zgodnym z `flamegraph.pl`
(`main (wyciek.c); 1000`) — poprawny format „foldowanych stosów” (stos;liczba na wiersz). **Uczciwe
ograniczenie potwierdzone testem:** na tym serwerze nie ma **żadnego** lokalnego renderera tego
formatu do SVG — `flamegraph.pl`/`inferno-flamegraph` nie są zainstalowane, a jedyny program o nazwie
`flamegraph` w rejestrze (`/danaco/programy/bin/flamegraph`, opakowanie `cargo-flamegraph`) **zawsze
wywołuje wewnętrznie `perf`** (nie przyjmuje gotowego pliku foldowanych stosów jako wejścia — sprawdzone
w jego `--help`, brak takiej opcji) i tak czy inaczej padłby na tym samym braku liczników sprzętowych.
**Wniosek:** `-F` daje poprawne, przenośne dane tekstowe (można je zabrać poza serwer do wyrenderowania
gdzie indziej), ale w tej piaskownicy nie ma z czego zrobić obrazu SVG lokalnie — do wizualnej analizy
zostań przy `heaptrack_print` tekstowo (przepisy 4–6) albo `heaptrack_print -H` (histogram, patrz
`references/dodatkowe-flagi-i-wybor-narzedzia.md`).

### Przepis 8 — własna nazwa wyniku i wygodny skrót bez GUI

```
heaptrack -o moj_wynik ./wyciek
heaptrack --analyze moj_wynik.zst
```
**Wynik potwierdzony testem:** `-o moj_wynik` zapisało plik jako `moj_wynik.zst` (rozszerzenie dodane
automatycznie). `--help` wspomina też o podstawieniach `%p`/`%h` w nazwie (PID/hostname) — w tym
teście nazwa nie zawierała tych znaków, więc podstawienie się nie uruchomiło; składnia z jawnym `%p`
w nazwie (np. `-o wynik_%p`) **nieprzetestowana** w tej sesji. `heaptrack --analyze` —
polecenie, które `heaptrack` sam sugeruje na końcu nagrywania — normalnie próbowałoby otworzyć
`heaptrack_gui`; przy jego braku **spada automatycznie do tego samego tekstowego raportu co
`heaptrack_print -f`** (potwierdzone identyczną treścią wyjścia) — to najkrótsza, jednopoleceniowa
droga do analizy zamiast pamiętać o dwóch osobnych programach.

### Przepis 9 — potwierdzone ograniczenia: `heaptrack -p` i `heaptrack_gui`

```
heaptrack -p <PID_dzialajacego_procesu>
heaptrack_gui plik.zst
```
**Wynik potwierdzony testem:** pierwsze polecenie kończy się `Cannot runtime-attach, you need to set
/proc/sys/kernel/yama/ptrace_scope to 0` (potwierdzona wartość na serwerze: `1`) — dołączanie do
cudzego, już działającego procesu nie działa (pułapka nr 2 w sekcji 2), bez `sudo` nie ma obejścia.
Drugie polecenie kończy się `heaptrack_gui: nie znaleziono polecenia` (kod 127) — **program nie jest
zainstalowany**, nie tylko niedostępny z powodu braku ekranu (`xvfb-run -a heaptrack_gui` daje ten sam
brak pliku, nie błąd X11). Jedyny działający tryb w tej piaskownicy: `heaptrack <program>` od zera
(przepis 4) + analiza tekstowa (przepisy 5, 6, 8).

### Przepis 10 — asprof: PID powłoki się nie nadaje (reconfirm)

```
asprof -e cpu $$          # $$ = PID biezacego basha, NIE JVM
```
**Wynik potwierdzony testem:** `Could not start attach mechanism: No such file or directory`, kod
wyjścia `1`. `asprof` wymaga PID-u **prawdziwego procesu JVM** — mechanizm dołączania szuka gniazda
Unix, które tworzy wyłącznie sama JVM przy starcie. Zawsze znajdź PID przez `pgrep -f
NazwaKlasyGlownej` albo `jps`, nigdy PID powłoki/skryptu, który tylko uruchomił `java`.

### Przepis 11 — asprof: profil CPU i itimer na realnym procesie JVM, z czasem trwania

```
java Petla &                       # program testowy z petla ~15 s
asprof -e cpu -d 3 -f cpu_wynik.txt "$(pgrep -f Petla)"
asprof -e itimer -d 3 -f itimer_wynik.txt "$(pgrep -f Petla)"
```
**Wynik potwierdzony testem:** obie komendy zakończone kodem `0`, identyczna treść wyniku (299 próbek
w 3 sekundy, ok. 100 Hz domyślnej częstotliwości próbkowania), poprawnie przypisane do
`Petla.main`. **Program profilowany musi żyć dłużej niż `-d`** — jeśli JVM zakończy się przed upływem
czasu profilowania, `asprof` zwróci błąd o nieistniejącym procesie. Dla zdarzeń niewymagających
liczników sprzętowych CPU (`itimer` używa `setitimer`, nie `perf_event_open`) polecany jest **`itimer`
jako pierwszy wybór** w piaskownicach z restrykcyjnym `perf_event_paranoid` — w tym konkretnym teście
`cpu` też zadziałał mimo `paranoid=4` (przyczyny nie badano w tej sesji — nie zakładaj tego jako
gwarancji na innym serwerze), ale `itimer` jest pewniejszym wyborem, bo z definicji nie zależy od tego
ustawienia jądra.

### Przepis 12 — asprof: wykres płomieniowy HTML

```
asprof -e cpu -d 5 -f flame_cpu.html "$PID"
```
**Wynik potwierdzony testem:** plik `flame_cpu.html` (14 984 B) — samodzielny, interaktywny wykres
płomieniowy async-profiler, otwierany bezpośrednio w przeglądarce bez żadnych zależności sieciowych
(w przeciwieństwie do domyślnego `memray flamegraph`, patrz przepis 15). Program testowy miał
rekurencję 5 poziomów (`Zagniezdz.praca`) — nazwa metody obecna w pliku wynikowym, potwierdzając że
głębokość stosu jest zachowana, nie tylko spłaszczona do `main`.

### Przepis 13 — asprof: profil alokacji (`-e alloc`)

```
asprof -e alloc -d 5 -f alloc_wynik.txt "$PID"
```
**Wynik potwierdzony testem:** 88 183 próbki, poprawnie rozbite na dwa miejsca alokacji: 99,87%
(46,2 GB logicznie próbkowanych bajtów) z jawnego `new byte[]` w `Alokacje.przydziel`, i 0,13%
(59,3 MB) z **niejawnego** rozrostu wewnętrznej tablicy `ArrayList` (`ArrayList.grow`→
`Arrays.copyOf`) wywołanego przez `trzymaj.add(b)` — profiler poprawnie ujawnił koszt ukryty przed
autorem kodu (typowy, realny przypadek użycia: „dlaczego ta kolekcja tyle alokuje, skoro ja tylko
`add`-uję”).

### Przepis 14 — asprof: profil rywalizacji o blokadę (`-e lock`)

```
asprof -e lock -d 5 -f lock_wynik.txt "$PID"
```
Program testowy: trzy wątki wywołujące `synchronized(BLOKADA)` w pętli przez 8 s.
**Wynik potwierdzony testem:** 75 378 próbek, 100% czasu zaobserwowanej rywalizacji przypisane dokładnie do
`Zamek.inkrementuj` → `Zamek.lambda$main$0` → `Thread.run`, z sumą ok. 5,58 s skumulowanego czasu
oczekiwania w oknie 5-sekundowego profilowania (naturalne przy trzech wątkach rywalizujących o jedną
blokadę jednocześnie — suma czasu oczekiwania liczona sumarycznie dla wszystkich wątków może
przekroczyć czas zegarowy okna `-d`). Dokładnie ten rodzaj wyniku, który odpowiada na pytanie „który `synchronized` blokuje mi
wątki”.

### Przepis 15 — memray: nagranie podstawowe i pierwszy szczyt pamięci

```python
def buduj_liste():
    dane = [i * i for i in range(500000)]
    return dane
def main():
    wynik = buduj_liste()
    print(len(wynik))
if __name__ == "__main__":
    main()
```
```
memray run -o podstawowy.bin podstawowy.py
```
**Wynik potwierdzony testem:** 0,42 s, plik `podstawowy.bin` (12 432 B), dwa łagodne ostrzeżenia
`Memray WARNING: Correcting symbol for malloc/free` na stderr (nieszkodliwe — memray koryguje własne
tabele symboli dynamicznego linkera, nie błąd programu profilowanego). `memray stats` (przepis 16)
potwierdza szczyt **19,913 MB** — liczba sensowna arytmetycznie: 500 000 wskaźników w liście (8 B ×
500 000 ≈ 4 MB) + 500 000 obiektów `int` (większość wartości `i*i` przekracza zakres małych liczb
całkowitych cache'owanych przez CPython `-5..256`, każdy obiekt ok. 28–32 B na 64-bitowym CPythonie
→ ok. 14–16 MB) daje razem ok. 18–20 MB, dokładnie w obserwowanym zakresie.

### Przepis 16 — memray stats (+ `--json`) i summary — szczyt, histogram, ranking

```
memray stats podstawowy.bin
memray stats --json -o statystyki.json podstawowy.bin
memray summary podstawowy.bin
```
**Wynik potwierdzony testem:** `stats` wypisał: 185 alokacji łącznie, 53,518 MB przydzielonych
łącznie (licząc też realokacje odrzucone po drodze — rozrost listy w trakcie *list comprehension*
wymaga kilkukrotnego powiększenia wewnętrznego bufora, widoczne w rozbiciu wg typu: `REALLOC: 86`,
`MALLOC: 52`, `CALLOC: 32`, `MMAP: 15`), szczyt 19,913 MB (spójny z przepisem 15), histogram rozmiarów
alokacji, oraz ranking top-5 miejsc alokujących najwięcej — `buduj_liste:podstawowy.py:2` odpowiada
za 53,209 MB / 88 alokacji, zdecydowanie dominując nad resztą (import Pythona, `runpy` itd.). `--json`
zapisuje identyczną treść strukturalnie do pliku (pola `total_num_allocations`,
`total_bytes_allocated`, `allocation_size_histogram`) — gotowe do automatycznego parsowania przez
agenta zamiast wycinania tekstu z terminala. `summary` pokazuje tę samą hierarchię jako tabelę z
kolumnami Total/Own Memory % — `buduj_liste` na 99,9% całości, potwierdzając zgodnie oba polecenia.

### Przepis 17 — memray table (HTML) jako alternatywa dla `tree`

```
memray table --no-web -o tabela.html podstawowy.bin
```
**Wynik potwierdzony testem:** plik HTML 4 253 555 B (ok. 4,25 MB, samodzielny) z pełną, przeszukiwalną
tabelą wszystkich alokacji ze szczytu — **statyczny, bezpieczny zamiennik `memray tree`** (pułapka nr
4) do tego samego celu (przegląd drzewa/listy alokacji), bez ryzyka zawieszenia w środowisku bez
terminala, bo to zwykły plik do otwarcia w przeglądarce, nie proces interaktywny.

### Przepis 18 — memray: wzorzec narastającej pamięci (`--leaks`) i nagranie inline (`-c`)

```python
cache = []
def przetworz_partie(n):
    partia = [str(i) * 10 for i in range(n)]
    cache.append(partia)          # nigdy nie czyszczone - narasta z kazdym wywolaniem
    return len(partia)
def main():
    for _ in range(20):
        przetworz_partie(5000)
```
```
memray run -o wyciek.bin wyciek.py
memray flamegraph --leaks --no-web -o flame_leaks.html wyciek.bin
memray run -o inline.bin -c "dane = [i for i in range(200000)]; print(len(dane))"
```
**Wynik potwierdzony testem:** `wyciek.bin` — szczyt 9,239 MB, 775 alokacji łącznie, `cache` rósł
zgodnie z oczekiwaniem (potwierdzone printem `cache ma 20 partii`); `flame_leaks.html` (4,55 MB)
pokazuje pamięć **wciąż przypiętą do referencji `cache`** na koniec programu, czyli dokładnie ten
wzorzec, którego szuka klient pytający „gdzie mi rośnie pamięć w długo działającym procesie”. `-c`
(kod jako łańcuch znaków, bez pliku) też zadziałał bez modyfikacji — przydatne do szybkiej diagnozy
jednowierszowca bez zakładania pliku tymczasowego.

### Przepis 19 — memray: trzy potwierdzone pułapki naraz

```
timeout 5 memray tree podstawowy.bin < /dev/null    # kod 124 - patrz krytyczna pulapka nr 4
memray attach <PID_pythona>                          # patrz krytyczna pulapka nr 2
/danaco/programy/kod/python/srodowiska/narzedzia/bin/python -m memray run skrypt.py
```
**Wynik potwierdzony testem:** pierwsza komenda potwierdza zawieszenie TUI kontrolowanym `timeout`
(sekcja 2, pułapka nr 4). Druga: `Failed to attach a debugger to the process. You most likely do not
have permission to trace the process.` (sekcja 2, pułapka nr 2). Trzecia — **próba użycia innej,
niepowiązanej domeny Pythona z rejestru** zamiast własnego środowiska memray —
`No module named memray`, kod `1`. `memray` jest zainstalowany **tylko** w swoim dedykowanym
środowisku; zawsze wywołuj przez polecenie `memray` z `PATH` (albo
`/danaco/programy/kod/memray/srodowisko/bin/python -m memray`, potwierdzone jako równoważne), nigdy
przez `python -m memray` z innej, domenowej instalacji Pythona z rejestru serwera.

## 5. Jakość, wydajność, limity, pułapki

- **Dwie niezależne restrykcje jądra rządzą wszystkim, co nie działa w tej paczce**:
  `perf_event_paranoid=4` (blokuje próbkowanie sprzętowe: `samply`, `perf`, pośrednio `flamegraph`) i
  `yama/ptrace_scope=1` (blokuje dołączanie do cudzego procesu przez ptrace/debugger API: `heaptrack
  -p`, `memray attach`). Obie wymagają `sudo` do zmiany — nie trać czasu na próby obejścia z poziomu
  samego narzędzia. `asprof` omija drugą restrykcję, bo JVM ma własny mechanizm dołączania niezależny
  od ptrace.
- **`memray tree` i prawdopodobnie `memray live`/`--live`** to interfejsy interaktywne (Textual) —
  potwierdzone zawieszenie `tree` bez TTY (sekcja 2, pułapka nr 4); traktuj wszystkie interaktywne
  podpolecenia tych profilerów jako niebezpieczne w wywołaniu bezinteraktywnym agenta, chyba że
  jawnie potwierdzone (jak w tym dokumencie) jako bezpieczne.
- **Domyślny `memray flamegraph`/`table` jest mały (121 579 B w teście) kosztem zależności od sieci**
  w przeglądarce, która później otworzy plik (`cdn.jsdelivr.net`, `cdn.plot.ly`, potwierdzone `grep`
  w wygenerowanym HTML) — `--no-web` daje plik samodzielny, ale ok. **37× większy** (4,55 MB w tym
  samym teście). Do materiału, który ma zadziałać offline albo trafić poza serwer bez gwarancji
  internetu po stronie odbiorcy, zawsze używaj `--no-web`; do szybkiego podglądu lokalnie (na tym
  samym serwerze, jeśli przeglądarka ma dostęp do internetu przez pośrednika) domyślny tryb
  wystarczy i oszczędza miejsce.
- **`heaptrack_print -M` (eksport do formatu zbliżonego do `massif`) nie jest w pełni zgodny z
  `ms_print`** — potwierdzone testem: `ms_print` odmawia z `Line 2: missing 'cmd' line` (heaptrack
  pomija nagłówkowe linie `desc:`/`cmd:`, które prawdziwy Valgrind Massif zawsze dopisuje). Nie
  polecaj tego łańcucha jako gotowej ścieżki wizualizacji — dane liczbowe w pliku są poprawne
  (potwierdzone: `mem_heap_B=342016`, zgodne z resztą testów), ale narzędzie do ich odczytania z tego
  serwera nie potrafi ich sparsować bez ręcznej naprawy nagłówka.
- **Wydajność:** wszystkie testy w tej paczce (programy rzędu tysięcy iteracji/setek tysięcy
  elementów) trwały ułamki sekund do kilkunastu sekund (ograniczone głównie sztucznym czasem pętli
  testowej, nie kosztem samego profilowania) — `nice`/`ionice`/`timeout` nie są konieczne dla takiej
  skali; dla realnych, długo działających procesów produkcyjnych stosuj ograniczenia z sekcji
  „Ciężkie/długie procesy” zlecenia (`flock`+`nice -n 19`+`ionice -c3`+`timeout`).
- **`heaptrack` wymaga symboli debugowania (`-g`) do czytelnych wyników** — bez tego stosy wywołań
  pokazują adresy zamiast nazw funkcji/plików/linii.
- **`asprof`: program profilowany musi żyć dłużej niż `-d`** (przepis 11) — w przeciwnym razie błąd o
  nieistniejącym procesie zamiast wyniku.
- **`memray`: profilowany skrypt uruchamiany jest własnym, dedykowanym CPythonem 3.13.15** — jeśli
  kod klienta wymaga innej wersji/pakietów z innej domeny Pythona rejestru, sprawdź kompatybilność
  przed profilowaniem (np. składnia specyficzna dla innej wersji Pythona może się nie uruchomić pod
  interpreterem memray).

## 6. Łączenie z innymi programami i weryfikacja wyniku

- **Łańcuch C/C++:** `gcc -g -O0 plik.c -o program` (symbole debugowania) → `heaptrack ./program`
  (nagranie) → `heaptrack_print -f plik.zst -l 1` (analiza z wyciekami) → po poprawce w kodzie:
  ponowny `heaptrack` + `heaptrack_print -d` (przepis 6) jako bramka „czy naprawa faktycznie
  zadziałała”. Do błędów dostępu do pamięci (nie tylko rozliczenia rozmiaru) dołóż
  `-fsanitize=address` (skill `narzedzia-c-cpp`) albo `valgrind --tool=memcheck` (skill
  `sledzenie-i-profilowanie`) — różne narzędzia, różne pytania.
  Do CPU tego samego programu natywnego: `gprof` (przepis 3, wymaga `-pg`) albo `valgrind
  --tool=callgrind` (bez rekompilacji, skill `sledzenie-i-profilowanie`).
- **Łańcuch JVM:** `javac`/`gradle`/`maven` (budowa) → uruchomienie normalnego procesu `java` →
  `pgrep -f NazwaKlasy` (znajdź PID, nigdy PID powłoki) → `asprof -e cpu -d N -f wynik.html PID`
  (profil bez restartu aplikacji) → dla analizy statycznej bajtkodu obok profilu: `javap`/`jdeps`
  (rejestr JDK). Format `.jfr` z `asprof -o jfr` otwiera się też narzędziami spoza tego serwera (Java
  Mission Control) — przydatne, gdy klient chce przeanalizować wynik lokalnie na swoim komputerze.
- **Łańcuch Python:** skrypt/serwis → `memray run -o wynik.bin skrypt.py` → `memray stats --json`
  (bramka automatyczna — parsuj `peak_memory`/histogram z JSON) + `memray flamegraph --no-web` dla
  człowieka do przejrzenia wizualnie. Profil CPU (nie pamięci) tego samego skryptu: `py-spy` (skill
  `python-kod`) albo `scalene` (skill `profilery-wydajnosci`) jako osobny, komplementarny krok — te
  narzędzia się nie dublują (memray = tylko pamięć, tamte = czas/CPU, scalene też pamięć per-linia
  jako opcja dodatkowa, ale bez tak szczegółowego stosu wywołań jak memray).
- **Weryfikacja wyniku bez otwierania GUI:**
  `heaptrack ./program 2>&1 | grep "leaked allocations"` (czyta wartość, nie tylko liczy dopasowane
  wiersze) albo parsowanie zbiorczej linii `total memory leaked:` z `heaptrack_print` — zero bajtów =
  bramka „brak wycieku” (przepis 6).
  `memray stats --json` + `jq '.metadata.peak_memory'` — potwierdzony realny klucz w wygenerowanym
  pliku (`statystyki.json` w `proby/memray/`: `"metadata": {"peak_memory": 19912546, ...}`, dokładnie
  zgodne z 19,913 MB ze `stats`/`summary`) jako bramka liczbowa „czy szczyt mieści się w budżecie
  pamięci”.
  `asprof` w formacie tekstowym (`-f wynik.txt` bez rozszerzenia `.html`) daje z miejsca parsowalny
  ranking `top` — `grep -A1 "top$"` albo po prostu przeczytanie ostatniej tabeli wystarcza jako
  weryfikacja bez otwierania przeglądarki.
  Rozmiar plików wynikowych HTML (`stat -c%s plik.html`) jako szybki test przytomności przed
  ewentualnym przesłaniem klientowi — patrz różnica 121 KB / 4,55 MB w sekcji 5.

## 7. Licencje

- **`samply`** — MIT OR Apache-2.0 (podwójna licencja projektu, zgodnie z jego publicznym
  repozytorium/wpisem na crates.io); ten serwer instaluje program przez `cargo install`, które **nie
  kopiuje lokalnie pliku LICENSE** do katalogu binarki — nie znaleziono więc lokalnego pliku licencji
  do zacytowania wprost, powyższe pochodzi z metadanych publicznego pakietu, nie z pliku na dysku
  serwera. Bez ograniczeń komercyjnych w obu wariantach.
- **`heaptrack`** — **LGPL-2.1+** dla rdzenia (potwierdzone `/usr/share/doc/heaptrack/copyright` na
  serwerze), część plików (interpreter stosu, obsługa DWARF/symboli w `src/interpret/`) na
  **GPL-2+**. Wolne oprogramowanie, użycie (w tym komercyjne, jako narzędzie deweloperskie
  uruchamiane lokalnie, nie linkowane statycznie do produktu) bez ograniczeń praktycznych dla tego
  zastosowania.
- **`asprof` (async-profiler)** — **Apache License 2.0** (potwierdzony lokalny plik `LICENSE` w
  katalogu programu). Bez ograniczeń użycia komercyjnego.
- **`memray`** — **Apache License 2.0** (potwierdzone polem `License:` w metadanych pakietu
  zainstalowanego na serwerze, projekt Bloomberg). Bez ograniczeń użycia komercyjnego.

Żadna z licencji nie blokuje pracy agenta ani klienta do II połowy 2027 r. Żaden z czterech programów
nie wymaga klucza API ani nie łączy się z siecią przy normalnej pracy.
