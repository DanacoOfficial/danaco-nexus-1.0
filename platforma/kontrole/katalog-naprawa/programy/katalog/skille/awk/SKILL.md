---
name: awk
description: Przetwarzanie tekstu kolumnami (polami) — sumy, agregacje, grupowanie, filtrowanie CSV/logów, przeformatowanie danych. Użyj tego skilla ZAWSZE, gdy trzeba policzyć/zsumować wartości z kolumny pliku, pogrupować dane po kluczu (jak `GROUP BY`), wyciąć/przeformatować pola z CSV lub logu, usunąć duplikaty z zachowaniem kolejności, albo połączyć wynik `grep`/`find` w zestawienie liczbowe. Nie służy do samej podmiany tekstu bez logiki kolumnowej (to `sed`) ani do samego filtrowania linii bez obliczeń (to `grep`) — jeśli zadanie to tylko „znajdź linie pasujące do X”, `awk` jest przerostem formy nad treścią.
---

# awk — przetwarzanie tekstu kolumnami

## 1. Do czego służy, kiedy sięgać, a kiedy nie

`awk` czyta tekst rekord po rekordzie (domyślnie: linia po linii), dzieli każdy rekord na pola
(domyślnie: po ciągach białych znaków) i wykonuje na polach akcje sterowane wzorcami — od prostego
`{print $1}` po pełne programy z tablicami, funkcjami i pętlami. To właściwe narzędzie, gdy dane mają
**strukturę kolumnową** (CSV, logi, wyjście innych poleceń) i zadanie wymaga **policzenia,
zsumowania albo pogrupowania**, a nie samej podmiany czy wyszukania tekstu. Cały program (wczytanie,
przetworzenie, raport) mieści się w jednym wywołaniu, bez łączenia kilku narzędzi w potok.

Mocne strony, których nie ma reszta zestawu skilli tekstowych:

- **Arytmetyka i agregacja** — `awk` jako jedyny z tej grupy (`grep`, `sed`, `cut`) **liczy**: sumy,
  średnie, iloczyny, `printf` z formatowaniem liczb. Tablice asocjacyjne wbudowane w język dają
  `GROUP BY` bez zewnętrznej bazy (przepis 7).
- **Dostęp do pól przez numer** (`$1`, `$3`, `$NF`) niezależnie od liczby pól w danej linii — odporne
  na nierówną liczbę kolumn, czego `cut` (stała pozycja) nie daje (przepis 2).
- **`BEGIN`/`END`** do inicjalizacji i podsumowania — nagłówek raportu, sumy końcowe, jeden przebieg
  danych (przepis 20).
- **Rozszerzenia gawk** — `--csv` i `FPAT` (CSV z przecinkami w cudzysłowach), `gensub` (podmiana z
  grupami), `asorti`/`PROCINFO["sorted_in"]` (sterowana kolejność), `strftime`/`mktime` (czas),
  `FIELDWIDTHS` (pola stałej szerokości).

Kiedy NIE `awk` — i czym to zrobić:

| Sytuacja | Zamiast `awk` | Dlaczego |
|---|---|---|
| dane JSON / zagnieżdżone drzewo | `jq` (skill `jq`) | `awk` widzi tekst liniowo, nie strukturę drzewa; parsowanie JSON w `awk` jest kruche |
| prosta podmiana `s/x/y/` bez logiki polowej | `sed` (skill `sed`) | krócej i czytelniej dla czystej zamiany tekstu |
| CSV z cudzysłowami, przecinkami w polach, statystyki kolumn | `qsv` (skill `qsv`) | prawdziwy parser CSV (RFC 4180) i gotowe `stats`/`select`/`join`; `awk` radzi sobie z prostym CSV, nie z każdym |
| samo filtrowanie linii bez obliczeń | `rg`/`grep` | `awk '/wzór/'` działa, ale to przerost formy — `rg` jest prostszy i szybszy |
| wycięcie kolumny o stałej pozycji z bardzo dużego pliku | `cut` | tańsze, gdy nie liczysz (przepis 21, sekcja 7) |
| logika wielopoziomowa, funkcje pomocnicze, obsługa błędów | `python` (w PATH pod nazwą `python`) | skrypt `awk` powyżej kilkunastu linii staje się nieczytelny |

## 2. Ścieżki na serwerze

| Element | Wartość (sprawdzone 29.09.2026) |
|---|---|
| Polecenie | `awk` → `/usr/bin/awk` (dowiązanie) → `/etc/alternatives/awk` → `/usr/bin/gawk` (dynamicznie linkowany ELF 64-bit PIE, stripped) |
| Odmiana i wersja | **GNU Awk 5.3.2**, API 4.0, PMA Avon 8-g1 (GNU MPFR 4.2.2, GNU MP 6.3.0) |
| Druga odmiana | `mawk` 1.3.4 20260129 zainstalowany w `/usr/bin/mawk` — szybszy na prostych sumach, ale bez rozszerzeń gawk (sekcja 7) |
| Nakładka Danaco | **brak** — nakładki `bin/awk` w katalogu programów Danaco nie ma, `awk` jest programem systemowym; działa w każdej sesji bez `sciezki.sh` |
| Wpis w rejestrze | `/danaco/programy/katalog/rejestr/dane.json`, `"polecenie": "awk"`, dział **`dane`** |
| Wywołanie z rejestru | `awk -F';' 'NR>1 {suma[$2]+=$4} END {for (k in suma) printf "%s\t%.2f\n", k, suma[k]}' sprzedaz.csv \| sort -t$'\t' -k2,2nr` |
| Próba z rejestru | `echo 'a 2 3' \| awk '{print $2+$3}' \| grep -qx 5` → **przechodzi** (wypisuje `5`) |
| Locale | `LANG=pl_PL.UTF-8` — wpływa na `toupper`/`tolower` (działa na `ą ż ź`), na separator tysięcy w `%'d` i na `--use-lc-numeric` (sekcja 8) |

Wywołanie z rejestru, uruchomione na danych testowych z separatorem `;`, dało trzy klucze
posortowane malejąco po kwocie: `Jablka 800.00`, `Gruszki 252.00`, `Sliwki 229.50`. To wzorcowy
łańcuch: `awk` grupuje i sumuje, `sort` po stronie powłoki układa wynik (kolejność `for (k in tab)`
w `awk` jest nieokreślona, przepis 7).

`awk` czyta i pisze zwykłe strumienie (stdout, pliki), nie ma efektów ubocznych poza tym, co jawnie
zapisze — jest bezpiecznym filtrem w potoku wewnątrz skryptów bash. Bramka jakości (`bramka`) go
**nie dotyczy**: to narzędzie danych, nie projekt kodu — nie ma tu diffu do przetestowania ani
pokrycia do zmierzenia.

## 3. Pliki tymczasowe i cache

`awk` sam nie zakłada cache ani plików tymczasowych — czyta wejście i pisze na stdout albo do
plików, które wskażesz. Zasady dotyczą więc tego, gdzie kierujesz jego wejście i wyjście:

- **Wyniki, dane pośrednie i pliki próbne** — w `$TMPDIR` (`/danaco/cache/konta/<konto>/tmp`) albo w
  katalogu projektu, **nigdy** w `~` (katalog domowy jest zamknięty do zapisu, zob. instrukcja serwera w `/danaco`).
  Zapis wyniku `awk > ~/wynik.txt` skończy się `Permission denied`.
- **`$TMPDIR` jest czyszczony** — pliki nieużywane od 2 dni usuwa `systemd-tmpfiles`; dane, które mają
  przetrwać, zapisuj w katalogu projektu.
- **`sort` w potoku** (typowy partner `awk`, przepis 7) trzyma własne pliki tymczasowe w `$TMPDIR` —
  przy sortowaniu bardzo dużych wyników upewnij się, że `$TMPDIR` ma miejsce.
- **Przekierowanie do pliku wewnątrz programu** (`print > "plik"`, `print >> "plik"`) też podlega tym
  regułom — kieruj takie zapisy do `$TMPDIR` lub katalogu projektu, nie do `~`.

## 4. Przegląd składni i opcji

Struktura programu: `wzorzec { akcja }`. Wzorzec bez akcji drukuje pasujące rekordy; akcja bez
wzorca wykonuje się dla każdego rekordu. Uruchomienie: `awk 'PROGRAM' plik…` albo `awk -f skrypt.awk
plik…`, w potoku `… | awk 'PROGRAM'`.

| Opcja / element | Do czego |
|---|---|
| `-F sep` | separator pól WEJŚCIOWYCH (domyślnie: ciąg białych znaków); `-F,` `-F';'` `-F'\t'` |
| `-v zm=wartość` | przekazanie zmiennej z powłoki do programu (bezpieczniejsze niż interpolacja, przepis 8) |
| `--csv` (gawk 5) | tryb CSV zgodny z RFC — pola w cudzysłowach z przecinkami rozbijane poprawnie, cudzysłowy zdejmowane (przepis 21) |
| `--use-lc-numeric` | uwzględnij locale w formatowaniu liczb (przecinek dziesiętny, sekcja 8) |
| `$0`, `$1`…`$N` | cały rekord / N-te pole; `$NF` to zawsze ostatnie pole |
| `NF` | liczba pól w BIEŻĄCYM rekordzie |
| `NR` / `FNR` | numer rekordu od początku całego wejścia / od początku bieżącego pliku (różnica przy wielu plikach, przepis 16) |
| `FS` / `OFS` | separator pól wejściowych / WYJŚCIOWYCH (`OFS` działa dopiero po przebudowie `$0`, przepis 9) |
| `RS` / `ORS` | separator REKORDÓW wejściowych / wyjściowych; `RS=""` = tryb akapitowy (przepis 17) |
| `FILENAME` | nazwa aktualnie czytanego pliku |
| `BEGIN { }` / `END { }` | akcja RAZ przed pierwszym / po ostatnim rekordzie |
| `/regex/ { }` | akcja tylko dla rekordów pasujących do wyrażenia regularnego (ERE) |
| `tab[klucz]` | tablica asocjacyjna — podstawa grupowania/zliczania; `klucz in tab` sprawdza obecność |
| `for (k in tab)` | iteracja po kluczach — kolejność NIEOKREŚLONA (sortuj jawnie, przepis 7) |
| Funkcje łańcuchowe | `length(s)`, `substr(s,p,n)`, `index(s,t)`, `split(s,tab,sep)`, `sub`/`gsub`, `match(s,re)` (ustawia `RSTART`/`RLENGTH`), `toupper`/`tolower`, `sprintf` |
| Funkcje gawk | `gensub(re,zam,h,s)` (podmiana z grupami `\1`), `asort`/`asorti`, `strftime`/`mktime`/`systime`, `patsplit`, `typeof` |
| Wyjście | `print a, b` (łączy przez `OFS`), `printf fmt, …` (formatowanie w stylu C: `%d`, `%.2f`, `%-10s`, `%'d`) |
| `FPAT` (gawk) | opis, jak WYGLĄDA pole, zamiast jak wygląda separator — poprawne CSV z cudzysłowami (przepis 20) |
| `FIELDWIDTHS` (gawk) | pola o STAŁEJ szerokości znaków, bez separatora (przepis 19) |
| `PROCINFO` (gawk) | tablica środowiska: `PROCINFO["version"]`, `PROCINFO["sorted_in"]` steruje kolejnością `for..in` (przepis 23) |

## 5. Przepisy krok po kroku (sprawdzone 29.09.2026)

Dane testowe (utwórz w `$TMPDIR`, np. `P="$TMPDIR/awk-proba"; mkdir -p "$P"; cd "$P"`):
`sprzedaz.csv` z nagłówkiem `produkt,region,ilosc,cena` i sześcioma wierszami danych,
`log.txt` z liniami `DATA GODZINA POZIOM treść` (poziomy INFO/WARN/ERROR),
`ceny.csv` (`produkt,cena`) i `zamowienia.csv` (`produkt,ilosc`) do złączeń,
`akapity.txt` z blokami rozdzielonymi pustą linią (przepis 17) oraz `cudz2.csv` — CSV z polami w
cudzysłowach zawierających przecinki (przepis 21).

### Przepis 1. Wybór pola z CSV z pominięciem nagłówka

```bash
awk -F, 'NR>1 {print $2}' sprzedaz.csv
```

`-F,` ustawia przecinek jako separator pól, a `NR>1` pomija pierwszy wiersz (nagłówek) — to
najczęstszy wzorzec przy CSV. Na danych testowych druga kolumna (`region`) daje `Poludnie`,
`Poludnie`, `Polnoc`, … — po jednej wartości na wiersz danych. Gdy chcesz kilka pól obok siebie,
podaj je po przecinku: `print $1, $2` (łączy je `OFS`, domyślnie spacją). To odpowiednik `cut -d,
-f2`, ale `awk` dodatkowo zna numer i liczbę pól, więc łatwo tu dołożyć warunek albo obliczenie.

### Przepis 2. `NR`, `NF` i `$NF` — numer i liczba pól niezależnie od formatu

```bash
awk '{print NR": NF="NF" last="$NF}' log.txt
```

`NR` to numer rekordu, `NF` to liczba pól w bieżącej linii, a `$NF` to zawsze ostatnie pole — bez
twardego kodowania numeru kolumny. Na `log.txt` linie mają różną długość: pierwsza dała `1: NF=5
last=uslugi`, druga `2: NF=7 last=nieudane`, trzecia `3: NF=8 last=s`. Ta odporność na nierówną
liczbę pól jest kluczowa przy logach, gdzie treść komunikatu ma zmienną liczbę słów. `cut` (stała
pozycja) tego nie potrafi — musiałby znać z góry numer ostatniej kolumny.

### Przepis 3. Filtrowanie warunkiem na polu

```bash
awk -F, 'NR>1 && $3>100 {print $1, $2, $3}' sprzedaz.csv
```

Wzorzec to wyrażenie logiczne: rekord przechodzi, gdy nie jest nagłówkiem (`NR>1`) **i** trzecia
kolumna (ilość) przekracza 100. Na danych testowych zostały dwa wiersze: `Jablka Poludnie 120` i
`Jablka Polnoc 200`. To więcej niż `grep`: filtr operuje na konkretnym polu jako liczbie, a nie na
całej linii jako tekście. Warunki można łączyć (`&&`, `||`, `!`) i porównywać pola z polami
(`$3>$4`).

### Przepis 4. Suma kolumny (agregacja liczbowa)

```bash
awk -F, 'NR>1 {s+=$3} END {print "suma ilosci:", s}' sprzedaz.csv
```

Zmienna `s` startuje od zera (w `awk` nie trzeba jej deklarować), rośnie o wartość trzeciej kolumny
w każdym wierszu danych, a `END` wypisuje wynik po ostatnim rekordzie: `suma ilosci: 535`. To
operacja, której `grep`/`sed`/`cut` w ogóle nie oferują — `awk` jest jedynym narzędziem z tego
zestawu, które sumuje. Zmienna liczbowa i tekstowa to w `awk` to samo pole — kontekst rozstrzyga o
typie.

### Przepis 5. Suma iloczynu dwóch pól (wartość = ilość × cena)

```bash
awk -F, 'NR>1 {s+=$3*$4} END {printf "wartosc razem: %.2f\n", s}' sprzedaz.csv
```

Dla każdego wiersza liczony jest iloczyn ilości (`$3`) i ceny (`$4`), a suma wypisywana z dwoma
miejscami po przecinku przez `printf`: `wartosc razem: 1692.50`. `printf` daje kontrolę nad formatem
liczby (`%.2f`), której `print` nie ma — `print` pokazałby np. `1692.5`. To wzorzec faktury/raportu:
policz wartość pozycji i zsumuj. Uwaga: `awk` używa kropki dziesiętnej niezależnie od locale, chyba
że włączysz `--use-lc-numeric` (sekcja 8).

### Przepis 6. Średnia z licznikiem

```bash
awk -F, 'NR>1 {s+=$4; n++} END {printf "srednia cena: %.2f (n=%d)\n", s/n, n}' sprzedaz.csv
```

Obok sumy (`s`) prowadzony jest licznik wierszy (`n++`), a `END` dzieli jedno przez drugie:
`srednia cena: 3.50 (n=6)`. Licznik `n` jest niezależny od `NR`, bo `NR` liczyłby też nagłówek —
`n++` w akcji `NR>1` liczy tylko wiersze danych. Zawsze pilnuj, by mianownik nie był zerem (pusty
plik → dzielenie przez zero, sekcja 8). Ten sam wzorzec liczy min/max: `if($4>max)max=$4`.

### Przepis 7. Grupowanie po kluczu — odpowiednik `GROUP BY`

```bash
awk -F, 'NR>1 {szt[$1]+=$3; wart[$1]+=$3*$4}
         END {for (p in szt) printf "%-8s szt=%d wartosc=%.2f\n", p, szt[p], wart[p]}' sprzedaz.csv | sort
```

Tablica asocjacyjna indeksowana produktem (`$1`) kumuluje ilość i wartość w jednym przebiegu pliku —
to serce `awk`. Wynik (po `sort`): `Gruszki szt=140 wartosc=588.00`, `Jablka szt=350
wartosc=875.00`, `Sliwki szt=45 wartosc=229.50`. `| sort` jest konieczny, bo kolejność `for (p in
szt)` jest **nieokreślona**; gdy kolejność ma znaczenie, sortuj jawnie po stronie powłoki albo
`asorti()`/`PROCINFO["sorted_in"]` w programie (przepis 23). To zastępuje `GROUP BY … SUM()` bez bazy
danych.

### Przepis 8. `-v` — przekazanie zmiennej z powłoki

```bash
awk -v vat=1.23 -F, 'NR>1 {printf "%-8s brutto=%.2f\n", $1, $3*$4*vat}' sprzedaz.csv
```

`-v vat=1.23` wstrzykuje wartość jako zmienną `awk`, nie jako fragment kodu — dla pierwszych wierszy:
`Jablka brutto=369.00`, `Gruszki brutto=309.96`, `Jablka brutto=615.00`. To bezpieczniejsze niż
sklejanie stringu z programem (`awk "…$zmienna…"`), gdzie wartość ze spacją albo cudzysłowem złamałaby
składnię lub pozwoliła wstrzyknąć kod. Zmienne `-v` są widoczne już w `BEGIN`. Do przekazania daty,
kursu, progu z bash zawsze używaj `-v`.

### Przepis 9. Pułapka: `OFS` działa dopiero po przebudowie `$0`

```bash
echo "a b c" | awk 'BEGIN{OFS="|"}{print}'        # a b c   ← OFS BEZ EFEKTU
echo "a b c" | awk 'BEGIN{OFS="|"}{$1=$1; print}' # a|b|c   ← przypisanie wymusza przebudowę
```

To jeden z najczęściej mylonych mechanizmów: `OFS` zmienia separator używany, gdy `awk`
**przebudowuje** `$0` z pól — a przebudowa następuje TYLKO po przypisaniu do jakiegoś `$N` albo po
zmianie `NF`, nigdy automatycznie. Samo `OFS="|"` i zwykły `print` wypisuje nietknięty `$0` ze
starym separatorem. Idiom `$1=$1` (przypisanie pola do siebie) to standardowy sposób wymuszenia
przebudowy bez zmiany treści — używa się go np. przy zmianie separatora (przepis 22).

### Przepis 10. `printf` — sformatowana tabela

```bash
awk -F, 'NR>1 {printf "%-8s %6.2f\n", $1, $4}' sprzedaz.csv
```

`printf` formatuje w stylu C: `%-8s` to tekst wyrównany do lewej w polu 8 znaków, `%6.2f` to liczba w
polu 6 znaków z dwoma miejscami po przecinku. Wynik to równe kolumny: `Jablka     2.50`, `Gruszki
   4.20`, … — gotowe do czytania przez człowieka. W przeciwieństwie do `print`, `printf` nie dodaje
`\n` sam — trzeba go dopisać. To narzędzie do raportów wyrównanych w kolumnach i do liczb o stałej
precyzji.

### Przepis 11. `gsub` i `sub` — podmiana w rekordzie

```bash
echo "199,00 zl" | awk '{gsub(/,/, "."); print}'     # 199.00 zl  (wszystkie wystąpienia)
echo "a-b-c-d"    | awk '{n=sub(/-/, ":"); print n, $0}'  # 1 a:b-c-d  (tylko pierwsze)
```

`gsub(re, zam)` zamienia WSZYSTKIE dopasowania w `$0` (tu przecinek na kropkę — normalizacja
separatora dziesiętnego przed liczeniem), `sub` tylko pierwsze i zwraca liczbę podmian (tu `1`).
Obie działają domyślnie na `$0`, ale można wskazać cel: `gsub(/,/, ".", $3)`. To odpowiednik `sed
s///g` wewnątrz programu kolumnowego — przydatny, gdy podmiana jest krokiem przed obliczeniem, bo
`awk` traktuje `199,00` jako tekst, dopóki przecinek nie stanie się kropką.

### Przepis 12. `match` z `RSTART`/`RLENGTH` — wyciągnięcie wzorca

```bash
echo "zamowienie ZK-2026-0912 gotowe" | awk '{if (match($0, /ZK-[0-9]{4}-[0-9]{4}/)) print substr($0, RSTART, RLENGTH)}'
```

`match(s, re)` zwraca pozycję dopasowania i ustawia zmienne `RSTART` (początek) oraz `RLENGTH`
(długość), którymi `substr` wycina sam wzorzec: `ZK-2026-0912`. To sposób na wyłuskanie identyfikatora
o znanym kształcie ze środka linii, bez znajomości numeru pola. Gdy dopasowania nie ma, `match` zwraca
0 i `RSTART=0` — dlatego wynik jest w `if`. W gawk alternatywą jest `patsplit` (wszystkie dopasowania
do tablicy) albo `gensub` z grupami (przepis 22).

### Przepis 13. `split`, `substr`, `length` — operacje na łańcuchach

```bash
awk 'BEGIN{n=split("5.3.2", v, "."); print "czesci="n" major="v[1]; s="Danaco-Group"; print substr(s,1,6), length(s)}'
```

`split("5.3.2", v, ".")` rozbija łańcuch na tablicę `v` po kropce i zwraca liczbę części — wynik
`czesci=3 major=5`, więc `v[1]=5`, `v[2]=3`, `v[3]=2` (np. rozbicie wersji na major/minor/patch).
`substr(s,1,6)` bierze sześć pierwszych znaków (`Danaco`), a `length(s)` liczy znaki (`12`). To
odpowiedniki `${s:0:6}`/`${#s}` z bash, ale wewnątrz jednego programu operującego na całym pliku.
`split` przydaje się do rozbicia pojedynczego pola na pod-elementy.

### Przepis 14. Zliczanie wystąpień po kluczu

```bash
awk '{lvl[$3]++} END {for (l in lvl) print l, lvl[l]}' log.txt | sort
```

Tablica indeksowana wartością trzeciego pola (poziom logu) inkrementuje licznik przy każdym
wystąpieniu — wynik (po `sort`): `ERROR 3`, `INFO 2`, `WARN 1`. To najkrótszy sposób na „histogram”
wartości kolumny, odpowiednik `cut -f3 | sort | uniq -c`, ale w jednym przebiegu i bez trzech
procesów. Klucz może być złożony z wielu pól (`lvl[$3" "$4]++`). Wynik zwykle warto posortować
malejąco: `| sort -k2,2nr`.

### Przepis 15. Unikalne wiersze z zachowaniem kolejności

```bash
printf 'b\na\nb\nc\na\n' | awk '!seen[$0]++'
```

Klasyczny idiom: `seen[$0]++` zwraca dotychczasową liczbę wystąpień (0 przy pierwszym), a `!` czyni
warunek prawdziwym tylko za pierwszym razem — wtedy rekord jest drukowany (akcja domyślna). Wynik
zachowuje ORYGINALNĄ kolejność pierwszych wystąpień: `b`, `a`, `c` — czego `sort -u` nie daje (ono
sortuje). Używaj, gdy kolejność ma znaczenie (np. lista plików w kolejności odkrycia). Deduplikacja
po jednym polu: `!seen[$1]++`.

### Przepis 16. `NR==FNR` — złączenie dwóch plików (lookup)

```bash
awk -F, 'NR==FNR {cena[$1]=$2; next}
         {printf "%-8s %d x %.2f = %.2f\n", $1, $2, cena[$1], $2*cena[$1]}' ceny.csv zamowienia.csv
```

`NR==FNR` jest prawdziwe tylko dla pierwszego pliku (`NR` liczy globalnie, `FNR` restartuje się przy
każdym pliku) — tam budowany jest słownik `cena[produkt]=cena`, `next` przerywa dalsze reguły. Dla
drugiego pliku (zamówienia) `awk` sięga do słownika i liczy wartość: `Jablka 10 x 2.50 = 25.00`,
`Sliwki 4 x 5.10 = 20.40`, `Gruszki 7 x 4.20 = 29.40`, `Jablka 3 x 2.50 = 7.50`. To odpowiednik
`JOIN` po kluczu — wczytaj mniejszy plik do pamięci, dopasuj większy. Dla dużych, posortowanych
plików rozważ `join` (osobne narzędzie).

### Przepis 17. `RS=""` — tryb akapitowy

```bash
awk 'BEGIN{RS=""; FS="\n"} {print "AKAPIT", NR, "linii="NF}' akapity.txt
```

Pusty `RS` włącza tryb akapitowy: rekordem staje się blok tekstu oddzielony pustą linią, a `FS="\n"`
czyni każdą linię wewnątrz bloku osobnym polem. Na pliku z trzema blokami wynik to `AKAPIT 1
linii=2`, `AKAPIT 2 linii=1`, `AKAPIT 3 linii=3`. Przydatne do plików pogrupowanych pustymi liniami:
wpisy konfiguracji, bloki `systemd`, rekordy adresowe. `NF` daje liczbę linii w akapicie, a `$1` jego
pierwszą linię.

### Przepis 18. `getline` — wczytanie z polecenia i z pliku

```bash
awk 'BEGIN{"date +%Y" | getline rok; print "rok:", rok}'                       # rok: 2026
awk 'BEGIN{while ((getline linia < "ceny.csv") > 0) n++; print "linii:", n}'   # linii: 3
```

`getline` czyta poza głównym cyklem: `"polecenie" | getline zm` bierze wyjście komendy powłoki (tu
bieżący rok z `date`), a `getline zm < "plik"` czyta plik linia po linii, zwracając 1 przy
powodzeniu, 0 na końcu i −1 przy błędzie. Drugi wariant zliczył trzy linie `ceny.csv`. `getline` jest
potężny, ale zmienia `NR`/`$0` w zależności od formy — używaj świadomie, sprawdzając kod powrotu.
Częsty przypadek: wczytać nagłówek/konfigurację przed głównym przetwarzaniem.

### Przepis 19. `FIELDWIDTHS` — pola o stałej szerokości (gawk)

```bash
printf 'JAB  0120250\nGRU  0060420\n' | awk 'BEGIN{FIELDWIDTHS="3 2 4 3"}{print "kod="$1" il="$3" cena="$4}'
```

Gdy dane nie mają separatora, lecz stałe szerokości kolumn (raporty mainframe, wyciągi bankowe stałej
długości), `FIELDWIDTHS` opisuje szerokość każdego pola w znakach. Dla `JAB  0120250` z szerokościami
`3 2 4 3` gawk wyciął `kod=JAB`, `il=0120`, `cena=250` (drugie pole to dwa znaki odstępu, pominięte
w wydruku). To rozszerzenie gawk — `mawk` i POSIX awk go nie mają. Alternatywa dla plików o stałym
formacie, gdzie `-F` nie zadziała.

### Przepis 20. `FPAT` — poprawne CSV z przecinkami w cudzysłowach (gawk)

```bash
printf 'Kowalski,"Warszawa, ul. Prosta 1",500\n' | awk -F, '{print "NF="NF" pole2="$2}'
printf 'Kowalski,"Warszawa, ul. Prosta 1",500\n' | awk 'BEGIN{FPAT="([^,]*)|(\"[^\"]*\")"}{print "NF="NF" pole2="$2}'
```

Zwykłe `-F,` policzyło przecinek WEWNĄTRZ cudzysłowu jako separator — wyszło błędne `NF=4`, `pole2=
"Warszawa` (ucięte). `FPAT` opisuje, jak WYGLĄDA pole (ciąg bez przecinka albo ciąg w cudzysłowach),
i dało poprawne `NF=3`, `pole2="Warszawa, ul. Prosta 1"` (z cudzysłowami). To rozszerzenie gawk.
Uwaga: `FPAT` zostawia cudzysłowy w wartości — jeśli mają zniknąć, użyj trybu `--csv` (przepis 21)
albo dla naprawdę złożonych CSV sięgnij po `qsv`/Python `csv`.

### Przepis 21. Tryb `--csv` (gawk 5) — pełne CSV ze zdejmowaniem cudzysłowów

```bash
awk --csv 'NR>1 {s+=$3} END {printf "suma: %.2f\n", s}' cudz2.csv
```

`--csv` (gawk 5.x) włącza parser CSV zgodny z regułami RFC: poprawnie obsługuje przecinki i znaki
nowej linii wewnątrz cudzysłowów oraz **zdejmuje** otaczające cudzysłowy z wartości. Na pliku z polami
typu `"Sok, jablkowy","promocja, -10%",12.50` zsumował trzecią kolumnę: `suma: 15.70`, a `$1` zwrócił
czyste `Sok, jablkowy` bez cudzysłowów (inaczej niż `FPAT`, który je zostawia). To najprostszy
poprawny sposób na typowy CSV w gawk. Dla walidacji, statystyk i złączeń na dużych CSV i tak lepszy
jest dedykowany `qsv`.

### Przepis 22. `gensub` — podmiana z grupami wstecznymi (gawk)

```bash
echo "2026-09-29" | awk '{print gensub(/([0-9]+)-([0-9]+)-([0-9]+)/, "\\3.\\2.\\1", "g")}'
```

`gensub(re, zam, h, [cel])` zwraca WYNIK podmiany (nie modyfikuje `$0`, w odróżnieniu od `gsub`) i
pozwala odwołać się do grup przez `\1`, `\2`, … — tu zamiana daty ISO `2026-09-29` na format dzienny
`29.09.2026`. Trzeci argument `"g"` oznacza wszystkie wystąpienia (albo numer konkretnego). To
rozszerzenie gawk — w `mawk` wywołanie kończy się błędem `function gensub never defined` (sekcja 7).
Nieoceniony do przeformatowania pól z użyciem fragmentów oryginału.

### Przepis 23. Sterowana kolejność iteracji — `asorti` i `PROCINFO["sorted_in"]` (gawk)

```bash
awk 'BEGIN{a["c"]=3;a["a"]=1;a["b"]=2; n=asorti(a,idx); for(i=1;i<=n;i++) print idx[i], a[idx[i]]}'
awk 'BEGIN{PROCINFO["sorted_in"]="@val_num_desc"; a["x"]=1;a["y"]=9;a["z"]=5; for(k in a) print k, a[k]}'
```

`asorti(a, idx)` tworzy tablicę `idx` z posortowanymi KLUCZAMI `a` — pierwszy program wypisał `a 1`,
`b 2`, `c 3` w kolejności alfabetycznej, bez `| sort`. Drugi ustawia `PROCINFO["sorted_in"]` na
`@val_num_desc`, przez co `for (k in a)` iteruje malejąco po WARTOŚCIACH: `y 9`, `z 5`, `x 1`. To dwa
gawk-owe sposoby na uporządkowanie tego, co normalnie ma kolejność nieokreśloną (przepis 7) — bez
zewnętrznego `sort`. Domyślnie `PROCINFO["sorted_in"]` jest nieustawione (kolejność nieokreślona),
`PROCINFO["version"]` zwrócił `5.3.2`.

### Przepis 24. `strftime`/`mktime` — obliczenia na czasie (gawk)

```bash
awk 'BEGIN{print strftime("%Y-%m-%d %H:%M", mktime("2026 09 29 08 00 00"))}'  # 2026-09-29 08:00
```

`mktime("RRRR MM DD gg mm ss")` zamienia rozłożoną datę na uniksowy znacznik czasu (sekundy od
epoki), a `strftime(fmt, ts)` formatuje znacznik z powrotem — round-trip dał `2026-09-29 08:00`.
Razem z `systime()` (bieżący czas) pozwalają liczyć różnice dat, wiek wpisów w logu, konwersje stref
w samym `awk`. To rozszerzenia gawk (POSIX awk i `mawk` ich nie mają). Do wyciągnięcia pól daty z
tekstu połącz z `split` albo `FIELDWIDTHS`.

### Przepis 25. Zmiana separatora CSV → TSV

```bash
awk -F, 'BEGIN{OFS="\t"} {$1=$1; print}' sprzedaz.csv
```

`-F,` czyta po przecinku, `OFS="\t"` ustawia tabulator na wyjściu, a `$1=$1` wymusza przebudowę `$0`
(bez tego `OFS` nie zadziała — przepis 9). Sprawdzenie przez `cat -A` pokazało `produkt^Iregion^Iilosc^Icena`
(`^I` to tabulator), więc konwersja przebiegła poprawnie. To najkrótszy sposób na zmianę separatora
całego pliku z zachowaniem pól. Analogicznie konwertuje się TSV → CSV (`-F'\t' … OFS=","`).

### Przepis 26. Tablica dwuwymiarowa (`SUBSEP`) — grupowanie po dwóch kluczach

```bash
awk -F, 'NR>1 {m[$1,$2]+=$3} END {for (k in m){split(k, p, SUBSEP); print p[1], p[2], m[k]}}' sprzedaz.csv | sort
```

Zapis `m[$1,$2]` to tablica „dwuwymiarowa”: `awk` skleja klucze zmienną `SUBSEP`, dając grupowanie po
parze (produkt, region). W `END` `split(k, p, SUBSEP)` rozdziela klucz z powrotem na składowe — wynik
(po `sort`): m.in. `Gruszki Polnoc 80`, `Jablka Poludnie 120`, `Jablka Wschod 30`. To `GROUP BY dwie
kolumny` bez konkatenacji ręcznej. Alternatywnie klucz można budować jawnie (`m[$1"|"$2]`), ale
`SUBSEP` jest bezpieczniejszy, bo używa znaku niewystępującego w danych.

### Przepis 27. Pułapka: porównanie liczbowe kontra tekstowe

```bash
printf '10 9\n' | awk '{print ($1 > $2 ? "10>9 PRAWDA" : "falsz")}'          # 10>9 PRAWDA
printf '10 9\n' | awk '{print ($1"" > $2"" ? "prawda" : "\"10\"<\"9\"")}'      # "10"<"9"
```

Pola wczytane z wejścia mają typ „strnum”: gdy oba WYGLĄDAJĄ jak liczby, `awk` porównuje je
NUMERYCZNIE — stąd `10 > 9` jest prawdą. Ale gdy wymusisz kontekst tekstowy (konkatenacja `$1""`),
porównanie staje się LEKSYKOGRAFICZNE i `"10" < "9"` (bo znak `1` < `9`). Realna pułapka: pole z
przypadkowym nie-liczbowym znakiem (spacja, jednostka, pusty ciąg) cicho przechodzi na porównanie
tekstowe bez ostrzeżenia. Gdy dane mogą być „brudne”, wymuszaj liczbę jawnie: `$1+0 > $2+0`.

### Przepis 28. Raport z nagłówkiem i stopką (`BEGIN` + `END`)

```bash
awk -F, 'BEGIN{print "=== RAPORT ==="} NR>1 {s+=$3*$4; n++} END{printf "pozycji: %d\nwartosc: %.2f\n", n, s}' sprzedaz.csv
```

`BEGIN` wypisuje nagłówek przed jakimkolwiek rekordem, ciało programu agreguje, a `END` drukuje
podsumowanie po ostatnim wierszu — wynik: `=== RAPORT ===`, `pozycji: 6`, `wartosc: 1692.50`. Cały
raport (tytuł, przetwarzanie, sumy) powstaje w jednym wywołaniu, bez łączenia `echo` + `awk` +
`tail`. To typowy szkielet zestawienia: `BEGIN` na tytuł/nagłówki kolumn, ciało na dane, `END` na
sumy i liczniki.

## 6. Integracja z innymi programami serwera

| Program | Rola i przykład |
|---|---|
| `rg` / `grep` | `rg` filtruje linie, `awk` liczy: `rg 'ERROR' log.txt \| awk '{c++} END{print c}'` — gdy potrzebna agregacja ponad samo dopasowanie |
| `sed` | prosta zamiana tekstu (`echo 199,00 \| sed 's/,/./'` → `199.00`); `awk`, gdy zamiana zależy od pola/warunku/liczby |
| `cut` | `cut -d, -f1,3 sprzedaz.csv` wycina kolumny bez liczenia; szybszy przy trywialnej ekstrakcji z dużego pliku (sekcja 7) |
| `sort` | `awk … \| sort -t$'\t' -k2,2nr` — `awk` grupuje, `sort` porządkuje (kolejność `for..in` jest nieokreślona) |
| `jq` (1.8.1) | dane JSON → `jq`; `awk` nie parsuje drzewa. Odwrotnie: `jq -r '…' \| awk` gdy z JSON wychodzi tekst kolumnowy do policzenia |
| `qsv` (23.0.1) | CSV z cudzysłowami, walidacja, `qsv stats`/`select`/`join`; `awk` do prostego CSV i logiki, `qsv` do zgodności z RFC i statystyk |
| `python` | logika wielopoziomowa, obsługa błędów, struktury — gdy program `awk` przekracza kilkanaście linii |

`bramka` (bramka jakości) **nie dotyczy** `awk`: to narzędzie danych, nie projekt kodu — nie ma tu
diffu do sprawdzenia ani pokrycia do zmierzenia. Weryfikacja wyniku należy do Ciebie: dla sum i
agregacji porównaj rząd wielkości z liczbą rekordów źródła (`wc -l`) — suma zerowa albo pusta tablica
przy pewności, że dane są, to zwykle zły `-F` (sprawdź `NF` pierwszej linii) albo pomylony numer
pola, nie faktyczny brak danych.

## 7. Wydajność

Pomiar na pliku 1 000 000 wierszy / 23 MB (`produkt,region,ilosc,cena`), locale pl_PL.UTF-8:

| Operacja | Czas |
|---|---|
| `gawk -F, '{s+=$3} END{print s}'` (suma jednej kolumny, dwa przebiegi) | 0,42–0,49 s |
| `mawk -F, '{s+=$3} END{print s}'` (to samo w mawk) | 0,15 s |
| `cut -d, -f3 … \| gawk '{s+=$1}'` (wstępne przycięcie) | 0,22 s |
| grupowanie `w[$2]+=$4` po regionie + `sort` | 0,55 s |

Wnioski praktyczne:

- **`awk` jest liniowy** względem rozmiaru danych i szybki — grupowanie miliona wierszy zajęło pół
  sekundy. Dla typowych rozmiarów zadań agenta wydajność nie jest wąskim gardłem.
- **`mawk` jest ~2,8× szybszy** na prostych sumach (0,15 s vs 0,42 s), bo dzieli pola prościej i nie
  niesie rozszerzeń gawk. Gdy zadanie to czysta arytmetyka bez `gensub`/`FPAT`/`strftime`/`asort`,
  a plik jest ogromny, `mawk` bywa opłacalny — kosztem przenośności skryptu.
- **`awk` dzieli WSZYSTKIE pola każdej linii**, nawet gdy używasz jednego. Wstępne przycięcie przez
  `cut` przed `awk` (0,22 s) było szybsze niż `gawk` liczący prosto z pliku (0,42–0,49 s) — różnica
  mała w liczbach bezwzględnych, ale realna przy bardzo dużych plikach i prostej ekstrakcji.
- Przy złożonej logice (kilka pól, warunki, agregacja) czytelność jednego programu `awk` przeważa nad
  tą różnicą — nie optymalizuj przedwcześnie.

## 8. Typowe błędy: objaw → przyczyna → naprawa

| Objaw | Przyczyna | Naprawa |
|---|---|---|
| `awk: linia poleceń:1: … niespodziewany znak nowego wiersza lub końca łańcucha` | niezamknięta klamra/nawias/cudzysłów w programie | dokończ blok (`{print $1}`); sprawdź parowanie `{ }` i `( )` |
| `awk: fatalny błąd: nie można otworzyć pliku 'X' do czytania: Nie ma takiego pliku` | zła ścieżka albo argument wzięty za nazwę pliku | sprawdź ścieżkę; program w apostrofach, nazwa pliku po nim |
| `awk: … error: próba dzielenia przez zero` | dzielenie przy zerowym mianowniku (np. `s/n`, gdy `n==0`) | zabezpiecz: `END{if(n) print s/n; else print "brak danych"}` |
| `OFS` ustawiony, a separator na wyjściu bez zmian | brak przebudowy `$0` | dodaj `$1=$1` albo zmień dowolne pole/`NF` (przepis 9) |
| kolumny „przesunięte”, `$2` ucięte na CSV | `-F,` na CSV z przecinkami w cudzysłowach | `--csv` albo `FPAT` (przepisy 20–21); dla złożonych CSV `qsv` |
| suma = 0 albo pusta tablica mimo danych | zły separator (`-F`) — pola nie tam, gdzie myślisz | sprawdź `awk -F… 'NR==1{print NF}'`; policz pola pierwszej linii |
| liczby porównują się „dziwnie” (`"10" < "9"`) | wymuszony kontekst tekstowy (strnum → string) | wymuś liczbę: `$1+0`; nie konkatenuj pól przed porównaniem (przepis 27) |
| kolejność wyniku `for (k in tab)` losowa | kolejność iteracji tablicy jest nieokreślona | `| sort`, albo `asorti`/`PROCINFO["sorted_in"]` w gawk (przepis 23) |
| `mawk: function gensub never defined` (i podobne) | skrypt używa rozszerzeń gawk pod `mawk` | uruchom `gawk` jawnie, albo przepisz bez rozszerzeń |
| `%.2f` daje kropkę, a chcesz przecinka (locale) | gawk domyślnie ignoruje `LC_NUMERIC` | `awk --use-lc-numeric '…'` → `3,50` zamiast `3.50` (odwrotnie przy czytaniu liczb z przecinkiem) |
| `%'d` daje dziwny odstęp tysięcy | separatorem w pl_PL jest wąska spacja U+202F, nie zwykła | to poprawne dla locale; do stałego formatu ustaw `LC_NUMERIC=C` albo formatuj ręcznie |

## 9. Checklista

- [ ] Ustalony separator: `-F,`, `-F';'`, `-F'\t'` — i sprawdzone `NF` pierwszej linii, że pola są tam, gdzie trzeba.
- [ ] Nagłówek pominięty (`NR>1`), jeśli plik go ma.
- [ ] CSV z cudzysłowami → `--csv`/`FPAT`, nie gołe `-F,` (przepisy 20–21).
- [ ] Zmienne z powłoki przez `-v`, nie przez sklejanie stringu z programem (przepis 8).
- [ ] `OFS` zadziała tylko po przebudowie `$0` (`$1=$1`) — sprawdzone (przepis 9).
- [ ] Kolejność wyniku z `for..in` uporządkowana `| sort` albo w gawk (przepis 23), jeśli ma znaczenie.
- [ ] Mianownik dzielenia zabezpieczony przed zerem (pusty plik).
- [ ] Porównania liczbowe wymuszone `+0`, gdy dane mogą być „brudne”.
- [ ] Rozszerzenia gawk (`gensub`, `FPAT`, `asort`, `strftime`) — świadomie, wynik nie przeniesie się na `mawk`.
- [ ] Wynik zweryfikowany rzędem wielkości względem `wc -l` źródła.
- [ ] Pliki pośrednie i wynikowe w `$TMPDIR`/projekcie, nie w `~`.

## 10. Ścieżka nauki

1. **Model rekord/pole (15 min).** Przepisy 1–3: `-F`, `$1`/`$NF`, `NR`/`NF`, filtr warunkiem na
   polu. To 80% codziennych zastosowań.
2. **Liczenie.** Przepisy 4–6: suma, iloczyn, średnia, `printf` z formatem — to, czego `grep`/`sed`
   nie robią.
3. **Grupowanie.** Przepisy 7, 14, 26: tablice asocjacyjne jako `GROUP BY`, zliczanie, dwa klucze
   przez `SUBSEP`; pamiętaj o `| sort`.
4. **Łańcuchy i podmiany.** Przepisy 11–13, 15: `gsub`/`sub`, `match`, `split`/`substr`/`length`,
   idiom `!seen[$0]++`.
5. **Wiele plików i wejść.** Przepisy 16–18: `NR==FNR` (złączenie), `RS=""` (akapity), `getline`.
6. **Rozszerzenia gawk.** Przepisy 19–24: `FIELDWIDTHS`, `FPAT`, `--csv`, `gensub`, `asorti`/
   `PROCINFO`, `strftime`/`mktime` — i świadomość, że to nie POSIX.
7. **Pułapki i formatowanie.** Przepisy 9, 27, 25, 28: `OFS`/przebudowa, liczba vs tekst, zmiana
   separatora, szkielet raportu `BEGIN`/`END`.

## 11. Licencja

GNU Awk (gawk): **GNU GPLv3+**. Wolne oprogramowanie, bez ograniczeń użycia komercyjnego czy
wewnętrznego, bez opłat licencyjnych. `mawk` (Thomas E. Dickey): **GNU GPLv2**. Oba są zwykłymi
programami systemowymi — brak modeli, brak komponentów o licencji niekomercyjnej, brak zależności
sieciowych.
