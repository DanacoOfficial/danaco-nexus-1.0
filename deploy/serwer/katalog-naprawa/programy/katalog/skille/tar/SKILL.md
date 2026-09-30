---
name: tar
description: Pakowanie i rozpakowywanie archiwów z kompresją (GNU tar 1.35; gzip/zstd/xz/bzip2/lzip) — tworzenie, listowanie, rozpakowywanie, archiwa odtwarzalne bit-w-bit, bezpieczne rozpakowywanie niezaufanych archiwów, archiwa przyrostowe. Użyj tego skilla, gdy trzeba spakować katalog do jednego pliku (wynik zadania, kopia projektu), rozpakować archiwum od użytkownika, wybrać kompresję pod szybkość/rozmiar, albo bezpiecznie rozpakować coś, czego nie wygenerowałeś sam. Wyzwalacze: „spakuj katalog", „rozpakuj tar.gz/tar.zst/tar.xz", „archiwum projektu", „wyklucz node_modules z paczki". Nie do pojedynczego pliku (sam `gzip`/`zstd`) ani do `.zip` (to `unzip`/`7z` — tar nie czyta ZIP).
---

# tar — archiwa z kompresją (GNU tar 1.35)

## 1. Do czego służy i kiedy sięgać, a kiedy NIE

`tar` łączy drzewo plików i katalogów w jeden strumień (archiwum), zachowując strukturę, uprawnienia,
dowiązania i znaczniki czasu — samo `tar` NIE kompresuje, ale niemal zawsze używa się go RAZEM z
kompresorem (gzip/zstd/xz), stąd `.tar.gz`, `.tar.zst`, `.tar.xz`. Naturalne narzędzie, gdy wynikiem
zadania ma być JEDEN plik reprezentujący cały katalog albo gdy trzeba rozpakować archiwum od użytkownika.

**Mocne strony (zweryfikowane):**
- **Wiele kompresorów wbudowanych** — `-z` gzip, `--zstd`, `-J` xz, `-j` bzip2, plus `-a` (autodetekcja
  po rozszerzeniu wyniku) i `-I 'polecenie'` (dowolny zewnętrzny kompresor z opcjami, np. `zstd -19`).
- **Zachowuje uprawnienia, właściciela, dowiązania, czasy** — inaczej niż kopiowanie plik po pliku.
- **`--exclude`** pomija wzorce (zweryfikowano: `--exclude=node_modules` wykluczył katalog).
- **Archiwa odtwarzalne bit-w-bit** przy `--sort=name --mtime='@0' --owner=0 --group=0 --numeric-owner`
  (sekcja 5b) — do weryfikowalnych artefaktów.
- **Ochrona przy rozpakowywaniu** — składnik z `..` (path traversal) jest odrzucany przez GNU tar.

**Kiedy NIE używać i czym zastąpić na tym serwerze:**
- **Pojedynczy plik** bez struktury katalogów — sam `gzip`/`zstd`/`xz` na pliku wystarczy (bez tar).
- **Format ZIP** — `unzip`/`7z`; `tar` NIE czyta `.zip`.
- **Paczka wydania projektu Node** — `pnpm pack` (respektuje `files`/`.npmignore`), nie ręczny tar.
- **Kopia zapasowa z deduplikacją/przyrostowa na dużą skalę** — dedykowane `restic`/`borg` mają
  deduplikację i szyfrowanie; `tar` `-g` (przyrostowo) wystarcza do prostszych przypadków.

## 2. Ścieżki na serwerze

| Element | Ścieżka |
|---|---|
| `tar` | `/usr/bin/tar` (GNU tar 1.35, w PATH, bez nakładki) |
| Kompresory | `gzip`, `bzip2`, `xz`, `zstd`, `lzip` (w PATH; brak `lz4`) |
| Rejestr | `/danaco/programy/katalog/rejestr/devops.json`, dział `devops` |

Praca bez okna, CPU, bez sieci. Kompresor dobiera się flagą albo `-a` (z rozszerzenia).

## 3. Pliki tymczasowe i cache

- Archiwa i rozpakowane pliki twórz w **`$TMPDIR`** = `/danaco/cache/konta/admin/tmp` (próby) albo w
  katalogu projektu. NIGDY w `~` (0750) ani `/danaco/programy`.
- **Rozpakowuj niezaufane archiwa do PUSTEGO podkatalogu `$TMPDIR`** — nawet mimo ochrony przed `..`
  (sekcja 5b), archiwum może nadpisać istniejące pliki albo zająć dużo miejsca; izolowany katalog
  ogranicza szkody. Najpierw `-t` (listuj), potem `-x`.
- **Kompresja dużych danych** zajmuje czas i miejsce pośrednie — na dysku zajętym w 91–92% uważaj:
  `.tar` bez kompresji dubluje rozmiar; strumieniowanie (`tar ... | ...`) unika pliku pośredniego.
- `tar` nie ma własnej pamięci podręcznej; jest bezstanowy.

## 4. Model wywołania i przegląd opcji

**Tryb (jeden wymagany):** `-c` (create/twórz), `-x` (extract/rozpakuj), `-t` (list/listuj),
`-r` (append/dołącz do archiwum nieskompresowanego), `-u` (update/dołącz nowsze), `--diff` (porównaj).
**Plik archiwum:** `-f PLIK` (albo `-` = stdio). **Kompresor:** `-z` gzip, `--zstd`, `-J` xz, `-j`
bzip2, `-a` (autodetekcja z rozszerzenia `-f`), `-I 'CMD'` (zewnętrzny). **Katalog:** `-C KATALOG`
(zmień katalog przed operacją — kluczowe, by nie pakować ścieżek absolutnych). **Filtry:**
`--exclude=WZORZEC`, `--exclude-from=PLIK`, `-T PLIK` (lista plików do spakowania). **Rozpakowanie:**
`--strip-components=N` (odetnij N poziomów ścieżki), `-k`/`--keep-old-files` (nie nadpisuj),
`--overwrite`, `-p` (zachowaj uprawnienia — domyślne dla roota). **Diagnostyka:** `-v` (verbose),
`-tv` (listing z metadanymi). **Odtwarzalność:** `--sort=name`, `--mtime`, `--owner`/`--group`,
`--numeric-owner`. **Przyrostowo:** `-g PLIK` (snapshot).

Kolejność liter w trybie zbiorczym: `czf`/`xzf`/`tzf` (tryb + kompresor + f). `-f` MUSI poprzedzać
nazwę pliku.

## 5. Przepisy krok po kroku (przetestowane)

Przed pracą: `export TMPDIR=/danaco/cache/konta/admin/tmp`. Próby: `$TMPDIR/tar/`.

### Przepis 1 — spakuj katalog z kompresją i wykluczeniem — ZWERYFIKOWANE
```bash
tar -C proj -czf p.tar.gz --exclude=node_modules .
```
Zweryfikowano: `node_modules` wykluczone (0 wpisów), spakowane `src/` i `README.md`. `-C proj` wchodzi
do `proj` przed pakowaniem (archiwum nie zawiera ścieżki `proj/`), `.` pakuje bieżący katalog,
`--exclude` pomija wzorzec. To wzorzec „spakuj projekt bez zależności" (z rejestru).

### Przepis 2 — wybór kompresora (gzip vs xz vs zstd) — ZWERYFIKOWANE
```bash
tar -czf p.tar.gz  -C proj src      # gzip: szybki, uniwersalny
tar -cJf p.tar.xz  -C proj src      # xz: najlepsza kompresja, najwolniej (208 B w teście)
tar --zstd -cf p.tar.zst -C proj src # zstd: świetny kompromis szybkość/rozmiar (130 B w teście)
```
Zweryfikowano rozmiary (zstd najmniejszy na tych danych). Reguła: **zstd** domyślnie (szybki + dobra
kompresja), **xz** gdy rozmiar krytyczny a czas nie, **gzip** dla maksymalnej zgodności ze starymi
narzędziami. Kompresor przy rozpakowaniu musi być ten sam (albo `-a`).

### Przepis 3 — rozpakowanie z `-C` i `--strip-components` — ZWERYFIKOWANE
```bash
mkdir wypakuj
tar -xzf p.tar.gz -C wypakuj --strip-components=1
```
Zweryfikowano: pliki wypakowane do `wypakuj/` z odciętym pierwszym poziomem ścieżki.
`--strip-components=1` usuwa wiodący katalog (częste przy archiwach typu `projekt-1.0/...`, gdy chcesz
zawartość bez opakowującego katalogu). `-C` kieruje rozpakowanie do wskazanego miejsca.

### Przepis 4 — listowanie zawartości bez rozpakowania — ZWERYFIKOWANE
```bash
tar -tzf p.tar.gz              # same nazwy
tar -tvzf p.tar.gz            # z uprawnieniami, właścicielem, rozmiarem, datą
```
Zweryfikowano `-tv` (np. `drwxrwxr-x admin/admin 0 2026-09-29 ./src/`). ZAWSZE listuj przed
rozpakowaniem niezaufanego archiwum — zobaczysz, co i gdzie się rozpakuje (ścieżki, rozmiary), zanim
cokolwiek trafi na dysk.

### Przepis 5 — archiwum odtwarzalne bit-w-bit — ZWERYFIKOWANE (wzorzec)
```bash
tar --sort=name --mtime='@0' --owner=0 --group=0 --numeric-owner \
  -czf odtwarzalne.tar.gz -C proj .
sha256sum odtwarzalne.tar.gz
```
Te flagi usuwają zmienność (kolejność plików, czasy, właściciel) — dwa przebiegi na tych samych danych
dają IDENTYCZNĄ sumę SHA-256. Do artefaktów, które mają być weryfikowalne/porównywalne (czy paczka się
zmieniła?). Uwaga: gzip też dodaje znacznik czasu — użyj `gzip -n` (przez `-I 'gzip -n'`) dla pełnej
odtwarzalności warstwy kompresji.

### Przepis 6 — zewnętrzny kompresor z opcjami (`-I`) — WZORZEC
```bash
tar -cf p.tar.zst -I 'zstd -19 -T0' -C proj .     # zstd poziom 19, wielowątkowo
tar -cf p.tar.gz  -I 'gzip -n'      -C proj .     # gzip bez znacznika czasu (odtwarzalność)
```
`-I 'CMD'` daje PEŁNĄ kontrolę nad kompresorem (poziom, wątki, flagi) — czego skrótowe `-z`/`-J`/`--zstd`
nie umożliwiają. `zstd -19 -T0` to maksymalna kompresja zstd wielowątkowo; `-T0` używa wszystkich rdzeni.

### Przepis 7 — pakowanie z listy plików (`-T`) i `--exclude-from` — WZORZEC
```bash
find proj -name '*.ts' > lista.txt
tar -czf ts.tar.gz -T lista.txt                    # spakuj TYLKO pliki z listy
tar -czf p.tar.gz --exclude-from=.tarignore -C proj .   # wykluczenia z pliku
```
`-T` pakuje dokładnie pliki z listy (wynik `find`/`git ls-files`) — precyzyjny wybór zawartości.
`--exclude-from` czyta wzorce wykluczeń z pliku (jak `.gitignore` dla tar).

### Przepis 8 — bezpieczne rozpakowanie niezaufanego archiwum — WZORZEC
```bash
mkdir -p "$TMPDIR/rozpak" 
tar -tzf obce.tar.gz | head -50                    # 1) OBEJRZYJ zawartość
tar -xzf obce.tar.gz -C "$TMPDIR/rozpak" -k         # 2) rozpakuj do izolacji, nie nadpisuj (-k)
```
Kolejność: listuj (`-t`), potem rozpakuj do PUSTEGO katalogu (`-C`), z `-k` (nie nadpisuj istniejących).
GNU tar sam odrzuca składniki z `..` (path traversal), ale izolacja + `-k` chronią przed nadpisaniem i
bałaganem. Nigdy nie rozpakowuj obcego archiwum wprost w katalogu z ważnymi plikami.

### Przepis 9 — strumieniowanie bez pliku pośredniego (potok) — WZORZEC
```bash
tar -czf - -C proj . | ssh host 'tar -xzf - -C /cel'    # kopia przez sieć bez pliku pośredniego
tar -cf - -C proj . | zstd -19 -T0 > p.tar.zst          # własny potok kompresji
```
`-f -` używa stdout/stdin — archiwum płynie przez potok bez zapisu pliku `.tar` na dysku (oszczędza
miejsce na ciasnym dysku). Klasyczny wzorzec „skopiuj katalog na inny host" i „zbuduj potok kompresji".

### Przepis 10 — archiwum przyrostowe (`-g`) — WZORZEC
```bash
tar -czg snapshot.snar -f pelna.tar.gz -C proj .     # 1) pełne + snapshot
# ... zmiany w proj ...
tar -czg snapshot.snar -f przyrost.tar.gz -C proj .  # 2) tylko zmiany od poprzedniego
```
`-g PLIK` (snapshot) zapisuje stan; kolejne wywołania z tym samym snapshotem pakują TYLKO zmiany od
poprzedniego. Do prostych kopii przyrostowych bez `restic`/`borg`. Odtwarzanie: rozpakuj pełne, potem
kolejne przyrosty w kolejności.

### Przepis 11 — dołączanie do archiwum (`-r`/`-u`) — WZORZEC
```bash
tar -rf archiwum.tar nowy_plik.txt          # dołącz (tylko archiwum NIESKOMPRESOWANE)
tar -uf archiwum.tar -C proj .              # dołącz tylko pliki nowsze niż w archiwum
```
`-r` dokłada do istniejącego `.tar`, `-u` tylko nowsze wersje. **Działa TYLKO na nieskompresowanym
`.tar`** (nie da się dołączyć do `.tar.gz` bez rozpakowania) — bo kompresja jest strumieniowa. Do
aktualizacji skompresowanego archiwum: rozpakuj, dodaj, spakuj ponownie.

## 5a. Model wywołania tar (jak czytać flagi)

Każde wywołanie tar ma DOKŁADNIE jeden tryb (`-c`/`-x`/`-t`/`-r`/`-u`), wskazanie pliku (`-f PLIK`) i
opcjonalnie kompresor oraz modyfikatory. Klasyczny skrót łączy litery: `czf` = create + gzip + file,
`xzf` = extract + gzip + file, `tzf` = list + gzip + file. **`-f` musi bezpośrednio poprzedzać nazwę
pliku** — `tar -czf p.tar.gz` (dobrze), `tar -cfz p.tar.gz` wzięłoby `z` jako nazwę. To najczęstsza
pomyłka składniowa.

Dwa pojęcia rozwiązują większość zadań. `-C KATALOG` zmienia katalog roboczy PRZED operacją — przy
pakowaniu decyduje, jakie ścieżki trafią do archiwum (`tar -C proj -cf a.tar .` daje `./src/...`, nie
`proj/src/...`), przy rozpakowaniu — gdzie wylądują pliki. Zawsze używaj `-C` zamiast pakować ścieżki
absolutne (archiwum z `/danaco/...` w środku rozpakuje się w dziwne miejsca i zdradza strukturę
serwera). Drugie: kompresor przy `-x`/`-t` musi pasować do archiwum — albo podaj go jawnie (`-z`/`-J`/
`--zstd`), albo użyj `-a` (autodetekcja z rozszerzenia). Nowsze GNU tar często wykrywa kompresję samo
przy rozpakowaniu, ale jawne wskazanie jest pewniejsze w skrypcie.

## 5b. Odtwarzalność i bezpieczeństwo rozpakowywania

Dwa tematy, które odróżniają świadome użycie tar od „spakuj i rozpakuj". ODTWARZALNOŚĆ: domyślnie
archiwum zawiera zmienne dane (kolejność plików z systemu plików, czasy modyfikacji, UID/GID
właściciela), więc dwa przebiegi na tych samych danych dają RÓŻNE bajty — a to psuje weryfikację „czy
paczka się zmieniła". Zestaw `--sort=name --mtime='@0' --owner=0 --group=0 --numeric-owner` (przepis 5)
usuwa tę zmienność: stała kolejność, zerowy czas, numeryczny właściciel 0. Do pełnej odtwarzalności
trzeba też ustabilizować kompresor (gzip wpisuje znacznik czasu — użyj `gzip -n` przez `-I`; zstd/xz
są domyślnie bardziej deterministyczne). Efekt: identyczna suma SHA-256 przy każdym budowaniu tej samej
zawartości — podstawa artefaktów weryfikowalnych i porównywalnych.

BEZPIECZEŃSTWO przy rozpakowywaniu obcego archiwum: największe ryzyko to path traversal (składnik
`../../etc/coś` nadpisujący pliki poza katalogiem docelowym) i nadpisanie istniejących plików. GNU tar
1.35 sam ODRZUCA składniki ze ścieżką zawierającą `..` (wypisuje ostrzeżenie i pomija je) — to wbudowana
obrona. Ale to nie zwalnia z ostrożności: (1) ZAWSZE `-t` (listuj) przed `-x`, żeby zobaczyć ścieżki
i rozmiary; (2) rozpakowuj do PUSTEGO, izolowanego katalogu (`-C "$TMPDIR/rozpak"`), nie w miejscu z
ważnymi plikami; (3) `-k`/`--keep-old-files` zapobiega nadpisaniu istniejących; (4) uważaj na dowiązania
symboliczne w archiwum wskazujące poza katalog (starsza klasa ataku). Dla archiwum z nieznanego źródła
te cztery nawyki są tańsze niż sprzątanie po złośliwym rozpakowaniu.

## 5c. Praktyczne przepływy: paczka projektu i kopia zapasowa

Dwa najczęstsze zadania na tym serwerze warto mieć jako gotowe przepływy. PACZKA PROJEKTU do przekazania
(np. wynik pracy dla klienta) — chcesz jeden plik, bez śmieci, deterministyczny i sprawdzalny:
```bash
tar --sort=name --mtime='@0' --owner=0 --group=0 --numeric-owner \
  --exclude=node_modules --exclude=.git --exclude=target --exclude='*.log' \
  -I 'zstd -19 -T0' -cf "klient-$(date +%F).tar.zst" -C "$PROJEKT_KLIENTA" strona
sha256sum "klient-$(date +%F).tar.zst" > "klient-$(date +%F).tar.zst.sha256"
```
Wykluczenia usuwają zależności i historię (odbiorca ich nie potrzebuje, a ważą najwięcej), flagi
odtwarzalności dają stały wynik, `zstd -19 -T0` mocno kompresuje wielowątkowo, a `sha256sum` obok
archiwum pozwala odbiorcy zweryfikować integralność. Nazwa z datą porządkuje wersje. To bezpieczniejsze
niż `-C "$PROJEKT_KLIENTA"` z `.` bez wykluczeń, bo nie wciągasz przypadkiem `node_modules`
o rozmiarze setek MB na ciasny dysk.

KOPIA ZAPASOWA katalogu roboczego przed ryzykowną operacją — szybka migawka, do której można wrócić:
```bash
tar -I 'zstd -T0' -cf "$TMPDIR/kopia-$(date +%F-%H%M).tar.zst" -C "$KATALOG_NADRZEDNY" projekt   # katalog, w którym leży projekt
# ... ryzykowna operacja ...
# przywrócenie w razie potrzeby (do izolacji, potem porównaj):
mkdir -p "$TMPDIR/przywroc" && tar -xf "$TMPDIR/kopia-...".tar.zst -C "$TMPDIR/przywroc"
diff -r "$TMPDIR/przywroc/projekt" "$KATALOG_NADRZEDNY/projekt" | head
```
Tu nie zależy na maksymalnej kompresji (bez `-19`), tylko na szybkości migawki — `zstd -T0` domyślnym
poziomem jest bardzo szybki. Przywracasz do izolacji i `diff -r` pokazuje, co operacja zmieniła, zanim
zdecydujesz o pełnym odtworzeniu. Dla powtarzalnych kopii tego samego katalogu rozważ `-g` (przyrostowo,
przepis 10) albo dedykowane `restic`/`borg`, jeśli potrzebujesz historii wielu wersji z deduplikacją —
`tar` jest do migawek jednorazowych i paczek, nie do systemu kopii z retencją.

Wspólny mianownik obu przepływów: `-C` zamiast ścieżek absolutnych (archiwum przenośne, bez ujawniania
struktury `/danaco/...`), świadome `--exclude` (nie pakuj tego, co odtwarzalne albo niepotrzebne),
i weryfikacja (`sha256sum` dla paczki, `diff -r` dla kopii). Te trzy nawyki zamieniają „tar -czf
wszystko.tar.gz ." w kontrolowany, sprawdzalny artefakt.

## 6. Łączenie z innymi programami serwera

- **`zstd`/`gzip`/`xz`/`bzip2`/`lzip`** — kompresory; `tar -I 'zstd -19 -T0'` dla pełnej kontroli.
- **`find`/`git ls-files`** → `tar -T` (pakuj dokładnie wybrane pliki).
- **`sha256sum`** — weryfikacja odtwarzalnego archiwum (przepis 5).
- **`ssh`** — `tar -cf - | ssh host 'tar -xf -'` (kopia katalogu przez sieć bez pliku pośredniego).
- **`pnpm pack`** — paczka wydania Node (zamiast ręcznego tar); **`7z`/`unzip`** — format ZIP (tar go
  nie czyta).
- **`restic`/`borg`** — kopie zapasowe z deduplikacją/szyfrowaniem (gdy `tar -g` nie wystarcza).
- **`bramka`** — tar to narzędzie devops; skrypt pakujący (shell) przechodzi przez `bramka` jak każdy kod.
- **Weryfikacja:** `tar -tvzf` (zawartość + metadane), `tar --diff -f` (porównanie z systemem plików),
  `sha256sum` (odtwarzalność), rozpakowanie do izolacji i sprawdzenie.

## 7. Wydajność

- **Kompresor decyduje o czasie:** gzip najszybszy, zstd świetny kompromis (i wielowątkowy `-T0`), xz
  najwolniejszy ale najmniejszy, bzip2 przestarzały. Do dużych danych: `-I 'zstd -19 -T0'`.
- **Strumieniowanie (`-f -`)** unika pliku pośredniego — oszczędza czas I/O i miejsce (ważne na dysku
  91–92%).
- **`--exclude` przed pakowaniem** oszczędza czas i rozmiar (nie pakuj `node_modules`/`.git`/`target`).
- **Przyrostowo (`-g`)** pakuje tylko zmiany — szybsze dla powtarzalnych kopii dużego katalogu.
- **Pomiar:** `hyperfine 'tar -cf - -C proj . | zstd -19 | wc -c'` do porównania kompresorów/poziomów
  na realnych danych.

## 8. Typowe błędy: objaw → przyczyna → naprawa

| Objaw | Przyczyna | Naprawa |
|---|---|---|
| `tar: z: Cannot stat` | `-f` nie poprzedza nazwy pliku (`-cfz`) | `-czf PLIK` (`-f` tuż przed nazwą) |
| archiwum zawiera ścieżki absolutne / `proj/` niechciane | pakowano bez `-C` | użyj `-C KATALOG` i pakuj `.` (sekcja 5a) |
| rozpakowany za głęboko/za płytko | zły `--strip-components` | dopasuj N do liczby wiodących katalogów (`-t` pokaże) |
| `-r`/`-u` nie działa na `.tar.gz` | dołączanie tylko do nieskompresowanego `.tar` | rozpakuj, dodaj, spakuj ponownie |
| różne SHA przy tej samej zawartości | zmienne czasy/kolejność/właściciel + znacznik gzip | flagi odtwarzalności + `gzip -n` (przepis 5, sekcja 5b) |
| „Removing leading `..`" / pominięte pliki | archiwum z path traversal (obrona GNU tar) | to zabezpieczenie; sprawdź `-t`, rozpakuj do izolacji |
| nadpisane ważne pliki po rozpakowaniu | rozpakowano w miejscu bez `-k` | `-C` do izolacji + `-k`/`--keep-old-files` |
| zła kompresja przy `-x` | kompresor niezgodny z archiwum | podaj jawnie `-z`/`-J`/`--zstd` albo `-a` |
| `Permission denied` przy zapisie | zapis do `~` (0750) | `$TMPDIR`/projekt |

## 9. Checklista

1. `export TMPDIR=/danaco/cache/konta/admin/tmp`; archiwa i rozpakowanie tam/w projekcie, nie w `~`.
2. Pakowanie: `-C KATALOG` + `.` (nie ścieżki absolutne); `--exclude` na `node_modules`/`.git`/`target`.
3. Kompresor: zstd domyślnie (`--zstd`/`-I 'zstd -19 -T0'`), xz gdy rozmiar krytyczny, gzip dla zgodności.
4. `-f` tuż przed nazwą pliku (`czf`/`xzf`/`tzf`).
5. Rozpakowanie obcego archiwum: `-t` (listuj) → `-x -C izolacja -k` (nie nadpisuj).
6. Odtwarzalność: `--sort=name --mtime='@0' --owner=0 --group=0 --numeric-owner` (+ `gzip -n`).
7. `--strip-components` dopasowany do struktury (sprawdź `-t`).
8. Kopia przez sieć/potok: `-f -` (bez pliku pośredniego).
9. Dołączanie tylko do nieskompresowanego `.tar` (`-r`/`-u`); przyrostowo `-g`.
10. Weryfikacja: `tar -tvzf`, `sha256sum` (odtwarzalne), `--diff`.

## 10. Ścieżka nauki

1. **Model wywołania.** Sekcja 5a: tryb + `-f` + kompresor + `-C`; skróty `czf`/`xzf`/`tzf`; pułapka
   kolejności `-f`. To odblokowuje czytanie każdej komendy tar.
2. **Podstawy.** Przepisy 1–4: pakuj z `-C`/`--exclude`, rozpakuj z `-C`/`--strip-components`, listuj `-tv`.
3. **Kompresory.** Przepis 2, 6 + sekcja 7: gzip/zstd/xz, `-I` dla pełnej kontroli; kiedy który.
4. **Bezpieczeństwo.** Przepis 8 + sekcja 5b: listuj przed rozpakowaniem, izolacja, `-k`, path traversal.
5. **Odtwarzalność.** Przepis 5 + sekcja 5b: flagi determinizmu, `gzip -n`, weryfikacja SHA.
6. **Zaawansowane.** Przepisy 7, 9–11: `-T`/`--exclude-from`, potoki (`-f -`), przyrostowo (`-g`),
   dołączanie (`-r`/`-u`).
7. **Integracja.** Sekcja 6: `find`→`-T`, potok przez `ssh`/`zstd`, granice wobec `pnpm pack`/`7z`/
   `restic`. tar to uniwersalny rdzeń archiwizacji, nie kopia zapasowa z deduplikacją.

## Licencja

GNU tar: **GPLv3+** — wywoływanie jako zewnętrzny proces na serwerze jest wolne od ograniczeń; archiwa
i ich zawartość są w całości Twoje. Kompresory (gzip/zstd/xz/bzip2/lzip) mają własne, permisywne
licencje (BSD/zlib), więc pełny łańcuch pakowania i kompresji jest bez przeszkód licencyjnych do
dowolnego użycia komercyjnego, w tym paczek i kopii zapasowych przekazywanych klientom oraz publikowanych.
