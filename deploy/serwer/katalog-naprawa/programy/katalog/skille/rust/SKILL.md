---
name: rust
description: >-
  Łańcuch narzędzi Rust 1.98.1 na serwerze Danaco (toolchain stable przez rustup 1.29.1): cargo
  (build, run, test, check, doc, add, clippy, fmt, nextest i inne wtyczki), rustc (edycja domyślna
  2015!), rustdoc, rustfmt 1.9.0, clippy 0.1.98, rust-analyzer (LSP i diagnostyka całego projektu
  z wiersza poleceń), debugery rust-gdb (GDB 17.1) i rust-lldb (LLDB 21.1.8) w trybie wsadowym.
  Nie działają: rls, cargo miri (brak nightly), rust-gdbgui (brak gdbgui). CARGO_HOME jest tylko do
  odczytu — 412 crate'ów z pamięci podręcznej działa offline, nowe wymagają CARGO_HOME konta.
  Sięgaj po ten skill przy „zbuduj projekt Rust”, „uruchom testy cargo”, „clippy i fmt przed
  commitem”, „dodaj zależność z crates.io”, „Permission denied w registry cargo”, „skompiluj jeden
  plik .rs”, „debuguj program Rust”, „diagnostyka rust-analyzer bez edytora”.
---

# Rust 1.98.1 — cargo, rustc, clippy, rustfmt, rust-analyzer, debugery

Toolchain `stable-x86_64-unknown-linux-gnu` zainstalowany przez rustup w `/danaco/programy/kod/rust`.
Wszystkie polecenia to pośrednicy rustup w `/danaco/programy/kod/rust/cargo/bin` (w PATH), które
uruchamiają narzędzia z `…/rustup/toolchains/stable-x86_64-unknown-linux-gnu/bin`.

## 1. Do czego służy i kiedy go używać

| Polecenie | Zadanie | Stan (29.09.2026) |
|---|---|---|
| `cargo` 1.98.1 | projekty: build, run, test, check, bench, doc, new, add/remove, publish; wtyczki `cargo-*` | działa |
| `cargo-clippy` (`cargo clippy`) 0.1.98 | lint całego crate/workspace, `--fix` | działa |
| `cargo-fmt` (`cargo fmt`) | formatowanie całego crate przez rustfmt, `--check` | działa |
| `clippy-driver` | clippy dla pojedynczego pliku bez Cargo.toml (argumenty jak rustc) | działa (w projektach — `cargo clippy`) |
| `rustc` 1.98.1 | kompilacja pojedynczego pliku, `--emit`, `--explain` | działa |
| `rustdoc` | dokumentacja HTML, testy przykładów | działa (w projektach — `cargo doc`, `cargo test --doc`) |
| `rustfmt` 1.9.0 | formatowanie wskazanych plików i stdin | działa |
| `rust-analyzer` 1.98.1 | LSP; CLI: `diagnostics`, `analysis-stats`, `search`, `ssr`, `scip`, `lsif` | działa |
| `rust-gdb` (GDB 17.1) | debugowanie z czytelnym `Vec`, `String`, `Option` | działa (tryb wsadowy) |
| `rust-lldb` (LLDB 21.1.8) | to samo w LLDB | działa (tryb wsadowy) |
| `rustup` 1.29.1 | podgląd toolchainu, `which`, komponenty, `doc --path` | działa tylko do odczytu |
| `rls` | dawny serwer języka | **nie działa**: `error: component rls should be in the manifest` |
| `cargo-miri` | wykrywanie niezdefiniowanego zachowania | **nie działa**: miri wymaga nightly, jest tylko stable |
| `rust-gdbgui` | GDB w przeglądarce | **nie działa**: `exec: gdbgui: not found`, kod 127 |

### Kiedy NIE używać — alternatywy na tym serwerze

| Zadanie | Lepsze narzędzie |
|---|---|
| Testy dotknięte zmianą i testy mutacyjne w repozytorium | `bramka` (dla Rusta: `cargo nextest`/`cargo test` na zmienionych pakietach, `cargo-mutants --in-diff`) |
| Paczki `.deb`, instalatory, kompilacja krzyżowa, SBOM | wtyczki `cargo deb`, `cargo packager`, `cargo zigbuild`, `cargo xwin` — skill `cargo-pakowanie` |
| Audyt zależności i licencji | `cargo audit`, `cargo deny`, `osv-scanner`, `trivy` |
| Pokrycie kodu | `cargo llvm-cov` |
| Wykrywanie UB w `unsafe` | na serwerze brak (miri wymaga nightly) — testy, `debug_assert!`, przegląd `unsafe` |
| Formatowanie innych języków | `prettier`, `ruff format`, `gofmt` |
| Zmiany strukturalne w wielu plikach | `rust-analyzer ssr` albo `ast-grep` (Rust jest wśród języków) |

## 2. Ścieżki na serwerze

| Element | Wartość |
|---|---|
| Polecenia | `/danaco/programy/kod/rust/cargo/bin/{cargo,cargo-clippy,cargo-fmt,cargo-miri,clippy-driver,rls,rust-analyzer,rust-gdb,rust-gdbgui,rust-lldb,rustc,rustdoc,rustfmt,rustup}` |
| Toolchain | `/danaco/programy/kod/rust/rustup/toolchains/stable-x86_64-unknown-linux-gnu` (`rustup which cargo` pokazuje plik w `…/bin/cargo`) |
| Zmienne | `CARGO_HOME=/danaco/programy/kod/rust/cargo`, `RUSTUP_HOME=/danaco/programy/kod/rust/rustup` — ustawia `/etc/profile.d/50-danaco-programy.sh`; oba katalogi `root:root 755`, **tylko do odczytu** dla kont |
| Pamięć crate'ów | `$CARGO_HOME/registry/cache/index.crates.io-…/` — 412 plików `.crate` (m.in. anyhow 1.0.104, clap 4.6.6, regex 1.13.1, serde 1.0.229, serde_json 1.0.151, itoa, rand 0.8.8, tinyvec, smallvec, fastrand) i ich rozpakowane źródła |
| Komponenty | `cargo`, `clippy`, `rust-analyzer`, `rust-docs`, `rust-src`, `rust-std`, `rustc`, `rustfmt` (`rustup component list --installed`) |
| Cele | tylko `x86_64-unknown-linux-gnu` |
| Dokumentacja lokalna | `rustup doc --path` → `…/share/doc/rust/html/index.html` |
| Wtyczki cargo | `cargo --list`: m.in. `audit`, `binstall`, `deb`, `deny`, `flamegraph`, `fuzz`, `llvm-cov`, `machete`, `modules`, `mutants`, `nextest`, `packager`, `xwin`, `zigbuild` |
| Rejestr | `/danaco/programy/katalog/rejestr/kod.json` — 11 wpisów (`skill: rust`); `rls`, `cargo-miri` i `rust-gdbgui` usunięte z rejestru 30.09.2026 (nie działają) |
| Opis katalogu | `/danaco/programy/kod/rust/README.md` |

## 3. Pliki tymczasowe i pamięć podręczna

- **CARGO_HOME jest tylko do odczytu.** Zależności obecne w pamięci (412 crate'ów) budują się normalnie,
  także `--offline`. Crate spoza niej kończy się błędem:
  `error: failed to open …/cargo/registry/cache/…/bytesize-2.7.0.crate … Permission denied (os error 13)`.
  Naprawa bez zmiany programów: własny CARGO_HOME konta, np.
  `CARGO_HOME=/danaco/cache/konta/$USER/cargo cargo build` — polecenia nadal pochodzą z PATH i RUSTUP_HOME,
  a indeks i pobrane crate'y lądują w katalogu konta (w próbie: ok. 100 MB po pierwszym pobraniu indeksu).
  Wtedy nie korzystasz z pamięci wspólnej — pierwszy build pobiera wszystko z sieci.
- **`target/`** rośnie szybko: projekt z serde, serde_json, regex i clap — 287 MB po buildzie debug i release.
  Próby rób w `$TMPDIR` (`/danaco/cache/konta/$USER/tmp`); w projektach `target/` jest w `.gitignore`.
  Kilka projektów może dzielić katalog wyników: `CARGO_TARGET_DIR=/danaco/cache/konta/$USER/cargo-target`.
  `bramka` sama ustawia `CARGO_TARGET_DIR` na swój katalog pamięci, więc jej przebiegi nie mieszają się z `target/` projektu.
- `rustup` nie zainstaluje niczego (`RUSTUP_HOME` tylko do odczytu; `rustup component add miri` →
  `component 'miri' … is unavailable for download for channel 'stable'`). Nowy toolchain lub komponent to decyzja
  właściciela serwera.
- Nic nie zapisuj w `~` — cargo i rustup nie potrzebują katalogu domowego przy tych ustawieniach zmiennych.

## 4. Przegląd opcji i podkomend

| Polecenie | Najważniejsze opcje |
|---|---|
| `cargo new/init` | `--bin`, `--lib`, `--name`, `--vcs none`, `-q` |
| `cargo build/check/run` | `--release`, `-j N`, `--offline`, `--locked`, `--frozen`, `-p PAKIET`, `--bin/--lib`, `--features`, `--all-targets`, `--target-dir` |
| `cargo test` | `-- --nocapture`, `-- --test-threads=1`, `NAZWA_FILTRA`, `--doc`, `--lib`, `--no-fail-fast`; kod 101 przy nieudanym teście |
| `cargo nextest run` | `-j N`, `--no-fail-fast`, `-p` (tego używa bramka) |
| `cargo clippy` | `-- -D warnings` (ostrzeżenia jako błędy), `--fix --allow-dirty`, `--all-targets` |
| `cargo fmt` | `--check` (kod 1 przy różnicach), `--all` |
| `cargo doc` | `--no-deps`, `--open` (bez przeglądarki — bez sensu na serwerze) |
| `cargo add/remove` | `--features`, `--dev`, `--offline` |
| `rustc PLIK.rs` | `--edition 2015\|2018\|2021\|2024` (domyślnie 2015!), `-O`, `-o`, `--emit asm\|llvm-ir\|mir`, `--explain EXXXX`, `--test` |
| `rustfmt` | `--check`, `--emit stdout`, `--edition` |
| `rust-analyzer` | `diagnostics KATALOG`, `analysis-stats`, `search`, `ssr`, `scip`, `lsif`; bez argumentów — LSP na stdio |
| `rust-gdb` | `-q -batch -ex 'break plik.rs:N' -ex run -ex 'print zm' PROGRAM` |
| `rust-lldb` | `-b -o 'breakpoint set -f plik.rs -l N' -o run -o 'frame variable' PROGRAM` |
| `rustup` | `show`, `which NARZĘDZIE`, `component list --installed`, `target list --installed`, `doc --path` |

## 5. Przepisy krok po kroku

Sprawdzone 29.09.2026 w `$TMPDIR/rust` (load average 9–27, `-j 2`–`-j 8`).

### Przepis 1. Nowy projekt, build, uruchomienie

```bash
cd "$TMPDIR/rust" && cargo new --bin proba -q && cd proba
cargo build -j 2 && cargo run -q
```

Wynik: `Finished dev profile [unoptimized + debuginfo] … in 0.09s`, `Hello, world!`. Powstają `Cargo.toml`,
`Cargo.lock`, `src/main.rs`, `target/`.

### Przepis 2. Ostrzeżenie z gotową poprawką

```bash
printf 'fn main() {\n    let niewykorzystana = 5;\n    println!("Cześć");\n}\n' > src/main.rs
cargo build -j 2
```

Wynik: `warning: unused variable: niewykorzystana --> src/main.rs:2:9 … help: if this is intentional, prefix it
with an underscore: _niewykorzystana`. Komunikaty rustc wskazują miejsce i proponują poprawkę — czytaj je
w całości, nie tylko kod wyjścia.

### Przepis 3. Zależność z pamięci serwera (offline)

```bash
cargo add anyhow --offline          # Adding anyhow v1.0.104
cat > src/main.rs <<'EOF'
use anyhow::{Context, Result};
fn main() -> Result<()> {
    let tekst = std::fs::read_to_string("nie-ma.txt").context("nie mogę wczytać nie-ma.txt")?;
    println!("{tekst}");
    Ok(())
}
EOF
cargo build -j 2 --offline && ./target/debug/proba; echo $?
```

Wynik: build bez sieci; program wypisał `Error: nie mogę wczytać nie-ma.txt` i `Caused by: No such file or
directory (os error 2)`, kod 1. Sprawdź, czy crate jest w pamięci:
`ls $CARGO_HOME/registry/cache/*/ | grep '^nazwa-'`.

### Przepis 4. Crate spoza pamięci — Permission denied i CARGO_HOME konta

```bash
cargo add bytesize && cargo build -j 2
# error: failed to open `/danaco/programy/kod/rust/cargo/registry/cache/…/bytesize-2.7.0.crate`
# Caused by: Permission denied (os error 13)
mkdir -p /danaco/cache/konta/$USER/cargo
CARGO_HOME=/danaco/cache/konta/$USER/cargo cargo build -j 2
```

Wynik: z własnym CARGO_HOME build przeszedł (`Finished … in 0.39s` po pobraniu indeksu i crate'u). Ustaw
tę zmienną tylko dla projektów, które potrzebują nowych crate'ów; pamiętaj, że wtedy wszystkie zależności
idą z sieci do katalogu konta.

### Przepis 5. Testy: wynik błędu, kod 101, testy dokumentacji

```bash
cargo new --lib lib1 -q && cd lib1      # src/lib.rs: dodaj(), srednia(), 3 testy, przykład w ///
cargo test -j 2; echo $?
```

Wynik z celowo złym testem: `test tests::celowo_zly ... FAILED`, `panicked at src/lib.rs:29:9: assertion
left == right failed: suma nie zgadza się, left: 4, right: 5`, `test result: FAILED. 2 passed; 1 failed`,
kod **101**; testy dokumentacji nie ruszyły. Po poprawce: `3 passed`, `Doc-tests lib1`,
`test src/lib.rs - dodaj (line 3) ... ok`. Przydatne: `cargo test NAZWA` (filtr), `-- --nocapture`
(wypis `println!`), `-- --test-threads=1` (testy dzielące stan), `cargo test --doc` (tylko przykłady).

### Przepis 6. nextest — ten sam runner, którego używa bramka

```bash
cargo nextest run -j 2
```

Wynik: `PASS [0.002s] (1/3) lib1 tests::dodaje` … `Summary [0.004s] 3 tests run: 3 passed, 0 skipped`.
Każdy test w osobnym procesie, czytelny raport; bramka woła `cargo nextest run --no-fail-fast -p …`.

### Przepis 7. clippy jako bramka i automatyczna poprawka

```bash
cargo clippy -j 2 -- -D warnings; echo $?
cargo clippy --fix --allow-dirty -j 2 && git diff --stat
```

Wynik na `if v.len() == 0`: `error: length comparison to zero … help: using is_empty is clearer and more
explicit: v.is_empty()` (`len_zero`), kod 101. `--fix` zamienił kod na `if v.is_empty()`
(`src/lib.rs | 2 +-`). `--allow-dirty` jest potrzebne, gdy w repozytorium są niezatwierdzone zmiany;
zawsze przejrzyj diff.

### Przepis 8. Formatowanie

```bash
printf 'fn dodaj(a:i32,b:i32)->i32{a+b}\n' > zle.rs
rustfmt --check zle.rs; echo $?          # diff, kod 1
echo 'fn f(x:u8)->u8{x+1}' | rustfmt --emit stdout
cargo fmt --check                        # cały crate
```

Wynik: `Diff in …/zle.rs:1:` z wersją `fn dodaj(a: i32, b: i32) -> i32 { a + b }` rozbitą na trzy linie,
kod 1; ze stdin — sformatowana funkcja na stdout. `cargo fmt` formatuje wszystkie pliki crate'a,
`rustfmt` — wskazane pliki i moduły, które deklarują.

### Przepis 9. Dokumentacja i przykłady

```bash
cargo doc --no-deps -j 2                 # target/doc/lib1/index.html, fn.dodaj.html, fn.srednia.html
cargo test --doc                         # 1 passed
rustdoc --test --edition 2021 --crate-name lib1 src/lib.rs   # error[E0463]: can't find crate for `lib1`
```

`cargo doc` w 0,26 s wygenerował HTML. Samodzielny `rustdoc --test` na pliku biblioteki nie widzi skompilowanego
crate'a, do którego odwołuje się przykład (`lib1::dodaj`) — przykłady testuj przez `cargo test --doc`.

### Przepis 10. Pojedynczy plik `rustc` — uwaga na edycję

```bash
printf 'async fn f() -> u8 { 1 }\nfn main() { let _ = f(); println!("ok"); }\n' > edycja.rs
rustc edycja.rs                          # error[E0670]: `async fn` is not permitted in Rust 2015
rustc --edition 2024 edycja.rs -o edycja && ./edycja      # ok
rustc przeniesienie.rs; rustc --explain E0382 | head -3
```

`rustc` bez `--edition` kompiluje w edycji **2015** (cargo nowe projekty zakłada w 2024). Kod `E0382`
(`borrow of moved value: s`) objaśnia `--explain` z przykładem błędnego i poprawnego kodu.

### Przepis 11. Debugowanie wsadowe: rust-gdb

```bash
cargo new --bin dbg -q && cd dbg     # main: v = vec![1,2,3], imie = "Ala", opcja = Some(7)
cargo build -q -j 2
rust-gdb -q -batch -ex 'break main.rs:6' -ex run -ex 'print v' -ex 'print imie' -ex 'print opcja' target/debug/dbg
```

Wynik: `Breakpoint 1, dbg::main () at src/main.rs:6`, `$1 = Vec(size=3) = {1, 2, 3}`, `$2 = "Ala"`,
`$3 = core::option::Option<u32>::Some(7)` — pretty-printery Rusta działają. Dołączanie do działającego procesu
(`-p PID`) blokuje `ptrace_scope=1` — uruchamiaj program pod debugerem (wg rejestru).

### Przepis 12. Debugowanie wsadowe: rust-lldb

```bash
rust-lldb -b -o 'breakpoint set -f main.rs -l 6' -o run -o 'frame variable v imie opcja' target/debug/dbg
```

Wynik: `stop reason = breakpoint 1.1`, `(alloc::vec::Vec<int, …>) v = size=3 { [0] = 1 [1] = 2 [2] = 3 }`,
`(alloc::string::String) imie = "Ala"`, `(core::option::Option<u32>) opcja = Some(7)`. LLDB ładuje formatery
z `…/lib/rustlib/etc/lldb_lookup.py` automatycznie.

### Przepis 13. rust-analyzer bez edytora

```bash
cd lib1 && printf 'pub fn f() -> i32 {\n    let x: i32 = "tekst";\n    x\n}\n' > src/zly.rs && echo 'pub mod zly;' >> src/lib.rs
rust-analyzer diagnostics .; echo $?
```

Wynik (2,5 s): `file …/src/zly.rs: Error RustcHardError("E0308") from LineCol { line: 1, col: 17 } …: expected i32,
found &'static str`, `Error: diagnostic error detected`, kod 1. Linie są liczone od 0. Na czystym projekcie
wypisuje tylko słabe ostrzeżenia (np. `inactive-code` dla `#[cfg(test)]`) i `diagnostic scan complete`.

### Przepis 14. Build release i rozmiary

```bash
cargo new --bin app -q && cd app
cargo add serde --features derive --offline; cargo add serde_json regex --offline; cargo add clap --features derive --offline
cargo build -q -j 8 --offline && cargo build -q --release -j 8 --offline
ls -la target/debug/app target/release/app; du -sh target
./target/release/app "rok 2026, miesiąc 9, dzień 29"
```

Wynik: binarka debug 32,5 MB, release 3,4 MB; `target/` 287 MB; program wypisał
`{"liczby":["2026","9","29"]}`. Do wdrożeń zawsze `--release`; debug jest do testów i debugera.

### Przepis 15. Czego nie uruchomisz

```bash
rls --version                  # error: component rls should be in the manifest
cargo miri --version           # error: the 'miri' component … is not available for the 'stable-…' toolchain
rust-gdbgui target/debug/dbg   # exec: gdbgui: not found, kod 127
rustup component add miri      # … is unavailable for download for channel 'stable…'
```

Zamiast `rls` — `rust-analyzer`; zamiast `gdbgui` — `rust-gdb`/`rust-lldb` wsadowo. Miri wymaga toolchaina
nightly, którego instalacja należy do właściciela serwera.

## 6. Integracja z innymi programami serwera

- **`bramka`**: dla Rusta (`jezyk_rust.py`) wykrywa pakiety workspace dotknięte zmianą przez `cargo metadata`
  (plus ich odbiorców), uruchamia `cargo nextest run --no-fail-fast -p …` (albo `cargo test -q`, gdy
  `[rust] nextest = false` w `.bramka.toml` lub brak cargo-nextest) z `CARGO_TARGET_DIR` w swojej pamięci
  podręcznej, a w `--jakosc` — `cargo-mutants --in-diff` na zmienionych liniach. **Nie uruchamia** `cargo clippy`
  ani `cargo fmt` — te dwa kroki wstaw do haka `lefthook` (`cargo fmt --check`, `cargo clippy -- -D warnings`)
  i do CI obok bramki.
- **`lefthook`**: pre-commit z `cargo fmt --check` i `cargo clippy -- -D warnings`.
- **`cargo-pakowanie`** (skill): `cargo deb`, `cargo packager`, `cargo zigbuild`, `cargo xwin`.
- **`cargo llvm-cov`**, **`cargo audit`**, **`cargo deny`**, **`cargo machete`** (nieużywane zależności),
  **`cargo flamegraph`**, **`cargo fuzz`** — dostępne jako wtyczki (`cargo --list`).
- **`ast-grep`** i **`rust-analyzer ssr`**: zmiany strukturalne w wielu plikach Rusta.
- **`tauri`** i **`aplikacje-desktop-wails-dioxus-avalonia`** (skille): aplikacje desktopowe na tym toolchainie.

## 7. Wydajność

| Pomiar (29.09.2026, load average ≈ 9) | Wynik |
|---|---|
| czysty build debug: serde, serde_json, regex, clap, `-j 2` | 7,47 s |
| to samo, `-j 8` | 3,32 s |
| przebudowa po zmianie `main.rs` | 0,13 s |
| czysty build release `-j 8` | 5,12 s |
| `cargo test` małej biblioteki z testami dokumentacji | 0,17 s |
| `rust-analyzer diagnostics .` małego crate'a | 2,5 s |

- Na współdzielonym serwerze zawsze `-j N` (2–8); domyślnie cargo bierze wszystkie rdzenie.
- Przyrostowa kompilacja zależy od `target/` — nie usuwaj go bez potrzeby; wspólny `CARGO_TARGET_DIR` dla wielu
  projektów oszczędza powtórną kompilację tych samych zależności.
- `cargo check` zamiast `cargo build` w pętli poprawek (bez generowania kodu maszynowego).

## 8. Typowe błędy: objaw → przyczyna → naprawa

| Objaw | Przyczyna | Naprawa |
|---|---|---|
| `failed to open …/cargo/registry/cache/…crate … Permission denied (os error 13)` | nowy crate, CARGO_HOME tylko do odczytu | `CARGO_HOME=/danaco/cache/konta/$USER/cargo` (przepis 4) albo wersja z pamięci serwera |
| `error[E0670]: async fn is not permitted in Rust 2015` przy `rustc` | domyślna edycja 2015 | `rustc --edition 2024` |
| `error[E0463]: can't find crate for …` w `rustdoc --test` | samodzielny rustdoc nie zna crate'a | `cargo test --doc` |
| `cargo test` kończy się kodem 101 | nieudany test (albo błąd kompilacji) | czytaj `panicked at plik:linia` i `left/right` |
| `cargo clippy -- -D warnings` kod 101 | ostrzeżenie clippy jako błąd | popraw według `help:` albo `--fix` |
| `cargo clippy --fix` odmawia pracy | niezatwierdzone zmiany w repozytorium | `--allow-dirty` (i przejrzyj diff) |
| `component rls should be in the manifest` | rls usunięty z toolchainu | `rust-analyzer` |
| `the 'miri' component … not available` | brak nightly | brak na serwerze; testy i przegląd `unsafe` |
| `exec: gdbgui: not found` | brak programu gdbgui | `rust-gdb -batch` / `rust-lldb -b` |
| `ptrace: Operation not permitted` przy `-p PID` | `ptrace_scope=1` | uruchom program pod debugerem |
| Dysk szybko się zapełnia | `target/` setki MB na projekt | `cargo clean`, wspólny `CARGO_TARGET_DIR`, próby w `$TMPDIR` |

## 9. Checklista

- [ ] Zależności z pamięci serwera (`--offline` działa) albo świadomie ustawiony CARGO_HOME konta.
- [ ] `cargo fmt --check` i `cargo clippy -- -D warnings` przechodzą (hak `lefthook`, CI).
- [ ] `cargo test` / `cargo nextest run` zielone; testy dokumentacji przez `cargo test --doc`.
- [ ] `bramka` po zmianie (testy dotknięte zmianą, mutacje przy `--jakosc`).
- [ ] `rustc` na pojedynczych plikach zawsze z `--edition`.
- [ ] Build wdrożeniowy `--release`; rozmiar i działanie binarki sprawdzone.
- [ ] `-j N` na współdzielonym serwerze; `target/` pod kontrolą; próby w `$TMPDIR`.
- [ ] Nie planuj rls, miri ani gdbgui — nie działają.

## 10. Ścieżka nauki

1. **Cargo od podstaw.** Przepisy 1–2: projekt, build, run, ostrzeżenia z podpowiedzią.
2. **Zależności na tym serwerze.** Przepisy 3–4: crate z pamięci offline, błąd uprawnień dla nowego crate'a,
   CARGO_HOME konta; sprawdź obecność crate'a w pamięci przed dodaniem.
3. **Testy.** Przepisy 5–6: testy jednostkowe, dokumentacji, nextest; celowo zepsuj test i przeczytaj raport.
4. **Jakość kodu.** Przepisy 7–8: clippy jako bramka, `--fix`, formatowanie; hak `lefthook` z oboma krokami.
5. **Narzędzia niskopoziomowe.** Przepisy 9–10 i 13: rustdoc, rustc z edycją i `--explain`, rust-analyzer
   `diagnostics` w CI bez edytora.
6. **Diagnoza w czasie działania.** Przepisy 11–12: pułapki i podgląd zmiennych w rust-gdb i rust-lldb;
   ślad stosu przy panice (`RUST_BACKTRACE=1 cargo run`).
7. **Produkcja.** Przepis 14 i skill `cargo-pakowanie`: release, rozmiar binarki, paczki; bramka `--jakosc`
   z mutacjami na zmianach.

## 11. Licencja

Rust, cargo, rustfmt, clippy, rust-analyzer, rustup — podwójna licencja MIT lub Apache-2.0; teksty licencji
i praw autorskich leżą w `/danaco/programy/kod/rust/rustup/toolchains/stable-x86_64-unknown-linux-gnu/share/doc/rust/`
(`COPYRIGHT.html`, katalog `licenses/`). GDB (GPL-3.0) i LLDB (Apache-2.0 z wyjątkiem LLVM) to pakiety systemowe.

## Polecenie cargo-nextest

`cargo-nextest` 0.9.146 (`/danaco/programy/bin/cargo-nextest`) to równoległy runner testów Rusta: każdy test w osobnym procesie, czytelniejszy raport i izolacja testów z panikami lub stanem globalnym. Zwykle wywołuje się go jako podpolecenie Cargo (`cargo nextest run`); samodzielna nazwa wymaga słowa `nextest` (`cargo-nextest nextest --version`, próba: „cargo-nextest 0.9.146”).

| Polecenie | Zastosowanie |
|---|---|
| `cargo nextest run` | uruchomienie wszystkich testów |
| `cargo nextest run NAZWA` | testy o nazwie zawierającej wzorzec |
| `cargo nextest list` | lista testów bez uruchamiania |
| `cargo nextest run --no-fail-fast` | pełny raport mimo porażek |

Nextest nie uruchamia testów dokumentacyjnych – te trzeba puścić osobno przez `cargo test --doc`. Bramka (`bramka`) używa nextesta, gdy jest dostępny (opcja `[rust] nextest = false` w `.bramka.toml` go wyłącza).
