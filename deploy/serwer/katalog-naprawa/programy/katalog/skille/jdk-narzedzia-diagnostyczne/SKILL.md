---
name: jdk-narzedzia-diagnostyczne
description: Osiem rzadziej używanych narzędzi diagnostycznych JDK 21 (Temurin) — `jdeprscan` (wykrywanie użycia przestarzałego API), `jhsdb` (głęboka diagnostyka JVM przez dołączenie do procesu), `jimage`/`jmod` (inspekcja obrazu modułów i budowanie własnych modułów), `jrunscript` (silniki skryptowe JVM), `jstatd`/`rmiregistry` (demony RMI do zdalnego monitoringu JVM), `serialver` (identyfikator wersji serializacji). Sięgaj po ten skill przy zadaniach: „czy ten kod używa przestarzałego API Javy", „zbuduj własny moduł JPMS", „sprawdź strukturę modułów JDK", „wylicz serialVersionUID", „dołącz się do działającej JVM po diagnostykę" — dla codziennej pracy z Javą (kompilacja, uruchamianie, `jstack`/`jmap`/`jcmd`, `keytool`) użyj skilla `jdk-21`, ten skill go uzupełnia o narzędzia spoza codziennego zestawu.
license: Eclipse Temurin (JDK 21) — GPLv2 z Classpath Exception; wolna, użycie komercyjne bez ograniczeń.
---

# jdk-narzedzia-diagnostyczne — osiem specjalistycznych narzędzi JDK 21

> **Aktualizacja 30.09.2026.** Polecenie `jrunscript` usunięto z katalogu programów: JDK 21 nie ma silnika skryptowego (`script engine for language js can not be found`, kod 8). Do skryptów użyj `jshell` albo `java Plik.java`.

## 1. Do czego służy ta paczka i jak się ma do skilla `jdk-21`

Skill `jdk-21` (osobny, już istniejący) obejmuje codzienny zestaw: `java`, `javac`, `javadoc`,
`javap`, `jar`, `jarsigner`, `jcmd`, `jdb`, `jdeps`, `jfr`, `jinfo`, `jlink`, `jmap`, `jpackage`,
`jps`, `jshell`, `jstack`, `jstat`, `keytool` — narzędzia do kompilacji, uruchamiania, budowania
paczek i podstawowej diagnostyki żywej JVM. **Ta paczka uzupełnia go o osiem narzędzi spoza tego
codziennego zestawu**, używanych rzadziej i do bardziej specjalistycznych zadań:

| Narzędzie | Do czego | Kiedy sięgać |
|---|---|---|
| `jdeprscan` | wykrywa użycie przestarzałego API JDK w skompilowanym kodzie | audyt przed migracją na nowszą wersję Javy |
| `jhsdb` | dołącza się do żywej JVM/core dumpa po głęboką diagnostykę | gdy `jstack`/`jmap` z `jdk-21` nie wystarczają (ale patrz pułapka piaskownicy, sekcja 2.2) |
| `jimage` | inspekcja/wypakowanie obrazu modułów JDK (`lib/modules`) | zrozumienie struktury samego środowiska uruchomieniowego |
| `jmod` | tworzenie/rozpakowanie plików `.jmod` (moduły JPMS) | budowa własnego, okrojonego środowiska przez `jlink` |
| `jrunscript` | uruchamia skrypty w silniku skryptowym JVM | rzadko przydatne na tym serwerze — patrz pułapka 2.5 |
| `jstatd` | demon RMI udostępniający statystyki JVM zdalnie | monitoring wielu JVM z jednego miejsca (ograniczone w piaskownicy) |
| `rmiregistry` | samodzielny rejestr RMI | infrastruktura pod `jstatd`/własne usługi RMI |
| `serialver` | wylicza `serialVersionUID` klasy | zapewnienie zgodności serializacji między wersjami klasy |

## 2. Warunki pracy agenta w piaskownicy — zastosowanie do tych ośmiu narzędzi

Zgodnie z `srodowisko-pracy-agenta.txt`: praca bez okna, wyłącznie CPU, sieć tylko przez
pośrednik na portach 80/443 (nieistotne tutaj — wszystkie demony RMI testuje się na
`127.0.0.1`), limit `run_program` 600 s domyślnie. Dla tej ósemki narzędzi kluczowe są jednak
**ograniczenia dotyczące dołączania do procesów i portów lokalnych**, potwierdzone testem:

### 2.1 `jdeprscan`, `jimage`, `jmod`, `serialver` — bez ograniczeń
Te cztery pracują wyłącznie na plikach (klasy, jary, obraz modułów) — brak jakichkolwiek
przeszkód w piaskownicy, działają identycznie jak na zwykłym stanowisku deweloperskim.

### 2.2 `jhsdb` — **dołączanie do procesu NIE działa w tej piaskownicy**, nawet do procesu potomnego
**Potwierdzone testem:** próba `jhsdb jstack --pid PID` i `jhsdb jmap --heap --pid PID` na
procesie Javy uruchomionym **w tym samym skrypcie, tej samej sesji powłoki** (czyli w najbardziej
sprzyjającym możliwym scenariuszu — proces potomny, ten sam użytkownik) kończy się:
```
ERROR: ptrace(PTRACE_ATTACH, ..) failed for PID: Operacja niedozwolona
sun.jvm.hotspot.debugger.DebuggerException: Can't attach to the process: ...
```
Kod wyjścia mimo błędu wynosi **0** — **nie polegaj na kodzie wyjścia `jhsdb`, sprawdzaj obecność
`ERROR`/`DebuggerException` w wyjściu**. Przyczyna to prawdopodobnie ograniczenie `ptrace_scope`
albo polityka piaskownicy blokująca `PTRACE_ATTACH` między dowolnymi procesami, nawet w tym samym
drzewie. **Wniosek praktyczny: `jhsdb` jest w tej piaskownicy narzędziem czysto teoretycznym dla
żywych procesów** — do diagnostyki żywej JVM używaj `jstack`/`jmap`/`jcmd` ze skilla `jdk-21`
(też korzystają z podobnych mechanizmów, ale przez natywne, prostsze API — sprawdź tam, czy
akurat one działają w tej samej piaskownicy, zanim założysz identyczne ograniczenie). `jhsdb` na
pliku **core dump** (`jhsdb jstack --core plik.core --exe java`) nie było testowane w tej sesji —
core dumpy nie są domyślnie generowane w tej piaskownicy, ale mechanizm odczytu samego pliku
(bez `ptrace`) mógłby teoretycznie działać inaczej niż dołączanie do żywego procesu.

### 2.3 `jstatd` — wymaga jawnego `java.rmi.server.hostname`, inaczej nie startuje
**Potwierdzone testem:** `jstatd` uruchomiony BEZ jawnego hostname próbuje zarejestrować się we
własnym wewnętrznym rejestrze RMI pod adresem, na który rozwiązuje się nazwa hosta serwera — na
ns341156 to **`127.0.1.1`** (nie `127.0.0.1`), pod którym nic nie nasłuchuje, więc `jstatd`
kończy się natychmiast wyjątkiem `java.rmi.ConnectException: Connection refused to host:
127.0.1.1`. **Naprawa potwierdzona testem:** dodaj `-J-Djava.rmi.server.hostname=127.0.0.1`
bezpośrednio do wywołania `jstatd` (nie tylko do klienta `jstat`) — wtedy log potwierdza
`jstatd started (bound to //:1098/JStatRemoteHost)`. Nawet po tej naprawie, próba podłączenia
`jstat` z poprawną składnią zdalną (`jstat -gcutil PID@127.0.0.1:PORT`) kończy się osobnym
błędem `MonitorException: Could not attach to PID` — **ten sam rodzaj ograniczenia dołączania co
w 2.2** ujawnia się też tutaj, mimo że komunikacja idzie przez RMI: samo wystawienie usługi RMI
działa, ale docelowy odczyt danych `perfdata` z pamięci współdzielonej procesu wciąż jest
zablokowany. Wniosek: **`jstatd`/`jstat` między procesami w tej piaskownicy nie nadają się do
faktycznego monitoringu**, ale warto umieć uruchomić sam demon poprawnie (przydatne, gdyby
piaskownica innego zadania miała łagodniejsze ograniczenia, albo do wykazania Operatorowi, że
konfiguracja usługi jest poprawna).

### 2.4 `rmiregistry` — działa w pełni, ograniczony do `127.0.0.1`
Sam rejestr RMI (bez próby faktycznego dołączania do JVM) **działa bez zastrzeżeń** — nasłuchuje,
przyjmuje połączenia lokalne. Użycie z siecią zewnętrzną (klient spoza `127.0.0.1`) nie ma sensu
w piaskownicy (sieć tylko przez pośrednik HTTP/HTTPS, nie RMI).

### 2.5 `jrunscript` — brak jakiegokolwiek silnika skryptowego w tym JDK
**Potwierdzone testem:** `jrunscript -q` (lista silników) zwraca **całkowicie pusty wynik** — w
JDK 21 nie ma już wbudowanego Nashorn (usunięty od JDK 15), a żaden zewnętrzny silnik (np.
GraalJS) nie jest doinstalowany na tym serwerze. Każda próba uruchomienia skryptu (`jrunscript
plik.js`, `jrunscript -l js -e '...'`) kończy się `script engine for language js can not be
found`, kod wyjścia **8**. **To narzędzie jest obecnie NIEFUNKCJONALNE na tym serwerze** — nie
oferuj go jako rozwiązania; do skryptowania w piaskownicy używaj `python3`/`node`/`bash`.

## 3. Uruchamianie na serwerze Nexusa

Wszystkie osiem poleceń w `PATH` przez `/danaco/programy/kod/java/jdk-21/bin/` (JDK Temurin
21.0.12.1, ten sam zestaw co skill `jdk-21`). Weryfikacja: `jdeprscan --version` → `21.0.12.1`.

## 4. Przepisy krok po kroku, per narzędzie (przetestowane 28.09.2026, katalog prób
`~/tmp/skille-proby/jdk-narzedzia-diagnostyczne/`)

### 4.1 `jdeprscan`

Opcje istotne: `--release N` (porównaj względem API danej wersji Javy, nie bieżącej), `--for-
removal` (pokaż tylko API oznaczone do usunięcia w przyszłości, nie wszystkie przestarzałe),
`--class-path`/`--module-path` (zależności skanowanej klasy).

**Przepis 1 — klasa NIE używająca żadnego przestarzałego API JDK (wynik pusty, to poprawne
zachowanie, nie błąd narzędzia).**
```bash
jdeprscan Przyklad.class
```
**Wynik potwierdzony testem:** brak jakiegokolwiek wyjścia, kod 0. **Ważne rozróżnienie
pojęciowe:** `jdeprscan` sprawdza, czy skanowana klasa **UŻYWA** przestarzałego API **z JDK**
(albo z modułów wskazanych w `--class-path`) — nie zgłasza własnych adnotacji `@Deprecated` na
metodach zdefiniowanych w tej samej klasie. Klasa, która sama siebie oznacza jako przestarzałą,
ale nie wywołuje nic przestarzałego z zewnątrz, da pusty wynik — to nie błąd, to poprawne
działanie narzędzia.

**Przepis 2 — realna detekcja użycia przestarzałego konstruktora `Integer(int)`.**
```bash
javac UzywaStarego.java   # Integer i = new Integer(42);
jdeprscan UzywaStarego.class
jdeprscan --for-removal UzywaStarego.class
```
**Wynik potwierdzony testem:** `class UzywaStarego uses deprecated method
java/lang/Integer::<init>(I)V (forRemoval=true)` — identyczny komunikat z obiema flagami, bo ten
konkretny konstruktor jest już oznaczony `forRemoval=true` (usunięcie w przyszłej wersji Javy, nie
tylko przestarzałość). Sam kompilator (`javac`) też to sygnalizuje ostrzeżeniem `[removal]` przy
kompilacji — `jdeprscan` jest przydatny głównie do skanowania **już skompilowanych** `.class`/
`.jar`, do których nie masz źródeł (np. zależności zewnętrznej), gdzie ostrzeżenia kompilatora nie
są dostępne.

### 4.2 `jhsdb`

Podkomendy istotne: `jstack` (zrzut stosów wątków), `jmap` (`--heap`, `--histo`), `jinfo`,
`debugd` (demon debugowania zdalnego), każda przyjmuje `--pid PID` (proces żywy) albo `--core
PLIK --exe java` (plik core dump). Pełne omówienie ograniczeń w sekcji 2.2 — tu formalne
przepisy potwierdzające dokładny, powtarzalny wynik.

**Przepis 1 — `jhsdb jstack` na procesie potomnym tej samej sesji powłoki.**
```bash
java Dlugi &   # klasa testowa, Thread.sleep(...)
JPID=$!
jhsdb jstack --pid $JPID
echo "kod wyjscia: $?"
```
**Wynik potwierdzony testem:** `ERROR: ptrace(PTRACE_ATTACH, ..) failed for PID: Operacja
niedozwolona`, pełny ślad wyjątku `sun.jvm.hotspot.debugger.DebuggerException`, ale **kod
wyjścia 0** — narzędzie sygnalizuje błąd wyłącznie tekstem na stdout, nie kodem powrotu.

**Przepis 2 — `jhsdb jmap --heap` na tym samym procesie — identyczna klasa błędu.**
```bash
jhsdb jmap --heap --pid $JPID
```
**Wynik potwierdzony testem:** dokładnie ten sam błąd `ptrace(PTRACE_ATTACH, ..) failed`, co
potwierdza, że ograniczenie dotyczy samego mechanizmu dołączania (`PTRACE_ATTACH`) używanego
przez wszystkie podkomendy `jhsdb` operujące na `--pid`, nie jest specyficzne dla `jstack`.
Wniosek: w tej piaskownicy `jhsdb --pid` nie ma zastosowania niezależnie od podkomendy; jedyna
potencjalnie działająca ścieżka to analiza pliku `--core` (nieprzetestowana — core dumpy nie są
tu domyślnie włączone).

### 4.3 `jimage`

Podkomendy: `extract` (rozpakuj cały obraz do katalogu), `info` (statystyki), `list`
(zawartość), `verify` (spójność).

**Przepis 1 — statystyki obrazu modułów bieżącego JDK.**
```bash
jimage info /danaco/programy/kod/java/jdk-21/lib/modules
```
**Wynik potwierdzony testem:** `Resource Count: 30743`, `Table Length: 30743`, rozmiary
sekcji indeksu — pokazuje skalę wbudowanej biblioteki standardowej jednym poleceniem, bez
rozpakowywania niczego na dysk.

**Przepis 2 — lista zawartości konkretnego modułu i kontrola spójności całego obrazu.**
```bash
jimage list /danaco/programy/kod/java/jdk-21/lib/modules | grep "java.base" | head -5
jimage verify /danaco/programy/kod/java/jdk-21/lib/modules
```
**Wynik potwierdzony testem:** `list` filtrowany przez `grep` pokazuje nagłówek `Module:
java.base` (dalej pełna lista pakietów/klas modułu — warto przekierować do pliku zamiast
oglądać w konsoli, moduł `java.base` ma tysiące wpisów); `verify` na całym obrazie zakończyło się
bez żadnego komunikatu błędu (obraz spójny) — dobra szybka bramka „czy instalacja JDK nie jest
uszkodzona" przed diagnozowaniem dziwnych błędów jako winy własnego kodu.

### 4.4 `jmod`

Podkomendy: `create`, `extract`, `list`, `describe`, `hash`. **Kluczowa, dwuwarstwowa pułapka
potwierdzona testem:**

**Przepis 1 — pierwsza próba: klasa w pakiecie domyślnym (bez `package`) — odrzucona.**
```bash
jmod create --class-path jmodklasy przyklad.jmod
# → Error: java.io.IOException: Przyklad.class in the unnamed package
```
`jmod` **odmawia** spakowania klas z domyślnego (nienazwanego) pakietu — moduły JPMS wymagają,
żeby każda klasa należała do jawnie nazwanego pakietu (`package pl.danaco.przyklad;`).

**Przepis 2 — druga próba: nazwany pakiet, ale bez `module-info.class` — wciąż odrzucona.**
```bash
jmod create --class-path jmodwyj przyklad.jmod
# → Error: java.io.IOException: module-info.class not found
```
Samo przeniesienie klasy do nazwanego pakietu **nadal nie wystarcza** — `jmod create` wymaga
też skompilowanego deskryptora modułu `module-info.class` w katalogu wejściowym.

**Przepis 3 — trzecia próba, kompletna: `module-info.java` + pakiet nazwany → sukces.**
```bash
cat > jmodsrc/module-info.java <<'EOF'
module pl.danaco.przyklad {
    exports pl.danaco.przyklad;
}
EOF
javac -d jmodwyj jmodsrc/module-info.java jmodsrc/pl/danaco/przyklad/Przyklad.java
jmod create --class-path jmodwyj --main-class pl.danaco.przyklad.Przyklad przyklad.jmod
jmod describe przyklad.jmod
jmod list przyklad.jmod
```
**Wynik potwierdzony testem:** plik **828 B** utworzony poprawnie; `describe` wypisuje
`pl.danaco.przyklad`, `exports pl.danaco.przyklad`, `requires java.base mandated`, `main-class
pl.danaco.przyklad.Przyklad`; `list` pokazuje `classes/module-info.class` i
`classes/pl/danaco/przyklad/Przyklad.class`. **Wniosek dla agenta: `jmod create` to nie „zip z
klasami" — to pełnoprawny moduł JPMS, zawsze potrzebuje `module-info.java` skompilowanego razem z
resztą źródeł**, inaczej dostaniesz jeden z dwóch błędów powyżej w zależności od tego, na którym
etapie braków jesteś.

### 4.5 `jrunscript`

**Przepis 1 — lista dostępnych silników skryptowych (pusta — potwierdza brak Nashorn/innych).**
```bash
jrunscript -q
```
**Wynik potwierdzony testem:** całkowicie pusty output — zero zarejestrowanych silników w tym
JDK. Zobacz pułapkę 2.5 — to narzędzie jest obecnie bezużyteczne na tym serwerze do faktycznego
uruchamiania skryptów.

**Przepis 2 — próba uruchomienia jawnie wskazanego silnika `js` (błąd potwierdzający brak).**
```bash
jrunscript -l js -e 'print(1+1)'
```
**Wynik potwierdzony testem:** `script engine for language js can not be found`, kod wyjścia
**8** — spójne z przepisem 1, potwierdza że nawet jawne żądanie konkretnego silnika nie pomaga,
bo żaden nie jest zainstalowany, nie chodzi o dobór domyślnego.

### 4.6 `jstatd`

**Przepis 1 — start z domyślnym hostname — awaria (pułapka 2.3).**
```bash
jstatd -J-Djava.security.policy=jstatd.policy -p 0
```
**Wynik potwierdzony testem:** `java.rmi.ConnectException: Connection refused to host:
127.0.1.1` — proces kończy się natychmiast, nie zostaje demonem.

**Przepis 2 — start z jawnym `java.rmi.server.hostname=127.0.0.1` — sukces.**
```bash
jstatd -J-Djava.rmi.server.hostname=127.0.0.1 -p 1098 -J-Djava.security.policy=jstatd.policy
```
**Wynik potwierdzony testem:** log `jstatd started (bound to //:1098/JStatRemoteHost)`, proces
pozostaje żywy (potwierdzone `ps -p`). Plik polityki bezpieczeństwa (`jstatd.policy`) z regułą
`grant { permission java.security.AllPermission; };` jest wymagany od pewnej wersji JDK — bez
niego `jstatd` odmawia startu z błędem uprawnień (zgodnie z dokumentacją narzędzia; w tej sesji
zawsze uruchamiany z tym plikiem). Pamiętaj o ograniczeniu z sekcji 2.3: nawet działający `jstatd`
nie pozwoli `jstat` faktycznie odczytać metryk zdalnego procesu w tej piaskownicy.

### 4.7 `rmiregistry`

**Przepis 1 — start na jawnie wskazanym porcie i potwierdzenie, że proces żyje.**
```bash
rmiregistry 1099 &
RPID=$!; sleep 2
ps -p $RPID -o pid,cmd
```
**Wynik potwierdzony testem:** `ps` pokazuje żywy proces `rmiregistry 1099`.

**Przepis 2 — potwierdzenie, że port faktycznie nasłuchuje (nie tylko że proces istnieje).**
```bash
(echo > /dev/tcp/127.0.0.1/1099) && echo "port 1099 odpowiada"
```
**Wynik potwierdzony testem:** `port 1099 odpowiada` — sprawdzenie samego procesu (`ps`) nie
wystarcza jako dowód, że usługa faktycznie działa (proces mógłby wisieć bez otwartego gniazda);
próba połączenia TCP jest mocniejszym potwierdzeniem. Zawsze `kill` na koniec — `rmiregistry` nie
kończy się sam.

### 4.8 `serialver`

**Przepis 1 — `serialVersionUID` własnej klasy z classpath katalogu roboczego.**
```bash
serialver -classpath . Przyklad
```
**Wynik potwierdzony testem:** `Przyklad: private static final long serialVersionUID =
-107095364776773002L;` — gotowa linijka do wklejenia wprost do kodu klasy, żeby ustabilizować
zgodność serializacji między wersjami (bez tego pola JVM liczy hash automatycznie z detali
implementacji, więc **każda** zmiana pól/metod, nawet pozornie nieistotna, może zmienić wyliczony
identyfikator i zepsuć deserializację starych danych).

**Przepis 2 — `serialVersionUID` klasy standardowej biblioteki (bez własnego kodu).**
```bash
serialver -classpath . java.lang.String
```
**Wynik potwierdzony testem:** `java.lang.String: private static final long serialVersionUID =
-6849794470754667710L;` — działa na dowolnej klasie implementującej `Serializable` widocznej w
classpath, nie tylko na własnym kodzie; przydatne przy weryfikacji zgodności formatu
serializacji z konkretną wersją JDK.

## 5. Jakość, wydajność, limity, pułapki — podsumowanie

- **Spójny wzorzec ograniczeń piaskownicy**: wszystko, co wymaga **dołączenia do żywego procesu**
  (`jhsdb` przez `ptrace`, `jstat`/`jstatd` przez pamięć współdzieloną `perfdata`) **nie działa**
  w tej piaskownicy, niezależnie od tego, czy droga jest lokalna czy przez RMI — to nie przypadek
  pojedynczego narzędzia, tylko systemowe ograniczenie środowiska. Narzędzia operujące
  wyłącznie na **plikach** (`jdeprscan`, `jimage`, `jmod`, `serialver`) działają bez zastrzeżeń.
- **`jmod create` wymaga pełnego modułu JPMS** (pakiet nazwany + `module-info.class`) — dwie
  odrębne, kolejne pułapki potwierdzone testem (sekcja 4.3), nie jedna.
- **`jrunscript` jest obecnie niefunkcjonalny** na tym serwerze (brak silników) — nie proponuj go
  jako rozwiązania zadania skryptowego.
- **`jhsdb` zwraca kod wyjścia 0 nawet po błędzie dołączenia** — zawsze sprawdzaj treść
  wyjścia (`ERROR`/`DebuggerException`), nie sam kod wyjścia.
- **`jstatd` wymaga jawnego `-J-Djava.rmi.server.hostname=127.0.0.1`** na TYM serwerze (rozwiązanie
  nazwy hosta na `127.0.1.1` psuje domyślne zachowanie) — pułapka specyficzna dla konfiguracji
  sieciowej tego serwera (`ns341156`), warta sprawdzenia ponownie, jeśli konfiguracja sieciowa się zmieni.
- **Wydajność**: wszystkie osiem narzędzi to operacje rzędu pojedynczych sekund albo szybciej
  (poza czasem kompilacji testowych klas) — żadne nie zbliża się do limitu 600 s `run_program`.

## 6. Łączenie z innymi programami serwera i weryfikacja wyniku

- **`jdk-21`** (osobny skill) — codzienna kompilacja/uruchamianie/`jstack`/`jmap`/`jcmd`; sprawdź
  tam, czy te proste mechanizmy diagnostyczne działają lepiej niż `jhsdb` w tej samej piaskownicy
  (różne implementacje dołączania do procesu mogą mieć różne ograniczenia).
- **`javap`/`jdeps`** (w skillu `jdk-21`) — analiza statyczna klas/modułów, naturalne uzupełnienie
  `jimage`/`jmod` przy pracy z modułami JPMS.
- **`jlink`** (w skillu `jdk-21`) — buduje okrojone środowisko uruchomieniowe z modułów,
  naturalny następny krok po `jmod create` (przepis 4.3).
- **Weryfikacja wyniku**: dla narzędzi plikowych — obecność i rozmiar pliku wyjściowego
  (`ls -la przyklad.jmod`) plus `describe`/`list` jako kontrola treści; dla `jdeprscan` — obecność
  albo brak linii `uses deprecated method` (obie sytuacje są poprawnym wynikiem, w zależności od
  kodu); dla demonów (`jstatd`/`rmiregistry`) — `ps -p PID` **i** próba połączenia sieciowego
  (sekcja 4.6, przepis 2), nigdy tylko jedno z tych dwóch.

## 7. Licencja

Eclipse Temurin (dystrybucja JDK 21 użyta na tym serwerze): **GPLv2 z Classpath Exception** —
wolna licencja, użycie komercyjne bez ograniczeń, Classpath Exception pozwala linkować kod
własny/zamknięty z bibliotekami JDK bez „zarażenia" GPL — identyczna sytuacja licencyjna jak w
skillu `jdk-21`, ta paczka to ten sam JDK, inny podzbiór jego narzędzi.
