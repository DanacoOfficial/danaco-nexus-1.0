---
name: locust
description: >-
  locust 2.46.6 — testy obciążeniowe HTTP opisane w Pythonie (locustfile z klasami użytkowników,
  wagami zadań, czasem namysłu, tagami), tryb bez interfejsu --headless z podsumowaniem, percentylami,
  raportem HTML, CSV i JSON, wiele procesów (--processes) lub master/worker. Progi (np. odsetek błędów,
  p95) przez zdarzenie quitting i kod wyjścia. Użyj, gdy trzeba sprawdzić wydajność API pod
  obciążeniem, scenariusze użytkowników wymagają logiki w Pythonie albo zespół pisze testy w Pythonie.
  Proste testy skryptem JS z wbudowanymi progami — k6; profil kodu serwera — pyinstrument.
---

# locust — testy obciążeniowe w Pythonie

## 1. Do czego służy i kiedy sięgać

locust uruchamia wielu wirtualnych „użytkowników” (gorutyny gevent), z których każdy w pętli wykonuje
zadania opisane w Pythonie — żądania HTTP z logiką (logowanie, koszyk, zależności między krokami) — i
mierzy czasy odpowiedzi, przepustowość oraz błędy. Wynik: tabela per endpoint (liczba żądań, błędy,
średnia, min, max, mediana, żądania/s), percentyle (50–100%), raport HTML, pliki CSV/JSON.

Przykład z serwera — lokalna aplikacja Flask (3 endpointy), 20 użytkowników przez 10 s:
```
Type  Name            # reqs   # fails |  Avg  Min  Max  Med |  req/s  failures/s
POST  /api/koszyk        185   0(0.00%)|    1    0    8    2 |  18.78  0.00
GET   /api/produkty      504   0(0.00%)|   14    6   27   15 |  51.16  0.00
GET   /api/wolny         110   0(0.00%)|  202  200  206  200 |  11.17  0.00
      Aggregated         799   0(0.00%)|   37    0  206   14 |  81.11  0.00
Percentyle GET /api/produkty: 50% 15, 95% 21, 99% 23, 100% 28 ms
```
Kiedy sięgać: przed wdrożeniem zmian wydajnościowych, przy ustalaniu pojemności (ilu użytkowników
wytrzyma API), przy scenariuszach, w których kolejne żądania zależą od poprzednich, gdy zespół woli
Pythona niż JavaScript.

### Czym różni się od podobnych narzędzi na serwerze

| Narzędzie | Różnica (sprawdzone na tym samym API) | Kiedy wybrać |
|---|---|---|
| `locust` 2.46.6 | scenariusze w Pythonie, klasy użytkowników z wagami, interfejs WWW, tagi; progi trzeba zaprogramować (przepis 6); proces ~54 MB RSS przy 20 użytkownikach | logika w Pythonie, wiele typów użytkowników, eksploracja w interfejsie |
| `k6` v2.2.0 | skrypt JS, **wbudowane progi** (`thresholds: {http_req_duration: ['p(95)<500']}`), `checks`; 20 VU przez 10 s → 940 sprawdzeń, 100% udanych, 0,4 s CPU | CI z progami, proste scenariusze, bardzo wydajny generator |
| `hyperfine` | pomiar czasu **polecenia** (nie serwera pod obciążeniem) | porównanie wersji programu CLI |
| `pyinstrument`, `austin` | profil **kodu** serwera | gdzie serwer traci czas przy obciążeniu |
| `newman` | testy funkcjonalne kolekcji Postmana | poprawność API, nie wydajność |

### Współpraca z `bramka`

`bramka` uruchamia testy jednostkowe i lintery — obciążenia nie mierzy, a `.bramka.toml` nie przyjmuje
własnych poleceń. Testy locust uruchamiaj osobno: ręcznie przed wdrożeniem, w nocnym zadaniu CI albo
jako hak `pre-push` tylko dla gałęzi wydajnościowych (test trwa dziesiątki sekund). `bramka` sprawdza
poprawność, locust — zachowanie pod obciążeniem; oba są potrzebne.

## 2. Instalacja i ścieżki na serwerze

| Element | Wartość |
|---|---|
| Polecenie | `locust` → nakładka `/danaco/programy/bin/locust` → `/danaco/programy/kod/narzedzia/python-analiza-kodu/srodowisko/bin/locust` |
| Wersja | `locust 2.46.6` (Python 3.13.15) |
| Środowisko | `python-analiza-kodu` — zawiera też `flask` (przydatny do lokalnych serwerów próbnych), `pyinstrument`, `austin` |
| Rejestr | `/danaco/programy/katalog/rejestr/testy.json`, wpis `"polecenie": "locust"`, wywołanie `locust -f locustfile.py --headless -u 50 -r 10 -t 1m -H http://localhost:8000` |
| Interfejs WWW | domyślnie port 8089 na **wszystkich** interfejsach (`--web-host` domyślnie `*`) |

## 3. Pliki tymczasowe, wyniki, bezpieczeństwo

- Raporty (`--csv`, `--html`, `--json-file`) zapisuj do `$TMPDIR` = `/danaco/cache/konta/$USER/tmp` lub
  katalogu wyników CI, nie do repozytorium. `--csv PREFIKS` tworzy 4 pliki: `PREFIKS_stats.csv`,
  `PREFIKS_stats_history.csv`, `PREFIKS_failures.csv`, `PREFIKS_exceptions.csv`; raport HTML z
  wykresami ma ok. 0,9 MB (sprawdzone: 951 864 B).
- **Tylko własne serwery.** Test obciążeniowy cudzego serwisu bez zgody to atak DoS. Na serwerze
  Danaco testuj usługi lokalne (`http://localhost:…`) i środowiska testowe klientów za ich zgodą.
- Interfejs WWW bez `--headless` słucha na `*:8089` — na współdzielonym serwerze używaj
  `--web-host 127.0.0.1` albo `--web-login`, inaczej każdy w sieci może uruchomić test.
- Locust nie ma cache; logi idą na stderr (`--logfile` do pliku).

## 4. Pełny przegląd opcji (najważniejsze)

| Opcja | Znaczenie |
|---|---|
| `-f, --locustfile PLIK` | plik (lub katalog, lub lista) z klasami użytkowników; domyślnie `locustfile.py` |
| `-H, --host URL` | adres bazowy (nadpisuje `host` w klasie) |
| `-u, --users N`, `-r, --spawn-rate N` | szczytowa liczba użytkowników, ilu dodawać na sekundę |
| `-t, --run-time 30s\|5m\|1h` | czas testu (w trybie bez interfejsu) |
| `--headless`, `--autostart`, `--autoquit N` | bez interfejsu / z interfejsem, ale start od razu / wyjście N s po końcu |
| `-l, --list`, `--show-task-ratio`, `--show-task-ratio-json` | lista klas, proporcje zadań |
| `-T, --tags`, `-E, --exclude-tags` | wybór zadań oznaczonych `@tag` |
| `--only-summary`, `--print-stats` | tylko końcowa tabela / okresowe tabele w trybie WWW |
| `--csv PREFIKS`, `--csv-full-history` | CSV (także historia co przedział) |
| `--html PLIK` | raport HTML |
| `--json`, `--json-file PLIK`, `--skip-log` | statystyki w JSON (na stdout / do pliku), bez logów |
| `--reset-stats` | zeruj statystyki po zakończeniu rozruchu (mierz tylko stan ustalony) |
| `--processes N` | N procesów roboczych na tej maszynie (obejście GIL) |
| `--master`, `--worker`, `--master-host`, `--expect-workers N` | tryb rozproszony |
| `--web-host`, `--web-port/-P`, `--web-login`, `--tls-cert`, `--tls-key`, `--class-picker` | interfejs WWW |
| `--exit-code-on-error N` | kod wyjścia przy błędach żądań (domyślnie 1) |
| `-s, --stop-timeout SEK` | czas na dokończenie zadań przy zatrzymaniu |
| `--config PLIK` | plik konfiguracji (poza domyślnym `locust.conf`) |
| `-L, --loglevel`, `--logfile` | dziennik |
| `--equal-weights`, `--config-users` | równe wagi zadań, konfiguracja użytkowników z JSON |
| `--otel` | instrumentacja OpenTelemetry |

## 5. Anatomia locustfile

```python
import random
from locust import HttpUser, task, between, tag

class Klient(HttpUser):
    wait_time = between(0.1, 0.3)          # namysł między zadaniami (sekundy)

    @task(5)                                # waga 5
    def przegladaj(self):
        self.client.get("/api/produkty")

    @task(2)
    def do_koszyka(self):
        with self.client.post("/api/koszyk", json={"ilosc": random.randint(1, 8)},
                              catch_response=True) as r:
            if r.status_code == 422:
                r.success()                 # 422 to oczekiwana odpowiedź biznesowa, nie błąd

    @tag("wolne")
    @task(1)
    def wolny(self):
        self.client.get("/api/wolny", name="/api/wolny")
```
- `HttpUser.client` to sesja HTTP (ciasteczka i nagłówki zachowywane między żądaniami tego użytkownika).
- Wagi `@task(n)` ustalają proporcje — `--show-task-ratio` pokazał: przegladaj 62,5%, do_koszyka 25%, wolny 12,5%.
- `catch_response=True` pozwala samemu zdecydować o sukcesie/porażce (`r.success()`, `r.failure("opis")`).
- `name=` grupuje żądania o zmiennym adresie (`/produkt/123`, `/produkt/456` → jeden wiersz).
- `on_start`/`on_stop` — logowanie i wylogowanie użytkownika; `wait_time` także `constant(1)`,
  `constant_throughput(n)` (n zadań na sekundę na użytkownika).

## 6. Przepisy krok po kroku (sprawdzone 29.09.2026)

Serwer próbny: `serwer.py` (Flask z `python-analiza-kodu`, port 18089): `GET /api/produkty` (5–20 ms),
`POST /api/koszyk` (422 przy `ilosc > 5`), `GET /api/wolny` (200 ms). Uruchomienie:
`/danaco/programy/kod/narzedzia/python-analiza-kodu/srodowisko/bin/python serwer.py &`.

### Przepis 1. Test bez interfejsu z raportami
```bash
locust -f locustfile.py --headless -u 20 -r 10 -t 10s -H http://localhost:18089 --only-summary \
  --csv "$TMPDIR/lc/wyn" --html "$TMPDIR/lc/raport.html"
# … Ramping to 20 users at a rate of 10.00 per second … All users spawned: {"Klient": 20}
# … --run-time limit reached, shutting down … Shutting down (exit code 0)
# (tabela jak w sekcji 1)
```
Czas 10,2 s, 1 s CPU. `--only-summary` wyłącza tabele co kilka sekund — w logach CI zostaje tylko wynik.

### Przepis 2. Czytanie wyniku
- **req/s** — przepustowość; **Avg/Med** — typowy czas; **95%/99%** — ogon, który czują użytkownicy.
- `/api/wolny` (200 ms) podnosi średnią całości do 37 ms, choć mediana to 14 ms — średnia myli przy
  mieszance szybkich i wolnych endpointów; oceniaj endpointy osobno i po percentylach.
- Przepustowość zależy od `wait_time` i liczby użytkowników: 20 użytkowników z namysłem 0,1–0,3 s dało
  ok. 81 żądań/s — to model ruchu, a nie maksimum serwera. Maksimum mierzy się, zwiększając `-u` aż do
  wzrostu czasów i błędów.

### Przepis 3. Oczekiwane kody „błędów” biznesowych
Bez `catch_response` każda odpowiedź 4xx/5xx liczy się jako porażka. W pliku próbnym 422 z koszyka
oznaczono `r.success()` — stąd `0(0.00%)` porażek mimo losowych ilości do 8. Odwrotnie: `r.failure("za
wolno")`, gdy odpowiedź 200 przychodzi po czasie dłuższym niż wymagany.

### Przepis 4. Wybór zadań tagami
```bash
locust -f locustfile.py --headless -u 5 -r 5 -t 3s -H http://localhost:18089 --only-summary -E wolne
# w wyniku tylko /api/koszyk i /api/produkty
locust -f locustfile.py … -T wolne          # tylko zadania z @tag("wolne")
```

### Przepis 5. Proporcje zadań przed testem
```bash
locust -f locustfile.py --show-task-ratio
#  100.0  Klient
#   62.5    przegladaj
#   25.0    do_koszyka
#   12.5    wolny
locust -f locustfile.py -l          # Available Users: Klient
```

### Przepis 6. Progi i kod wyjścia dla CI
```python
# locust_prog.py
from locust import HttpUser, task, between, events

class K(HttpUser):
    wait_time = between(0.05, 0.1)
    @task
    def koszyk(self):
        self.client.post("/api/koszyk", json={"ilosc": 7})    # zawsze 422 = porażka

@events.quitting.add_listener
def progi(environment, **kw):
    s = environment.stats.total
    if s.fail_ratio > 0.01 or s.get_response_time_percentile(0.95) > 500:
        environment.process_exit_code = 3
```
```bash
locust -f locust_prog.py --headless -u 5 -r 5 -t 3s -H http://localhost:18089 --only-summary; echo $?
# … Aggregated 253 253(100.00%) …  Shutting down (exit code 3)   →  3
```
Locust nie ma wbudowanych progów jak k6 — ta funkcja to standardowy sposób. Bez niej test z błędami
kończy się kodem 1 (albo tym z `--exit-code-on-error`), ale wolne odpowiedzi — kodem 0.

### Przepis 7. JSON do dalszej analizy
```bash
locust -f locustfile.py --headless -u 5 -r 5 -t 3s -H http://localhost:18089 --json --skip-log > "$TMPDIR/lc/wynik.json"
python3 -c "import json; d=json.load(open('$TMPDIR/lc/wynik.json')); print(len(d), sorted(d[0].keys())[:6])"
# 3 ['last_request_timestamp', 'max_response_time', 'method', 'min_response_time', 'name', 'num_fail_per_sec']
```
Lista obiektów — jeden na endpoint (`name`, `method`, `num_requests`, `num_failures`, czasy, histogram).

### Przepis 8. Konfiguracja w pliku `locust.conf`
```ini
locustfile = locustfile.py
headless = true
users = 10
spawn-rate = 10
run-time = 3s
host = http://localhost:18089
only-summary = true
```
```bash
locust           # sam `locust` w katalogu z locust.conf — Aggregated 126 0(0.00%) …
```
Klucze to długie nazwy opcji. Plik w repozytorium dokumentuje, jak test uruchamiano; w CI nadpisujesz
tylko `-H` i `-u`.

### Przepis 9. Więcej mocy generatora — wiele procesów
```bash
locust -f locustfile.py --headless -u 40 -r 40 -t 4s -H http://localhost:18089 --only-summary --processes 4
# … (index 0) reported as ready. 1 workers connected. … 3 workers connected. …
```
Jeden proces Pythona obsługuje ograniczoną liczbę żądań (GIL). Gdy CPU generatora dochodzi do 100%,
wyniki zawyżają czasy — wtedy `--processes N` (tu: proces główny + robotnicy na tej maszynie) albo
`--master` + `--worker` na kilku maszynach. Sprawdzaj obciążenie generatora (`htop`) w trakcie testu.

### Przepis 10. Stan ustalony zamiast rozruchu
```bash
locust -f locustfile.py --headless -u 100 -r 10 -t 2m -H http://localhost:18089 --reset-stats --csv "$TMPDIR/lc/ustalony"
```
Przy `-r 10` rozruch do 100 użytkowników trwa 10 s; `--reset-stats` zeruje statystyki po jego
zakończeniu — raport opisuje obciążenie docelowe, a nie narastanie.

### Przepis 11. Interfejs WWW tylko lokalnie
```bash
locust -f locustfile.py -H http://localhost:18089 --web-host 127.0.0.1 -P 8089
# przeglądarka przez tunel SSH:  ssh -L 8089:127.0.0.1:8089 serwer
```
Interfejs pozwala zmieniać liczbę użytkowników w trakcie, oglądać wykresy na żywo i pobrać CSV.
Nigdy nie wystawiaj go na `*` bez `--web-login`.

### Przepis 12. Porównanie z k6 na tym samym endpoincie
```javascript
// k6.js
import http from 'k6/http';
import { sleep, check } from 'k6';
export const options = { vus: 20, duration: '10s', thresholds: { http_req_duration: ['p(95)<500'] } };
export default function () {
  const r = http.get('http://localhost:18089/api/produkty');
  check(r, { 'status 200': (x) => x.status === 200 });
  sleep(0.2);
}
```
```bash
k6 run --quiet k6.js
# checks_total 940 (92.78/s), checks_succeeded 100.00%     (0,4 s CPU generatora)
```
k6 daje progi i sprawdzenia bez kodu dodatkowego; locust — pełnię Pythona w scenariuszu (biblioteki,
dane testowe z plików, własna logika).

### Przepis 13. Scenariusz krokowy: odpowiedź jednego żądania w następnym
```python
from locust import HttpUser, SequentialTaskSet, task, constant

class Zakupy(SequentialTaskSet):
    def on_start(self):
        self.wybrany = None
    @task
    def lista(self):
        r = self.client.get("/api/produkty")
        self.wybrany = r.json()[0]["id"]
    @task
    def koszyk(self):
        self.client.post("/api/koszyk", json={"id": self.wybrany, "ilosc": 1}, name="/api/koszyk [po liście]")

class Klient(HttpUser):
    tasks = [Zakupy]
    wait_time = constant(0.1)
```
```bash
locust -f scen.py --headless -u 10 -r 10 -t 4s -H http://localhost:18089 --only-summary
# POST /api/koszyk [po liście]  180  0(0.00%) |  2 …  46.56 req/s
# GET  /api/produkty            180  0(0.00%) | 15 …  46.56 req/s     ← równe liczby: każdy koszyk po liście
```
`SequentialTaskSet` wykonuje zadania po kolei (zamiast losowo według wag), a stan (`self.wybrany`)
przechodzi między krokami — tak modeluje się ścieżki „lista → szczegóły → koszyk → zamówienie”.

### Przepis 14. Analiza CSV bez arkusza
```bash
duckdb -c "select Name, \"95%\" from '$TMPDIR/lc/wyn_stats.csv' order by 2 desc"
# /api/wolny 200 | Aggregated 200 | /api/produkty 21 | /api/koszyk 4
```
Plik `wyn_stats_history.csv` (co przedział czasu) pozwala narysować przebieg p95 i przepustowości w czasie
testu — np. do wykazania, że czasy rosną wraz z liczbą użytkowników.

### Przepis 15. Gdzie kończy się pojemność — obciążenie stopniowane
```bash
# stopnie.py: jeden użytkownik bez namysłu (constant(0)) woła GET /api/produkty
for u in 5 20 80; do
  locust -f stopnie.py --headless -u $u -r $u -t 5s -H http://localhost:18089 --json --skip-log > "$TMPDIR/lc/u$u.json"
done
```
Wynik (p95 policzony z histogramu `response_times` w JSON):

| Użytkownicy | Żądań w 5 s | Żądań/s | p95 [ms] |
|---|---|---|---|
| 5 | 1 511 | 302 | 24 |
| 20 | 4 007 | 801 | 41 |
| 80 | 4 293 | 859 | 130 |

Między 20 a 80 użytkownikami przepustowość prawie przestaje rosnąć (+7%), a p95 rośnie ponad
trzykrotnie — serwer (tu: serwer deweloperski Flask) osiągnął granicę. To „kolano” wykresu jest
odpowiedzią na pytanie o pojemność; dalsze zwiększanie obciążenia daje tylko dłuższe kolejki.
W prawdziwym teście stopnie trwają minutami, a generator działa na innej maszynie niż serwer.

### Przepis 16. Ciche logi w CI
```bash
locust -f stopnie.py --headless -u 2 -r 2 -t 2s -H http://localhost:18089 --only-summary 2>&1 | grep -c INFO      # 6
locust -f stopnie.py --headless -u 2 -r 2 -t 2s -H http://localhost:18089 --only-summary -L WARNING 2>&1 | grep -c INFO   # 0
```
`-L WARNING` usuwa komunikaty o rozruchu i zatrzymaniu, zostawiając tabele wyników (sprawdzone: 2 wiersze
`GET` — tabela i percentyle). `--logfile PLIK` przekierowuje dziennik do pliku (przy `-L WARNING` i
braku ostrzeżeń plik zostaje pusty).

## 7. Integracja z innymi programami serwera

- **`k6`** — progi w CI, lżejszy generator (przepis 12).
- **`pyinstrument`**, **`austin`** — profil serwera w trakcie testu (np. `austin -x 30 -o … python serwer.py`
  i równolegle locust).
- **`flask`** (to samo środowisko) — lokalne atrapy usług do prób.
- **`duckdb`** — analiza plików CSV (`select Name, "95%" from 'wyn_stats.csv' order by 2 desc`).
- **`jq`** — filtrowanie wyniku `--json`.
- **`bramka`** — poprawność przed testem wydajności.

## 8. Wydajność generatora

- 20 użytkowników, 10 s: 1 s CPU, ~54 MB RAM procesu locust — lekko. Setki i tysiące użytkowników
  z krótkim namysłem potrzebują `--processes` lub trybu rozproszonego.
- `FastHttpUser` (klient geventhttpclient, zainstalowany) bywa wydajniejszy niż `HttpUser` (requests),
  ale **zmierz to**: w próbie na lokalnym serwerze Flask (20 użytkowników bez namysłu, 5 s) `HttpUser`
  osiągnął 1 881 żądań/s, a `FastHttpUser` 1 137 żądań/s — wąskim gardłem był serwer, nie klient.
  Zmieniaj klienta dopiero wtedy, gdy CPU generatora jest przy 100%.
- Nie testuj z tej samej maszyny, na której działa serwer, jeśli mierzysz jego granice — generator
  i serwer walczą wtedy o CPU (w próbach powyżej to akceptowalne, bo celem była demonstracja).

## 9. Typowe błędy: objaw → przyczyna → naprawa

| Objaw | Przyczyna | Naprawa |
|---|---|---|
| Kod 0 mimo wolnych odpowiedzi | brak progów czasowych | zdarzenie `quitting` (przepis 6) lub k6 |
| 100% porażek przy poprawnym API | oczekiwane 4xx liczone jako błędy | `catch_response=True` + `r.success()` |
| Czasy rosną, CPU generatora 100% | GIL, za mało procesów | `--processes`, `FastHttpUser`, więcej maszyn |
| Setki wierszy w tabeli | każdy adres z identyfikatorem osobno | `name="/produkt/[id]"` |
| Średnia myli | mieszanka szybkich i wolnych endpointów | patrz na percentyle per endpoint |
| Interfejs dostępny z sieci | domyślne `--web-host *` | `--web-host 127.0.0.1` / `--web-login` |
| `ConnectionRefusedError` w wynikach | serwer nie działa / zły port | sprawdź `curl`, `-H` |
| Wyniki z rozruchu zaniżają przepustowość | statystyki od startu | `--reset-stats` |

## 10. Checklista

- [ ] Testuję tylko własne lub uzgodnione środowiska; nie produkcję klienta bez zgody.
- [ ] Scenariusz odzwierciedla ruch: wagi zadań, `wait_time`, dane testowe.
- [ ] Oczekiwane kody biznesowe oznaczone `catch_response`.
- [ ] Progi (błędy, p95) w `quitting` z kodem wyjścia; wyniki CSV/HTML w `$TMPDIR` lub CI.
- [ ] Generator nie jest wąskim gardłem (CPU < 80%, w razie potrzeby `--processes`).
- [ ] Interfejs WWW tylko na `127.0.0.1`.
- [ ] Po teście: profil serwera przy obciążeniu, jeśli wyniki są złe.
- [ ] Pojemność określona obciążeniem stopniowanym (przepis 15), a nie jednym przebiegiem.
- [ ] Ścieżki użytkownika zależne od poprzednich odpowiedzi modelowane `SequentialTaskSet` (przepis 13).

## 11. Ścieżka nauki

1. **Start:** sekcja 5 i przepis 1 — pierwszy test i raport.
2. **Wyniki:** przepis 2 — percentyle, przepustowość, pułapka średniej.
3. **Scenariusze:** przepisy 3, 4, 5 — kody biznesowe, tagi, proporcje.
4. **CI:** przepisy 6, 7, 8 — progi, JSON, konfiguracja.
5. **Skala:** przepisy 9, 10 — procesy, stan ustalony, `FastHttpUser`.
6. **Zaawansowane:** interfejs WWW (przepis 11), tryb rozproszony, porównanie z k6 (przepis 12),
   profil serwera pod obciążeniem (sekcja 7).

## 12. Licencja

locust — licencja **MIT**; swobodne użycie komercyjne.
