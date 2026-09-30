---
name: zoekt
description: Zoekt — bardzo szybkie wyszukiwanie kodu po indeksie trygramowym (regex, filtry po nazwie pliku, wstępne wsparcie wyszukiwania symboli przez ctags), z budową indeksu z katalogu plików albo repozytorium git i własnym serwerem WWW/API do przeszukiwania wielu repozytoriów naraz. Sięgaj po ten skill, gdy trzeba przeszukać DUŻE repozytorium/wiele repozytoriów szybciej niż `grep`/`rg` (indeks budowany raz, wyszukiwanie potem trwa milisekundy niezależnie od rozmiaru kodu), zbudować własną wyszukiwarkę kodu z prostym API HTTP do integracji z innym narzędziem, albo gdy w zadaniu pada „zaindeksuj repozytorium”, „wyszukiwanie po wielu repo naraz”, „Zoekt”. Do jednorazowego przeszukania małego katalogu bez wcześniejszego budowania indeksu zwykłe `rg`/`grep` jest szybsze w praktyce (bez kroku indeksowania) — Zoekt zyskuje przewagę dopiero przy repozytorium na tyle dużym/często przeszukiwanym, że koszt jednorazowej budowy indeksu zwraca się przy wielu kolejnych wyszukiwaniach.
license: Zoekt — licencja Apache License 2.0 (projekt Google/Sourcegraph) — bez ograniczeń użycia komercyjnego. Korzysta z `ctags` (opcjonalnie, GPL/inne w zależności od implementacji) wyłącznie jako zewnętrzny proces do ekstrakcji symboli, nie jako wkompilowana zależność.
---

# zoekt — indeksowanie i wyszukiwanie kodu

## 1. Do czego służy i kiedy sięgać

Zoekt (holenderskie słowo „szukaj”) to silnik wyszukiwania kodu zbudowany wokół **indeksu
trygramowego**: zamiast przeszukiwać pliki od nowa przy każdym zapytaniu (jak `grep`/`rg`), buduje
raz binarny indeks (plik `.zoekt`) z rozłożeniem tekstu na trójznakowe sekwencje, dzięki czemu
kolejne wyszukiwania — nawet wyrażeniami regularnymi — trwają **milisekundy niezależnie od rozmiaru
zaindeksowanego kodu**. To silnik stojący za wyszukiwarką kodu Sourcegraph.

Cztery powiązane polecenia jednego ekosystemu:
- **`zoekt`** — sama wyszukiwarka (zapytanie → wyniki).
- **`zoekt-index`** — budowa indeksu z dowolnego katalogu plików (bez gita).
- **`zoekt-git-index`** — budowa indeksu z repozytorium git (wybrane gałęzie, natywna integracja
  z historią/obiektami git przez `go-git`).
- **`zoekt-webserver`** — interfejs WWW (HTML) i API (JSON) do przeszukiwania zbudowanych indeksów
  bez wywoływania `zoekt` z linii poleceń za każdym razem.

**Mocne strony:**
- **Zapytania to wyrażenia regularne domyślnie** — potwierdzone testem (przepis 4): wzorzec
  `Obl.cz[A-Z]ume` dopasował `ObliczSume` bez żadnej dodatkowej flagi trybu regex.
- **Filtry po nazwie pliku wbudowane w język zapytania** (`file:wzorzec`, `-file:wzorzec`) —
  zawężenie bez osobnego przetwarzania wyniku.
- **Wielo-repozytoryjne wyszukiwanie jednym poleceniem** — jeden katalog indeksu może trzymać
  shardy wielu niezależnych repozytoriów (przepis 8), przeszukiwane razem, z opcją pokazania, z
  którego repo pochodzi trafienie (`-r`).
- **API HTTP/JSON** (`zoekt-webserver`) — łatwa integracja z innym narzędziem/interfejsem bez
  parsowania wyjścia tekstowego CLI.
- **Format `jsonl`** także z samego CLI `zoekt -jsonl` — ustrukturyzowany wynik (nazwa pliku,
  repozytorium, język, dokładne dopasowania z offsetami) do przetwarzania programowego bez
  odpalania serwera.

**Kiedy NIE używać i czym zastąpić:**
- **Jednorazowe przeszukanie małego/średniego katalogu, bez planu powtarzania wyszukiwania** →
  `rg`/`grep` — szybsze w praktyce, bo bez kroku budowy indeksu (indeksowanie samo w sobie kosztuje
  czas, patrz sekcja 5).
- **Wyszukiwanie strukturalne „po składni”, nie po tekście/regex** (np. „wszystkie wywołania funkcji
  z dokładnie takim wzorcem argumentów”) → `ast-grep` — Zoekt szuka trygramowo/tekstowo, nie po
  drzewie składni.
- **Skok do definicji/referencji symbolu z pełną precyzją semantyczną** → `gopls`/`ctags` bezpośrednio
  (Zoekt ma jedynie EKSPERYMENTALNE, w testach na tym serwerze zawodne wsparcie wyszukiwania symboli,
  patrz pułapka w sekcji 5) albo `zoekt-webserver` z `scip-indeksowanie-kodu`, jeśli taki skill
  istnieje w rejestrze, do precyzyjnej nawigacji.
- **Porównanie dwóch wersji pliku/kodu** → `diff`/`difft`, nie Zoekt.
- **Bardzo małe repozytorium (kilka-kilkanaście plików)** → narzut budowy indeksu (choć rzędu
  dziesiątek milisekund, przepis 2) przewyższa realną korzyść względem zwykłego `rg`.

**Zamienniki na serwerze:** `rg`/`grep`/`fd` (wyszukiwanie bez wcześniejszego indeksowania),
`ast-grep` (wyszukiwanie strukturalne po składni), `ctags` (indeks symboli bezpośrednio, bez
warstwy Zoekt).

## 2. Uruchamianie na serwerze Nexusa

```
zoekt-index -version projekt-a
# zoekt-index version ""
```
Wszystkie cztery polecenia w `/danaco/programy/bin/` (PATH): `zoekt`, `zoekt-index`,
`zoekt-git-index`, `zoekt-webserver`. **Uwaga potwierdzona testem**: `-version` bez podania choć
jednej ścieżki wejściowej powoduje, że program (sprawdzając najpierw obowiązkowe argumenty
pozycyjne) wypisuje **pełną listę opcji zamiast numeru wersji**; nawet z poprawnym argumentem
ścieżki `-version` zwraca **pusty ciąg** (`zoekt-index version ""`) — binarium na tym serwerze
zostało najwyraźniej zbudowane bez wbudowanego numeru wydania. Nie polegaj na tej fladze do
ustalenia wersji; traktuj obecność/brak konkretnej flagi w `--help` jako wskaźnik możliwości
zainstalowanej wersji.

**Warunki piaskownicy agenta:** `zoekt-index`/`zoekt-git-index` pracują wyłącznie na plikach
lokalnych — bez sieci, bez ekranu, tylko CPU (budowa indeksu to typowe obciążenie procesora/dysku,
ale dla repozytoriów rzędu pojedynczych–dziesiątek MB w praktyce ułamki sekund, patrz przepis 2).
`zoekt` (wyszukiwanie) i `zoekt-webserver` również nie potrzebują sieci zewnętrznej — `zoekt-webserver`
**nasłuchuje lokalnie** na porcie podanym przez `-listen` (domyślnie `:6070`) — w piaskownicy agenta
zawsze wskazuj **własny, nietypowy port** i sprawdzaj go WYŁĄCZNIE lokalnie przez `curl
127.0.0.1:PORT/...` w tym samym wywołaniu (serwer uruchomiony w tle na czas jednego zadania, nie
usługa trwała — katalog roboczy i tak znika po zadaniu). Domyślny katalog indeksu to
`~/.zoekt` — w piaskownicy zawsze nadpisuj `-index_dir`/`-index` na katalog roboczy zadania, żeby
nie mieszać z ewentualnymi indeksami innych zadań/użytkowników.

## 3. Przegląd opcji istotnych w praktyce

**`zoekt-index [opcje] ŚCIEŻKI...`** (bez gita):

| Opcja | Działanie |
|---|---|
| `-index KATALOG` | katalog docelowy na pliki `.zoekt` (shardy) — zamiast domyślnego `~/.zoekt` |
| `-ignore_dirs LISTA` | katalogi pomijane przy indeksowaniu (domyślnie `.git,.hg,.svn` — potwierdzone testem, że zawartość `.git` faktycznie nie trafia do indeksu) |
| `-file_limit BAJTY` | maksymalny rozmiar pojedynczego pliku do zaindeksowania (domyślnie ok. 2 MiB) |
| `-large_file WZORZEC` | wyjątek od `-file_limit` dla plików pasujących do glob (np. wygenerowany duży plik danych, który mimo rozmiaru ma być przeszukiwalny) |
| `-parallelism N` | liczba równoległych procesów indeksujących (domyślnie 4) |
| `-disable_ctags` / `-require_ctags` | wyłącza wywołania `ctags` przy indeksowaniu / wymusza ich powodzenie (przy `-require_ctags` błąd ctags przerywa indeksowanie zamiast po cichu kontynuować bez symboli) |
| `-meta PLIK.json` | opis repozytorium (np. adres URL źródłowy) dołączony do metadanych sharda |

**`zoekt-git-index [opcje] REPO...`** — j.w. plus:

| Opcja | Działanie |
|---|---|
| `-branches LISTA` | gałęzie do zaindeksowania (domyślnie tylko `HEAD`) — do wielogałęziowego wyszukiwania podaj kilka nazw oddzielonych przecinkiem |
| `-incremental` | (domyślnie włączone) indeksuje ponownie TYLKO repozytoria, które faktycznie się zmieniły od ostatniego przebiegu — szybkie odświeżanie dużego zbioru repo |
| `-allow_missing_branches` | nie przerywaj, gdy któraś z podanych gałęzi nie istnieje w danym repo |

**`zoekt [opcje] ZAPYTANIE`** (wyszukiwanie):

| Opcja | Działanie |
|---|---|
| `-index_dir KATALOG` | katalog z indeksami do przeszukania (domyślnie `~/.zoekt`) |
| `file:WZORZEC` / `-file:WZORZEC` (część zapytania) | ogranicz/wyklucz po nazwie pliku — regex, nie tylko literał |
| `-l` | wypisz tylko nazwy pasujących plików, bez treści dopasowanych linii |
| `-r` | poprzedź każdy wynik nazwą repozytorium — niezbędne przy indeksie z wieloma repo naraz |
| `-jsonl` | wynik jako JSON Lines (jeden obiekt na linię) — parsowanie programowe |
| `-sym` | wyszukiwanie symboli (**eksperymentalne** — patrz pułapka w sekcji 5, w testach na tym serwerze zwracało zero wyników mimo poprawnie otagowanych symboli przez ctags) |
| `-v` | tryb gadatliwy — wypisuje zapytanie po rozłożeniu na drzewo dopasowania i statystyki wykonania (`Stats{...}`) — przydatne do diagnozowania „dlaczego zero wyników” |
| `-shard PLIK` | ogranicz wyszukiwanie do jednego konkretnego pliku sharda zamiast całego `-index_dir` |

**`zoekt-webserver [opcje]`**:

| Opcja | Działanie |
|---|---|
| `-index KATALOG` | katalog z indeksami do serwowania |
| `-listen ADRES` | adres nasłuchu, np. `:16070` (zawsze własny port w piaskownicy) |
| `-html=true/false` | interfejs HTML dla człowieka (domyślnie włączony) — API JSON dostępne niezależnie od tej flagi pod `/search?q=...` |
| `-rpc` | włącza interfejs Go net/RPC (integracje programowe zamiast HTTP) |

## 4. Przepisy krok po kroku (przetestowane na serwerze)

Próby w `~/tmp/skille-proby/zoekt/` — mały projekt Go+Python (`projekt-a`, bez gita) i mały
projekt z jednym commitem git (`projekt-b`).

**1. Przygotowanie źródła testowego** — dwa pliki, Go (`ObliczSume`) i Python (klasa
`Kalkulator`, funkcja `przywitaj`) w `projekt-a/src/`.

**2. Budowa indeksu z katalogu plików**
```
zoekt-index -index indeksy projekt-a
```
Wynik potwierdzony testem: **0,029 s**, log `finished shard indeksy/projekt-a_v16.00000.zoekt: 4294
index bytes (overhead 16.0), 2 files processed`. Nazwa pliku sharda zawiera nazwę katalogu wejścia
(`projekt-a`) — to STAJE SIĘ nazwą „repozytorium” widoczną potem w wynikach z `-r` (przepis 8), nawet
bez żadnego gita.

**3. Wyszukiwanie zwykłego słowa**
```
zoekt -index_dir indeksy ObliczSume
```
Wynik potwierdzony testem: dwie trafione linie z numerami (`src/main.go:5:func ObliczSume...` i
`src/main.go:10:...ObliczSume(2, 3)...`) — dokładnie te dwa miejsca, gdzie nazwa faktycznie
występuje w źródle.

**4. Zapytanie jako wyrażenie regularne — bez żadnej specjalnej flagi**
```
zoekt -index_dir indeksy "Obl.cz[A-Z]ume"
```
Wynik potwierdzony testem: te same dwie linie co w przepisie 3 — **zapytania Zoekt są domyślnie
wyrażeniami regularnymi**, nie literałami; znaki specjalne regex (`.`, `[A-Z]`) działają bez
poprzedzania zapytania jakąkolwiek flagą trybu. Pamiętaj o tym przy wyszukiwaniu tekstu ZAWIERAJĄCEGO
znaki specjalne regex (`.`, `(`, `[`) — mogą wymagać ucieczki (`\.`, `\(`), inaczej zapytanie może
dopasować więcej niż oczekiwano.

**5. Filtr po pliku i jego negacja**
```
zoekt -index_dir indeksy "dodaj file:py"
zoekt -index_dir indeksy "a file:go -file:pomocnik"
```
Wynik potwierdzony testem: pierwsze zapytanie trafiło wyłącznie `src/pomocnik.py:5: def dodaj(...)`;
drugie (szukanie litery „a” w plikach `.go`, z wykluczeniem plików zawierających „pomocnik” w
nazwie) trafiło cztery linie WYŁĄCZNIE z `main.go` — `file:`/`-file:` to same wyrażenia regularne
dopasowywane do ścieżki, nie proste rozszerzenie pliku.

**6. Tylko nazwy plików (`-l`)**
```
zoekt -index_dir indeksy -l "func"
```
Wynik potwierdzony testem: `src/main.go` — poprawnie tylko ten plik (słowo kluczowe `func` istnieje
w Go, nie w Pythonie, gdzie odpowiednikiem jest `def`), bez treści dopasowanych linii.

**7. Wynik jako JSON Lines do przetwarzania programowego**
```
zoekt -index_dir indeksy -jsonl "fmt"
```
Wynik potwierdzony testem: jeden obiekt JSON na linię z polami `FileName`, `Repository`,
`Language: "Go"`, `LineMatches` (lista dopasowań z `LineNumber`, `Score`, treść linii zakodowana
**base64** w polu `Line`) — zdekoduj `Line` przez `base64 -d`/`base64.b64decode` w skrypcie agenta
zamiast próbować parsować surowy tekst wyniku.

**8. Indeks z repozytorium git (`zoekt-git-index`) i wyszukiwanie po wielu repo naraz**
```
cd projekt-b && git init -q && git add -A && git commit -q -m "Pierwszy commit testowy" && cd ..
zoekt-git-index -index indeksy projekt-b
zoekt -index_dir indeksy -r "SEKRETNAFRAZA123"
```
Wynik potwierdzony testem: log `attempting to index 1 total files (0 via cat-file, 1 via go-git)`,
`finished shard indeksy/projekt-b_v16.00000.zoekt: 3185 index bytes`; wyszukiwanie z `-r` zwróciło
`projekt-b/notatka.md:4:Zawiera slowo klucz: SEKRETNAFRAZA123` — nazwa repo (`projekt-b`) poprawnie
poprzedza ścieżkę pliku. **Jeden katalog `-index_dir` z dwoma shardami (projekt-a i projekt-b)
przeszukuje się jednym poleceniem `zoekt`** — nie trzeba wskazywać, w którym repo szukać, chyba że
chcesz zawęzić przez `file:`/nazwę repo w zapytaniu.

**9. Symbol search — potwierdzony test i jego rzeczywisty wynik (pułapka)**
```
ctags -x projekt-a/src/pomocnik.py
# Kalkulator   class   4   projekt-a/src/pomocnik.py   class Kalkulator:
zoekt -index_dir indeksy -sym "Kalkulator"
```
Wynik potwierdzony testem: `ctags` **poprawnie** rozpoznaje `Kalkulator` jako klasę, ale
`zoekt -sym "Kalkulator"` zwrócił **zero wyników** — tryb `-v` ujawnił dokładne zapytanie
wewnętrzne `(or case_file_substr:"Kalkulator" sym:case_content_substr:"Kalkulator")` i statystyki
`MatchCount:0` mimo że plik został wzięty pod uwagę (`FilesConsidered:1`). Sam CLI `zoekt` opisuje tę
flagę wprost jako „experimental” — na tym serwerze **nie działa niezawodnie**, mimo że warstwa
`ctags` pod spodem poprawnie taguje symbole przy indeksowaniu. **Nie polegaj na `-sym` do
wyszukiwania definicji** — zwykłe wyszukiwanie tekstowe/regex nazwy symbolu (przepis 3) jest
niezawodną alternatywą na tym serwerze.

**10. Własny serwer WWW/API na nietypowym porcie**
```
zoekt-webserver -index indeksy -listen :16070 -html=true &
sleep 2
curl -s "http://127.0.0.1:16070/search?q=ObliczSume"
kill %1
```
Wynik potwierdzony testem: log `[INFO] loading 2 shard(s): projekt-a_v16.00000.zoekt,
projekt-b_v16.00000.zoekt`, odpowiedź HTTP zawiera stronę HTML z wynikami wyszukiwania (interfejs
webowy renderuje wynik bezpośrednio jako HTML pod `/search?q=...`, nie osobny czysty JSON pod tym
adresem — do integracji programowej sparsuj HTML albo użyj `-jsonl` z samego CLI `zoekt` zamiast
API webserwera, jeśli potrzebny czysty JSON). Serwer zamknięty poleceniem `kill` od razu po teście —
port zwolniony (potwierdzone `ss -tlnp` bez wpisu na porcie 16070).

**11. Ignorowanie katalogu `.git` przy indeksowaniu (zachowanie domyślne)**
```
zoekt -index_dir indeksy ".git"
```
Wynik potwierdzony testem: **zero dopasowań, kod wyjścia 0** — potwierdza, że domyślne
`-ignore_dirs .git,.hg,.svn` faktycznie wyklucza zawartość katalogu `.git` z indeksu (mimo że
`zoekt-git-index` operuje NA repozytorium git, treść samego katalogu `.git` — obiekty, refy — nie
trafia do indeksu wyszukiwania tekstowego, tylko wyekstrahowana zawartość plików z drzewa commita).

**12. Indeksowanie z jawnym ograniczeniem trygramów i równoległości**
```
zoekt-index -index indeksy2 -parallelism 2 -max_trigram_count 5000 projekt-a
```
Wynik potwierdzony testem: **0,030 s**, ten sam wynik funkcjonalny co przepis 2 z innymi parametrami
wydajnościowymi — `-max_trigram_count` niższy niż domyślne 20000 chroni przed nadmiernym indeksem
dla plików o bardzo dużej entropii (binarki zakodowane jako tekst, zminifikowany JS) kosztem
potencjalnie mniej precyzyjnego dopasowania takich plików.

## 5. Jakość, wydajność, limity, pułapki

- **Wydajność:** budowa indeksu dwuplikowego, kilkusetbajtowego projektu — **29–40 ms**. Dla
  repozytoriów rzędu dziesiątek–setek MB spodziewaj się sekund, nie minut (indeksowanie jest
  równoległe, `-parallelism`, i przyrostowe dla `zoekt-git-index` — `-incremental` domyślnie
  włączone, więc kolejne przebiegi na tym samym, w większości niezmienionym zestawie repo są dużo
  szybsze niż pierwszy). Samo wyszukiwanie po zbudowanym indeksie to pojedyncze milisekundy
  niezależnie od rozmiaru repo — to jest właściwa przewaga Zoekt nad `grep`/`rg` przy REPETYTYWNYM
  przeszukiwaniu dużego, stabilnego zasobu kodu.
- **Pułapka `-version`** (sekcja 2) — nie ufaj tej fladze, zwraca pusty ciąg na tym serwerze.
- **Pułapka `-sym`** (przepis 9) — eksperymentalne, potwierdzone zero wyników mimo poprawnie
  otagowanych symboli przez `ctags`; używaj zwykłego wyszukiwania tekstowego/regex nazwy symbolu.
- **Pułapka zapytań jako regex domyślnie** (przepis 4) — tekst ze znakami specjalnymi regex w
  zapytaniu (kropki, nawiasy) może dopasować więcej niż dosłowny fragment; ucieczka `\.`/`\(`
  konieczna przy szukaniu dosłownego tekstu zawierającego te znaki.
- **Pułapka domyślnego katalogu indeksu** — bez jawnego `-index`/`-index_dir` wszystkie cztery
  polecenia operują na `~/.zoekt`; w piaskownicy zawsze podawaj katalog roboczy zadania jawnie, żeby
  uniknąć mieszania indeksów między zadaniami i żeby po zakończeniu zadania (znikającym katalogu
  roboczym) nic nie zostawało w katalogu domowym.
- **Limit `-file_limit`** (domyślnie ok. 2 MiB) — pliki większe pomijane bez błędu (cicha utrata
  zawartości z wyszukiwania); dla repozytoriów z dużymi plikami danych/wygenerowanymi jawnie dodaj
  `-large_file 'wzorzec/*.ext'`, jeśli faktycznie mają być przeszukiwalne.
- **Serwer WWW nie ma trwałej usługi w piaskownicy** — `zoekt-webserver` uruchamiaj i zamykaj w
  OBRĘBIE jednego wywołania (przepis 10, wzorzec `& ... curl ... kill`), nigdy jako coś, co ma
  przetrwać między osobnymi zadaniami agenta.

## 6. Łączenie z innymi programami serwera i weryfikacja wyniku

- **`ctags`** — silnik ekstrakcji symboli używany WEWNĘTRZNIE przez `zoekt-index`/`zoekt-git-index`
  (flagi `-disable_ctags`/`-require_ctags`); mimo poprawnego działania na etapie indeksowania
  (przepis 9), wyszukiwanie symboli przez sam `zoekt -sym` jest zawodne — do precyzyjnej nawigacji
  po symbolach użyj `ctags`/`gopls`/`rust-analyzer` bezpośrednio zamiast tej warstwy.
- **`git`** — `zoekt-git-index` operuje na repozytorium git przez `go-git`, bez potrzeby zewnętrznego
  polecenia `git` do samego indeksowania, ale przygotowanie/aktualizacja repozytorium (klon, checkout
  konkretnej gałęzi) to nadal zwykłe `git`.
- **`rg`/`grep`** — traktuj jako pierwszy wybór do jednorazowych przeszukań (sekcja 1); Zoekt dopiero
  gdy ten sam zbiór kodu będzie przeszukiwany WIELOKROTNIE w ramach jednego zadania/sesji, uzasadniając
  koszt zbudowania indeksu.
- **Weryfikacja wyniku bez GUI**: `ls -la KATALOG_INDEKSU/*.zoekt` (bramka: plik sharda faktycznie
  powstał, niezerowy rozmiar), `zoekt -index_dir KATALOG -l ZAPYTANIE` (bramka: czy w ogóle są
  jakiekolwiek trafienia, zanim przetworzysz pełny wynik), `zoekt -index_dir KATALOG -v ZAPYTANIE`
  (przepis 9 — pełne statystyki wykonania, `MatchCount`, `FilesConsidered`, do diagnozowania
  zapytań zwracających zero wyników wbrew oczekiwaniom).

**Nazewnictwo shardów i duże repozytoria:** plik wynikowy `projekt-a_v16.00000.zoekt` (przepis 2)
koduje w nazwie repozytorium źródłowe (`projekt-a`), wersję formatu indeksu (`v16`) i numer sharda
(`00000`) — pojedyncze repozytorium może rozpaść się na WIELE shardów, gdy przekroczy
`-shard_limit` (domyślnie ok. 100 MiB skompresowanego korpusu na shard); flaga `-shard_merging`
każe budowniczemu łączyć małe shardy w większe zamiast mnożyć drobne pliki `.zoekt` — istotne przy
indeksowaniu wielu małych repozytoriów naraz (setki mikroserwisów), gdzie bez tej flagi katalog
indeksu zapełniłby się tysiącami drobnych plików zamiast kilkunastu większych. `-shard_prefix_override`
pozwala nadać shardom jednego repo inny prefiks niż nazwa katalogu źródłowego — przydatne, gdy dwa
różne katalogi wejściowe mają tę samą nazwę końcową i trzeba ich shardów nie pomylić w wynikach z `-r`.

## 7. Licencja

Zoekt: **Apache License 2.0** — wolna licencja, użycie komercyjne bez ograniczeń, redystrybucja z
zachowaniem informacji o prawach autorskich. `ctags` wywoływany jako zewnętrzny proces (nie
wkompilowana zależność) ma własną, niezależną licencję — nie wpływa na licencję samego Zoekt ani
wyników wyszukiwania. Brak modeli AI, brak zależności od danych objętych osobną licencją.

## Polecenia zoekt-archive-index i zoekt-merge-index

Dwa uzupełniające polecenia w `/danaco/programy/bin/` (nakładki na programy z `/danaco/programy/kod/zoekt/program/`).

**`zoekt-archive-index`** buduje indeks z archiwum `.tar` albo `.tar.gz` – pliku lokalnego lub adresu URL (np. wydania z serwisu kodu), bez klonowania repozytorium.

| Opcja | Znaczenie |
|---|---|
| `-index KATALOG` | katalog na shardy |
| `-name NAZWA` | nazwa repozytorium widoczna w wynikach |
| `-branch GAŁĄŹ` | **wymagana** – bez niej program kończy się komunikatem `-branch required` |
| `-commit SHA` | przy indeksowaniu przyrostowym pomija shardy już zapisane dla tego commita |
| `-url ADRES` | adres repozytorium zapisywany w metadanych shardu |
| `-disable_ctags` | bez wywołania ctags (indeks szybszy, bez symboli) |

Przykład: `zoekt-archive-index -index katalog_indeksu -name projekt -branch main -disable_ctags projekt.tar.gz` – w próbie powstał shard `projekt_v16.00000.zoekt`.

**`zoekt-merge-index`** scala wiele małych shardów w jeden shard złożony: `zoekt-merge-index merge shard1.zoekt shard2.zoekt` (albo `merge -`, gdy lista plików idzie ze standardowego wejścia). Polecenie odwrotne to `explode SHARD_ZŁOŻONY`. Pliki wejściowe są przy scaleniu usuwane, a nowy plik ma nazwę `compound-…_v17.00000.zoekt` w tym samym katalogu. Po scaleniu `zoekt-webserver` widzi wszystkie repozytoria jak wcześniej. Scalanie ma sens przy setkach maleńkich shardów; dla kilku dużych nie daje zysku.
