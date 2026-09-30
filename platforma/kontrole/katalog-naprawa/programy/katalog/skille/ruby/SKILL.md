---
name: ruby
description: >
  Interpreter Ruby 3.4.11 z menedżerem pakietów RubyGems (polecenie `gem`) i menedżerem zależności
  projektu Bundler (polecenie `bundle`) na serwerze Danaco Nexus. Sięgaj po ten skill, gdy zadanie
  wymaga uruchomienia albo napisania skryptu w Ruby, instalacji gemu (`gem install`), obsługi
  projektu z plikiem `Gemfile` (`bundle install`, `bundle exec`), pracy z projektem Ruby on Rails,
  Jekyll albo fastlane (automatyzacja wydań aplikacji mobilnych), a także gdy trzeba sprawdzić albo
  naprawić błąd RubyGems/Bundlera (`LoadError`, `Gem::Exception`, konflikt wersji w `Gemfile.lock`).
license: >
  Ruby — podwójna licencja Ruby License / BSD-2-Clause (do wyboru). RubyGems i Bundler — MIT.
  Każdy zainstalowany gem ma własną, odrębną licencję — sprawdzaj indywidualnie przed użyciem
  w projekcie klienta (sekcja 8).
---

# ruby, gem, bundle — interpreter Ruby, RubyGems i Bundler

## 1. Do czego służy i kiedy sięgać

`ruby` to interpreter języka Ruby. Razem z nim na serwerze Nexusa działają dwa nierozłączne
narzędzia tego samego ekosystemu: `gem` (RubyGems — instalator bibliotek Ruby, zwanych gemami) i
`bundle` (Bundler — menedżer zależności **projektu**, czytający plik `Gemfile` i zamrażający wersje
w `Gemfile.lock`). Te trzy polecenia zawsze występują razem — nie ma sensu mówić o jednym bez
pozostałych, dlatego jeden skill obejmuje całość.

**Typowe zadania klienta, do których sięgasz po ten skill:**
- uruchomienie albo napisanie skryptu narzędziowego w Ruby (przetwarzanie tekstu, plików, danych —
  Ruby ma bardzo zwięzłą składnię do jednorazowych zadań tekstowych, konkurencyjną wobec Pythona),
- projekt **Ruby on Rails** (generatory, migracje, serwer deweloperski) — samo Rails ma na serwerze
  osobne polecenie `rails` (Rails 8), ale każdy projekt Rails to w środku zwykły `Gemfile` obsługiwany
  przez `bundle`,
- statyczna strona **Jekyll** (generator stron z Markdown, klasyczny wybór do blogów i dokumentacji),
- **fastlane** — automatyzacja budowania i wydań aplikacji mobilnych (Android/iOS), rozprowadzana
  jako gem, uruchamiana przez `bundle exec fastlane ...` w projekcie mobilnym,
- naprawa błędu Bundlera/RubyGems w projekcie klienta (`Gem::Exception`, `Could not find gem`,
  konflikt wersji w `Gemfile.lock`, brakujący gem w środowisku).

**Mocne strony:**
- Interpreter i Bundler działają w pełni lokalnie i bez sieci dla już zwendorowanych zależności —
  dobra baza pod pracę w piaskownicy agenta (sekcja 3).
- `bundle exec` daje **odtwarzalne** środowisko zależności per projekt (dokładne wersje z
  `Gemfile.lock`), niezależnie od tego, co jest zainstalowane globalnie w koncie użytkownika.
- RubyGems i Bundler honorują standardowe zmienne `HTTP_PROXY`/`HTTPS_PROXY` (zweryfikowane testem
  opisanym w sekcji 6) — nadają się do pracy za pośrednikiem sieciowym piaskownicy.
- Duży, dojrzały ekosystem gemów do zadań tekstowych, CLI, automatyzacji (fastlane), statycznych
  stron (Jekyll) i pełnych aplikacji webowych (Rails).

**Kiedy NIE używać i czym zastąpić:**
- Zadanie ogólne, niezwiązane z konkretnym projektem Ruby (przetwarzanie danych, skrypt jednorazowy,
  automatyzacja) i bez wymogu klienta „ma być w Ruby” → naturalnie prostszy wybór to
  `python (narzedzia)`/`node`/`bun` — dobieraj język do zadania, nie instaluj Ruby tam, gdzie
  wystarczy jedna linijka `jq`/`awk`/Pythona.
- Lintowanie/formatowanie kodu Ruby → osobne polecenie `rubocop` (już zainstalowane na serwerze,
  z autokorektą stylu i wykrywaniem błędów) — nie jest częścią tego skilla.
- Analiza kodu, przejście do definicji, podpowiedzi w edytorze → `ruby-lsp` (serwer języka Ruby
  Shopify, integruje się z RuboCop i Rails) — osobne polecenie, nie opisane tutaj.
- Pełny projekt Ruby on Rails „od zera” (generatory `rails new`, migracje, serwer) → polecenie
  `rails` ma własny skill; tu tylko wspominamy, że Rails w środku to zwykły `Gemfile`+`bundle`.
- Potrzeba innej wersji Ruby niż 3.4.11 (np. starszy projekt na 3.3) → `mise install ruby@3.3`
  (mise zarządza wieloma wersjami języków per projekt, patrz `/danaco/programy/kod/mise`), nie
  instaluj równoległego Ruby własnym sposobem.

## 2. Uruchamianie na serwerze Nexusa

```
ruby -v
# ruby 3.4.11 (2026-09-23 revision 592f1ffdb3) +PRISM [x86_64-linux]
gem -v
# 3.6.9
bundle -v
# Bundler version 2.6.9
```

Polecenia są w PATH przez `/danaco/programy/bin/{ruby,gem,bundle}` — proste wrappery przekazujące
wywołanie do rzeczywistej instalacji. Katalog rejestru/domeny: **web/ruby**
(`/danaco/programy/kod/ruby/program/mise/installs/ruby/3.4.11/`) — Ruby zarządzany przez **mise**
(menedżer wersji języków, `/danaco/programy/bin/mise`), zainstalowany jako gotowa binarka (bez
kompilacji `ruby-build`), z OpenSSL 3.5, Psych i zlib wbudowanymi. **Ten katalog instalacji Ruby
należy do roota i jest tylko do odczytu** — dlatego gemy nigdy nie instalują się „obok” interpretera,
tylko w katalogu użytkownika (patrz niżej).

**Katalog gemów użytkownika** (potwierdzone `gem env` na serwerze):
```
INSTALLATION DIRECTORY: /danaco/uzytkownik/admin/.local/share/gem/ruby/3.4.0
```
czyli dla dowolnego konta agenta: `~/.local/share/gem/ruby/3.4.0` — dokładnie tak, jak podaje
`/danaco/programy/INDEKS.md`. `gem install` bez żadnych dodatkowych flag zapisuje tam automatycznie (nie
trzeba `--user-install` — to jedyny zapisywalny katalog gemów, więc RubyGems używa go domyślnie).
Wykonywalne pliki instalowanych gemów (np. `rails`, `rubocop` po doinstalowaniu) trafiają do
`~/.local/share/gem/ruby/3.4.0/bin` — ta ścieżka jest już w `PATH` na serwerze.

**Zależności projektu przez Bundler**: konwencja z rejestru — w katalogu projektu
`bundle config set --local path vendor/bundle && bundle install` instaluje gemy **lokalnie w
projekcie** (`vendor/bundle/`), niezależnie od katalogu gemów użytkownika. To jest wzorzec
sandbox-bezpieczny: nie zależy od tego, czy `$HOME` jest zapisywalny w danym wywołaniu, cały stan
zależności leży w katalogu roboczym zadania i wraca jako część wyniku, jeśli agent tego potrzebuje.

Inne wersje Ruby na żądanie projektu klienta: `MISE_DATA_DIR=... mise install ruby@3.3` — nie
opisane szczegółowo w tym skillu (poza zakresem trzech poleceń `ruby`/`gem`/`bundle`), ale warto
wiedzieć, że opcja istnieje, gdy klient ma starszy projekt przypięty do Ruby 3.3.

## 3. Warunki pracy agenta

Dokładny tekst środowiska pracy agenta Nexusa (`run_program`):

> **Środowisko pracy**
> - `run_program` uruchamia program w piaskownicy. Widzi: katalog roboczy zadania (bieżący katalog,
>   do zapisu; znika po zadaniu, a nowe pliki wracają jako wyniki), `/danaco/programy` z programami,
>   modelami i materiałami, `/usr` i `/etc` — te trzy tylko do odczytu — oraz własny `/tmp`. Z
>   parametrem `strona` dochodzi szkic strony w `strona/`, z `projekt` projekt modułu Kod w
>   `projekt/` (tylko do odczytu). Nie widzi plików innych kont, danych i usług Nexusa (baza, chmura,
>   poczta), kodu serwera ani kluczy — nie szukasz ich.
> - Sieć tylko przez pośrednika: adresy publiczne na portach 80 i 443 (pakiety, dane, API). Sieci
>   prywatne, usługi i adresy serwera oraz inne porty dostają odmowę. Przeglądarce podajesz
>   `--proxy-server=http://127.0.0.1:3128`.
> - Liczy tylko procesor (wątków: liczba rdzeni dostępnych agentowi), bez karty graficznej: w
>   programach z modelami wybierasz CPU (`--device cpu`), a liczbę wątków ustawiasz według tej
>   liczby. Ciężkie modele serwer uruchamia po jednym, reszta czeka w kolejce; pamięć serwera jest
>   wspólna, więc duże dane dzielisz na części.
> - Limity `run_program`: czas `limit_s` domyślnie 600 s, najwyżej 3600 s; wyników najwyżej 40 plików
>   (więcej — `jako_zip`) i razem 1,5 GB; `pliki_tekstowe` razem do 200 000 znaków; z wyjścia programu
>   wraca ostatnie 6000 znaków — długie dzienniki zapisuj do pliku.
> - Modele AI leżą w katalogu modeli (według dziedzin: obraz, wideo, lektor, muzyka…) i programy
>   biorą je z dysku, bez pobierania. Materiały do projektów (kroje, ikony, szablony, grafika,
>   dźwięki, 3D) leżą w katalogach zasobów.
> - Ekranu serwera w piaskownicy nie ma: program z oknem uruchamiasz przez `xvfb-run -a`, który daje
>   mu własny ekran na czas wywołania.
> - Kosza też nie ma: `rm` kasuje od razu, ale tylko w katalogu roboczym. Pliki użytkownika dostajesz
>   jako kopie, więc oryginałów w rozmowie i w chmurze nie zmienisz ani nie usuniesz.

(W oryginalnym szablonie instrukcji agenta liczba wątków, katalog modeli i katalogi zasobów są
zmiennikami `{rdzenie}`/`{modele}`/`{zasoby}` wypełnianymi w locie przy starcie zadania — tu podane
opisowo dla czytelności, treść merytoryczna jest identyczna.)

**Co to znaczy konkretnie dla `ruby`/`gem`/`bundle`:**

- **Interpreter i `bundle exec` na już zwendorowanych zależnościach działają w 100% bez sieci** —
  to czysto lokalny proces CPU, bez okna, bez modeli. Nie potrzebujesz `xvfb-run` ani `--device cpu`
  — te uwagi z ogólnej instrukcji nie dotyczą tego skilla.
- **`gem install`/`bundle install` (pierwsze pobranie zależności) wymagają sieci** do
  `https://rubygems.org/` — to adres publiczny na porcie 443, więc **w zasadzie** mieści się w
  regule „adresy publiczne na portach 80/443 przez pośrednika”. Ustaw `HTTPS_PROXY=http://127.0.0.1:3128`
  i `HTTP_PROXY=http://127.0.0.1:3128` przed wywołaniem — **zweryfikowane bezpośrednim testem na
  ns341156, że zarówno `gem`, jak i `bundle` honorują te zmienne** (podstawiony nieistniejący adres
  proxy `127.0.0.1:1` powodował natychmiastowy błąd `ECONNREFUSED` kierowany właśnie przez ten
  adres, czyli oba narzędzia faktycznie próbują łączyć się przez wskazany pośrednik, nie omijają go).
  **Zastrzeżenie uczciwości**: to dowodzi mechanizmu, nie końcowego sukcesu — testy wykonywałem z
  powłoki SSH administratora, która ma zwykle pełniejszy dostęp do sieci niż piaskownica
  `run_program`, i w tej powłoce SSH nie było żadnego działającego pośrednika na porcie 3128 do
  przetestowania „do końca”. Realne działanie `gem install`/`bundle install` przez rzeczywisty
  pośrednik `127.0.0.1:3128` w piaskownicy agenta pozostaje niezweryfikowane wprost.
- **Katalog roboczy zadania jest tymczasowy** — gemy zainstalowane do `~/.local/share/gem` albo do
  `vendor/bundle` w katalogu projektu **nie przetrwają do następnego, osobnego zadania**. W ramach
  jednego zadania (wielu kolejnych wywołań `run_program` w tym samym katalogu roboczym) `vendor/bundle`
  raz zainstalowany zostaje na miejscu do końca zadania — nie trzeba go instalować ponownie przy
  każdym pojedynczym wywołaniu polecenia w tym samym zadaniu (patrz przepis 3.8–3.9 o `bundle cache`).
  Nie zakładaj jednak, że coś zainstalowane dziś będzie dostępne w zupełnie innym zadaniu jutro.
- **Jeśli `$HOME` w danym wywołaniu piaskownicy nie jest zapisywalny** albo agent chce mieć
  zależności w pełni w katalogu roboczym (żeby np. wróciły jako wynik zadania) —
  `GEM_HOME=$PWD/gemy GEM_PATH=$PWD/gemy gem install ...` instaluje gem w dowolnym wskazanym,
  zapisywalnym katalogu; zweryfikowane działa identycznie jak instalacja domyślna (przepis 3.7).
- **Brak GPU nie ma tu znaczenia** — żadne z tych trzech narzędzi nie korzysta z karty graficznej.
- **Limit 6000 znaków zwracanego wyjścia**: `gem install`/`bundle install` z wieloma zależnościami
  (np. duży `Gemfile` projektu Rails) potrafią wypisać długi log — przekieruj do pliku
  (`bundle install > log.txt 2>&1`) i wypisz tylko istotny fragment, jeśli log może przekroczyć limit.
- **Brak dostępu do sekretów** oznacza, że agent nie uwierzytelni się do prywatnego źródła gemów
  firmy klienta (własny serwer Gemfury/Artifactory z tokenem) — działają tylko publiczne gemy z
  `rubygems.org`.

## 4. Przegląd opcji istotnych w praktyce

**`ruby`** — najważniejsze flagi jednolinijkowe:

| Flaga | Działanie |
|---|---|
| `-e KOD` | Wykonuje `KOD` podany wprost w wierszu poleceń, bez pliku `.rb`. |
| `-c plik.rb` | Sprawdza tylko składnię (`Syntax OK`/błąd), nie uruchamia programu — szybka bramka przed wykonaniem wygenerowanego kodu. |
| `-n` | Owija kod w pętlę `while gets(); ... end` — do przetwarzania wejścia linia po linii jak `sed`/`awk`. |
| `-p` | Jak `-n`, ale dodatkowo wypisuje `$_` po każdej iteracji (przydatne do prostych filtrów tekstu). |
| `-r BIBLIOTEKA` | Ładuje bibliotekę przed wykonaniem (`-rjson`, `-rcsv`) — potrzebne przy `-e`/`-n`/`-p`, bo tam nie ma osobnej linii `require`. |
| `-S POLECENIE` | Szuka `POLECENIE` na ścieżkach gemów (np. `ruby -S rails ...`) zamiast w systemowym `PATH`. |
| `-w` | Włącza dodatkowe ostrzeżenia składniowe/stylistyczne. |
| `--version` / `-v` | Wersja interpretera. |

**`gem`** — podkomendy istotne w praktyce:

| Podkomenda | Działanie |
|---|---|
| `gem install NAZWA` | Instaluje gem do katalogu użytkownika. `--no-document`/`-N` pomija generowanie dokumentacji RDoc (szybciej, mniej plików — **zawsze dodawaj w piaskownicy**). |
| `gem list [WZORZEC]` | Lista zainstalowanych gemów (lokalnie), opcjonalnie filtrowana. |
| `gem specification NAZWA` | Pełne metadane gema **już zainstalowanego** (w tym `licenses:`, `dependencies:`) — pierwszy krok przed użyciem gema w projekcie klienta. |
| `gem uninstall NAZWA` | Usuwa gem z katalogu użytkownika. |
| `gem env` | Pełna konfiguracja środowiska RubyGems — katalogi instalacji, źródła zdalne, ścieżki wykonywalne. |
| `gem contents NAZWA` | Lista plików zainstalowanego gema (do inspekcji, co faktycznie dostarcza). |
| `gem update NAZWA` | Aktualizuje gem do najnowszej wersji zgodnej z ograniczeniami. |
| `-p`, `--http-proxy [URL]` | Jawne wskazanie pośrednika HTTP (alternatywa dla zmiennych środowiskowych). |

**`bundle`** — podkomendy istotne w praktyce:

| Podkomenda | Działanie |
|---|---|
| `bundle init` | Tworzy szkieletowy `Gemfile` w bieżącym katalogu. |
| `bundle config set --local path vendor/bundle` | Ustawia **lokalną** (per katalog projektu, zapisaną w `.bundle/config`) ścieżkę instalacji zależności — wzorzec zalecany w piaskownicy. |
| `bundle install` | Rozwiązuje i instaluje zależności z `Gemfile`, zapisuje dokładne wersje w `Gemfile.lock`. |
| `bundle install --local` | Instaluje **wyłącznie** z lokalnego cache'u (`vendor/cache` albo already-installed), bez żadnego zapytania sieciowego — wymaga wcześniejszego `bundle install`/`bundle cache`. |
| `bundle cache` | Kopiuje pliki `.gem` użytych zależności do `vendor/cache/` w projekcie — podstawa późniejszej pracy offline tym samym `bundle install --local`. |
| `bundle exec POLECENIE` | Uruchamia `POLECENIE` (skrypt Ruby, binarkę gema) w kontekście dokładnych wersji z `Gemfile.lock` — **zawsze używaj do uruchamiania czegokolwiek w projekcie z Bundlerem**, żeby nie sięgnąć przypadkiem po inną, globalnie zainstalowaną wersję gema. |
| `bundle list` | Lista gemów wynikających z `Gemfile.lock` (po rozwiązaniu zależności). |
| `bundle show NAZWA` | Ścieżka instalacji konkretnego gema z bundla. |
| `bundle check` | Sprawdza (bez instalowania), czy wszystkie zależności z `Gemfile` są już spełnione lokalnie. |
| `bundle outdated` | Lista gemów, dla których istnieje nowsza wersja niż w `Gemfile.lock`. |

## 5. Przepisy krok po kroku (przetestowane na ns341156)

Próby w `ruby/proby/`. Katalog roboczy: `~/tmp/skille-proby/ruby/`.

### 5.1 Wersja i lokalizacja środowiska
```
ruby -v && gem -v && bundle -v
```
Wynik: `ruby 3.4.11 (2026-09-23 revision 592f1ffdb3) +PRISM [x86_64-linux]`, `3.6.9`, `Bundler
version 2.6.9` — natychmiastowo. `gem env` potwierdza katalog instalacji gemów
`/danaco/uzytkownik/admin/.local/share/gem/ruby/3.4.0` (czyli `~/.local/share/gem/ruby/3.4.0`).

### 5.2 Mały skrypt `.rb` i sprawdzenie składni przed uruchomieniem
```ruby
# kolorowy.rb
require 'colorize'
puts "Nexus działa poprawnie".green
puts "Polskie znaki: żółw, straż, łódź, gęś, przyjaźń".cyan
```
```
ruby -c kolorowy.rb   # Syntax OK — bramka przed uruchomieniem wygenerowanego kodu
ruby kolorowy.rb
```
Wynik: `Syntax OK`, potem tekst wypisany w kolorze (kody ANSI), polskie znaki poprawnie (UTF-8
domyślne w Ruby 3.4). **Uwaga licencyjna do tego konkretnego gema — patrz przepis 5.6.**

### 5.3 Jednolinijkowce do przetwarzania tekstu (bez pliku `.rb`)
```
echo -e "linia1\nlinia2\nlinia3" | ruby -ne 'puts $_.upcase'
```
Wynik: `LINIA1`, `LINIA2`, `LINIA3` — `-n` owija w pętlę czytającą stdin linia po linii, bez
potrzeby pisania osobnego skryptu. Przydatne do szybkich filtrów w potoku poleceń, analogicznie do
`sed`/`awk`, ale z pełną składnią Ruby po prawej stronie.

### 5.4 Pułapka: `require 'csv'` nie działa domyślnie od Ruby 3.4 — naprawa
```
ruby -rcsv -e 'CSV.foreach("dane.csv", headers: true) { |r| puts r.to_h }'
```
Wynik **błędu** przy czystym środowisku: `cannot load such file -- csv (LoadError)` z ostrzeżeniem
`csv is not part of the default gems starting from Ruby 3.4.0. Install csv from RubyGems.` — biblioteka
`csv`, dawniej wbudowana, od Ruby 3.4 jest zwykłym gemem do doinstalowania. Naprawa potwierdzona
testem:
```
gem install csv --no-document -N
ruby -rcsv -e 'CSV.foreach("dane.csv", headers: true) { |r| puts r.to_h }'
```
Po instalacji (poniżej sekundy) polecenie działa poprawnie, np. dla `dane.csv` z nagłówkiem
`a,b,c`: `{"a" => "1", "b" => "2", "c" => "3"}` dla każdego wiersza. **Ten sam problem dotyczy innych
bibliotek wycofanych z domyślnego zestawu w nowszych Ruby** (m.in. `racc`, `webrick` w wybranych
wersjach) — jeśli `require` rzuca `LoadError` z podobnym ostrzeżeniem, pierwszy krok to
`gem install <nazwa>`, nie debugowanie logiki skryptu.

### 5.5 Instalacja gema do katalogu użytkownika
```
gem install rainbow --no-document -N
```
Wynik: `Successfully installed rainbow-3.1.1`, `1 gem installed`, w **0,42 s** (sieć bezpośrednia z
powłoki SSH testowej — patrz zastrzeżenie w sekcji 3 o różnicy wobec piaskownicy agenta). Plik
wylądował w `/danaco/uzytkownik/admin/.local/share/gem/ruby/3.4.0/gems/rainbow-3.1.1`, potwierdzone
`gem list rainbow` → `rainbow (3.1.1)`.

### 5.6 Sprawdzenie licencji gema przed użyciem w projekcie klienta
```
gem specification rainbow | grep -A2 licens
gem specification colorize | grep -A2 licens
```
Wynik: `rainbow` → `licenses: - MIT` (bez zależności uruchomieniowych — dobry wybór domyślny do
kolorowania tekstu w konsoli). `colorize` (gem użyty w przepisie 5.2) → **`licenses: - GPL-2.0`** —
zadeklarowana licencja silnie copyleftowa, mimo że to popularny, „niewinnie wyglądający” gem
deweloperski. **Zawsze sprawdzaj `gem specification NAZWA` przed dodaniem gema do projektu
klienta** — nazwa i popularność gema nic nie mówią o jego licencji. Do projektu komercyjnego klienta
w praktyce identycznego zadania (kolorowanie tekstu w terminalu) używaj `rainbow`, nie `colorize`.

### 5.7 Instalacja do własnego katalogu (`GEM_HOME`) — gdy `$HOME` nie jest pewny
```
mkdir -p gemy-lokalne
GEM_HOME="$PWD/gemy-lokalne" GEM_PATH="$PWD/gemy-lokalne" gem install rainbow --no-document -N
```
Wynik: instalacja powiodła się identycznie, plik wylądował w `gemy-lokalne/gems/rainbow-3.1.1`
wewnątrz katalogu roboczego zadania — przydatne, gdy agent chce mieć całą zależność jawnie w
katalogu, który i tak wraca jako wynik zadania, zamiast polegać na `$HOME` poza katalogiem roboczym.

### 5.8 Projekt z `Gemfile`: `bundle init`, ścieżka lokalna, instalacja
```
bundle init
echo 'gem "rainbow", "~> 3.1"' >> Gemfile
bundle config set --local path vendor/bundle
bundle install
```
Wynik: `Gemfile` utworzony z komentarzem-przykładem `# gem "rails"`, po dopisaniu zależności
`bundle install` w **1,15 s** zwraca `Bundle complete! 1 Gemfile dependency, 2 gems now installed.
Bundled gems are installed into ./vendor/bundle` (2 gemy, bo Bundler jest zależnością samego
Bundlera). `.bundle/config` zawiera `BUNDLE_PATH: "vendor/bundle"`, a `Gemfile.lock` zapisuje
dokładną wersję (`rainbow (3.1.1)`) — od teraz `bundle install` w tym katalogu zawsze da identyczny
zestaw wersji, niezależnie od tego, co jest zainstalowane globalnie.

### 5.9 Uruchomienie skryptu w kontekście Bundlera
```ruby
# raport.rb
require "bundler/setup"
require "rainbow"
puts Rainbow("Raport wygenerowany przez agenta Nexusa").green.bold
```
```
bundle exec ruby raport.rb
```
Wynik: tekst wypisany pogrubioną zielenią, w **0,15 s**. `require "bundler/setup"` na początku
skryptu gwarantuje, że `require "rainbow"` załaduje dokładnie wersję z `Gemfile.lock`, a nie
przypadkową inną wersję zainstalowaną gdzie indziej w systemie — to jest właściwy powód istnienia
Bundlera, nie tylko wygoda instalacji.

### 5.10 Przegląd zależności projektu (`bundle list`, `bundle show`)
```
bundle list
bundle show rainbow
```
Wynik: `Gems included by the bundle: * rainbow (3.1.1)`, potem pełna ścieżka instalacji
(`.../vendor/bundle/ruby/3.4.0/gems/rainbow-3.1.1`) — szybka bramka „czego dokładnie używa ten
projekt i skąd”, przydatna przy przejmowaniu nieznanego projektu klienta.

### 5.11 Praca offline w obrębie jednego zadania: `bundle cache` + `bundle install --local`
```
bundle cache
rm -rf vendor/bundle
HTTPS_PROXY=http://127.0.0.1:1 HTTP_PROXY=http://127.0.0.1:1 bundle install --local
```
Wynik: `bundle cache` kopiuje `rainbow-3.1.1.gem` do `vendor/cache/` (`Updating files in
vendor/cache`). Po usunięciu `vendor/bundle` i wymuszeniu **celowo zepsutego** adresu pośrednika
(`127.0.0.1:1` — nic tam nie nasłuchuje), `bundle install --local` mimo to kończy się sukcesem:
`Installing rainbow 3.1.1`, `Bundle complete!` — **dowód, że przy raz zwendorowanym `vendor/cache`
ponowna instalacja w tym samym zadaniu nie wymaga w ogóle sieci**. Wzorzec dla dłuższych zadań: na
początku zadania `bundle install` (z siecią), później w kolejnych krokach tego samego zadania
`bundle install --local` albo od razu `bundle exec` (który i tak korzysta z już zainstalowanego
`vendor/bundle`, bez potrzeby ponownego `install`).

### 5.12 `rake` i `irb` z rdzenia Rubiego
```
rake --version
rake -T
irb --version
```
`rake` (13.2.1) i `irb` są w `PATH` przez nakładki `/danaco/programy/bin/{rake,irb}`: nakładki dodają
do `GEM_PATH` katalog gemów samego Rubiego, więc `rake` dołączony do Ruby 3.4 działa bez `bundle`.
W projekcie z `Gemfile` nadal używaj `bundle exec rake -T` – wtedy rake pochodzi z pakietu projektu
(bez `rake` w `Gemfile` Bundler odpowie: `can't find executable rake for gem rake ... perhaps you meant
to add it to your Gemfile?` – dopisz `gem "rake"`). Zadania z pliku `Rakefile` wołasz `rake <zadanie>`.

`irb` to interaktywna konsola (REPL) – dla agenta bez terminala interaktywnego bezpieczne jest tylko
`irb --version`; wyrażenia i skrypty liczy `ruby -e` albo `ruby plik.rb`. Gemy konta (`GEM_HOME` = `~/.local/share/gem/ruby/3.4.0`) muszą być spójne: `irb` 1.18 i `rdoc` 8.0
konta wymagają gemu `rbs` >= 4.0 (jest zainstalowany); przy `UnsatisfiableDependencyError` napraw to
poleceniem `gem install rbs`.

### 5.13 Przetwarzanie danych z biblioteki standardowej (`json`, bez sieci)
```
ruby -rjson -e 'puts JSON.generate({"status" => "ok", "polskie" => "źródło"})'
```
Wynik: `{"status":"ok","polskie":"źródło"}` — w przeciwieństwie do `csv` (przepis 5.4), `json` wciąż
jest częścią domyślnego zestawu w Ruby 3.4 i działa bez żadnej dodatkowej instalacji; dobry,
szybki sposób budowania odpowiedzi/raportów JSON ze skryptu Ruby bez zależności zewnętrznych.

### 5.14 Kontrola wersji Ruby wymaganej przez projekt klienta
```
ruby -e 'puts RUBY_VERSION; puts RUBY_PLATFORM'
```
Wynik: `3.4.11`, `x86_64-linux`. Jeśli plik `.ruby-version` albo `Gemfile` klienta wskazuje inną
gałąź (np. `3.3`), sprawdź to przed instalacją zależności — Bundler i tak odmówi instalacji gemów z
natywnymi rozszerzeniami skompilowanymi pod inną wersję ABI Ruby.

## 6. Jakość, wydajność na CPU, limity, pułapki

- **Wydajność**: start interpretera i proste operacje to pojedyncze dziesiątki milisekund;
  `gem install`/`bundle install` małych, czysto rubinowych gemów (bez rozszerzeń natywnych w C) —
  rząd 0,2–1,2 s przy sieci bezpośredniej (5.5, 5.8). Gemy z rozszerzeniami natywnymi (np. `nokogiri`)
  wymagają kompilacji C przy instalacji — środowisko ma do tego narzędzia (potwierdzone w README
  instalacji: `bundle install` z `nokogiri` 1.19 przechodzi poprawnie), ale licz się z dłuższym
  czasem (sekundy, nie ułamki sekundy) i **uruchamiaj taką instalację pod `nice -n 19 ionice -c3`**,
  jeśli spodziewasz się realnej kompilacji C, zgodnie z ogólną zasadą dla cięższych procesów.
  Zwykłe `gem install`/`bundle install` czystych gemów Ruby **nie wymaga** `flock`/`nice`/`timeout` —
  to lekkie operacje sieciowo-dyskowe, nie obliczeniowe.
- **`require 'csv'` (i podobne) nie działają „z pudełka” w Ruby 3.4** (5.4) — to najczęstsza
  niespodzianka dla kogoś przyzwyczajonego do starszych wersji Ruby, gdzie `csv` zawsze był wbudowany.
  Sprawdzaj komunikat `LoadError` pod kątem frazy „is not part of the default gems” zanim uznasz to
  za błąd logiki skryptu.
- **Sprawdzaj licencję KAŻDEGO gema przed użyciem w projekcie klienta** (5.6) — popularność i
  „niewinna” funkcja (kolorowanie tekstu, formatowanie) nic nie mówią o licencji; `colorize` (GPL-2.0)
  i `rainbow` (MIT) robią niemal to samo, ale mają zupełnie inne konsekwencje prawne przy
  dystrybucji projektu klienta.
- **Ryzykowne jest niejawne poleganie na globalnym stanie gemów użytkownika** zamiast jawnego
  `Gemfile` + `bundle exec` — zawsze preferuj to drugie w projekcie klienta, żeby wynik był
  odtwarzalny niezależnie od tego, co akurat jest zainstalowane globalnie na koncie.
- **`bundle install --local` wymaga wcześniejszego zasilenia cache'u** (`bundle cache` albo zwykłe
  `bundle install` z siecią) — użyty na zupełnie świeżym katalogu bez `vendor/cache` i bez
  `vendor/bundle` kończy się błędem, nie cichym sukcesem.
- **Domyślny katalog instalacji Ruby jest tylko do odczytu** (należy do roota) — nie próbuj
  instalować gemów „obok” interpretera ani modyfikować plików w
  `/danaco/programy/kod/ruby/program/...`; jedyny zapisywalny cel to katalog gemów użytkownika albo
  jawnie wskazany `GEM_HOME`/`vendor/bundle`.
- **Poziom jakości dla kodu Ruby dostarczanego klientowi**: uruchom `ruby -c` jako minimalną bramkę
  składniową przed dostarczeniem wygenerowanego skryptu; dla większych projektów klienta odsyłaj do
  osobnego skilla `rubocop` (styl, błędy, złożoność) — ten skill nie zastępuje lintera.

## 7. Łączenie z innymi programami i weryfikacja wyniku

- **Rails**: każdy projekt Rails to pod spodem zwykły `Gemfile` — `bundle install` w katalogu
  projektu, potem `bin/rails server`/`bin/rails console` przez `bundle exec` (albo bezpośrednio,
  Rails 8 generuje `bin/rails` jako binstub uruchamiający się przez Bundlera automatycznie). Samo
  `rails new` ma osobny skill (`rails`).
- **fastlane** (automatyzacja Android/iOS): typowy `Gemfile` klienta zawiera `gem "fastlane"`; po
  `bundle install` uruchamiasz przez `bundle exec fastlane <tor>` — nigdy gołe `fastlane`, bo projekt
  mobilny zwykle przypina konkretną wersję fastlane w `Gemfile.lock` dla powtarzalności wydań.
  Fastlane w typowym użyciu łączy się z Google Play/App Store Connect — w piaskownicy agenta
  ogranicz się do kroków lokalnych (budowanie, testy, walidacja konfiguracji `Fastfile`), bez
  zakładania dostępu do kont deweloperskich.
- **Jekyll**: `Gemfile` z `gem "jekyll"`, `bundle exec jekyll build` generuje statyczną stronę do
  `_site/` — wynik możesz od razu zweryfikować przez `vnu _site/index.html` (walidacja HTML) albo
  `lychee _site/` (sprawdzenie odnośników), oba już opisane w innych skillach serwera.
- **RuboCop**: po napisaniu/poprawieniu kodu Ruby w projekcie klienta uruchom osobne polecenie
  `rubocop` (własny skill) jako bramkę jakości — ten skill dostarcza tylko interpreter i zależności,
  nie lintuje.
- **Weryfikacja wyniku bez dodatkowych narzędzi**:
  - `ruby -c plik.rb` → `Syntax OK` jako pierwsza, tania bramka przed uruchomieniem czegokolwiek
    wygenerowanego.
  - `echo $?` po `gem install`/`bundle install`/`bundle exec` — kod wyjścia `0` jako podstawowy
    sygnał sukcesu; przy błędach RubyGems/Bundler zwykle też wypisują czytelny komunikat na stderr.
  - `bundle check` — szybkie potwierdzenie, że stan `vendor/bundle` faktycznie odpowiada
    `Gemfile`/`Gemfile.lock`, zanim uruchomisz coś, co miałoby z tego korzystać.
  - `gem list` / `bundle list` po instalacji — potwierdzenie, że oczekiwany gem faktycznie się
    pojawił we właściwej wersji.

## 8. Licencja

- **Ruby**: podwójna licencja — **Ruby License** lub **BSD-2-Clause**, do wyboru używającego;
  potwierdzone dokumentacją instalacji na serwerze (`README.md` katalogu `web/ruby`:
  „Licencja: Ruby License / BSD-2-Clause”) oraz `ruby --copyright` (Copyright (C) 1993-2026 Yukihiro
  Matsumoto). Brak ograniczeń użycia komercyjnego przy żadnej z dwóch opcji.
- **RubyGems i Bundler**: licencja **MIT** — potwierdzone `gem specification bundler | grep licens`
  (`licenses: - MIT`) oraz dokumentacją instalacji. Bez ograniczeń komercyjnych.
- **Każdy zainstalowany gem ma własną, niezależną licencję** — nie zakładaj automatycznie MIT.
  Zweryfikowane różnice na dwóch pozornie równoważnych gemach z tego samego zadania (kolorowanie
  tekstu w terminalu): `rainbow` → MIT, `colorize` → **GPL-2.0** (silny copyleft). Zawsze
  `gem specification NAZWA | grep -A2 licens` przed dodaniem nowego gema do projektu klienta,
  zwłaszcza gdy projekt ma trafić do dystrybucji komercyjnej. Gemy z licencją GPL/AGPL albo
  „no commercial use” wymagają wyraźnego ostrzeżenia klienta przed użyciem w produkcie komercyjnym.
