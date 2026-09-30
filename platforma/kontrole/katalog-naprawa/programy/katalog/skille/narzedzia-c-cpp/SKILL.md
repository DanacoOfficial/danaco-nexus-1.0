---
name: narzedzia-c-cpp
description: Paczka czterech narzędzi rozwoju C/C++/Rust — doxygen (dokumentacja API z komentarzy), ccache (pamięć podręczna kompilacji, przyspiesza powtórne budowy), mold (bardzo szybki linker) i rr (nagrywanie i deterministyczne odtwarzanie wykonania programu w gdb — w tej piaskownicy NIEFUNKCJONALNE, patrz sekcja 2). Sięgaj po ten skill przy "wygeneruj dokumentację z komentarzy w kodzie", "przyspiesz powtórne budowy C/C++", "skróć czas linkowania dużego projektu", albo gdy user pyta o rr/reverse debugging — dowiesz się tu, dlaczego na tym serwerze nie zadziała i co zrobić zamiast tego.
---

# doxygen, ccache, mold, rr — narzędzia budowy i diagnostyki C/C++/Rust

> **Aktualizacja 30.09.2026.** Polecenie `rr` usunięto z katalogu programów: `rr record` wymaga `kernel.perf_event_paranoid <= 3`, a serwer ma 4 (ustawienie systemu, poza zakresem naprawy programów). Do debugowania używaj `gdb`, `strace` i `valgrind`.

## 1. Do czego służą i kiedy sięgać

Cztery niezależne, wąskie narzędzia z tej samej niszy „codzienna praca nad kodem natywnym”, każde
odpowiada za jeden konkretny problem w cyklu budowy/dokumentowania/debugowania C, C++ i (częściowo)
Rust:

- **doxygen** — generator dokumentacji API ze specjalnie sformatowanych komentarzy w kodzie
  źródłowym (`/** ... */`, tagi `\brief`, `\param`, `\return`) do HTML/LaTeX/XML/man. Standard
  branżowy dla C/C++ (też Python, Java, PHP z ograniczeniami) od ponad 20 lat.
- **ccache** — transparentna pamięć podręczna wyników kompilacji: opakowuje `gcc`/`clang`,
  rozpoznaje, że dany plik źródłowy z tymi samymi flagami był już kompilowany, i **podmienia
  kompilację na kopiowanie gotowego wyniku z pamięci podręcznej** — typowe przyspieszenie 10–100×
  przy powtórnych budowach tego samego projektu (czysta budowa po `git clean`, przełączanie gałęzi
  tam i z powrotem, CI z tym samym commitem).
- **mold** — nowoczesny, wielowątkowy linker (następca `lld`/`gold`/`bfd ld`) skupiony wyłącznie na
  szybkości linkowania — dla dużych projektów C++/Rust z wieloma jednostkami translacji potrafi
  skrócić czas linkowania kilkukrotnie względem domyślnego `ld`.
- **rr** — deterministyczny debuger nagrywająco-odtwarzający: nagrywa pełne wykonanie programu
  (łącznie z niedeterministycznymi elementami jak harmonogram wątków) do „śladu”, który potem można
  odtwarzać w `gdb` **dowolną liczbę razy, także wstecz** (`reverse-next`, `reverse-continue`) —
  bezcenne przy błędach niedeterministycznych (wyścigi, rzadkie awarie). **Na serwerze Nexusa (i
  prawdopodobnie w każdym podobnie skonteneryzowanym środowisku) `rr record` nie działa** — patrz
  krytyczna pułapka w sekcji 2, potwierdzona bezpośrednim testem.

**Kiedy NIE używać i czym zastąpić:**
- Dokumentacja Pythona z docstringów → `pydoc`/Sphinx, nie doxygen (doxygen **umie** Python, ale to
  nie jego naturalne środowisko na tym serwerze — dla czysto pythonowych projektów lepiej trzymać
  się natywnych narzędzi ekosystemu).
- Przyspieszenie **linkowania**, nie kompilacji → to jest `mold`, nie `ccache` (który przyspiesza
  tylko fazę kompilacji jednostek translacji, cache nie obejmuje samego linkowania).
- Debugowanie na żywo bez potrzeby powtarzalności/cofania się w czasie → zwykły `gdb`/`rust-gdb`
  wystarczy i **działa** w tej piaskownicy (w przeciwieństwie do `rr`).
- Profilowanie czasu/pamięci (nie debugowanie logiki) → skill `profilowanie-aplikacji` (samply,
  heaptrack, asprof, memray) — to inna kategoria narzędzi, mierzą **gdzie** czas/pamięć są zużywane,
  nie odtwarzają **dlaczego** program się zachował w konkretny sposób.
- Wykrywanie nieużywanych zależności/kodu Rust → `cargo-machete` (skill
  `cargo-audyt-zaleznosci`), nie ta paczka.

## 2. Uruchamianie na serwerze Nexusa

```
$ doxygen --version
1.15.0
$ ccache --version | head -1
ccache version 4.12.3
$ mold --version
mold 2.40.4 (compatible with GNU ld)
$ rr --version
rr version 5.9.0
```

Wszystkie cztery to pakiety systemowe (`/usr/bin/doxygen`, `/usr/bin/ccache`, `/usr/bin/mold`,
`/usr/bin/rr`), poza `/danaco/programy` — migracja układu katalogów ich nie dotyczy, zawsze w
`PATH`. Zero modeli/danych zewnętrznych, praca bezokienna, wyłącznie CPU. `doxygen` i `ccache` są
lekkie (ułamki sekund–sekundy nawet na średnich projektach); `mold` i kompilacja są tak szybkie, jak
pozwala CPU serwera (32 wątki w testach — `nproc`).

**Krytyczna pułapka potwierdzona testem — `rr` nie nagrywa w tej piaskownicy:**
```
$ cat /proc/sys/kernel/perf_event_paranoid
4
$ rr record ./program
[FATAL ./src/PerfCounters.cc:384:start_counter()] rr needs /proc/sys/kernel/perf_event_paranoid
<= 3, but it is 4. Change it to <= 3.
```
`rr` do swojego mechanizmu deterministycznego odtwarzania **wymaga** dostępu do sprzętowych
liczników wydajności procesora (`perf_event_open`, liczba wycofanych warunkowych skoków) — jądro
Linux ogranicza dostęp do nich parametrem `perf_event_paranoid`; wartość `4` (potwierdzona na tym
serwerze) blokuje `rr` całkowicie, a obniżenie jej wymaga `sudo`/roota (`echo 1 >
/proc/sys/kernel/perf_event_paranoid` albo trwale przez `/etc/sysctl.d/10-rr.conf`) — **poza
uprawnieniami agenta na tym zadaniu** (bez sudo, bez zmian w `/etc`). Test z flagą `-n`
(`--no-syscall-buffer`) daje **identyczny błąd** — to nie jest coś, co obchodzi się flagą
wiersza poleceń, ograniczenie jest na poziomie jądra/kontenera. **Wniosek dla agenta: nie próbuj
`rr record` na tym serwerze poza jednorazowym potwierdzeniem, że nadal nie działa (np. gdy
administrator zgłosi zmianę konfiguracji jądra) — użyj zamiast tego zwykłego `gdb`/`rust-gdb`**
(przepis 10), który nie ma tego wymogu i w pełni działa.

## 3. Przegląd opcji istotnych w praktyce

### doxygen

| Opcja/klucz Doxyfile | Znaczenie |
|---|---|
| `doxygen -g [PLIK]` | generuje domyślny plik konfiguracyjny (`Doxyfile`, ok. 3500 kluczy z komentarzami) |
| `doxygen -s -g` | jak wyżej, ale bez komentarzy wyjaśniających (krótszy plik do wersjonowania w repo) |
| `PROJECT_NAME`, `PROJECT_NUMBER` | nazwa/wersja projektu widoczna w nagłówku wygenerowanej dokumentacji |
| `INPUT` | lista plików/katalogów źródłowych do przeskanowania |
| `RECURSIVE` | czy schodzić rekurencyjnie do podkatalogów `INPUT` |
| `GENERATE_HTML` / `GENERATE_LATEX` / `GENERATE_XML` / `GENERATE_MAN` | które formaty wyjściowe budować (LaTeX domyślnie **włączony** i wymaga `tectonic`/pełnego LaTeX-a do skompilowania do PDF — jeśli niepotrzebny, wyłącz, oszczędza czas i miejsce) |
| `EXTRACT_ALL` | dokumentuj też elementy bez komentarza `\brief` (przydatne do szybkiego przeglądu struktury nieudokumentowanego jeszcze kodu) |
| `WARN_IF_UNDOCUMENTED` + `WARN_LOGFILE` | zapisz do osobnego pliku ostrzeżenia o brakujących komentarzach — gotowa bramka jakości dokumentacji w CI |
| `QUIET` | wycisza normalne komunikaty postępu (zostają tylko ostrzeżenia/błędy) |
| `GENERATE_XML` | wyjście XML do dalszego przetwarzania maszynowego (np. Breathe/Sphinx dla dokumentacji mieszanej C++/Python) |

### ccache

| Opcja | Znaczenie |
|---|---|
| `ccache gcc ...` / `CC="ccache gcc"` | najprostsze użycie — opakuj wywołanie kompilatora; w projektach z CMake: `-DCMAKE_C_COMPILER_LAUNCHER=ccache` |
| `ccache --show-stats` (`-s`) | statystyki: trafienia/pudła, rozmiar pamięci podręcznej |
| `ccache --zero-stats` (`-z`) | wyzeruj liczniki (przed pomiarem konkretnej budowy) |
| `ccache -M ROZMIAR` | maksymalny rozmiar pamięci podręcznej (np. `5G`) — na serwerze ze wspólnym dyskiem zajętym w większości ustaw rozsądny limit, nie zostawiaj domyślnego |
| `ccache -C` | wyczyść całą pamięć podręczną |
| `CCACHE_DIR` | zmienna środowiskowa — katalog pamięci podręcznej; ustaw per-projekt/per-zadanie, żeby nie mieszać cache różnych, niepowiązanych projektów na współdzielonym koncie |
| `CCACHE_NOSTATS`, `CCACHE_DISABLE` | zmienne do tymczasowego wyłączenia bez zmiany polecenia budowy |

### mold

| Opcja | Znaczenie |
|---|---|
| `-fuse-ld=mold` (flaga kompilatora) | najprostsza integracja — `gcc`/`clang` sam wywoła `mold` jako linker |
| `mold -run POLECENIE...` | wrapper: podmienia linker na `mold` dla całego polecenia budowy bez zmiany flag kompilatora (przydatne, gdy system budowy nie ma prostego sposobu ustawienia `-fuse-ld`) |
| `-Wl,--threads=N` | liczba wątków linkera (domyślnie wszystkie rdzenie) |
| `mold --version` | sam w sobie też sprawdza, czy `mold` jest zarejestrowany jako kompatybilny z `ld` (linia „compatible with GNU ld”) |

### rr (dla kompletności — niefunkcjonalne na tym serwerze, patrz sekcja 2)

| Podkomenda | Znaczenie (wg `rr help`) |
|---|---|
| `rr record <program>` | nagraj wykonanie do śladu w `~/.local/share/rr/` |
| `rr replay [ślad]` | odtwórz ślad w `gdb` z pełną kontrolą (`reverse-next`, `reverse-continue`, `when`) |
| `rr ps [ślad]` | lista procesów zarejestrowanych w śladzie |
| `rr traceinfo [ślad]` | metadane śladu (architektura, wersja jądra w czasie nagrania) |

## 4. Przepisy krok po kroku (przetestowane na serwerze)

Testy w `narzedzia-c-cpp/proby/`.

### Przepis 1 — doxygen: konfiguracja i pierwsza dokumentacja

```
doxygen -g Doxyfile
sed -i 's/^PROJECT_NAME .*/PROJECT_NAME = "Test Danaco"/' Doxyfile
sed -i 's/^GENERATE_LATEX .*/GENERATE_LATEX = NO/' Doxyfile
sed -i 's/^QUIET .*/QUIET = YES/' Doxyfile
doxygen Doxyfile
ls html | wc -l
```
**Wynik potwierdzony testem:** wygenerowano 26 plików w `html/` w **0,076 s** dla jednego pliku
nagłówkowego z komentarzem `\brief`/`\param`/`\return`. `GENERATE_LATEX = NO` jest ważne — domyślnie
włączony LaTeX próbowałby dalej budować PDF, co bez pełnej dystrybucji LaTeX (`tectonic`
obsługuje inną składnię wywołania) tylko wydłuża czas bez potrzeby przy dokumentacji web-owej.

### Przepis 2 — doxygen: bramka jakości „brak nieudokumentowanych elementów”

```
cat >> Doxyfile <<'EOF'
WARN_IF_UNDOCUMENTED   = YES
WARN_LOGFILE           = warnings.log
EOF
echo 'int bez_dokumentacji(int x);' >> przyklad.h
doxygen Doxyfile
cat warnings.log
```
**Wynik potwierdzony testem:** `warnings.log` zawiera dokładnie jeden wiersz: `przyklad.h:10:
warning: Member bez_dokumentacji(int x) (function) of file przyklad.h is not documented.` — gotowa
bramka CI: `[ -s warnings.log ] && exit 1` przerywa budowę, jeśli plik ostrzeżeń jest niepusty,
wymuszając komentarz `\brief` na każdej nowej funkcji publicznego API.

### Przepis 3 — ccache: pomiar przyspieszenia (pudło → trafienie)

```
export CCACHE_DIR=./ccache-dir
echo 'int main(){return 0;}' > test.c
time ccache gcc -c test.c -o test.o    # pierwsza kompilacja — pudło (miss)
time ccache gcc -c test.c -o test.o    # druga, identyczna — trafienie (hit)
ccache --show-stats | grep -E "Hits|Misses"
```
**Wynik potwierdzony testem:** pierwsza kompilacja **0,026 s** (pudło), druga **0,003 s**
(trafienie) — **ponad 8× szybciej** nawet na trywialnym pliku jednolinijkowym; przy realnych
plikach C++ z ciężkimi nagłówkami (np. `<vector>`, szablony) różnica bywa dwu-, trzycyfrowa
(sekundy → dziesiąte części sekundy). `--show-stats` potwierdził `Hits: 1/2 (50%)`, `Misses: 1/2
(50%)` po dokładnie dwóch wywołaniach.

### Przepis 4 — ccache: limit rozmiaru i czyszczenie pamięci podręcznej

```
ccache -M 500M
ccache --show-stats | grep "Cache size"
ccache -C
ccache --show-stats | grep "Cache size"
```
**Wynik potwierdzony testem:** `Set cache size limit to 500.0 MB`, po `-C` rozmiar spadł do `0.0 /
0.5 (0.00%)` — czyszczenie natychmiastowe i pełne. Na serwerze ze wspólnym dyskiem (patrz warunki
pracy: dysk często mocno zajęty) ustawienie rozsądnego `-M` **przed** pierwszą dużą budową
zapobiega niekontrolowanemu rozrostowi katalogu pamięci podręcznej.

### Przepis 5 — mold: linkowanie przez flagę kompilatora

```
cat > a.c <<'EOF'
#include <stdio.h>
int main(){ printf("mold link test\n"); return 0; }
EOF
time gcc -fuse-ld=mold -o a.out a.c
./a.out
```
**Wynik potwierdzony testem:** `mold link test` na wyjściu, kompilacja+linkowanie **0,043 s**;
`file a.out` potwierdza poprawny plik ELF PIE dynamicznie linkowany. Dla tak małego programu
różnicy czasowej względem domyślnego linkera nie widać — przewaga `mold` rośnie z liczbą jednostek
translacji (setki/tysiące plików `.o` w dużym projekcie C++/Rust).

### Przepis 6 — mold: wrapper `-run` bez zmiany flag kompilatora

```
mold -run gcc -o a2.out a.c
./a2.out
```
**Wynik potwierdzony testem:** identyczny efekt jak przepis 5, ale bez modyfikowania flag
kompilacji projektu — przydatne przy systemach budowy, gdzie nie da się łatwo dopisać
`-fuse-ld=mold` (np. zewnętrzny Makefile bez łatwego haka na `LDFLAGS`); `mold -run` podmienia
linker przez przechwycenie wywołań na poziomie procesu potomnego.

### Przepis 7 — rr: diagnoza, czy w ogóle warto próbować (sprawdzone testem)

```
cat /proc/sys/kernel/perf_event_paranoid
```
**Wynik potwierdzony testem:** `4`. **Zasada dla agenta:** jeśli ta wartość jest `> 3`, `rr record`
zawiedzie niezależnie od pozostałych flag — sprawdź to **przed** poświęceniem czasu na budowanie
scenariusza z `rr`, zamiast odkrywać to dopiero po nieudanej próbie nagrania.

### Przepis 8 — rr: potwierdzenie dokładnego komunikatu błędu (do rozpoznania w logach)

```
gcc -g -o b b.c
rr record ./b
```
**Wynik potwierdzony testem:** `[FATAL ./src/PerfCounters.cc:384:start_counter()] rr needs
/proc/sys/kernel/perf_event_paranoid <= 3, but it is 4.` — dokładnie ten komunikat oznacza brak
uprawnień jądra, nie błąd w samym poleceniu czy w programie testowanym; agent nie powinien próbować
naprawiać tego zmianą flag `rr` (przetestowano też `rr record -n ./b` — identyczny błąd, flaga
`-n`/`--no-syscall-buffer` nie omija wymogu liczników sprzętowych).

### Przepis 9 — rr: katalog wykonanych poleceń nadal działa bez nagrywania

```
rr help
```
**Wynik potwierdzony testem:** pełna lista podkomend (`record`, `replay`, `ps`, `traceinfo`,
`dump`, `pack`...) wypisuje się normalnie — samo `rr` jako program jest zainstalowane poprawnie,
zawodzi wyłącznie **nagrywanie** z powodu ograniczenia jądra kontenera, nie błędna instalacja.

### Przepis 10 — zamiennik: zwykły gdb zamiast rr (działa w pełni)

```
gcc -g -o b b.c
gdb --batch -ex run -ex bt --args ./b
```
**Wynik potwierdzony testem:** program uruchomiony pod `gdb`, wypisał `rr test 42`, zakończył się
normalnie (`[Inferior 1 (process ...) exited normally]`, `No stack.` — bo program nie się nie
wywalił, więc backtrace jest pusty, to poprawne zachowanie dla programu bez błędu). Dla realnego
debugowania awarii: `gdb --batch -ex run -ex bt --args ./program_z_bledem` da pełny stos wywołań w
momencie crasha — to jest praktyczny odpowiednik podstawowej funkcji `rr` (zobacz stan w momencie
błędu) dostępny **bez** ograniczeń liczników sprzętowych; brakuje tylko możliwości cofania się w
czasie (`reverse-next`) i wielokrotnego odtwarzania tego samego przebiegu dla błędów
niedeterministycznych — na te przypadki nie ma dobrego zamiennika w tej piaskownicy, trzeba
zwiększyć logowanie w kodzie (print debugging) albo reprodukować na maszynie z pełnymi
uprawnieniami poza serwerem Nexusa.

### Przepis 11 — doxygen: krótki plik konfiguracyjny bez komentarzy (`-s -g`)

```
doxygen -s -g DoxyfileShort
wc -l Doxyfile DoxyfileShort
```
**Wynik potwierdzony testem:** `Doxyfile` (domyślny, z komentarzami) ma **3018** wierszy,
`DoxyfileShort` (`-s`) tylko **423** — ponad siedmiokrotnie krócej. Do wersjonowania konfiguracji
doxygen w repozytorium projektu (gdzie 3000 wierszy komentarzy wyjaśniających każdy klucz to zbędny
szum przy każdym `git diff`) używaj `-s -g`, a pełną dokumentację kluczy trzymaj w oficjalnym
podręczniku doxygen, nie w samym pliku konfiguracyjnym repozytorium.

### Przepis 12 — zamiennik `rr` dla błędów pamięci: AddressSanitizer (działa w pełni w tej piaskownicy)

```
cat > asan_test.c <<'EOF'
#include <stdlib.h>
#include <string.h>
int main() {
    char *buf = malloc(10);
    strcpy(buf, "this string is way too long for the buffer allocated above");
    return 0;
}
EOF
gcc -g -fsanitize=address -o asan_test asan_test.c
./asan_test
```
**Wynik potwierdzony testem:** kompilator już na etapie budowy ostrzegł statycznie
(`-Wstringop-overflow`: „writing 59 bytes into a region of size 10”), a uruchomienie skompilowanego
programu dało pełny raport AddressSanitizer:
```
==2534328==ERROR: AddressSanitizer: heap-buffer-overflow on address 0x7059743e001a ...
WRITE of size 59 at 0x7059743e001a thread T0
    #0 ... in memcpy ...
    #1 ... in main /.../asan_test.c:5
0x7059743e001a is located 0 bytes after 10-byte region [0x7059743e0010,0x7059743e001a)
allocated by thread T0 here:
    #0 ... in malloc ...
    #1 ... in main /.../asan_test.c:4
```
— dokładna lokalizacja błędu (plik, linia, rozmiar bufora, rozmiar zapisu) **bez potrzeby `rr`**,
bez liczników sprzętowych, w pełni działające w tej piaskownicy. Dla wielu klas błędów pamięci
(przepełnienia bufora, use-after-free, podwójne zwolnienie) sanitizery dają porównywalną wartość
diagnostyczną do tego, co dałby `rr` przy pełnym dostępie — różnica: sanitizer **wymaga** ponownej
kompilacji z flagą, `rr` (gdyby działał) nagrywałby dowolny, już skompilowany program.

## 5. Jakość, wydajność, limity, typowe błędy

- **`rr` jest zainstalowane, ale bezużyteczne do nagrywania na tym serwerze** (sekcja 2, przepisy
  7–9) — to potwierdzony, stały fakt środowiska (kontener/piaskownica ogranicza
  `perf_event_paranoid` do `4`), nie przejściowa usterka. Nie trać czasu na próby obejścia flagami
  `rr` — jedyne obejście wymaga uprawnień administratora poza zakresem zadań agenta.
  `rr replay`/`rr ps`/`rr help` działają normalnie (nie wymagają liczników), ale bez wcześniejszego
  `record` nie ma czego odtwarzać.
- **`doxygen`: domyślny `Doxyfile` ma `GENERATE_LATEX = YES`** — dla projektów bez zainstalowanej
  pełnej dystrybucji LaTeX (na tym serwerze jest `tectonic`, ale o innej składni użycia niż
  klasyczny `pdflatex`, którego doxygen próbuje wywołać wprost) zostaw `GENERATE_LATEX = NO`,
  chyba że faktycznie potrzebny PDF.
- **`ccache`: pamięć podręczna współdzielona między projektami przez `CCACHE_DIR`** — jeśli nie
  ustawisz jej jawnie per projekt, różne, niepowiązane zadania na tym samym koncie usługowym będą
  dzielić jedną pamięć podręczną w `~/.ccache` — zwykle nieszkodliwe (klucz cache uwzględnia treść
  źródła i flagi), ale utrudnia pomiar/izolację przy porównywaniu wydajności między zadaniami.
- **`mold` nie jest linkerem domyślnym** — trzeba go jawnie wskazać (`-fuse-ld=mold` albo `mold
  -run`) w każdej konfiguracji budowy; nie ma globalnego przełącznika systemowego zmieniającego
  domyślny linker dla wszystkich kompilacji na koncie.
- **Wydajność:** wszystkie cztery narzędzia same w sobie są szybkie (patrz czasy w przepisach) —
  główny koszt czasowy w realnej pracy to zawsze rozmiar właściwego projektu kompilowanego, nie
  narzut samych narzędzi.

## 6. Łączenie z innymi programami i weryfikacja wyniku

- **Łańcuch szybkiej, powtarzalnej budowy dużego projektu C++**: `cmake -DCMAKE_C_COMPILER_LAUNCHER=
  ccache -DCMAKE_CXX_COMPILER_LAUNCHER=ccache -DCMAKE_EXE_LINKER_FLAGS=-fuse-ld=mold ..` → `ninja`
  (albo `make -jN`) — `ccache` przyspiesza powtórne kompilacje niezmienionych plików, `mold`
  przyspiesza finalne linkowanie, `ninja`/`make -jN` rozdziela kompilację jednostek translacji na
  rdzenie.
- **Dokumentacja jako część CI jakości**: `doxygen Doxyfile` (z `WARN_LOGFILE`) → bramka `[ -s
  warnings.log ] && exit 1` → publikacja `html/` jako artefakt zadania (agent może oddać katalog
  `html/` jako wynik `zwroc` w `run_program`, albo spakować `tar czf dokumentacja.tar.gz html/`).
- **Diagnoza awarii bez `rr`**: `gcc -g -fsanitize=address,undefined -o prog plik.c` (sanitizery
  wykrywają wiele błędów pamięci **bez** potrzeby cofania się w czasie) → uruchom normalnie →
  ASan/UBSan wypiszą dokładne miejsce i typ błędu przy pierwszym wystąpieniu, co dla wielu klas
  błędów (przepełnienie bufora, use-after-free) daje informację porównywalną z tym, co dałby `rr`
  przy pełnym dostępie do liczników.
- **Weryfikacja wyniku**: `file plik_wynikowy` (typ i architektura binarki), `ldd plik_wynikowy`
  (biblioteki dynamiczne — pusta lista przy `-static`), `ccache --show-stats` po budowie (procent
  trafień — niski procent przy powtórnej, „czystej” budowie oznacza źle skonfigurowany
  `CCACHE_DIR` albo zmieniające się flagi kompilatora między wywołaniami, co unieważnia klucz
  cache).

## 7. Licencja

`doxygen`: **GPL v2** — wolne, użycie komercyjne bez ograniczeń (dotyczy tylko redystrybucji
zmodyfikowanego kodu samego doxygen, nie generowanej przez niego dokumentacji, która należy w
całości do autora dokumentowanego kodu). `ccache`: **GPL v3+**. `mold`: **AGPL v3** dla wersji open
source (uwaga: AGPL wymaga udostępnienia kodu źródłowego usług sieciowych korzystających z
zmodyfikowanego mold — nie dotyczy zwykłego użycia jako linker lokalny w procesie budowy, tylko
hipotetycznej dystrybucji zmodyfikowanej wersji mold jako usługi sieciowej; istnieje też płatna
licencja komercyjna mold bez wymogów AGPL dla firm chcących uniknąć jakichkolwiek wątpliwości).
`rr`: **MIT** — wolne, choć na tym serwerze funkcjonalnie bezużyteczne (sekcja 2).
