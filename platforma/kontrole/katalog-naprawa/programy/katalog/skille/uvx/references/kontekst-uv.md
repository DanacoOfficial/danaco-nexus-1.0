# uvx — szerszy kontekst rodziny `uv` i porównania

## `uvx` na tle innych poleceń rodziny `uv`

`uv` to jeden program z wieloma podpoleceniami; `uvx` jest wygodnym aliasem tylko dla jednego z nich
(`uv tool run`). Warto rozróżniać, żeby nie sięgać po `uvx` tam, gdzie potrzebne jest co innego:

| Polecenie | Do czego | Trwałość |
|---|---|---|
| `uvx narzedzie` (= `uv tool run narzedzie`) | uruchom polecenie z pakietu PyPI **raz** | efemeryczne (środowisko tymczasowe, ale z cache) |
| `uv tool install narzedzie` | zainstaluj polecenie **trwale**, dostępne bez `uvx` przy każdym wywołaniu | trwałe (osobny katalog `uv`, dopisuje do PATH użytkownika) |
| `uv tool list` | pokaż trwale zainstalowane narzędzia | — |
| `uv tool uninstall narzedzie` | usuń trwałą instalację | — |
| `uv run skrypt.py` | uruchom skrypt/projekt z jego własnymi zależnościami (`pyproject.toml`) | zależy od projektu, nie dotyczy tego skilla |
| `uv pip install pakiet` | zainstaluj bibliotekę do importu w konkretnym venvie | trwałe w tym venvie |
| `uv python install 3.13` | pobierz zarządzaną przez uv wersję interpretera Pythona | trwałe (poza zakresem `uvx`) |

Na serwerze Nexusa: interpretery zarządzane przez `uv` już są (CPython 3.12.14 i 3.13.15, katalog
`/danaco/programy/kod/python/interpretery`) — `uvx --python 3.12/3.13` korzysta z nich bez
potrzeby pobierania nowego interpretera.

## `uv tool install` — kiedy rozważyć zamiast powtarzanego `uvx`

Jeśli konkretne narzędzie z PyPI okazuje się potrzebne **regularnie** (nie jednorazowo), trwała
instalacja przez `uv tool install` eliminuje nawet minimalny narzut linkowania z cache przy każdym
wywołaniu i daje polecenie dostępne bez prefiksu `uvx`. Mimo to, na serwerze Nexusa **priorytetem
pozostaje dodanie programu do `/danaco/programy`** zgodnie z zasadą repozytorium (katalog + wpis w
rejestrze + `zbuduj_indeks.py`) — to ujednolica ścieżki, wersje i widoczność w wykazie programów
(polecenie `programy`) dla wszystkich sesji agenta, podczas gdy `uv tool install` instaluje tylko dla
bieżącego konta systemowego i nie trafia do rejestru programów serwera.

## Porównanie z `pip`/`pipx`

| Cecha | `pip install` | `pipx run` | `uvx` |
|---|---|---|---|
| Izolacja od innych projektów | nie (chyba że ręczny venv) | tak | tak |
| Szybkość (cache trafiony) | wolno (rozwiązywanie zależności w Pythonie) | umiarkowanie | bardzo szybko (silnik Rust, cache współdzielony) |
| Trwałość domyślna | tak (do bieżącego środowiska) | nie (chyba że `pipx install`) | nie (chyba że `uv tool install`) |
| Wybór wersji Pythona | ręczne zarządzanie venv | ograniczone | `--python WERSJA` wbudowane |
| Status na serwerze Nexusa | dostępny, ale wolniejszy | brak w wykazie | zalecany dla jednorazowych narzędzi |

## Zmienne środowiskowe warte znajomości

| Zmienna | Znaczenie |
|---|---|
| `UV_CACHE_DIR` | katalog pamięci podręcznej (na tym serwerze: `/danaco/cache/uv`, 5,7 GB w chwili testu) |
| `UV_OFFLINE` | odpowiednik `--offline` — ustaw w środowisku, żeby wymusić brak sieci dla wszystkich wywołań w danej sesji |
| `UV_NO_CACHE` | odpowiednik `-n`/`--no-cache` |
| `UV_PYTHON` | domyślna wersja Pythona bez podawania `--python` za każdym razem |
| `UV_INDEX`/`UV_DEFAULT_INDEX` | alternatywny indeks pakietów (np. lustro wewnętrzne), jeśli kiedyś skonfigurowane zamiast publicznego PyPI |

## Typowe pułapki

1. **Mylenie `uvx` z `uv run`** — `uvx cowsay` uruchamia polecenie `cowsay` z pakietu `cowsay`;
   `uv run skrypt.py` uruchamia lokalny skrypt Python w kontekście projektu. Pomylenie prowadzi do
   prób „uruchomienia" pliku projektu przez `uvx`, co się nie powiedzie (bo `uvx` oczekuje nazwy
   polecenia/pakietu z PyPI, nie ścieżki do pliku).
2. **Zakładanie stałej dostępności sieci** — na serwerze produkcyjnym z piaskownicą sieć jest przez
   pośrednika; dla narzędzi spoza cache pierwsze wywołanie może się nie powieść albo długo czekać.
   Zawsze miej plan B (program już w `/danaco/programy`, albo jawny `--offline` do szybkiego
   stwierdzenia braku).
3. **Wielokrotne `uvx --with X --with Y --with Z ...` w pętli w skrypcie** — każde wywołanie od nowa
   rozwiązuje zależności (choć z cache jest to tanie, nie jest darmowe przy dużej liczbie pakietów
   dodatkowych); dla stałego zestawu dodatkowych zależności rozważ `--with-requirements` z jednym
   plikiem zamiast wielu flag `--with`.
4. **Traktowanie `uvx` jako trwałego rozwiązania w dokumentacji dla klienta** — ponieważ nic nie jest
   „zainstalowane" w sensie widocznym dla `which`/`ls`, dokumentując proces dla kogoś innego zawsze
   pisz pełne polecenie `uvx ...`, nie zakładaj, że polecenie będzie dostępne bez tego prefiksu.

## Przykład decyzji: kiedy `uvx`, kiedy zgłosić dodanie programu na stałe

Scenariusz z pracy agenta Nexusa: zadanie wymaga jednorazowo przekonwertowania małego pliku danych
narzędziem z PyPI, którego nie ma w `/danaco/programy` (np. niszowy konwerter formatu, którego nikt
wcześniej nie potrzebował). Właściwa ścieżka decyzyjna:

1. Sprawdź wykaz poleceniem `programy <temat>` — czy jest odpowiednik pod inną nazwą (np. ogólniejsze
   narzędzie jak `pandoc`/`jq`/`yq` już pokrywa potrzebę bez sięgania po nowy pakiet).
2. Jeśli naprawdę brak odpowiednika i potrzeba jest jednorazowa/rzadka: `uvx pakiet polecenie ...` —
   szybkie, nie zaśmieca systemu.
3. Jeśli w trakcie pracy okazuje się, że to samo narzędzie będzie potrzebne wielokrotnie w kolejnych
   zadaniach: zgłoś dodanie go na stałe do `/danaco/programy` (katalog `<dziedzina>/<program>/`,
   wpis w `katalog/rejestr/*.json`, `python3 /danaco/programy/katalog/zbuduj_indeks.py`) zamiast
   powielać `uvx` w każdym kolejnym zadaniu — to zgodne z zasadą repozytorium „pełny wykaz w
   instrukcji", nie punktowe obejścia.

Ten sam wzorzec dotyczy każdego narzędzia uruchamianego przez `uvx`: jednorazowość jest jego mocną
stroną, ale nie powinna maskować potrzeby, która w praktyce jest powtarzalna.
