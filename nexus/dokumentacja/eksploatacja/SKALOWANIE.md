<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
# Skalowanie poziome i magazyn plików

## Cel

Opis uruchamiania Nexusa na wielu replikach i procesach: druga replika API za serwerem Caddy bez powinowactwa, procesy wydzielone
z API (mowa, indeksowanie, porządki), druga instancja procesu roboczego, pule połączeń, magazyn plików S3, pule sesji
i wdrożenie kroczące. Dokument opisuje, co jest w kodzie i co robi administrator; decyzje architektoniczne stoją w
[ARCHITEKTURA-DOCELOWA.md](../architektura/ARCHITEKTURA-DOCELOWA.md) (sekcja „Decyzje i odrzucone warianty”).

## Kto korzysta

Administrator serwera. Szablony jednostek, renderer, plik wartości i serwer Caddy leżą w `platforma/` w `main` tego repozytorium
(szablony w `platforma/jednostki/szablony/`, renderer `platforma/jednostki/renderuj.py`, instalacja
`nexus/deploy/instalacja.sh`) — zmiany na serwerze wykonuje administrator, kod aplikacji ich nie wykonuje.
Szablony procesów opisanych niżej są w tym samym katalogu `platforma/jednostki/szablony/`. Porty metryk 8960–8979 muszą
być wolne na loopbacku; dawny pierwszy tor Nexus One (8960/8961, 8970/8971) jest wycofany, a „diagnostyka”
słuchająca na 8960 według audytu z 03.10.2026 wymaga sprawdzenia przed instalacją (`ss -ltn`).

## Procesy i porty metryk

Porty metryk są ustawione w szablonach platformy (`Environment=NEXUS_METRYKI_PORT=`); staging ma 8970–8974
(`staging`, `worker-staging`, `media-staging`, `powiadomienia-staging`, `cleanup-staging`).

| Proces | Jednostka (szablon platformy) | Moduł | Port metryk |
|---|---|---|---|
| API | `danaco-nexus-api` | `nexus.api.app` | 8960 |
| druga replika API | `danaco-nexus-api-replika` (port HTTP 8931) | `nexus.api.app` | 8967 |
| proces roboczy | `danaco-nexus-worker` | `nexus.worker` | 8961 |
| druga instancja procesu roboczego | `danaco-nexus-worker-2` | `nexus.worker` | 8968 |
| media | `danaco-nexus-media` | `nexus.proces_media` | 8962 |
| powiadomienia | `danaco-nexus-notify` | `nexus.proces_powiadomien` | 8963 |
| porządki | `danaco-nexus-cleanup` | `nexus.proces_porzadkow` | 8964 |
| mowa | `danaco-nexus-speech` | `nexus.proces_mowy` | 8965 |
| indeksowanie | `danaco-nexus-indexer` | `nexus.proces_indeksujacy` | 8966 |

Staging ma szablony tylko dla procesów `media` i powiadomień (własną bazę i własny proces roboczy ma osobno); procesy porządków, mowy
i indeksowania działają wyłącznie na production.

## Kolejność wdrożenia

1. `deploy/nexus-cli.sh schemat --migruj` — doprowadza bazę do ostatniej rewizji (rewizja `0003` dodała priorytet, próby, zadania martwe, pulę rozmowy); rewizje są
   wyłącznie dodające, więc poprzednia wersja kodu działa na nowym schemacie.
2. Zależności: `boto3` (magazyn S3) jest w `backend/pyproject.toml` i `uv.lock`; środowisko wydania buduje kontrola.
3. Jednostki: szablony platformy renderuje `platforma/jednostki/renderuj.py` do repozytorium konfiguracji serwera
   (`/danaco-nexus/danaco-config/danaco-server-config/systemd/nexus/danaco-nexus`), stan włączenia prowadzi
   `/danaco-nexus/danaco-config/danaco-server-config/systemd/nexus/enabled.tsv`, a pliki wdraża `danaco-config-deploy`
   (bez ręcznego `systemctl enable`). Procesy `media`, powiadomień, porządków, mowy i indeksowania oraz timer alarmów są w
   `Wants=` celu `danaco-nexus.target`; `danaco-nexus-api-replika` i `danaco-nexus-worker-2` włącza się osobno i świadomie.
   Hak wydań odmawia promocji, gdy w systemie brak jednostek `media`, powiadomień (i na production porządków) oraz
   timera alarmów.
4. Plik wartości etapu: ustawić zmienne z rozdziału „Zmienne” dla tych procesów, które mają być czynne.
5. Serwer Caddy: dodać replikę do upstreamów (rozdział „Druga replika API”).

## Druga replika API

Jednostka `danaco-nexus-api-replika` uruchamia ten sam kod na `127.0.0.1:8931`. Wspólny stan leży w PostgreSQL i
Valkey: zdarzenia zadań (strumień SSE wznawia się na dowolnej replice przez `Last-Event-ID`), rejestr gniazd komputerów
Nexus Desktop (dzierżawa `nexus:pc:socket:<urządzenie>`), limit strumieni na konto i limity planu. Punkt
`GET /api/ready` (PostgreSQL i Valkey) służy serwerowi Caddy do wyłączania repliki z rotacji.

Serwer Caddy bez powinowactwa — fragment `danaco-nexus-aplikacja-repliki` w
`/danaco-nexus/danaco-projects/danaco-nexus-1.0/repositories/danaco-nexus-1.0/platforma/caddy/00-nexus-wspolne.caddy`
(obok `danaco-nexus-aplikacja-proxy`), wywołany w witrynie `app.` pliku `danaco-nexus-aplikacja.caddy` jako
`import danaco-nexus-aplikacja-repliki 127.0.0.1:8930 127.0.0.1:8931`. Dopóki jednostka repliki nie działa, kontrola
`health_uri` wyłącza ją z rotacji, a `lb_try_duration` ponawia żądanie na pierwszej replice (próba 15.11.2026: 20 z 20
odpowiedzi 200 przy wyłączonej drugiej replice). Treść fragmentu:

```
(danaco-nexus-aplikacja-repliki) {
	@wewnetrzne_nexusa path_regexp (?i)^/+api/+wewnetrzne(\W|$)
	respond @wewnetrzne_nexusa 404
	# Ścieżki ze stanem w pamięci procesu zostają na pierwszej replice (rozdział „Stan w pamięci procesu”).
	@stanowe path /api/terminal/* /api/przegladarka-na-zywo/* /api/studio/rozmowy/*/piaskownice/*/ws
	handle @stanowe {
		reverse_proxy {args[0]} {
			flush_interval -1
			transport http {
				read_timeout 30m
				write_timeout 30m
			}
		}
	}
	handle {
		reverse_proxy {args[0]} {args[1]} {
			lb_policy least_conn
			health_uri /api/ready
			health_interval 5s
			health_timeout 3s
			fail_duration 30s
			lb_try_duration 5s
			flush_interval -1
			transport http {
				read_timeout 30m
				write_timeout 30m
			}
		}
	}
}
```

Pozostały ruch (w tym SSE i WebSocket komputerów) może trafiać do dowolnej repliki. Replika, która dostanie
SIGTERM, kończy swoje strumienie SSE komentarzem `: zamykanie` (najpóźniej po `WAIT_SECONDS` = 5 s), a klient
wznawia je przez `Last-Event-ID` na drugiej replice. Liczbę replik trzeba podać w
`NEXUS_BAZA_REPLIKI_API`, żeby budżet połączeń z bazą był policzony poprawnie.

### Stan w pamięci procesu

Poza rejestrem gniazd i limitami część stanu zostaje w pamięci procesu i wymaga, by ruch trafiał do jednej repliki:
sesje terminala modułu Kod (`modules/terminal.py`), podgląd przeglądarki na żywo (`modules/przegladarka_na_zywo.py`),
widzowie podglądu studia (`modules/studio_podglad.py`), liczniki uruchomień modułu Kod (`modules/kod.py`) oraz pamięć
podręczna sum instalatorów. Dlatego fragment konfiguracji Caddy kieruje te ścieżki do pierwszej repliki. W procesie roboczym w pamięci
leżą przerwy kont Claude (`agent/konta.py`) — druga instancja odkrywa limit konta osobno.

## Druga instancja procesu roboczego

`danaco-nexus-worker-2` pobiera zadania z tej samej kolejki (`SKIP LOCKED` i blokada doradcza zapewniają, że dwa procesy
nie podejmą naraz zadań jednej rozmowy). Obie instancje działają na jednej maszynie i jednej puli, więc dzielą zapis
sesji CLI. Limity pamięci obu instancji sumują się do limitu jednej z szablonu `danaco-nexus-worker` (32%/40%):
nadpisanie `platforma/jednostki/szablony/danaco-nexus-worker.service.d/memory.conf.szablon` daje pierwszej 16%/20%,
tyle samo ma szablon drugiej.

### Włączenie przy wdrożeniu (decyzja D23)

Druga replika API i druga instancja procesu roboczego są włączane przy wdrożeniu Nexus 1.0, bez osobnego restartu
produkcji:

| Element | Miejsce | Wartość |
|---|---|---|
| włączenie jednostek | `/danaco-nexus/danaco-config/danaco-server-config/systemd/nexus/enabled.tsv` | `danaco-nexus.target.wants/danaco-nexus-api-replika.service` i `danaco-nexus.target.wants/danaco-nexus-worker-2.service` (dowiązania zakłada `danaco-config-deploy --deploy`; jednostki startują z `danaco-nexus.target`) |
| podział pamięci | nadpisanie `danaco-nexus-worker.service.d/memory.conf` | `MemoryHigh=16%`, `MemoryMax=20%` |
| budżet połączeń i równoległość | plik wartości etapu `/etc/danaco/secrets/danaco-nexus-1.0/nexus/production/production.env` (czytany po pliku `nexus.env`, więc nadpisuje jego wartości) | `NEXUS_BAZA_REPLIKI_API=2`, `NEXUS_BAZA_PROCESY_ROBOCZE=2`, `NEXUS_WORKER_CONCURRENCY=2` (każda z dwóch instancji; łącznie 4 zadania naraz zamiast 3), `NEXUS_BAZA_PULA=8` i `NEXUS_BAZA_NADMIAR=4` (przy domyślnych 10/5 budżet wynosi 89 połączeń przy `max_connections` 80; po zmianie 77 — `baza-polaczenia` 15.11.2026: „mieści się”) |

Wartości z pliku etapu obowiązują po ponownym uruchomieniu procesów (wdrożenie wydania albo
`deploy/wdrozenie-kroczace.sh`). Kontrola po wdrożeniu: `systemctl is-active danaco-nexus-api-replika
danaco-nexus-worker-2` → `active` ×2, `curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:8931/api/ready` → `200`,
`deploy/nexus-cli.sh baza-polaczenia` kod 0.

## Pule połączeń PostgreSQL

Każdy proces ma pulę o rozmiarze zależnym od roli (`NEXUS_BAZA_PULA`/`NEXUS_BAZA_NADMIAR` dla API i procesu roboczego,
`…_POMOCNICZA` dla procesów pomocniczych, `…_MCP` dla serwera narzędzi każdego przebiegu). Polecenie

```
deploy/nexus-cli.sh baza-polaczenia
```

liczy najwyższą sumę połączeń (repliki API, procesy robocze, serwery MCP przy pełnej równoległości, procesy pomocnicze,
rezerwa administracyjna) i porównuje ją z `max_connections` działającej bazy; przekroczenie daje kod wyjścia 1. Po
zmianie liczby replik albo `NEXUS_WORKER_CONCURRENCY` polecenie uruchamia się ponownie (kryterium 4.5 Roadmapy).

## Magazyn plików S3

`NEXUS_STORAGE_BACKEND=disk` (domyślnie) albo `s3`. Dla S3: `NEXUS_S3_ENDPOINT_URL`, `NEXUS_S3_BUCKET`,
`NEXUS_S3_REGION`, `NEXUS_S3_PREFIX`, `NEXUS_S3_PATH_STYLE` oraz `NEXUS_S3_CREDENTIALS_FILE` — plik z prawami 0600
zawierający wiersze `ACCESS_KEY_ID=…` i `SECRET_ACCESS_KEY=…` (leży w `/etc/danaco/secrets`, nigdy w zmiennej
środowiska). Usługi S3 repozytorium nie stawia; kubełek zakłada administrator.

`NEXUS_S3_PREFIX` jest wymagany przy `NEXUS_STORAGE_BACKEND=s3` (pusty przedrostek zatrzymuje start procesu): proces
porządków kasuje osierocone obiekty, więc musi działać wyłącznie w przestrzeni kluczy Nexusa. Kasuje tylko klucze o
kształcie `ab/<uuid>.<rozszerzenie>` (jak `new_location_key`); miniatury, migawki sesji i obiekty innego kształtu
pomija.

Przejście z dysku na S3:

1. Ustawić w pliku wartości zmienne S3 (backend nadal `disk`).
2. `deploy/nexus-cli.sh migracja-plikow` — podgląd: ile plików do skopiowania. Z `--wykonaj` polecenie kopiuje pliki pod
   te same klucze co ścieżki z bazy, zapisuje SHA-256 w metadanych obiektu (`sha256`) i po wysłaniu czyta obiekt z
   kubełka, porównując sumę z rekordem; polecenie jest wznawialne (obiekt, którego metadane niosą sumę zgodną z bazą,
   jest pomijany bez pobierania; obiekt bez metadanych jest czytany w całości). Kod wyjścia 1: są pliki bez kopii na
   dysku albo z sumą niezgodną z bazą (lista w raporcie).
3. Gdy raport jest czysty: `NEXUS_STORAGE_BACKEND=s3` i restart procesów. Powrót to zmiana zmiennej z powrotem. Pliki
   na dysku nie są usuwane przez żadne polecenie ani opcję: polecenie nie ma opcji usuwania (decyzja właściciela), a o
   losie katalogu na dysku rozstrzyga operator po sprawdzeniu raportu.
4. Pliki dodane na dysku w trakcie migracji dociąga kolejny przebieg `migracja-plikow --wykonaj`.

Narzędzia agenta dostają pliki przez `FileStorage.fetch` (kopia w katalogu roboczym przebiegu), wyniki wracają przez
`import_file`; miniatury leżą pod przedrostkiem `miniatury/`, migawki sesji pod `sesje-cli/`.

## Pule sesji i migawki sesji CLI

`NEXUS_PULA_ROBOCZA` (nazwa puli procesu roboczego; pusta = obsługuje każdą rozmowę), `NEXUS_PULA_PRZEJECIE_S` (po ilu
sekundach oczekiwania zadanie przejmuje inna pula) i `NEXUS_MIGAWKI_SESJI` (zapis migawki po każdym przebiegu i
odtwarzanie, gdy zapisu brak na dysku procesu; domyślnie włączone przy `NEXUS_STORAGE_BACKEND=s3`, przy dysku
wyłączone, `0` wyłącza także przy S3). Migawki wymagają magazynu S3 wspólnego dla maszyn; przy magazynie
dyskowym działają tylko w obrębie jednej maszyny. Metryka `nexus_migawki_sesji_cli_total{wynik}` pokazuje zapisy,
odtworzenia i błędy, a `nexus_utrata_sesji_cli_total` — przebiegi, które mimo to zeszły do streszczenia.

Rozmowy incognito nie mają migawek. Migawka znika razem z rozmową (usunięcie rozmowy, kasowanie bezczynnej rozmowy
incognito) i z danymi konta (`nexus-cli usun-dane-konta`, zdarzenie Home o usuniętym koncie oraz usunięcie danych ponad plan z rundy 2:
wszystkie wołają `migawki_sesji.usun_migawki_konta`). Sprzątanie migawek bez rozmowy
najpierw spisuje klucze, potem rozmowy, i pomija migawki młodsze niż godzina.

## Procesy mowy i indeksowania

Po uruchomieniu `danaco-nexus-speech` i `danaco-nexus-indexer` do pliku wartości wspólnych trzeba dopisać
`NEXUS_MOWA_GNIAZDO=/run/danaco-nexus-speech/speech.sock` i `NEXUS_INDEXER_GNIAZDO=/run/danaco-nexus-indexer/indexer.sock`;
od tej chwili API, serwery narzędzi i polecenia administracyjne nie ładują modeli do własnej pamięci (API nie rozgrzewa
też modeli mowy). Gniazda mają prawa grupy usług (`UMask=0007`, `RuntimeDirectoryMode=0750`). Niedostępny proces mowy
daje klientowi komunikat o braku mowy, a niedostępny proces indeksujący — błąd operacji bazy wiedzy; żaden nie zatrzymuje
reszty API.

## Proces porządków

`danaco-nexus-cleanup` (jedna instancja czynna naraz — dzierżawa przez blokadę doradczą) co `NEXUS_PORZADKI_CO_S`
usuwa: zdarzenia zakończonych przebiegów starsze niż `NEXUS_PORZADKI_ZDARZENIA_DNI` (zostają `run.started` i zdarzenia
końcowe), tymczasowe katalogi robocze narzędzi (przedrostki `run_`, `cli-`, `pobrane_`, `chmura_`; nigdy `terminal-*`,
`tworczy-maski` ani `tlumacz`) starsze niż najdłuższe zadanie plus godzina, obiekty magazynu bez rekordu w bazie
starsze niż `NEXUS_PORZADKI_OSIEROCONE_H` oraz (przy włączonych migawkach) migawki sesji bez rozmowy i lokalne zapisy
sesji starsze niż `NEXUS_MIGAWKI_LOKALNE_DNI`, jeśli mają migawkę. Ponadto **oznacza** (bez usuwania) pliki bez rozmowy
i bez katalogu starsze niż `NEXUS_PORZADKI_PLIKI_BEZ_ROZMOWY_DNI` (domyślnie 90; klucz `porzadki_bez_rozmowy_at` w
metadanych pliku — pliku nie kasuje się nigdy bez potwierdzenia właściciela konta, a takiego mechanizmu nie ma) i
usuwa z bazy wiedzy fragmenty plików, których nie ma w bazie (wektory odtwarza ponowne indeksowanie).
Jednorazowo: `deploy/nexus-cli.sh porzadki`. Metryka `nexus_porzadki_usuniete_total{rodzaj}` (rodzaje:
`zdarzenia`, `katalogi_robocze`, `osierocone_pliki`, `migawki_sesji`, `pliki_bez_rozmowy_oznaczone`, `wektory_bez_pliku`;
dla oznaczeń licznik liczy oznaczone pliki, nie usunięte).

## Kolejka: priorytety, ponowienia, zadania martwe

Priorytet przebiegu wynika z trybu rozmowy (`NEXUS_KOLEJKA_PRIORYTETY`, domyślnie głos 20, czat 10, kod i strona 5,
badanie 0), a kolejność podejmowania z „wirtualnego wieku”: czas utworzenia pomniejszony o priorytet razy
`NEXUS_KOLEJKA_WAGA_PRIORYTETU_S` (30 s). Błąd przejściowy (przeciążenie usługi modelu, sieć, start CLI) wraca do kolejki
najwyżej `NEXUS_PONOWIENIA_MAX` razy z opóźnieniem podwajanym od `NEXUS_PONOWIENIE_OPOZNIENIE_S`; po wyczerpaniu przebieg
jest w kolejce zadań martwych (`runs.martwe_at`, status `failed`). Błąd modelu, zlecenia i konta nie są ponawiane.

- `deploy/nexus-cli.sh kolejka` — głębokość, wiek, podział na priorytety i pule, zadania martwe.
- `deploy/nexus-cli.sh kolejka --ponow <id>` — zadanie martwe wraca do kolejki z nowym zestawem prób.
- `GET /api/w-toku/kolejka` — te same liczby dla zalogowanych; metryki `nexus_kolejka_*`; alarm „kolejka zadań martwych”
  ([ALERTS.md](ALERTS.md)).

## Wdrożenie kroczące

Narzędzie do użycia po wdrożeniu replik (`danaco-nexus-api-replika`, `danaco-nexus-worker-2`); wydania go nie wołają.
Po przestawieniu wersji production (dowiązanie `app`) zamiast jednoczesnego restartu wszystkich usług:

```
deploy/wdrozenie-kroczace.sh --sprawdz   # stan wyjściowy i plan, bez restartów
deploy/wdrozenie-kroczace.sh             # restart po kolei z czekaniem na gotowość
```

Skrypt wymaga, by wszystkie repliki odpowiadały na `/api/ready`, a każdy proces z listy działał i wystawiał metryki na
porcie z listy (`NEXUS_METRYKI_PORT` w jednostce; szablony platformy go ustawiają), restartuje repliki API po jednej (czeka na trzy kolejne
poprawne odpowiedzi), potem instancje procesu roboczego (SIGTERM dokańcza przebiegi w `NEXUS_WORKER_STOP_GRACE_S`,
resztę odsyła do kolejki ze wznowieniem sesji) i procesy pomocnicze. Przy replice, która nie osiągnie gotowości, kończy
się błędem, a pozostałe zostają na poprzednim kodzie. Narzędzie wydań platformy powinno go wywoływać po przestawieniu
wersji; w repozytorium skrypt jest gotowy, ale nie był uruchamiany na serwerze.

## Klienci: wersje minimalne i aktualizacje Desktop

- `GET /api/klienci/wersja-minimalna?klient=desktop|android|rozszerzenie&wersja=…` (publiczny) zwraca ocenę wersji;
  minimum ustawiają `NEXUS_DESKTOP_WERSJA_MINIMALNA`, `NEXUS_ANDROID_WERSJA_MINIMALNA`,
  `NEXUS_ROZSZERZENIE_WERSJA_MINIMALNA`. Klienci pytają przy starcie i pokazują prośbę o aktualizację.
- Kanał aktualizacji Nexus Desktop: `/aktualizacje/desktop/latest.yml` i instalator z katalogu
  `NEXUS_AKTUALIZACJE_DESKTOP_DIR` (domyślnie `<data_dir>/aktualizacje/desktop`). `desktop/buduj.sh` zapisuje `latest.yml`
  z sumą SHA-512 podpisanego instalatora (`desktop/latest-yml.js`); publikacja wydania to położenie w katalogu kanału
  `latest.yml` i `Nexus-Desktop-Setup-<wersja>.exe`. Podpis wykonuje hak electron-builder w trakcie budowy instalatora
  (`desktop/podpis-hak.js`), więc suma w `latest.yml` dotyczy podpisanego pliku. Aplikacja włącza automatyczną aktualizację tylko w kompilacji zbudowanej z `NEXUS_PODPIS_WYDAWCA`
  (nazwa wydawcy z certyfikatu): wtedy `electron-updater` sprawdza podpis pobranego instalatora, nie tylko sumę.
  Mechanizm jest gotowy; zacznie działać po dostarczeniu certyfikatu i podpisaniu wydania (dystrybucja i podpisy
  klientów — osobny strumień).
- Powiadomienia Androida: aplikacja rejestruje adres UnifiedPush przez istniejące `/api/push/subskrypcje`; wysyłka jest
  ta sama co dla przeglądarek (Web Push, proces powiadomień). Użytkownik potrzebuje dystrybutora UnifiedPush (np. ntfy).

## Zmienne

| Zmienna | Znaczenie | Domyślnie |
|---|---|---|
| `NEXUS_STORAGE_BACKEND`, `NEXUS_S3_*` | magazyn plików | `disk` |
| `NEXUS_PULA_ROBOCZA`, `NEXUS_PULA_PRZEJECIE_S`, `NEXUS_MIGAWKI_SESJI`, `NEXUS_MIGAWKI_LOKALNE_DNI` | pule i migawki sesji | pusta, 180, włączone przy S3 (poza S3 0), 30 |
| `NEXUS_KOLEJKA_PRIORYTETY`, `NEXUS_KOLEJKA_WAGA_PRIORYTETU_S` | priorytety kolejki | patrz wyżej |
| `NEXUS_PONOWIENIA_MAX`, `NEXUS_PONOWIENIE_OPOZNIENIE_S`, `NEXUS_PONOWIENIE_OPOZNIENIE_MAX_S` | ponowienia | 3, 30, 900 |
| `NEXUS_STRUMIENIE_NA_KONTO`, `NEXUS_STRUMIENIE_DZIERZAWA_S` | limit strumieni SSE na konto (0 = bez limitu) | 16, 45 |
| `NEXUS_BAZA_PULA`, `NEXUS_BAZA_NADMIAR`, `NEXUS_BAZA_*_POMOCNICZA`, `NEXUS_BAZA_*_MCP`, `NEXUS_BAZA_REPLIKI_API`, `NEXUS_BAZA_PROCESY_ROBOCZE` | pule połączeń i liczby replik do budżetu | 10/5, 2/1, 1/1, 1, 1 |
| `NEXUS_MOWA_GNIAZDO`, `NEXUS_INDEXER_GNIAZDO` | gniazda procesów mowy i indeksowania | puste (w procesie) |
| `NEXUS_PORZADKI_CO_S`, `NEXUS_PORZADKI_ZDARZENIA_DNI`, `NEXUS_PORZADKI_OSIEROCONE_H`, `NEXUS_PORZADKI_PLIKI_BEZ_ROZMOWY_DNI` | proces porządków | 3600, 30, 24, 90 |
| `NEXUS_WORKER_WYMAGA_PROGRAMOW` | proces roboczy nie startuje, gdy program wołany przez narzędzia jest poza ścieżką usługi (0 = tylko błąd w dzienniku) | 1 |
| `NEXUS_NARZEDZIA_MAX_PLIKOW_WYNIKU` | najwięcej plików wynikowych jednego wywołania narzędzia (0 = bez limitu) | 200 |
| `NEXUS_DESKTOP_WERSJA_MINIMALNA`, `NEXUS_ANDROID_WERSJA_MINIMALNA`, `NEXUS_ROZSZERZENIE_WERSJA_MINIMALNA` | wersje minimalne klientów | 1.0.0 |
| `NEXUS_AKTUALIZACJE_DESKTOP_DIR` | katalog kanału aktualizacji Desktop | `<data_dir>/aktualizacje/desktop` |

## Sprzątanie

Dokument nieaktualny poprawia się razem ze zmianą kodu; zmienne i polecenia opisane tu są zdefiniowane w
`backend/nexus/config.py` i `backend/nexus/cli.py`.
