---
name: openapi-generator
description: >
  Generuje kod klienta API i szkielet serwera (Python, TypeScript, Go, Java, i dziesiątki
  innych języków/frameworków) z opisu OpenAPI/Swagger, oraz waliduje poprawność samej
  specyfikacji. Sięgaj po ten skill, gdy istnieje plik `openapi.yaml`/`swagger.json` i trzeba
  z niego wygenerować gotowy klient API do wywoływania endpointów, szkielet serwera (np.
  FastAPI) zgodny z kontraktem, dokumentację API, albo sprawdzić, czy specyfikacja OpenAPI
  jest poprawna przed jej publikacją/użyciem przez inne narzędzie. Uruchamiane przez Javę
  (JDK 21) — na tym serwerze brak samodzielnego pliku wykonywalnego, wołaj przez `java -jar`.
---

# openapi-generator — kod klienta i serwera z opisu OpenAPI

## Do czego służy i kiedy sięgać

`openapi-generator` bierze plik specyfikacji OpenAPI (YAML/JSON, wersja 2.0/3.x) i generuje
z niego gotowy kod: klienta wywołującego API w wybranym języku (typy, metody dla każdego
endpointu, obsługa błędów), szkielet serwera implementującego kontrakt (routing + modele,
logika biznesowa do dopisania), albo samą dokumentację. Zastosowania na Nexusie:

- **Klient API dla usługi zewnętrznej albo wewnętrznej** opisanej w OpenAPI — zamiast ręcznie
  pisać wywołania HTTP i parsowanie odpowiedzi, generujesz gotowe, otypowane metody.
- **Szkielet serwera zgodny z kontraktem** (np. `python-fastapi`) jako punkt startowy nowej
  usługi, gdy kontrakt API został zaprojektowany najpierw (API-first).
- **Walidacja specyfikacji** przed jej publikacją/użyciem przez inne narzędzia (dokumentacja,
  testy kontraktowe) — łapie brakujące pola, niepoprawne referencje, błędy struktury.
- **Wielojęzykowe SDK z jednego źródła prawdy** — ta sama specyfikacja generuje spójne
  klienty dla Python/TypeScript/Go/innych, bez ręcznego utrzymywania każdego osobno.

### Kiedy NIE używać i czym zastąpić

- **Testowanie/eksplorowanie API bez potrzeby trwałego kodu klienta** — `httpx`/`curl`
  wystarczą do jednorazowego zapytania; generowanie pełnego klienta ma sens dla trwałej
  integracji, nie pojedynczego sprawdzenia.
- **API bez specyfikacji OpenAPI** — narzędzie wymaga opisu wejściowego; jeśli specyfikacji
  nie ma, najpierw trzeba ją napisać/wygenerować z istniejącego kodu (np. FastAPI generuje
  `openapi.json` automatycznie z już istniejącej aplikacji).
- **Bardzo proste, jednorazowe skrypty integracyjne** — pełny wygenerowany klient (dziesiątki
  plików, zależności pakietowe) bywa nadmiarowy dla skryptu wołającego dwa endpointy raz;
  wtedy prościej wywołać `httpx` bezpośrednio.
- **Generowanie dużej liczby wariantów językowych „na zapas"** na tym serwerze — miejsce na dysku
  jest współdzielone i ograniczone, a każda wygenerowana paczka to rzędu 100–250 KB nawet dla trywialnej
  specyfikacji (zweryfikowano, patrz sekcja wydajności) — generuj tylko języki faktycznie
  potrzebne, sprzątaj próby testowe.

## Uruchamianie na serwerze Nexusa

- **Polecenie `openapi-generator` jest w PATH** przez `/danaco/programy/bin/openapi-generator`
  (skrypt-uruchamiacz wołający Javę) — zweryfikowano: `openapi-generator version` działa i
  odpowiada bez podawania pełnej ścieżki do jara. Plik `.jar` faktycznie wywoływany:
  `/danaco/programy/kod/narzedzia/openapi-generator/openapi-generator-cli.jar`. Wywołanie wprost
  przez Javę (np. gdy trzeba dopisać własne opcje JVM):
  ```bash
  java -jar /danaco/programy/kod/narzedzia/openapi-generator/openapi-generator-cli.jar POLECENIE [OPCJE]
  ```
  Użyj JDK 21 (`/danaco/programy/kod/java/jdk-21/bin/java`) — na tym serwerze to jedyna
  zainstalowana wersja Javy (`java -version` w PATH wskazuje też Temurin 21), więc nie ma tu
  wyboru między starszą i nowszą wersją.
- Wersja na tym serwerze: **7.11.0**. Sprawdź: `java -jar .../openapi-generator-cli.jar version`.
- Praca bez okna, tylko CPU. Zmierzone czasy: walidacja specyfikacji — 375 ms (głównie start
  JVM); generowanie klienta Python z małej specyfikacji (1 endpoint, 1 model) — 665 ms;
  generowanie klienta TypeScript — 1,04 s; serwera FastAPI — 840 ms. Koszt startu JVM (~300–
  400 ms) dominuje przy małych specyfikacjach — dla wielu generacji pod rząd nie ma trybu
  „demona" w tym narzędziu, każde wywołanie ponosi ten koszt osobno.
- Brak zależności sieciowych do samego generowania (szablony są w jarze); pobieranie
  ewentualnych zależności wygenerowanego kodu (np. `pip install`, `npm install`) to osobny,
  późniejszy krok poza zakresem tego narzędzia.

## Przegląd podpoleceń i opcji istotnych w praktyce

```
java -jar openapi-generator-cli.jar POLECENIE [OPCJE]
```

| Podpolecenie | Do czego |
|---|---|
| `version` | wersja narzędzia |
| `list` | lista wszystkich generatorów (CLIENT/SERVER/DOCUMENTATION/SCHEMA), pogrupowana |
| `validate -i PLIK` | sprawdza poprawność specyfikacji, bez generowania kodu |
| `generate -i PLIK -g GENERATOR -o KATALOG` | właściwe generowanie |
| `config-help -g GENERATOR` | lista wszystkich opcji konfiguracyjnych dla danego generatora |

**Kluczowe flagi `generate`**:

| Flaga | Działanie |
|---|---|
| `-i PLIK` | specyfikacja wejściowa (YAML/JSON) |
| `-g GENERATOR` | nazwa generatora, np. `python`, `typescript-fetch`, `go`, `python-fastapi` |
| `-o KATALOG` | katalog wyjściowy |
| `--skip-validate-spec` | **pomija walidację przed generowaniem** — bez tego drobne
  niezgodności specyfikacji (np. brak `info.version`) **całkowicie blokują generowanie**
  (patrz przepis 10) |
| `-c PLIK.yaml` | plik konfiguracyjny z opcjami generatora zamiast długiej listy flag |
| `--additional-properties KLUCZ=WARTOŚĆ` | pojedyncza opcja konfiguracyjna wprost w linii poleceń |
| `--global-property KLUCZ` | steruje co jest generowane, np. `models` (tylko modele, bez klienta API) |

## Przepisy krok po kroku (przetestowane na tym serwerze)

Katalog prób: `.../openapi-generator/proby/`, `api.yaml` — mała specyfikacja OpenAPI 3.0.3
z jednym endpointem `/klienci` (GET) i modelem `Klient` (id, nazwa, kraj).

**1. Sprawdzenie wersji**
```bash
java -jar openapi-generator-cli.jar version
```
Wynik: `7.11.0`.

**2. Walidacja specyfikacji**
```bash
java -jar openapi-generator-cli.jar validate -i api.yaml
```
Czas: 375 ms. Wynik: `No validation issues detected.` Zawsze pierwszy krok na nowej/
otrzymanej od zewnątrz specyfikacji, przed generowaniem czegokolwiek.

**3. Generowanie klienta Python**
```bash
java -jar openapi-generator-cli.jar generate -i api.yaml -g python -o klient-python --skip-validate-spec
```
Czas: 665 ms. Wynik: pełna struktura pakietu Python (`openapi_client/`, `setup.py`, testy,
`README.md`) — gotowy do `pip install -e .` i importu w kodzie.

**4. Generowanie klienta TypeScript**
```bash
java -jar openapi-generator-cli.jar generate -i api.yaml -g typescript-fetch -o klient-ts --skip-validate-spec
```
Czas: 1,04 s. Wynik: `apis/`, `models/`, `runtime.ts`, `index.ts` — klient oparty na natywnym
`fetch`, bez dodatkowych zależności HTTP.

**5. Generowanie szkieletu serwera (FastAPI)**
```bash
java -jar openapi-generator-cli.jar generate -i api.yaml -g python-fastapi -o serwer-fastapi --skip-validate-spec
```
Czas: 840 ms. Wynik: struktura aplikacji FastAPI z routingiem zgodnym ze specyfikacją,
modelami Pydantic i szkieletem testów (`tests/test_default_api.py`) — logikę endpointów
trzeba dopisać ręcznie, routing/walidacja wejścia/wyjścia gotowe z kontraktu.

**6. Generowanie tylko modeli (bez kodu klienta)**
```bash
java -jar openapi-generator-cli.jar generate -i api.yaml -g python -o tylko-modele --global-property models --skip-validate-spec
```
Zweryfikowano: znacznie mniej plików (3 zamiast pełnej struktury klienta) — przydatne, gdy
potrzebne są tylko otypowane struktury danych (np. do walidacji wewnętrznej), bez warstwy
HTTP.

**7. Opcje konfiguracyjne dostępne dla generatora**
```bash
java -jar openapi-generator-cli.jar config-help -g python-fastapi
```
Wypisuje pełną listę opcji z opisem i wartością domyślną (np. `fastapiImplementationPackage`,
`disallowAdditionalPropertiesIfNotPresent`) — sprawdź to **przed** generowaniem, żeby dobrać
opcje pod konwencje projektu, zamiast poprawiać wygenerowany kod ręcznie po fakcie.

**8. Konfiguracja przez plik zamiast długiej listy flag**
```bash
cat > config.yaml <<'EOF'
packageName: danaco_klient
projectName: danaco-api-klient
EOF
java -jar openapi-generator-cli.jar generate -i api.yaml -g python -o klient-cfg -c config.yaml --skip-validate-spec
```
Zweryfikowano: wygenerowany pakiet używa nazwy `danaco_klient` zgodnie z plikiem
konfiguracyjnym. Dla generowania z wieloma niestandardowymi opcjami plik `-c` jest
czytelniejszy i łatwiejszy do trzymania pod kontrolą wersji niż długa lista
`--additional-properties` w poleceniu.

**9. Generator Go z dodatkową właściwością wprost w poleceniu**
```bash
java -jar openapi-generator-cli.jar generate -i api.yaml -g go -o klient-go \
  --skip-validate-spec --additional-properties packageName=danacoapi
```
Zweryfikowano: wygenerowane pliki `.go` (`client.go`, `configuration.go`,
`model_klient.go`...) z pakietem nazwanym `danacoapi` zgodnie z properties.

**10. Walidacja blokuje generowanie domyślnie — realny błąd, prawdziwy kod wyjścia**
```bash
java -jar openapi-generator-cli.jar generate -i zla_specyfikacja.yaml -g python -o wynik
echo "kod: $?"
```
Zweryfikowano na specyfikacji z brakującym `info.version`: **bez** `--skip-validate-spec`
generowanie **całkowicie się nie powodzi** — `SpecValidationException`, katalog wyjściowy
**nie zostaje utworzony**, prawdziwy kod wyjścia **1**. **Uwaga**: jeśli sprawdzasz wynik
przez potok (`... | tail`), `$?` w powłoce odnosi się do `tail`, nie do `java` — sprawdzaj
kod wyjścia bezpośrednio po poleceniu, przed jakimkolwiek potokiem. `--skip-validate-spec`
pomija tę twardą bramkę (przydatne dla specyfikacji „prawie gotowych" w trakcie pracy), ale
świadomie rezygnujesz wtedy z automatycznej kontroli poprawności — dla specyfikacji, która
ma trafić do produkcji, napraw błąd zamiast pomijać walidację.

**11. Lista generatorów z filtrowaniem (np. tylko serwery)**
```bash
java -jar openapi-generator-cli.jar list | grep -A30 'SERVER generators'
```
Zweryfikowano: pełna lista zawiera dziesiątki generatorów serwerowych (`aspnetcore`,
`go-gin-server`, `kotlin-spring`, `spring`, `jaxrs-cxf`...) obok klienckich i
dokumentacyjnych z pierwszego wywołania `list` (patrz sekcja orientacyjna) — przy wyborze
generatora dla nowej usługi przejrzyj tę listę pod kątem frameworka już używanego w projekcie,
zamiast zgadywać nazwę generatora.

**12. Rozmiar wygenerowanych paczek — kontrola miejsca na dysku**
```bash
du -sh klient-python klient-ts serwer-fastapi klient-go
```
Zweryfikowano na tej minimalnej specyfikacji (1 endpoint, 1 model): każda wygenerowana
paczka to **80–250 KB**, mimo trywialnej treści kontraktu — narzut to szablony
boilerplate (testy, konfiguracja pakietu, README), nie sama logika. Łącznie 6 wygenerowanych
wariantów w tej sesji prób zajęło **~936 KB**. Na serwerze ze współdzielonym, ograniczonym miejscem na dysku generuj
tylko języki faktycznie potrzebne i **usuń próby testowe** po zakończeniu pracy (zgodnie
z zasadą projektu — katalog `proby/` ma zostać z najwyżej kilkoma KB przykładów).

## Jakość, wydajność, limity, pułapki

- **Brak samodzielnego polecenia `openapi-generator` w PATH na tym serwerze** — zawsze
  `java -jar .../openapi-generator-cli.jar`, nie oczekuj gotowego wrappera (rozbieżność
  z wpisem rejestru — `programy -p openapi-generator` — zweryfikowana bezpośrednio).
- **Domyślnie walidacja blokuje generowanie przy jakimkolwiek błędzie specyfikacji**
  (przepis 10) — to zamierzona bramka jakości, nie usterka; `--skip-validate-spec` to
  świadome obejście, nie domyślne zachowanie do stosowania rutynowo.
- **Kod wyjścia gubi się w potoku** (przepis 10) — jak przy innych narzędziach Javowych na
  tym serwerze, sprawdzaj `$?` bezpośrednio po poleceniu.
- **Narzut miejsca na dysku per wygenerowana paczka jest nietrywialny nawet dla malutkiej
  specyfikacji** (przepis 12) — na tym serwerze o ograniczonym, współdzielonym miejscu na dysku generuj oszczędnie i sprzątaj.
- **Wygenerowany szkielet serwera nie zawiera logiki biznesowej** — routing, walidacja
  wejścia/wyjścia i modele są gotowe z kontraktu; implementacja endpointów to zawsze
  osobny, ręczny krok.
- **Koszt startu JVM (~300–400 ms) przy każdym wywołaniu** — dla wielu generacji pod rząd
  (np. jedna specyfikacja → kilka języków w skrypcie) koszt ten sumuje się liniowo; nie ma
  trybu wsadowego „jedno wywołanie, kilka generatorów naraz" w tym narzędziu.
- **`config-help` warto sprawdzić przed, nie po** — poprawianie już wygenerowanego kodu
  ręcznie zamiast dobrania właściwej opcji generatora prowadzi do rozjazdu przy regeneracji.

## Łączenie z innymi programami i weryfikacja wyniku

- **`java`/JDK 21** — środowisko uruchomieniowe; upewnij się, że wołasz `java` z JDK 21
  (`/danaco/programy/kod/java/jdk-21/bin/java`) dla spójności z resztą łańcucha narzędziowego Javy na
  tym serwerze.
- **Docelowy interpreter/kompilator języka wygenerowanego kodu** (`python`, `node`/`tsc`,
  `go`) — instalacja zależności i faktyczne użycie klienta to kolejny krok poza samym
  generatorem.
- **`ruff`/`eslint`/`golangci-lint`** — kontrola jakości wygenerowanego kodu (rzadko
  konieczna dla samego szablonu, ale przydatna po ręcznych modyfikacjach szkieletu serwera).
- **`git diff`** — przy regeneracji istniejącego klienta po zmianie specyfikacji, kontrola
  dokładnie tego, co się zmieniło w wygenerowanym kodzie.
- **Weryfikacja wyniku**: `validate -i` przed generowaniem (przepis 2), przegląd
  wygenerowanej struktury katalogów pod kątem oczekiwanych plików, próbne
  `pip install -e .`/`npm install`/`go build` wygenerowanego klienta jako ostateczne
  potwierdzenie, że kod się kompiluje/instaluje bez błędów.

## Licencja

OpenAPI Generator jest na licencji **Apache License 2.0** — pozwala na użycie komercyjne,
modyfikację i redystrybucję, w tym wygenerowanego kodu, z zachowaniem informacji o prawach
autorskich. Licencja **nie** nakłada żadnych ograniczeń na kod wygenerowany dla API klienta —
wygenerowany klient/serwer można swobodnie wykorzystywać w projektach komercyjnych.
