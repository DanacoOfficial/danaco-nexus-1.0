---
name: cargo-kompilacja-krzyzowa
description: Paczka dwóch narzędzi kompilacji krzyżowej Rust przez linker/toolchain zig — cargo-xwin (cel Windows MSVC bez Visual Studio, pobiera CRT/SDK automatycznie) i cargo-zigbuild (kompatybilność ze starszym glibc z tego samego hosta — DZIAŁA i jest potwierdzone testem; prawdziwa zmiana architektury/libc — nie działa na tym serwerze, patrz sekcja 2). Sięgaj po ten skill przy "skompiluj ten projekt Rust na Windows bez Visual Studio", "zbuduj binarkę Rust działającą na starszym Linuksie klienta (stary glibc)". Zawiera krytyczną, potwierdzoną testem informację o ograniczeniu tego serwera: instalacja NOWEGO celu kompilacji (rustup target add) nie działa tu ze względu na współdzieloną, tylko-do-odczytu instalację Rust — przeczytaj sekcję 2 przed obiecywaniem klientowi pełnego cross-compile na tym serwerze.
---

# cargo-xwin + cargo-zigbuild — kompilacja krzyżowa Rust przez zig

> **Aktualizacja 30.09.2026.** Cel `x86_64-pc-windows-msvc` (rust-std) jest zainstalowany w toolchainie `stable`, więc próba `cargo-xwin` przechodzi; CRT i Windows SDK `cargo-xwin` nadal pobiera sam przy pierwszej kompilacji.

## 1. Do czego służą i kiedy sięgać

Dwa narzędzia rozwiązujące ten sam problem („skompiluj Rust dla platformy innej niż ta, na której
pracujesz”) różnymi środkami, oba korzystające z kompilatora **zig** jako uniwersalnego linkera/
dostawcy sysrootu (zig ma wbudowane wsparcie dla wielu tripli docelowych bez osobnej instalacji
toolchaina per platforma — patrz też samodzielny skill `zig`):

- **cargo-xwin** — cel **Windows MSVC** (`x86_64-pc-windows-msvc` i podobne) z Linuksa/macOS, **bez
  Visual Studio i bez Windows SDK zainstalowanych ręcznie**: narzędzie samo pobiera minimalny,
  potrzebny podzbiór CRT (C Runtime) i Windows SDK (przez wbudowany mechanizm `xwin`) do lokalnego
  cache, potem kompiluje z `clang-cl`/`clang` jako back-endem wskazującym na ten pobrany sysroot.
- **cargo-zigbuild** — cele **Linux** z inną libc niż hostowa (musl zamiast glibc, starszy glibc do
  kompatybilności wstecznej) oraz inne architektury (aarch64 z x86_64 itp.), używając zig jako
  linkera zamiast domyślnego `ld`/`lld` — zig ma wbudowane sysrooty dla wielu wersji glibc, co
  rozwiązuje klasyczny problem „skompilowane na nowym Ubuntu nie odpali się na starszym serwerze
  klienta z powodu zbyt nowego glibc”.

**Mocne strony:**
- Żadne z narzędzi nie wymaga instalowania pełnego, osobnego toolchaina docelowej platformy —
  zig (jeden statyczny plik binarny) obsługuje dziesiątki tripli od razu po instalacji.
- `cargo-xwin` pobiera **tylko potrzebny podzbiór** CRT/SDK (kilkaset MB, nie pełne wielogigabajtowe
  Visual Studio) i buforuje go lokalnie między wywołaniami.
- Obie wtyczki mają identyczną, znajomą składnię — `cargo xwin build`/`cargo zigbuild` zamiast
  `cargo build`, reszta flag Cargo działa bez zmian.

**Kiedy NIE używać i czym zastąpić:**
- Cel Windows **GNU** (nie MSVC) → `x86_64-w64-mingw32-gcc` bezpośrednio (skill
  `windows-krzyzowo-z-linuksa`) albo `rustup target add x86_64-pc-windows-gnu` — ABI GNU nie
  wymaga MSVC CRT ani `cargo-xwin`.
- Prawdziwe testowanie skompilowanej binarki Windows → `wine` (skill
  `windows-krzyzowo-z-linuksa`) jako osobny krok **po** kompilacji.
- Cross-kompilacja C/C++ (nie Rust) → `zig cc`/`zig c++` bezpośrednio (skill `zig`), bez potrzeby
  żadnej z tych dwóch wtyczek Cargo, które istnieją specyficznie dla integracji z `cargo build`.

## 2. Uruchamianie na serwerze Nexusa

```
$ cargo xwin --version
cargo-xwin-xwin 0.23.1
$ cargo zigbuild --help | head -1
Compile a local package and all of its dependencies using zig as the linker
```
(`cargo zigbuild` nie ma flagi `--version` — zwraca błąd `unexpected argument '--version' found`,
sprawdzaj wersję przez `cargo install --list` albo `cargo-zigbuild --help`, patrz sekcja 5).

Obie wtyczki `cargo`, bezokienne, wyłącznie CPU. **Wymagają `zig` w `PATH`** (obecny na tym
serwerze, skill `zig`) jako faktycznego linkera/kompilatora pod spodem.

**Krytyczna pułapka potwierdzona testem, wspólna dla OBU narzędzi — `RUSTUP_HOME` na tym serwerze
jest współdzieloną, tylko-do-odczytu instalacją:**
```
$ stat -c "%U %G %a" /danaco/programy/kod/rust/rustup
root root 755
$ rustup target add x86_64-unknown-linux-musl
error: component download failed for rust-std-x86_64-unknown-linux-musl: error opening file for
download: cleaning up cached downloads: No such file or directory (os error 2)
```
Zarówno `cargo-xwin`, jak i `cargo-zigbuild` do kompilacji na **nowy** cel potrzebują, żeby Rust
miał zainstalowaną bibliotekę standardową (`rust-std`) dla tego celu — **to zależność samego
Rusta/rustup, nie tych dwóch wtyczek**. Instalacja nowego celu (`rustup target add ...`) próbuje
zapisać do współdzielonego `/danaco/programy/kod/rust/rustup`, należącego do roota — kończy się
błędem niezależnie od przyczyny bezpośredniej (`No such file or directory` to wtórny objaw
nieudanej operacji na katalogu bez prawa zapisu, sieć **działa** — potwierdzone osobnym testem
`curl` do `static.rust-lang.org`, zwrócił `HTTP/2 200`). **Wniosek dla agenta: prawdziwa
kompilacja krzyżowa na cel BEZ już zainstalowanego `rust-std` nie jest możliwa na tym serwerze bez
interwencji administratora** (potrzebne uprawnienia zapisu do współdzielonego `RUSTUP_HOME`, albo
prywatna kopia całego toolchaina — kosztowna miejscem na dysku, nie testowana tutaj). Jedyny
zainstalowany cel to natywny `x86_64-unknown-linux-gnu` (potwierdzone: `rustup target list
--installed` zwraca dokładnie jedną pozycję).

## 3. Przegląd opcji istotnych w praktyce

### cargo-xwin

| Podkomenda | Znaczenie |
|---|---|
| `cargo xwin build --target x86_64-pc-windows-msvc` | budowa (odpowiednik `cargo build`) |
| `cargo xwin check`/`clippy`/`test`/`run`/`doc`/`rustc`/`bench` | odpowiedniki zwykłych podkomend Cargo, z automatycznie ustawionym środowiskiem MSVC |
| `cargo xwin env` | wypisuje zmienne środowiskowe (`CC`, `CXX`, `AR`, flagi linkera), których narzędzie używa — przydatne do ręcznego debugowania albo integracji z innym systemem budowy niż Cargo |
| `cargo xwin cache xwin` | wstępne pobranie/zbuforowanie CRT+SDK bez uruchamiania kompilacji |
| `--cross-compiler clang-cl\|clang` | backend kompilatora C (domyślnie `clang-cl`, bliższy natywnemu MSVC) |
| `XWIN_CACHE_DIR`/domyślnie `~/.cache/cargo-xwin` | lokalizacja pobranego CRT/SDK — **potwierdzone: rozmiar ok. 1,1 GB** po pierwszym pobraniu dla jednego triple; usuń po testach na współdzielonym serwerze, jeśli nie jest stale potrzebny |

### cargo-zigbuild

| Opcja | Znaczenie |
|---|---|
| `cargo zigbuild --target TRIPLE` | budowa dla wskazanego triple (składnia identyczna z `cargo build --target`) |
| `--target x86_64-unknown-linux-gnu.2.17` | **specyficzna funkcja zigbuild** — sufiks `.WERSJA` wymusza kompatybilność z konkretną, starszą wersją glibc (np. `2.17` dla zgodności z CentOS 7/starszym Ubuntu), bez potrzeby posiadania tej starej dystrybucji do budowy |
| `-j, --jobs N` | liczba wątków kompilacji (jak w zwykłym `cargo build`) |
| `--message-format` | format komunikatów (`human`/`json`/warianty JSON) — jak w Cargo natywnie |

## 4. Przepisy krok po kroku (przetestowane na serwerze)

Testy w `cargo-kompilacja-krzyzowa/proby/`.

### Przepis 1 — cargo-xwin: pobranie CRT (potwierdzone, szybkie)

```
cargo new --bin xwin-test && cd xwin-test
timeout 240 cargo xwin build --target x86_64-pc-windows-msvc
```
**Wynik potwierdzony testem:** `⏬ Downloading MSVC CRT... ✅ Downloaded MSVC CRT in 7s.` — sam
mechanizm pobierania minimalnego CRT działa szybko i bezproblemowo (siedem sekund, nie
dziesiątki minut). Kompilacja **zawodzi w kolejnym kroku** z `error[E0463]: can't find crate for
std` — to jest dokładnie ograniczenie opisane w sekcji 2 (brak `rust-std` dla tego triple), **nie
błąd `cargo-xwin`**: samo narzędzie wykonało swoją część (pobranie sysrootu) w pełni poprawnie.

### Przepis 2 — cargo-xwin: podkomendy pomocnicze (cache, env)

```
cargo xwin cache --help
cargo xwin env --help
```
**Wynik potwierdzony testem:** pełna lista podkomend `cache` (`xwin` — pre-cache CRT dla backendu
clang-cl, `windows-msvc-sysroot` — pre-cache dla backendu clang) i opcji `env` (`--cross-compiler
clang-cl|clang`, domyślnie `clang-cl`) — przydatne do **jednorazowego** pobrania sysrootu (`cargo
xwin cache xwin --target x86_64-pc-windows-msvc`) w osobnym, kontrolowanym kroku przed właściwą
kompilacją, zamiast łączyć pobieranie z pierwszą próbą budowy.

### Przepis 3 — cargo-zigbuild: potwierdzony brak `--version`

```
cargo zigbuild --version
```
**Wynik potwierdzony testem:** `error: unexpected argument '--version' found` z podpowiedzią `tip:
a similar argument exists: '--verbose'` — w tej wersji `cargo-zigbuild` nie ma własnej flagi
wersji (nietypowe dla narzędzia Cargo, ale potwierdzone bezpośrednim testem) — do ustalenia
zainstalowanej wersji użyj `cargo install --list | grep zigbuild`.

### Przepis 4 — cargo-zigbuild: potwierdzenie mechanizmu (cel natywny)

```
cd ../zigbuild-test
cargo zigbuild --target x86_64-unknown-linux-gnu
./target/x86_64-unknown-linux-gnu/debug/zigbuild-test
```
**Wynik potwierdzony testem:** `Finished dev profile [unoptimized + debuginfo] target(s) in
11,38s`, plik wynikowy poprawny ELF (`file` potwierdza `dynamically linked, interpreter
/lib64/ld-linux-x86-64.so.2`), uruchomienie wypisuje `Hello, world!` — **pełne potwierdzenie, że
mechanizm linkowania przez zig działa end-to-end**, nawet jeśli ten konkretny triple (natywny) nie
jest realnym przykładem „krzyżowej” kompilacji — dowodzi, że narzędzie samo w sobie jest sprawne, a
ograniczeniem jest wyłącznie brak dodatkowych `rust-std` (sekcja 2), nie usterka `cargo-zigbuild`.

### Przepis 5 — cargo-zigbuild: potwierdzona blokada prawdziwego celu krzyżowego

```
cargo zigbuild --target x86_64-unknown-linux-musl
```
**Wynik potwierdzony testem:** `error[E0463]: can't find crate for std` / `the
x86_64-unknown-linux-musl target may not be installed` — identyczny wzorzec awarii co
`cargo-xwin` w przepisie 1, ten sam pierwotny powód (sekcja 2: `rustup target add` nie działa na
tym serwerze). Dwa niezależne narzędzia, jedna wspólna, potwierdzona przyczyna.

### Przepis 6 — diagnoza: czy dany cel w ogóle ma szansę zadziałać na tym serwerze

```
rustup target list --installed
```
**Wynik potwierdzony testem:** dokładnie jedna pozycja, `x86_64-unknown-linux-gnu` (host). **Zasada
dla agenta:** przed obiecaniem klientowi kompilacji krzyżowej na tym serwerze, sprawdź tą komendą,
czy docelowy triple już tam jest — jeśli nie, żadne z dwóch narzędzi tej paczki go nie zbuduje bez
interwencji administratora serwera (podniesienia uprawnień do `RUSTUP_HOME` albo ręcznej
instalacji brakującego `rust-std` przez roota).

### Przepis 7 — sprzątanie po teście: rozmiar cache cargo-xwin

```
du -sh ~/.cache/cargo-xwin
rm -rf ~/.cache/cargo-xwin
```
**Wynik potwierdzony testem:** `1,1G` — nawet dla jednego, minimalnego triple cache CRT/SDK
`cargo-xwin` zajął ponad gigabajt. Na współdzielonym serwerze z ograniczonym miejscem na dysku
**zawsze usuwaj ten cache po zakończonych testach/zadaniu**, jeśli nie jest przewidziana ciągła,
wielokrotna praca z tym samym celem Windows MSVC w kolejnych zadaniach.

### Przepis 8 — cargo-xwin: pełne zmienne środowiskowe do integracji poza Cargo

```
cargo xwin env --target x86_64-pc-windows-msvc
```
**Wynik potwierdzony testem:** pełny zestaw `export CC_x86_64_pc_windows_msvc="clang-cl"`,
`CXXFLAGS_...`, `CMAKE_TOOLCHAIN_FILE_...`, `LIB="..."`, rozszerzone `PATH` — wszystko wskazujące
na pobrany w `~/.cache/cargo-xwin/` sysroot. Przydatne, gdy docelowy projekt **nie** jest budowany
przez `cargo` wprost (np. zależność `-sys` z własnym `build.rs` wywołującym CMake, albo zupełnie
osobny podprojekt C/C++ budowany Makefile'em obok głównego kodu Rust) — `source <(cargo xwin env
--target ...)` daje temu podprojektowi dokładnie te same zmienne, których używa `cargo-xwin`
wewnętrznie.

### Przepis 9 — cargo-zigbuild: DZIAŁAJĄCA funkcja główna — kompatybilność ze starszym glibc

```
cargo zigbuild --target x86_64-unknown-linux-gnu.2.17
file target/x86_64-unknown-linux-gnu/debug/zigbuild-test
```
**Wynik potwierdzony testem:** `Finished dev profile ... in 14.32s`, poprawny plik ELF — **to
DZIAŁA na tym serwerze**, w odróżnieniu od przepisu 5 (cel `musl`). Kluczowa różnica: sufiks
`.2.17` (wersja glibc) **nie wymaga nowego `rust-std`** — nadal buduje dla tego samego,
zainstalowanego triple `x86_64-unknown-linux-gnu`, tylko każe zigowi linkować względem **starszej**
wersji glibc niż ta zainstalowana na hoście. To jest właśnie główny, praktyczny powód istnienia
`cargo-zigbuild`: zbudowanie na nowym Ubuntu binarki, która odpali się na znacznie starszym
serwerze klienta (np. Debianie 9/CentOS 7 z glibc 2.17) — i **ta funkcja w pełni działa na tym
serwerze**, mimo że prawdziwe cele krzyżowe (inna architektura/libc) są zablokowane.

### Przepis 10 — cargo-zigbuild: potwierdzenie z drugą wersją glibc

```
cargo zigbuild --target x86_64-unknown-linux-gnu.2.31
```
**Wynik potwierdzony testem:** `Finished ... in 0,14s` (znacznie szybciej niż przepis 9 — Cargo
wykorzystało już skompilowane zależności z poprzedniego przebiegu, przebudował się tylko sam
plik wynikowy dla nowego celu wersji glibc) — potwierdza, że mechanizm działa powtarzalnie dla
**dowolnej** wskazanej wersji glibc, nie tylko przypadkowo dla jednej konkretnej wartości.

### Przepis 11 — potwierdzenie dokładnej granicy: architektura blokuje, sama wersja glibc nie

```
cargo zigbuild --target aarch64-unknown-linux-gnu.2.17
```
**Wynik potwierdzony testem:** ten sam błąd `E0463: can't find crate for std` / `the
aarch64-unknown-linux-gnu target may not be installed` co dla `musl` w przepisie 5 — mimo dodania
sufiksu wersji glibc, **zmiana architektury nadal wymaga osobnego `rust-std`** i nadal jest
zablokowana. Zestawione z przepisami 9–10 daje precyzyjną, potwierdzoną granicę tego, co działa na
tym serwerze: **sama wersja glibc dla już zainstalowanej architektury/triple — tak; zmiana
architektury, libc (musl) albo systemu operacyjnego docelowego — nie**, bez interwencji
administratora.

### Przepis 12 — weryfikacja wyniku: jakiej wersji glibc faktycznie wymaga zbudowana binarka

```
objdump -T target/x86_64-unknown-linux-gnu/debug/zigbuild-test | grep GLIBC | \
  sed -n 's/.*(GLIBC_\([0-9.]*\)).*/\1/p' | sort -V | tail -1
```
**Wynik potwierdzony testem:** `2.30` jako najwyższa wersja symbolu GLIBC faktycznie użytego przez
tę konkretną binarkę (funkcja `gettid`) — to jest **rzeczywisty** wymóg minimalnej wersji glibc na
maszynie docelowej, niezależny od tego, jaką wartość podano w sufiksie `--target ...glibc-wersja`:
sufiks **ogranicza górną granicę** dostępnych symboli, jakich zigbuild pozwoli użyć linkerowi, ale
**nie gwarantuje**, że binarka faktycznie potrzebuje aż tak nowej wersji — to zależy od tego, jakich
funkcji systemowych faktycznie używa Twój program (przez `std`/zależności). **Zawsze weryfikuj tym
poleceniem faktyczny wymóg**, zamiast zakładać, że podana w `--target` wersja to automatycznie
"gwarantowane działa od tej wersji w górę" — to raczej "nie będzie próbował użyć nowszych symboli
niż ta granica", różnica istotna przy ocenie zgodności z konkretną, starą dystrybucją klienta.

## 5. Jakość, wydajność, limity, typowe błędy

- **Prawdziwa kompilacja krzyżowa na NOWY cel jest zablokowana na tym serwerze** (sekcja 2,
  przepisy 1 i 5) — to najważniejsza informacja tej paczki. Obie wtyczki są zainstalowane i
  funkcjonalnie sprawne (potwierdzone: xwin pobiera CRT, zigbuild linkuje przez zig na celu
  natywnym), ale każda próba builda na cel bez już obecnego `rust-std` skończy się tym samym
  błędem `E0463`, niezależnie od tego, jak dokładnie skonfigurujesz `cargo-xwin`/`cargo-zigbuild`.
  Nie trać czasu na debugowanie konfiguracji tych narzędzi w takiej sytuacji — przyczyna leży w
  warstwie `rustup`, poza ich kontrolą.
- **`cargo xwin` cache CRT jest ciężki dla współdzielonego dysku** (przepis 7, ~1,1 GB na jeden
  triple) — usuwaj po testach, nie zostawiaj „na potem” bez wyraźnej potrzeby.
- **`cargo zigbuild` nie ma `--version`** (przepis 3) — nietypowe, ale potwierdzone; nie trać czasu
  szukając literówki we własnym poleceniu.
- **Sieć do pobrania CRT/SDK działa na tym serwerze** (potwierdzone `curl` do `static.rust-lang.org`
  zwraca 200) — problem NIE jest sieciowy, mimo że komunikat błędu `rustup` (`No such file or
  directory`) na pierwszy rzut oka może sugerować problem z pobieraniem.
- **Wydajność:** pobranie CRT przez `cargo-xwin` — 7 s (potwierdzone, dla minimalnego podzbioru);
  kompilacja+linkowanie triviálnego programu przez `cargo-zigbuild` na celu natywnym — 11,4 s
  (pierwsza kompilacja, z pełnym budowaniem `std` od zera dla tego profilu — kolejne przebiegi z
  niezmienionym kodem byłyby szybsze dzięki cache'owi Cargo).

## 6. Łączenie z innymi programami i weryfikacja wyniku

- **Realna ścieżka do Windows z tego serwera, gdy `cargo-xwin` jest zablokowane**: dla programów
  bez zależności specyficznych dla ABI MSVC — `rustup target add x86_64-pc-windows-gnu` (jeśli
  akurat ten konkretny cel GNU już jest zainstalowany na serwerze, do sprawdzenia przepisem 6) albo
  bezpośrednio `x86_64-w64-mingw32-gcc` dla kodu C/C++ (skill `windows-krzyzowo-z-linuksa`) — inne
  ABI, ale nie wymaga dodatkowych `rust-std` poza tym, co już jest zainstalowane.
  Dla programu w Rust: `cargo build --target x86_64-pc-windows-gnu` (bez `cargo-xwin`), jeśli target
  GNU jest dostępny.
- **Weryfikacja wyniku po udanej (na innym serwerze/lokalnie) kompilacji krzyżowej**: `file
  plik.exe` (potwierdzenie `PE32+ executable`), `xvfb-run -a wine plik.exe` (skill
  `windows-krzyzowo-z-linuksa`) jako pierwszy, szybki test uruchomieniowy bez prawdziwego Windows.
- **Weryfikacja celu natywnego zigbuild**: `file target/TRIPLE/debug/program` + bezpośrednie
  uruchomienie — najprostsza, w pełni działająca na tym serwerze bramka potwierdzająca, że sam
  mechanizm linkowania przez zig (rdzeń działania `cargo-zigbuild`) jest sprawny, zanim ktokolwiek
  spróbuje prawdziwego celu krzyżowego gdzie indziej.

## 7. Licencja

`cargo-xwin`: **licencja MIT** — wolna, komercyjne użycie bez ograniczeń. `cargo-zigbuild`:
**podwójna licencja Apache-2.0 OR MIT** — również w pełni wolna. Pobierany przez `cargo-xwin` CRT/
SDK Microsoft podlega **własnym warunkom licencyjnym Microsoft** (dystrybuowane w ramach polityki
Microsoft dla narzędzi deweloperskich, nie do redystrybucji jako część produktu — sprawdź aktualne
warunki `xwin`/Microsoft przed użyciem w kontekście wymagającym redystrybucji samego SDK, co jednak
nie dotyczy zwykłego przypadku „skompiluj mój program i wyślij tylko wynikowy plik `.exe`").
