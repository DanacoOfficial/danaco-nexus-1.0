---
name: typos
description: Wykrywa literówki w kodzie źródłowym, komentarzach, nazwach identyfikatorów, dokumentacji i innych tekstach angielskich (np. "recieve" → "receive", "seperate" → "separate", "teh" → "the"). Sięgaj po ten skill przed każdym commitem, przy przeglądzie pull requesta, przy porządkowaniu repozytorium z wieloma plikami, oraz gdy trzeba szybko (sekundy, nie minuty) przelecieć całe drzewo katalogów pod kątem literówek w angielskich słowach — zarówno w treści plików, jak i w nazwach zmiennych, funkcji i plików. Rozpoznaje literówki wyłącznie w słowach angielskich (i angielskopodobnych identyfikatorach kodu) — NIE sprawdza poprawności polszczyzny, gramatyki ani stylu; do tego użyj `vale` (styl i reguły) albo `hunspell`/`languagetool` (ortografia i gramatyka polska). Potrafi też automatycznie naprawić literówki (`--write-changes`) i pokazać diff przed naprawą (`--diff`).
license: typos-cli — MIT lub Apache-2.0 (podwójna licencja, do wyboru). Słownik literówek jest statyczną, wbudowaną listą par „błąd → poprawka", nie modelem AI. Bez opłat licencyjnych i bez ograniczeń komercyjnych.
---

# typos — wykrywanie literówek w kodzie i tekście angielskim

## 1. Do czego służy, kiedy sięgać, a kiedy nie

`typos` (typos-cli, wersja **1.50.0** na tym serwerze) to skaner literówek napisany w Rust, działający
na wbudowanym słowniku najczęstszych angielskich pomyłek („recieve"→„receive", „lenght"→„length",
„occured"→„occurred"). To narzędzie **programistyczne**, nie językowe: rozumie strukturę kodu — rozbija
identyfikatory `camelCase`, `snake_case`, `SCREAMING_CASE` na pojedyncze słowa i sprawdza każde z osobna,
rozpoznaje 197 typów plików (`--type-list`) i domyślnie pomija to, czego sprawdzać nie należy: pliki
binarne, katalog `.git`, wpisy z `.gitignore` i `.ignore`. Skanuje całe drzewo bez uruchamiania
interpretera — pojedynczy statyczny plik wykonywalny bez zależności.

Kiedy sięgać:
- przed commitem albo przy przeglądzie pull requesta — szybki skan całego drzewa lub tylko plików ze
  zmiany (`--file-list -`);
- przy jednorazowym audycie starego repozytorium — raport „które pliki mają najwięcej literówek"
  (przepis 6);
- do automatycznej naprawy oczywistych literówek (`-w`) po wcześniejszym przejrzeniu diffu (`--diff`);
- jako lekka bramka w potoku CI (kod wyjścia 2 przy znalezieniu, `--format sarif` do systemów code
  scanning).

Kiedy NIE — i czym to zastąpić:

| Sytuacja | Zamiast `typos` | Dlaczego |
|---|---|---|
| ortografia polskiego tekstu (portal, komunikaty UI) | `hunspell -d pl_PL` | słownik `typos` jest wyłącznie angielski — polskiej literówki nie zgłosi (patrz sekcja 8) |
| gramatyka, interpunkcja, kontekst zdania (PL lub EN) | `languagetool` | `typos` patrzy na pojedyncze słowa, nie na zdania |
| styl, spójność terminologii, zakazane zwroty | `vale` | to reguły stylu, nie słownik literówek |
| ogólna proza angielska bez struktury kodu | `codespell` lub `aspell`/`hunspell -d en_US` | dają większe pokrycie prozy kosztem większej liczby fałszywych alarmów; `typos` celuje w niski szum na kodzie |
| ocena, czy nazwa zmiennej jest sensowna semantycznie | przegląd kodu (`code-review`, `ast-grep`) | `typos` łapie błędy pisowni, nie jakość nazewnictwa |

Przewaga `typos` nad `codespell`/`aspell`/`hunspell`: bardzo niski szum na kodzie (słownik to
wyselekcjonowane pary „literówka → poprawka") i świadomość identyfikatorów; słabość — milczy poza
angielskim i na rzadkich słowach spoza słownika.

## 2. Ścieżki na serwerze

| Element | Wartość (sprawdzone 29.09.2026) |
|---|---|
| Polecenie | `typos` — jest w `PATH` każdej sesji |
| Ścieżka pliku | `command -v typos` → `/danaco/programy/kod/narzedzia/typos/typos` (statyczny ELF x86-64, 33 MB, `static-pie`, z `debug_info`) |
| Nakładka w `/danaco/programy/bin` | **brak** — `typos` NIE ma nakładki w `bin`; `type typos` rozwiązuje się wprost do katalogu `kod/narzedzia/typos`. Nie odwołuj się do nieistniejącej ścieżki `bin/typos` |
| Wersja | `typos --version` → **typos-cli 1.50.0** |
| Wpis w rejestrze | `/danaco/programy/katalog/rejestr/kod.json`, `"polecenie": "typos"`, dział `kod`, `obowiazkowy_dla: ["kod"]` |
| Wywołanie z rejestru | `typos --format brief src/ docs/` |
| Próba z rejestru | `typos --version >/dev/null 2>&1` (kod wyjścia 0 = program działa) |
| Licencje | `/danaco/programy/kod/narzedzia/typos/LICENSE-MIT` i `LICENSE-APACHE` (podwójna licencja) |

`typos` nie potrzebuje żadnego programu towarzyszącego ani modelu — cały słownik jest wbudowany w plik
wykonywalny (jedyny plik programu, bez mapowania „stara→nowa lokalizacja modelu"). Nakładka w
`/danaco/programy/bin` (jak dla `zap`, `duckdb`, `mitmproxy`) nie jest tu potrzebna, bo `typos` nie pisze
do `~/.<cos>` (dowód w sekcji 3).

## 3. Pliki tymczasowe, konfiguracja i domknięty katalog domowy

`typos` **nie tworzy** żadnej pamięci podręcznej, katalogu roboczego ani pliku w `~`. Cała konfiguracja
to plik w katalogu projektu, a domyślne działanie jest bezstanowe. Sprawdzone na tym serwerze:
`env -i PATH=/danaco/programy/kod/narzedzia/typos HOME=/nonexistent typos --format brief plik` zadziałał
normalnie (wykrył literówki, kod wyjścia 2) mimo nieistniejącego `HOME` — domknięty do zapisu katalog
domowy Danaco jest dla `typos` bez znaczenia i program nie napotka `Permission denied` na `~/.<cos>`.

- **Konfiguracja projektu**: wg dokumentacji programu (`doc/reference.md`) kolejność źródeł to: argumenty
  wiersza poleceń, plik z `--config PATH`, a następnie szukany w katalogach nadrzędnych jeden z plików
  `typos.toml`, `_typos.toml`, `.typos.toml`, `Cargo.toml` (pod `[workspace.metadata.typos]` lub
  `[package.metadata.typos]`) albo `pyproject.toml` (pod `[tool.typos]`). Efektywne, scalone wartości
  pokaże `typos --dump-config -`. To jedyne miejsce trwałej konfiguracji — nie ma pliku w `~/.config`.
- **Pliki tymczasowe i próby**: rób je w `$TMPDIR` (`/danaco/cache/konta/<konto>/tmp`), nigdy w katalogu
  projektu ani w `~`. Ten skill był testowany w `/danaco/cache/konta/admin/tmp/skille-proby/typos/`.
- **Globalne pliki ignore**: `--dump-config` pokazuje `ignore-global = true` — `typos` uwzględnia
  globalny `gitignore`, jeśli istnieje, ale jego brak (zamknięty `~`) nie jest błędem: program po prostu
  go pomija.
- **Kolory i strumienie**: domyślnie `--color auto` — w potoku bez terminala kolory znikają, więc
  `2>&1 | ...` daje czysty tekst. Do przetwarzania maszynowego użyj `--format brief`/`json`, nie `long`.

## 4. Przegląd opcji i trybów

```
typos [OPCJE] [ŚCIEŻKA]...          # domyślnie ŚCIEŻKA = katalog bieżący (.), `-` = stdin
```

To skrócony przegląd; użycie z realnym wynikiem jest w przepisach (sekcja 5).

- **Tryb pracy:** domyślny (wypisuje literówki, kod 2/0), `--diff` (podgląd, kod 0), `-w`/`--write-changes`
  (naprawa, kod 0), `--dump-config <PLIK|->`, `--type-list`, oraz diagnostyczne `--files`, `--file-types`,
  `--identifiers`, `--words`.
- **Wynik (`--format`):** `long` (domyślny), `brief` (`plik:wiersz:kol: error: …`), `json` (obiekt na
  linię), `sarif` (SARIF 2.1.0), `silent` (bez wyjścia, tylko kod). Do tego `--color auto|always|never`.
- **Zakres:** `--exclude <GLOB>` (wielokrotnie), `--hidden`, `--binary`, `--no-check-filenames`,
  `--no-check-files`, `--no-unicode`, `--no-ignore` (+ warianty `-dot`/`-vcs`/`-global`/`-parent`),
  `--force-exclude`, `--file-list <PLIK|->`.
- **Konfiguracja:** `-c <PLIK>`, `--isolated`, `--locale <en|en-us|en-gb|en-ca|en-au>` (brak polskiego!),
  `-j`/`--threads N`, `--sort`.

## 5. Przepisy krok po kroku (przetestowane na tym serwerze)

Wszystkie liczby pochodzą z uruchomień 29.09.2026 na drzewie prób: `rachunek.py` (Python, 17 literówek),
`klient.js` (JavaScript, 9), `opis.md` (Markdown + zdanie polskie, 6), `skroty.py` (2) — razem 34
literówki w 4 plikach.

### Przepis 1. Szybki skan repozytorium przed commitem

```bash
cd /sciezka/do/repo && typos
echo "kod wyjscia: $?"   # 0 = czysto, 2 = są literówki, 64 = błąd użycia
```
Skan całego drzewa prób (4 pliki) zajął ułamek sekundy i zwrócił 34 błędy z kodem wyjścia **2**. Kod 2
oznacza „znaleziono literówki" i jest normalnym wynikiem kontroli — nie łącz go automatycznie z
`git commit`, tylko pokaż listę człowiekowi lub agentowi do decyzji. Kod **0** to czysty wynik (osobny
plik `czysty.py` z jedną poprawną linią dał 0). Kod **64** to błąd użycia (zła ścieżka lub flaga,
sekcja 8) i trzeba go odróżniać od 2, bo to nie wynik kontroli, tylko pomyłka wywołania.

### Przepis 2. Zwięzła lista maszynowa i liczba literówek per plik

```bash
typos --format brief .
typos --format brief . 2>/dev/null | sed 's/:.*//' | sort | uniq -c
```
`--format brief` daje po jednej linii na literówkę w formacie `ścieżka:wiersz:kolumna: error: `słowo`
should be `poprawka``, łatwym do cięcia narzędziami tekstowymi. Na drzewie prób potok `uniq -c` policzył:
17 w `rachunek.py`, 9 w `klient.js`, 6 w `opis.md`, 2 w `skroty.py`. To najszybszy sposób ustalenia,
gdzie skupić przegląd, bez parsowania JSON. Uwaga: `$?` po potoku to kod ostatniego polecenia (`uniq`),
więc kod wyjścia `typos` sprawdzaj przed potokiem albo przez `PIPESTATUS[0]`.

### Przepis 3. Podgląd zmian przed jakąkolwiek naprawą: `--diff`

```bash
typos --diff docs/opis.md
```
Wynik na pliku prób:
```
--- docs/opis.md	original
+++ docs/opis.md	fixed
@@ -3 +3 @@
-This documentaion describes teh proccess of paymnet.
+This documentation describes the process of payment.
```
Sprawdzone na `opis.md`: `--diff` pokazał dwa zmienione wiersze i sześć poprawek, nie dotykając pliku na
dysku. Przeczytaj diff wiersz po wierszu: jeśli poprawka zmienia sens (skrót lub nazwa własna błędnie
uznana za literówkę), dodaj wyjątek do `_typos.toml` (przepisy 13–15) zamiast akceptować zmianę.
**Ważna pułapka**: `--diff` kończy się **kodem 0**, nawet gdy są literówki. Nie nadaje się więc jako
bramka blokująca w CI — do tego użyj domyślnego trybu albo `--format silent`.

### Przepis 4. Automatyczna naprawa po akceptacji diffu: `-w`

```bash
typos -w plik.md
git diff plik.md   # potwierdź w gicie, że zmiany są tym, czego się spodziewano
```
Na kopii `opis.md` polecenie `-w` poprawiło za jednym przebiegiem `documentaion→documentation`,
`teh→the`, `proccess→process`, `paymnet→payment`, `reciever→receiver`, `seperate→separate`, kończąc się
**kodem 0**. Kluczowa obserwacja bezpieczeństwa: zdanie polskie „Funkcja zwaraca warotść po
przetworzeniu" **pozostało nietknięte** — `typos` nie zna polskiego, więc nie „poprawił" polskich słów.
`typos` nie robi kopii zapasowej, więc jedyną siatką bezpieczeństwa jest `--diff` wcześniej lub `git diff`
później. Nigdy nie uruchamiaj `-w` na plikach niezacommitowanych bez wcześniejszego podglądu.

### Przepis 5. Wynik JSON do przetwarzania przez `jq` lub agenta

```bash
typos --format json src/klient.js | jq -r '.typo + " -> " + (.corrections|join(","))'
```
Każda linia JSON to obiekt z polami `type`, `path`, `line_num`, `byte_offset`, `typo`, `corrections`
(tablica sugestii). Na `klient.js` potok zwrócił `Retreive -> Retrieve`, `custmer -> customer`,
`adress -> address` itd. — gotową listę par do zbudowania podpowiedzi lub automatycznego zgłoszenia.
Pole `byte_offset` (nie kolumna znakowa) wskazuje miejsce niezależnie od szerokości znaków. `corrections`
bywa wieloelementowe (np. `calcualtion` → `calculations`, `calculation`), więc agent powinien pokazać
wszystkie warianty, a nie brać pierwszego na ślepo.

### Przepis 6. Raport „które pliki mają najwięcej literówek" (audyt)

```bash
typos --format json . | jq -s 'group_by(.path) | map({plik:.[0].path, liczba:length}) | sort_by(-.liczba)'
```
`jq -s` wczytuje wszystkie obiekty do jednej tablicy, grupuje po pliku i liczy. Na drzewie prób dał
uszeregowaną listę: `rachunek.py` 17, `klient.js` 9, `opis.md` 6, `skroty.py` 2. To właściwe narzędzie
do jednorazowego audytu dużego, starszego repozytorium przed włączeniem haka — pozwala zacząć od plików
z największą liczbą błędów. Dodaj `--sort`, jeśli chcesz stabilnej kolejności wyjścia między
uruchomieniami.

### Przepis 7. Wynik SARIF do systemów code scanning / CI

```bash
typos --format sarif . > wynik.sarif
```
`--format sarif` produkuje dokument SARIF 2.1.0 (`$schema` wskazuje `sarif-2.1.0.json`, wewnątrz `runs`,
`results`, `fixes` z `artifactChanges` i `replacements`). Taki plik wgrywają wprost systemy przeglądu kodu
(np. zakładka „code scanning" na GitHub/GitLab), które pokazują literówki jako adnotacje przy wierszach.
Sprawdzone na `opis.md`: wynik zaczyna się od poprawnego nagłówka SARIF i zawiera propozycje napraw, więc
narzędzie odbierające może zaproponować „apply fix". To lepszy format do integracji niż `brief`, gdy
odbiorcą jest maszyna z obsługą SARIF, a nie człowiek w terminalu.

### Przepis 8. Bramka CI wrażliwa tylko na kod wyjścia: `--format silent`

```bash
typos --format silent . || { echo "Są literówki — przejrzyj: typos ."; exit 1; }
```
`--format silent` nie wypisuje nic, a kod wyjścia zachowuje: na drzewie prób zwrócił **2** bez jednej
linii wyjścia. To idealny tryb do kroku CI, który ma tylko przepuścić albo zatrzymać budowanie i nie
zaśmiecać logu setkami linii. W przeciwieństwie do `--diff` (kod 0) domyślny tryb i `silent` faktycznie
sygnalizują błąd kodem 2. Pełną listę do wglądu człowiek uruchomi osobno zwykłym `typos .`.

### Przepis 9. Sprawdzenie tylko plików ze zmiany (hak przed commitem)

```bash
git diff --name-only --cached | typos --file-list - --format brief
```
`--file-list -` czyta listę ścieżek (po jednej w wierszu) ze standardowego wejścia — dużo szybsze niż
skan całego repozytorium, gdy zmieniono kilka plików w dużym projekcie. Sprawdzone: podanie
`src/klient.js` i `src/skroty.py` przez stdin dało dokładnie 9 + 2 literówki, pomijając resztę drzewa.
To naturalny wzorzec do haka `pre-commit` (przepis w sekcji 6). Zamiast `-` można wskazać zwykły plik z
listą ścieżek, np. wygenerowany wcześniej `do_sprawdzenia.txt`.

### Przepis 10. Sprawdzenie tekstu ze standardowego wejścia

```bash
echo "recieve teh reuslt" | typos -
```
Argument `-` każe czytać treść z stdin — przydatne, gdy agent chce sprawdzić fragment tekstu bez
zapisywania go do pliku (np. wygenerowany komunikat, treść commitu). Sprawdzone: wejście
`recieve teh reuslt` dało trzy błędy (`recieve→receive`, `teh→the`, `reuslt→result`) z kodem wyjścia 2.
Lokalizacja pokazana jest jako `-:1:kolumna`, więc numer wiersza odnosi się do wejścia, nie do pliku. To
lekka kontrola pojedynczego napisu w potoku, bez tworzenia plików tymczasowych w projekcie.

### Przepis 11. Wykluczenie ścieżek flagą `--exclude`

```bash
typos --format brief --exclude '*.md' .
```
`--exclude` przyjmuje glob i można go podać wielokrotnie; pomija pasujące ścieżki. Sprawdzone: na drzewie
prób `--exclude '*.md'` dało 28 literówek zamiast 34 — pominął `opis.md` (6 błędów), zostawiając
`klient.js` (9), `rachunek.py` (17) i `skroty.py` (2). Wada: glob dotyczy ścieżki względnej, a wzorce bez
`*/` mogą nie złapać zagnieżdżonych katalogów. Do trwałych wykluczeń lepszy jest `_typos.toml`
(`[files] extend-exclude`, przepis 12) niż mnożenie flag w każdym wywołaniu.

### Przepis 12. `_typos.toml`: trwałe wykluczenie katalogu (`files.extend-exclude`)

```toml
# _typos.toml w katalogu głównym repozytorium
[files]
extend-exclude = ["docs/", "*.lock", "CHANGELOG.md"]
```
Sprawdzone: po dodaniu `extend-exclude = ["docs/"]` katalog `docs/` zniknął z wyników (`opis.md` przestał
być zgłaszany), a `src/` nadal był sprawdzany (17 + 9 literówek). To właściwe miejsce na katalogi
generowane, pliki blokad zależności i pliki, które z założenia zawierają „literówki" (np. próbki danych).
Wzorce są relatywne do katalogu z plikiem konfiguracji. Uwaga: jawne wskazanie wykluczonego pliku w
poleceniu i tak go sprawdzi, chyba że dodasz `--force-exclude` (przepis 20).

### Przepis 13. `_typos.toml`: wyciszenie skrótu/nazwy własnej (`default.extend-words`)

```toml
[default.extend-words]
ND = "ND"        # klucz musi być słowem, które typos zgłasza; wartość = poprawka na samo siebie
```
`typos` domyślnie zgłasza fałszywy alarm `ND` → `AND` (potwierdzone na `skroty.py`: dwa trafienia w
`ND = 3` i w komentarzu „large ND array"). Po dodaniu `ND = "ND"` `skroty.py` przestał być zgłaszany, a
literówki w innych plikach dalej były łapane — wyciszenie działa selektywnie. Wpisuj tu tylko słowa,
które `typos` faktycznie zgłasza: nazwa „Danaco" w tym samym pliku NIE była alarmem, więc dodawać jej nie
trzeba. Tak obsługuj skróty i akronimy produktów: raz w `_typos.toml`, nie przez ignorowanie ostrzeżeń
przy każdym uruchomieniu.

### Przepis 14. `_typos.toml`: wyciszenie całego identyfikatora (`default.extend-identifiers`)

```toml
[default.extend-identifiers]
totalAmountRecieved = "totalAmountRecieved"
```
Gdy pojedyncza, celowo dziwna nazwa (np. zgodna z zewnętrznym API) wywołuje alarm, a nie chcesz wyciszać
słowa w całym repozytorium, wycisz cały identyfikator. Sprawdzone: bez configu `typos` zgłaszał
`totalAmountRecieved` (rozbite na `Recieved`) oraz osobną zmienną `recieved`. Po dodaniu wpisu **cały
identyfikator** `totalAmountRecieved` zniknął z wyników, a zwykłe `recieved` w tym samym pliku **nadal
było łapane**. To różnica między `extend-identifiers` (dopasowanie całej nazwy) a `extend-words`
(dopasowanie pojedynczego słowa po rozbiciu) — wybieraj węższe narzędzie, żeby nie ukryć prawdziwych
błędów.

### Przepis 15. `_typos.toml`: wyciszenie wzorca regularnym wyrażeniem (`default.extend-ignore-re`)

```toml
[default]
extend-ignore-re = ["\"[a-z_]+_hash\""]
```
`extend-ignore-re` pomija fragmenty pasujące do wyrażenia regularnego — do wyciszania tokenów, hashy,
kluczy licencyjnych, identyfikatorów base64 itp. Sprawdzone: bez configu `typos` zgłaszał `recieve`
wewnątrz literału `"abcdefg_recieve_hash"` oraz osobną zmienną `recieved`. Po dodaniu wzorca literał
został **pominięty**, a `recieved` w tym samym pliku **nadal łapane**. To najwęższe z narzędzi wyciszania
— używaj, gdy problem to konkretny wzorzec tekstu (np. „każdy napis kończący się `_hash`"), a nie
pojedyncze słowo czy nazwa.

### Przepis 16. Wariant angielskiego: `--locale`

```bash
typos --locale en-gb .
```
`--locale` zmienia wariant sugestii między odmianami angielskiego (`en`, `en-us`, `en-gb`, `en-ca`,
`en-au`). Sprawdzone na `organiztion`: domyślnie/`en-us` sugeruje `organization`, a `--locale en-gb` —
`organisation`. **Nie ma locale polskiego** — `typos` obsługuje wyłącznie odmiany angielskiego, więc
`--locale` nie włączy sprawdzania polszczyzny (do tego sekcja 8 i `hunspell`). Wariant można ustawić na
stałe w `_typos.toml` przez `[default] locale = "en-gb"`.

### Przepis 17. Literówki w identyfikatorach `camelCase`/`snake_case`

```bash
typos --format brief src/rachunek.py
```
`typos` rozbija nazwy na słowa i sprawdza każde z osobna — to jego przewaga nad korektorami prozy.
Sprawdzone na `rachunek.py`: z `totalAmountRecieved` wyciągnął `Recieved` → `Received`, z klasy
`PaymentProcesor` — `Procesor` → `Processor`, a z metody `proccess_paymnet` dwa błędy naraz:
`proccess` → `process` i `paymnet` → `payment`. Dlatego łapie literówki w kodzie, których nie widzą
narzędzia nierozumiejące `camelCase`/`snake_case`. Podgląd samego rozbicia dają tryby diagnostyczne
`--identifiers` (całe nazwy) i `--words` (słowa po rozbiciu).

### Przepis 18. Literówka w nazwie pliku i jej wyłączenie

```bash
typos src/reciever_moduel.py
typos --no-check-filenames src/reciever_moduel.py
```
Domyślnie `typos` sprawdza również nazwy plików. Sprawdzone: plik `reciever_moduel.py` dał dwa błędy z
samej nazwy (`reciever` → `receiver`, `moduel` → `module`), niezależnie od treści. Flaga
`--no-check-filenames` wyłącza sprawdzanie nazw (wynik: kod 0, brak błędów), gdy nazwy plików generuje
narzędzie i dają szum (np. paczki w `node_modules`). Symetrycznie `--no-check-files` sprawdza tylko
nazwy, pomijając zawartość.

### Przepis 19. Pliki wykluczone z gita (respektowanie `.gitignore`)

```bash
typos .              # pomija to, co jest w .gitignore
typos --no-ignore .  # sprawdza również pliki ignorowane przez gita
```
Sprawdzone: po wpisaniu `src/klient.js` do `.gitignore` `typos .` przestał go zgłaszać (znikło 9
literówek). Flaga `--no-ignore` przywróciła go do wyników. Domyślne respektowanie `.gitignore`/`.ignore` jest
wygodne w normalnej pracy, ale przed publikacją katalogu wynikowego (`dist/`, `build/`), który jest w
`.gitignore`, użyj `--no-ignore` (ewentualnie `--hidden` dla plików z kropką), bo inaczej `typos` go
pominie. Węższe warianty (`--no-ignore-vcs`, `--no-ignore-dot`, `--no-ignore-parent`) sterują pojedynczymi
warstwami reguł ignore.

### Przepis 20. Jawna ścieżka do wykluczonego pliku: `--force-exclude`

```bash
typos --force-exclude src/skroty.py
```
Domyślnie wykluczenie z `[files] extend-exclude` NIE dotyczy pliku podanego w poleceniu jawnie. Przy
`extend-exclude = ["skroty.py"]` polecenie `typos src/skroty.py` i tak zgłosiło dwa błędy (kod 2). Po
dodaniu `--force-exclude` ten sam plik został pominięty (kod 0). Użyj tej flagi w hakach i skryptach,
które dostają listę ścieżek (np. wszystkie zmienione pliki), a mimo to mają uszanować wykluczenia z
`_typos.toml` — bez niej wykluczone pliki „przeciekają" przez jawną listę.

### Przepis 21. Diagnostyka: co i jak `typos` sprawdza

```bash
typos --dump-config -     # efektywna konfiguracja (po scaleniu _typos.toml i domyślnych)
typos --type-list | wc -l # liczba obsługiwanych typów plików
typos --files .           # które pliki zostałyby sprawdzone
```
`--dump-config -` wypisuje pełną, scaloną konfigurację (`[files]` z `ignore-hidden`, `ignore-vcs` itd.
oraz `[default]` z `locale`, `ignore-hex`, `unicode`, listami `extend-ignore-*-re`) — pierwszy krok, gdy
coś jest lub nie jest sprawdzane wbrew oczekiwaniom. `--type-list` pokazał **197** typów z rozszerzeniami
(np. `py: *.py`, `js: *.js`). Na drzewie prób `--files .` wylistował 4 objęte pliki, a `--file-types .`
podał typ każdego (`./src/rachunek.py: py`, `./src/klient.js: js`, `./docs/opis.md: md`) — tak
odpowiadasz na pytanie „dlaczego ten plik został pominięty" bez zgadywania. Do debugowania konfliktu
configów pomaga `--isolated` (pomija wszystkie pliki konfiguracji).

### Przepis 22. Polski tekst — poza zakresem `typos`, przekaż dalej

```bash
typos --format brief materialy_pl/      # najpewniej pusto lub tylko wtrącenia angielskie
hunspell -d pl_PL -l materialy_pl/tekst.txt   # właściwa kontrola polskiego
```
`typos` nie zgłosi polskiej literówki — na zdaniu „Funkcja zwaraca warotść" milczał (sekcja 8). Nie
traktuj więc czystego wyniku `typos` na materiałach polskich jako dowodu poprawności. W projekcie z
polskimi treściami (portal, komunikaty UI) uruchamiaj `typos` na częściach angielskich (kod,
identyfikatory, komentarze), a polszczyznę oddawaj do `hunspell -d pl_PL` (ortografia) lub `languagetool`
(ortografia + gramatyka + interpunkcja). Trzy narzędzia, trzy warstwy — uzupełniają się, nie zastępują.

## 6. Integracja z innymi programami serwera

| Program | Połączenie |
|---|---|
| `bramka` | **komplementarne, nie zależne**: bramka 2.0 (testy dotknięte zmianą + lint zmienionych plików) **nie uruchamia** `typos` — lintery pilnują składni i stylu kodu, a `typos` łapie literówki w nazwach i komentarzach, których lint przepuszcza. Uruchamiaj oba obok siebie. **Kolizja kodów wyjścia**: u `typos` kod **2** = znaleziono literówki (normalny wynik), a u `bramki` kod **2** = błąd użycia / nierozpoznany projekt — agent łączący oba w CI musi rozróżniać, które polecenie zwróciło 2 |
| `lefthook`, `pre-commit` | hak `pre-commit` z listą plików ze zmiany (`typos --file-list -` na `git diff --cached --name-only`); dzięki szybkości nie spowalnia commitu |
| `git` | `git diff --name-only`/`--cached` jako źródło listy dla `--file-list -`; `git diff` po `-w` jako weryfikacja naprawy |
| `jq` | `--format json` + `jq` do agregacji, raportów per plik (przepis 6) i budowy list poprawek |
| `vale` | pilnuje stylu i terminologii dokumentacji; `typos` — literówek pojedynczych słów; różne warstwy |
| `hunspell`, `languagetool` | polszczyzna (ortografia, gramatyka) — tam, gdzie `typos` milczy (sekcja 8, przepis 22) |
| `codespell`, `aspell` | alternatywy o większym pokryciu prozy i większym szumie; `typos` wybieraj do kodu |
| systemy code scanning (GitHub/GitLab) | `--format sarif` → adnotacje przy wierszach z propozycją naprawy (przepis 7) |

## 7. Wydajność

Pomiar na drzewie syntetycznym 3000 plików Python (~12 MB, po 4 literówki w pliku), 29.09.2026,
`/usr/bin/time`:

| Operacja | Czas | Pamięć (RSS) |
|---|---|---|
| `typos <drzewo>` (przebieg 1) | 0,28 s | ~19,5 MB |
| `typos <drzewo>` (przebiegi 2–3) | 0,25 s | ~19,5 MB |
| `typos -j 2 <drzewo>` | 0,16 s | — |

- Skan wykrył 12000 literówek na 3000 plików w ćwierć sekundy — narzut startowy jest pomijalny, bo to
  jeden statyczny plik bez interpretera. Nadaje się do uruchamiania przy każdym commicie i w każdym kroku
  CI bez odczuwalnego opóźnienia.
- Liczba wątków `-j` przy tak małym drzewie jest bez znaczenia: różnica 0,16 s vs 0,25 s to szum
  uruchomieniowy. `-j` liczy się dopiero na drzewach o rzędy wielkości większych; na współdzielonym
  serwerze rozważ wtedy `-j 2`, by nie zająć wszystkich rdzeni.
- Zużycie pamięci jest stałe i niskie (~19,5 MB RSS) niezależnie od przebiegu.
- Program jest lekki: nie potrzebuje `nice`/`ionice`/`timeout` (te są dla programów ciężkich, np. AI).
  Na dużych drzewach głównym kosztem jest wejście-wyjście dysku, nie CPU.

## 8. Typowe błędy: objaw → przyczyna → naprawa

| Objaw | Przyczyna | Naprawa |
|---|---|---|
| `typos` milczy na oczywistej polskiej literówce (np. „zwaraca warotść") | słownik jest wyłącznie angielski — to zakres narzędzia, nie usterka | polszczyznę sprawdzaj `hunspell -d pl_PL` / `languagetool` (przepis 22) |
| fałszywy alarm na skrócie/akronimie (np. `ND` → `AND`) | krótkie, niestandardowe słowo trafiło w słownik | dodaj `[default.extend-words]` `ND = "ND"` (przepis 13) |
| fałszywy alarm na jednej dziwnej nazwie z zewnętrznego API | pojedynczy identyfikator | `[default.extend-identifiers]` (przepis 14), nie wyciszaj słowa globalnie |
| fałszywy alarm w tokenie/hashu/kluczu | literówkopodobny fragment w napisie | `[default.extend-ignore-re]` z wzorcem (przepis 15) |
| hak w CI „nie blokuje" mimo literówek | użyto `--diff` lub `-w` — oba kończą się **kodem 0** | do bramki użyj trybu domyślnego albo `--format silent` (przepisy 1, 8) |
| `argument … is not found` i kod **64** | zła ścieżka | popraw ścieżkę; kod 64 to błąd użycia, nie wynik kontroli (2) |
| `error: unexpected argument …` i kod **64** | literówka we fladze | sprawdź `typos --help`; odróżniaj 64 (użycie) od 2 (znaleziono literówki) |
| plik w poleceniu sprawdzony mimo `extend-exclude` | jawna ścieżka omija wykluczenie | dodaj `--force-exclude` (przepis 20) |
| plik wygenerowany (`dist/`) pominięty | jest w `.gitignore` | `typos --no-ignore` (przepis 19) |
| nieoczekiwane wyciszenie/wykrycie | inny `_typos.toml` w górę drzewa lub w `pyproject.toml` | `typos --dump-config -` i ewentualnie `--isolated` (przepis 21) |
| „AmE vs BrE" — sugeruje `organization`, oczekiwano `organisation` | domyślne locale `en` | `--locale en-gb` lub `[default] locale = "en-gb"` (przepis 16) |

## 9. Checklista

- [ ] `typos --version` → `typos-cli 1.50.0` (próba z rejestru: `typos --version >/dev/null 2>&1`, kod 0).
- [ ] Wywołuj `typos` z `PATH`, nie ścieżką nakładki `bin/typos` (nakładki nie ma).
- [ ] Przed automatyczną naprawą zawsze `--diff`; po `-w` zawsze `git diff` (brak kopii zapasowej).
- [ ] W CI używaj trybu domyślnego lub `--format silent` (kod 2), NIE `--diff`/`-w` (kod 0).
- [ ] Odróżniaj kody wyjścia: 0 czysto, 2 są literówki, 64 błąd użycia.
- [ ] Fałszywe alarmy wyciszaj w `_typos.toml`: `extend-words` (słowo), `extend-identifiers` (nazwa),
      `extend-ignore-re` (wzorzec), `[files] extend-exclude` (ścieżki) — najwęższym możliwym narzędziem.
- [ ] Polszczyzny NIE sprawdzaj `typos` — przekaż do `hunspell`/`languagetool` (`typos` milczy poza EN).
- [ ] `--force-exclude`, gdy skrypt podaje jawne ścieżki, a wykluczenia z configu mają obowiązywać.
- [ ] Próby w `$TMPDIR` (`/danaco/cache/konta/<konto>/tmp`), nie w katalogu projektu ani w `~`.

## 10. Ścieżka nauki

1. **Podstawy.** Przepisy 1–2: skan repozytorium, kody wyjścia (0/2/64), `--format brief`.
2. **Przegląd i naprawa.** Przepisy 3–4: `--diff` przed `-w`, polski tekst zostaje nietknięty.
3. **Maszynowo.** Przepisy 5–8: `json`/`jq`, raport audytowy, `sarif`, `silent` i pułapka kodu 0.
4. **Zakres skanu.** Przepisy 9–11, 18–20: `--file-list -`, stdin, `--exclude`, nazwy plików, `.gitignore`.
5. **Konfiguracja.** Przepisy 12–16: `_typos.toml` (`extend-exclude`/`-words`/`-identifiers`/`-ignore-re`,
   `locale`).
6. **Diagnostyka i granice.** Przepisy 17, 21–22: identyfikatory, `--dump-config`/`--type-list`, oddanie
   polszczyzny do `hunspell`/`languagetool`; integracja z `bramka` (sekcja 6).

## 11. Licencja

`typos-cli` — podwójna licencja **MIT lub Apache-2.0** (do wyboru; pliki `LICENSE-MIT` i `LICENSE-APACHE`
w katalogu `/danaco/programy/kod/narzedzia/typos/`). Otwarte oprogramowanie, bez opłat i bez ograniczeń
komercyjnych. Słownik to statyczna, wbudowana lista par „błąd → poprawka", a nie model uczony na danych —
nie ma więc pytań o licencję zbioru treningowego ani o poufność (praca w pełni offline). Bezpieczne do
użycia także na kodzie klienta.
