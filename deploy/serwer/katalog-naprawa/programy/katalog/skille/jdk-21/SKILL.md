---
name: jdk-21
description: Zestaw narzędzi Java Development Kit 21.0.12.1 (Eclipse Temurin LTS) — kompilacja (javac), uruchamianie (java, w tym pojedynczego pliku .java bez kompilacji, jshell), pakowanie (jar, jlink, jpackage, jmod), podpisywanie i klucze (keytool, jarsigner), analiza (javap, jdeps, javadoc, jdeprscan) oraz diagnostyka działającej JVM (jps, jcmd, jstack, jmap, jstat, jinfo, jfr, jdb). Użyj tego skilla ZAWSZE przy pracy z kodem Java lub gdy narzędzie wymaga JVM — Gradle i budowa/podpisywanie aplikacji Android w Danaco wymagają dokładnie JDK 21. Wyzwalacze: „skompiluj Javę", „uruchom .jar", „podpisz JAR/keystore", „zrzut sterty/wątków JVM", „zbuduj mały runtime Java", „REPL Javy", „javadoc". `java`/`javac` w PATH Danaco to już JDK 21; `/usr/bin/java` to osobny OpenJDK 25 (tylko JRE, bez javac).
---

# JDK 21 (Temurin) — zestaw narzędzi Java

## 1. Do czego służy i kiedy sięgać, a kiedy NIE

JDK 21 to długoterminowo wspierane (LTS) wydanie Javy w dystrybucji Eclipse Temurin (wersja
**21.0.12.1**). Na serwerze Danaco ta konkretna wersja jest **wymagana przez Gradle i narzędzia
budowania Androida** — nowszy JDK bywa niekompatybilny z Android Gradle Plugin, starszy brakuje
funkcji językowych używanych przez współczesne zależności. Poza kontekstem Android/Gradle to
kompletny zestaw ~25 narzędzi do dowolnej pracy z Javą: kompilacja, uruchamianie, pakowanie,
podpisywanie, dokumentacja, analiza zależności i diagnostyka działającej JVM.

**Mocne strony:**
- **Uruchamianie pojedynczego pliku źródłowego bez kompilacji** (`java Plik.java`, od Java 11) —
  szybkie skrypty/prototypy bez pełnego projektu Gradle/Maven (zweryfikowane).
- **`jlink`** buduje własny, minimalny runtime tylko z potrzebnych modułów (java.base ~57 MB) —
  dystrybucja narzędzia Java bez wymagania Javy u odbiorcy.
- **`jpackage`** pakuje aplikację z runtime w natywny `deb`/`rpm`/app-image (deb ~39 MB w ~18 s).
- **`keytool`+`jarsigner`** — pełny łańcuch podpisywania JAR własnym certyfikatem bez zewnętrznych
  narzędzi.
- **Diagnostyka działającej JVM** (`jps`, `jcmd`, `jstack`, `jmap`, `jstat`, `jfr`) — wgląd w stan
  procesu bez restartu, do diagnozy zawieszonej/wolnej usługi.

**Kiedy NIE używać i czym zastąpić na tym serwerze:**
- Zadanie nie dotyczy Javy/Androida/Gradle — nie ma powodu sięgać po JDK.
- Potrzebny INNY niż 21 JDK dla projektu klienta — sprawdź rejestr, nie zakładaj, że 21 pasuje.
- Dekompilacja `.class` do źródła — `javap` tylko deasembluje (bajtkod), do dekompilacji jest `jadx`.
- Testy jednostkowe/pokrycie jako bramka jakości — `bramka` NIE obsługuje Javy (tylko Python/JS/TS/
  Go/Rust); testy Java uruchamiasz przez Gradle/Maven, nie przez `bramka`.

## 2. Ścieżki na serwerze — DWIE różne Javy

| Element | Ścieżka | Uwaga |
|---|---|---|
| JDK 21 (ten skill) | `/danaco/programy/kod/java/jdk-21` (wersja: `kod/java/WERSJA`), polecenia przez nakładki `/danaco/programy/bin/<polecenie>` | pełny JDK Temurin 21.0.12.1+1 — własna kopia narzędzi agenta, widoczna też w piaskownicy `run_program`; JDK usług (`/danaco/uslugi/java`, LanguageTool) to osobna kopia, poza zasięgiem agenta |
| Osobna Java systemowa | `/usr/bin/java` | **OpenJDK 25, tylko JRE — BEZ `javac`**, poza PATH agenta |
| Rejestr | `/danaco/programy/katalog/rejestr/kod.json` (dział `kod`) i `web.json` (`jwebserver`) | 28 poleceń JDK, wszystkie z nakładką w `/danaco/programy/bin` |

Bare `java`/`javac` w PATH to JUŻ JDK 21 (zweryfikowane: `command -v java` →
`/danaco/programy/bin/java` – nakładka ustawia `JAVA_HOME` i uruchamia `kod/java/jdk-21/bin/java`). Dla Gradle/Android, gdy skrypt nadpisuje PATH albo woła
Javę pełną ścieżką, ustaw jawnie `JAVA_HOME=/danaco/programy/kod/java/jdk-21` — pomyłka z
`/usr/bin/java` (OpenJDK 25, bez `javac`) to źródło trudnych do zdiagnozowania błędów budowania.

**Pełny zestaw w `bin/`** (zweryfikowany): java, javac, jar, jarsigner, javadoc, javap, jshell,
jlink, jpackage, jmod, jimage, jdeps, jdeprscan, jcmd, jps, jstack, jmap, jstat, jinfo, jfr, jdb,
jhsdb, jconsole, jstatd, jrunscript, jwebserver, keytool, rmiregistry, serialver.

## 3. Pliki tymczasowe, cache i pamięć — KLUCZOWE na współdzielonym serwerze

- **`java` bez `-Xmx` rezerwuje ~30 GB sterty** — zweryfikowane: `MaxHeapSize = 32178700288`
  (~30 GB, 25% ze 125 GB RAM) `{ergonomic}`. Na serwerze współdzielonym **ZAWSZE ustawiaj `-Xmx`**
  (np. `-Xmx512m`), inaczej JVM zarezerwuje pamięć kosztem innych usług.
- **`keytool`/magazyny kluczy: zawsze `-keystore ŚCIEŻKA`** — domyślny `~/.keystore` jest
  niezapisywalny (od 29.09.2026 `~` jest 0750). Kieruj magazyn do `$TMPDIR` lub katalogu projektu.
- **`jshell` bez `-J-Djava.util.prefs.userRoot=...` wypisuje ostrzeżenia o preferencjach** i próbuje
  pisać do `~` — podawaj `-J-Djava.util.prefs.userRoot=$TMPDIR/prefs`.
- **Zrzuty (`jmap`/`jcmd GC.heap_dump`) i wyniki (`jlink`/`jpackage`) do `$TMPDIR`** =
  `/danaco/cache/konta/admin/tmp` — zrzut sterty potrafi ważyć GB; NIGDY do `~`. Klasy, JAR-y,
  runtime buduj w podkatalogu `$TMPDIR` albo w katalogu projektu.
- **Gradle:** jeśli w sesji brakuje `GRADLE_USER_HOME`, wczytaj `. /etc/profile.d/51-danaco-cache.sh`
  przed `gradlew` (zgodnie z `/danaco/CLAUDE.md`).

## 4. Przegląd narzędzi wg funkcji

**Kompilacja i uruchamianie:** `javac` (kompiluje `.java`→`.class`, `--release 8..21`, `-encoding
UTF-8`, `-Xlint`, `-g` dla debugowania), `java` (uruchamia klasy/`-jar`/`-m` moduły/pojedynczy
`.java`), `jshell` (REPL). **Pakowanie:** `jar` (archiwa, `--main-class`, `--release` wielowersyjne,
`--validate`), `jlink` (minimalny runtime z modułów), `jpackage` (natywny `deb`/`rpm`/app-image),
`jmod`/`jimage` (moduły niskopoziomowo). **Podpisywanie i klucze:** `keytool` (magazyny PKCS12/JKS,
pary kluczy, CSR, certyfikaty, `-cacerts`), `jarsigner` (podpis/weryfikacja JAR, `-tsa` znacznik
czasu). **Analiza:** `javap` (deasembler bajtkodu, `-c`/`-v`/`-p`), `jdeps` (zależności modułów/
pakietów, `--print-module-deps`), `javadoc` (dokumentacja HTML), `jdeprscan` (użycie przestarzałego
API). **Diagnostyka działającej JVM (Attach API):** `jps` (lista JVM + PID), `jcmd` (uniwersalne —
`Thread.print`, `GC.heap_dump`, `JFR.start`, `VM.flags`), `jstack` (wątki), `jmap` (sterta), `jstat`
(statystyki GC/klas), `jinfo` (flagi/właściwości), `jfr` (czyta nagrania Flight Recorder), `jdb`
(debuger tekstowy); `jconsole` (okno JMX – wykresy pamięci, wątków i CPU; patrz przepis 17).

## 5. Przepisy krok po kroku (przetestowane)

Przed pracą: `. /etc/profile.d/51-danaco-cache.sh; . /danaco/programy/katalog/sciezki.sh;
export TMPDIR=/danaco/cache/konta/admin/tmp`. Próby: `$TMPDIR/jdk/`.

### Przepis 1 — uruchomienie pojedynczego pliku bez kompilacji — ZWERYFIKOWANE
```bash
java -Xmx128m Witaj.java        # od Java 11: kompiluje w pamięci i uruchamia
```
Zweryfikowano: `java -Xmx128m Witaj.java` z polskim tekstem → `Zażółć gęślą jaźń: 4`. Świetne do
skryptów/prototypów bez projektu. **Zawsze `-Xmx`** (sekcja 3).

### Przepis 2 — kompilacja i uruchomienie z classpath — ZWERYFIKOWANE
```bash
javac -encoding UTF-8 -d klasy Witaj.java
java -Xmx128m -cp klasy Witaj
```
Zweryfikowano wynik. `-encoding UTF-8` OBOWIĄZKOWE przy polskich znakach w źródłach (inaczej javac
użyje domyślnego kodowania systemu i „zjadnie" diakrytyki). `--release 17` kompiluje dla starszej
JVM, `-g` dodaje informacje debugowania (wymagane przez `jdb` do zmiennych lokalnych).

### Przepis 3 — JAR wykonywalny z klasą główną — ZWERYFIKOWANE
```bash
(cd klasy && jar --create --file ../app.jar --main-class Witaj .)
java -Xmx128m -jar app.jar
```
Zweryfikowano: `jar --create --main-class` zapisuje manifest z `Main-Class`, `java -jar` uruchamia.
`jar --validate` sprawdza spójność, `jar --describe-module` opisuje JAR modułowy.

### Przepis 4 — REPL JShell (interaktywnie i ze stdin) — ZWERYFIKOWANE
```bash
echo 'System.out.println(java.time.LocalDate.now().plusDays(30));' \
  | jshell -q -J-Djava.util.prefs.userRoot=$TMPDIR/prefs -
```
Zweryfikowano: wypisuje datę. `-q` (cicho), `-` (stdin), `--class-path` do bibliotek. Bez
`-J-Djava.util.prefs.userRoot=$TMPDIR/prefs` wypisze `INFO: Created user preferences directory` i
próbuje pisać do `~` (sekcja 3). Start ~1,5 s.

### Przepis 5 — minimalny runtime (`jlink`) — ZWERYFIKOWANE
```bash
jlink --add-modules java.base,java.sql --strip-debug --no-header-files --no-man-pages \
  --compress zip-6 --output runtime
runtime/bin/java -version
```
Runtime z `java.base` ~57 MB; z `java.base,java.sql --strip-debug` ~44 MB. Moduły potrzebne
aplikacji poda `jdeps --print-module-deps` (przepis 9). Dystrybucja bez wymagania Javy u odbiorcy.
`--compress zip-6` (zakres 0..9) zmniejsza runtime kosztem czasu startu; `--strip-debug`,
`--no-header-files` i `--no-man-pages` wycinają to, czego wdrożony runtime nie potrzebuje. To
działa TYLKO dla aplikacji zmodularyzowanych albo takich, dla których `jdeps` policzy komplet
modułów — jeśli aplikacja ładuje klasy refleksją/dynamicznie, `jdeps` może przeoczyć zależność
i okrojony runtime wywali `ClassNotFoundException` w czasie działania; wtedy dodaj brakujący moduł
ręcznie do `--add-modules`.

### Przepis 6 — natywny pakiet `deb` (`jpackage`) — ZWERYFIKOWANE
```bash
jpackage --type deb -n faktury --app-version 1.0 -i lib --main-jar faktury.jar \
  --main-class pl.danaco.Main -d dist
```
Zweryfikowano wcześniej: `deb` z małym JAR ~39 MB w ~18 s (na serwerze są `dpkg-deb`, `fakeroot`,
`rpmbuild`). `--type app-image` daje katalog z launcherem bez pakietu systemowego. Pakuje aplikację
razem z własnym runtime (jlink pod spodem). Rozmiar ~39 MB bierze się właśnie z dołączonego runtime —
to cena samowystarczalności (użytkownik nie musi mieć Javy). `--icon`, `--app-version` i opis trafiają
do metadanych pakietu; sprawdź wynik `dpkg -c dist/*.deb` (lista plików) przed dystrybucją. `jpackage`
buduje pakiet dla PLATFORMY, na której działa — na tym Linuksie zrobisz `deb`/`rpm`/app-image, ale nie
instalator Windows/macOS (do tego trzeba budować na docelowym systemie).

### Przepis 7 — magazyn kluczy i podpis JAR (`keytool`+`jarsigner`) — WZORZEC
```bash
keytool -genkeypair -alias firma -keyalg RSA -keysize 3072 -validity 3650 -storetype PKCS12 \
  -keystore "$TMPDIR/firma.p12" -storepass:env HASLO -dname 'CN=Danaco, O=Danaco, C=PL'
jarsigner -keystore "$TMPDIR/firma.p12" -storepass:env HASLO \
  -tsa http://timestamp.digicert.com app.jar firma
jarsigner -verify -verbose -certs app.jar
```
**Zawsze `-keystore` w `$TMPDIR`/projekcie** (domyślny `~/.keystore` niezapisywalny). `-storepass:env
HASLO` czyta hasło ze zmiennej środowiska (nie z historii powłoki). `-tsa` dodaje znacznik czasu
(podpis ważny po wygaśnięciu certyfikatu). **Uwaga Android:** `jarsigner` podpisze APK tylko schematem
v1 — niewystarczającym dla nowych Androidów (użyj `apksigner`).

### Przepis 8 — deasemblacja bajtkodu (`javap`) — WZORZEC
```bash
javap -c -p -cp app.jar Witaj          # kod bajtowy + prywatne składowe
javap -v -cp app.jar Witaj | grep -i 'major version'   # wersja pliku .class
```
`javap` pokazuje sygnatury i bajtkod, NIE odtwarza źródła (do tego `jadx`). `-v` pokazuje pulę
stałych i wersję `.class` — przydatne, gdy „Unsupported class file version" (za nowy `.class` dla
danej JVM).

### Przepis 9 — analiza zależności modułów (`jdeps`) — WZORZEC
```bash
jdeps --print-module-deps --ignore-missing-deps app.jar     # lista modułów do jlink
jdeps --jdk-internals app.jar                                # użycie wewnętrznego API JDK (ryzyko)
```
`--print-module-deps` daje gotową listę do `--add-modules` w `jlink` (przepis 5). `--jdk-internals`
wykrywa użycie niepublicznego API JDK, które może zniknąć w nowszych wersjach.

### Przepis 10 — lista działających JVM (`jps`) — ZWERYFIKOWANE
```bash
jps -lmv        # PID + pełna klasa główna/JAR + argumenty main + opcje JVM
```
Zweryfikowano: `jps -l` listuje JVM bieżącego użytkownika (tu m.in. procesy jconsole). To PIERWSZY
krok diagnostyki — z `jps` bierzesz PID do `jcmd`/`jstack`/`jmap`/`jstat`.

### Przepis 11 — zrzut wątków i wykrycie zakleszczeń (`jstack`/`jcmd`) — WZORZEC
```bash
jstack -l <PID>                         # stosy wszystkich wątków + blokady, wykrywa deadlock
jcmd <PID> Thread.print                 # to samo przez uniwersalny jcmd
```
Do diagnozy zawieszonej/wolnej usługi Java — pokazuje, na czym stoją wątki, bez restartu procesu.
`-l` dodaje informacje o blokadach `java.util.concurrent`. Jak czytać wynik: jeśli wiele wątków stoi
w stanie `BLOCKED` na tym samym monitorze, masz rywalizację o zamek; `jstack` sam wypisze „Found one
Java-level deadlock" przy zakleszczeniu, z dokładnym cyklem wątków czekających na siebie nawzajem.
Zrób DWA zrzuty w odstępie kilku sekund i porównaj — jeśli te same wątki tkwią w tym samym miejscu,
to zawieszenie; jeśli się zmieniają, aplikacja pracuje, tylko wolno (wtedy patrz na `jstat`/JFR).

### Przepis 12 — zrzut sterty i histogram obiektów (`jmap`/`jcmd`) — WZORZEC
```bash
jmap -histo <PID> | head -20                              # top klasy wg zajętości
jcmd <PID> GC.heap_dump "$TMPDIR/sterta.hprof"            # pełny zrzut do analizy (do $TMPDIR!)
```
Zrzut `.hprof` potrafi ważyć GB — ZAWSZE do `$TMPDIR`, nie do `~`. Histogram (`-histo`) to szybka
diagnoza wycieku pamięci bez pełnego zrzutu: pokazuje, których klas jest najwięcej i ile zajmują.
Warianty diagnozy wycieku: zrób `jmap -histo` dwa razy w odstępie (rosnąca liczba instancji jednej
klasy = podejrzenie wycieku), a pełny `.hprof` otwórz w analizatorze sterty poza serwerem (Eclipse
MAT), bo sam plik to tylko surowe dane. `-dump:live` uruchamia najpierw pełne GC, więc pokazuje
obiekty faktycznie żywe (nie śmieci czekające na sprzątnięcie) — ważne przy szukaniu prawdziwego
wycieku, kosztem dłuższej pauzy aplikacji.

### Przepis 13 — statystyki GC na żywo (`jstat`) — WZORZEC
```bash
jstat -gcutil -t <PID> 1s 10        # zajętość generacji + liczba/czas GC, co 1 s, 10 próbek
```
Próbkowanie w czasie pokazuje, czy usługa spędza czas w GC (rosnący czas GC = za mała sterta lub
wyciek). Komplementarne z `jmap -histo`.

### Przepis 14 — Java Flight Recorder (`jcmd`+`jfr`) — WZORZEC
```bash
jcmd <PID> JFR.start name=prof duration=60s filename="$TMPDIR/prof.jfr"
jfr view hot-methods "$TMPDIR/prof.jfr"          # gotowa tabela najgorętszych metod
jfr print --json "$TMPDIR/prof.jfr" | jq ...     # dane do dalszej analizy
```
JFR to profiler o niskim narzucie wbudowany w JVM. `jfr view` ma gotowe widoki (`hot-methods`,
`gc-pauses`, `allocation-by-class`, `cpu-load`). Nagranie możesz też włączyć od startu przez
`-XX:StartFlightRecording`.

### Przepis 15 — dokumentacja API (`javadoc`) z polskimi znakami — WZORZEC
```bash
javadoc -d dok -encoding UTF-8 -charset UTF-8 -sourcepath src -subpackages pl.danaco
```
`-encoding` (kodowanie źródeł) I `-charset` (kodowanie wynikowego HTML) OBA na UTF-8 przy polskich
znakach. `-Xdoclint` sprawdza kompletność opisów `@param`/`@return`.

### Przepis 16 — kompilacja dla starszej JVM (`--release`) — WZORZEC
```bash
javac --release 17 -encoding UTF-8 -d klasy $(find src -name '*.java')
```
`--release 17` gwarantuje zgodność bajtkodu i API z Javą 17 (nie tylko wersję bajtkodu, ale i
dostępne API) — bezpieczniejsze niż stare `-source`/`-target`. Zakres `--release 8..21`.

### Przepis 17 — okno JMX na wirtualnym ekranie (`jconsole`) — ZWERYFIKOWANE
```bash
jconsole <PID>                # bez DISPLAY nakładka bin/jconsole sama startuje xvfb-run -a
xvfb-run -a sh -c 'jconsole <PID> & sleep 8; import -window root "$TMPDIR/jconsole.png"; kill $!'
```
`jconsole` to program okienkowy. Polecenie z `/danaco/programy/bin/jconsole` (nakładka) uruchamia go na
wirtualnym ekranie, gdy nie ma `DISPLAY`, a wprost, gdy ekran jest; argumenty przechodzą bez zmian.
Okno ma tytuł „Java Monitoring & Management Console” i klasę `sun-tools-jconsole-JConsole` – po klasie
wykryjesz je przez `xdotool search --class sun-tools-jconsole-JConsole`, a zrzut zrobisz przez `import -window root`.
Okno JMX służy do zrzutu i diagnozy z wykresami; do samych liczb użyj `jcmd` albo `jstat` (przepisy 11–13).
Program kończ przez `kill`, bo sam się nie zamknie. W `run_program` działa tak samo: JDK leży w `/danaco/programy`
(piaskownica montuje go do odczytu), a nakładka zakłada własny ekran – okno i zrzut powstają w katalogu roboczym
zadania. Połączenie z lokalnym PID kończy się na tym serwerze oknem „Secure connection failed. Retry insecurely?”
(na hoście i w piaskownicy, 30.09.2026; przyczyna nieustalona), choć sam JMX przez Attach API działa – liczby bierz z `jcmd`/`jstat`.

## 6. Łączenie z innymi programami serwera

- **Gradle / Android** — wymagają dokładnie JDK 21; ustaw `JAVA_HOME=/danaco/programy/kod/java/jdk-21`.
  To główny powód istnienia tej wersji na serwerze.
- **`bramka`** — NIE obsługuje Javy (Python/JS/TS/Go/Rust). Testy Java uruchamiaj przez Gradle/Maven
  (`gradlew test`); `bramka` obejmuje ewentualne części projektu w obsługiwanych językach.
- **`jadx`** — dekompilacja `.class`/APK do źródła (czego `javap` nie robi).
- **`apksigner`** — podpis APK schematem v2/v3 (gdzie `jarsigner` v1 nie wystarcza).
- **`jq`** — obróbka `jfr print --json`.
- **`hyperfine`** — pomiar czasu startu/wykonania programów Java (pamiętaj o `-Xmx`, by porównania
  były uczciwe).
- **`dpkg-deb`/`fakeroot`/`rpmbuild`** — używane pod spodem przez `jpackage` (obecne na serwerze).
- **Weryfikacja wyniku:** kod wyjścia, `jar --validate`, `jarsigner -verify`, `runtime/bin/java
  -version` dla `jlink`, `dpkg -c dist/*.deb` dla `jpackage`.

## 7. Wydajność i pamięć

- **Zawsze `-Xmx`** (sekcja 3) — domyślne ~30 GB na tym serwerze to realne ryzyko dla współlokatorów.
  `-Xmx512m` wystarcza większości narzędzi CLI; dla dużych aplikacji dobierz świadomie.
- **Start JVM** ma stały narzut (~0,1–1 s); `jshell` ~1,5 s. Do wielokrotnych uruchomień rozważ
  jeden proces zamiast pętli `java ...`.
- **`jlink`/`jpackage`** — jednorazowy koszt budowy (`jlink` java.base ~0,57 s; `deb` ~18 s); wynik
  to samodzielny, mały artefakt.
- **Diagnostyka (`jcmd`/`jstack`/`jmap`)** ma minimalny wpływ na działającą JVM, ale `GC.heap_dump`
  pauzuje aplikację na czas zrzutu i tworzy duży plik — rób świadomie na produkcji.
- **`-XX:+UseParallelGC`/`-XX:+UseZGC`** i inne wybory GC wpływają na czas/pamięć — mierz `jstat`.

## 8. Typowe błędy: objaw → przyczyna → naprawa

| Objaw | Przyczyna | Naprawa |
|---|---|---|
| Gradle/Android build pada dziwnie | użyto `/usr/bin/java` (OpenJDK 25, JRE) zamiast JDK 21 | `JAVA_HOME=/danaco/programy/kod/java/jdk-21`; sprawdź `java -version` |
| `javac: command not found` przez `/usr/bin` | systemowa Java to JRE bez `javac` | użyj JDK 21 z PATH/pełnej ścieżki |
| JVM zjada pamięć serwera | brak `-Xmx`, domyślnie ~30 GB | zawsze `-Xmx` (np. `-Xmx512m`) |
| polskie znaki „zjedzone" po kompilacji | brak `-encoding UTF-8` w `javac` | `javac -encoding UTF-8 ...` |
| `keytool`/`jarsigner`: `Permission denied` na `~/.keystore` | domyślny magazyn w `~` (0750) | zawsze `-keystore "$TMPDIR/..."` |
| `jshell`: `INFO: Created user preferences directory` | brak `userRoot`, próba zapisu do `~` | `-J-Djava.util.prefs.userRoot=$TMPDIR/prefs` |
| `UnsupportedClassVersionError` | `.class` skompilowany dla nowszej JVM niż uruchamiająca | `javac --release <wersja JVM>`; sprawdź `javap -v` (major version) |
| APK odrzucony przez Androida po `jarsigner` | tylko schemat podpisu v1 | użyj `apksigner` (v2/v3) |
| `jcmd`/`jstack` „nie widzi" JVM | zły PID albo inny użytkownik | `jps -l` po PID; Attach API działa dla JVM tego samego użytkownika |
| zrzut sterty zapełnia dysk | `GC.heap_dump`/`jmap -dump` do `~`/małego wolumenu | kieruj do `$TMPDIR`; usuwaj po analizie |
| `jconsole` wisi po starcie i nie pokazuje okna | polecenie wywołano wprost z JDK (`.../jdk-21/bin/jconsole`) bez ekranu (`DISPLAY` pusty) | używaj `jconsole` z PATH (nakładka zakłada wirtualny ekran) albo opakuj w `xvfb-run -a` |

## 9. Checklista

1. Środowisko: `. /etc/profile.d/51-danaco-cache.sh` (dla `GRADLE_USER_HOME`); `export TMPDIR=/danaco/cache/konta/admin/tmp`.
2. Właściwa Java: `java -version` = Temurin 21 (nie `/usr/bin/java` OpenJDK 25); dla Gradle `JAVA_HOME`.
3. **`-Xmx` przy KAŻDYM `java`** (domyślnie ~30 GB).
4. `javac -encoding UTF-8` przy polskich znakach; `-g` gdy potrzebny `jdb`.
5. `keytool`/`jarsigner` z `-keystore` w `$TMPDIR`, hasło przez `-storepass:env`.
6. `jshell` z `-J-Djava.util.prefs.userRoot=$TMPDIR/prefs`.
7. Runtime/pakiet (`jlink`/`jpackage`) i zrzuty do `$TMPDIR`, nie do `~`.
8. Diagnostyka: `jps` po PID, potem `jcmd`/`jstack`/`jmap`/`jstat`.
9. APK → `apksigner` (nie `jarsigner`); dekompilacja → `jadx` (nie `javap`).
10. Zgodność wersji: `--release` do kompilacji dla starszej JVM; `javap -v` przy błędach wersji.

## 10. Ścieżka nauki

1. **Kompiluj i uruchamiaj.** Przepisy 1–3: `java Plik.java`, `javac`+`java -cp`, JAR z `--main-class`.
   Wbij nawyk `-Xmx` i `-encoding UTF-8`.
2. **REPL.** Przepis 4 (`jshell`) — szybkie sprawdzanie API bez projektu; pamiętaj o `userRoot`.
3. **Pakowanie i dystrybucja.** Przepisy 5–6: `jlink` (minimalny runtime) → `jpackage` (natywny deb).
   Zrozum, że `jdeps --print-module-deps` daje listę modułów dla `jlink`.
4. **Podpisywanie.** Przepis 7: `keytool` (magazyn) → `jarsigner` (podpis) → weryfikacja; pułapka
   `~/.keystore` i APK v1.
5. **Analiza.** Przepisy 8–9: `javap` (bajtkod, wersja `.class`), `jdeps` (zależności, wewnętrzne API).
6. **Diagnostyka JVM.** Przepisy 10–14: `jps` → `jstack`/`jmap`/`jstat`/`jfr`. To najcenniejsza
   umiejętność przy „usługa Java wisi/zżera pamięć".
7. **Zgodność i integracja.** Sekcja 6/8: dwie Javy na serwerze, JDK 21 dla Gradle/Android, granica
   z `bramka` (Java poza jej zakresem), `apksigner`/`jadx` tam, gdzie JDK nie wystarcza.

## Licencja

OpenJDK/Temurin: **GPLv2 z wyjątkiem Classpath (GPLv2+CPE)** — wyjątek Classpath pozwala uruchamiać
i linkować własny (także zamknięty) kod z runtime bez obowiązku publikacji; bez ograniczeń dla
typowego użycia (kompilacja, uruchamianie, pakowanie aplikacji).
