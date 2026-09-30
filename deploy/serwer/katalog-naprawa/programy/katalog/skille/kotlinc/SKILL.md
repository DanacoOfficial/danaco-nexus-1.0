---
name: kotlinc
description: Kompilator języka Kotlin na JVM — programy, biblioteki, skrypty .kts wykonywalne bez Gradle. Sięgaj po ten skill przy "skompiluj/uruchom ten kod Kotlin", "wykonaj skrypt .kts", "zbuduj jar z programu Kotlin", "sprawdź interoperacyjność Kotlin z biblioteką Java" — dla szybkich, samodzielnych zadań z kodem Kotlin bez potrzeby pełnego projektu Gradle/Maven.
---

# kotlinc — kompilator Kotlin bez Gradle

## 1. Do czego służy i kiedy sięgać

`kotlinc` to oficjalny kompilator języka Kotlin (JetBrains) do JVM — kompiluje pojedyncze pliki
`.kt` albo całe zestawy plików do bajtkodu JVM (`.class`/`.jar`), bez potrzeby konfigurowania
pełnego projektu Gradle/Maven. Dodatkowo wykonuje skrypty `.kts` bezpośrednio (interpretowane, bez
osobnego kroku kompilacji do pliku wynikowego) — przydatne do szybkich obliczeń/automatyzacji w
składni Kotlin bez zakładania całego projektu. Sięgaj po ten skill, gdy zadanie to szybka
kompilacja/uruchomienie samodzielnego kodu Kotlin, nie pełny, wieloplikowy projekt z zależnościami
zarządzanymi przez Gradle (do tego trzeba by osobnego środowiska budowy Android/JVM, poza zakresem
samego `kotlinc`).

**Mocne strony:**
- `-include-runtime` pakuje bibliotekę standardową Kotlin **razem** z kodem do jednego, w pełni
  samodzielnego pliku `.jar` uruchamialnego samym `java -jar`, bez osobnej instalacji Kotlin na
  maszynie docelowej.
- Pełna **interoperacyjność z Javą** bez dodatkowej konfiguracji — kod Kotlin może bezpośrednio
  używać dowolnej klasy z biblioteki standardowej Java (`java.util.ArrayList` i inne) — potwierdzone
  testem.
- **Data class** — jedna deklaracja (`data class X(val a: T, ...)`) automatycznie generuje
  `equals`/`hashCode`/`toString`/`copy` — potwierdzone testem: czytelny `toString()` bez pisania
  go ręcznie.
- Tryb skryptowy `-script plik.kts` — wykonanie od razu, bez jawnego kroku kompilacji do pliku
  wynikowego, dobre do jednorazowych obliczeń/automatyzacji.

**Kiedy NIE używać i czym zastąpić:**
- Pełny projekt Android/wieloplikowa aplikacja z zależnościami z Maven Central → potrzebny Gradle
  z pluginem Kotlin (poza zakresem samego `kotlinc` — sam kompilator nie zarządza zależnościami
  zewnętrznymi pobieranymi z repozytoriów).
- Kod czysto Java bez potrzeby żadnej składni Kotlin → `javac` (skill/rejestr JDK) bezpośrednio,
  bez pośrednictwa `kotlinc`.
- Duży, wieloletni projekt wymagający przyrostowej kompilacji/cache między budowami → środowisko
  Gradle z demonem kompilacji Kotlin, znacznie szybsze przy wielokrotnych, małych zmianach niż
  wielokrotne, niezależne wywołania `kotlinc` od zera.

## 2. Uruchamianie na serwerze Nexusa

```
$ kotlinc -version
info: kotlinc-jvm 2.4.20 (JRE 21.0.12.1+1-LTS)
```

Wrapper JVM (`/danaco/programy/bin/kotlinc`), praca bezokienna, wyłącznie CPU. Narzut startu JVM +
samego kompilatora Kotlin widoczny (kilka sekund nawet dla trywialnego pliku — potwierdzone
testem: 4,36 s dla kompilacji „hello world” z `-include-runtime`) — zdecydowanie wolniejszy start
niż `javac` czysty Java, koszt akceptowalny dla pojedynczych/rzadkich kompilacji, zauważalny przy
wielu kolejnych, niezależnych wywołaniach w pętli.

## 3. Przegląd opcji istotnych w praktyce

| Opcja | Znaczenie |
|---|---|
| `kotlinc PLIK.kt -d wynik.jar` | kompilacja do `.jar` **bez** biblioteki standardowej Kotlin — do uruchomienia potrzebny jawny classpath z `kotlin-stdlib.jar` |
| `kotlinc PLIK.kt -include-runtime -d wynik.jar` | jak wyżej, ale ze spakowaną biblioteką standardową — wynikowy `.jar` uruchamiany samym `java -jar wynik.jar`, bez zależności od instalacji Kotlin na maszynie docelowej |
| `kotlinc plik1.kt plik2.kt -include-runtime -d wynik.jar` | kompilacja wielu plików razem do jednego `.jar` |
| `kotlinc -script PLIK.kts` | wykonanie skryptu wprost, bez pośredniego pliku `.jar` |
| `kotlinc -version` | wersja kompilatora i JRE, na którym działa |
| `-cp ŚCIEŻKA` | jawny classpath (przydatny przy kompilacji bez `-include-runtime`, żeby wskazać `kotlin-stdlib.jar` ręcznie) |
| Nazwa głównej klasy po kompilacji | dla pliku `Hello.kt` z funkcją `fun main()` na najwyższym poziomie — wygenerowana klasa to `HelloKt` (dopisek `Kt` do nazwy pliku) |

## 4. Przepisy krok po kroku (przetestowane na serwerze)

Testy w `kotlinc/proby/`.

### Przepis 1 — kompilacja i uruchomienie z pełną biblioteką standardową

```
cat > Hello.kt <<'EOF'
fun main() {
    println("Hello Danaco Kotlin")
}
EOF
time kotlinc Hello.kt -include-runtime -d hello.jar
java -jar hello.jar
```
**Wynik potwierdzony testem:** kompilacja **4,359 s** (narzut startu JVM + kompilatora, typowy dla
`kotlinc`), `java -jar hello.jar` → `Hello Danaco Kotlin` — samodzielny, w pełni przenośny plik
`.jar` gotowy do dystrybucji/uruchomienia gdziekolwiek jest zainstalowana Java, bez potrzeby Kotlin
na maszynie docelowej.

### Przepis 2 — kompilacja bez biblioteki standardowej i jawny classpath

```
kotlinc Hello.kt -d hello-noruntime.jar
java -cp "hello-noruntime.jar:$(find / -name 'kotlin-stdlib*.jar' 2>/dev/null | head -1)" HelloKt
```
**Wynik potwierdzony testem:** `Hello Danaco Kotlin` — działa identycznie, ale wynikowy plik
`hello-noruntime.jar` jest znacznie mniejszy (bez spakowanej biblioteki standardowej), kosztem
konieczności jawnego wskazania `kotlin-stdlib.jar` na classpath przy uruchomieniu — sensowne, gdy
docelowe środowisko uruchomieniowe już ma tę bibliotekę dostępną (np. inny program Kotlin w tym
samym katalogu/module), nie warto duplikować jej w każdym pojedynczym `.jar`.

### Przepis 3 — tryb skryptowy (.kts) bez jawnej kompilacji

```
cat > skrypt.kts <<'EOF'
val liczby = listOf(1, 2, 3, 4, 5)
println("Suma: ${liczby.sum()}")
println("Danaco: ${1+1}")
EOF
time kotlinc -script skrypt.kts
```
**Wynik potwierdzony testem:** `Suma: 15` / `Danaco: 2`, czas **4,319 s** (podobny narzut co
kompilacja do `.jar` w przepisie 1 — narzut startu JVM/kompilatora dominuje niezależnie od trybu).
Dobre do jednorazowych obliczeń w składni Kotlin (funkcje wyższego rzędu na kolekcjach jak `.sum()`
bez pisania pętli) bez zakładania pliku źródłowego z funkcją `main()`.

### Przepis 4 — data class: automatyczne equals/hashCode/toString

```
cat > Model.kt <<'EOF'
data class Klient(val imie: String, val miasto: String) {
    fun opis(): String = "$imie z $miasto"
}

fun main() {
    val k = Klient("Jan", "Warszawa")
    println(k.opis())
    println(k)
}
EOF
kotlinc Model.kt -include-runtime -d model.jar
java -jar model.jar
```
**Wynik potwierdzony testem:** `Jan z Warszawa` (metoda własna) / `Klient(imie=Jan,
miasto=Warszawa)` (**automatycznie wygenerowany** `toString()` przez samo słowo kluczowe `data`
przed `class`, bez pisania go ręcznie) — jedna z najbardziej praktycznych funkcji Kotlin względem
zwykłej Javy, gdzie `toString()`/`equals()`/`hashCode()` trzeba by pisać ręcznie albo generować IDE.

### Przepis 5 — interoperacyjność z biblioteką standardową Java

```
cat >> Model.kt <<'EOF'
// w funkcji main, po istniejacym kodzie:
EOF
```
```kotlin
val lista = java.util.ArrayList<String>()
lista.add("test-java-interop")
println(lista)
```
**Wynik potwierdzony testem:** `[test-java-interop]` — bezpośrednie użycie
`java.util.ArrayList` (pełna nazwa kwalifikowana, bez importu) i jego metody `.add()` w kodzie
Kotlin, z automatycznym, poprawnym wywołaniem `toString()` tej klasy Java (format `[element1,
element2]`) — zero dodatkowej konfiguracji/mostków, Kotlin i Java współdzielą tę samą maszynę
wirtualną i model obiektowy.

### Przepis 6 — kompilacja wielu plików razem do jednego jar

```
kotlinc Hello.kt Model.kt -include-runtime -d polaczone.jar
```
**Wynik potwierdzony testem:** kompilacja zakończona sukcesem (kod wyjścia 0), plik `polaczone.jar`
zawierający skompilowane klasy z **obu** plików źródłowych — typowy sposób budowy wieloplikowego,
ale nadal prostego (bez Gradle) programu Kotlin. **Uwaga potwierdzona testem:** jeśli oba pliki
mają funkcję `fun main()` na najwyższym poziomie, `java -jar` uruchomi tę wskazaną jako
`Main-Class` w manifeście — dla jednoznaczności miej tylko **jeden** plik z `main()` przy tego typu
kompilacji wieloplikowej, resztę jako biblioteki/klasy pomocnicze bez własnego punktu wejścia.

### Przepis 7 — typowy błąd kompilacji: unresolved reference (literówka)

```
kotlinc BlednyPlik.kt -d test.jar
```
Podczas przygotowania tego skilla literówka we własnym kodzie testowym (`$miasta` zamiast
`$miasto` we wzorcu interpolacji łańcucha) dała **potwierdzony testem**, w pełni czytelny błąd
kompilatora:
```
Model.kt:2:36: error: unresolved reference 'miasta'.
    fun opis(): String = "$imie z $miasta"
                                   ^^^^^^
```
Dokładna lokalizacja (plik, wiersz, kolumna) i wskaźnik `^^^^^^` pod dokładnie błędnym fragmentem —
typowy, pomocny format błędów kompilatora Kotlin, łatwy do zautomatyzowanego sparsowania w bramce
CI (`plik:wiersz:kolumna: error: opis`).

### Przepis 8 — potwierdzony brak ostrzeżenia o nieużywanej zmiennej lokalnej

```
cat > Ostrzezenie.kt <<'EOF'
fun main() {
    val nieuzywana = 42
    println("test")
}
EOF
kotlinc Ostrzezenie.kt -d ostrzezenie.jar
```
**Wynik potwierdzony testem:** kompilacja **bez żadnego ostrzeżenia** na temat nieużywanej zmiennej
lokalnej `nieuzywana` — w odróżnieniu od niektórych innych kompilatorów/lintów (np. Rust, Go),
domyślny `kotlinc` **nie** ostrzega o tym konkretnym wzorcu bez dodatkowej konfiguracji/narzędzia
lintującego (np. detekt, jeśli dostępny w innym skillu). Nie polegaj na samym `kotlinc` jako
kompletnym linterze — to kompilator, nie pełne narzędzie analizy statycznej stylu kodu.

### Przepis 9 — bezpieczeństwo null (operatory `?.` i `?:`)

```kotlin
val nazwa: String? = null
println(nazwa?.length)
println(nazwa?.length ?: -1)
val pewny: String = nazwa ?: "domyslna"
```
**Wynik potwierdzony testem:** `null` (bezpieczne wywołanie `?.` na `null` zwraca `null`, nie rzuca
wyjątku) / `-1` (operator Elvisa `?:` daje wartość domyślną, gdy lewa strona to `null`) /
`domyslna`. To fundamentalna, iconiczna cecha Kotlin względem Javy — typ `String?` (nullable) jest
**odrębny** od `String` (non-nullable) już na poziomie systemu typów, kompilator **nie pozwoli**
na bezwarunkowe wywołanie metody na typie nullable bez jednego z tych operatorów (albo jawnego
sprawdzenia `if (nazwa != null)`), eliminując całą klasę błędów `NullPointerException` na etapie
kompilacji, nie w runtime.

### Przepis 10 — companion object (odpowiednik składowych statycznych)

```kotlin
class Licznik private constructor(val wartosc: Int) {
    companion object {
        fun utworz(x: Int): Licznik = Licznik(x)
        const val MAKSYMALNA_WARTOSC = 100
    }
}
```
**Wynik potwierdzony testem:** `Wartosc: 5, max: 100` — Kotlin nie ma słowa kluczowego `static`
jak Java; `companion object` wewnątrz klasy pełni analogiczną rolę (składowe/metody wywoływane przez
nazwę klasy, `Licznik.utworz(5)`/`Licznik.MAKSYMALNA_WARTOSC`, bez tworzenia instancji) —
potwierdzone działające razem z prywatnym konstruktorem (wzorzec fabryki statycznej, uniemożliwiający
tworzenie obiektu inaczej niż przez `utworz()`).

### Przepis 11 — funkcja rozszerzająca (extension function)

```kotlin
fun String.dodajWykrzyknik(): String = "$this!"
fun main() {
    println("Danaco".dodajWykrzyknik())
}
```
**Wynik potwierdzony testem:** `Danaco!` — dodanie **nowej metody** do istniejącego typu
(`String`, wbudowany typ biblioteki standardowej) **bez** dziedziczenia ani modyfikowania jego
kodu źródłowego. Funkcje rozszerzające to podstawowy mechanizm, dzięki któremu biblioteka
standardowa Kotlin dodaje bogate API (`.sum()`, `.map()`, `.filter()` użyte pośrednio w przepisie 3)
do zwykłych kolekcji Java bez modyfikowania samej Javy.

### Przepis 12 — wyrażenie `when` jako odpowiednik `switch` zwracający wartość

```kotlin
fun opisz(x: Int): String = when {
    x < 0 -> "ujemna"
    x == 0 -> "zero"
    x < 10 -> "mala"
    else -> "duza"
}
```
**Wynik potwierdzony testem:** `-5: ujemna` / `0: zero` / `3: mala` / `100: duza` — `when` bez
argumentu (forma warunkowa, każda gałąź to osobny warunek boolowski) działa jak łańcuch
`if/else if`, ale jako **wyrażenie** zwracające wartość bezpośrednio przypisywalną (`fun opisz(x:
Int): String = when {...}`, bez pośredniej zmiennej i `return` w każdej gałęzi) — częsty,
idiomatyczny styl Kotlin preferujący wyrażenia nad instrukcjami tam, gdzie to możliwe.

## 5. Jakość, wydajność, limity, typowe błędy

- **Narzut startu ~4 s na każde wywołanie `kotlinc`** (przepisy 1, 3) — dla wielu, niezależnych,
  małych kompilacji rozważ połączenie w jedno wywołanie z wieloma plikami (przepis 6) zamiast
  osobnego procesu na każdy plik.
- **`kotlinc` nie ostrzega o nieużywanych zmiennych lokalnych domyślnie** (przepis 8) — nie
  traktuj braku ostrzeżeń kompilatora jako dowodu braku problemów stylu/martwego kodu; do pełnej
  analizy stylu potrzebny osobny linter.
- **Nazwa wygenerowanej klasy dla pliku z `main()` na najwyższym poziomie to `<NazwaPliku>Kt`**
  (sekcja 3) — istotne przy uruchamianiu przez `java -cp ... NazwaKt` zamiast `java -jar`, łatwe
  do przeoczenia przy pierwszym kontakcie ze stylem Kotlin (zwykłe pliki Java wymagają zgodności
  nazwy pliku z nazwą klasy `public`, Kotlin generuje nazwę automatycznie z nazwy pliku).
- **Wieloplikowa kompilacja z kilkoma `main()` daje niejednoznaczny punkt wejścia** (przepis 6) —
  tylko jeden plik z `main()` na najwyższym poziomie przy budowaniu jednego, wykonywalnego `.jar`.
- **Wydajność:** narzut startu dominuje nad czasem właściwej kompilacji dla małych plików
  (potwierdzone: 4,3–4,4 s niezależnie od tego, czy kompilowano trywialny plik czy skrypt) — dla
  większych, realnych projektów różnica względna maleje, ale bezwzględny narzut startu pozostaje.

## 6. Łączenie z innymi programami i weryfikacja wyniku

- **Łańcuch budowy prostego narzędzia CLI w Kotlin**: `kotlinc *.kt -include-runtime -d
  narzedzie.jar` → `java -jar narzedzie.jar` jako test dymny → dystrybucja samego pliku `.jar`
  (działa wszędzie z zainstalowaną Javą, bez potrzeby Kotlin na maszynie docelowej).
- **Weryfikacja poprawności bez pełnego uruchomienia**: `kotlinc PLIK.kt -d /dev/null` (kompilacja
  bez zapisu trwałego wyniku — sama walidacja składniowo-typowa) jako szybka bramka „czy kod się w
  ogóle kompiluje" bez potrzeby pełnego `-include-runtime` i uruchamiania.
- **Interoperacyjność z resztą ekosystemu JVM**: skompilowany `.jar` z Kotlin można łączyć z kodem
  Java (`javac`/`jar` z rejestru JDK) w jednym, większym projekcie — oba języki generują ten sam
  format bajtkodu JVM, w pełni kompatybilny na poziomie linkowania klas.
- **Weryfikacja wyniku bez GUI:** kod wyjścia `kotlinc` (0 = sukces kompilacji) jako pierwsza
  bramka; `java -jar wynik.jar` z przechwyceniem stdout/kodu wyjścia jako druga bramka (czy program
  faktycznie działa poprawnie, nie tylko się kompiluje).

## 7. Licencja

`kotlinc` (kompilator Kotlin, JetBrains): **licencja Apache License 2.0** — wolna, użycie
komercyjne bez ograniczeń. Biblioteka standardowa Kotlin (`kotlin-stdlib`, pakowana przy
`-include-runtime`) — również Apache License 2.0, bez dodatkowych warunków wpływających na
programy skompilowane/dystrybuowane z jej użyciem.

## Polecenie kotlin

`kotlin` (`/danaco/programy/bin/kotlin`) uruchamia kod Kotlin 2.4.20 na JDK 21 bez Gradle: wyrażenie (`-e`), skrypt `.kts` lub `.main.kts` (kompilowany w locie, ok. 1,5 s), plik JAR albo klasę z `main`. Kompilację do JAR robi `kotlinc`, opisany wyżej.

| Wywołanie | Wynik w próbie |
|---|---|
| `kotlin -version` | „Kotlin version 2.4.20 (JRE 21…)” |
| `kotlin -e 'println(6*7)'` | `42` |
| `kotlin raport.main.kts dane.csv` | skrypt dostaje argumenty w `args` (dla `a b` – `args.size` równe 2) |
| `kotlin -cp aplikacja.jar KlasaKt` | uruchomienie klasy z JAR |

Flaga `--help` nie istnieje (komunikat „unknown option”); wersję podaje `-version`. Skrypty `.main.kts` mogą dociągać zależności przez `@file:DependsOn`, co wymaga dostępu do sieci i repozytorium Maven.
