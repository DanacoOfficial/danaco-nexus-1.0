---
name: pyinstrument
description: >-
  pyinstrument 5.1.3 — profiler próbkujący Pythona: drzewo wywołań z czasem rzeczywistym (także
  oczekiwanie na sieć, pliki, sleep), raport tekstowy, HTML, JSON, speedscope, pstats; ukrywanie
  kodu bibliotek, oś czasu (-t), zapis i ponowne otwarcie sesji, API w kodzie (Profiler). Użyj, gdy
  skrypt lub zadanie Pythona działa za wolno i trzeba wskazać, która funkcja zabiera czas, przed
  optymalizacją, przy porównaniu wersji. Proces już działający — austin lub py-spy; pamięć — memray;
  CPU i pamięć linia po linii — scalene.
---

# pyinstrument — gdzie Python traci czas

## 1. Do czego służy i kiedy sięgać

pyinstrument uruchamia skrypt (albo moduł, albo fragment kodu) i co ok. 1 ms zapisuje stos wywołań.
Z próbek buduje **drzewo wywołań z czasem zegarowym** (wall clock) — widać nie tylko obliczenia, ale
też czekanie na sieć, bazę, dysk i `sleep`. Domyślnie ukrywa ramki bibliotek (`[5 frames hidden]
json, <built-in>`), więc raport pokazuje przede wszystkim Twój kod.

Przykład z serwera (skrypt „raportu”: 60 000 rekordów, normalizacja opisów, podpis SHA-256, symulowane
wywołanie API 0,3 s):
```
Recorded: 09:57:42  Samples: 109   Duration: 0.525   CPU time: 0.224
0.524 <module>  raport.py:1
└─ 0.520 main  raport.py:15
   ├─ 0.302 czekaj_na_api  raport.py:12
   │  └─ 0.302 sleep  <built-in>
   ├─ 0.144 podpis  raport.py:9
   │  ├─ 0.094 dumps  json/__init__.py:185
   ├─ 0.054 normalizuj  raport.py:6
   └─ 0.008 wczytaj  raport.py:3
```
Od razu widać: 57% czasu to czekanie na API (nie ma sensu optymalizować pętli), z obliczeń najdroższy
jest `json.dumps` w `podpis`.

Kiedy sięgać: skrypt, zadanie wsadowe, test lub endpoint działa za wolno; przed optymalizacją (żeby
optymalizować właściwe miejsce); do porównania wersji przed i po zmianie.

### Czym różni się od podobnych narzędzi na serwerze

| Narzędzie | Różnica (sprawdzone na tym samym skrypcie) | Kiedy wybrać |
|---|---|---|
| `pyinstrument` | czas zegarowy, drzewo, niski narzut (0,54 s → ~0,69 s z zapisem), czytelny raport bez konfiguracji | pierwszy wybór dla „dlaczego ten skrypt jest wolny” |
| `python -m cProfile` | deterministyczny (każde wywołanie), duży narzut: czas `podpis` zawyżony do 0,267 s (pyinstrument: 0,144 s), wynik to płaska tabela | liczba wywołań funkcji, zgodność z narzędziami pstats |
| `austin` | próbkuje z zewnątrz, **podłącza się do działającego procesu** (`-p PID`), bez zmian w kodzie | usługa w biegu, długie procesy |
| `py-spy` (`/danaco/programy/bin/py-spy`) | jak austin: zewnętrzny, `top`, `dump`, wykres płomieniowy | procesy produkcyjne, zawieszenia |
| `scalene` | CPU, pamięć i GPU z rozbiciem na linie, Python vs C | gdy trzeba wiedzieć, czy czas idzie w Pythonie, czy w bibliotece natywnej |
| `memray` | alokacje pamięci | wycieki i szczyty pamięci |
| `hyperfine` | mierzy **cały** program wielokrotnie, statystyka | porównanie wersji jako liczby, nie „gdzie” |

### Współpraca z `bramka`

`bramka` uruchamia testy (pytest) i lintery; profilowania nie robi. pyinstrument przydaje się, gdy
bramka jest wolna przez konkretny test: `pyinstrument -m pytest -q tests/test_wolny.py` pokaże, co
zabiera czas (przepis 9). Dla testów bramki sprawdzanych w pętli (`bramka --czuwaj`) warto wcześniej
wyprofilować najwolniejsze testy.

## 2. Instalacja i ścieżki na serwerze

| Element | Wartość |
|---|---|
| Polecenie | `pyinstrument` → nakładka `/danaco/programy/bin/pyinstrument` → środowisko `/danaco/programy/kod/narzedzia/python-analiza-kodu/srodowisko` |
| Wersja | `pyinstrument 5.1.3, on Python 3.13.15` |
| Rejestr | `/danaco/programy/katalog/rejestr/kod.json`, wpis `"polecenie": "pyinstrument"`, wywołanie `pyinstrument -r html -o $TMPDIR/profil.html skrypt.py` |
| API | `from pyinstrument import Profiler` — tylko w interpreterze tego środowiska (`…/srodowisko/bin/python`) |

**Ważne:** skrypt uruchamiany przez `pyinstrument` działa w interpreterze środowiska
`python-analiza-kodu`. Kod, który importuje biblioteki z innego środowiska serwera, kończy się
`ModuleNotFoundError` (sprawdzone: `import peewee`). Rozwiązanie — dołożenie ścieżki pakietów tamtego
środowiska (ta sama wersja Pythona 3.13):
```bash
PYTHONPATH=/danaco/programy/kod/python/srodowiska/narzedzia/lib/python3.13/site-packages pyinstrument skrypt.py   # peewee 4.5.1 — działa
PYTHONPATH=/danaco/programy/kod/python/srodowiska/dane/lib/python3.13/site-packages pyinstrument np.py              # numpy — działa
```

## 3. Pliki tymczasowe, cache i zapisane sesje

- Każdy przebieg jest zapisywany jako sesja w `$XDG_DATA_HOME/pyinstrument/reports/<data>.pyisession`
  — na serwerze `/danaco/cache/konta/$USER/local/share/pyinstrument/reports/` (sprawdzone:
  `2026-09-29T09-57-42.pyisession`). Raport kończy się podpowiedzią `pyinstrument --load-prev
  2026-09-29T09-57-42 [options]`. Katalog rośnie — okresowo czyść stare sesje.
- Raporty HTML/JSON zapisuj do `$TMPDIR` = `/danaco/cache/konta/$USER/tmp` lub katalogu raportów — nie
  do repozytorium. HTML ~100 KB (sprawdzone: 105 475 B).

## 4. Pełny przegląd opcji

| Opcja | Znaczenie |
|---|---|
| `pyinstrument skrypt.py [argumenty]` | profil skryptu |
| `-m MODUŁ` | jak `python -m` (np. `-m pytest`) |
| `-c 'KOD'` | kod z wiersza poleceń |
| `--from-path` | szukaj skryptu w `PATH` |
| `-o, --outfile PLIK` | zapis raportu; format z rozszerzenia (`.html`, `.json`, `.pyisession`…) |
| `-r, --renderer` | `text` (domyślny), `html`, `json`, `speedscope`, `pyisession`, `pstats` lub własna klasa |
| `-p, --render-option` | opcje renderera, np. `-p time=percent_of_total`, `-p processor_options.filter_threshold=0` |
| `-t, --timeline` | oś czasu: kolejność wywołań zachowana, bez łączenia powtórzeń |
| `--hide GLOB`, `--hide-regex`, `--show GLOB`, `--show-regex`, `--show-all` | które ramki ukrywać/pokazywać |
| `--load PLIK.pyisession`, `--load-prev ID` | otwarcie zapisanej sesji z nowymi opcjami |
| `-i, --interval SEK` | odstęp próbkowania (domyślnie ~0,001) |
| `--use-timing-thread` | osobny wątek taktujący (mniejszy narzut na niektórych systemach) |
| `--target-description` | opis w nagłówku raportu |
| `--unicode`/`--no-unicode`, `--color`/`--no-color` | wygląd tekstu |

## 5. Przepisy krok po kroku (sprawdzone 29.09.2026)

Skrypt próbny `$TMPDIR/pi/raport.py`: `wczytaj(60000)` (lista słowników), `normalizuj` (wyrażenie
regularne na opisie), `podpis` (`hashlib.sha256(json.dumps(…))`), `czekaj_na_api` (`time.sleep(0.3)`).

### Przepis 1. Pierwszy profil w terminalu
```bash
pyinstrument raport.py
```
Wynik jak w sekcji 1. Czytanie: liczba po lewej to czas zegarowy w sekundach całego poddrzewa; `[self]`
— czas w samej funkcji bez wywołań; `[N frames hidden]` — ukryte ramki bibliotek. W nagłówku
`Duration` (zegar) i `CPU time` — duża różnica (0,525 vs 0,224) oznacza czekanie (I/O, sieć, sleep).

### Przepis 2. Procenty zamiast sekund, bez ponownego uruchamiania
```bash
pyinstrument --load-prev 2026-09-29T09-57-42 -p time=percent_of_total
# 100.0% <module>  raport.py:1
# └─ 99.1% main  raport.py:15
#    ├─ 57.6% czekaj_na_api  raport.py:12
#    ├─ 27.5% podpis  raport.py:9
```
Sesje z `--load-prev` (albo `--load plik.pyisession`) pozwalają oglądać ten sam profil w różnych
widokach — przydatne przy wolnych programach, których nie chcesz uruchamiać ponownie.

### Przepis 3. Raport HTML do przeglądu i do zgłoszenia
```bash
pyinstrument -r html -o "$TMPDIR/pi/profil.html" raport.py      # ~105 KB, interaktywne drzewo
```
HTML otwiera się w przeglądarce (zwijanie gałęzi, wyszukiwanie). Plik jest samodzielny — można go
dołączyć do zgłoszenia lub PR.

### Przepis 4. Wykres płomieniowy w speedscope i dane JSON
```bash
pyinstrument -r speedscope -o "$TMPDIR/pi/profil.speedscope.json" raport.py
# {"$schema": "https://www.speedscope.app/file-format-schema.json", "name": "CPU profile for 'Program: raport.py' …
pyinstrument -r json -o "$TMPDIR/pi/profil.json" raport.py
python3 -c "import json; print(list(json.load(open('$TMPDIR/pi/profil.json')).keys()))"
# ['start_time', 'duration', 'sample_count', 'target_description', 'cpu_time', 'root_frame']
pyinstrument -r pstats -o "$TMPDIR/pi/profil.pstats" raport.py    # dla narzędzi pstats/snakeviz
```

### Przepis 5. Kolejność zdarzeń — oś czasu
```bash
pyinstrument -t raport.py
# 0.538 <module>
# └─ 0.536 main
#    ├─ 0.013 wczytaj
#    ├─ 0.012 normalizuj …        ← wywołania w kolejności, bez sumowania powtórzeń
```
Oś czasu jest lepsza, gdy funkcja wywoływana jest wiele razy w różnych fazach programu (np. osobno
w części importu i części eksportu) i chcesz zobaczyć, która faza jest wolna.

### Przepis 6. Szybkie funkcje — gęstsze próbkowanie
```bash
pyinstrument -i 0.0001 raport.py | grep Samples       # Samples: 2411 (zamiast 109)
```
Gęstsze próbkowanie widzi krótkie funkcje, ale zwiększa narzut i pamięć. Dla długich zadań (minuty)
zwiększ `-i` (np. `0.01`), żeby ograniczyć zużycie pamięci na próbki.

### Przepis 7. Fragment kodu i moduł
```bash
pyinstrument -c "import json; [json.dumps(list(range(1000))) for _ in range(2000)]"
# 0.049 dumps  json/__init__.py:185 └─ JSONEncoder.encode └─ JSONEncoder.iterencode
pyinstrument -m http.server 8000         # przykład: moduł jak python -m (przerwij Ctrl-C, raport na końcu)
```

### Przepis 8. Profil fragmentu programu (API)
```python
# api.py — uruchom interpreterem środowiska: /danaco/programy/kod/narzedzia/python-analiza-kodu/srodowisko/bin/python api.py
from pyinstrument import Profiler
import raport
p = Profiler(interval=0.001)
with p:
    raport.wczytaj(50000)
    [raport.normalizuj("  A   b ") for _ in range(50000)]
print(p.output_text(unicode=False, color=False))
p.write_html("api.html")
```
Wynik: `Profile at …/api.py:4`, `0.151 <module>`, `|- 0.106 normalizuj  raport.py:6`; plik `api.html`
(88 KB). API pozwala profilować tylko wybrany fragment (np. obsługę jednego żądania), a nie cały start
programu. `Profiler(async_mode="enabled")` obejmuje kod asynchroniczny.

### Przepis 9. Wolne testy
```bash
pyinstrument -m pytest -q tests
# .  1 passed in 0.01s
# 0.461 _get_module_details  <frozen runpy>:105 …   [46 frames hidden]  pytest, _pytest, …
```
Przy krótkich testach dominuje start pytest (0,46 s importów). Profiluj pojedynczy wolny test
(`-m pytest -q tests/test_x.py::test_wolny`) i użyj `--show '*/moj_pakiet/*'`, żeby odsłonić swój kod
ukryty pod ramkami pytest.

### Przepis 10. Kod w bibliotekach — pokaż ukryte ramki
```bash
pyinstrument --show '*/json/*' raport.py        # odsłania ramki biblioteki json
pyinstrument --show-all raport.py                # wszystko (długi raport)
pyinstrument --hide '*/site-packages/*' raport.py
```

### Przepis 11. Skrypt z bibliotekami innego środowiska serwera
```bash
printf 'import numpy as np\na=np.random.rand(1500,1500)\nb=a@a\nprint(b.shape)\n' > np.py
PYTHONPATH=/danaco/programy/kod/python/srodowiska/dane/lib/python3.13/site-packages pyinstrument np.py
# (1500, 1500)
# 0.373 <module>  np.py:1
# ├─ 0.264 [self]  np.py            ← mnożenie macierzy liczone w kodzie natywnym numpy
# ├─ 0.099 <module>  numpy/__init__.py:1   ← sam import numpy
```
Czas w bibliotekach natywnych (numpy, BLAS) pojawia się jako `[self]` linii Pythona, która je woła —
pyinstrument nie widzi wnętrza kodu C. Do rozbicia Python/C: `scalene`.

### Przepis 12. Porównanie przed i po optymalizacji
```bash
pyinstrument -o "$TMPDIR/pi/przed.pyisession" raport.py
# … zmiana: np. podpis liczony z krotki zamiast json.dumps …
pyinstrument -o "$TMPDIR/pi/po.pyisession" raport.py
pyinstrument --load "$TMPDIR/pi/przed.pyisession" -p time=percent_of_total | head -12
pyinstrument --load "$TMPDIR/pi/po.pyisession" -p time=percent_of_total | head -12
hyperfine -w 1 'python3 raport.py'          # liczba do raportu: średni czas całego programu
```
Profil mówi **gdzie**, `hyperfine` — **ile** (z rozrzutem). Do decyzji używaj obu.

### Przepis 13. Kod asynchroniczny — czekanie przypisane do właściwej korutyny
```bash
pyinstrument async_p.py        # gather 5× asyncio.sleep(0.2) + obliczenia
# ├─ 0.222 run  asyncio/runners.py:161
# │        0.201 epoll.poll  <built-in>       ← czekanie widoczne jako pętla zdarzeń
```
Z wiersza poleceń czas czekania ląduje w pętli zdarzeń (`epoll.poll`). API z trybem asynchronicznym
przypisuje go korutynie, która czekała:
```python
p = Profiler(async_mode="enabled")
with p:
    await asyncio.gather(*(pobierz(i) for i in range(5)))
    s = sum(x * x for x in range(300000))
```
```
0.226 Handle._run
|- 0.200 pobierz  async_api.py:3
|  `- 0.200 sleep  asyncio/tasks.py:705
|     `- 0.200 [await]  asyncio/tasks.py
`- 0.026 main  async_api.py:6
```
Dla aplikacji asyncio (FastAPI, aiohttp) profiluj więc w kodzie, nie z wiersza poleceń.

### Przepis 14. Profil jednego żądania aplikacji Flask
```python
from flask import Flask, g, request
from pyinstrument import Profiler
app = Flask(__name__)

@app.before_request
def start():
    if request.args.get("profil"):
        g.p = Profiler(); g.p.start()

@app.after_request
def stop(resp):
    if getattr(g, "p", None):
        g.p.stop()
        open("endpoint.html", "w").write(g.p.output_html())
    return resp
```
Sprawdzone z klientem testowym Flask (`app.test_client().get("/raport?profil=1")` → `200`, 268 890 B
odpowiedzi, raport `endpoint.html` 80 KB). Profil włącza parametr `?profil=1`, więc zwykłe żądania nie
ponoszą kosztu. Flask jest w tym samym środowisku co pyinstrument; na produkcji włączaj taki
mechanizm tylko dla zaufanych użytkowników (raport ujawnia strukturę kodu).

### Przepis 15. Od profilu do poprawki — pomiar efektu
Profil z przepisu 1 wskazał `json.dumps` w `podpis` i `re.sub` w `normalizuj`. Zmiana:
```python
def normalizuj(opis):
    return " ".join(opis.split()).lower()                 # zamiast re.sub(r"\s+", " ", …)
def podpis(rek):
    return hashlib.sha256(f"{rek['id']}|{rek['opis']}|{rek['kwota']}".encode()).hexdigest()   # zamiast json.dumps
```
```bash
pyinstrument raport_po.py
# ├─ 0.302 czekaj_na_api     ← bez zmian (czekanie)
# ├─ 0.062 podpis            ← było 0.144
# ├─ 0.027 normalizuj        ← było 0.054
hyperfine -w 1 -r 5 'python3 raport.py' 'python3 raport_po.py'
# 496.4 ms ± 19.2 ms  →  385.8 ms ± 4.9 ms;  1.29 ± 0.05 times faster
```
Czas procesora spadł z 186 ms do 75 ms (`User`), a całość tylko o 29%, bo 0,3 s to czekanie na „API”.
Uwaga: zmiana formatu podpisu zmienia wartości skrótów — w prawdziwym systemie to decyzja o
zgodności danych, nie tylko optymalizacja; najpierw test, że wynik jest akceptowalny.

### Przepis 15a. Widok płaski i najdrobniejsze ramki
```bash
pyinstrument --load-prev 2026-09-29T09-57-42 -p flat=true | sed -n '8,12p'
# 0.302 sleep  <built-in>
# 0.080 [self]  raport.py
# 0.052 JSONEncoder.iterencode  json/encoder.py:207
# 0.026 Pattern.sub  <built-in>
pyinstrument --load-prev 2026-09-29T09-57-42 -p processor_options.filter_threshold=0 | wc -l   # 33 zamiast 28 linii
```
Widok płaski (`flat=true`) sumuje czas funkcji niezależnie od miejsca wywołania — dobra lista
„najdroższych funkcji w ogóle”; próg filtra `0` pokazuje także ramki odrzucane domyślnie jako zbyt krótkie.

### Przepis 16. Wzorzec „N+1 zapytań” w profilu
```python
def po_jednym():          # 20 000 faktur, dla każdej osobne zapytanie o klienta
    return [db.execute("select nazwa from klient where id=?", (k,)).fetchone()
            for (k,) in db.execute("select klient_id from faktura")]
def jednym_zapytaniem():  # to samo złączeniem
    return db.execute("select k.nazwa from faktura f join klient k on k.id=f.klient_id").fetchall()
```
```
├─ 0.034 po_jednym
│  ├─ 0.022 Connection.execute  <built-in>     ← tysiące krótkich wywołań bazy
│  └─ 0.006 Cursor.fetchone  <built-in>
├─ 0.008 jednym_zapytaniem
│  └─ 0.008 Cursor.fetchall  <built-in>
```
Na SQLite w pamięci różnica to „tylko” 4×; przy bazie przez sieć (PostgreSQL, API) każde wywołanie
dokłada opóźnienie sieci i ten sam wzorzec potrafi zająć minuty. W profilu rozpoznasz go po dużej
liczbie czasu w `execute`/`fetchone`/`request` rozłożonej na pętlę.

## 5a. Typowe obrazy w profilu i co z nimi zrobić

| Obraz w drzewie | Znaczenie | Kierunek poprawki |
|---|---|---|
| duży `sleep`, `recv`, `read`, `epoll.poll`; `CPU time` ≪ `Duration` | program czeka | równoległość (asyncio, wątki), mniej zapytań, pamięć podręczna |
| wiele `execute`/`request` pod pętlą | N+1 (przepis 16) | złączenie, zapytanie zbiorcze, pobranie z wyprzedzeniem |
| `json.dumps`/`re.sub`/formatowanie w pętli na setkach tysięcy elementów | koszt na element | prostsze operacje (przepis 15), prekompilacja, obliczenie raz |
| duże `<module>` bibliotek na starcie (np. 0,46 s importów pytest, 0,1 s numpy) | koszt importu | leniwe importy w narzędziach CLI; nie mieszać startu z pomiarem pracy |
| duże `[self]` przy wywołaniu biblioteki natywnej | praca w C (numpy, BLAS) | algorytm, rozmiar danych, `scalene` do szczegółów |
| jedna funkcja o dużym `[self]` w czystym Pythonie | pętla interpretowana | wektoryzacja, struktury danych (słownik zamiast listy), `numba` |

## 6. Integracja z innymi programami serwera

- **`austin`**, **`py-spy`** — procesy już działające i długie usługi (bez restartu).
- **`scalene`**, **`memray`** — CPU/pamięć z rozbiciem na linie, alokacje.
- **`hyperfine`** — powtarzalny pomiar całego programu (przepis 12).
- **`radon`** — złożone funkcje; profil mówi, czy są też wolne i czy warto zacząć od nich.
- **`pytest`**/**`bramka`** — profil wolnego testu (przepis 9).
- **`python-narzedzia`**, **`python-dane`** — kod z tych środowisk przez `PYTHONPATH` (sekcja 2).

## 7. Wydajność i narzut

- Skrypt próbny: bez profilera 0,54 s, z pyinstrument (zapis raportu) ~0,69 s — narzut rzędu
  kilkunastu procent, rozkład czasów zgodny z rzeczywistością.
- `cProfile` na tym samym: 0,79 s, a czas funkcji wywoływanej 60 000 razy zawyżony prawie dwukrotnie
  (0,267 s zamiast 0,144 s) — koszt pomiaru każdego wywołania.
- Pamięć na próbki rośnie z czasem działania i gęstością (`-i`); dla zadań wielominutowych `-i 0.005`–`0.01`.

## 8. Typowe błędy: objaw → przyczyna → naprawa

| Objaw | Przyczyna | Naprawa |
|---|---|---|
| `ModuleNotFoundError` przy profilowaniu | skrypt działa w środowisku `python-analiza-kodu` | `PYTHONPATH=…/site-packages` środowiska docelowego (Python 3.13) |
| Profil pokazuje głównie `sleep`, `recv`, `read` | program czeka (I/O, sieć) | optymalizuj zapytania/połączenia, nie pętle |
| Duże `[self]` przy wywołaniu numpy/pandas | czas w kodzie natywnym | `scalene`; zmiana algorytmu/wektoryzacja |
| Wszystko „w ukrytych ramkach” (pytest, frameworki) | domyślne ukrywanie bibliotek | `--show '*/moj_pakiet/*'` albo `--show-all` |
| Za mało próbek, funkcje niewidoczne | program krótszy niż kilka ms × próbki | `-i 0.0001` lub powtórz operację w pętli |
| Katalog sesji rośnie | każdy przebieg zapisuje `.pyisession` | czyść `~/.local/share/pyinstrument/reports` (w cache konta) |
| Proces produkcyjny nie może być zrestartowany | pyinstrument uruchamia program sam | `austin -p PID` / `py-spy dump --pid` |

## 9. Checklista

- [ ] Najpierw profil, potem optymalizacja — i tylko tam, gdzie profil pokazuje czas.
- [ ] Sprawdzona różnica `Duration` vs `CPU time` (czekanie czy liczenie?).
- [ ] Profil na realistycznych danych (rozmiar jak w produkcji), nie na trzech rekordach.
- [ ] Raporty w `$TMPDIR`; sesje sprzątane.
- [ ] Kod z innych środowisk przez `PYTHONPATH`, ta sama wersja Pythona.
- [ ] Wynik zmiany potwierdzony liczbą (`hyperfine`) i testami (`bramka`).

## 10. Ścieżka nauki

1. **Start:** przepis 1 — czytanie drzewa, `[self]`, ukryte ramki, zegar vs CPU.
2. **Widoki:** przepisy 2, 5 — procenty, oś czasu, ponowne otwarcie sesji.
3. **Raporty:** przepisy 3, 4 — HTML, speedscope, JSON, pstats.
4. **Precyzja:** przepisy 6, 10 — próbkowanie, ramki bibliotek.
5. **W kodzie i testach:** przepisy 8, 9 — API, pytest.
6. **Zaawansowane:** przepisy 11, 12 — inne środowiska, porównania, łączenie z `hyperfine`, `scalene`,
   `austin`.

## 11. Licencja

pyinstrument — licencja **BSD-3-Clause**; swobodne użycie komercyjne.
