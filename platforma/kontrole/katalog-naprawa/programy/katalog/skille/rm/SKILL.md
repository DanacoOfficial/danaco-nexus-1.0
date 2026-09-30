---
name: rm
description: Podstawienie systemowego `rm` używane na wszystkich serwerach Danaco — zamiast bezpowrotnego kasowania przenosi usuwany plik/katalog do kosza serwera (`/danaco/kosz`), odwzorowując oryginalną ścieżkę i znacznik czasu, z wyjątkami dla katalogów tymczasowych/pseudoplikowych, gdzie kasowanie jest prawdziwe. Sięgaj po ten skill zawsze, gdy agent ma usunąć plik lub katalog na serwerze Nexusa (co jest jego domyślnym, jedynym sposobem kasowania — polecenie nazywa się `rm` i podmienia systemowe), oraz gdy trzeba odzyskać przypadkiem skasowany plik z kosza.
---

# rm — kosz serwera zamiast bezpowrotnego kasowania

## 1. Do czego to służy

`/danaco/programy/bin/rm` to skrypt powłoki podstawiający się pod standardowe `rm` (ten sam plik na
wszystkich czterech serwerach Danaco). Zamiast trwale usuwać dane, **przenosi** je do `/danaco/kosz`,
odtwarzając w nim oryginalną ścieżkę pliku i doklejając znacznik `RRRR-MM-DDTgg-mm-ss-PID-LOSOWA_` przed
nazwą — dzięki temu plik usunięty przypadkiem (przez agenta, przez błędną komendę, przez pomyłkę w
skrypcie) da się odzyskać zwykłym `mv` z powrotem na miejsce. To jedyny sposób kasowania na tym serwerze
— **nie ma** obok niego „prawdziwego” `rm` do świadomego użycia (poza jawnie wymienionymi wyjątkami, patrz
sekcja 2) — agent zawsze woła to samo polecenie `rm`, mechanizm kosza jest przezroczysty.

O tym, czy plik trafia do kosza, decyduje **położenie usuwanego pliku**, nie katalog roboczy ani konto,
z którego wydano polecenie — dwa identyczne polecenia `rm plik.txt` z różnych katalogów mogą się zachować
różnie (jedno trafi do kosza, drugie skasuje naprawdę), zależnie od tego, gdzie leży `plik.txt`.

## 2. Kiedy zachowanie jest INNE niż „zawsze do kosza” — wyjątki

Skrypt jawnie definiuje miejsca, gdzie kasowanie jest **prawdziwe** (kosz nie ma tam sensu albo by
szkodził):

- **Systemy pseudoplikowe jądra**: `/proc`, `/sys`, `/dev`, `/run` — to nie są prawdziwe pliki na dysku.
- **Pamięć ulotna**: `/tmp`, `/var/tmp` — znika przy restarcie i tak, kosz tylko zajmowałby miejsce.
- **Katalogi tymczasowe kont**: `/danaco/uzytkownik/*/tmp` i `/home/*/tmp` (oraz ich podkatalogi) —
  **potwierdzone testem** (przepis 6): to materiał jednorazowy (brudnopisy sesji, pamięci podręczne
  budowania, pliki robocze) — „kosz chroni pracę, nie artefakty”. Scratchpad agenta leży właśnie tutaj.
- **Sam kosz**: `/danaco/kosz` — inaczej nie dałoby się go opróżnić.
- **Katalogi podręczne systemu i dzienniki**: `/var/cache`, `/var/lib/apt`, `/var/log`.
- **Kopie zapasowe**: `/srv/dane/kopie` — kosz dla kopii zapasowych nie ma sensu.
- **Kosze na innych dyskach** (`*/.danaco-kosz/*`) — z tego samego powodu co sam `/danaco/kosz`.
- **Punkty montowania** — `rm` **odmawia** usunięcia punktu montowania w całości (błąd „to punkt
  montowania”, kod wyjścia `1`) — chroni to przed katastrofalnym `mv` całego zamontowanego dysku do kosza.

Poza tymi wyjątkami — **całe drzewo systemu plików jest chronione**, łącznie z `/danaco/programy`,
katalogami projektów, katalogiem domowym — wszystko, co tam usuniesz poleceniem `rm`, wyląduje w koszu.

## 3. Uruchamianie na serwerze Nexusa

### 3.1 Polecenie

W PATH jako `/danaco/programy/bin/rm` — **to samo polecenie `rm`**, żadnej specjalnej flagi ani innej
nazwy do zapamiętania. Pełna treść skryptu (bash, ok. 100 linii) jest czytelna i przewidywalna — warto ją
znać, bo tłumaczy każdy z poniższych przepisów.

### 3.2 Katalog

Program leży pod `bin/rm` — jeden z podstawowych plików `bin/` w PATH. Powiązany, ale **osobny** program:
`danaco-kosz-fuse` (skompilowany program w `bin/`, bez źródła na serwerze) — nakładka systemu plików FUSE, która
przechwytuje kasowanie na poziomie punktu montowania zamiast przez podstawienie polecenia `rm`; gdy taka
nakładka stoi nad katalogiem projektów, `rm` **wykrywa to automatycznie** (sprawdza
`/proc/self/mounts`) i przekazuje sterowanie wprost do `/bin/rm`, bo warstwa FUSE już zajmuje się
przechwytywaniem kasowania niżej. **Na tym serwerze w trakcie testów żadna taka nakładka nie była
aktywna** dla `/danaco/projekty` (`/proc/self/mounts` bez wpisu `fuse.danaco-kosz`) — mechanizm kosza
zadziałał więc przez sam skrypt `rm`, co pokazują przepisy niżej.

### 3.3 Sam kosz: lokalizacja i zajętość

```
KOSZ=/danaco/kosz
```
Zmierzone na tym serwerze: `du -sh /danaco/kosz` → wynik zmienny w czasie (rośnie z każdym usunięciem);
dysk główny (`/dev/md5`, wolumin RAID0 zamontowany w `/danaco`) → stan 28.09.2026: **1,7 TB, użyte 761 GB
(47%)**, `df -h /danaco`. Wartość procentowa się zmienia — sprawdzaj `df -h /danaco` na bieżąco;
kosz rośnie z każdym usunięciem i **nikt go automatycznie nie czyści** (nie znaleziono żadnego
polecenia „opróżnij kosz” w `/danaco/programy/bin`) — realny czynnik przy pracy na serwerze blisko
limitu miejsca.

## 4. Przegląd zachowania istotnego w praktyce

- **Nazewnictwo w koszu**: `<KOSZ><ścieżka_katalogu_nadrzędnego>/<RRRR-MM-DDTgg-mm-ss>-<PID>-<LOSOWA>_<nazwa_pliku>`
  — pełna ścieżka źródłowa jest odtworzona jako podkatalogi kosza, więc pliki o tej samej nazwie z różnych
  miejsc **nie kolidują**, a znacznik czasu+PID+liczba losowa w nazwie samego pliku odróżnia wielokrotne
  usunięcia tego samego pliku o tej samej nazwie w tym samym miejscu.
- **`-f`/`--force`**: wycisza błąd o nieistniejącym pliku (kod wyjścia `0` zamiast `1`) — dokładnie jak w
  standardowym `rm`, zachowanie w pełni kompatybilne.
- **`-r`/`-rf` i inne flagi**: przekazywane bez zmian jako argumenty — skrypt sam **nie kopiuje** danych
  rekurencyjnie plik po pliku, tylko przenosi (`mv`) cały wskazany katalog/plik jako jedną operację
  atomową (szybko, niezależnie od rozmiaru — to przemianowanie w obrębie tego samego systemu plików, nie
  kopiowanie bajtów).
- **Linki symboliczne**: usuwany jest **sam link**, nie jego cel (`-L` sprawdzane obok `-e` przy
  wykrywaniu istnienia argumentu, więc nawet **zerwany** link — wskazujący na nieistniejący plik — jest
  poprawnie obsłużony i trafia do kosza, nie kończy się błędem „nie ma pliku”).
- **Kasowanie z innego dysku niż `/danaco/kosz`**: plik trafia do kosza **na swoim dysku**
  (`<punkt_montowania>/.danaco-kosz`), jeśli taki istnieje — przenosi się przez zwykłe przemianowanie, nie
  kopiowanie danych na dysk systemowy. Dysk bez własnego kosza oddaje pliki do `/danaco/kosz` **kopią**
  — ale tylko wtedy, gdy w koszu zostanie zapas co najmniej `ZAPAS_MB` (10 240 MB, czyli 10 GB) wolnego
  miejsca po doliczeniu rozmiaru kasowanego pliku; inaczej `rm` **odmawia** operacji z jasnym komunikatem
  o brakującym miejscu, zamiast zapełnić dysk systemowy do zera.
- **Punkt montowania**: próba `rm` na samym punkcie montowania kończy się błędem „to punkt montowania”
  (kod `1`) — celowe zabezpieczenie przed katastrofalnym przeniesieniem całego zamontowanego dysku.

## 5. Przepisy krok po kroku (przetestowane na tym serwerze)

Katalog prób: `.../skille/rm/proby/`.

### Przepis 1 — usunięcie pojedynczego pliku

```bash
echo "test1" > plik1.txt
rm plik1.txt
```
Wynik: kod wyjścia `0`, `plik1.txt` znika z katalogu roboczego, pojawia się jako
`/danaco/kosz/<pełna_ścieżka_katalogu>/2026-09-28T08-39-57-812984-27442_plik1.txt`. Sprawdzenie:
`find /danaco/kosz<ścieżka> -iname "*plik1.txt"` odnajduje plik z zachowaną treścią.

### Przepis 2 — usunięcie katalogu rekurencyjnie

```bash
mkdir -p katalog_testowy/podkatalog
rm -rf katalog_testowy
```
Wynik: kod `0`, cały katalog (z podkatalogiem) trafia do kosza jako jeden wpis
`…_katalog_testowy/` — struktura wewnętrzna zachowana bez zmian, bo to przeniesienie (`mv`), nie
kopiowanie plik po pliku.

### Przepis 3 — nieistniejący plik bez `-f` (błąd) i z `-f` (cisza)

```bash
rm plik_nieistniejacy.txt        # → "rm: nie mozna usunac '…': Nie ma takiego pliku ani katalogu", kod 1
rm -f plik_nieistniejacy.txt     # → brak komunikatu, kod 0
```
Zachowanie identyczne jak standardowe GNU `rm` — bezpiecznie podstawiać to polecenie wszędzie tam, gdzie
skrypty/agent oczekują standardowego `rm`.

### Przepis 4 — usunięcie wielu plików jednym poleceniem

```bash
touch a.txt b.txt c.txt
rm a.txt b.txt c.txt
```
Wynik: trzy osobne wpisy w koszu, każdy z własnym znacznikiem czasu (różniącym się na poziomie PID/liczby
losowej, bo wszystkie trzy usunięcia dzieją się w tej samej sekundzie tego samego procesu) — każdy plik
odzyskiwalny niezależnie.

### Przepis 5 — przywrócenie pliku z kosza

```bash
SCIEZKA=$(find /danaco/kosz/<pełna_ścieżka_katalogu_źródłowego> -maxdepth 1 -name "*_a.txt")
mv "$SCIEZKA" ./a.txt
```
Wynik: plik wraca na miejsce z oryginalną treścią. **Nie ma dedykowanego polecenia „przywróć”** — to
zwykły `mv` z kosza z powrotem, bo kosz to zwykły katalog na tym samym systemie plików (poza przypadkiem
kopii międzydyskowej, gdzie i tak wystarczy `cp`/`mv`). Sprawdzenie: `ls -la a.txt` potwierdza rozmiar i
zawartość zgodną ze sprzed usunięcia.

### Przepis 6 — wyjątek: katalog tymczasowy konta (prawdziwe kasowanie)

```bash
mkdir -p /danaco/uzytkownik/admin/tmp/test-rm-proba
echo "y" > /danaco/uzytkownik/admin/tmp/test-rm-proba/plik.txt
rm -rf /danaco/uzytkownik/admin/tmp/test-rm-proba
```
Wynik: katalog **znika bezpowrotnie** — `find /danaco/kosz -iname "*test-rm-proba*"` nie znajduje nic.
Potwierdza regułę: scratchpad/`tmp` konta to jedyne miejsce w przestrzeni użytkownika, gdzie `rm`
zachowuje się jak zwykłe, nieodwracalne kasowanie systemowe — **nie licz na kosz** dla plików tworzonych
i kasowanych w katalogu `tmp` konta.

### Przepis 7 — usunięcie linku symbolicznego (cel przetrwa)

```bash
echo "cel" > cel.txt
ln -s cel.txt link.txt
rm link.txt
```
Wynik: `link.txt` trafia do kosza jako link (nie jako skopiowana zawartość celu), `cel.txt` **zostaje
nietknięty** w katalogu roboczym. Działa też na **zerwanym** linku (wskazującym na nieistniejący plik) —
`rm` rozpoznaje go po `-L` (test istnienia samego linku), nie tylko po `-e` (istnienie celu), więc
zerwany link nie kończy się błędem „nie ma pliku”.

## 6. Jakość, wydajność, limity, pułapki

- **Wydajność**: usunięcie to `mv` w obrębie tego samego systemu plików — **natychmiastowe**, niezależnie
  od rozmiaru kasowanych danych (przemianowanie i-węzła, nie kopiowanie bajtów) — bez mierzalnego kosztu
  czasowego w naszych próbach (poniżej rozdzielczości `time` dla pojedynczych plików).
  Wyjątek: kasowanie z **innego dysku** bez własnego `.danaco-kosz` — wtedy to prawdziwa kopia danych,
  czas rośnie z rozmiarem pliku.
- **Pułapka nr 1 — kosz rośnie bez ograniczeń**: nic automatycznie go nie czyści (brak wykrytego
  polecenia porządkującego w `bin/`). Na serwerze ze współdzielonym, ograniczonym miejscem na dysku i koszem, który tylko rośnie, to realne
  ryzyko przy dużych, wielokrotnych usunięciach (np. iteracyjna praca nad plikami wideo/obrazu) —
  **rozważ ręczne, świadome czyszczenie starych wpisów w `/danaco/kosz`** poza tym skryptem (zwykłym
  `rm`/przenosinami na poziomie administracyjnym, nie objęte tym poleceniem), jeśli miejsce robi się
  krytyczne — ale **nigdy bez wyraźnej zgody właściciela danych**, bo kosz to jedyna siatka bezpieczeństwa
  przed pomyłką.
- **Pułapka nr 2 — `tmp` konta nie ma siatki bezpieczeństwa**: skoro to jedyny wyjątek w przestrzeni
  użytkownika, **nie przechowuj tam niczego, czego nie da się łatwo odtworzyć** — traktuj `tmp`
  wyłącznie jako materiał roboczy/jednorazowy, zgodnie z jego przeznaczeniem.
- **Pułapka nr 3 — kopia międzydyskowa może się nie udać przy małym zapasie**: jeśli kasowany plik leży
  na dysku bez własnego `.danaco-kosz`, a na `/danaco/kosz` zostałoby po doliczeniu pliku mniej niż
  10 GB wolnego miejsca, `rm` **odmawia** operacji (kod `1`, czytelny komunikat) — to bezpieczny błąd, nie
  zawieszenie ani cichy fail, ale trzeba go obsłużyć w skryptach automatyzacji (sprawdzać kod wyjścia).
- **Pułapka nr 4 — położenie decyduje, nie zamiar**: dwa pozornie identyczne polecenia z różnych
  katalogów roboczych mogą się zachować różnie (kosz vs prawdziwe kasowanie) — przy pisaniu skryptów
  operujących na ścieżkach zmiennych (np. z argumentu) warto jawnie sprawdzić, czy ścieżka nie trafia w
  jeden z wyjątków z sekcji 2, zanim założy się nieodwracalność albo odwracalność operacji.
- **Nie dotyczy tego programu, ale sąsiaduje**: `danaco-kosz-fuse` realizuje ten sam cel na poziomie
  systemu plików (przezroczyście dla dowolnego polecenia kasującego, nie tylko `rm`) — jeśli w przyszłym
  układzie katalog projektów zostanie zamontowany przez tę nakładkę, skrypt `rm` **sam wykryje** ten fakt
  i grzecznie odda sterowanie, bez podwójnego przenoszenia do kosza.

## 7. Łączenie z innymi programami i weryfikacja wyniku

- **Weryfikacja usunięcia**: kod wyjścia `0` + `ls <ścieżka>` (błąd „no such file”) potwierdza zniknięcie
  z pierwotnego miejsca; `find /danaco/kosz<odpowiadająca_ścieżka> -maxdepth 1` potwierdza obecność w
  koszu (poza wyjątkami z sekcji 2, gdzie **nie** należy się jej spodziewać).
- **Przed masowym usuwaniem** (np. czyszczenie katalogu roboczego po zadaniu, sprzątanie dużych wyników
  próbnych) — sprawdź `du -sh` usuwanego katalogu i `df -h /danaco/kosz`, żeby uniknąć zapełnienia kosza
  przy dużych plikach binarnych (wideo, modele, archiwa) — sama operacja się powiedzie (albo jasno
  odmówi), ale świadome sprawdzenie z góry oszczędza niespodzianek na współdzielonym serwerze.
- **Z pracą nad plikami próbnymi tego zlecenia** (`skille/<id>/proby/`): zasada „usuń duże wyniki, zostaw
  kilka KB” z tego zlecenia w praktyce oznacza zwykłe `rm` na dużych plikach pośrednich — trafiają do
  kosza, nie znikają bezpowrotnie, więc w razie pomyłki (skasowanie czegoś, co miało zostać) da się
  odzyskać przez przepis 5, dopóki nikt/nic nie wyczyści `/danaco/kosz` ręcznie.

## 8. Licencja

To własny skrypt powłoki Danaco (`narzedzia-danaco`, nowy katalog `danaco/narzedzia`) — bez zewnętrznej
licencji do zaznaczenia, bez zależności poza standardowymi narzędziami POSIX (`mv`, `stat`, `df`, `du`,
`mountpoint`, `realpath`), które sam wywołuje wewnętrznie.
