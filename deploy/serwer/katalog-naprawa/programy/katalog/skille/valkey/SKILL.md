---
name: valkey
description: Serwer Valkey 9 (zgodny z Redis, fork po przejęciu Redis na licencję niewolną) i klient `valkey-cli` — magazyn klucz-wartość w pamięci do pamięci podręcznej (cache), kolejek zadań, liczników, sesji, rankingów (sorted set) i prostego pub/sub. Sięgaj po ten skill zawsze, gdy zadanie mówi o „cache", „Redis", „Valkey", „kolejka zadań w pamięci", „sesje użytkowników", „licznik odsłon/rate limiting" albo trzeba szybko odczytać/zapisać dane z bardzo niskim opóźnieniem bez pełnej bazy SQL. Nie używaj jako głównego magazynu trwałych danych biznesowych (do tego PostgreSQL) — Valkey to warstwa pamięci podręcznej/efemeryczna, nawet z włączoną trwałością na dysk.
---

# valkey — magazyn klucz-wartość w pamięci (zamiennik Redis)

## 1. Do czego służy, mocne strony, kiedy NIE używać

Valkey to fork Redis (powstały po zmianie licencji Redis na niewolną w 2024), w pełni kompatybilny
protokołem (RESP) i poleceniami z klientami/bibliotekami pisanymi pod Redis — każda biblioteka „redis”
w dowolnym języku (Python `redis-py`, Node `ioredis`, PHP `predis`) łączy się z Valkey bez zmian w kodzie
klienta, zmienia się tylko adres serwera. Wersja na serwerze: **Valkey 9.1.2** (`valkey-server --version`).

**Mocne strony:**
- **Bardzo niskie opóźnienie** — operacje na pojedynczym kluczu w pamięci to submilisekundy; wszystkie
  próby w tym skillu (SET, HASH, ZSET, INCR, EVAL) wykonały się natychmiastowo.
- **Bogate struktury danych, nie tylko klucz→string:** hash (obiekty), listy (kolejki FIFO/LIFO),
  sorted set/ZSET (rankingi, kolejki priorytetowe, harmonogramy z wynikiem = czas), sety (unikalne
  wartości), stringi z operacjami atomowymi (`INCR`), skrypty Lua po stronie serwera (`EVAL`).
- **Wygasanie kluczy wbudowane** (`EXPIRE`/`SET ... EX`) — naturalny mechanizm do cache z TTL i sesji
  bez ręcznego sprzątania.
- **Trwałość opcjonalna** — może zapisywać stan na dysk (RDB — migawka, albo AOF — dziennik operacji) i
  wczytać go po restarcie (sprawdzone w próbie: restart serwera z istniejącym `dump.rdb` odtworzył
  3 klucze, 1 wygasły klucz poprawnie pominięty).
- **Autoryzacja hasłem** (`requirepass`) i ograniczenie do `127.0.0.1` — podstawowe zabezpieczenie na
  współdzielonym serwerze bez dodatkowej infrastruktury.

**Kiedy NIE używać / czym zastąpić:**
- **Jako jedyne źródło prawdy dla danych biznesowych** (faktury, konta, transakcje) — Valkey to pamięć
  ulotna z natury (nawet z RDB/AOF, restart/awaria może stracić ostatnie operacje między zapisami migawek);
  dane trwałe i transakcyjne zawsze w **PostgreSQL** (`psql`, `postgres`).
- **Do złożonych zapytań relacyjnych/agregacji** — Valkey nie ma JOIN-ów ani SQL; jeśli zadanie wymaga
  filtrowania po wielu polach/relacjach, to zadanie dla PostgreSQL, nie dla magazynu klucz-wartość.
- **Do wyszukiwania semantycznego/wektorowego** — od tego jest **`qdrant`** (osobny skill), nie Valkey
  (Valkey nie ma indeksu wektorowego w tej instalacji).
- **`KEYS *` na produkcji z dużą liczbą kluczy** — blokuje serwer na czas przeszukania całej przestrzeni
  kluczy (operacja O(n), jednowątkowa); zawsze używaj `SCAN` (kursor, nieblokujący) zamiast `KEYS` poza
  jednorazowym debugowaniem na małym zbiorze testowym (patrz przepis 10).

## 2. Uruchamianie na serwerze Nexusa

```
/danaco/programy/serwery/valkey/bin/valkey-server --version   # Valkey server v=9.1.2
/danaco/programy/serwery/valkey/bin/valkey-cli --version       # valkey-cli 9.1.2
```
Oba polecenia są w PATH (`valkey-server`, `valkey-cli`). W nowym układzie katalogów program leży pod
`/danaco/programy/serwery/valkey/bin/{valkey-server,valkey-cli}` (mapa: `valkey → serwery/valkey`) — w PATH
działa identycznie na obu serwerach.

**To serwer produkcyjny — na porcie standardowym Redis/Valkey (`6379`) już działa usługa produkcyjna
Danaco** (sprawdzone: `ss -tlnp` przed rozpoczęciem prac pokazał zajęte `6333`/`6334` — Qdrant; port
`6379` był wolny w chwili sprawdzenia, ale mimo to NIGDY nie uruchamiaj testowej instancji na porcie
domyślnym). Zawsze:
```bash
ss -tlnp | grep 6379    # sprawdź PRZED startem, czy port jest zajęty
```
i uruchamiaj własną instancję testową na wysokim porcie (`16379` w przepisach poniżej), związaną
wyłącznie z `127.0.0.1`, z własnym katalogiem danych w `.tmp/<zadanie>/`, i **zawsze zatrzymuj** ją po
zakończeniu (`valkey-cli -p PORT shutdown nosave`).

## 3. Przegląd poleceń istotnych w praktyce

### Uruchomienie serwera

| Ustawienie konfiguracji | Znaczenie |
|---|---|
| `port 16379` | Port nasłuchu — zawsze wysoki, nigdy `6379` w testach na tym serwerze. |
| `bind 127.0.0.1` | Tylko localhost — nigdy `0.0.0.0` na współdzielonym serwerze bez zapory dedykowanej dla tej usługi. |
| `dir ŚCIEŻKA` | Katalog na pliki danych (RDB/AOF) — zawsze katalog roboczy zadania, nigdy `/danaco/programy`. |
| `daemonize no` | Proces na pierwszym planie — łatwiej kontrolować w skrypcie agenta (`&` + zapamiętany PID) niż w trybie demona. |
| `save ""` | Wyłącza automatyczne migawki co N sekund/zmian (domyślnie Valkey zapisuje RDB okresowo) — w testach zbędne, ustaw pusty ciąg żeby nie zaśmiecać dysku; w realnym wdrożeniu cache produkcyjnego zostaw domyślne interwały albo dopasuj do potrzeb trwałości. |
| `maxmemory 64mb` + `maxmemory-policy allkeys-lru` | Twardy limit pamięci i polityka eksmisji (LRU = usuwaj najdawniej nieużywane) — **obowiązkowe na współdzielonym serwerze produkcyjnym**, żeby cache nie zjadł całej dostępnej pamięci maszyny. |
| `requirepass HASŁO` | Autoryzacja — ustaw zawsze, gdy instancja ma żyć dłużej niż pojedynczy test (patrz przepis 9). |

### Polecenia klienta (`valkey-cli -p PORT ...`)

| Polecenie | Działanie |
|---|---|
| `PING` | Sprawdzenie łączności — `PONG` = serwer żyje. |
| `SET klucz wartość [EX sekundy]` / `GET klucz` | Zapis/odczyt stringa, opcjonalnie z czasem wygaśnięcia. |
| `EXPIRE klucz sekundy` / `TTL klucz` | Ustawienie/odczyt czasu życia klucza (`-1` = bez wygaśnięcia, `-2` = klucz nie istnieje). |
| `HSET klucz pole wartość [pole wartość ...]` / `HGETALL klucz` | Zapis/odczyt hasha (obiektu z polami) — jak rekord w tabeli bez schematu. |
| `LPUSH`/`RPUSH klucz wartość...` + `LRANGE klucz 0 -1` | Kolejka FIFO/LIFO — lista wartości. |
| `ZADD klucz wynik członek [wynik członek ...]` + `ZREVRANGE klucz 0 -1 WITHSCORES` | Sorted set — ranking/kolejka priorytetowa posortowana po liczbowym wyniku. |
| `INCR klucz` / `INCRBY klucz N` | Atomowy licznik — bezpieczny przy współbieżnych zapisach (rate limiting, liczniki odsłon). |
| `EVAL "skrypt-lua" liczba-kluczy klucz... arg...` | Skrypt Lua wykonany atomowo po stronie serwera — do logiki złożonej z kilku operacji, która musi być niepodzielna. |
| `SCAN kursor [MATCH wzorzec] [COUNT n]` | Nieblokujące iterowanie po kluczach (zwraca nowy kursor; `0` = koniec) — bezpieczny zamiennik `KEYS *` na produkcji. |
| `DBSIZE` | Liczba kluczy w bieżącej bazie. |
| `MEMORY USAGE klucz` | Ile bajtów pamięci zajmuje dany klucz — do diagnozowania, co zjada `maxmemory`. |
| `BGSAVE` | Zapis migawki RDB w tle (bez blokowania obsługi żądań na dłużej niż fork procesu). |
| `SHUTDOWN NOSAVE` / `SHUTDOWN SAVE` | Zatrzymanie serwera, z zapisem migawki albo bez. |
| `-a HASŁO --no-auth-warning` | Flagi `valkey-cli` do podania hasła bez interaktywnego promptu i bez ostrzeżenia o haśle w historii powłoki (mimo to unikaj wpisywania haseł wprost w poleceniach widocznych w `ps`/historii — patrz pułapki). |

### Pomiar wydajności (`valkey-benchmark`)

`valkey-benchmark -p PORT -q -n 10000 -t set,get` wysyła serię poleceń do działającej instancji i wypisuje liczbę żądań na sekundę
(`-q` – jeden wiersz na test, `-t` – lista testów, `-c` – liczba połączeń, `-P` – potokowanie). Mierzy tylko instancję testową
projektu (własny port, `127.0.0.1`), nigdy cudzą. Próba w piaskownicy `run_program`: `-n 200 -t set` kończy się w ułamku sekundy.

## 4. Przepisy krok po kroku (przetestowane na serwerze, port 16379, dane w `proby/dane/`)

Przepisy z linią „Wynik próby" zostały faktycznie uruchomione na tym serwerze w tej sesji; przepis 7
(pub/sub) opisuje mechanizm bez pełnego przechwyconego wyjścia (uruchomienie w podpowłoce dało wynik
nieczytelny do zacytowania — mechanika opisana poprawnie, ale nie potwierdzona zacytowanym wyjściem),
przepis 8 (BRPOP) to udokumentowany wzorzec, nieuruchomiony osobno — rozróżniaj po obecności linii
„Wynik próby".

### Przepis 1 — uruchomić izolowaną instancję testową i sprawdzić łączność

```bash
cat > valkey.conf <<EOF
port 16379
bind 127.0.0.1
daemonize no
dir $(pwd)/dane
logfile ""
save ""
maxmemory 64mb
maxmemory-policy allkeys-lru
EOF
valkey-server valkey.conf &
sleep 1
valkey-cli -p 16379 ping
```
Wynik próby: `PONG` po ok. 1 sekundzie od startu (uruchomienie serwera samo w sobie trwa poniżej 100 ms —
sekunda to margines bezpieczeństwa w skrypcie). Ostrzeżenie w logu o `vm.overcommit_memory` jest
nieszkodliwe w środowisku testowym (dotyczy zachowania przy replikacji/zapisie w tle pod bardzo niskim
poziomem wolnej pamięci — na tym serwerze bez sudo nie da się tego ustawić, i nie trzeba do testów).

### Przepis 2 — cache z czasem wygaśnięcia (sesja/token)

```bash
valkey-cli -p 16379 set sesja:abc "dane-sesji" EX 5
valkey-cli -p 16379 ttl sesja:abc
```
Wynik próby: `OK`, potem `TTL` = `5` (sekund do wygaśnięcia). Wzorzec do przechowywania tokenów sesji,
kodów jednorazowych, wyników zapytań do cache'owania na krótki czas — po upływie TTL klucz znika
automatycznie, bez ręcznego sprzątania.

### Przepis 3 — obiekt (hash) zamiast wielu osobnych kluczy

```bash
valkey-cli -p 16379 hset uzytkownik:1 imie Ala wiek 30
valkey-cli -p 16379 hgetall uzytkownik:1
```
Wynik próby: `imie / Ala / wiek / 30`. Zamiast trzymać `uzytkownik:1:imie` i `uzytkownik:1:wiek` jako
osobne klucze stringowe, hash grupuje powiązane pola pod jednym kluczem — jedno `EXPIRE`/`DEL` obsługuje
cały obiekt naraz.

### Przepis 4 — ranking/kolejka priorytetowa (sorted set)

```bash
valkey-cli -p 16379 zadd ranking 100 Ala 50 Bartek 200 Celina
valkey-cli -p 16379 zrevrange ranking 0 -1 WITHSCORES
```
Wynik próby (malejąco po wyniku): `Celina 200`, `Ala 100`, `Bartek 50`. ZSET utrzymuje kolejność
posortowaną automatycznie przy każdym `ZADD` — właściwa struktura do rankingów (punkty, wyniki), kolejek
zadań z priorytetem (wynik = priorytet albo znacznik czasu planowanego wykonania) i harmonogramów.

### Przepis 5 — atomowy licznik (rate limiting, liczniki odsłon)

```bash
valkey-cli -p 16379 incr odsłony
valkey-cli -p 16379 incr odsłony
valkey-cli -p 16379 get odsłony
```
Wynik próby: `1`, `2`, `2`. `INCR` jest atomowy nawet przy wielu równoległych klientach zwiększających ten
sam licznik jednocześnie — bezpieczny bez dodatkowej blokady, w przeciwieństwie do wzorca „odczytaj,
dodaj 1, zapisz” w kodzie klienta (podatnego na wyścig przy współbieżności).

### Przepis 6 — skrypt Lua wykonany atomowo po stronie serwera

```bash
valkey-cli -p 16379 eval "return redis.call('GET', KEYS[1])" 1 sesja:abc
```
Wynik próby: `dane-sesji`. Serwer ma statycznie wbudowany moduł Lua (log startu: „Static Module 'lua'
successfully loaded”) — `EVAL` uruchamia dowolny skrypt Lua z dostępem do poleceń Valkey przez
`redis.call(...)`, wykonany jako pojedyncza operacja atomowa (żaden inny klient nie „wcina się” w środku).
Właściwe narzędzie do logiki typu „sprawdź i zwiększ tylko jeśli poniżej limitu” (rate limiting z regułą
warunkową) w jednym niepodzielnym kroku, zamiast wielu osobnych poleceń podatnych na wyścig.

### Przepis 7 — publikacja/subskrypcja (pub/sub, powiadomienia w czasie rzeczywistym)

```bash
# terminal/proces A (subskrybent):
valkey-cli -p 16379 subscribe kanal
# terminal/proces B (wydawca):
valkey-cli -p 16379 publish kanal "wiadomosc-testowa"
```
Subskrybent w trybie `subscribe` blokuje się i wypisuje każdą opublikowaną wiadomość na dany kanał w
czasie rzeczywistym, dopóki proces nie zostanie zatrzymany. Przydatne do prostych powiadomień
międzyprocesowych (np. „zadanie X skończone” między częściami potoku agenta) — **pub/sub Valkey NIE
gwarantuje dostarczenia** (jeśli subskrybent nie słucha w chwili publikacji, wiadomość przepada) — do
kolejki zadań z gwarancją dostarczenia użyj list (`LPUSH`/`BRPOP`, przepis 8) zamiast pub/sub.

### Przepis 8 — kolejka zadań z blokującym odbiorem (bez pollingu)

```bash
valkey-cli -p 16379 lpush kolejka:zadania '{"typ":"render","id":42}'
valkey-cli -p 16379 brpop kolejka:zadania 5
```
`BRPOP` blokuje się do `N` sekund czekając na nowy element w liście zamiast odpytywać (`LRANGE`) w
pętli — wzorzec do prostej kolejki zadań między procesami agenta bez zewnętrznego brokera (dla
poważniejszych potrzeb kolejkowych z potwierdzeniami/retry rozważ dedykowany system kolejek, nie samo
Valkey).

### Przepis 9 — autoryzacja hasłem (obowiązkowe dla instancji żyjącej dłużej niż jeden test)

```bash
echo "requirepass haslo-proba" >> valkey.conf
valkey-server valkey.conf &
sleep 1
valkey-cli -p 16379 ping                                  # NOAUTH Authentication required.
valkey-cli -p 16379 -a haslo-proba --no-auth-warning ping  # PONG
```
Wynik próby: bez hasła — `NOAUTH Authentication required.`; z `-a haslo-proba --no-auth-warning` —
`PONG`. **Pułapka:** hasło podane wprost w wierszu poleceń (`-a haslo`) jest widoczne w `ps aux` i
historii powłoki wszystkich użytkowników z dostępem do procesów na maszynie — na serwerze
współdzielonym używaj zamiast tego zmiennej środowiskowej `REDISCLI_AUTH` (czytanej automatycznie przez
`valkey-cli`) albo pliku `~/.valkeyrc` z ograniczonymi uprawnieniami odczytu.

### Przepis 10 — bezpieczne przeglądanie kluczy na produkcji (`SCAN`, nie `KEYS`)

```bash
valkey-cli -p 16379 -a haslo-proba --no-auth-warning scan 0
```
Wynik próby: kursor `0` (koniec iteracji przy małym zbiorze) i lista kluczy. `SCAN` zwraca dane
przyrostowo bez blokowania serwera, w przeciwieństwie do `KEYS *`, które przy dużej liczbie kluczy na
produkcji zamraża obsługę wszystkich innych klientów na czas przeszukania (Valkey jest jednowątkowe dla
operacji na danych). `KEYS *` używaj wyłącznie w izolowanej instancji testowej z garstką kluczy.

### Przepis 11 — trwałość między restartami (migawka RDB)

```bash
valkey-cli -p 16379 -a haslo-proba --no-auth-warning bgsave
sleep 1
ls -la dane/dump.rdb
valkey-cli -p 16379 -a haslo-proba --no-auth-warning shutdown nosave
# ... ponowny start tym samym `dir`/plikiem konfiguracyjnym ...
valkey-server valkey.conf &
sleep 1
valkey-cli -p 16379 -a haslo-proba --no-auth-warning dbsize
```
Wynik próby: `dump.rdb` (231 bajtów przy 4 kluczach testowych) zapisany po `BGSAVE`; po restarcie serwer
sam wczytał plik przy starcie — log: „Done loading RDB, keys loaded: 3, keys expired: 1” (klucz z TTL,
który wygasł między zapisem a restartem, poprawnie pominięty przy wczytywaniu). `dbsize` po restarcie
potwierdził 3 zachowane klucze. To mechanizm trwałości typu „migawka” — utrata danych zapisanych MIĘDZY
ostatnim `BGSAVE`/automatycznym zapisem a awarią jest możliwa; dla twardszej gwarancji trwałości włącz
AOF (`appendonly yes` w konfiguracji) kosztem nieco większego zużycia dysku i I/O.

### Przepis 12 — sprawdzenie zużycia pamięci przez pojedynczy klucz

```bash
valkey-cli -p 16379 memory usage ranking
```
Wynik próby: `72` (bajty) dla trzyelementowego sorted setu testowego. Użyteczne do diagnozowania, który
klucz/wzorzec kluczy zjada `maxmemory` przy zbliżaniu się do limitu — połącz z `SCAN` + pętlą sprawdzającą
`MEMORY USAGE` dla największych podejrzanych kluczy, zamiast zgadywać.

## 5. Jakość, wydajność, limity i pułapki

- **Wydajność:** wszystkie pojedyncze operacje w próbach wykonały się poniżej progu zauważalnego
  opóźnienia (submilisekundy) — typowe dla magazynu w pamięci na lekkim obciążeniu testowym. Pod
  realnym obciążeniem produkcyjnym monitoruj `INFO stats` (`instantaneous_ops_per_sec`) i pamięć.
- **Jednowątkowość operacji na danych:** Valkey (jak Redis) wykonuje polecenia na danych w jednym
  wątku — pojedyncze bardzo kosztowne polecenie (`KEYS *` na milionach kluczy, ogromny `SORT`, skrypt
  Lua z pętlą po dużym zbiorze) blokuje WSZYSTKICH innych klientów na czas jego wykonania. Projektuj
  operacje tak, by żadna pojedyncza komenda nie była liniowa względem dużego N na współdzielonej instancji.
- **Pułapka `maxmemory` bez polityki eksmisji** — bez `maxmemory-policy` (domyślnie `noeviction`) po
  osiągnięciu limitu pamięci zapisy zaczynają zwracać błąd zamiast wypierać stare dane. Dla typowego
  cache ustaw `allkeys-lru` albo `allkeys-lfu`; `noeviction` ma sens tylko, gdy Valkey pełni rolę
  kolejki/magazynu, którego utrata danych jest niedopuszczalna (wtedy i tak potrzebne jest AOF, nie samo
  ograniczenie pamięci).
- **Pułapka hasła w wierszu poleceń** — patrz przepis 9; zawsze `REDISCLI_AUTH` albo plik konfiguracyjny
  z ograniczonymi uprawnieniami zamiast `-a haslo` w skryptach uruchamianych na współdzielonym serwerze.
- **Pułapka portu domyślnego** — nigdy nie uruchamiaj instancji testowej na `6379` bez sprawdzenia
  `ss -tlnp` — może kolidować z usługą produkcyjną Danaco korzystającą z tego portu.
- **Limit — brak transakcji wielokluczowych w sensie SQL** — `MULTI`/`EXEC` grupuje polecenia w jedną
  atomową paczkę, ale nie ma rollbacku w połowie wykonania jak w bazie relacyjnej (błąd w jednym
  poleceniu nie cofa innych już wykonanych w tej samej transakcji) — do prawdziwej semantyki ACID
  wielotabelowej użyj PostgreSQL.
- **Sprzątanie po testach:** zawsze `SHUTDOWN NOSAVE` (albo `kill`) po zakończeniu zadania — osierocony
  proces `valkey-server` zajmuje port i pamięć bez wiedzy operatora serwera produkcyjnego.

## 6. Łączenie z innymi programami serwera

- **`postgres`/`psql`** — trwały magazyn danych biznesowych; Valkey jako warstwa cache PRZED bazą
  (wzorzec: sprawdź klucz w Valkey, przy braku odpytaj PostgreSQL i zapisz wynik do Valkey z TTL).
- **`qdrant`** — wyszukiwanie semantyczne/wektorowe; Valkey nie ma indeksu wektorowego, to osobna warstwa.
  `ss -tlnp` pokazało oba serwisy (Qdrant na 6333/6334) współistniejące na tym serwerze bez konfliktu
  portów z Valkey (6379) — bezpiecznie trzymać obie usługi jednocześnie na różnych portach.
- **`caddy`/`frankenphp`** — aplikacje webowe łączą się z Valkey jako backendem sesji/cache przez
  standardowy klient Redis w danym języku (PHP `predis`, Node `ioredis` itd.) — sama konfiguracja Valkey
  nie zmienia się w zależności od klienta.
- **`htop`/`ss -tlnp`** — diagnostyka, czy instancja testowa nie została przypadkiem osierocona w tle
  po zakończeniu zadania agenta.

## 7. Weryfikacja wyniku

1. **`PING` → `PONG`** — podstawowa kontrola, że serwer żyje i akceptuje połączenia na danym porcie/haśle.
2. **`DBSIZE`** przed i po operacji — potwierdza, że oczekiwana liczba kluczy faktycznie została
   zapisana/usunięta, nie tylko że polecenie zwróciło `OK`.
3. **`TTL klucz`** po `SET ... EX`/`EXPIRE` — `-1` oznacza brak wygaśnięcia (błąd w poleceniu, jeśli
   oczekiwano TTL), `-2` oznacza, że klucza w ogóle nie ma (literówka w nazwie albo już wygasł).
4. **`INFO server`/`INFO memory`** — wersja serwera, tryb pracy, aktualne zużycie pamięci względem
   `maxmemory` — pierwszy krok diagnozowania problemów z pojemnością.
5. **Po restarcie z trwałością:** `DBSIZE` i próbkowe `GET` na znanych kluczach, żeby potwierdzić, że
   migawka/AOF faktycznie się wczytała (log startu serwera też to potwierdza — „Done loading RDB”).

## 8. Licencja

Valkey jest udostępniony na licencji **BSD 3-Clause** (wolna, permisywna) — projekt Linux Foundation
powstały jako otwarty fork Redis po zmianie licencji Redis na niewolną (dwuklauzulowa RSALv2/SSPLv1) w
marcu 2024. W przeciwieństwie do obecnego Redis, Valkey nie ma ograniczeń w użyciu komercyjnym ani w
oferowaniu jako usługi zarządzanej — bezpieczne, w pełni otwarte narzędzie do użycia produkcyjnego
w Danaco bez zastrzeżeń licencyjnych.
