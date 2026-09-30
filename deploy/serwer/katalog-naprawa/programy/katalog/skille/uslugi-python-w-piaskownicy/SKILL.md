---
name: uslugi-python-w-piaskownicy
description: Sześć narzędzi Pythona, które albo stawiają serwer/usługę (`uvicorn` — serwer ASGI, `gradio` — szybki interfejs WWW z pojedynczej funkcji Pythona), albo dotyczą łączenia z zewnętrznymi usługami/protokołami (`mcp` — narzędzia deweloperskie Model Context Protocol, `tiny-agents` — lekkie agenty AI korzystające z MCP i Hugging Face Inference), albo obserwują takie usługi (`opentelemetry-bootstrap`/`opentelemetry-instrument` — automatyczne śledzenie/telemetria aplikacji Pythona). Sięgaj po ten skill, gdy trzeba: postawić tymczasowy serwer HTTP/ASGI do testu integracji, zbudować szybki interaktywny podgląd WWW modelu/funkcji dla klienta, wygenerować/przetestować serwer MCP, uruchomić lekkiego agenta z narzędziami MCP, albo dodać śledzenie wywołań do aplikacji Pythona przed wdrożeniem u klienta. WAŻNE — wszystkie sześć to usługi/procesy działające w tle: w piaskownicy agenta żyją wyłącznie na czas jednego wywołania `run_program`, zawsze pod `timeout`, nigdy jako usługa trwała.
---

# uslugi-python-w-piaskownicy — uvicorn, gradio, mcp, tiny-agents, opentelemetry-{bootstrap,instrument}

> **Aktualizacja 30.09.2026.** W środowisku semgrep zainstalowano `typer` (CLI `mcp` działa: `mcp version`, `mcp dev`) i `opentelemetry-distro` 0.58b0 (`opentelemetry-instrument` konfiguruje SDK). Opisy braku tych pakietów niżej są historyczne.

## 1. Do czego służy i kiedy sięgać

Sześć narzędzi łączy jedna cecha: **każde albo jest serwerem/usługą, albo bezpośrednio jej dotyczy**
(protokół sieciowy, obserwowalność). W piaskownicy agenta Nexusa żadne z nich nie może żyć jako usługa
trwała (zasada z warunków pracy agenta: „katalog roboczy zadania znika po zadaniu"; sieć tylko przez
pośrednika na portach 80/443) — ten skill pokazuje, jak używać ich **efemerycznie**: postaw, sprawdź
przez `curl`/klienta, zabij procesem `timeout`, oddaj wynik jako plik/log, nie jako działającą usługę.

**Sześć poleceń w skrócie:**

| Polecenie | Rola | Środowisko |
|---|---|---|
| `uvicorn` | serwer ASGI (uruchamia aplikacje FastAPI/Starlette/gołe ASGI) | `semgrep` |
| `gradio` | CLI dev-reload dla aplikacji Gradio (interfejs WWW z funkcji Pythona) | `rembg` |
| `mcp` | narzędzia deweloperskie MCP (`dev`/`run`/`install`) — **w tym środowisku zepsute** | `semgrep` |
| `tiny-agents` | uruchamia lekkiego agenta AI z narzędziami MCP i modelem z HF Inference | `wiedza` |
| `opentelemetry-bootstrap` | wykrywa biblioteki i listuje/instaluje pasujące pakiety instrumentacji | `semgrep` |
| `opentelemetry-instrument` | uruchamia dowolny program Pythona z automatycznym śledzeniem | `semgrep` |

**Mocne strony:**
- **`uvicorn` na gołym wywołaniu ASGI (bez frameworka) działa od ręki** — potwierdzone testem: aplikacja
  w trzech liniach kodu, bez FastAPI/Starlette, odpowiada poprawnie na żądania HTTP.
- **`gradio` daje klientowi klikalny interfejs z jednej funkcji Pythona** bez pisania HTML/JS — `gr.
  Interface(fn=..., inputs=..., outputs=...)` i gotowe; użyteczne do szybkiej demonstracji modelu/
  funkcji stworzonej w innym skillu tej partii (np. wynik `python-rozszerzenia-natywne`).
- **Izolowane środowisko `uv venv` naprawia zepsuty `mcp` bez dotykania środowiska współdzielonego** —
  potwierdzone: instalacja `mcp[cli]` w osobnym, tymczasowym venv w kilkanaście sekund, bez zmiany
  `/danaco/programy`.
- **`opentelemetry-bootstrap -a requirements` to bezpieczny, tylko-do-odczytu skan** — pokazuje, co
  **by** zostało zainstalowane, bez faktycznej instalacji (przydatne do oceny, zanim zdecydujesz się na
  cięższy krok w izolowanym środowisku projektu klienta).

**Kiedy NIE używać i czym zastąpić:**
- **Usługa, która ma być dostępna po zakończeniu zadania agenta** — żadne z tych sześciu nie przetrwa
  poza jednym wywołaniem `run_program`; do trwałej usługi trzeba wdrożenia poza piaskownicą (poza
  zakresem tego skilla i całej pracy agenta w trybie zadania).
- **Produkcyjny serwer WWW Nexusa** — to `caddy`/`danaco-caddy` (skill osobny), nie `uvicorn`/`gradio`
  z tej paczki — te są do testu/demo/rozwoju, nie do obsługi ruchu produkcyjnego Nexusa.
- **Pełny framework webowy z routingiem, walidacją, autoryzacją** — `uvicorn` to tylko **serwer**;
  do routingu/walidacji potrzebny FastAPI/Starlette **na wierzchu** (poza zakresem tego skilla, ale
  współpracuje bezpośrednio — `uvicorn aplikacja:app`).
- **Budowa złożonego, wieloetapowego interfejsu WWW z niestandardowym layoutem** — `gradio` jest szybki
  do prostych formularzy wejście→wyjście; do pełnej kontroli wizualnej lepszy własny frontend (Vite/
  React, skille web) plus API (`uvicorn`/FastAPI) pod spodem.
- **Produkcyjne śledzenie/telemetria bez świadomej decyzji o koszcie** — `opentelemetry-instrument`
  dodaje narzut na każde wywołanie; testuj wpływ na wydajność przed założeniem, że „więcej telemetrii
  zawsze lepiej".

**Zamienniki na serwerze:** `caddy` (serwer WWW produkcyjny Nexusa), `frankenphp` (jeśli stos to PHP,
nie Python), `httpx`/`curl` (klient do testowania serwerów z tej paczki), `hf` (pobieranie/zarządzanie
modelami dla `tiny-agents`, osobny skill `wiedza`).

## 2. Uruchamianie na serwerze Nexusa

```
/danaco/programy/bezpieczenstwo/semgrep/srodowisko/bin/uvicorn
/danaco/programy/obraz/rembg/srodowisko/bin/gradio
/danaco/programy/bezpieczenstwo/semgrep/srodowisko/bin/mcp
/danaco/programy/kod/python/srodowiska/wiedza/bin/tiny-agents
/danaco/programy/bezpieczenstwo/semgrep/srodowisko/bin/opentelemetry-bootstrap
/danaco/programy/bezpieczenstwo/semgrep/srodowisko/bin/opentelemetry-instrument
```

**Zasada dla wszystkich sześciu w piaskownicy: zawsze `timeout`.** Serwery (`uvicorn`, `gradio`) czekają
na żądania w nieskończoność bez własnego limitu czasu — uruchamiaj je w tle (`&`) pod `timeout N`,
odczekaj na start, wykonaj żądania klientem (`curl`), poczekaj na naturalne zakończenie przez `timeout`.
Sieć — jeśli narzędzie łączy się na zewnątrz (`tiny-agents` z Hugging Face Inference), działa tylko
przez pośrednika na portach 80/443 zgodnie z warunkami pracy agenta; lokalne serwery (`uvicorn`/`gradio`
na `127.0.0.1`) nie potrzebują pośrednika, bo ruch nie opuszcza maszyny.

Wersje sprawdzone (2026-09-28): `mcp` (w izolowanym `uv venv`) — **2.2.0**; `opentelemetry-bootstrap`
— **0.58b0**; `gradio` — **6.15.1** (widoczne w odpowiedzi `/config`); `uvicorn` — sprawdzaj `uvicorn
--version` (nie testowano osobno, sprawdzone pośrednio przez działanie w przepisie 1).

## 3. Przegląd opcji istotnych w praktyce

### `uvicorn`
- `uvicorn MODUL:ZMIENNA_APP --host ADRES --port PORT` — uruchamia wskazaną aplikację ASGI.
- `--reload` — automatyczny restart przy zmianie plików (tryb deweloperski, niepotrzebny w
  jednorazowym wywołaniu agenta).
- Domyślny host `127.0.0.1`, port `8000` — w piaskownicy zawsze podawaj port jawnie, żeby uniknąć
  konfliktu z innym procesem testowym w tej samej sesji.

### `gradio`
- `gradio PLIK.py` — uruchamia plik jak `python plik.py`, ale z automatycznym przeładowaniem przy
  zmianie źródła (tryb deweloperski `gradio`, analogiczny do `--reload` w `uvicorn`).
- W samym kodzie: `gr.Interface(fn=FUNKCJA, inputs=TYP, outputs=TYP).launch(server_name=...,
  server_port=..., share=False, inbrowser=False)` — `share=False`/`inbrowser=False` **obowiązkowe** w
  piaskownicy (share=True próbowałby otworzyć tunel publiczny przez serwery Gradio, inbrowser=True
  próbowałby otworzyć przeglądarkę, której nie ma).
- `/config` (endpoint HTTP aplikacji uruchomionej) — zwraca JSON z wersją i strukturą UI, dobra bramka
  „czy aplikacja faktycznie wstała" bez wołania właściwej funkcji.

### `mcp`
- `mcp version` / `mcp dev SERWER.py` / `mcp run SERWER.py` / `mcp install SERWER.py` — narzędzia
  wokół **pisania własnego serwera MCP** w Pythonie (biblioteka `mcp.server.fastmcp`), nie klient do
  łączenia się z istniejącymi serwerami.
- **W środowisku `semgrep` na tym serwerze `mcp` nie działa** (brakująca zależność `typer`, patrz
  przepis 5) — jedyna droga to izolowane środowisko `uv venv` (przepis 6).

### `tiny-agents`
- `tiny-agents run ŚCIEŻKA` — `ŚCIEŻKA` to katalog z plikiem `agent.json` (model, dostawca inferencji,
  lista serwerów MCP do podłączenia) albo pojedynczy plik konfiguracyjny.
- Struktura `agent.json`: `{"model": "...", "provider": "...", "servers": [...]}` — `servers` to lista
  serwerów MCP dających agentowi narzędzia; pusta lista = agent bez żadnych narzędzi, tylko czysta
  rozmowa z modelem.
- Wymaga tokenu Hugging Face (`HF_TOKEN`/`hf auth login`, skill `wiedza`) do faktycznego wywołania
  modelu przez HF Inference — bez tokenu kończy się czytelnym błędem `401 Unauthorized` (przepis 8).

### `opentelemetry-bootstrap`
- `-a requirements` — **bezpieczne**, tylko wypisuje listę pakietów instrumentacji pasujących do już
  zainstalowanych bibliotek, nic nie instaluje.
- `-a install` — **instaluje** wykryte pakiety przez `pip` do **aktywnego** środowiska — **nie
  uruchamiaj w środowisku współdzielonym** `srodowiska/semgrep` (modyfikacja `/danaco/programy`, zasada
  „nie zmieniaj niczego w /danaco/programy"); sensowne wyłącznie w izolowanym `uv venv` projektu klienta.

### `opentelemetry-instrument`
- `opentelemetry-instrument POLECENIE [ARGUMENTY...]` — uruchamia dowolny program, automatycznie
  patchując biblioteki, dla których jest zainstalowany pasujący pakiet `opentelemetry-instrumentation-
  *` (patrz `opentelemetry-bootstrap` powyżej — **sama obecność `opentelemetry-instrument` nic nie
  daje bez zainstalowanych pakietów instrumentacji konkretnych bibliotek**, przepis 9).
- Zmienne środowiskowe `OTEL_TRACES_EXPORTER`/`OTEL_METRICS_EXPORTER`/`OTEL_LOGS_EXPORTER` — wybór
  eksportera (`console` do stdout bez zewnętrznego kolektora, `otlp` do prawdziwego backendu, `none`
  do wyłączenia danego typu telemetrii).

## 4. Przepisy krok po kroku (przetestowane na tym serwerze, ns341156, 2026-09-28)

Wszystkie przepisy w `~/tmp/skille-proby/uslugi-python-w-piaskownicy/`, każdy serwer pod `timeout`.

### Przepis 1 — `uvicorn`: minimalna aplikacja ASGI bez frameworka

```python
# app.py
async def app(scope, receive, send):
    assert scope['type'] == 'http'
    await send({'type': 'http.response.start', 'status': 200,
                'headers': [(b'content-type', b'application/json')]})
    await send({'type': 'http.response.body', 'body': b'{"status": "ok", "zrodlo": "danaco-nexus"}'})
```
```bash
timeout 6 uvicorn app:app --port 8931 --host 127.0.0.1 &
sleep 2
curl -s http://127.0.0.1:8931/
```
Wynik (potwierdzone): `{"status": "ok", "zrodlo": "danaco-nexus"}` — gołe wywołanie ASGI (bez FastAPI/
Starlette) w trzech liniach kodu odpowiada poprawnie. Log serwera potwierdza czysty cykl życia:
`Application startup complete` → `GET / HTTP/1.1" 200 OK` → `Shutting down` (po upływie `timeout`).

### Przepis 2 — `uvicorn`: dowolna ścieżka trafia do tej samej, gołej aplikacji

```bash
curl -s -o /dev/null -w "kod HTTP: %{http_code}\n" http://127.0.0.1:8931/cokolwiek
```
Wynik (potwierdzone): `kod HTTP: 200` — bez routingu (jak w przepisie 1, sama funkcja ASGI, żaden
framework) **każda** ścieżka trafia do tej samej logiki i dostaje tę samą odpowiedź. Przypomnienie
praktyczne: routing/404 na niepasujących ścieżkach to zadanie frameworka (FastAPI/Starlette) **nad**
`uvicorn`, nie samego serwera.

### Przepis 3 — `gradio`: uruchomienie interfejsu WWW z pojedynczej funkcji

```python
# demo_gradio.py
import gradio as gr
def powitaj(imie):
    return f"Czesc, {imie}! Pozdrowienia z Danaco Nexus."
demo = gr.Interface(fn=powitaj, inputs="text", outputs="text", title="Demo Danaco")
if __name__ == "__main__":
    demo.launch(server_name="127.0.0.1", server_port=7861, share=False, inbrowser=False)
```
```bash
env -u DISPLAY timeout 10 python3 demo_gradio.py &
sleep 5
curl -s http://127.0.0.1:7861/config | head -c 300
```
Wynik (potwierdzone): JSON z `"version":"6.15.1"`, `"mode":"interface"`, komponent `markdown` z
tytułem „Demo Danaco" — aplikacja faktycznie wstała i serwuje właściwy interfejs. `env -u DISPLAY`
odpina zmienną środowiskową ekranu przed uruchomieniem — piaskownica agenta nie ma serwera X ani
przeglądarki (sekcja „Warunki pracy agenta"), więc jawne usunięcie `DISPLAY` zapobiega sytuacji, w
której biblioteka GUI/przeglądarki spróbowałaby się do niego podłączyć i zawiesiła proces zamiast
zgłosić czytelny błąd — ta sama zasada dotyczy `docling-view` (skill `python-dokumenty`), które bez
`DISPLAY` kończy się czysto zamiast wisieć (patrz uzupełnienie tamtego skilla).

### Przepis 4 — `gradio`: ograniczenia programowego wywołania API w wersji 6.x

```bash
curl -s -X POST http://127.0.0.1:7861/api/predict -H "Content-Type: application/json" -d '{"data": ["Danaco"]}'
```
Wynik (potwierdzone): `{"detail":"Not Found"}` — **stary** endpoint `/api/predict` (znany ze starszych
wersji Gradio 3.x/4.x, powszechny w przykładach w internecie) **nie istnieje** w zainstalowanej wersji
**6.15.1**. Nowe API kolejkuje żądania przez Server-Sent Events pod `/gradio_api/call/{nazwa_funkcji}`
(potwierdzone w polu `api_prefix` z przepisu 3), z osobnym żądaniem inicjującym i drugim pobierającym
wynik po `event_id` — wyraźnie bardziej złożone niż prosty synchroniczny POST. **Wniosek praktyczny:**
do zautomatyzowanego testu API aplikacji Gradio używaj oficjalnego klienta Pythona `gradio_client`
(potwierdzone: zainstalowany w tym środowisku, wersja **2.5.0** — `python3 -c "import gradio_client;
print(gradio_client.__version__)"`) zamiast ręcznie odtwarzać protokół SSE przez `curl`:
```python
from gradio_client import Client
klient = Client("http://127.0.0.1:7861")
print(klient.predict("Danaco", api_name="/predict"))
```
Prostsze i odporne na zmiany protokołu SSE między wersjami Gradio — klient sam odkrywa i obsługuje
aktualny format API danej instalacji.

### Przepis 5 — `mcp`: potwierdzona awaria w środowisku współdzielonym

```bash
mcp --help
```
Wynik (potwierdzone, dosłowne): `Error: typer is required. Install with 'pip install mcp[cli]'` —
środowisko `srodowiska/semgrep` ma zainstalowany pakiet `mcp`, ale **bez** dodatku `[cli]` (a więc bez
`typer`, na którym oparte jest CLI) — polecenie `mcp` w tej instalacji jest **całkowicie
niefunkcjonalne** niezależnie od podkomendy. To nie błąd użycia — to brakująca zależność opcjonalna w
zainstalowanym pakiecie.

### Przepis 6 — `mcp`: naprawa przez izolowane środowisko `uv venv` (bez dotykania środowiska współdzielonego)

```bash
uv venv mcp_venv
uv pip install --python mcp_venv/bin/python "mcp[cli]"
mcp_venv/bin/mcp version
```
Wynik (potwierdzone): instalacja pełnego zestawu zależności (`typer==0.27.2`, `uvicorn==0.54.0`,
`starlette`, `rich`...) w kilkanaście sekund, potem `mcp_venv/bin/mcp --help` pokazuje właściwe
podkomendy (`version`, `dev`, `run`, `install`) i `mcp_venv/bin/mcp version` → `MCP version 2.2.0`.
**To poprawna droga**, gdy zadanie klienta faktycznie wymaga działającego `mcp[cli]`: własny, tymczasowy
`uv venv` w katalogu roboczym zadania, **nie** próba naprawy/doinstalowania czegokolwiek do
`/danaco/programy` (zasada „nie zmieniaj niczego w /danaco/programy").

### Przepis 7 — `tiny-agents run --help`: struktura polecenia

```bash
tiny-agents run --help
```
Wynik: `Usage: tiny-agents run [OPTIONS] [PATH]` — jedyny argument to ścieżka do katalogu/pliku
konfiguracji agenta; brak innych opcji poza `--help`, cała konfiguracja (model, dostawca, narzędzia)
idzie przez plik `agent.json`, nie przez flagi wiersza poleceń.

### Przepis 8 — `tiny-agents run`: realne wywołanie — od trybu offline do braku tokenu

```bash
mkdir -p moj_agent
cat > moj_agent/agent.json << 'EOF'
{"model": "meta-llama/Llama-3.2-1B-Instruct", "provider": "hf-inference", "servers": []}
EOF
timeout 8 tiny-agents run moj_agent
```
Wynik (potwierdzone): `Agent loaded with 0 tools` (zgodnie z pustą listą `servers`), potem błąd:
`Cannot reach https://huggingface.co/api/models/...: offline mode is enabled` — domyślne
`HF_HUB_OFFLINE=1` tej powłoki (ta sama pułapka co w skillu `wiedza`) blokuje zapytanie **zanim**
dojdzie do kwestii tokenu. Po jawnym wyłączeniu trybu offline:
```bash
HF_HUB_OFFLINE=0 TRANSFORMERS_OFFLINE=0 timeout 10 tiny-agents run moj_agent
```
Wynik (potwierdzone): żądanie **faktycznie dociera** do `https://router.huggingface.co/hf-inference/
models/.../chat/completions` (przez pośrednika sieciowego) i kończy się `401 Unauthorized` — brak
ważnego tokenu Hugging Face. **Nie wykonano dalej — brak klucza** (zgodnie z zasadą dla programów
wymagających API: bez klucza sprawdzamy parsowanie/błędy, nie właściwe wywołanie płatne/uwierzytelnione).
Z ważnym `HF_TOKEN` (`hf auth login`, skill `wiedza`) to samo polecenie powinno przejść do faktycznej
odpowiedzi modelu — struktura i miejsce awarii są w pełni zdiagnozowane, tylko autoryzacja brakuje.

### Przepis 9 — `opentelemetry-instrument`: pułapka „nic się nie loguje" bez zainstalowanych pakietów instrumentacji

```python
# skrypt_sql.py
import sqlite3
conn = sqlite3.connect(":memory:")
conn.execute("CREATE TABLE t (x INTEGER)")
conn.execute("INSERT INTO t VALUES (1)")
print(list(conn.execute("SELECT * FROM t")))
```
```bash
OTEL_TRACES_EXPORTER=console OTEL_METRICS_EXPORTER=none OTEL_LOGS_EXPORTER=none \
  opentelemetry-instrument python3 skrypt_sql.py
```
Wynik (potwierdzone): tylko `[(1,)]` (wyjście samego skryptu) — **żadnego śladu telemetrii**, mimo że
`opentelemetry-bootstrap -a requirements` (sekcja 3) wykrył pasujący pakiet
`opentelemetry-instrumentation-sqlite3` dla tej właśnie operacji. **Przyczyna: wykrycie ≠ instalacja** —
`-a requirements` tylko **listuje**, co by pasowało; bez faktycznego `pip install` (przez `-a install`,
świadomie pominięte w tym środowisku współdzielonym, patrz sekcja 3) pakiet instrumentacji fizycznie nie
istnieje w `site-packages`, więc `opentelemetry-instrument` nie ma czego użyć — uruchamia program
zwyczajnie, bez żadnego patcha. **Wniosek praktyczny:** `opentelemetry-instrument` bez wcześniej
zainstalowanych pakietów `opentelemetry-instrumentation-*` (w izolowanym `uv venv` projektu, analogicznie
do przepisu 6) jest funkcjonalnie no-opem — nie licz na automatyczną telemetrię „z samej obecności"
polecenia.

### Przepis 10 — `opentelemetry-bootstrap --version`: potwierdzenie wersji

```bash
opentelemetry-bootstrap --version
```
Wynik (potwierdzone): `opentelemetry-bootstrap 0.58b0` — ta sama wersja (numeracja beta) co
poszczególne pakiety `opentelemetry-instrumentation-*` z przepisu 11, bo wszystkie pochodzą z jednego,
wspólnie wersjonowanego wydania projektu `opentelemetry-python-contrib`.

### Przepis 11 — `opentelemetry-bootstrap -a requirements`: bezpieczny skan bez instalacji

```bash
opentelemetry-bootstrap -a requirements
```
Wynik (potwierdzone): 13 linii pakietów wykrytych jako pasujące do zainstalowanych bibliotek środowiska
`semgrep` (`opentelemetry-instrumentation-sqlite3`, `-httpx`, `-requests`, `-starlette`, `-urllib3` i
inne) — **nic nie zostało zainstalowane**, to czysty, bezpieczny skan do odczytu. Pełna diagnoza
**przed** podjęciem decyzji o faktycznej instalacji (którą, jeśli potrzebna, wykonujesz w osobnym `uv
venv`, nigdy w środowisku współdzielonym — patrz sekcja 3 i przepis 6 dla analogicznego wzorca z `mcp`).

### Przepis 12 — `opentelemetry-instrument --version`/`--help`: identyfikacja i pełna lista strojenia

```bash
opentelemetry-instrument --version
```
Wynik (potwierdzone): `opentelemetry-instrument 0.58b0` — ta sama wersja co `opentelemetry-bootstrap`
(przepis 10), spójna w obrębie jednego wydania pakietu. `--help` wypisuje kilkanaście flag strojenia
eksportu wsadowego (`--bsp_max_export_batch_size`, `--bsp_schedule_delay`, `--blrp_*` dla logów) — w
typowym użyciu agenta niepotrzebne (wartości domyślne wystarczają do jednorazowego testu/demonstracji
jak w przepisie 9), przydatne dopiero przy strojeniu telemetrii pod rzeczywiste obciążenie produkcyjne
poza zakresem piaskownicy.

## 5. Jakość, wydajność, limity, pułapki

- **Wszystkie serwery/procesy długotrwałe — zawsze pod `timeout`** (sekcja 2) — najważniejsza zasada
  tej paczki w piaskownicy agenta.
- **`gradio` API zmieniło się między wersjami** (przepis 4) — nie kopiuj przykładów `curl .../api/
  predict` ze starszej dokumentacji/internetu bez sprawdzenia wersji zainstalowanej na serwerze
  (`/config` → pole `version`).
- **`mcp` w `srodowiska/semgrep` jest złamane bez dodatku `[cli]`** (przepis 5) — zawsze izolowany
  `uv venv`, jeśli zadanie faktycznie potrzebuje działającego narzędzia (przepis 6).
- **`opentelemetry-instrument` bez zainstalowanych pakietów instrumentacji nic nie robi, cicho**
  (przepis 9) — brak błędu, brak ostrzeżenia, po prostu brak telemetrii; łatwo błędnie uznać, że
  „śledzenie działa, tylko nic ciekawego się nie dzieje", zamiast że w ogóle nie jest aktywne.
- **`-a install` (opentelemetry) modyfikuje aktywne środowisko** — nigdy w `srodowiska/semgrep`
  współdzielonym z innymi autorami/zadaniami na tym serwerze.
- **`tiny-agents`/HF Inference wymaga tokenu** (przepis 8) — bez `HF_TOKEN` każde wywołanie modelu
  kończy się `401`, niezależnie jak poprawnie skonfigurowany jest reszta `agent.json`.
- **Wydajność:** start `uvicorn`/`gradio` — 1–3 sekundy do gotowości przyjmowania żądań (obserwowane w
  przepisach, stąd `sleep` przed pierwszym `curl`); sam ruch HTTP na lokalnym gołym ASGI — pojedyncze
  milisekundy.

## 6. Łączenie z innymi programami i weryfikacja wyniku

- **`uvicorn` → `httpx`/`curl`:** standardowy sposób sprawdzenia, że serwer wstał i odpowiada poprawnie
  (przepisy 1–2) — kod HTTP i treść odpowiedzi to bramka programowa, nie trzeba przeglądarki.
- **`gradio` → wyniki innych skilli tej partii:** funkcja przekazana do `gr.Interface` może być
  bezpośrednio wynikiem `python-rozszerzenia-natywne` (np. szybka funkcja skompilowana przez `mypyc`)
  albo dowolnego innego narzędzia z tej partii — szybki sposób pokazania klientowi działania funkcji bez
  budowania pełnej strony.
- **`mcp`/`tiny-agents` → serwery MCP innych programów Nexusa:** `claude mcp list`/`gopls mcp` (osobne
  skille) to gotowe serwery MCP, które `tiny-agents` **mógłby** podłączyć przez pole `servers` w
  `agent.json` — poza zakresem przetestowanym tutaj (wymagałoby działającego tokenu HF), ale struktura
  konfiguracji jest już potwierdzona (przepis 8).
- **`opentelemetry-instrument` → kolektor OTLP:** w realnym wdrożeniu `OTEL_TRACES_EXPORTER=otlp` z
  `OTEL_EXPORTER_OTLP_ENDPOINT` wskazującym prawdziwy kolektor (poza zakresem piaskownicy) zamiast
  `console` użytego w przepisie 9 do samej weryfikacji, że mechanizm w ogóle działa.
- **Weryfikacja wyniku:** kod HTTP `200` + treść JSON zgodna z oczekiwaną (`uvicorn`/`gradio`); kod
  wyjścia `0` z `mcp version`/`--help` w izolowanym `uv venv` (`mcp` naprawione); komunikat błędu
  zawierający `401`/nazwę brakującej zależności jako czytelna diagnoza zamiast milczącej porażki
  (`tiny-agents`, `mcp` w środowisku współdzielonym).

## 7. Licencja

`uvicorn` — **BSD-3-Clause**. `gradio` — **Apache License 2.0**. `mcp` (Python SDK protokołu Model
Context Protocol) — **MIT**. `huggingface_hub`/`tiny-agents` — **Apache License 2.0**; wywołania modeli
przez HF Inference API podlegają **osobnym warunkom usługi Hugging Face** i licencji konkretnego modelu
(np. `meta-llama/Llama-3.2-1B-Instruct` — licencja społecznościowa Meta, niekomercyjna/z ograniczeniami
zależnie od skali użycia — sprawdź kartę modelu przed użyciem produkcyjnym). `opentelemetry-bootstrap`/
`opentelemetry-instrument` — **Apache License 2.0**. Wszystkie sześć: wolne użycie komercyjne narzędzia
samego w sobie bez ograniczeń; ograniczenia (jeśli występują) dotyczą **modeli** wywoływanych przez
`tiny-agents`, nie samych poleceń tej paczki.
