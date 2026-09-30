---
name: przeszukiwanie-kodu-zrodlowego
description: >
  Budowanie indeksu kodu źródłowego do szybkiego wyszukiwania definicji, odwołań i pełnego tekstu
  dwoma narzędziami o różnej skali: `global`/`gtags` (GNU GLOBAL — lekki, w pełni lokalny indeks
  symboli C/C++/Java/PHP i — przez wtyczkę Pygments — praktycznie dowolnego języka, wynik w
  milisekundach, zero serwera) oraz `opengrok-indexer` (OpenGrok — pełny silnik wyszukiwania z
  API REST i przeglądarką kodu, pomyślany pod bardzo duże, wieloprojektowe repozytoria firmowe).
  Sięgaj po ten skill, gdy zadanie brzmi „gdzie jest zdefiniowana ta funkcja", „kto wywołuje ten
  symbol w całym repozytorium", „zbuduj szybki indeks do przeskakiwania po kodzie", „postaw
  wyszukiwarkę kodu dla dużego repozytorium klienta", „znajdź wszystkie miejsca z tym wzorcem w
  wielu projektach naraz". Do jednorazowego, nieindeksowanego szukania w małym katalogu wystarczy
  `rg`/`grep` — ten skill dotyczy sytuacji, gdy indeks ma być budowany raz i przeszukiwany
  wielokrotnie.
license: >
  OpenGrok — Common Development and Distribution License (CDDL) 1.0 (potwierdzone plikiem
  LICENSE.txt w katalogu instalacji), wolna, komercyjna. GNU GLOBAL — GNU General Public License
  w wersji 3 lub późniejszej (GPLv3+, potwierdzone banerem `global --version`) — **copyleft**:
  dotyczy samego narzędzia (indeksera/przeszukiwarki), nie plików, które ono indeksuje ani
  wyników wyszukiwania; nie łącz jego kodu statycznie/bibliotecznie z zamkniętym oprogramowaniem.
---

# przeszukiwanie-kodu-zrodlowego — opengrok-indexer i global/gtags

## 1. Do czego służą i kiedy sięgać

Oba programy budują **indeks** kodu źródłowego (żeby nie przeszukiwać plików od nowa za każdym
razem), ale w zupełnie innej skali i z innym modelem działania:

- **`global`/`gtags`** (pakiet GNU GLOBAL) to **w pełni lokalne**, błyskawiczne narzędzie wiersza
  poleceń: `gtags` buduje trzy pliki indeksu (`GTAGS`, `GRTAGS`, `GPATH`) w ułamku sekundy nawet
  dla realnych projektów, `global <symbol>` odpowiada natychmiast. Bez serwera, bez bazy danych,
  bez portu sieciowego — idealne do szybkiej, jednorazowej albo powtarzalnej pracy nad konkretnym
  repozytorium w obrębie jednego zadania agenta.
- **`opengrok-indexer`** (OpenGrok) to **pełny silnik wyszukiwania kodu** klasy korporacyjnej:
  buduje indeks Lucene (pełny tekst + definicje + odwołania) dla wielu projektów naraz, a
  wyszukiwanie odbywa się przez **aplikację webową** (Tomcat + REST API), nie przez CLI. Sensowny
  cel: bardzo duże, wieloprojektowe repozytorium, gdzie liczy się API wyszukiwania i przeglądarka
  kodu z podświetlaniem składni dla wielu użytkowników — nie jednorazowe zadanie jednego agenta.

**Mocne strony:**
- `global`/`gtags`: start pracy w milisekundach (indeksowanie 5 plików: **3–44 ms** w testach
  poniżej), zero zależności od sieci/portu/serwera, `htags` dorzuca za darmo statyczną,
  przeglądalną w przeglądarce wersję HTML indeksu bez żadnego serwera.
- `opengrok-indexer`: prawdziwy silnik Lucene z rankingiem trafności, osobne pola wyszukiwania
  (`def=` definicje, `refs=` odwołania, `full=` pełny tekst, `path=` ścieżka), REST API do
  integracji programowej, wbudowana integracja z historią repozytoriów Git/Mercurial/SVN (poza
  zakresem tego skilla — nasze przepisy dotyczą zwykłego katalogu bez VCS).

**Kiedy NIE używać i czym zastąpić:**
- Jednorazowe, niepowtarzalne przeszukanie małego katalogu → `rg`/`grep` (rejestr programu) —
  szybsze niż budowanie jakiegokolwiek indeksu dla czegoś, co przejrzy się raz.
- Wyszukiwanie regexowe/trygramowe w bardzo dużym, już zaindeksowanym repozytorium bez potrzeby
  rozumienia definicji/odwołań symboli → `zoekt` (rejestr programu) — prostszy model, mniejszy
  narzut niż pełny OpenGrok, gdy nie potrzeba semantyki „to jest definicja, to jest wywołanie".
- Zwykły plik `tags` dla edytora (skok do definicji w jednym, niewielkim projekcie, bez potrzeby
  odwołań/pełnego tekstu) → samodzielny `ctags` (rejestr programu, osobny skill) — prostszy format,
  szybszy do wygenerowania dla jednego małego projektu, ale bez wyszukiwania odwołań/pełnego tekstu.
- Edycja kodu z pełnym rozumieniem symboli w czasie rzeczywistym (LSP: przejdź do definicji, znajdź
  wszystkie odwołania, bezpieczna zmiana nazwy w całym projekcie z poziomu agenta) → `serena`
  (rejestr programu) — agentowy zestaw narzędzi LSP, głębsza integracja z edycją niż statyczny
  indeks do samego wyszukiwania.
- Stawianie **trwałej** usługi wyszukiwania kodu dla wielu użytkowników na serwerze Nexusa → poza
  zakresem pracy agenta w piaskownicy (patrz sekcja 3) — to zadanie administracyjne dla właściciela
  serwera, nie coś, co agent konfiguruje na stałe w trakcie zadania klienta.

## 2. Uruchamianie na serwerze Nexusa

```
global --version   # global (GNU Global) 6.6.14, Berkeley DB 1.85 + SQLite3 3.46.1, GPLv3+
gtags --version    # gtags (GNU Global) 6.6.14
opengrok-indexer -V 2>&1 | tail -1   # OpenGrok v1.14.19
```

- `global`/`gtags`/`htags` — pakiet systemowy `/usr/bin/{global,gtags,htags}`, poza
  `/danaco/programy` (jak `grep`/`sed`) — dostępne bez dodatkowej ścieżki.
- `opengrok-indexer` — w `PATH` (`/danaco/programy/bin/opengrok-indexer`), skrypt wywołujący
  `java -jar /danaco/programy/serwery/opengrok/program/opengrok-1.14.19/lib/opengrok.jar`
  (dedykowane JDK 21: `/danaco/programy/kod/java/jdk-21`). Instalacja OpenGrok zawiera też
  **własny, dołączony Tomcat 10.1.60** (`/danaco/programy/serwery/opengrok/program/apache-tomcat-10.1.60`)
  do hostowania aplikacji webowej `source.war` — patrz sekcja 3 i przepis 10.
- Symbole/definicje dla `opengrok-indexer` wymagają **Universal Ctags** — na tym serwerze
  `/usr/bin/ctags` (potwierdzone `ctags --version`: „Universal Ctags 6.2.1"); wskazuj je jawnie
  przez `-c $(which ctags)` (przepis 8), bo bez tego OpenGrok indeksuje tylko pełny tekst, bez
  definicji/odwołań symboli.
- `global`/`gtags` mają wtyczkę Pygments do obsługi języków spoza wbudowanego parsera C/C++/Java/PHP
  (`/usr/lib/x86_64-linux-gnu/gtags/pygments-parser.so`, konfiguracja w `/etc/gtags/gtags.conf`) —
  patrz przepis 4.

## 3. Warunki pracy agenta

Dokładny tekst z instrukcji Nexusa (`_zrodla/srodowisko-pracy-agenta.txt`, sekcja „Środowisko
pracy"):

> run_program uruchamia program w piaskownicy. Widzi: katalog roboczy zadania (bieżący katalog,
> do zapisu; znika po zadaniu, a nowe pliki wracają jako wyniki), /danaco/programy z programami,
> modelami i materiałami, /usr i /etc — te trzy tylko do odczytu — oraz własny /tmp. Z parametrem
> `strona` dochodzi szkic strony w `strona/`, z `projekt` projekt modułu Kod w `projekt/` (tylko do
> odczytu). Nie widzi plików innych kont, danych i usług Nexusa (baza, chmura, poczta), kodu
> serwera ani kluczy — nie szukasz ich.
> Sieć tylko przez pośrednika: adresy publiczne na portach 80 i 443 (pakiety, dane, API). Sieci
> prywatne, usługi i adresy serwera oraz inne porty dostają odmowę. Przeglądarce podajesz
> `--proxy-server=http://127.0.0.1:3128`.
> Liczy tylko procesor (wątków: {rdzenie}), bez karty graficznej: w programach z modelami
> wybierasz CPU (`--device cpu`), a liczbę wątków ustawiasz według tej liczby. Ciężkie modele
> serwer uruchamia po jednym, reszta czeka w kolejce; pamięć serwera jest wspólna, więc duże dane
> dzielisz na części.
> Limity run_program: czas `limit_s` domyślnie 600 s, najwyżej 3600 s; wyników najwyżej 40 plików
> (więcej — `jako_zip`) i razem 1,5 GB; `pliki_tekstowe` razem do 200 000 znaków; z wyjścia
> programu wraca ostatnie 6000 znaków — długie dzienniki zapisuj do pliku.
> Modele AI leżą w {modele} (według dziedzin: obraz, wideo, lektor, muzyka…) i programy biorą je
> z dysku, bez pobierania. Materiały do projektów (kroje, ikony, szablony, grafika, dźwięki, 3D)
> leżą w {zasoby}.
> Ekranu serwera w piaskownicy nie ma: program z oknem uruchamiasz przez `xvfb-run -a`, który daje
> mu własny ekran na czas wywołania.
> Kosza też nie ma: `rm` kasuje od razu, ale tylko w katalogu roboczym. Pliki użytkownika
> dostajesz jako kopie, więc oryginałów w rozmowie i w chmurze nie zmienisz ani nie usuniesz.

(`{rdzenie}` = liczba wątków CPU faktycznie dostępnych zadaniu; `{modele}` = `/danaco/programy/modele`;
`{zasoby}` = `/danaco/programy/zasoby` — oba katalogi są na ns341156; dla `global`/`gtags` żadne
z nich nie są potrzebne;
`opengrok-indexer` też nie korzysta z modeli/zasobów, tylko z Universal Ctags, sekcja 2.)

**Co to znaczy konkretnie — sprawdzone testem, z uczciwym rozgraniczeniem co realnie działa:**

1. **`global`/`gtags` działają w piaskownicy bez żadnych zastrzeżeń** — to zwykłe, lokalne
   polecenia wiersza poleceń bez sieci, bez portu, bez procesu w tle. Jedyna praktyczna kwestia:
   `gtags` domyślnie **zapisuje** pliki indeksu (`GTAGS`/`GRTAGS`/`GPATH`) do katalogu źródeł —
   jeśli źródło leży w katalogu **tylko do odczytu** (np. `projekt/` przekazywany agentowi z
   parametrem `projekt`, jawnie opisany jako „tylko do odczytu"), to zwykłe `cd źródło && gtags`
   **zawiedzie**. **Rozwiązanie potwierdzone testem** (przepis 6): podaj `gtags` jawną,
   zapisywalną ścieżkę docelową bazy (`gtags -C katalog_zrodel katalog_bazy_gdzie_indziej`), a przy
   wyszukiwaniu ustaw `GTAGSROOT`/`GTAGSDBPATH`, żeby `global` wiedział, gdzie jest źródło, a gdzie
   baza — bez potrzeby zapisu do samego źródła.
2. **`opengrok-indexer` (budowanie indeksu) też jest w pełni lokalny i bezproblemowy** — żadnego
   ruchu sieciowego przy zwykłym indeksowaniu katalogu bez repozytorium VCS zdalnego (potwierdzone:
   indeksowanie 5 plików trwało 0,5 s, bez prób połączenia).
3. **Prawdziwe wyszukiwanie w OpenGrok wymaga uruchomionej aplikacji webowej (Tomcat)** — to
   jedyna udokumentowana droga zapytań (nie ma osobnego polecenia CLI „przeszukaj indeks
   OpenGrok"; `opengrok-indexer -S`/`-P` dotyczą wykrywania repozytoriów VCS, nie wyszukiwania
   tekstu). **Zweryfikowane w tej sesji przez SSH** (powłoka testowa z pełniejszym dostępem do
   sieci niż `run_program` agenta — patrz zastrzeżenie w sekcji 0b briefu partii): postawienie
   dołączonego Tomcata na porcie **lokalnym** (`127.0.0.1:18080`, poza standardowymi 80/443 i poza
   portami usług produkcyjnych), zapytanie przez REST API, i zamknięcie serwera działa poprawnie
   od początku do końca (przepis 10) — całość to ruch **czysto lokalny** (`127.0.0.1` do
   `127.0.0.1`), niezależny od pośrednika `127.0.0.1:3128` (który dotyczy tylko ruchu do adresów
   **zewnętrznych**/publicznych). **Zastrzeżenie uczciwe:** nie zweryfikowano tego wprost w
   pojedynczym wywołaniu `run_program` agenta Nexusa (dostępna była tylko powłoka SSH testowa) —
   architektura (proces potomny nasłuchujący na `127.0.0.1`, bez potrzeby portów zewnętrznych ani
   pośrednika) sugeruje, że powinno to działać identycznie w jednym wywołaniu `run_program`
   (proces potomny + curl w tym samym poleceniu powłoki), ale jeśli `run_program` dodatkowo
   ogranicza wiązanie gniazd nasłuchujących nawet na loopbacku, może się to okazać niedostępne —
   opisz to klientowi jako krok wymagający sprawdzenia przy pierwszym użyciu na produkcyjnym
   Nexusie, nie jako pewnik.
4. **Postawienie Tomcata na stałe nie ma sensu i nie jest w tym skillu zalecane** — po
   zademonstrowaniu/wykorzystaniu wyszukiwania zamknij serwer (`catalina.sh stop`) i usuń
   tymczasowy `CATALINA_BASE` z katalogu roboczego (przepis 10) — nic z tego nie powinno przeżyć
   poza jednym zadaniem.
5. **Limit 6000 znaków wyjścia** dotyczy głównie logu `opengrok-indexer -v` (szczegółowy, wielo-
   liniowy) — używaj `-q` (cichy) do zwykłej pracy i przekierowuj do pliku, gdy potrzebny pełny log
   diagnostyczny.

## 4. Przegląd opcji istotnych w praktyce

### `gtags`/`global`

| Polecenie/opcja | Działanie |
|---|---|
| `gtags [dbpath]` | Buduje indeks (`GTAGS`,`GRTAGS`,`GPATH`) dla bieżącego katalogu; z argumentem `dbpath` zapisuje bazę **gdzie indziej** niż źródła (przepis 6). |
| `gtags -C <katalog_zrodel> [dbpath]` | Jak wyżej, ale bez `cd` — skanuje wskazany katalog źródeł. |
| `GTAGSLABEL=native-pygments gtags` | Parser mieszany: wbudowany dla C/C++/Java/PHP + wtyczka Pygments dla wszystkiego innego (Python, Go, i dziesiątki innych języków) w jednym przebiegu (przepis 4). |
| `global -x <symbol>` | Definicja symbolu, format rozszerzony (plik, numer linii, treść linii). |
| `global -rx <symbol>` | Odwołania/wywołania symbolu (referencje), nie definicja. |
| `global -a -x <symbol>` | Ścieżki bezwzględne zamiast względnych do katalogu bieżącego. |
| `global -c <prefiks>` | Dopełnianie — lista symboli zaczynających się od prefiksu. |
| `global -f <plik>` | Wszystkie tagi zdefiniowane w konkretnym pliku. |
| `global -u` | Aktualizacja przyrostowa indeksu po zmianie plików (szybsza niż pełne `gtags` od nowa). |
| `global -g <wzorzec>` | Wyszukiwanie pełnotekstowe (grep) w zaindeksowanych plikach. |
| `GTAGSROOT`/`GTAGSDBPATH` | Zmienne środowiskowe wskazujące odpowiednio katalog źródeł i katalog bazy, gdy nie są tym samym miejscem (kluczowe dla źródeł tylko do odczytu, przepis 6). |
| `htags` | Generuje statyczną, przeglądalną w przeglądarce wersję HTML indeksu (bez żadnego serwera) w podkatalogu `HTML/`. |

### `opengrok-indexer`

| Opcja | Działanie |
|---|---|
| `-s, --source <katalog>` | Katalog źródłowy (root) do zaindeksowania. |
| `-d, --dataRoot <katalog>` | Katalog danych wyjściowych (indeks Lucene + xref HTML + konfiguracja). |
| `-c, --ctags <ścieżka>` | Ścieżka do Universal Ctags — **wymagane** dla definicji/odwołań symboli (bez tego tylko pełny tekst). |
| `-W, --writeConfig <plik>` | Zapisuje `configuration.xml` opisujący ten indeks — potrzebny aplikacji webowej do znalezienia danych (przepis 8). |
| `-P, --projects` | Traktuje każdy katalog najwyższego poziomu source roota jako osobny „projekt" OpenGroka. |
| `-H, --history on\|off` | Generowanie cache historii z repozytoriów VCS (Git/Mercurial/...) — pomiń dla zwykłego katalogu bez repozytorium. |
| `-q, --quiet` | Log tylko na poziomie ostrzeżeń — bezpieczne dla limitu 6000 znaków wyjścia. |
| `-v, --verbose` | Pełny, szczegółowy log — do pliku, nie do bezpośredniego odczytu w piaskownicy. |
| `-R <plik>` | Odczyt istniejącej konfiguracji zamiast budowania jej od nowa z opcji wiersza poleceń. |
| `-h repos` | **Błąd potwierdzony testem** — w tej wersji (1.14.19) rzuca `NullPointerException` zamiast wypisać listę obsługiwanych repozytoriów (patrz sekcja 6). Nieszkodliwa usterka trybu pomocy, nie wpływa na samo indeksowanie. |

## 5. Przygotowanie materiału testowego

Zamiast indeksować duże, produkcyjne repozytorium (zabronione przez zasady partii), użyj małego,
reprezentatywnego drzewa: 5 plików w trzech językach, z zależnością między nimi (nagłówek C
dołączany przez dwa pliki `.c`), żeby test odwołań/definicji miał sens:
```
drzewo-testowe/
├── main.c          # wywołuje oblicz_sume() i wypisz_wynik() z narzedzia.h
├── narzedzia.h      # deklaracje
├── narzedzia.c      # implementacje
├── przelicznik.py   # funkcja przelicz_na_pln() + klasa Kalkulator
└── serwis.go        # funkcja ObsluzZadanie()
```

## 6. Przepisy krok po kroku (przetestowane na ns341156)

**1. Budowa indeksu i wyszukanie definicji (parser wbudowany, C)**
```
cd drzewo-testowe && gtags
global -x oblicz_sume
```
**Wynik próby:** `gtags` — **4 ms** (5 plików); `global -x oblicz_sume` →
`oblicz_sume    4 narzedzia.c   int oblicz_sume(int a, int b) {` — trafienie natychmiastowe.

**2. Wyszukanie odwołań (nie definicji)**
```
global -rx oblicz_sume
```
**Wynik próby:** dwa trafienia — wywołanie w `main.c` (`int wynik = oblicz_sume(2, 3);`) i
deklaracja w `narzedzia.h` — `-r` poprawnie odróżnia „gdzie użyto" od „gdzie zdefiniowano".

**3. Dopełnianie i tagi jednego pliku**
```
global -c przel        # -> przelicz, przelicz_na_pln
global -f main.c        # wszystkie tagi zdefiniowane w main.c -> main
```
**Wynik próby:** obie komendy zwróciły oczekiwane, natychmiastowe wyniki — przydatne do budowania
interaktywnej nawigacji po kodzie bez znajomości dokładnej nazwy symbolu z góry.

**4. Indeksowanie mieszanego repozytorium (C + Python + Go) jednym poleceniem**
```
rm -f GTAGS GRTAGS GPATH
GTAGSLABEL=native-pygments gtags
global -x przelicz_na_pln   # Python, przez wtyczke Pygments
global -x ObsluzZadanie     # Go, przez wtyczke Pygments
global -x oblicz_sume       # C, nadal przez wbudowany parser
```
**Wynik próby:** przebudowa **44 ms**; wszystkie trzy zapytania trafione poprawnie —
`przelicz_na_pln     4 przelicznik.py   def przelicz_na_pln(kwota, kurs):`,
`ObsluzZadanie       6 serwis.go   func ObsluzZadanie(identyfikator int) string {` — jeden przebieg
`gtags` z etykietą `native-pygments` obsługuje C szybkim wbudowanym parserem **i** Python/Go (oraz
dziesiątki innych języków Pygments) w tym samym indeksie, bez osobnych przebiegów na każdy język.
Domyślny parser (`native`, bez etykiety) **nie** widzi Pythona/Go — `global -x przelicz_na_pln` na
indeksie zbudowanym bez `native-pygments` zwraca pusty wynik (kod 0, brak trafień).

**5. Aktualizacja przyrostowa po zmianie pliku**
```
echo 'int nowa_funkcja(void) { return 42; }' >> narzedzia.c
global -u
global -x nowa_funkcja
```
**Wynik próby:** `global -u` — **5 ms**; nowa funkcja natychmiast widoczna w wynikach — szybsze niż
pełne `gtags` od nowa przy pracy iteracyjnej nad tym samym drzewem w obrębie jednego zadania.

**6. Indeksowanie źródeł tylko do odczytu — baza poza drzewem źródłowym**
```
chmod -R a-w drzewo-tylko-do-odczytu      # symulacja projekt/ (tylko do odczytu) z piaskownicy
gtags -C drzewo-tylko-do-odczytu "$PWD/indeks-zewnetrzny"
export GTAGSROOT="$PWD/drzewo-tylko-do-odczytu"
export GTAGSDBPATH="$PWD/indeks-zewnetrzny"
global -x oblicz_sume
```
**Wynik próby:** próba `touch drzewo-tylko-do-odczytu/plik` potwierdziła `Permission denied` (źródło
naprawdę tylko do odczytu); mimo to `gtags -C ... indeks-zewnetrzny` zbudował bazę w **3 ms** w
osobnym, zapisywalnym katalogu, a `global -x oblicz_sume` (uruchomiony z zupełnie innego katalogu
roboczego, bez `cd` do źródeł) poprawnie znalazł `oblicz_sume` ze ścieżką
`drzewo-tylko-do-odczytu/narzedzia.c` względem `GTAGSROOT`. **To dokładny odpowiednik sytuacji
agenta Nexusa z parametrem `projekt` (katalog źródłowy tylko do odczytu)** — ten przepis, nie
zwykłe `cd źródło && gtags`, jest właściwym wzorcem w piaskownicy.

**7. Statyczna przeglądarka HTML bez żadnego serwera (`htags`)**
```
htags
du -sh HTML
```
**Wynik próby:** **7 ms**, katalog `HTML/` **128 KB** z `index.html`, `files.html`, stronami źródeł
z podświetlonymi definicjami/odwołaniami jako hiperłącza — kompletna, przeglądalna w przeglądarce
dokumentacja kodu, w pełni statyczna (żadnego portu, żadnego procesu w tle) — dobra alternatywa
dla klienta, gdy pełny OpenGrok (przepis 10) to za dużo narzędzia na potrzebną skalę.

**8. Budowa indeksu OpenGrok (mały katalog, bez repozytorium VCS)**
```
opengrok-indexer -c /usr/bin/ctags -s drzewo-testowe -d dane-opengrok \
  -W dane-opengrok/configuration.xml -q
```
**Wynik próby:** **0,48 s** dla 5 plików (import Universal Ctags 6.2.1 potwierdzony w logu),
`Indexer finished with success`. Katalog `dane-opengrok/` zawiera `index/` (pliki Lucene),
`xref/` (HTML z podświetloną składnią per plik) i `configuration.xml` (opis indeksu dla aplikacji
webowej).

**9. Znany błąd trybu pomocy `-h repos` (dokumentacja pułapki, nie przepis do naśladowania)**
```
opengrok-indexer -h repos
```
**Wynik próby:** `NullPointerException` (`Indexer.env` jest `null` w tym trybie pomocy w wersji
1.14.19) zamiast listy obsługiwanych repozytoriów VCS. Nieszkodliwe — dotyczy tylko wyświetlenia
pomocy, nie samego indeksowania (przepis 8 działa bez zarzutu) — nie trać czasu na diagnozowanie
tego jako błędu konfiguracji.

**10. Tymczasowe postawienie Tomcata i zapytanie REST — pełna demonstracja wyszukiwania**

Skrypt `scripts/tomcat-demo.sh` (dołączony do tego skilla) robi to automatycznie: buduje własny
`CATALINA_BASE` (nie dotyka instalacji w `/danaco/programy`), deklaruje kontekst `source.war` z
`CONFIGURATION` wskazującym na `configuration.xml` z przepisu 8, startuje na `127.0.0.1:18080`,
odpytuje REST API, zatrzymuje serwer i sprząta.

**Wynik próby (SSH, patrz zastrzeżenie w sekcji 3, punkt 3):** start + wdrożenie kontekstu **2,4 s**
(`Server startup in [2368] milliseconds` w logu Tomcata), pierwsze zapytanie odpowiedziało już przy
pierwszej próbie ankietowania:
```
curl "http://127.0.0.1:18080/source/api/v1/search?def=przelicz_na_pln&maxresults=10"
# {"time":27,"resultCount":1,"results":{"/przelicznik.py":[{"line":"def <b>przelicz_na_pln</b>(kwota, kurs):","lineNumber":"4","tag":"function"}]}, ...}

curl "http://127.0.0.1:18080/source/api/v1/search?full=ObsluzZadanie&maxresults=10"
# {"time":3,"resultCount":1,"results":{"/serwis.go":[
#   {"line":"// <b>ObsluzZadanie</b> przetwarza...","lineNumber":"5","tag":null},
#   {"line":"func <b>ObsluzZadanie</b>(identyfikator int) string {","lineNumber":"6","tag":"func"},
#   {"line":"\tfmt.Println(<b>ObsluzZadanie</b>(1))","lineNumber":"11","tag":null}]}, ...}
```
Wyszukiwanie `def=` (tylko definicje, wg tagów Ctags) i `full=` (pełny tekst) działają od razu, bez
dodatkowej konfiguracji uwierzytelniania. Przeglądanie pojedynczego pliku z podświetleniem składni:
`curl http://127.0.0.1:18080/source/xref/narzedzia.c` → 200, 10 233 B HTML. Po teście:
`catalina.sh stop` zatrzymał serwer czysto (potwierdzone: brak procesu pasującego do
`-Dcatalina.base=<nasz katalog>` po zamknięciu).

**Dwie pułapki napotkane i rozwiązane przy budowie tego przepisu** (opisane szerzej w sekcji 6 i
`references/tomcat-i-rest-api.md`): (a) parametr kontekstu `CONFIGURATION` w
`conf/Catalina/localhost/source.xml` wymaga `override="false"`, inaczej domyślna wartość z
`web.xml` aplikacji (`/var/opengrok/etc/configuration.xml`, nieistniejąca na tym serwerze) wygrywa
i webapp pada przy starcie; (b) `catalina.sh stop -force` wymaga wcześniej ustawionej zmiennej
`CATALINA_PID`, inaczej nie ma czym „dobić" procesu przy nieudanym eleganckim zamknięciu.

**11. Lista projektów przez REST — 401 z projektu, nie usterka**
```
curl -s -o /dev/null -w "%{http_code}\n" "http://127.0.0.1:18080/source/api/v1/projects"
```
**Wynik próby:** `401` (Unauthorized). To **zamierzone** zachowanie filtra autoryzacji OpenGrok —
część endpointów administracyjnych (lista projektów, zarządzanie) wymaga skonfigurowanego
uwierzytelnienia, podczas gdy wyszukiwanie (`/api/v1/search`) i przeglądanie źródeł (`/xref/...`)
są otwarte domyślnie (potwierdzone przepisem 10) — nie traktuj 401 na tym jednym endponcie jako
oznaki, że cała instalacja jest zepsuta.

**12. Wyszukiwanie po fragmencie ścieżki pliku (`path=`)**
```
curl "http://127.0.0.1:18080/source/api/v1/search?path=serwis.go"
```
**Wynik próby:** `{"time":92,"resultCount":1,"results":{"/serwis.go":[{"line":"...","lineNumber":"","tag":null}]}, ...}`
— trafienie samym dopasowaniem ścieżki, bez podawania żadnej frazy tekstowej ani symbolu;
przydatne, gdy agent zna nazwę/fragment nazwy pliku, ale nie wie jeszcze, czego w nim szukać.
**Uwaga potwierdzona testem przy okazji:** parametr `refs=<symbol>` (odwołania), znany ze
starszego, formularzowego interfejsu wyszukiwania OpenGrok, zwraca w tym REST API **HTTP 400 Bad
Request** jako samodzielny parametr — nie zakładaj zgodności nazw parametrów między starą
dokumentacją a REST API bez sprawdzenia (szczegóły w `references/tomcat-i-rest-api.md`).

## 7. Jakość, wydajność, limity, pułapki

- **`global`/`gtags` są tak szybkie (pojedyncze milisekundy dla małych/średnich drzew), że nie ma
  sensu ich „przyspieszać"** — jedyny realny koszt wydajnościowy pojawia się przy bardzo dużych
  repozytoriach (setki tysięcy plików), gdzie i tak zasady partii zabraniają indeksowania
  produkcyjnych repozytoriów w testach.
- **Domyślny parser `gtags` nie widzi Pythona/Go/większości języków poza C/C++/Java/PHP** —
  zawsze używaj `GTAGSLABEL=native-pygments` (albo samo `pygments`) dla repozytoriów
  wielojęzycznych, chyba że repozytorium jest wyłącznie C/C++/Java/PHP (wtedy domyślny parser jest
  szybszy, bo pomija narzut Pygments).
- **Pygments to generyczny tokenizer, nie parser semantyczny** — potrafi dać dodatkowe, „szumowe"
  trafienia dla popularnych słów kluczowych (np. `global -x main` na drzewie z plikiem Go zwróci
  też literalne wystąpienie `package main`, nie tylko funkcję `main`) — dla języków z wbudowanym
  parserem (C/C++/Java/PHP) trafienia są precyzyjne, bo silnik rozumie strukturę składniową.
- **Zawsze buduj bazę `gtags` poza drzewem źródłowym, jeśli źródło może być tylko do odczytu**
  (przepis 6) — to jedyny wzorzec zgodny z rzeczywistym `projekt/` (tylko do odczytu) w piaskownicy
  agenta Nexusa.
- **OpenGrok nie ma CLI do samego wyszukiwania** — jedyna udokumentowana droga to REST API
  aplikacji webowej; jeśli zadanie wymaga tylko „znajdź to raz i pokaż", `global`/`gtags`/`rg` są
  prostsze i szybsze niż stawianie Tomcata.
- **`-h repos` w OpenGrok 1.14.19 rzuca `NullPointerException`** (przepis 9) — potwierdzony błąd
  tej wersji trybu pomocy, nie ma wpływu na indeksowanie ani wyszukiwanie.
- **Filtr autoryzacji OpenGrok blokuje część endpointów REST domyślnie** (przepis 11, kod 401) —
  to zamierzone zachowanie, nie awaria; `search`/`xref` działają bez konfiguracji, endpointy
  administracyjne (`projects` i podobne) wymagają dodatkowej konfiguracji uwierzytelniania (poza
  zakresem jednorazowej demonstracji w piaskownicy).
- **Nigdy nie zostawiaj działającego Tomcata po zakończeniu zadania** — zawsze `catalina.sh stop`
  (z ustawioną `CATALINA_PID`, patrz przepis 10) i usunięcie tymczasowego `CATALINA_BASE`; serwer
  ns341156 jest współdzielony przez wielu autorów/klientów, portów i procesów w tle nie zostawiamy.

## 8. Łączenie z innymi programami i weryfikacja wyniku

- **Łańcuch szybkiej nawigacji po małym/średnim projekcie:** `GTAGSLABEL=native-pygments gtags` →
  `global -x <symbol>` (definicja) → `global -rx <symbol>` (odwołania) → `htags` (jeśli wynik ma
  trafić do człowieka jako przeglądalna strona, nie tylko do dalszego przetwarzania przez agenta).
- **Weryfikacja kompletności indeksu:** porównaj liczbę plików wejściowych (`find katalog -type f
  | wc -l`) z liczbą wpisów `global -P` (lista ścieżek w indeksie) — rozbieżność sugeruje pliki
  pominięte przez wzorce ignorowania albo nierozpoznany format.
- **OpenGrok + weryfikacja bramką jakości:** `opengrok-indexer ... -q` (kod wyjścia 0 = sukces) →
  `find dane-opengrok/index -name "segments_*"` (potwierdzenie, że indeks Lucene faktycznie
  powstał) → (opcjonalnie) przepis 10 do potwierdzenia end-to-end, że wyszukiwanie faktycznie
  zwraca trafienia dla znanego symbolu.
- **Zamiast REST OpenGrok — szybki podgląd tekstowy tego samego katalogu:** `rg -n <wzorzec>
  katalog` albo `zoekt` (jeśli katalog już ma indeks zoekt) — tańsze niż stawianie Tomcata, gdy
  wystarczy jedno zapytanie.
- **Uzupełnienie o `ctags` samodzielnie:** `ctags -R -f tags katalog` daje prosty plik `tags` dla
  edytorów (vim/emacs) — komplementarne, nie konkurencyjne wobec `global`/OpenGrok, przydatne, gdy
  docelowym odbiorcą jest człowiek w edytorze, nie sam agent.

## 9. Licencja

- **OpenGrok**: Common Development and Distribution License (CDDL) w wersji 1.0 (plik
  `doc/LICENSE.txt` w katalogu instalacji: „Unless otherwise noted, all files in this
  distribution are released under the Common Development and Distribution License (CDDL), Version
  1.0 only") — wolna, komercyjna, plikowy copyleft (modyfikacje **plików** CDDL trzeba udostępniać
  na tej samej licencji, ale nie „zaraża" to oprogramowania, które z OpenGrok tylko korzysta jako z
  osobnego programu/serwisu, w odróżnieniu od GPL).
- **GNU GLOBAL** (`global`/`gtags`/`htags`): **GNU General Public License w wersji 3 lub
  późniejszej (GPLv3+)** — potwierdzone wprost banerem `global --version` („License GPLv3+: GNU
  GPL version 3 or later"). **To silny copyleft** — dotyczy dystrybucji/łączenia **kodu** samego
  GNU GLOBAL (np. gdybyś chciał wbudować jego bibliotekę w inny program i redystrybuować). Zwykłe
  **użycie** GNU GLOBAL jako niezależnego narzędzia wiersza poleceń do zbudowania indeksu i
  przeszukania cudzego (dowolnie licencjonowanego) kodu źródłowego **nie** nakłada GPL na ten
  indeksowany kod ani na jego wyniki wyszukiwania — ale jeśli zadanie klienta miałoby polegać na
  **redystrybucji zmodyfikowanego GNU GLOBAL** albo wplecenia jego kodu w inny produkt, zaznacz to
  wyraźnie jako ograniczenie copyleft wymagające konsultacji, zanim agent to zrobi.

## 10. Materiały uzupełniające

- `scripts/tomcat-demo.sh` — gotowy skrypt stawiający tymczasowy Tomcat z aplikacją OpenGrok na
  porcie lokalnym, odpytujący REST API i sprzątający po sobie (przepis 10).
- `references/tomcat-i-rest-api.md` — pełna lista endpointów REST OpenGrok istotnych w praktyce,
  szczegóły konfiguracji kontekstu Tomcat (`override`, `CATALINA_PID`) i pełna tabela pozostałych
  flag `gtags.conf`/`opengrok-indexer` spoza przeglądu w sekcji 4.
