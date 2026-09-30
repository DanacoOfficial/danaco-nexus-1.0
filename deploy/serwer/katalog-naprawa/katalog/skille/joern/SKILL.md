---
name: joern
description: Joern — konsola zapytań o graf własności kodu (Code Property Graph) i skaner podatności joern-scan dla C/C++, Java, JavaScript, Python, Go, PHP, C#, Kotlin, Ruby, Swift. Sięgaj po ten skill przy "sprawdź podatności w tym kodzie źródłowym wieloma językami naraz", "prześledź przepływ danych od wejścia użytkownika do niebezpiecznej funkcji", "własne zapytanie o strukturę/wywołania w dużej bazie kodu", "uruchom Joern jako serwer REST do zapytań programowych". Nie kompiluje kodu — buduje graf ze źródła (albo bajtkodu dla niektórych frontendów) i odpowiada na zapytania w języku Scala (CPGQL).
---

# joern — graf własności kodu i skaner podatności

## 1. Do czego służy i kiedy sięgać

Joern to **konsola analizy kodu oparta na grafie własności kodu** (Code Property Graph, CPG) —
łączy AST, graf przepływu sterowania, graf zależności danych i graf wywołań w jedną strukturę,
po której można zadawać dowolne zapytania w języku **CPGQL** (Scala-podobne DSL). `joern-scan` to
gotowy, automatyczny tryb — buduje CPG i od razu skanuje go **58 wbudowanymi regułami**
podatności bez pisania własnych zapytań.

**Mocne strony potwierdzone testem:**
- **Analiza przepływu danych (taint tracking) działa i daje precyzyjną ścieżkę**: zapytanie
  `reachableByFlows` od `argv` (wejście z linii poleceń) do argumentu `strcpy` zwróciło dokładną
  ścieżkę propagacji: `char **argv -> argv[1] -> char *wejscie -> wejscie` — nie tylko „tak/nie",
  ale **każdy krok** pośredni.
- **10 języków źródłowych potwierdzonych** w `--list-languages` (m.in. `c`, `java`, `javascript`,
  `python`, `kotlin`, `csharp`, `golang`, `php`, `rubysrc`, `swiftsrc`) — ten sam silnik zapytań
  CPGQL działa niezależnie od języka źródłowego analizowanego kodu.
- **Tryb serwera REST w pełni potwierdzony end-to-end**: `POST /query` (zapytanie asynchroniczne,
  zwraca `uuid`) → `GET /result/<uuid>` (wynik) — zweryfikowane zapytaniem `1+1`, wynik zawiera
  `val res0: Int = 2` w polu `stdout` odpowiedzi.
- `joern-scan --names <wzorzec>` pozwala **precyzyjnie wycelować** w jedną, konkretną regułę
  (potwierdzone: `--names call-to-strcpy` znalazło dokładnie użycie `strcpy`, którego **domyślny,
  niefiltrowany skan pominął** — patrz pułapka w sekcji 5).

**Kiedy NIE używać i czym zastąpić:**
- Szybki, gotowy skan Java/Kotlin bez pisania zapytań i bez narzutu budowy pełnego CPG →
  `spotbugs`/`findsecbugs`/`pmd` (skill `analiza-statyczna-java-kotlin`) — prostsze, szybsze na
  bajtkodzie/źródle Java, mniejszy próg wejścia niż nauka CPGQL.
- Głębsza analiza null/pamięć/wątki z interpretacją abstrakcyjną wartości → `infer` (osobny skill)
  — inny silnik, inne kategorie błędów, nie realizuje analizy przepływu danych między dowolnymi
  punktami kodu tak elastycznie jak CPGQL.
- Jednorazowe polecenie bez potrzeby własnych zapytań → `joern-scan` (bez pisania `.sc`) wystarczy;
  `joern` (pełna konsola) dopiero gdy potrzebne własne, niestandardowe zapytanie.

## 2. Uruchamianie na serwerze Nexusa

```
$ joern-scan --help
Version: `4.0.640`
```

Narzędzie JVM (Scala 3, `/danaco/programy/bezpieczenstwo/joern/`), praca lokalna i bezokienna.
**Krytyczna pułapka startowa:** samo `joern` (bez `--script`) uruchamia **interaktywną powłokę**
i **zawiesza** nieinteraktywny skrypt/potok w oczekiwaniu na wejście — zawsze używaj `--script
plik.sc` (wykonanie i wyjście) albo jawnie przekieruj `< /dev/null`, żeby nie zablokować
automatyzacji (potwierdzone bezpośrednim testem: bare `joern --version` samo w sobie zawiesiło cały
skrypt powłoki, bo `--version` nie jest opcją i program wszedł w tryb interaktywny czekając na
wejście).

## 3. Przegląd opcji

| Element | Znaczenie |
|---|---|
| `joern --script plik.sc` | wykonanie skryptu CPGQL i wyjście (przepisy 6-7) |
| `joern-scan --language <j> <katalog>` | build CPG + skan domyślnym zestawem reguł (przepis 3) |
| `joern-scan --names <wzorzec>` | ogranicz skan do reguł pasujących nazwą (przepis 4) |
| `joern-scan --tags <wzorzec>` | ogranicz skan do reguł z danym tagiem (przepis 5) |
| `joern-scan --list-languages` | lista obsługiwanych języków źródłowych (przepis 2) |
| `joern-scan --list-query-names` | lista wszystkich 58 dostępnych reguł skanera (przepis 8) |
| `joern --server --server-host H --server-port P` | tryb REST (przepis 9) |
| `importCode("katalog")` (w skrypcie `.sc`) | zbudowanie CPG wewnątrz sesji/skryptu |
| `cpg.method`, `cpg.call`, `.reachableByFlows(...)` | podstawowe operatory CPGQL (przepisy 6-7) |

## 4. Przepisy krok po kroku (przetestowane na serwerze)

Testy w `joern/proby/`. Plik testowy `podatny.c`:
```c
#include <string.h>
#include <stdlib.h>
void kopiuj(char *wejscie) {
    char bufor[16];
    strcpy(bufor, wejscie);
}
int main(int argc, char **argv) {
    if (argc > 1) { kopiuj(argv[1]); }
    char *p = malloc(10);
    free(p);
    free(p);
    return 0;
}
```

### Przepis 1 — wersja i pułapka trybu interaktywnego

```
$ joern --version
Warning: Unknown option --version
[program wchodzi w interaktywna powloke i zawiesza sie bez < /dev/null]
```
**Potwierdzona testem pułapka:** `joern` nie ma flagi `--version` — próba jej użycia w skrypcie
nieinteraktywnym **zawiesza cały proces** (wchodzi w REPL czekający na komendy). Wersję sprawdzaj
przez `joern-scan --help` (wypisuje `Version: ...` na starcie) albo zawsze dołączaj `< /dev/null`
przy jakimkolwiek wywołaniu `joern`/`joern-scan` w skrypcie automatyzującym.

### Przepis 2 — lista obsługiwanych języków źródłowych

```
$ joern-scan --list-languages
Available languages (case insensitive):
- swiftsrc
- csharpsrc
- golang
- csharp
- java
- pythonsrc
- php
- rubysrc
- c
- kotlin
- javascript
- python
- rust
- jssrc
- abap
- ghidra
- llvm
- newc
```
**Wynik potwierdzony testem:** 18 wpisów językowych (niektóre to warianty tego samego języka z
różnym frontendem, np. `python`/`pythonsrc`, `csharp`/`csharpsrc`) — realnie szeroki zasięg jednym
narzędziem, choć jak pokazuje przepis 10, **głębokość pokrycia regułami różni się** między
językami.

### Przepis 3 — `joern-scan`: domyślny skan bez filtrów

```
$ joern-scan --language c kod_c
Result: 3.0 : Unchecked read/recv/malloc: podatny.c:11:main
Run `joern --for-input-path kod_c` to explore interactively
```
**Wynik potwierdzony testem:** zbudowanie CPG (widoczne kroki `[INFO] Start of pass...`) i
automatyczny skan wszystkimi domyślnymi regułami znalazł **jedno** rzeczywiste zgłoszenie —
niesprawdzony wynik `malloc` użyty bez kontroli `NULL` w linii 11 (`char *p = malloc(10);` bez
`if (p != NULL)`). Wynik podaje wagę (`3.0`), krótki opis i dokładną lokalizację `plik:linia:funkcja`.

### Przepis 4 — `joern-scan --names`: precyzyjne wycelowanie w jedną regułę

```
$ joern-scan --language c --names call-to-strcpy kod_c
Result: 4.0 : Dangerous functions `strcpy` or `strncpy` used: podatny.c:5:kopiuj
```
**Wynik potwierdzony testem, ważne zestawienie z przepisem 3:** ten sam plik `podatny.c` ma
**realny** błąd przepełnienia bufora przez `strcpy(bufor, wejscie)` (linia 5, `bufor[16]` a
`wejscie` niekontrolowane) — ale **domyślny, niefiltrowany** skan z przepisu 3 **tego nie
zgłosił**! Dopiero jawne `--names call-to-strcpy` znalazło ten problem (waga `4.0`, wyższa niż
malloc). Zobacz pułapkę w sekcji 5 — nie polegaj wyłącznie na domyślnym, niefiltrowanym skanie.

### Przepis 5 — `joern-scan --tags`: filtrowanie po tagu

```
$ joern-scan --language c --tags default kod_c
Result: 3.0 : Unchecked read/recv/malloc: podatny.c:11:main
```
**Wynik potwierdzony testem:** `--tags default` dało **identyczny** wynik co brak filtra (przepis
3) — sugeruje, że domyślny (niefiltrowany) zestaw uruchamianych reguł faktycznie odpowiada tagowi
`default`, nie **wszystkim** 58 zarejestrowanym regułom naraz (stąd rozbieżność z przepisem 4,
gdzie `call-to-strcpy` musiało zostać wywołane jawnie, bo nie należy do zestawu `default`).

### Przepis 6 — `joern --script`: podstawowe zapytanie CPGQL (lista metod i wywołań)

```scala
importCode("kod_c")
println("METODY:")
cpg.method.name.l.foreach(println)
println("WYWOLANIA_STRCPY:")
cpg.call.name("strcpy").l.foreach(c => println(c.code))
```
```
$ joern --script skrypt_metody.sc < /dev/null
METODY:
kopiuj
main
<operator>.assignment
strcpy
malloc
free
...
WYWOLANIA_STRCPY:
strcpy(bufor, wejscie)
```
**Wynik potwierdzony testem:** `cpg.method.name.l` zwraca listę **wszystkich** metod **oraz**
operatorów wewnętrznych CPG (`<operator>.assignment`, `<operator>.alloc` itd. — reprezentacje
wbudowanych operacji języka jako „wywołania" w grafie); `cpg.call.name("strcpy")` filtruje
precyzyjnie po nazwie wywoływanej funkcji, `.code` zwraca oryginalny fragment kodu źródłowego.

### Przepis 7 — analiza przepływu danych (taint tracking): od `argv` do `strcpy`

```scala
importCode("kod_c")
val zrodlo = cpg.method.name("main").parameter.name("argv")
val cel = cpg.call.name("strcpy").argument(2)
val sciezki = cel.reachableByFlows(zrodlo).l
println("LICZBA_SCIEZEK: " + sciezki.size)
sciezki.foreach(p => println(p.elements.map(_.code).mkString(" -> ")))
```
```
LICZBA_SCIEZEK: 1
char **argv -> argv[1] -> char *wejscie -> wejscie
```
**Wynik potwierdzony testem — flagowa funkcja Joerna działająca poprawnie:** `reachableByFlows`
znalazło **dokładnie jedną** ścieżkę propagacji danych z niekontrolowanego wejścia programu
(`argv`, parametr `main`) przez wywołanie `kopiuj(argv[1])` aż do drugiego argumentu `strcpy`
wewnątrz `kopiuj` — z **każdym krokiem pośrednim** wypisanym po kolei. To jest dokładnie ten sam
błąd, który reguła gotowa (`call-to-strcpy`, przepis 4) wykrywa wzorcem — tu wykryty **własnym,
niestandardowym** zapytaniem śledzącym rzeczywisty przepływ danych, nie tylko obecność wywołania.

### Przepis 8 — `joern-scan --list-query-names`: pełna lista 58 reguł

```
$ joern-scan --list-query-names
Spring-Expression-Language-Injection
broadcast-to-file-write
call-to-exec
call-to-gets
call-to-scanf
call-to-strcat
call-to-strcpy
constant-array-access-no-check
external-storage-to-dex-classloader
file-operation-race
format-controlled-printf
...
```
**Wynik potwierdzony testem:** 58 reguł łącznie, wyraźnie zdominowane wzorcami **C/C++**
(`call-to-strcpy`, `call-to-gets`, `format-controlled-printf`) i kilkoma **Android-specyficznymi**
(`external-storage-to-dex-classloader`) oraz **jedną Spring/Java** (`Spring-Expression-Language-
Injection`) — realny rozkład pokazuje, że biblioteka reguł nie jest równomiernie rozłożona między
wszystkimie 18 językami z przepisu 2 (potwierdzone bezpośrednio w przepisie 10).

### Przepis 9 — tryb serwera REST: pełny cykl zapytanie → wynik

```
$ joern --server --server-host 127.0.0.1 --server-port 8382 < /dev/null &
$ curl -X POST http://127.0.0.1:8382/query -d '{"query": "1+1"}'
{"success":true,"uuid":"66495c03-..."}
$ curl http://127.0.0.1:8382/result/66495c03-...
{"success":true,"uuid":"...","stdout":"...val res0: Int = 2\n"}
```
**Wynik potwierdzony testem, pełny cykl end-to-end:** API jest **asynchroniczne** — `POST /query`
zwraca natychmiast tylko `uuid` (nie wynik), trzeba **osobno** odpytać `GET /result/<uuid>`, żeby
dostać rzeczywisty wynik (tu: `val res0: Int = 2`, poprawne obliczenie `1+1`). Bare `GET /query`
(bez POST) zwraca kod HTTP `405` (Method Not Allowed) — potwierdzone. Przydatne do integracji
Joerna jako usługi zapytań w potoku CI zamiast uruchamiania nowego procesu JVM na każde zapytanie.

### Przepis 10 — potwierdzona, ważna pułapka: pokrycie regułami skanera jest nierówne między językami

```
$ joern-scan --language java kod_java
[...]
0 + 0 changes committed from 1 parts.
```
Plik testowy Java z analogicznym, realnym błędem SQL injection (`Statement.executeQuery` z
konkatenacją niekontrolowanego wejścia — dokładnie ten sam wzorzec, który `spotbugs`/`findsecbugs`
w skillu `analiza-statyczna-java-kotlin` wykrywają bezbłędnie) dał **zero** zgłoszeń z domyślnego
`joern-scan`. **Potwierdzona pułapka:** lista 58 reguł (przepis 8) jest zdominowana wzorcami C/C++
i nie zawiera ogólnej reguły JDBC SQL injection dla Javy (jedyna reguła Java/Spring to
`Spring-Expression-Language-Injection`, dotycząca innego mechanizmu) — **obsługa języka** (budowa
CPG, przepis 2) **nie oznacza automatycznie porównywalnego pokrycia regułami skanera** w tym
języku. Dla Javy realnym rozwiązaniem pozostają `spotbugs`/`findsecbugs` (inny skill) albo własne
zapytanie CPGQL (przepis 7) napisane pod konkretny wzorzec.

### Przepis 11 — nazewnictwo katalogu roboczego (`workspace/`)

Każde `importCode`/`joern-scan` tworzy podkatalog `workspace/<nazwa-projektu>/` z zapisanym CPG
(`cpg.bin.tmp`) w katalogu, z którego uruchomiono polecenie — potwierdzone bezpośrednio: powtórne
uruchomienie na tym samym katalogu źródłowym **bez** wcześniejszego usunięcia `workspace/`
korzysta z **już zapisanego** CPG (widoczne `Loading base CPG from: .../workspace/kod_c/
cpg.bin.tmp`, `Creating working copy of CPG to be safe`) zamiast budować go od nowa — realna
oszczędność czasu przy wielokrotnych zapytaniach do tego samego kodu, ale oznacza też, że zmiany w
plikach źródłowych **nie zostaną automatycznie uwzględnione** bez `rm -rf workspace` albo flagi
`--overwrite`.

### Przepis 12 — `--overwrite`: wymuszenie ponownej budowy CPG po zmianie źródła

Skoro (przepis 11) `workspace/` cache'uje CPG między uruchomieniami, `joern-scan --overwrite
--language c kod_c` (flaga potwierdzona w `--help`, wymusza przebudowę) jest właściwym sposobem
ponownego skanowania po edycji plików źródłowych — bez tego kolejne uruchomienia na zmienionym
kodzie mogłyby cicho analizować **starą**, zapisaną wersję CPG zamiast aktualnego stanu plików.

## 5. Jakość, wydajność, limity, typowe błędy

- **Potwierdzona, kluczowa pułapka: domyślny (niefiltrowany) `joern-scan` NIE uruchamia wszystkich
  58 reguł** (przepisy 3-5, 8) — znaleziono realny, poważny błąd (`strcpy`, waga 4.0) **pominięty**
  przez domyślny skan, wykryty dopiero `--names call-to-strcpy` jawnie. **Nie polegaj na samym
  `joern-scan bez flag` jako pełnym skanie** — dla krytycznych wzorców (przepis 8 daje pełną listę
  nazw) uruchom też jawnie `--names`/własne zapytanie CPGQL.
- **Pokrycie regułami skanera jest nierówne między językami** (przepis 10) — obsługa budowy CPG
  dla danego języka (przepis 2) nie gwarantuje porównywalnej liczby/jakości reguł bezpieczeństwa
  dla tego języka; sprawdź `--list-query-names` pod kątem realnie istotnych wzorców przed
  poleganiem na samym `joern-scan` dla języka innego niż C/C++.
- **Bare `joern` bez `--script`/`< /dev/null` zawiesza automatyzację** (przepis 1) — zawsze jedno
  z tych dwóch w skryptach nieinteraktywnych.
- **`workspace/` cache'uje CPG między uruchomieniami** (przepis 11) — `--overwrite` (przepis 12)
  wymusza świeżą analizę po zmianie źródła.
- **Wydajność potwierdzona testem:** JVM ze Scala 3 + setki jarów w classpath — narzut startowy
  rzędu kilkunastu sekund na **każde** uruchomienie (`joern`/`joern-scan`), niezależnie od rozmiaru
  analizowanego kodu; budowa CPG dla trywialnego, jednoplikowego przykładu C/Java — dodatkowe
  sekundy. Przy wielu kolejnych zapytaniach do tego samego kodu **tryb serwera** (przepis 9) albo
  interaktywna sesja `joern` unikają powtarzania tego narzutu startowego przy każdym zapytaniu.
- **Ciężkie, wielojarowe uruchomienie JVM** — zawsze przez `flock .../ciezki-proces.lock nice -n 19
  ionice -c3 timeout N` na tym współdzielonym serwerze, zgodnie z zasadami partii.

## 6. Łączenie z innymi programami

- **Skan wielu języków w jednym potoku**: `joern-scan --language <j> <katalog>` (przepis 3) dla
  C/C++ jako pierwsza, szybka bramka → dla Java/Kotlin przełącz na `spotbugs`/`findsecbugs`
  (skill `analiza-statyczna-java-kotlin`, lepsze pokrycie tego akurat języka, przepis 10) zamiast
  wymuszać wszystko przez Joerna.
- **Zapytanie niestandardowe jako uzupełnienie gotowego skanera**: gdy `joern-scan --list-query-
  names` (przepis 8) nie ma reguły pasującej do wzorca specyficznego dla projektu klienta — napisz
  własne zapytanie `reachableByFlows` (przepis 7) precyzyjnie pod ten wzorzec, zamiast czekać na
  aktualizację bazy reguł.
- **Integracja z CI przez serwer REST**: `joern --server` (przepis 9) uruchomiony raz jako usługa
  → wiele zapytań `curl POST /query` + `GET /result` z różnych etapów potoku budowania bez
  ponownego narzutu startowego JVM za każdym razem.
- **Weryfikacja wyniku**: zawsze porównaj wynik CPGQL z niezależnym narzędziem tego samego języka
  (jak w przepisie 4 kontra `analiza-statyczna-java-kotlin` dla Javy) — zbieżność dwóch
  niezależnych silników na tym samym problemie to silny sygnał, że to nie fałszywy alarm.

## 7. Licencja

Joern: **licencja Apache 2.0** — w pełni wolne narzędzie open source (ShiftLeft / Joern.io),
bez ograniczeń użycia komercyjnego w procesach audytu bezpieczeństwa Danaco.

## Polecenie joern-parse – budowa grafu bez powłoki joern

`joern-parse` (`/danaco/programy/bin/joern-parse`) jest samodzielnym krokiem budowy grafu własności kodu (CPG). Z kodu źródłowego tworzy plik binarny, który potem otwiera `joern` (zapytania CPGQL) albo czytają `joern-scan` i serwer REST. Warto go użyć, gdy graf ma powstać w skrypcie lub CI, bez uruchamiania interaktywnej powłoki.

| Opcja | Znaczenie |
|---|---|
| `[input]` | plik albo katalog ze źródłami (język zgadywany z rozszerzeń) |
| `-o`, `--output` | nazwa pliku wynikowego (bez tej opcji `cpg.bin` w bieżącym katalogu) |
| `--language` | wymuszony język źródła; lista dozwolonych wartości: `--list-languages` |
| `--namespaces` | tylko wskazane przestrzenie nazw (lista rozdzielona przecinkami) |

Próba na serwerze (katalog z jednym plikiem `a.c`, wynik w katalogu tymczasowym konta):

```
joern-parse katalog_ze_zrodlami -o /danaco/cache/konta/admin/tmp/cpg.bin
```

Wynik: komunikat „Successfully wrote graph to: …”, plik ok. 70 kB dla kilkuwierszowego programu. Wczytanie: `joern /danaco/cache/konta/admin/tmp/cpg.bin`. Graf należy budować w katalogu tymczasowym albo w katalogu projektu, nigdy w katalogu domowym konta.
