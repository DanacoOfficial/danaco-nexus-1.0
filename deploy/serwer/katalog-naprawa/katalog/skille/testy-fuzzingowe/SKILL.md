---
name: testy-fuzzingowe
description: Fuzzing sterowany pokryciem i generowanie zniekształconych danych wejściowych — honggfuzz (programy natywne C/C++ kompilowane z instrumentacją, wykrywanie awarii pamięci razem z ASan/UBSan), jazzer (kod JVM: Java, Kotlin — coverage-guided fuzzing metod i parserów) i radamsa (uniwersalny mutator plików, bez kompilacji, do dowolnego programu czytającego plik/stdin). Sięgaj po ten skill, gdy trzeba sprawdzić odporność własnego parsera/biblioteki na zepsute lub złośliwe dane wejściowe, znaleźć przepełnienie bufora lub wyjątek w nieoczywistym miejscu, przygotować regresyjny zestaw „złych” plików testowych, albo wygenerować losowo zniekształcone warianty pliku (JSON, konfiguracja, format binarny) do testów odporności API czy CLI. Nie mylić z testami mutacyjnymi kodu (skill `testy-mutacyjne-i-pokrycie`) ani ze skanerem podatności gotowych usług (`nuclei`).

license: honggfuzz — Apache License 2.0. jazzer — Apache License 2.0 (Code Intelligence GmbH). radamsa — kod własny University of Oulu (OUSPG), licencja permisywna zbliżona do MIT (patrz plik LICENSE w źródłach projektu). Żadne z trzech narzędzi nie ma ograniczeń użycia komercyjnego.
---

# testy-fuzzingowe — honggfuzz, jazzer, radamsa

## 1. Do czego to służy i kiedy sięgać

Fuzzing to technika testowania, która **nie sprawdza, czy kod robi to, co ma robić** (to zadanie
testów jednostkowych i mutacyjnych), tylko **szuka danych wejściowych, przy których kod się wywala**
— segfault, przepełnienie bufora, nieobsłużony wyjątek, zawieszenie. Trzy narzędzia w tej paczce
pokrywają trzy różne sytuacje:

- **`honggfuzz`** — fuzzing **coverage-guided** (sterowany pokryciem) dla programów **natywnych**
  (C, C++, Rust przez FFI). Kompilujesz cel specjalnym wrapperem (`hfuzz-gcc`/`hfuzz-clang`), który
  wstrzykuje instrumentację śledzącą, które gałęzie kodu wykonało dane wejście — dzięki temu mutator
  nie zgaduje losowo, tylko preferuje mutacje odkrywające **nowe** ścieżki kodu. Najsilniejszy w
  parze z **AddressSanitizer** (`-fsanitize=address`), który zamienia ciche uszkodzenie pamięci w
  natychmiastowy, czytelny raport z numerem linii.
- **`jazzer`** — to samo podejście (coverage-guided, silnik zgodny z libFuzzer) dla **JVM**: Java,
  Kotlin, Scala. Cel fuzzingu to statyczna metoda `fuzzerTestOneInput(byte[] data)` (albo z
  `FuzzedDataProvider` do generowania ustrukturyzowanych typów zamiast surowych bajtów) w klasie
  skompilowanej zwykłym `javac` — **żadna specjalna instrumentacja na etapie kompilacji nie jest
  potrzebna**, jazzer instrumentuje bajtkod w locie przy starcie.
- **`radamsa`** — **generator mutacji bez kompilacji i bez pojęcia o pokryciu kodu**. Bierze plik
  (albo strumień), miesza go serią sprawdzonych w praktyce mutatorów (duplikacja fragmentu, podmiana
  liczby na wartość graniczną typu, obcięcie, powtórzenie bajtu, zamiana separatorów) i zapisuje N
  wariantów. Działa z **dowolnym** programem, który da się nakarmić plikiem albo stdinem — nie trzeba
  go kompilować ani pisać dla niego harnessu. To najszybszy pierwszy krok, zanim zainwestuje się czas
  w harness dla honggfuzz/jazzer.

**Mocne strony grupy:** wszystkie trzy pracują w pełni offline i lokalnie (żadne nie potrzebuje sieci
poza pośrednikiem, którego i tak nie używają), wszystkie mają tryb **odtworzenia konkretnego
zgłoszenia** bez ponownego uruchamiania całej sesji fuzzingu (kluczowe do triage i regresji — patrz
przepisy 7 i 11), a `honggfuzz`/`jazzer` zapisują znaleziska jako gotowe pliki wejściowe do dodania
do zestawu testów regresyjnych.

## 2. Kiedy NIE używać i czym zastąpić

- **Szukasz znanej, już opisanej podatności w gotowej usłudze** (WordPress, panel logowania,
  eksponowany port) → `nuclei` (skanowanie wg szablonów CVE/misconfiguration), nie fuzzing — fuzzing
  szuka **nieznanych** błędów we **własnym** kodzie, nie potwierdza znanych CVE w cudzym.
- **Chcesz sprawdzić, czy Twoje testy jednostkowe faktycznie wykrywają zepsucie logiki** → to zupełnie
  inny cel: skill `testy-mutacyjne-i-pokrycie` (`go-mutesting`/`infection`/`pitest` zmieniają **kod**
  i patrzą, czy testy się wywrócą; fuzzing zmienia **dane wejściowe** i patrzy, czy program się
  wywróci). Dobry projekt łączy oba: mutation testing pilnuje jakości testów, fuzzing szuka dziur w
  obsłudze wejścia.
- **Testowany kod nie czyta żadnych zewnętrznych/niezaufanych danych** (czysta logika biznesowa bez
  parsowania) → fuzzing niewiele wniesie, lepszy zwrot z testów jednostkowych i property-based.
- **Cel to analiza statyczna bez uruchamiania kodu** → `semgrep`/`pysemgrep` (wzorce podatności w
  kodzie źródłowym) albo `scancode` (licencje) — fuzzing zawsze **uruchamia** program.
- **Trzeba przetestować bibliotekę Python/Node** zamiast C/C++/JVM → żadne z tych trzech narzędzi nie
  fuzzuje bezpośrednio Pythona/Node; najbliższy odpowiednik na tym serwerze to własny harness z
  `radamsa` (generuje pliki, Twój skrypt Pythona/Node je czyta i zgłasza błąd kodem wyjścia ≠0 —
  patrz przepis 4) albo biblioteka `atheris`/`Jazzer.js` (nie ma ich w rejestrze — nie zakładaj, że są
  zainstalowane, sprawdź `pip show atheris` w konkretnym środowisku przed obietnicą).

## 3. Uruchamianie na serwerze Nexusa

| Polecenie | Ścieżka | Wersja potwierdzona |
|---|---|---|
| `honggfuzz` | `/danaco/programy/bin/honggfuzz` (→ `kod/honggfuzz/program/bin/honggfuzz`) | 2.6 |
| `hfuzz-gcc`, `hfuzz-g++`, `hfuzz-clang`, `hfuzz-clang++` | `/danaco/programy/bin/hfuzz-*` | wrappery kompilatora w tym samym katalogu co `honggfuzz` |
| `jazzer` | `/danaco/programy/bin/jazzer` | v0.30.0 |
| jar jazzera (do `--cp`) | `/danaco/programy/kod/jazzer/program/jazzer_standalone.jar` (7,2 MB, wszystko w jednym pliku — API + silnik) | — |
| `radamsa` | `/danaco/programy/bin/radamsa` | 0.8a |

Wszystkie trzy są w `PATH` przez `/danaco/programy/bin`. Do kompilacji celu dla `jazzer` wystarczy
`javac` ze standardowego JDK (`/danaco/programy/kod/java/jdk-21/bin/javac` albo `javac` z PATH) — **nie** trzeba
dodawać `jazzer_standalone.jar` do classpath na etapie kompilacji, jeśli cel korzysta tylko z
surowego `byte[]` (dopiero import `com.code_intelligence.jazzer.api.FuzzedDataProvider` wymaga jara
na classpath kompilacji, patrz przepis 10).

**Warunki piaskownicy agenta produkcyjnego — to jest sekcja, którą trzeba uczciwie przenieść do
zachowania agenta:** fuzzing z natury próbuje zająć CPU **przez cały wyznaczony czas** (to nie jest
operacja, która „kończy się szybciej przy mniejszym pliku” — kończy się dopiero na limicie czasu albo
po pierwszej awarii). W piaskownicy `run_program` z domyślnym limitem 600 s (maks. 3600 s) i tylko
CPU (bez GPU), agent **musi** jawnie ograniczyć sesję:
- `honggfuzz`: `--run_time SEKUNDY` (twardy limit czasu) i/albo `--iterations|-N LICZBA` (twardy limit
  liczby iteracji) — bez żadnego z nich `--run_time 0` oznacza **brak limitu**, sesja nie skończy się
  sama i zostanie ubita dopiero przez `timeout` z zewnątrz (mniej czytelne logi, bo proces ginie w
  środku zdania).
- `jazzer`: `-max_total_time=SEKUNDY` (analogicznie, sam z libFuzzer) — bez tego jazzer też fuzzuje
  bez końca.
- `--threads`/domyślna liczba wątków honggfuzz to „liczba CPU / 2” — na współdzielonym serwerze
  (dziesięciu autorów naraz) **zawsze podawaj `--threads` jawnie** (1–2), inaczej fuzzer zajmie połowę
  rdzeni maszyny nawet na 15-sekundowy test.
- Zawsze owijaj wywołanie w `flock /danaco/uzytkownik/admin/tmp/ciezki-proces.lock nice -n 19 ionice
  -c3 timeout N` (N = limit czasu z marginesem na `--run_time`/`-max_total_time`) — to obowiązkowa
  zasada tej partii dla każdego procesu, który realnie obciąża CPU, a fuzzing jest tego definicją.
- `radamsa` **nie jest fuzzerem uruchamiającym cel** — sama generacja N wariantów to operacja rzędu
  milisekund niezależnie od N (patrz przepis 1: `real 0m0,009s`), więc `nice`/`ionice`/`timeout` nie
  są tu wymagane; obowiązują dopiero, gdy **własną pętlą** (przepis 4) uruchamiasz nią fuzzowany
  program setki razy.

Praca zawsze bez okna, tylko CPU (`honggfuzz`/`jazzer` same wykrywają brak GPU i nie próbują go
używać), bez potrzeby modeli AI ani danych zewnętrznych — cały fuzzing dzieje się lokalnie na plikach
w katalogu roboczym zadania.

## 4. Przegląd opcji istotnych w praktyce

### 4.1 honggfuzz

| Opcja | Znaczenie |
|---|---|
| `-i KATALOG` / `-o KATALOG` | korpus wejściowy / katalog wyjściowy na nowe, ciekawe przypadki |
| `--stdin_input` / `-s` | podaje mutowane dane na **stdin** zamiast jako plik `___FILE___` — wygodne dla programów czytających `stdin` (jak `crashme` w przepisach) |
| `--persistent` / `-P`, `--instrument` / `-z` | tryby instrumentacji; **wykrywane automatycznie**, gdy binarka skompilowana `hfuzz-gcc`/`hfuzz-clang` — nie trzeba ich ustawiać ręcznie (log: „Persistent signature found”) |
| `--run_time SEK` | twardy limit czasu sesji (0 = bez limitu — patrz ostrzeżenie w sekcji 3) |
| `--iterations` / `-N` | twardy limit liczby iteracji zamiast/obok czasu |
| `--exit_upon_crash` | zakończ sesję zaraz po **pierwszej** awarii — nieocenione do szybkich testów w CI/agenta, bez tego fuzzer szuka dalej aż do `--run_time` |
| `--timeout` / `-t SEK` | ile honggfuzz czeka na pojedyncze uruchomienie celu, zanim uzna to za zawieszenie (domyślnie 1 s — dla wolniejszych programów podnieś) |
| `--threads` / `-n` | liczba wątków fuzzujących równolegle (patrz ostrzeżenie o współdzielonym serwerze) |
| `--minimize` / `-M` | zmniejsza istniejący korpus, usuwając pliki niewnoszące nowego pokrycia — **działanie niszczące na katalogu `--input`**, jeśli nie podasz osobnego `--output` |
| `--dict` / `-w PLIK` | słownik tokenów (format LibFuzzer) przyspieszający odkrywanie formatów tekstowych/strukturalnych (np. słowa kluczowe JSON/XML) |
| `--crashdir KATALOG` | gdzie zapisać zgłoszenia (domyślnie katalog roboczy) |
| `--max_file_size` / `-F` | maksymalny rozmiar generowanego pliku w bajtach (domyślnie 1 MiB — dla małych formatów binarnych warto obniżyć, żeby mutator nie marnował czasu na gigantyczne, mało prawdopodobne warianty) |

### 4.2 jazzer

| Opcja | Znaczenie |
|---|---|
| `--cp=ŚCIEŻKI` | classpath oddzielony `:` — musi zawierać skompilowaną klasę celu i (jeśli używasz `FuzzedDataProvider`) `jazzer_standalone.jar` |
| `--target_class=KLASA` | w pełni kwalifikowana nazwa klasy z metodą `fuzzerTestOneInput` |
| `-max_total_time=SEK` | twardy limit czasu (flaga stylu libFuzzer, pojedynczy `-`, nie `--`!) |
| `-artifact_prefix=ŚCIEŻKA` | prefiks nazw plików zapisywanych po awarii |
| `KATALOG` (argument pozycyjny) | katalog korpusu nasion — jazzer najpierw **odtwarza wszystkie pliki z korpusu** (więc plik już zawierający błąd wywoła awarię natychmiast, patrz przepis 9), potem dopiero zaczyna mutować |
| `--autofuzz=metoda` | tryb automatycznego fuzzingu istniejącej metody bez pisania własnego `fuzzerTestOneInput` — generuje argumenty na podstawie sygnatury (przydatne do szybkiego sprawdzenia gotowej biblioteki bez pisania harnessu) |
| `--asan=true` | pozwala fuzzować biblioteki natywne (JNI) skompilowane z ASan wywoływane z Javy |
| pojedynczy plik zamiast katalogu jako argument pozycyjny | **tryb regresji**: uruchamia dokładnie ten jeden plik przez `fuzzerTestOneInput` i kończy (kod wyjścia 77, jeśli powtórzy awarię) — patrz przepis 11 |

### 4.3 radamsa

| Opcja | Znaczenie |
|---|---|
| `-n LICZBA` / `inf` | ile wariantów wygenerować |
| `-o WZORZEC` | wzorzec nazwy pliku wyjściowego, `%n` = numer, `%s` = seed; `-` = stdout; `HOST:PORT` = wysyła przez sieć zamiast zapisywać plik |
| `-s` / `--seed LICZBA` | ziarno generatora — **to samo ziarno = identyczny wynik** (przepis 2), kluczowe do powtarzalnych testów regresyjnych |
| `-m LISTA` | które mutatory włączyć (domyślnie prawie wszystkie: `ft`, `fo`, `fn`, `num`, `ld`, `li`, `lr`... — `radamsa -l` wypisuje pełną listę z opisem) |
| `-p LISTA` | wzorce **kolejności** stosowania mutacji (`od` pojedyncza, `nd` kilka naraz, `bu` narastająco) |
| `-r` | rekurencyjnie po podkatalogach wejścia |
| `-d MS` | opóźnienie między wariantami — do trybu sieciowego, żeby nie zalać odbiorcy |
| `-l` | wypisz wszystkie mutatory/wzorce/generatory z opisem — pierwszy krok przy doborze mutatorów pod konkretny format |

## 5. Przepisy krok po kroku (przetestowane na ns341156, 2026-09-28)

Wszystkie przepisy uruchomione w `~/tmp/skille-proby/testy-fuzzingowe/`. Źródła (`crashme.c`,
`FuzzTarget.java`, `seed.json`) i skrócony dziennik pełnych przebiegów w `proby/` tego skilla.

### Radamsa (5 przepisów)

**1. Pięć mutacji tekstu z jednego seeda**
```bash
echo "Nexus agent testuje radamsa na serwerze ns341156" > seed.txt
radamsa -n 5 -o 'wynik-%n.txt' seed.txt
```
Wynik: `real 0m0,009s`, 5 plików 44–126 B. `wynik-2.txt` pokazał **dwie niezależne mutacje w jednym
wariancie** (duplikacja fragmentu na początku + podmiana liczby w środku na losowy 19-cyfrowy ciąg) —
typowe dla domyślnego trybu `-p` (kilka mutacji na przebieg), nie licz na dokładnie jedną zmianę na
plik.

**2. Powtarzalność wyniku przez `--seed`**
```bash
radamsa -n 1 --seed 42 -o a1.bin seed.txt
radamsa -n 1 --seed 42 -o a2.bin seed.txt
cmp a1.bin a2.bin && echo IDENTYCZNE
```
Wynik: `IDENTYCZNE`. Bez `--seed` radamsa losuje ziarno ze zmiennych systemowych (czas, PID) — do
zapisania w zestawie regresyjnym **zawsze zapisuj razem z plikiem wynikowym, jakim ziarnem go
wygenerowano**, inaczej nie odtworzysz dlaczego akurat ten wariant powodował awarię.

**3. Mutacja JSON — wartość graniczna liczby**
```bash
echo '{"klient":"Nexus","kwota":100,"pozycje":[1,2,3]}' > seed.json
radamsa -n 8 -o 'json-%n.json' seed.json
```
Wynik: `json-1.json` → `"kwota":128,"pozycje":[9223372036854775808,3,3]` — `9223372036854775808` to
dokładnie 2⁶³, klasyczna wartość, przy której program liczący na `int64` się przepełnia. To sedno
przewagi radamsy nad ręcznym pisaniem przypadków testowych: mutator `num` **zna** wartości graniczne
typów całkowitych i celuje w nie zamiast losować równomiernie.

**4. Pętla fuzzująca realny program (tu: `jq`) — wzorzec harnessu bez kompilacji**
```bash
for i in $(seq 1 20); do
  radamsa --seed "$i" -n 1 seed.json > probka_$i.json
  jq . < probka_$i.json > /dev/null 2>err_$i.txt || echo "ODRZUCONE: $i"
done
```
Wynik: `jq` zaakceptował 11/20 wariantów jako poprawny JSON, odrzucił 9/20. To jest **cały wzorzec
fuzzingu bez kompilacji i bez pojęcia o pokryciu**: pętla powłoki, kod wyjścia programu jako sygnał
„coś poszło nie tak”. Podmień `jq .` na własny skrypt/binarkę i `-o /dev/null` na normalne wywołanie
— reszta wzorca (pętla + sprawdzenie `$?` + zachowanie próbki przy błędzie) działa identycznie dla
Pythona, Node, dowolnego CLI. Zauważ: 9 „odrzuceń” to tu tylko niepoprawna składnia JSON (oczekiwane
i nieciekawe) — do prawdziwego testu odporności trzeba dodatkowo sprawdzać, czy program **nie
crashuje** (kod wyjścia >128 = zabity sygnałem) zamiast tylko „zwrócił błąd składni”.

**5. Generowanie startowego korpusu pod honggfuzz/jazzer**
```bash
radamsa -n 50 -o 'korpus_startowy/plik-%n.seed' seed.json
```
Wynik: 50 plików, 204 KB łącznie, `0,02` s. Dobry pierwszy krok przed sesją `honggfuzz`/`jazzer`, gdy
nie masz jeszcze zbioru prawdziwych przykładowych plików — rozszerza jeden seed w zróżnicowany zestaw
startowy, zamiast fuzzować z pojedynczego pliku (fuzzer coverage-guided i tak sam rozbuduje korpus w
trakcie sesji, ale szerszy start skraca fazę „dry run”).

### Honggfuzz (4 przepisy)

**6. Kompilacja celu z ASan przez wrapper `hfuzz-gcc`**
```bash
hfuzz-gcc -fsanitize=address -o crashme crashme.c
```
Kod źródłowy `crashme.c` (w `proby/`): czyta do 511 B ze stdin, jeśli pierwsze 4 znaki to `BOOM`,
kopiuje **cały** bufor wejściowy (do 511 B) do 64-bajtowego `buf` przez `strcpy` — klasyczne
przepełnienie stosu. Wynik kompilacji: plik ELF PIE z `debug_info`, natychmiastowy (`file` potwierdza
symbole debugowania — kluczowe, żeby ASan później wskazał numer linii, nie goły adres).

**7. Sesja fuzzingu z twardym limitem czasu i zatrzymaniem na pierwszej awarii**
```bash
mkdir -p corpus_in wyniki_honggfuzz
python3 -c "print('BOOM' + 'A'*200)" > corpus_in/seed_crash
printf 'zwykle_dane_bez_boom' > corpus_in/seed_ok
flock /danaco/uzytkownik/admin/tmp/ciezki-proces.lock nice -n 19 ionice -c3 timeout 60 \
  honggfuzz --stdin_input --run_time 15 --timeout 2 --threads 2 \
    -i corpus_in -o wyniki_honggfuzz --exit_upon_crash -- ./crashme
```
Wynik: `Persistent signature found in './crashme'. Enabling persistent fuzzing mode` (honggfuzz sam
rozpoznał binarkę skompilowaną swoim wrapperem), `Crash: saved as '.../SIGABRT.PC....fuzz'`,
podsumowanie `iterations:10 time:1 speed:10 crashes_count:1`. Awaria złapana w **niecałą sekundę i 10
iteracjach**, bo seed już zawierał gotowy trigger — uczciwie: to test wykrywania i raportowania
awarii, nie testu skuteczności poszukiwania nieznanego błędu (to zajmuje realnie minuty-godziny na
nietrywialnym formacie).

**8. Odtworzenie zgłoszenia POZA fuzzerem — pełny raport ASan**
```bash
./crashme < SIGABRT.PC.7ffff7928d2d.STACK.c7ae568ad.CODE.-6.ADDR.0.INSTR.push___\$0x0.fuzz
```
Wynik: `AddressSanitizer: stack-buffer-overflow`, `WRITE of size 65`, dokładne wskazanie `'buf' (line
5)` i `'input' (line 6) <== Memory access ... partially underflows this variable`, kod wyjścia `1`.
**To najważniejszy przepis do triage**: plik zgłoszenia zapisany przez honggfuzz to zwykły plik —
wystarczy podać go na stdin binarce (tej samej, skompilowanej z ASan) bez ponownego uruchamiania
całej sesji fuzzingu, żeby dostać pełny raport z numerem linii gotowy do wklejenia w zgłoszenie błędu.

**9. Interpretacja i dalsze kroki po znalezieniu awarii**
Plik `HONGGFUZZ.REPORT.TXT` (zapisywany automatycznie w katalogu roboczym) zbiera **wszystkie**
zgłoszenia z sesji w jednym miejscu — sprawdzaj go zamiast ręcznie zliczać pliki `SIGABRT.*`/`SIGSEGV.*`
przy dłuższych sesjach. Nazwa pliku zgłoszenia koduje typ sygnału (`SIGABRT`/`SIGSEGV`), adres PC i
hash stosu — **ten sam hash stosu = ta sama, zdeduplikowana usterka**, nawet jeśli wywołało ją wiele
różnych plików wejściowych w trakcie sesji.

### Jazzer (3 przepisy)

**10. Cel fuzzingu bez żadnej zależności — sam `javac`**
```java
public class FuzzTarget {
    public static void fuzzerTestOneInput(byte[] data) {
        if (data.length >= 4 && data[0]=='B' && data[1]=='O' && data[2]=='O' && data[3]=='M') {
            throw new RuntimeException("Znaleziono usterke testowa: sygnatura BOOM w danych wejsciowych");
        }
    }
}
```
```bash
javac FuzzTarget.java
```
Metoda przyjmująca surowy `byte[]` **nie wymaga** `jazzer_standalone.jar` na classpath kompilacji —
tylko standardowy JDK. Jar jazzera potrzebny jest dopiero, gdy chcesz `FuzzedDataProvider`
(`consumeInt()`, `consumeString()` itd. do generowania ustrukturyzowanych argumentów zamiast
ręcznego parsowania surowych bajtów) — wtedy `javac -cp jazzer_standalone.jar FuzzTarget.java`.

**11. Sesja fuzzingu z korpusem startowym — awaria, artefakt i gotowy reproducer Javy**
```bash
mkdir -p corpus_jazzer
printf 'BOOMxyz1' > corpus_jazzer/juz-boom
printf 'zwykle'   > corpus_jazzer/zwykle
flock /danaco/uzytkownik/admin/tmp/ciezki-proces.lock nice -n 19 ionice -c3 timeout 60 \
  jazzer --cp=.:/danaco/programy/kod/jazzer/program/jazzer_standalone.jar \
    --target_class=FuzzTarget -max_total_time=15 -artifact_prefix=./crash- corpus_jazzer
```
Wynik: jazzer odtwarza najpierw pliki z korpusu — `juz-boom` natychmiast rzuca wyjątek:
`== Java Exception: java.lang.RuntimeException: Znaleziono usterke testowa...`, `at
FuzzTarget.fuzzerTestOneInput(FuzzTarget.java:4)`. Jazzer **sam** zapisuje: plik artefaktu
(`crash-crash-<hash>`, tu 8 B — dokładnie bajty `BOOMxyz1`), jego postać Base64 w logu, oraz **gotowy
plik `.java`** (`Crash_<hash>.java`) — reproducer jako test JUnit do wklejenia bezpośrednio do
zestawu testów regresyjnych, bez ręcznego przepisywania.

**12. Odtworzenie KONKRETNEGO zgłoszenia w trybie regresji (bez ponownego fuzzingu)**
```bash
jazzer --cp=.:jazzer_standalone.jar --target_class=FuzzTarget crash-crash-44c76d7ea3b56fbe21f1a31bc961325ab7db4f9d
```
Wynik: `jazzer: Running 1 inputs 1 time(s) each.`, ten sam wyjątek, **kod wyjścia `77`**. Kod `77` to
stała wartość libFuzzer/jazzer oznaczająca „podane wejście powoduje awarię” — gotowa bramka do CI:
trzymaj plik artefaktu w repozytorium testów, uruchamiaj go tym poleceniem przy każdej zmianie kodu;
kod wyjścia inny niż `77` (czyli `0`) oznaczałby, że błąd **przestał** występować — albo naprawiony,
albo (gorzej) test przestał trafiać w tę samą ścieżkę kodu, co wymaga sprawdzenia ręcznego.

## 6. Jakość, wydajność, limity, typowe pułapki

- **Wydajność potwierdzona**: `radamsa` generuje pojedyncze warianty w **milisekundach**
  niezależnie od `-n` w rozsądnym zakresie (50 plików: 0,02 s). `honggfuzz`/`jazzer` na trywialnym
  celu z gotowym trigger-em w seedzie znajdują awarię w **poniżej sekundy**; realny fuzzing
  nieznanego formatu wymaga minut do godzin, żeby coverage-guided mutator „odkrył” rzadko trafianą
  gałąź kodu — planuj sesje agenta w granicach limitu `run_program` (≤3600 s), nie oczekuj cudów w
  15–30 sekundach na nietrywialnym celu.
- **Pułapka „sesja bez końca”**: `--run_time 0` (honggfuzz) i brak `-max_total_time` (jazzer) to
  **brak limitu z definicji** — w piaskownicy agenta zawsze kończy się to ubiciem przez `timeout`
  z zewnątrz w nieprzewidywalnym momencie. Zawsze ustawiaj limit **wewnątrz** wywołania narzędzia
  (`--run_time`/`-max_total_time`), a `timeout` z zewnątrz traktuj jako siatkę bezpieczeństwa z
  marginesem 30–60 s ponad wewnętrzny limit, nie jako jedyny mechanizm zatrzymania.
- **Pułapka wątków na współdzielonym serwerze**: domyślne `--threads` honggfuzz to połowa rdzeni
  maszyny — na serwerze z dziesięcioma równoległymi autorami to może być kilkanaście wątków ze
  100% CPU każdy. Zawsze `--threads 1` albo `2` w testach agenta.
- **Pułapka `--minimize` (honggfuzz)**: operacja **modyfikuje/kasuje pliki w katalogu `--input`**,
  jeśli nie podasz osobnego `--output` — nigdy nie uruchamiaj jej na jedynej kopii cennego korpusu
  bez kopii zapasowej. W testach do tego skilla flaga bywała długa na współdzielonym obciążonym
  serwerze — jeśli operacja nie kończy się w rozsądnym czasie, ubij ją `timeout`; nie jest to
  operacja krytyczna do codziennej pracy.
- **Pułapka celu bez `read()`/argumentu pliku**: `honggfuzz` bez `--stdin_input` podstawia ścieżkę
  pliku w miejsce `___FILE___` w linii poleceń celu (`-- ./program ___FILE___`) — jeśli program
  czyta z `stdin`, trzeba jawnie dodać `--stdin_input`, inaczej fuzzer poda plik jako argument, a
  program i tak czeka bezczynnie na `stdin` (fuzzer zobaczy same „timeouty”, zero prawdziwych
  awarii, mylący wynik).
- **Pułapka classpath jazzera**: flaga `-max_total_time` i podobne to składnia **stylu libFuzzer**
  (pojedynczy myślnik) — log ostrzega wprost: „libFuzzer ignores flags that start with '--'”. Flaga
  z podwójnym myślnikiem (`--cp`, `--target_class`) to własne flagi jazzera, ale limity czasu i
  liczby uruchomień dziedziczone z libFuzzera używają **pojedynczego** myślnika — pomyłka nie
  zgłasza błędu, po prostu flaga jest cicho ignorowana i sesja rusza bez limitu.
- **Jakość na poziomie studia/produkcji**: dla kodu, który trafi do klienta (parser importu danych,
  endpoint API przyjmujący plik), fuzzing 5–15 minut w `--run_time`/`-max_total_time` na commit w CI
  jest realistycznym, tanim minimum; przed premierą większego modułu wart rozważenia dłuższy przebieg
  (np. nocny, godzina+) z zapisanym, rozbudowywanym korpusem między uruchomieniami (`-i` wskazujące
  na trwały katalog, nie katalog tymczasowy kasowany po zadaniu).
- **Limit**: żadne z trzech narzędzi nie fuzzuje bezpośrednio Pythona ani JavaScriptu/TypeScriptu
  (na serwerze nie ma zainstalowanych ich odpowiedników typu `atheris`/`Jazzer.js`) — dla tych
  języków jedyna droga to wzorzec z przepisu 4 (radamsa + własna pętla wywołań) albo napisanie mostka
  w C/JVM wołającego kod docelowy.

## 7. Łączenie z innymi programami i weryfikacja wyniku

- **`radamsa` → dowolny CLI/skrypt** (przepis 4): najszybszy sposób sprawdzenia odporności
  parsera bez pisania harnessu — pętla powłoki, sprawdzenie kodu wyjścia (`$?` > 128 = zabity
  sygnałem = prawdziwa awaria, nie tylko odrzucenie z błędem walidacji).
- **`radamsa` → korpus startowy dla `honggfuzz`/`jazzer`** (przepis 5): rozszerz jeden przykładowy
  plik w zróżnicowany zestaw, zanim uruchomisz coverage-guided fuzzing.
- **`hfuzz-gcc -fsanitize=address` + `honggfuzz` → `gdb`/`rust-gdb`**: gdy raport ASan (przepis 8) nie
  wystarcza do zrozumienia przyczyny, uruchom binarkę pod debugerem z tym samym wejściem
  (`gdb -ex run -ex bt --args ./crashme < zgloszenie.fuzz`, opisane w skillu `debugery-natywne`, jeśli
  dostępny w tej edycji Nexusa) do pełnego stosu wywołań z lokalnymi zmiennymi.
- **`jazzer` → JUnit**: reproducer `.java` zapisany automatycznie po awarii (przepis 11) wkleja się
  bezpośrednio do istniejącego zestawu testów `pitest`/zwykłego JUnit — most między znaleziskiem
  fuzzera a stałym testem regresyjnym bez ręcznego przepisywania danych wejściowych.
- **Weryfikacja wyniku dla agenta**: kod wyjścia **≠ 0 i ≠ zwykły kod błędu walidacji** programu
  testowanego = prawdopodobna awaria (sygnał: 128+N, gdzie N to numer sygnału, np. 134 = SIGABRT,
  139 = SIGSEGV); dla `jazzer` **konkretnie kod 77** przy odtwarzaniu pojedynczego pliku (przepis 12)
  to jednoznaczny, udokumentowany sygnał „to wejście nadal powoduje awarię” — dobra bramka
  automatyczna w skrypcie agenta bez parsowania tekstu logu.
- **Sprzątanie po sesji**: katalogi `-o`/`-i` (honggfuzz), `-artifact_prefix` (jazzer) i wygenerowane
  warianty (radamsa) potrafią urosnąć do dziesiątek–setek KB nawet przy krótkiej sesji (tu: 204 KB na
  50 plików) — po zakończeniu zadania zostaw w wyniku tylko faktyczne zgłoszenia awarii i plik
  źródłowy celu, resztę (`.cov`, korpusy pośrednie, skompilowane binarki) usuń, jak przy każdym innym
  programie w tej piaskownicy.

## 8. Licencja

`honggfuzz` — Apache License 2.0 (Google, obecnie rozwijany pod egidą projektów bezpieczeństwa
Google), pełna swoboda użycia komercyjnego. `jazzer` — Apache License 2.0 (Code Intelligence GmbH) —
tak samo bez ograniczeń, choć część powiązanych usług komercyjnych firmy (CI Fuzz) to osobny produkt
poza zakresem samego narzędzia CLI zainstalowanego tutaj. `radamsa` — projekt akademicki fińskiego
OUSPG (Oulu University Secure Programming Group), licencja permisywna (MIT-podobna) — bez ograniczeń
użycia komercyjnego, bez telemetrii, bez zależności od sieci.

## Wrappery hfuzz w praktyce – próba kompilacji

Cztery wrappery (`hfuzz-gcc`, `hfuzz-g++`, `hfuzz-clang`, `hfuzz-clang++`, wszystkie w `/danaco/programy/bin/`) przekazują argumenty do zwykłego kompilatora (gcc 15.2 i clang 21) i dodają instrumentację pokrycia oraz bibliotekę libhfuzz. Ich `--help` jest pomocą samego kompilatora, a nie honggfuzza.

| Wrapper | Kompilator | Język |
|---|---|---|
| `hfuzz-gcc` | gcc | C |
| `hfuzz-g++` | g++ | C++ |
| `hfuzz-clang` | clang | C |
| `hfuzz-clang++` | clang++ | C++ |

Próba: `hfuzz-gcc h.c -o h_gcc`, `hfuzz-clang h.c -o h_clang`, `hfuzz-g++ h.cc -o h_gpp` i `hfuzz-clang++ h.cc -o h_cpp` dla pliku z pustym `main` – każde kończy się kodem 0 i binarką gotową do uruchomienia przez `honggfuzz -- ./binarka`. Kompilacja i uruchomienie odbywają się w katalogu tymczasowym konta. Sanitizery (`-fsanitize=address`) dopisuje się jak przy zwykłej kompilacji.
