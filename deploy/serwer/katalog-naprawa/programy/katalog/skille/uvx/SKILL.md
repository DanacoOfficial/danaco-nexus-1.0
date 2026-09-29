---
name: uvx
description: Uruchamia narzędzie wiersza poleceń z pakietu Python bez instalowania go na stałe w projekcie ani globalnie — pobiera (albo bierze z pamięci podręcznej) pakiet do tymczasowego, izolowanego środowiska i od razu wykonuje jego polecenie. Sięgaj po ten skill, gdy trzeba jednorazowo albo okazjonalnie uruchomić narzędzie Python dostępne na PyPI, którego nie ma w `/danaco/programy/bin` (np. mały, rzadko używany konwerter, generator, linter niszowej biblioteki), gdy trzeba przetestować konkretną wersję narzędzia bez podmieniania systemowej instalacji, albo gdy jedno polecenie ma zależności, które kolidowałyby z innym środowiskiem Python na serwerze. NIE instaluj przez to nowych stałych odpowiedników już obecnych programów serwera — najpierw sprawdź wykaz poleceniem `programy <temat>`, `uvx` jest na wyjątkowe, jednorazowe potrzeby, nie zamiennik katalogu `/danaco/programy`.
---

# uvx — jednorazowe uruchamianie narzędzi Python bez instalacji

## Do czego służy i mocne strony

`uvx` to skrót/alias `uv tool run` — część zestawu `uv` (bardzo szybki menedżer pakietów i środowisk
Python w Rust). Zamiast `pip install jakies-narzedzie && jakies-narzedzie ...`, `uvx` robi to jednym
poleceniem: tworzy tymczasowe, w pełni izolowane środowisko wirtualne, instaluje w nim żądany pakiet
(z pamięci podręcznej, jeśli już był pobrany — patrz niżej), uruchamia jego polecenie i (w typowym
użyciu) nie zostawia trwałego śladu w systemie poza pamięcią podręczną `uv`.

Mocne strony:
- **Zero zanieczyszczania środowisk** — narzędzie uruchomione przez `uvx` nie trafia do żadnego
  `site-packages` używanego przez inny kod; nie ma ryzyka konfliktu zależności między jednorazowym
  narzędziem a środowiskami domenowymi serwera (`/danaco/programy/<dziedzina>/<program>/srodowisko/`, np. `dzwiek/python-dzwiek/srodowisko/`).
- **Bardzo szybkie przy trafieniu w pamięć podręczną** — zmierzone przed przeprowadzką serwera, nieponowione w tej weryfikacji: drugie i
  kolejne uruchomienie tego samego pakietu (`cowsay`) zajęło **3 ms** („Installed 1 package in 3ms"),
  bo `uv` trzyma rozpakowane koła (wheels) w globalnej pamięci podręcznej
  (`UV_CACHE_DIR=/danaco/cache/uv`, na tym serwerze już **5,7 GB** danych) i przy kolejnym użyciu
  tylko linkuje pliki zamiast pobierać/budować od nowa.
- **Wybór dokładnej wersji bez zmiany reszty systemu**: `uvx pakiet==1.2.3 ...` uruchamia dokładnie tę
  wersję, niezależnie od tego, co jest zainstalowane gdziekolwiek indziej.
- **`--with`/`--with-requirements`** — dorzuca dodatkowe zależności do tego samego tymczasowego
  środowiska, gdy narzędzie potrzebuje wtyczki/pluginu, którego nie deklaruje jako zależność domyślną.
- **`--from`** — uruchom polecenie o innej nazwie niż nazwa pakietu, który je dostarcza (np. pakiet
  `pakiet-x` instaluje polecenie `narzedzie-y`).

## Kiedy NIE używać i czym zastąpić

- **Program już jest w `/danaco/programy`** — sprawdź najpierw wykaz poleceniem `programy <temat>`
  (ponad tysiąc programów). Zasada serwera: „Nie instaluj własnych odpowiedników" — `uvx` nie jest wyjątkiem od
  tej zasady, tylko wentylem bezpieczeństwa na rzeczy, których naprawdę nie ma i nie opłaca się dodawać
  na stałe (katalog `/danaco/programy/<nazwa>`, polecenie w `bin`, wpis w rejestrze — `/danaco/programy/katalog/README.md`).
- **Narzędzie używane często/w produkcji** — jeśli okaże się, że jedno „jednorazowe" narzędzie jest
  wołane regularnie, właściwym krokiem jest dodanie go na stałe do `/danaco/programy` (własny katalog,
  wpis w rejestrze, `zbuduj_indeks.py`), nie trzymanie stałej zależności na `uvx` przy każdym
  wywołaniu (narzut sieci/cache przy pierwszym uruchomieniu na nowym serwerze, zależność od
  dostępności PyPI przez pośrednika).
- **Uruchamianie skryptu projektu z jego własnymi zależnościami** (np. `pyproject.toml` projektu
  Nexusa) — to `uv run` (inne polecenie tej samej rodziny `uv`, poza zakresem tego skilla), nie `uvx`.
  `uvx` jest do **narzędzi z PyPI**, nie do uruchamiania kodu własnego projektu.
- **Instalacja biblioteki do importu w kodzie** — `uvx` uruchamia **polecenia** (entry pointy
  konsolowe), nie instaluje bibliotek do importowania gdzie indziej; do tego służą środowiska
  domenowe serwera (`/danaco/programy/<dziedzina>/<program>/srodowisko/`) albo `uv pip install` w konkretnym venvie.

## Uruchamianie na serwerze Nexusa

Polecenie: `uvx` (katalog `kod/python/uv/uvx` w nowym układzie, plik wykonywalny w
`/danaco/programy/bin`, jest w `PATH`). Zweryfikowana wersja: `uvx --version` →
**uvx 0.12.13 (x86_64-unknown-linux-gnu)**.

**Sieć**: `uvx` domyślnie łączy się z PyPI, żeby sprawdzić/pobrać pakiet — w piaskownicy agenta sieć
jest dostępna tylko przez pośrednika (zgodnie z zasadami izolacji agenta), więc pierwsze pobranie
nowego pakietu zależy od tego, czy pośrednik przepuszcza ruch do PyPI. **Pamięć podręczna jest
współdzielona i już zawiera bardzo dużo pakietów** (5,7 GB w `/danaco/cache/uv` w chwili testu) —
przy popularnych narzędziach (np. `cowsay`, `rich`) trafienie w cache jest bardzo prawdopodobne i
wtedy `uvx` działa w pełni offline i w milisekundach. Sprawdzaj cache przed założeniem, że coś wymaga
sieci: `--offline` wymusza brak sieci i jasno pokaże błąd, jeśli pakietu nie ma jeszcze w cache.

Dysk serwera jest współdzielony i ograniczony — **nie pobieraj dużych pakietów** (biblioteki ML z ciężkimi zależnościami
binarnymi) przez `uvx` bez wyraźnej potrzeby; dla małych narzędzi (typowy przypadek użycia `uvx`) narzut
jest znikomy (pojedyncze/kilkanaście MB na pakiet).

## Przegląd opcji istotnych w praktyce

```
uvx [OPCJE] POLECENIE[==WERSJA] [ARGUMENTY_POLECENIA...]
```

- `PAKIET==WERSJA` — dokładna wersja, np. `uvx cowsay==6.1 -t "Test"`. Przetestowano: zainstalował i
  uruchomił dokładnie wskazaną wersję niezależnie od tego, co było w cache z poprzedniego testu.
- `--from PAKIET POLECENIE` — gdy nazwa polecenia różni się od nazwy pakietu na PyPI, albo gdy chcesz
  jawnie oddzielić „skąd wziąć" od „co uruchomić". Przetestowano: `uvx --from cowsay cowsay -t "..."`
  działa identycznie jak skrócona forma `uvx cowsay -t "..."` (bo tu nazwy się pokrywają) — ta forma
  jest niezbędna, gdy się **nie** pokrywają.
- `-w`, `--with PAKIET` — dorzuca dodatkową zależność do środowiska tymczasowego bez zmiany
  deklarowanych zależności głównego pakietu. Przetestowano: `uvx --with rich cowsay -t "..."`
  zainstalował 5 pakietów (cowsay + rich + zależności rich) w 4 ms z cache i uruchomił polecenie
  normalnie.
- `--with-requirements PLIK` — jak wyżej, ale lista zależności z pliku `requirements.txt`.
- `--python WERSJA` — wymuś konkretną wersję interpretera Pythona (np. `--python 3.12`) do
  utworzenia środowiska tymczasowego, niezależnie od domyślnej wersji systemowej. Przetestowano:
  `--python 3.12` uruchomił się poprawnie na tym serwerze (dostępne interpretery zarządzane przez uv:
  3.12.14 i 3.13.15, patrz `programy -p "python 3.12 / 3.13"`).
- `--isolated` — ignoruje już zainstalowane narzędzia (np. jeśli coś zostało trwale zainstalowane
  przez `uv tool install`) i zawsze buduje czyste środowisko od zera dla tego wywołania.
- `--offline` — zero prób sieciowych; przydatne do sprawdzenia „czy to jest już w cache" bez ryzyka
  oczekiwania na sieć przez pośrednika.
- `--no-progress` — bez paska postępu (czystszy log przy wywołaniu przez agenta/skrypt).
- `--env-file PLIK` / `--no-env-file` — wczytanie zmiennych środowiskowych z `.env` dla uruchamianego
  polecenia (albo jawne wyłączenie tego zachowania).
- `--directory ŚCIEŻKA` — zmień katalog roboczy przed uruchomieniem, bez potrzeby `cd` w powłoce.
- `-n`, `--no-cache` — pomiń pamięć podręczną, użyj katalogu tymczasowego tylko na czas tego
  wywołania — do diagnostyki „czy problem jest w cache", nie do zwykłej pracy (traci główną zaletę
  szybkości).

## Przepisy krok po kroku

**1. Pierwsze uruchomienie narzędzia**
```bash
uvx cowsay -t "Nexus"
```
Wynik próby: „Installed 1 package in 3ms" i poprawny wynik programu — pakiet był już w
współdzielonej pamięci podręcznej serwera, więc zero czasu na pobieranie.

**2. Dokładna wersja pakietu**
```bash
uvx cowsay==6.1 -t "Test wersji"
```
Wynik próby: zadziałało natychmiast, potwierdzając, że `uvx` respektuje pin wersji niezależnie od
tego, jaka wersja trafiła do cache wcześniej.

**3. Rozdzielenie nazwy pakietu od nazwy polecenia**
```bash
uvx --from cowsay cowsay -t "Z from"
```
Użyj tej formy, gdy pakiet dostarcza polecenie o innej nazwie niż on sam (typowe np. dla pakietów,
gdzie nazwa na PyPI zawiera myślniki, a polecenie podkreślenia, albo pakiet dostarcza wiele poleceń).

**4. Dodatkowa zależność w tym samym wywołaniu**
```bash
uvx --with rich cowsay -t "Z extra"
```
Wynik próby: 5 pakietów (cowsay + rich + zależności rich: markdown-it-py, mdurl, pygments) w 4 ms —
przydatne np. gdy narzędzie ma opcjonalne, niezadeklarowane wzbogacenie wymagające dodatkowej
biblioteki.

**5. Wymuszenie konkretnej wersji Pythona**
```bash
uvx --python 3.12 cowsay -t "py312"
```
Wynik próby: poprawne uruchomienie — przydatne, gdy narzędzie wymaga konkretnej wersji Pythona
(np. nie wspiera jeszcze najnowszej) albo trzeba porównać zachowanie między 3.12 a 3.13.

**6. Sprawdzenie, czy pakiet jest już w cache (bez ryzyka czekania na sieć)**
```bash
uvx --offline cowsay -t "offline"
```
Jeśli pakiet jest w cache — zadziała identycznie jak online. Jeśli nie — jasny błąd o braku
połączenia zamiast cichego oczekiwania na pośrednika sieciowego.

**7. Narzędzie z listy zależności w pliku**
```bash
echo "rich" > wymagania.txt
uvx --with-requirements wymagania.txt cowsay -t "z pliku"
```
Przydatne, gdy zestaw dodatkowych zależności jest dłuższy niż wygodnie podawać przez wielokrotne
`--with`.

**8. Zmiana katalogu roboczego bez `cd`**
```bash
uvx --directory /sciezka/robocza narzedzie argumenty
```
Przydatne w skryptach agenta, gdzie katalog roboczy zadania jest zmienną, a nie stałą.

**9. Izolacja od ewentualnych trwale zainstalowanych narzędzi**
```bash
uvx --isolated narzedzie
```
Gwarantuje czyste środowisko dla tego jednego wywołania, nawet jeśli ktoś wcześniej zrobił
`uv tool install narzedzie` gdzieś na tym koncie — zapobiega niespójnościom „u mnie działa inaczej".

**10. Diagnostyka problemu z cache**
```bash
uvx --no-cache narzedzie   # wymusza budowę od zera, ignoruje pamięć podręczną
```
Użyj, gdy podejrzewasz uszkodzony wpis w cache (rzadkie, ale możliwe po przerwanym pobieraniu) —
wolniejsze, ale rozstrzyga, czy problem jest w cache czy w samym narzędziu.

**11. Wywołanie bez paska postępu (czysty log dla agenta)**
```bash
uvx --no-progress narzedzie argumenty 2>&1
```
Bez tego pasek postępu miesza się z właściwym wyjściem programu w logu nieinteraktywnym.

**12. Sprawdzenie rozmiaru i lokalizacji współdzielonej pamięci podręcznej**
```bash
du -sh "$(uvx --help 2>&1 | grep -oP 'CACHE_DIR=\K\S+' || echo /danaco/cache/uv)"
```
Wynik próby: `/danaco/cache/uv` → **5,7 GB** w chwili testu — warto to znać przed zakładaniem, że
kolejne wywołanie `uvx` będzie „lekkie": duże, rzadko używane pakiety ML nadal trzeba by pobrać.

## Jakość, wydajność, limity i pułapki

- **Każde wywołanie bez trafienia w cache = ruch sieciowy przez pośrednika** — na serwerze
  produkcyjnym z ograniczoną siecią nie zakładaj, że dowolny pakiet z PyPI jest dostępny natychmiast;
  testuj z `--offline`, jeśli chcesz mieć pewność, że nic nie spróbuje wyjść w sieć.
- **`uvx` nie jest trwałą instalacją** — każde wywołanie bez wspólnego środowiska nazwanego
  (`uv tool install`, poza zakresem tego skilla) tworzy środowisko efemeryczne; jeśli agent woła to
  samo narzędzie wielokrotnie w pętli, narzut linkowania z cache (milisekundy) sumuje się, ale nadal
  jest znacznie tańszy niż ponowna instalacja przez `pip`.
- **Nie każde polecenie z PyPI jest bezpieczne do uruchomienia bez przeglądu** — `uvx` wykonuje
  dowolny kod pakietu; dla nieznanych, niszowych pakietów warto sprawdzić źródło/popularność przed
  użyciem w kontekście produkcyjnym, podobnie jak przy każdej nowej zależności.
- **Pamięć podręczna `uv` rośnie z każdym nowym pakietem** — nie czyść jej ręcznie bez potrzeby
  (współdzielona z innymi sesjami/usługami), ale też nie sprowadzaj przez `uvx` dużych pakietów ML,
  gdy odpowiednik już jest w środowisku Pythona serwera (w indeksie programów jako `python (<nazwa>)`).

## Łączenie z innymi programami i weryfikacja wyniku

- **Z wykazem programów (`programy <temat>`)**: zawsze najpierw sprawdź, czy program już jest — `uvx` jest ostatecznością,
  nie pierwszym wyborem.
- **Ze środowiskami domenowymi** (`/danaco/programy/<dziedzina>/<program>/srodowisko/bin/python`
  w nowym układzie, np. `dzwiek/python-dzwiek/srodowisko/bin/python`): jeśli narzędzie z
  `uvx` okazuje się potrzebne wewnątrz istniejącego środowiska Python (np. jako biblioteka, nie
  osobne polecenie), właściwym krokiem jest dodanie zależności do tego środowiska, nie łączenie
  dwóch osobnych mechanizmów zarządzania pakietami.
- **Weryfikacja wyniku**: kod wyjścia uruchomionego polecenia przechodzi przez `uvx` bez zmian —
  sprawdzaj `$?` tak samo jak przy bezpośrednim wywołaniu narzędzia; komunikaty `uvx` („Installed N
  packages in Xms") idą na stderr i nie mieszają się ze stdout właściwego polecenia.

## Licencja

`uv`/`uvx` — licencja MIT/Apache-2.0 (dual-licensed), open source (Astral), bez ograniczeń
komercyjnych. Same narzędzia pobierane przez `uvx` z PyPI mają własne, każdorazowo inne licencje —
sprawdź licencję konkretnego pakietu przed użyciem w kontekście, gdzie to ma znaczenie prawne (np.
narzędzie wbudowane w dostarczany klientowi produkt, a nie tylko pomoc w pracy własnej).
