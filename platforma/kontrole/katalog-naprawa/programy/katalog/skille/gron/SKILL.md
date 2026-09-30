---
name: gron
description: >-
  gron 0.7.1 — spłaszcza JSON do linii przypisań (json.klient.adres.miasto = "Łódź";), które można
  przeszukiwać grep/rg i edytować sed, a potem składa z powrotem do JSON (--ungron). Użyj, gdy nie
  znasz struktury dużego, zagnieżdżonego JSON i szukasz, GDZIE jest pole lub wartość; gdy trzeba
  wyciąć fragment dokumentu razem ze ścieżkami albo porównać dwa JSON-y liniami (diff). Zachowuje
  dokładne liczby i polskie znaki. Zapytania, filtry i przekształcenia — jq; YAML — yq; analityka
  na dużych plikach — duckdb.
---

# gron — JSON jako linie do grep

## 1. Do czego służy i kiedy sięgać

gron zamienia dokument JSON na listę przypisań w składni JavaScriptu — po jednym liściu (lub pustym
kontenerze) na linię, z pełną ścieżką:
```
json.klient.adres.miasto = "Łódź";
json.pozycje[1].tagi[1] = "pilne";
json["pola-specjalne"]["klucz.z.kropka"] = 2;
```
Taki format:
- **odpowiada na pytanie „gdzie to jest?”** — `grep -F 'Łódź'` zwraca pełną ścieżkę do wartości;
- da się przefiltrować `grep`/`rg`, zmienić `sed`, porównać `diff` linia po linii;
- wraca do JSON przez `gron -u` (`--ungron`) — z zachowaniem struktury i dokładnych liczb.

Kiedy sięgać: nieznana odpowiedź API, eksport z systemu klienta, konfiguracja (np. `package.json`,
`composer.lock`, manifest), dziennik JSON — gdy najpierw trzeba zrozumieć strukturę albo znaleźć
pole, zanim napiszesz filtr `jq`.

### Czym różni się od podobnych narzędzi na serwerze

| Narzędzie | Porównanie (sprawdzone) | Kiedy wybrać |
|---|---|---|
| `gron` | 19,5 MB JSON (100 tys. faktur): pełne spłaszczenie 2,6 s, **1,1 GB RAM**, 1,6 mln linii; szukanie `miasto = "Gdańsk"` przez grep 2,6 s | orientacja w strukturze, wyszukiwanie ścieżek, edycja „tekstowa” |
| `jq` 1.8.1 | to samo zapytanie `select(.klient.miasto=="Gdańsk") \| length` — 0,29 s; własny język filtrów | każde zapytanie, gdy znasz strukturę; przekształcenia, agregacje |
| `jq 'paths(scalars)'` | też daje ścieżki (`[["klient","adres","miasto"],"Łódź"]`), ale trzeba znać język jq | gdy wolisz jedno narzędzie |
| `yq` | YAML/JSON/XML/TOML, składnia jq | pliki YAML (Kubernetes, CI) |
| `duckdb` | SQL na JSON/JSONL, bardzo szybko na dużych danych | raporty, sumy, złączenia |
| `fzf --filter` | rozmyte szukanie w wyniku gron | nazwa pola znana tylko w przybliżeniu |

Zasada: **gron do znalezienia, jq do zrobienia.** Na dużych plikach gron jest wielokrotnie wolniejszy
i pamięciożerny — spłaszcz raz do pliku albo użyj jq/duckdb.

### Współpraca z `bramka`

`bramka --json` zwraca wynik bramki jako JSON — gron pozwala szybko zobaczyć jego strukturę i znaleźć
nieudane kroki: `bramka --json | gron | grep -E '\.ok = false'` (ścieżka wskaże język i krok). Sama
bramka nie korzysta z gron.

## 2. Instalacja i ścieżki na serwerze

| Element | Wartość |
|---|---|
| Polecenie | `gron` → `/danaco/programy/bin/gron` → `/danaco/programy/kod/narzedzia/gron/gron` |
| Wersja | `gron version dev` — binarka z wydania **0.7.1** (plik `ZRODLO`: `gron-linux-amd64-0.7.1.tgz`); wpis rejestru: `dev (0.7.1)` |
| Rejestr | `/danaco/programy/katalog/rejestr/dane.json`, wpis `"polecenie": "gron"`, wywołanie `gron dane.json \| grep cena \| gron --ungron` |
| Konfiguracja | brak |

## 3. Pliki tymczasowe i pamięć

- gron nie ma cache ani plików konfiguracyjnych.
- Spłaszczony wynik dużych dokumentów zapisuj raz do `$TMPDIR` = `/danaco/cache/konta/$USER/tmp`
  i przeszukuj wielokrotnie (`gron duzy.json > "$TMPDIR/duzy.gron"`) — spłaszczenie jest najdroższe.
- Zużycie pamięci ~60× rozmiaru wejścia (19,5 MB → 1,1 GB). Dla plików setek MB użyj `jq --stream`,
  `duckdb` albo `gron -s` na JSON Lines (każdy wiersz osobno).

## 4. Pełny przegląd opcji

| Opcja | Znaczenie |
|---|---|
| `gron PLIK` / `gron -` / `gron URL` | źródło: plik, stdin, adres http(s) (pobiera sam; `-k` wyłącza sprawdzanie certyfikatu) |
| `-u, --ungron` | odwrotnie: przypisania → JSON (wcięty) |
| `-v, --values` | tylko wartości (bez ścieżek) z podanych przypisań |
| `-s, --stream` | każdy wiersz wejścia to osobny JSON (JSON Lines); wynik jako tablica `json[0]`, `json[1]`… |
| `-j, --json` | zapis „gron” jako strumień JSON: `[["klient","adres","kod"],"90-001"]` (i odwrotnie z `-u -j`) |
| `-c, --colorize` / `-m, --monochrome` | kolory (domyślnie tylko na terminalu) / bez kolorów |
| `--no-sort` | bez sortowania (szybciej: 1,5 s zamiast 2,6 s na 19,5 MB) — kolejność **nieokreślona**, nie ta z pliku |
| `-k, --insecure` | bez weryfikacji certyfikatu przy URL |
| `--version` | wersja |

**Kody wyjścia (z `gron --help`, sprawdzone):** 0 OK; 1 nie można otworzyć pliku (`open brak.json: no
such file or directory`); 2 błąd odczytu; 3 błąd tworzenia przypisań (np. niepełny JSON: `failed to
form statements: unexpected EOF`); 4 błąd pobrania URL; 5 błąd parsowania przypisań przy `-u`
(`ungron failed for 'json.a = ;': invalid value`) lub ich scalania; 6 błąd kodowania JSON.

## 5. Format przypisań — zasady

- Korzeń to `json`; obiekty i tablice najpierw jako puste `{}`/`[]`, potem ich elementy.
- Klucze będące poprawnymi identyfikatorami zapisywane są z kropką (`json.klient.nip`), także z
  literami spoza ASCII (`json["pola-specjalne"].zażółć = 3;`); klucze ze spacją, myślnikiem, kropką —
  w nawiasach i cudzysłowie (`json["pola-specjalne"]["klucz.z.kropka"]`).
- Wartości: napisy w JSON-owym cudzysłowie ze znakami ucieczki (`"a\nb"`), liczby **dosłownie jak w
  pliku** (`1500.00`, `12345678901234567890`, `0.1000000000000000055511151231257827` — sprawdzone, bez
  zaokrągleń), `true`/`false`, `null`.
- Sortowanie domyślne jest alfabetyczne według ścieżki (zapis z kropką przed zapisem w nawiasach).
- Pojedynczy napis też jest poprawnym JSON: `echo '"sam napis"' | gron` → `json = "sam napis";`.

## 6. Przepisy krok po kroku (sprawdzone 29.09.2026)

Plik próbny `$TMPDIR/gron/zamowienie.json`: zamówienie `ZAM/2026/0042`, klient „Wólczańska Sp. z o.o.”
z adresem w Łodzi, trzy pozycje (`LOGO-01`, `WWW-02`, `HOST-12`) z cenami, ilościami i tagami,
`zaplacone: false`, `uwagi: null` oraz obiekt `pola-specjalne` z kluczami „a b”, „klucz.z.kropka”, „zażółć”.

### Przepis 1. Struktura nieznanego dokumentu
```bash
gron zamowienie.json | head -20
# json = {};
# json.klient = {};
# json.klient.adres = {};
# json.klient.adres.kod = "90-001";
# json.klient.adres.miasto = "Łódź";
# …
gron zamowienie.json | grep -E '= (\{\}|\[\]);$'      # tylko szkielet: wszystkie obiekty i tablice
```
Drugie polecenie daje „mapę” dokumentu bez wartości — szybkie rozpoznanie struktury.

### Przepis 2. Gdzie jest ta wartość?
```bash
gron zamowienie.json | grep -F 'Łódź'
# json.klient.adres.miasto = "Łódź";
gron zamowienie.json | rg -i 'nip'
# json.klient.nip = "1234567890";
```
Ścieżka z wyniku to gotowy filtr jq: `.klient.adres.miasto`.

### Przepis 3. Wycięcie fragmentu z zachowaniem struktury
```bash
gron zamowienie.json | grep -E 'pozycje\[[0-9]+\]\.(sku|cena)' | gron -u
# { "pozycje": [ { "cena": 1500.00, "sku": "LOGO-01" }, { "cena": 8000.5, "sku": "WWW-02" }, { "cena": 360, "sku": "HOST-12" } ] }
```
Wynik jest poprawnym JSON — można go przekazać dalej (`| jq`, do pliku, do API).

### Przepis 4. Pułapka: wybrane elementy tablicy
```bash
gron zamowienie.json | grep 'pozycje\[2\]\.sku' | gron -u
# { "pozycje": [ null, null, { "sku": "HOST-12" } ] }
```
Indeksy są zachowywane, więc brakujące elementy stają się `null`. Jeśli potrzebujesz „tylko ten
element”, użyj jq: `jq '.pozycje[2] | {sku}'`.

### Przepis 5. Same wartości
```bash
gron zamowienie.json | grep '\.sku' | gron -v
# LOGO-01
# WWW-02
# HOST-12
```
`-v` wypisuje wartości bez cudzysłowów — gotowe do pętli `while read`.

### Przepis 6. Edycja tekstowa i złożenie z powrotem
```bash
gron zamowienie.json | sed 's/^json.zaplacone = false;/json.zaplacone = true;/' | gron -u > "$TMPDIR/zamowienie-oplacone.json"
python3 -c "import json;d=json.load(open('$TMPDIR/zamowienie-oplacone.json'));print(d['zaplacone'])"   # True
```
Dodanie pola: dopisz linię `json.klient.email = "biuro@example.pl";` przed `gron -u` — brakujące
obiekty nadrzędne powstaną same (sprawdzone: `json.b.c = "x";` bez `json.b = {};` daje `"b": {"c": "x"}`).
Ta sama ścieżka przypisana dwa razy kończy się błędem `failed to merge statements: unexpected data
type for merge` (kod 5) — gron nie zgaduje, która wartość wygrywa.

### Przepis 7. Wierne przejście w obie strony
```bash
gron zamowienie.json | gron -u | python3 -c "import json,sys; print(json.load(open('zamowienie.json')) == json.load(sys.stdin))"
# True
echo '{"id": 12345678901234567890}' | gron | gron -u        # "id": 12345678901234567890 — bez utraty precyzji
```
Dla porównania: jq 1.8.1 zachowuje literał przy przepisaniu (`jq -c .`), ale arytmetyka go psuje
(`.id+0` → `12345678901234567000`). Przy numerach kont, NIP-ach zapisanych jako liczby czy
identyfikatorach 64-bitowych gron jest bezpieczny.

### Przepis 8. Porównanie dwóch wersji JSON linia po linii
```bash
gron stara.json > "$TMPDIR/a.gron"; gron nowa.json > "$TMPDIR/b.gron"
diff -u "$TMPDIR/a.gron" "$TMPDIR/b.gron"                 # każda zmiana to zmieniona ścieżka
diff -u "$TMPDIR/a.gron" "$TMPDIR/b.gron" | delta --keep-plus-minus-markers
```
Dzięki sortowaniu ścieżek zmiana kolejności kluczy w pliku nie daje różnic — widać tylko zmiany treści.
Przy tablicach przesunięcie elementu zmienia indeksy wszystkich kolejnych (to już zmiana treści).

### Przepis 9. JSON Lines (dziennik, eksport strumieniowy)
```bash
printf '{"id":1,"ok":true}\n{"id":2,"ok":false}\n' | gron -s
# json = []; json[0] = {}; json[0].id = 1; json[0].ok = true; json[1] = {}; json[1].id = 2; json[1].ok = false;
printf '{"id":1,"ok":true}\n{"id":2,"ok":false}\n' | gron -s | grep 'ok = false'    # json[1].ok = false;
```
Indeks `json[N]` to numer wiersza (od 0) — łatwo wrócić do źródła: `sed -n "$((N+1))p" plik.jsonl`.

### Przepis 10. Format strumienia JSON (`-j`) — do dalszego przetwarzania programem
```bash
gron -j zamowienie.json | head -4
# [[],{}]
# [["klient"],{}]
# [["klient","adres"],{}]
# [["klient","adres","kod"],"90-001"]
gron -j zamowienie.json | grep '"sku"' | gron -u -j
```
Ścieżka jako tablica eliminuje problem kluczy z kropkami i spacjami — pewniejsza przy obróbce w
Pythonie/jq niż składnia z kropkami.

### Przepis 11. Duży plik — spłaszcz raz, szukaj wiele razy
```bash
gron duzy.json > "$TMPDIR/duzy.gron"                # 19,5 MB → 1,6 mln linii, 2,6 s, 1,1 GB RAM
rg -c 'miasto = "Gdańsk"' "$TMPDIR/duzy.gron"       # 33390, ułamek sekundy
rg 'faktury\[4711\]\.' "$TMPDIR/duzy.gron"         # jedna faktura w całości
jq '[.faktury[] | select(.klient.miasto=="Gdańsk")] | length' duzy.json   # 33390 w 0,29 s — do liczenia jq
```

### Przepis 12. Odpowiedź API (z pliku, żeby nie odpytywać wielokrotnie)
```bash
curl -s https://api.example.com/zamowienia/42 -o "$TMPDIR/odp.json"
gron "$TMPDIR/odp.json" | rg -i 'status|error'
```
gron potrafi sam pobrać URL (`gron https://…`), ale zapis do pliku pozwala przejrzeć odpowiedź wiele
razy bez kolejnych zapytań (limity API, logi klienta) i zachować ją jako dowód w zgłoszeniu. Na
serwerze ruch wychodzi przez pośrednika — ustawienia `https_proxy` z powłoki działają dla obu narzędzi.

### Przepis 13. Nazwy pól znane w przybliżeniu
```bash
gron zamowienie.json | fzf --filter 'adres mias'      # json.klient.adres.miasto = "Łódź";
```

### Przepis 14. Wynik bramki w JSON
```bash
cd "$TMPDIR/proba-sc2"            # moduł Go z celowymi błędami
bramka --json 2>/dev/null | gron | grep -E '\.ok = |\.nazwa = '
# json.jezyki[0].kroki[0].nazwa = "go test";
# json.jezyki[0].kroki[0].ok = true;
# json.jezyki[0].kroki[1].nazwa = "go vet";
# json.jezyki[0].kroki[1].ok = false;
# json.ok = false;
```
Sprawdzone: struktura wyniku bramki to `json.ok` (całość) i `json.jezyki[N].kroki[M].{nazwa,ok,opis}`.
Ścieżka nieudanego kroku od razu mówi, który język i które narzędzie zawiodło; szczegóły:
`bramka --json | jq '.jezyki[0].kroki[1]'`.

### Przepis 15. Schemat dokumentu — wszystkie ścieżki bez indeksów
```bash
gron zamowienie.json | sed -E 's/\[[0-9]+\]/[]/g; s/ = .*;$//' | sort -u
# json.klient.adres.miasto
# json.pozycje[]
# json.pozycje[].cena
# json.pozycje[].tagi[]
# json["pola-specjalne"]["a b"]
# …
```
Zastąpienie indeksów `[]` zwija wszystkie elementy tablic w jeden wzorzec — dostajesz listę pól,
jakie w ogóle występują (przydatne przy pisaniu modelu danych, walidatora albo mapowania importu).
Obcinaj wartość wzorcem ` = .*;$`, a nie `cut -d' '` — ten drugi psuje klucze ze spacją (`"a b"`).
Porównanie schematów dwóch odpowiedzi API: taki wynik dla obu plików i `diff`.

### Przepis 16. Zliczanie wartości pola w całym dokumencie
```bash
gron zamowienie.json | grep '\.tagi\[[0-9]*\] = ' | gron -v | sort | uniq -c
#       1 grafika
#       1 pilne
#       1 web
```
Wzorzec „ścieżka → `gron -v` → `sort | uniq -c`” działa na dowolnym poziomie zagnieżdżenia bez
pisania filtra jq. Dla sum i średnich przejdź na jq lub duckdb.

### Przepis 17. Plik blokady zależności — wersje i licencje
```bash
L=/danaco/programy/kod/bramka/node/package-lock.json      # 41 KB, zależności node bramki
gron "$L" | grep -E '"node_modules/vitest"\]\.version'
# json.packages["node_modules/vitest"].version = "5.0.0";
gron "$L" | grep -E '\.license = ' | gron -v | sort | uniq -c | sort -rn
#      57 MIT
#      12 MPL-2.0
#       2 ISC
#       2 Apache-2.0
#       1 BSD-3-Clause
```
Szybki przegląd licencji zależności przed przekazaniem kodu klientowi (MPL-2.0 wymaga
udostępniania zmian w plikach tych bibliotek). Pełny audyt licencji i podatności — narzędzia
specjalne (`osv-scanner`, `trivy`), ale gron wystarcza do pierwszej orientacji w każdym `*.lock` w JSON.

### Przepis 18. JSON z komentarzami (tsconfig, ustawienia edytorów) i znak BOM
```bash
gron tsconfig.json
# failed to form statements: invalid character '/' looking for beginning of object key string   (kod 3)
yq -p json -o json tsconfig.json
# Error: bad file 'tsconfig.json': json: invalid character / as token
tsc --showConfig -p tsconfig.json | gron      # TypeScript sam czyta komentarze i przecinki końcowe
# json = {}; json.compilerOptions = {}; json.compilerOptions.strict = true; …
```
gron, jq i yq przyjmują tylko ścisły JSON. Dla `tsconfig.json` najpewniejsze jest `tsc --showConfig`
(daje też konfigurację po rozwinięciu `extends`); dla innych plików JSONC — narzędzie, które je
tworzy, albo usunięcie komentarzy w zaufanym pliku przed gron.

Pliki z Windows często zaczynają się od BOM:
```bash
gron bom.json
# failed to form statements: invalid character 'ï' looking for beginning of value   (kod 3)
sed '1s/^\xEF\xBB\xBF//' bom.json | gron       # json = {}; json.a = 1;
```
Znak `ï` w komunikacie to pierwszy bajt BOM (`EF BB BF`) wyświetlony jako Latin-1 — sygnał, że
trzeba go usunąć, a nie że JSON jest uszkodzony.

### Przepis 19. Dziennik aplikacji w JSON Lines — rekordy z błędem w oryginalnej postaci
```bash
# app.jsonl: 4 wiersze {"czas":…,"poziom":"INFO"|"BLAD","ctx":{"zam":…,"kod":…}}
gron -s app.jsonl | grep 'poziom = "BLAD"' | sed -E 's/^json\[([0-9]+)\].*/\1/' \
  | while read -r i; do sed -n "$((i+1))p" app.jsonl; done
# {"czas":"09:00:02","poziom":"BLAD","ctx":{"zam":"ZAM/42","kod":"E_PLATNOSC"}}
# {"czas":"09:00:04","poziom":"BLAD","ctx":{"zam":"ZAM/44","kod":"E_MAGAZYN"}}
gron -s app.jsonl | grep -E '\.ctx\.kod = ' | gron -v | sort | uniq -c
#       1 E_MAGAZYN
#       1 E_PLATNOSC
```
Indeks `json[N]` z gron to numer wiersza liczony od zera, więc `sed -n "$((N+1))p"` zwraca oryginalny
rekord bez żadnej zmiany formatowania — wygodne do wklejenia w zgłoszenie. Przy dziennikach liczonych
w gigabajtach tę samą selekcję zrobi szybciej `jq -c 'select(.poziom=="BLAD")' app.jsonl` albo duckdb.

## 6a. Ściąga — zadanie → polecenie

| Zadanie | Polecenie |
|---|---|
| gdzie jest wartość X | `gron plik.json \| grep -F 'X'` |
| mapa struktury | `gron plik.json \| grep -E '= (\{\}\|\[\]);$'` |
| lista pól (schemat) | `gron plik.json \| sed -E 's/\[[0-9]+\]/[]/g; s/ = .*;$//' \| sort -u` |
| fragment jako JSON | `gron plik.json \| grep ŚCIEŻKA \| gron -u` |
| same wartości | `… \| gron -v` |
| zmiana wartości | `gron plik.json \| sed 's/^ŚCIEŻKA = .*;/ŚCIEŻKA = NOWA;/' \| gron -u` |
| różnice dwóch plików | `diff -u <(gron a.json) <(gron b.json)` |
| JSON Lines | `gron -s plik.jsonl` (indeks = numer wiersza od 0) |
| ścieżki jako tablice | `gron -j plik.json` |
| policz wartości | `… \| gron -v \| sort \| uniq -c` |

## 7. Integracja z innymi programami serwera

- **`jq`** — po znalezieniu ścieżki gronem właściwe zapytanie i przekształcenie; także `paths(scalars)`.
- **`rg`/`grep`**, **`fzf`** — wyszukiwanie w spłaszczonym wyniku (przepisy 2, 11, 13).
- **`diff`**, **`delta`** — porównanie wersji (przepis 8).
- **`yq`** — dla YAML: `yq -o json plik.yaml | gron` daje ścieżki także dla manifestów i CI.
- **`duckdb`** — analityka na dużych JSON/JSONL, gdy gron jest za wolny.
- **`bramka --json`** — przegląd wyniku bramki (przepis 14).
- **`sed`** — edycja wartości przed `gron -u` (przepis 6).

## 8. Wydajność

- 19,5 MB / 100 tys. rekordów: `gron` 2,6 s (5,7 s CPU, wielowątkowo), `--no-sort` 1,5 s, szczyt
  pamięci 1,1 GB; `jq` na tym samym zapytaniu 0,29 s.
- Koszt rośnie z liczbą liści (każdy to osobna linia z pełną ścieżką) — dokumenty „szerokie” i
  głęboko zagnieżdżone dają wielokrotnie większy wynik niż wejście.
- `--no-sort` przyspiesza, ale psuje powtarzalność (kolejność nieokreślona) — nie używaj przy `diff`.
- Dla wielu plików: `for f in *.json; do gron "$f" | sed "s|^json|$f|"; done` — ścieżka zaczyna się
  od nazwy pliku, można przeszukać wszystkie naraz.

## 9. Typowe błędy: objaw → przyczyna → naprawa

| Objaw | Przyczyna | Naprawa |
|---|---|---|
| `failed to form statements: unexpected EOF`, kod 3 | niepełny lub uszkodzony JSON | `jq . plik` pokaże miejsce błędu |
| `open brak.json: no such file or directory`, kod 1 | zła ścieżka | popraw nazwę |
| `ungron failed for …: invalid value`, kod 5 | uszkodzona linia po edycji (`sed`) | sprawdź cudzysłowy i średnik na końcu |
| `failed to merge statements: unexpected data type for merge` | ta sama ścieżka dwa razy lub konflikt typu (obiekt i wartość) | usuń duplikat, zachowaj jedną definicję |
| `null` w tablicy po `gron -u` | wycięto tylko niektóre indeksy | jq do wyboru pojedynczych elementów |
| Kolejność linii inna przy każdym uruchomieniu | `--no-sort` | bez `--no-sort` przy porównaniach |
| Kody kolorów w pliku | `-c` wymuszone | `-m` lub bez `-c` (domyślnie kolory tylko na terminalu) |
| Proces zabity / serwer zwalnia | duży plik, ~60× pamięci | jq, duckdb, `-s` dla JSONL |
| grep nie znajduje klucza z kropką | zapis `json["klucz.z.kropka"]` | szukaj z nawiasem albo użyj `-j` |

## 10. Checklista

- [ ] Najpierw orientacja (`gron | head`, szkielet z przepisu 1), potem właściwe zapytanie w jq.
- [ ] Duże pliki spłaszczone raz do `$TMPDIR`; pamięć sprawdzona (~60× wejścia).
- [ ] Po edycji `sed` kontrola wyniku `gron -u | jq .`.
- [ ] Wycinanie elementów tablic — świadomie (null w miejscu pominiętych).
- [ ] Do `diff` bez `--no-sort`; do skryptów z nietypowymi kluczami format `-j`.
- [ ] Odpowiedzi API najpierw do pliku, potem gron.
- [ ] Pliki z komentarzami (JSONC) i z BOM najpierw oczyszczone (przepis 18); kod 3 oznacza błąd wejścia, nie gron.
- [ ] Liczby traktowane dosłownie — przy przeliczeniach pamiętam o ograniczeniach jq (przepis 7).

## 11. Ścieżka nauki

1. **Start:** przepisy 1 i 2 — czytanie struktury i szukanie wartości.
2. **Wycinanie:** przepisy 3, 4, 5 — `gron -u`, pułapka tablic, `-v`.
3. **Edycja:** przepisy 6 i 7 — zmiany tekstowe, wierność w obie strony, liczby.
4. **Porównania:** przepis 8 — dwie wersje dokumentu.
5. **Strumienie:** przepisy 9 i 10 — JSON Lines i format `-j`.
6. **Skala:** przepis 11 i sekcja 8 — kiedy przejść na jq/duckdb.
7. **Zaawansowane:** połączenie `yq -o json | gron` dla YAML, przeszukiwanie wielu plików naraz
   (sekcja 8), przegląd wyników narzędzi JSON (przepis 14).

## 12. Licencja

gron — licencja **MIT** (projekt tomnomnom/gron); swobodne użycie komercyjne.
