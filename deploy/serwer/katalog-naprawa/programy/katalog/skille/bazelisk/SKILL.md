---
name: bazelisk
description: Uruchamia Bazel w wersji dokładnie takiej, jak wskazano w pliku `.bazelversion` projektu (pobiera ją automatycznie, jeśli trzeba) — budowa wielojęzycznych monorepo (C/C++, Java, Go, powłoka i inne) jednym spójnym systemem reguł. Sięgaj po ten skill przy pracy z projektem zawierającym `MODULE.bazel`/`WORKSPACE`, przy potrzebie odtwarzalnej budowy niezależnej od wersji narzędzi zainstalowanych globalnie na maszynie, albo przy budowie dużego monorepo łączącego kilka języków w jednym drzewie zależności. KRYTYCZNA PUŁAPKA POTWIERDZONA TESTEM: w Bazelu 9.x reguły `sh_binary`/`sh_test` (i inne dawniej wbudowane reguły językowe) NIE są już częścią rdzenia — wymagają jawnej zależności `bazel_dep` na odpowiedni moduł reguł (np. `rules_shell`) w `MODULE.bazel` (sekcja 5).
---

# bazelisk — uruchamianie Bazela we właściwej wersji

## 1. Do czego to służy i kiedy sięgać

**Miejsce w rejestrze Nexusa**: to jedyne narzędzie tej partii adresujące budowę **wielojęzycznych**
monorepo jednym systemem — inne skille dotyczą budowy pojedynczego języka (`swift`, `elixir`, `cargo`
w innych partiach) w obrębie jednego, spójnego ekosystemu narzędziowego tego języka.

`bazelisk` to **nie** sam Bazel, tylko cienki, inteligentny uruchamiacz: czyta plik `.bazelversion`
w katalogu projektu, sprawdza, czy ta **dokładna** wersja Bazela jest już pobrana lokalnie, jeśli nie
— pobiera ją z `releases.bazel.build`, i dopiero wtedy przekazuje jej **wszystkie** argumenty
wiersza poleceń bez zmian. Efekt praktyczny: polecenie `bazelisk build //...` w projekcie A (z
`.bazelversion` = 7.x) i w projekcie B (z `.bazelversion` = 9.x) na tym samym serwerze użyje dwóch
**różnych**, odpowiednich wersji Bazela automatycznie — bez ręcznego przełączania.

**Sam Bazel** (system budowy, nie bazelisk) to deklaratywny system reguł budowy/testów dla
**wielojęzycznych monorepo** — jeden spójny język opisu (pliki `BUILD.bazel`) dla C/C++, Java, Go,
Python, powłoki i wielu innych, ze wspólnym cache'owaniem wyników i grafem zależności
przeanalizowanym **przed** rozpoczęciem właściwej budowy (stąd deterministyczne, odtwarzalne wyniki
niezależnie od tego, co jeszcze jest zainstalowane globalnie na maszynie).

**Dlaczego "hermetyczność" to główna obietnica Bazela**: w odróżnieniu od systemów budowy, które
ufają narzędziom zainstalowanym globalnie w systemie (kompilator w jakiejkolwiek wersji akurat jest w
`PATH`), Bazel dąży do **hermetycznych** budów — deklarujesz dokładne wersje narzędzi/zależności w
plikach projektu (`MODULE.bazel`), a Bazel pobiera i izoluje je per-projekt. Efekt: ten sam projekt
budowany na dwóch różnych maszynach (albo dwa różne projekty na TEJ SAMEJ maszynie z innymi
wersjami) dają **identyczny** wynik, niezależnie od tego, co jeszcze jest zainstalowane globalnie.
`bazelisk` rozszerza tę hermetyczność na sam Bazel — nawet **wersja narzędzia budującego** jest
częścią deklaracji projektu, nie założeniem o środowisku.

## 2. Kiedy NIE używać i czym zastąpić

- **Mały, jednojęzyczny projekt** (jeden mikroserwis w jednym języku) → natywny system budowy tego
  języka (`cargo`, `go build`, `mix`, `swift build` — inne skille tej partii) niemal zawsze prostszy i
  szybszy do skonfigurowania niż wprowadzanie Bazela dla pojedynczego, małego projektu.
- **Projekt bez `MODULE.bazel`/`WORKSPACE`** → `bazelisk` nic nie da się zrobić bez tych plików —
  najpierw trzeba by zdecydować się na migrację do Bazela (poważna decyzja architektoniczna, nie
  coś do zrobienia "przy okazji").
- **Chcesz użyć konkretnej, zainstalowanej globalnie wersji Bazela, ignorując projekt** → wywołaj
  `bazel` bezpośrednio (jeśli jest osobno zainstalowany) zamiast `bazelisk` — `bazelisk` **zawsze**
  respektuje `.bazelversion`, to jego cała racja bytu.
- **Reguły językowe, o których myślisz, że są "wbudowane"** → sprawdź najpierw (sekcja 5, przepis 3)
  — w Bazelu 9.x wiele dawniej natywnych reguł (jak `sh_binary`/`sh_test`) wymaga jawnej zależności
  `bazel_dep` w `MODULE.bazel`.

## 3. Uruchamianie na serwerze Nexusa

Katalog roboczy zadania jest wystarczający dla samego projektu Bazel — cache pobranych wersji
Bazela i zależności `MODULE.bazel` żyje **poza** katalogiem projektu (w katalogu cache
per-użytkownika, sekcja 6), więc przetrwa między osobnymi zadaniami agenta korzystającego z tego
samego konta, o ile środowisko wykonania na to pozwala.

| Polecenie | Ścieżka | Wersja potwierdzona |
|---|---|---|
| `bazelisk` | `/danaco/programy/bin/bazelisk` | Bazelisk v1.29.0, uruchamia Bazel 9.2.0 |

`bazelisk` **potrzebuje sieci** (przez pośrednika, port 443) przy **pierwszym** użyciu konkretnej
wersji Bazela wskazanej w `.bazelversion` (pobranie binarki z `releases.bazel.build`) oraz przy
projektach z zależnościami zewnętrznymi w `MODULE.bazel` (pobranie z Bazel Central Registry) —
potwierdzone bezpośrednio: wskazanie nieistniejącej wersji `99.99.99` w `.bazelversion` wywołało
**realną próbę pobrania** (`Downloading https://releases.bazel.build/99.99.99/...`), zakończoną
czytelnym błędem `not found`. Po pierwszym pobraniu wersja jest cache'owana lokalnie — kolejne
uruchomienia tego samego projektu nie potrzebują już sieci dla samej binarki Bazela (ale nadal mogą
potrzebować sieci dla **nowych** zależności `MODULE.bazel`, których jeszcze nie ma w cache).

Bazel uruchamia **lokalny serwer** (proces trwający między wywołaniami dla przyspieszenia kolejnych
komend — widoczne jako `Starting local Bazel server...` przy pierwszym wywołaniu w danym katalogu) —
`bazelisk shutdown` kończy ten proces jawnie (przepis 12), inaczej serwer czeka bezczynnie do
wygaśnięcia własnego limitu czasu. Praca w pełni na CPU, bez okna.

## 4. Przegląd opcji istotnych w praktyce

Poniższy przegląd celowo pomija zaawansowane mechanizmy (zdalny cache, budowa rozproszona,
platformy krzyżowej kompilacji) nieużyte w przepisach tej partii — pełna dokumentacja Bazela liczy
setki stron, tu tylko podzbiór faktycznie potrzebny do samodzielnej pracy z małym/średnim projektem.

### 4.1 Struktura projektu Bazel — minimalny szkielet

`MODULE.bazel` (plik w katalogu głównym, obowiązkowy dla nowoczesnego trybu Bzlmod używanego w tej
partii) — deklaruje nazwę/wersję własnego modułu i zależności zewnętrzne przez `bazel_dep`.
`BUILD.bazel` (jeden na każdy katalog/"pakiet" biorący udział w budowie) — deklaruje **cele**
(targets) tego pakietu przez wywołania reguł (`genrule`, `sh_binary`, albo reguły z załadowanych
modułów jak `sh_test` z `rules_shell`). Cel adresowany jest etykietą `//sciezka/do/pakietu:nazwa_celu`
(`//:nazwa` gdy pakiet to katalog główny, jak w przepisach tej partii). `.bazelversion` — jedyny plik
specyficzny dla `bazelisk` (sam Bazel go nie czyta), decyduje którą wersję Bazela uruchomić.

`.bazelversion` (plik w katalogu głównym projektu, sama treść to numer wersji, np. `9.2.0`) —
**jedyny** sposób, w jaki `bazelisk` decyduje, którego Bazela użyć; bez tego pliku spada na "latest".
Podstawowe polecenia (identyczne z samym Bazelem, `bazelisk` je tylko przekazuje): `build CEL` (buduje
bez uruchamiania), `run CEL -- ARGUMENTY` (buduje i od razu uruchamia, argumenty po `--` trafiają do
**programu**, nie do Bazela), `test CEL` (buduje i uruchamia testy, **kod wyjścia `3`** przy
niepowodzeniu testów — sekcja 6, inny niż `1` dla błędu budowy), `query WZORZEC` (pytania o graf
zależności bez budowania, `//...` = wszystkie cele w drzewie), `info [KLUCZ]` (ścieżki
robocze/wyjściowe środowiska Bazela), `clean` (usuń artefakty budowania), `shutdown` (zakończ lokalny
serwer). `bazel_dep(name = "...", version = "...")` w `MODULE.bazel` — deklaracja zależności
zewnętrznej (odpowiednik `dependencies` w `mix.exs`/`deps` w `Package.swift` z innych skilli tej
partii) — Bazel rozwiązuje **cały** graf takich deklaracji na starcie, nie tylko dla celu, który
akurat budujesz (przepis 4, obserwacja).

## 5. Przepisy krok po kroku (przetestowane na ns341156, 2026-09-28)

Projekt testowy w `proby/` (`MODULE.bazel`, `BUILD.bazel`, `aplikacja.sh` + dwa skrypty testowe nie
dołączone tu ze względu na trywialność — treść w `proby/log-przebieg.txt`): `genrule` generujący
plik tekstowy, `sh_binary` uruchamiająca skrypt z argumentami, dwa `sh_test` (jeden zaprojektowany,
by przejść, drugi — by celowo zawieść). Pełny log w `proby/log-przebieg.txt`.

**1. Wersja i pierwsze uruchomienie**
```bash
bazelisk version
```
Wynik: `Bazelisk version: v1.29.0`, `Starting local Bazel server (9.2.0) and connecting to it...`,
`Build label: 9.2.0`.

**2. Przypinanie wersji projektu**
```bash
echo "9.2.0" > .bazelversion
bazelisk version
```
Wynik: ta sama wersja, bez ponownego komunikatu o starcie serwera (już działa) — potwierdza, że plik
`.bazelversion` jest odczytywany i zgodny z już uruchomioną wersją.

**3. KRYTYCZNA PUŁAPKA: `sh_binary`/`sh_test` nie są wbudowane w Bazel 9.x**
```bash
bazelisk build //:powitanie   # BUILD.bazel z golym sh_test(...)/sh_binary(...), bez load()
```
Wynik: `ERROR: name 'sh_test' is not defined (did you mean 'cc_test'?)`, analogicznie dla
`sh_binary`/`cc_binary`. **Reguły powłoki zostały wydzielone z rdzenia Bazela do zewnętrznego modułu
`rules_shell`** — wiele starszych przykładów/tutoriali zakłada ich natywną dostępność, co jest
nieaktualne dla tej wersji.

**4. Naprawa — jawna zależność w `MODULE.bazel`**
```python
# MODULE.bazel
module(name = "nexus_demo", version = "1.0")
bazel_dep(name = "rules_shell", version = "0.5.0")
```
```python
# BUILD.bazel, na górze pliku
load("@rules_shell//shell:sh_test.bzl", "sh_test")
load("@rules_shell//shell:sh_binary.bzl", "sh_binary")
```
```bash
bazelisk build //:powitanie
```
Wynik: `WARNING: ... root module requires rules_shell@0.5.0, but got rules_shell@0.6.1 in the
resolved dependency graph` (deklarowana wersja niższa niż faktycznie rozwiązana — nieszkodliwe
ostrzeżenie, nie błąd), `Target //:powitanie up-to-date: bazel-bin/powitanie.txt`. **Obserwacja**:
nawet ten cel (`genrule`, w ogóle nie używający `rules_shell`) wywołał rozwiązanie **całego** grafu
zależności `MODULE.bazel` — Bazel analizuje cały graf modułów na starcie, nie tylko zależności
faktycznie używane przez budowany cel.

**5. Pierwsze użycie zależności zewnętrznej — realny koszt**
```bash
bazelisk build //:aplikacja
```
Wynik: `Analyzing: target //:aplikacja (74 packages loaded, 430 targets configured)` — **74 pakiety**
załadowane dla jednego trywialnego `sh_binary`, typowy koszt pierwszego kontaktu z zewnętrznym
modułem w ekosystemie Bzlmod (całe drzewo zależności `rules_shell`, nie tylko potrzebny fragment).

**6. Uruchomienie z argumentami**
```bash
bazelisk run //:aplikacja -- arg1 arg2
```
Wynik: `Aplikacja Nexus dziala, argumenty: arg1 arg2` — argumenty po `--` trafiły do **programu**, nie
zostały zinterpretowane jako opcje Bazela.

**7. Testy — jeden przechodzi, jeden pada; nietypowy kod wyjścia**
```bash
bazelisk test //:test_ok //:test_zly
```
Wynik: `//:test_ok PASSED`, `//:test_zly FAILED`, `Executed 2 out of 2 tests: 1 test passes and 1
fails locally.`. **Prawdziwy kod wyjścia: `3`** — Bazel używa `3` specyficznie dla "budowa się
powiodła, ale co najmniej jeden test zawiódł", odróżniając to od `1` (błąd samej budowy/parsowania —
przepis 9).

**8. Zapytanie o graf celów**
```bash
bazelisk query "//..."
```
Wynik: lista wszystkich czterech celów (`//:aplikacja`, `//:powitanie`, `//:test_ok`, `//:test_zly`)
bez uruchamiania jakiejkolwiek budowy.

**9. Informacje o środowisku**
```bash
bazelisk info workspace
bazelisk info bazel-bin
```
Wynik: `workspace` = katalog projektu; `bazel-bin` = rzeczywista ścieżka w cache
(`/danaco/cache/.../execroot/_main/bazel-out/k8-fastbuild/bin`) — symlink `bazel-bin` w katalogu
projektu tylko **wskazuje** na ten katalog, nie jest samodzielnym prawdziwym katalogiem.

**10. Budowa wszystkiego naraz + błąd nieistniejącego celu**
```bash
bazelisk build "//..."                  # 4 cele, w tym z cache: "1 total action"
bazelisk build //:nieistniejacy         # kod wyjścia 1 (kontrast z 3 z przepisu 7)
```

**11. Wersja nieistniejąca — potwierdzenie realnej próby pobrania**
```bash
echo "99.99.99" > .bazelversion
bazelisk version
```
Wynik: `Downloading https://releases.bazel.build/99.99.99/release/bazel-99.99.99-linux-x86_64...`,
`could not download Bazel: ... not found`, kod wyjścia `1`. Potwierdza rdzeń działania bazeliska:
realna próba pobrania wskazanej wersji przez sieć (przez pośrednika), nie tylko odczyt lokalnego
cache.

**12. Zamknięcie i sprzątanie**
```bash
bazelisk shutdown
bazelisk clean
```
Wynik: `clean` usuwa artefakty (`ls bazel-bin` → `No such file or directory` po operacji) —
wymagało ponownego uruchomienia lokalnego serwera Bazela (zamkniętego przez `shutdown`), żeby
wykonać samo polecenie `clean`.

## 6. Jakość, wydajność, limity, typowe pułapki

Poniższa lista łączy obserwacje z testów tej partii z ogólną wiedzą o architekturze Bazela istotną
do bezpiecznej pracy na współdzielonym serwerze z wieloma równoległymi autorami.

- **PUŁAPKA KRYTYCZNA POTWIERDZONA TESTEM (przepisy 3–4)**: reguły dawniej wbudowane (`sh_binary`,
  `sh_test`, prawdopodobnie też inne w zależności od wersji) wymagają dziś jawnej zależności
  `bazel_dep` + `load()`. Zawsze sprawdź aktualną dokumentację reguł dla **konkretnej** wersji
  Bazela wskazanej w `.bazelversion` projektu, zamiast zakładać dostępność na podstawie starszych
  przykładów/pamięci.
- **Pułapka kodów wyjścia**: `1` = błąd budowy/parsowania/brak celu; `3` = budowa OK, testy nie
  przeszły (przepis 7 vs. 10) — rozróżniaj je w automatyzacji, nie traktuj każdego niezerowego kodu
  jednakowo.
- **Pułapka kosztu pierwszego kontaktu z zależnością zewnętrzną** (przepis 5): 74 pakiety dla
  trywialnego `sh_binary` — na współdzielonym serwerze pierwsza budowa po dodaniu nowej zależności do
  `MODULE.bazel` może zająć zauważalnie więcej czasu/pamięci niż sugeruje rozmiar samego kodu
  projektu; planuj z zapasem czasu, zwłaszcza w pierwszym zadaniu na nowym projekcie Bazel.
- **Wydajność potwierdzona**: po rozwiązaniu zależności i pierwszej budowie, kolejne budowy tych
  samych celów bez zmian — rzędu ułamków sekundy dzięki cache'owaniu (`action cache hit`, przepis
  10). Lokalny serwer Bazela (utrzymywany między wywołaniami) to główne źródło tej szybkości —
  `shutdown` bez potrzeby traci tę korzyść dla kolejnego wywołania.
- **Jakość na poziomie studia**: `.bazelversion` **zawsze** commituj do repozytorium projektu — to
  fundament odtwarzalności, którą Bazel obiecuje; bez niego różni członkowie zespołu (albo agent w
  różnych zadaniach) mogą użyć różnych wersji Bazela dla tego samego projektu, podważając całą
  wartość deterministycznej budowy.
- **Limit**: `bazelisk` sam w sobie nie buduje niczego — każdy problem z **samą** budową (błędne
  reguły, brakujące zależności, błędy w kodzie) to problem Bazela/`MODULE.bazel`/`BUILD.bazel`, nie
  bazeliska; bazelisk odpowiada wyłącznie za "która wersja Bazela" i "czy jest pobrana".
- **Interpretacja "action cache hit"** (przepis 10): Bazel cache'uje wyniki na poziomie
  pojedynczych **akcji** (kroków budowy), nie całych celów — stąd komunikat `1 total action` przy
  budowie `//...` po wcześniejszym zbudowaniu wszystkiego osobno: Bazel rozpoznał, że każda
  potrzebna akcja była już wykonana z identycznymi wejściami, i odtworzył wynik z cache zamiast
  uruchamiać cokolwiek ponownie — ten sam mechanizm, który czyni powtórne budowy tak szybkimi
  (sekcja "Wydajność potwierdzona" poniżej).
- **Ograniczenie środowiskowe**: pełne wykorzystanie mocy Bazela (rozproszony cache zdalny, budowa
  rozproszona na wielu maszynach) wymaga dodatkowej infrastruktury poza zakresem tego skilla — tu
  przetestowano wyłącznie lokalną budowę jednomaszynową, co jest już w pełni wystarczające dla
  większości zadań agenta na tym serwerze.

- **Cache lokalny a serwer współdzielony**: cache Bazela (`~/.cache/bazel`-podobna lokalizacja,
  widoczna w przepisach jako `/danaco/cache/konta/admin/xdg/bazel/...`) jest per-użytkownik na tym
  serwerze — na maszynie z dziesięcioma równoległymi autorami każdy ma **własny** cache, więc
  pierwsza budowa nowego projektu przez każdego z nich osobno ponosi pełny koszt pobrania zależności
  (przepis 5) niezależnie od tego, czy ktoś inny już budował ten sam projekt — nie oczekuj korzyści
  współdzielonego cache między kontami.

- **Powtarzalność materiału tej partii**: cały projekt testowy (`proby/MODULE.bazel`,
  `proby/BUILD.bazel`, `proby/aplikacja.sh`) jest samowystarczalny i odtwarzalny — jedyna zależność
  zewnętrzna (`rules_shell`) rozwiązuje się automatycznie przy pierwszym `bazelisk build` z
  dostępem do sieci, bez żadnej ręcznej konfiguracji poza tymi trzema plikami i plikiem `.bazelversion` przypinającym
konkretną wersję Bazela do użycia — cztery pliki razem stanowią kompletny, gotowy do skopiowania
punkt startowy dla nowego, małego projektu Bazel na tym serwerze, gotowy do rozszerzenia o kolejne
cele w miarę potrzeb konkretnego zadania.

## 7. Łączenie z innymi programami i weryfikacja wyniku

- **`bazelisk test` → `lefthook`**: krok `pre-push`/CI uruchamiający `bazelisk test //...`, z
  rozróżnieniem kodu `3` (testy nie przeszły — blokuj scalenie) od `1` (błąd konfiguracji budowy —
  osobna kategoria problemu wymagająca innej reakcji).
- **`bazelisk query` → analiza wpływu zmiany**: `bazelisk query "rdeps(//..., //sciezka:cel)"` (składnia
  zapytań o zależności odwrotne, nietestowana osobno w tej partii, ale standardowa funkcja `query`)
  pozwala ustalić, co **zależy** od zmienianego celu, zanim zmiana trafi do repozytorium — analogicznie
  do `cargo-modules dependencies` (skill `struktura-rust-i-toml`), ale dla monorepo wielojęzycznego
  zamiast pojedynczej skrzyni Rust.
- **Weryfikacja wyniku dla agenta**: kod wyjścia `0`/`1`/`3` (sekcja 6) jako precyzyjna bramka;
  `bazelisk info bazel-bin` do ustalenia **rzeczywistej** lokalizacji artefaktów wynikowych zamiast
  zakładania stałej ścieżki (przepis 9 pokazuje, że to ścieżka w cache, nie w katalogu projektu);
  `bazelisk query "//..."` jako szybka kontrola "czy cel, którego oczekuję, w ogóle istnieje w tym
  projekcie" przed próbą jego budowy.

- **Kiedy warto zaproponować klientowi migrację do Bazela**: monorepo z więcej niż dwoma/trzema
  komponentami w różnych językach, gdzie obecny proces budowy to zbiór osobnych skryptów per
  komponent bez spójnego cache'owania między nimi — Bazel wtedy realnie skraca czas budowy pełnego
  repozytorium (buduje tylko to, co się zmieniło, we właściwej kolejności zależności) kosztem
  jednorazowej inwestycji w migrację, którą warto uczciwie przedstawić klientowi jako nietrywialną
  (przepisy 3–5 pokazują, że nawet trywialny projekt testowy w tej partii napotkał realną przeszkodę
  wersji reguł).

Brak modeli AI. Sieć potrzebna wyłącznie do pobrania binarki Bazela wskazanej wersji (raz, potem
cache) i ewentualnych zależności `MODULE.bazel` — przepisy 1–2 i 6–10 w pełni offline po tym
jednorazowym koszcie startowym.

## 8. Licencja

Cztery pliki testowe tej partii (`proby/`) razem tworzą najmniejszy sensowny szkielet projektu
Bazel obejmujący jednocześnie regułę wbudowaną (`genrule`) i regułę z zewnętrznego modułu
(`sh_binary`/`sh_test` z `rules_shell`) — świadomie, żeby złapać dokładnie tę pułapkę wersji, która
okazała się największą, najbardziej wartościową niespodzianką całej tej dwudziestej drugiej partii
testów narzędzi rejestru Nexusa.

Bazelisk — Apache License 2.0 (Google) — bez ograniczeń użycia komercyjnego. Sam Bazel — również
Apache License 2.0. Pobierane moduły zewnętrzne (jak `rules_shell` w przepisie 4) mają własne,
niezależne licencje (zwykle też Apache-2.0/MIT w ekosystemie Bazel) — sprawdź konkretny moduł przy
pierwszym dodaniu nietypowej zależności do `MODULE.bazel` projektu klienta. Sam fakt, że moduł jest
publicznie dostępny w Bazel Central Registry, nie gwarantuje jego licencji zgodnej z użyciem
komercyjnym — traktuj to jako oddzielną, jednorazową kontrolę przy każdej nowej zależności, tak samo
jak przy dodawaniu pakietu z npm/hex/Packagist w innych skillach tej partii.

## Polecenie bazel

`bazel` (`/danaco/programy/bin/bazel`) to to samo co `bazelisk`: nakładka wybiera wersję Bazela z pliku `.bazelversion` projektu i pobiera ją przy pierwszym użyciu (bez pliku – najnowszą, obecnie 9.2.0), a pracuje na JDK 21. Wersję można wymusić zmienną `USE_BAZEL_VERSION=9.2.0`.

| Polecenie | Zastosowanie |
|---|---|
| `bazel build //...` | zbudowanie wszystkich celów projektu z `MODULE.bazel` |
| `bazel test //...` | testy wszystkich celów |
| `bazel query 'deps(//cel)'` | graf zależności celów |
| `bazel shutdown` | zatrzymanie procesu serwera Bazela po pracy |

Uruchomiony poza katalogiem z `MODULE.bazel` Bazel ostrzega o trybie wsadowym, ale `bazel --version` działa (próba: „bazel 9.2.0”). Serwer Bazela zostaje w pamięci po poleceniu, więc po zakończeniu pracy trzeba wykonać `bazel shutdown`. Katalog wyjściowy i pamięć podręczna leżą w `/danaco/cache`, nie w katalogu domowym.
