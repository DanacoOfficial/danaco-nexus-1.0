---
name: narzedzia-tekstu-pl
description: Cztery narzędzia do kontroli i analizy polskiego tekstu przed publikacją — cspell (pisownia PL/EN w plikach projektu ze słownikiem SGJP), typograf (twarde spacje po spójnikach, polskie cudzysłowy „”, wielokropek), fog-pl (wskaźnik mglistości FOG-PL — czy tekst jest zrozumiały) i python-tekst-pl (Morfeusz 2 — lematy i pełna odmiana, Słowosieć 4.2 — synonimy, hiperonimy, antonimy, definicje). Sięgaj po tę paczkę przy redakcji tekstów strony, reklam i treści marketingowych po polsku: korekta literówek, poprawna typografia przed składem, ocena zrozumiałości tekstu dla odbiorcy, odmiana nazwy firmy przez przypadki, dobór synonimów do nagłówka.
---

# narzedzia-tekstu-pl — cspell, typograf, fog-pl, python-tekst-pl

## 1. Do czego służy ta paczka i kiedy sięgać

Cztery narzędzia pokrywają razem pełny cykl kontroli tekstu polskiego przed publikacją — od
literówki, przez formę typograficzną, po ocenę, czy tekst w ogóle da się łatwo przeczytać, oraz
wsparcie leksykalne przy redakcji:

- **`cspell`** — sprawdzanie pisowni w **plikach projektu** (Markdown, MDX, Astro, TSX, HTML, zwykły
  tekst) jednocześnie po polsku i angielsku, ze słownikiem SGJP z pełną odmianą — nie tylko
  słownikiem słów podstawowych, więc rozpoznaje też odmienione formy.
- **`typograf`** — automatyczna korekta typograficzna: twarde spacje po jednoliterowych spójnikach i
  przyimkach (zapobiega „sierotkom” na końcu wiersza), prawidłowe polskie cudzysłowy „tak” zamiast
  prostych `"tak"`, wielokropek jako jeden znak `…`, spacje przy liczbach i jednostkach.
- **`fog-pl`** — liczbowy **wskaźnik mglistości** tekstu polskiego (długość zdań + odsetek słów
  4+ sylabowych) — obiektywna miara, czy tekst jest łatwy czy trudny do zrozumienia, z listą
  konkretnych trudnych słów do ewentualnego uproszczenia.
- **`python-tekst-pl`** — środowisko Pythona z **Morfeuszem 2** (analiza i generowanie form
  fleksyjnych wg SGJP — Słownika Gramatycznego Języka Polskiego) i **Słowosiecią 4.2** (polski
  WordNet: synonimy, hiperonimy, antonimy, definicje) dostępnymi programowo przez `import`.

**Mocne strony**: wszystkie cztery działają lokalnie, bez sieci i bez opóźnień typowych dla
API-owych narzędzi językowych; `cspell` i `python-tekst-pl` mają dane oparte na uznanych źródłach
naukowych (SGJP, Słowosieć Politechniki Wrocławskiej), nie na heurystyce ad hoc.

**Kiedy NIE używać i czym zastąpić:**

- **Kontrola gramatyki i stylistyki zdania** (szyk, odmiana czasownika, interpunkcja zdaniowa) —
  `languagetool`/`languagetool-server` (osobny skill) sprawdza gramatykę i styl, nie tylko pisownię
  pojedynczych słów jak `cspell`.
- **Sprawdzanie pisowni pojedynczego słowa interaktywnie w terminalu** — `hunspell` (osobny skill,
  prostszy interfejs) do szybkiego sprawdzenia, `cspell` do **plików projektu** wsadowo z
  konfiguracją per-projekt.
- **Generowanie treści od zera** (nie tylko korekta istniejącego tekstu) — skill `bielik` (lokalny
  model językowy po polsku).
- **Zgodność tekstu z przewodnikiem stylu marki** (ton, słownictwo zabronione/preferowane) —
  `vale` (osobny skill) sprawdza reguły stylu, nie pisownię ani mglistość.
- **Tłumaczenie tekstu na inny język** — poza zakresem tej paczki; Słowosieć w `python-tekst-pl`
  daje polskie synonimy/definicje, nie przekłady.

## 2. Uruchamianie na serwerze Nexusa

| Program | Polecenie | Wersja | Uwagi |
|---|---|---|---|
| `cspell` | `/danaco/programy/bin/cspell` | **10.3.5** | Node.js, pakiet `cspell` |
| `typograf` | `/danaco/programy/bin/typograf` | **6.2.1** | Node.js, pakiet `typograf-cli` |
| `fog-pl` | `/danaco/programy/bin/fog-pl` | oznaczenie `nlp-pl` w rejestrze | własne środowisko Python: `/danaco/programy/tresci/nlp-pl/srodowisko/bin/python` |
| `python-tekst-pl` | `/danaco/programy/bin/python-tekst-pl` | Morfeusz2 **1.99.15**, plWordNet **4.2** | Python środowiskowy: `python-tekst-pl -c "..."` albo ścieżka do skryptu `.py` |

`cspell` bez własnej konfiguracji w katalogu roboczym (brak `cspell.json`/`.cspell.json`/`cspell.
config.*` i brak jawnej flagi `-c`/`--config`) **automatycznie** korzysta z gotowej konfiguracji
polsko-angielskiej `/danaco/programy/tresci/cspell-pl/cspell.json` (import słownika `@cspell/
dict-pl_pl`) — potwierdzone wprost w komentarzu skryptu uruchamiającego. Obecność **jakiejkolwiek**
własnej konfiguracji w katalogu roboczym **wyłącza** ten automatyczny fallback (przepis 2).

## 3. Warunki pracy agenta (piaskownica)

Katalog roboczy zadania do zapisu, `/danaco/programy` (w tym słowniki i dane Morfeusza/Słowosieci)
do odczytu, `/usr`/`/etc` tylko do odczytu, sieć wyłącznie przez pośrednika 80/443 (żaden z czterech
programów jej nie potrzebuje — wszystkie dane językowe leżą lokalnie na dysku). Tylko CPU. Limity
`run_program`: 600 s domyślnie, 40 plików/1,5 GB wyników, **6000 znaków z wyjścia programu** — to
ma praktyczne znaczenie dla `cspell` przy dużych projektach z wieloma literówkami: przy setkach
zgłoszonych „unknown word” wyjście łatwo przekroczy limit; kieruj długie logi do pliku (`cspell lint
... > wyniki.txt`) i podsumowuj liczbę problemów (`grep -c "Unknown word" wyniki.txt`) zamiast
polegać na pełnym surowym wyjściu w odpowiedzi.

Wszystkie cztery programy są lekkie i szybkie (patrz czasy w sekcji 5, rzędu pojedynczych
milisekund do niecałej sekundy) — `nice`/`ionice`/`timeout` nie są potrzebne.

## 4. Przegląd opcji istotnych w praktyce

**`cspell lint [opcje] WZORZEC_PLIKÓW`** — `--no-progress` (bez paska postępu, czytelniejszy log w
skrypcie), `-c PLIK`/`--config PLIK` (jawna konfiguracja zamiast auto-wykrywania), podkomendy
pomocnicze: `cspell dictionaries` (lista załadowanych słowników), `cspell trace SŁOWO` (skąd
pochodzi/dlaczego dane słowo jest znane albo nie), `cspell suggestions SŁOWO` (propozycje poprawek).
Wzorzec plików w cudzysłowie z globami (`"src/**/*.{md,mdx,astro,tsx,html}"}`), żeby to `cspell`, nie
powłoka, rozwijał gwiazdki (inaczej powłoka rozwinie wzorzec przed uruchomieniem programu i program
dostanie tylko pliki pasujące w bieżącym katalogu, pomijając podkatalogi).

**`typograf -l JĘZYKI [--no-color] PLIK`** — `-l pl,en-US` (lista języków reguł typograficznych do
zastosowania — dokument może mieszać polskie i angielskie fragmenty), `--no-color` (czysty tekst bez
kodów ANSI, konieczne przy przekierowaniu do pliku), wynik na **stdout** (przekierowanie `>` do
nowego pliku, oryginał pozostaje nietknięty — `typograf` to filtr, nie edytor w miejscu).

**`fog-pl PLIK [--json]`** — bez `--json` zwraca jednowierszowe podsumowanie tekstowe, z `--json`
strukturę z polami `slowa`, `zdania`, `slow_na_zdanie`, `trudne_slowa_proc`, `fog_pl`, `poziom`,
`przyklady_trudnych`. Akceptuje `-` jako nazwę pliku do czytania ze **stdin** (potok z innego
polecenia zamiast zapisanego pliku).

**`python-tekst-pl -c "kod"` albo `python-tekst-pl skrypt.py`** — pełny interpreter z dograną
biblioteką `morfeusz2` (`Morfeusz()`, `.analyse(słowo)` zwraca listę interpretacji
`(początek, koniec, (forma, lemat, tag, encja, kwalifikatory))`, `.generate(lemat)` zwraca wszystkie
formy fleksyjne danego lematu) i `wn` (`wn.Wordnet('plwn')`, `.synsets(słowo)` zwraca listę synsetów
z metodami `.lemmas()`, `.definition()`, `.hypernyms()`, `.get_related('antonym')` i innymi
relacjami leksykalnymi Słowosieci).

## 5. Przepisy krok po kroku (przetestowane na ns341156)

Tekst próbny (`tekst.txt`, celowo bez części polskich znaków diakrytycznych, jak to się zdarza przy
szybkim wklejeniu z systemu obcinającego kodowanie — patrz pułapka w sekcji 6) z jedną prawdziwą
literówką „recyzja” zamiast „decyzja”. Serwer ns341156.

**1. Kontrola pisowni z domyślnym słownikiem polsko-angielskim (bez własnej konfiguracji)**
```
cspell lint --no-progress tekst.txt
```
Wynik próby: **3 zgłoszenia** — `Danaco` (nazwa własna, nieznana słownikowi — oczekiwane), `uslugi`
(brak polskiego znaku „ł” — „usługi” byłoby rozpoznane), `recyzja` (prawdziwa literówka, cel testu).
Log: `CSpell: Files checked: 1, Issues found: 3 in 1 file`. Kluczowa obserwacja: reszta tekstu,
mimo braku części diakrytyków w innych słowach, **nie** została zgłoszona — słownik `pl_PL` toleruje
niektóre formy, ale nie gwarantuje wychwycenia każdego brakującego znaku; nie traktuj czystego
przebiegu `cspell` jako dowodu poprawnych polskich znaków w całym tekście (patrz pułapka w sekcji 6).

**2. Własna konfiguracja w katalogu wyłącza automatyczny fallback pl,en (pułapka potwierdzona testem)**
```
echo '{"version":"0.2","language":"en","words":["Danaco"]}' > cspell.json
cspell lint --no-progress tekst.txt
```
Wynik próby: **22 zgłoszenia** zamiast 3 — z konfiguracją wymuszającą `"language": "en"` słownik
angielski nie rozpoznaje praktycznie żadnego polskiego słowa w tekście (nawet poprawnie napisanych
jak „oferuje”, „zespół”, „miesiąc”). To nie błąd narzędzia — to dokładnie udokumentowane zachowanie
wrappera: **obecność jakiegokolwiek pliku konfiguracyjnego cspell w katalogu roboczym całkowicie
zastępuje wbudowany fallback polsko-angielski**, nie dodaje się do niego. Jeśli projekt ma własną
konfigurację `cspell.json` z innych powodów (np. lista wykluczeń ścieżek), pamiętaj dopisać do niej
`"language": "pl,en"` i import słownika polskiego, inaczej stracisz kontrolę pisowni polskiej mimo
posiadania własnej konfiguracji.

**3. Diagnostyka pojedynczego słowa — skąd pochodzi jego znajomość/nieznajomość**
```
cspell trace uslugi
```
Wynik próby: tabela z jedną linią na każdy załadowany słownik (`pl-pl`, `en_us`, `aws`,
`companies`, `filetypes`, `cryptocurrencies`... — cała domyślna konfiguracja `cspell` ładuje sporo
słowników pomocniczych, nie tylko polski), każda oznaczona `-` (nierozpoznane w tym słowniku), i
podsumowanie `No matches found` — czyli słowo „uslugi” (bez „ł”) faktycznie nie istnieje w żadnym z
załadowanych słowników, w tym w `pl-pl`. Do porównania: `cspell trace usługi` (z poprawnym „ł”) na
tym samym słowie dałoby analogiczny wynik dla wszystkich słowników poza `pl-pl`, gdzie forma
poprawna zostałaby rozpoznana. Ta komenda to najszybszy sposób odróżnienia „to literówka” od „to
brakujący znak diakrytyczny” bez zgadywania metodą prób i błędów.

**4. Korekta typograficzna — cudzysłowy, wielokropek (bez zmiany oryginału)**
```
typograf -l pl,en-US --no-color tekst.txt > tekst_typograf.txt
```
Wynik próby: **0,024 s**. `diff` potwierdza dokładnie dwie zmiany: proste cudzysłowy `"cytat"` →
polskie `„cytat"`, oraz trzy kropki `...` → pojedynczy znak wielokropka `…`. Reszta tekstu
niezmieniona. `typograf` pisze na stdout — oryginalny plik pozostaje nietknięty, zawsze przekierowuj
wynik do nowego pliku (nadpisanie oryginału tym samym poleceniem `> tekst.txt` obcięłoby plik do
zera, zanim `typograf` zdąży go przeczytać — klasyczna pułapka przekierowania powłoki, nie błąd
narzędzia).

**5. Twarde spacje po jednoliterowych spójnikach (kontrola binarna pliku)**
```
echo "W Warszawie i Krakowie mamy biura." > krotki.txt
typograf -l pl --no-color krotki.txt > krotki_typ.txt
xxd krotki_typ.txt | grep "c2 a0"
```
Wynik próby: bajty `c2 a0` (UTF-8 dla U+00A0, twarda spacja) pojawiają się **dwukrotnie** — po „W”
i po „i” — oba jednoliterowe słowa w zdaniu dostały twardą spację zamiast zwykłej, zapobiegając
osamotnieniu ich na końcu wiersza (sierotka) przy zawijaniu tekstu. Kontrola przez `xxd`/`cat -A`
jest konieczna, bo zwykły podgląd w terminalu/edytorze nie odróżnia wizualnie spacji zwykłej od
twardej — trzeba zajrzeć na poziomie bajtów, żeby potwierdzić, że narzędzie faktycznie coś zmieniło.

**6. Wskaźnik mglistości całego tekstu jako JSON**
```
fog-pl tekst.txt --json
```
Wynik próby:
```json
{
 "slowa": 35, "zdania": 4, "slow_na_zdanie": 8.8, "trudne_slowa_proc": 14.3,
 "fog_pl": 9.2, "poziom": "prosty",
 "przyklady_trudnych": ["konsultingowe", "rozwiazaniem", "wielokropek", "literowka", "oferuje"]
}
```
Wartość `fog_pl` 9,2 przy etykiecie `"prosty"` — narzędzie samo klasyfikuje wynik do progu
jakościowego, nie tylko podaje surową liczbę, co ułatwia automatyczną bramkę „czy tekst reklamowy
jest wystarczająco prosty” bez ręcznego ustalania własnych progów.

**7. Porównanie z tekstem wyraźnie prostszym**
```
echo "Ala ma kota. Kot je rybe. Wszyscy sa zadowoleni." > prosty.txt
fog-pl prosty.txt --json
```
Wynik próby: `fog_pl": 5,6`, `"slow_na_zdanie": 3.0`, `"trudne_slowa_proc": 11.1` — wyraźnie niższy
wskaźnik przy krótszych zdaniach, zgodnie z definicją metryki (długość zdań ma największy wpływ).
Ten kontrastowy test to dobry sposób weryfikacji, że narzędzie faktycznie reaguje na złożoność
tekstu, nie zwraca stałej wartości niezależnie od treści.

**8. Szybka kontrola przez potok (stdin), bez zapisywania pliku tymczasowego**
```
echo "To jest test zdania wejsciowego przez potok danych standardowych." | fog-pl -
```
Wynik próby: format tekstowy zamiast JSON (`FOG-PL 12,5 (sredni); slow 9, zdan 1, slow/zdanie 9.0,
trudnych 22.2%`) — użyteczne do szybkiego sprawdzenia pojedynczego zdania/nagłówka w trakcie pisania,
bez tworzenia pliku i bez `--json` (który przy trybie stdin nie zmienia formatu w tej wersji —
dodawaj `--json` tylko przy pracy na plikach, jeśli potrzebna struktura programowa).

**9. Lematyzacja i sprawdzenie interpretacji gramatycznej słowa (Morfeusz)**
```python
import morfeusz2
m = morfeusz2.Morfeusz()
for w in ['domu', 'kotami', 'Danaco']:
    print(w, '->', m.analyse(w)[0][2][:3])
```
Wynik próby: `domu -> ('domu', 'dom', 'subst:sg:gen:m3')` (dopełniacz l.poj. rodzaju męskiego —
poprawnie), `Danaco -> ('Danaco', 'Danaco', 'ign')` (tag `ign` = słowo nierozpoznane, poprawnie
potraktowane jako nazwa własna bez odmiany). **Pułapka potwierdzona testem**: `kotami` dało
`('kotami', 'kota', 'subst:pl:inst:f')` — Morfeusz zwrócił jako **pierwszą** interpretację rzadką,
formalnie poprawną, ale nietypową analizę (rodzaj żeński), nie oczywiste „kot” (rodzaj męski,
zwierzę). **Zawsze przeglądaj pełną listę `m.analyse(w)`, nie tylko pierwszy element** — dla słów
wieloznacznych fleksyjnie pierwsza pozycja na liście nie musi być tą najczęściej zamierzoną.

**10. Pełna odmiana przez przypadki — generowanie wszystkich form z lematu**
```python
import morfeusz2
m = morfeusz2.Morfeusz()
for forma, tag in [(w[0], w[2]) for w in m.generate('dom')]:
    print(forma, tag)
```
Wynik próby: 8 form — `dom` (mianownik/biernik), `domu` (dopełniacz), `domowi` (celownik), `domem`
(narzędnik), `domu` (miejscownik), `domie`/`domu` (dwa warianty wołacza), plus jedna nieoczekiwana
pozycja `d` z tagiem `brev:pun` (skrót „d.” homonimiczny z lematem „dom” w bazie SGJP).
**Pułapka**: `generate()` może zwrócić razem z pełnym paradygmatem odmiany także niepowiązane
znaczeniowo skróty/homonimy o tym samym zapisie bazowym — filtruj wynik po prefiksie tagu (`tag.
startswith('subst')` dla rzeczownika), jeśli potrzebujesz wyłącznie form fleksyjnych danego słowa,
nie wszystkich wpisów słownikowych współdzielących tę samą postać literową.

**11. Synonimy i definicje do redakcji nagłówka (Słowosieć)**
```python
import wn
wordnet = wn.Wordnet('plwn')
for s in wordnet.synsets('dom')[:3]:
    print(s.lemmas(), '|', s.definition())
```
Wynik próby: trzy różne znaczenia słowa „dom” z osobnymi zestawami synonimów i definicjami —
znaczenie „budynek” (`['dom']`), znaczenie „miejsce zamieszkania” z bogatym zestawem synonimów
(`['dom', 'dach nad głową', 'własny kąt', 'kąt', 'lokum', 'chata', 'chałupa', 'dach']`) i znaczenie
„instytucja” (`['dom']`). Do redakcji nagłówka/hasła reklamowego: wybierz synset odpowiadający
zamierzonemu znaczeniu (nie zawsze pierwszy z listy) i czerp warianty słowne z jego `.lemmas()` —
gotowa lista synonimów bez ręcznego przeglądania słownika.

**12. Hiperonimy i antonimy — kategoria nadrzędna i przeciwieństwo znaczeniowe**
```python
import wn
s = wn.Wordnet('plwn').synsets('dom')[0]
print('hiperonimy:', [h.lemmas() for h in s.hypernyms()])
print('antonimy:', [a.lemmas() for a in s.get_related('antonym')])
```
Wynik próby: hiperonimy `['budynek']` i `['nieruchomość', 'rzecz nieruchoma', 'majątek
nieruchomy']` (kategorie nadrzędne wobec „dom” w znaczeniu budynku); lista antonimów **pusta** dla
tego konkretnego synsetu — nie każde znaczenie ma zarejestrowane przeciwieństwo w Słowosieci, puste
wyjście to poprawny, oczekiwany wynik, nie błąd zapytania. Hiperonimy przydają się przy budowaniu
kategorii/breadcrumbs treści (np. automatyczne dopasowanie kategorii nadrzędnej produktu w sklepie
na podstawie nazwy), antonimy przy tworzeniu par kontrastowych w treści marketingowej („nie X, tylko Y”).

**13. Łańcuch: napisz → sprawdź pisownię → oceń zrozumiałość → popraw typografię**
```bash
cspell lint --no-progress artykul.md --no-progress || echo "sa literowki - popraw przed dalej"
fog_wynik=$(fog-pl artykul.md --json | python3 -c "import json,sys; print(json.load(sys.stdin)['fog_pl'])")
awk -v w="$fog_wynik" 'BEGIN{if (w+0 > 12) print "tekst zbyt trudny, uprosc zdania"}'
typograf -l pl --no-color artykul.md > artykul_gotowy.md
```
Kompletny, samodzielny łańcuch redakcyjny łączący wszystkie trzy narzędzia CLI tej paczki w jednym
skrypcie — pisownia jako pierwsza bramka (nie ma sensu oceniać mglistości tekstu pełnego literówek),
potem próg zrozumiałości, na końcu poprawki typograficzne jako ostatni krok przed publikacją (żeby
nie trzeba było ich powtarzać po każdej kolejnej redakcji treści).

## 6. Jakość studyjna, wydajność, limity, pułapki

- **Poziom studyjny**: dla tekstów marki Nexus stosuj wszystkie trzy CLI w kolejności z przepisu 13
  (pisownia → mglistość → typografia) jako standardowy krok przed publikacją jakiegokolwiek tekstu
  strony/reklamy; dla treści szczególnie ważnych (strona główna, hasło marki) dorzuć ręczny przegląd
  wyników `python-tekst-pl` (synonimy z przepisu 11) jako inspirację do wariantów nagłówka, nie
  automatyczną podmianę.
- **Wydajność zmierzona**: `typograf`/`fog-pl` to pojedyncze do kilkudziesięciu milisekund na
  dokument (przepis 4: 24 ms); `cspell` na małym pliku ok. 0,4–0,7 s (dominuje czas startu silnika
  Node, nie sama analiza) — dla dużych projektów z setkami plików uruchamiaj `cspell` raz na cały
  wzorzec glob zamiast w pętli po pojedynczych plikach, żeby nie płacić kosztu startu wielokrotnie.
- **Pułapka krytyczna: tekst bez polskich znaków diakrytycznych wygląda jak pełen błędów**. Materiał
  testowy w tym skillu został celowo przygotowany bez części znaków (`uslugi` zamiast `usługi`) —
  to częsty, realny scenariusz przy kopiowaniu tekstu z systemów/pól formularzy obcinających
  kodowanie znaków. `cspell` **zgłosi takie słowa jako nieznane**, co bywa mylące — pierwszym krokiem
  przy dużej liczbie zgłoszeń „Unknown word” powinno być sprawdzenie, czy to literówki, czy po
  prostu brakujące ogonki i kreski (`normalizer`/ręczny przegląd kodowania pliku), nie automatyczne
  dopisywanie wszystkich zgłoszonych słów do słownika wyjątków.
- **Pułapka: własna konfiguracja `cspell` wyłącza, nie rozszerza, domyślny słownik polski** (przepis
  2) — zawsze dopisuj `"language": "pl,en"` i import `@cspell/dict-pl_pl` do własnej konfiguracji
  projektu, jeśli chcesz zachować kontrolę polskiej pisowni.
- **Pułapka: `typograf` pisze na stdout, nie edytuje w miejscu** — zawsze przekierowuj do **nowego**
  pliku (przepis 4), nigdy do tej samej nazwy w jednym poleceniu.
- **Pułapka: Morfeusz zwraca wieloznaczne interpretacje, pierwsza nie zawsze najbardziej oczywista**
  (przepis 9) i `generate()` miesza pełny paradygmat z niepowiązanymi homonimami (przepis 10) —
  zawsze przeglądaj/filtruj pełną listę wyników, nie ufaj ślepo indeksowi `[0]`.
- **Limit**: żadne z czterech narzędzi nie ocenia **stylu** ani **gramatyki zdania** (szyku,
  zgodności przypadków) — to `languagetool`; ta paczka sprawdza wyłącznie pisownię pojedynczych
  słów, formę typograficzną i statystyczną mglistość, nie poprawność gramatyczną całych zdań.
- **Limit `fog-pl`**: wskaźnik statystyczny (długość zdań + sylaby) nie wykrywa niejasności
  wynikającej z niejednoznacznej składni czy żargonu branżowego ubranego w krótkie zdania — niski
  wynik FOG-PL nie gwarantuje automatycznie, że tekst jest dobrze napisany, tylko że jest
  strukturalnie prosty.

## 7. Łączenie z innymi programami i weryfikacja wyniku

**Łańcuch redakcyjny treści strony** (przepis 13): tekst źródłowy → `cspell lint` (bramka pisowni) →
`fog-pl --json` (bramka zrozumiałości z progiem) → `typograf` (forma typograficzna) →
`languagetool`/`vale` (osobne skille — gramatyka i zgodność ze stylem marki) → skład finalny
(`weasyprint`/`scribus`/CMS strony).

**Łańcuch doboru słownictwa reklamowego**: brief klienta → `python-tekst-pl` Słowosieć (synonimy i
definicje kandydackich słów kluczowych, przepis 11) → wybór wariantów → `bielik` (generowanie
wariantów nagłówka/hasła z wybranym słownictwem, osobny skill) → `fog-pl` (kontrola, że wygenerowany
tekst pozostał prosty) → `cspell`/`typograf` (kontrola końcowa).

**Łańcuch odmiany nazwy firmy/produktu w treści** (przepis 10): nazwa/produkt → `python-tekst-pl`
Morfeusz `generate()` → gotowe formy do automatycznego wstawienia w szablony zdań („Zamów w **Danaco**”/
„Oferta **Danaco**” — jeśli nazwa jest odmienna, co dla nazw własnych obcego pochodzenia często nie
zachodzi, wtedy `.analyse()` na nazwie zwróci tag `ign`, sygnał, że nazwa pozostaje nieodmienna).

**Weryfikacja wyniku bez GUI**:
- `cspell lint` z kodem wyjścia 0 = brak problemów, kod inny niż 0 = są zgłoszenia — gotowa bramka
  do CI/skryptu bez parsowania tekstu logu.
- `diff oryginal.txt po_typografie.txt` — potwierdzenie, że `typograf` zmienił tylko to, co
  zamierzone (cudzysłowy, spacje, wielokropek), nie naruszył reszty treści.
- `xxd`/`cat -A` na fragmencie tekstu po `typograf` (przepis 5) — jedyny pewny sposób potwierdzenia
  obecności twardej spacji, bo wizualnie wygląda identycznie jak zwykła.
- Porównanie `fog_pl` przed i po redakcji tekstu (przepis 6 vs 7) — liczbowy dowód, że redakcja
  faktycznie uprościła tekst, nie tylko subiektywne wrażenie redaktora.

## 8. Licencja

- **cspell**: licencja **MIT**. Słownik polski `@cspell/dict-pl_pl` (oparty na danych SGJP/Hunspell
  pl_PL): licencja **MIT/LGPL** zależnie od komponentu słownikowego — wolne użycie, w tym
  komercyjne, bez ograniczeń.
- **typograf-cli**: licencja **MIT**.
- **fog-pl**: narzędzie wewnętrzne serwera (`nlp-pl`) bez odrębnej licencji zewnętrznej — nie
  zawiera danych treningowych ani modelu, to deterministyczny algorytm liczący długość zdań i sylaby.
- **Morfeusz 2** (SGJP — Słownik Gramatyczny Języka Polskiego, Uniwersytet Warszawski): licencja
  **BSD-podobna („licencja Morfeusza”)**, wolna do użytku komercyjnego z wymogiem zachowania
  informacji o autorstwie. **Słowosieć / plWordNet** (Politechnika Wrocławska, projekt CLARIN-PL):
  udostępniana na licencji **CC BY-SA** (uznanie autorstwa, na tych samych warunkach) — przy
  publikowaniu materiałów **bezpośrednio zawierających fragmenty definicji/struktury Słowosieci**
  (nie tylko inspirowanych wyborem słowa) warto zachować odpowiednie uznanie źródła zgodnie z
  warunkami CC BY-SA; użycie do wewnętrznego wsparcia redakcji (dobór słowa, bez cytowania definicji
  w materiale końcowym) nie rodzi takiego obowiązku.

## Polecenia cspell-esm i slugify

**`cspell-esm`** (`/danaco/programy/kod/node/bin/cspell-esm`, CSpell 10.3.5) to surowy CSpell bez nakładki: sprawdza pisownię tylko słownikami angielskimi i programistycznymi, więc polskie słowa zgłasza jako błędy. Do tekstów po polsku służy `cspell` (nakładka dodaje słownik `pl_PL`); `cspell-esm` jest dla projektów z własnym `cspell.json`, w których polski słownik nie jest potrzebny albo jest skonfigurowany osobno.

```
cspell-esm lint --no-progress 'src/**/*.{ts,tsx,md}'
echo 'hello wrold' | cspell-esm stdin
```

Próba na tekście z literówką: wynik `:1:7 - Unknown word (wrold) fix: (world)` i podsumowanie „Issues found: 1 in 1 file”. Kod wyjścia jest różny od zera, gdy są błędy.

**`slugify`** (python-slugify 9.1, `/danaco/programy/dzwiek/glos/srodowisko/bin/slugify`) zamienia tekst na slug: małe litery ASCII bez polskich znaków, słowa połączone łącznikiem.

| Opcja | Znaczenie |
|---|---|
| `--max-length N` | limit długości |
| `--word-boundary` | cięcie na granicy słowa przy limicie |
| `--separator ZNAK` | inny separator niż `-` |
| `--stopwords SŁOWA…` | słowa do pominięcia |
| `--replacements STARE NOWE…` | własne zamiany przed transliteracją |
| `--stdin` | tekst ze standardowego wejścia |

Próby: `slugify 'Zażółć gęślą jaźń'` → `zazolc-gesla-jazn`; `slugify --max-length 20 --word-boundary 'Cennik usług 2026 – Kraków i okolice'` → `cennik-uslug-2026-i`. Slug do adresu URL wymaga także sprawdzenia unikalności w serwisie.
