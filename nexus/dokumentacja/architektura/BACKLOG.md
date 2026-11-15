<!-- Danaco Agent [danaco-agent-5-0] · Danaco Code CLI by Danaco Official -->
# Danaco Nexus — Backlog architektoniczny

| | |
|---|---|
| **Produkt** | Danaco Nexus |
| **Rodzaj** | Personal AI Workspace |
| **Opis** | Osobisty agent AI działający na serwerze Danaco: rozmowa z modelem Claude przez Claude Code CLI, narzędzia na plikach, OCR, obrazy, poczta, kalendarz, chmura osobista, baza wiedzy, moduł Kod, klienci PWA / Android / Windows / rozszerzenie przeglądarki. |
| **Producent** | Danaco Holding Group Sp. z o.o. |
| **Twórca** | Danaco Holding Group Sp. z o.o. (Dariusz Naharnowicz) |
| **Wersja** | 1.3 |
| **Status** | Deweloperski |
| **Data** | 2026-11-15 |

**Informacje szczegółowe dokumentu:**

| | |
|---|---|
| **Tytuł** | Backlog architektoniczny — zadania wdrożenia architektury docelowej z uzasadnieniem, zakresem plików, szacunkiem, zależnościami i priorytetem |
| **Klasa dokumentu** | Rejestr zadań |
| **Odbiorcy** | zespół warstwy serwerowej · zespół klientów · administrator serwera · właściciel produktu |
| **Przeznaczenie** | Rozbicie etapów [Roadmapy](ROADMAPA.md) na zadania nadające się do podjęcia bez dopytywania. Każde zadanie ma nazwane pliki i powód istnienia. |
| **Zakres** | 60 zadań w ośmiu grupach: siedem odpowiada etapom roadmapy, ósma zbiera pozycje niezależne |
| **Poza zakresem** | Zadania funkcjonalne (nowe moduły, nowe narzędzia); uzasadnienia architektoniczne — [Architektura docelowa](ARCHITEKTURA-DOCELOWA.md) |
| **Dokument nadrzędny** | [Roadmapa](ROADMAPA.md) |
| **Dokumenty powiązane** | [Architektura docelowa](ARCHITEKTURA-DOCELOWA.md) · [README pakietu](README.md) |
| **Źródła normatywne** | kolumna „Zakres plików” wskazuje pliki, które zadanie zmienia (bez numerów wierszy: starzeją się z każdym commitem) |
| **Zasada nadrzędna** | Identyfikatorem zadania jest jego nazwa opisowa, nie kod literowo-numeryczny. Nazwa ma mówić, czego zadanie dotyczy. |
| **Zakres wydania 1.0** | Decyzja Danaco Official z 15.11.2026: grupa 8 (praca wielomaszynowa) odpada — serwer nie ma lustra; z grupy 6 zostają kolejka z priorytetami, ponowienia i proces porządków, a `magazyn-obiektowy` i `migracja-plikow` (S3) odpadają. Etapy 4 i 6 wchodzą do 1.0. Kod zadań wyłączonych zostaje w repozytorium bez uruchamiania. |

## Spis treści

1. [Jak czytać tabele](#1-jak-czytać-tabele)
2. [Grupa: fundament jakości i migracje](#2-grupa-fundament-jakości-i-migracje)
3. [Grupa: odzyskanie stanu z pamięci procesu](#3-grupa-odzyskanie-stanu-z-pamięci-procesu)
4. [Grupa: obserwowalność](#4-grupa-obserwowalność)
5. [Grupa: skalowanie poziome](#5-grupa-skalowanie-poziome)
6. [Grupa: magazyn plików i cykl życia danych](#6-grupa-magazyn-plików-i-cykl-życia-danych)
7. [Grupa: zabezpieczenia i audyt](#7-grupa-zabezpieczenia-i-audyt)
8. [Grupa: praca wielomaszynowa](#8-grupa-praca-wielomaszynowa)
9. [Zadania poza etapami](#9-zadania-poza-etapami)
10. [Podsumowanie nakładu](#10-podsumowanie-nakładu)

---

## 1. Jak czytać tabele

| Kolumna | Znaczenie |
|---|---|
| **Identyfikator** | nazwa opisowa zadania, używana w zależnościach i w opisie zmiany |
| **Tytuł** | co zadanie robi, w jednym zdaniu |
| **Uzasadnienie** | kryterium z [Architektury docelowej](ARCHITEKTURA-DOCELOWA.md#17-kryteria-odbioru-architektury), które zadanie usuwa |
| **Zakres plików** | pliki i miejsca, których zadanie dotyka |
| **Szacunek** | dni pracy jednej osoby, przedział |
| **Zależności** | identyfikatory zadań, które muszą być gotowe wcześniej |
| **Priorytet** | krytyczny · wysoki · średni · niski |

Priorytet oznacza pilność, nie trudność. „Krytyczny” to zadanie, którego brak grozi utratą
danych albo cichą degradacją bez możliwości wykrycia.

---

## 2. Grupa: fundament jakości i migracje

| Identyfikator | Tytuł | Uzasadnienie | Zakres plików | Szacunek | Zależności | Priorytet |
|---|---|---|---|---|---|---|
| `migracje-schematu` | Wprowadzenie migracji wersjonowanych (Alembic) | `create_all` + `ALTER TABLE ADD COLUMN` nie obsługuje zmiany typu, usunięcia i wycofania — `backend/nexus/db.py` | `backend/nexus/db.py`, `backend/nexus/models/__init__.py`, nowy katalog migracji | 4–6 d | — | krytyczny — **w kodzie (11.10.2026): `backend/nexus/migracje`, rewizje 0001 (pusta baza i baza sprzed migracji) i 0002; `COLUMNS` usunięte; niepotwierdzone uruchomieniem** |
| `migracja-jako-krok-wdrozenia` | Wyjęcie tworzenia schematu ze startu procesów | Schemat tworzą dziś równolegle API i proces roboczy — `backend/nexus/api/app.py`, `backend/nexus/worker.py` | `backend/nexus/api/app.py`, `backend/nexus/worker.py`, `deploy/instalacja.sh` | 1–2 d | `migracje-schematu` | wysoki — **w kodzie (11.10.2026): procesy sprawdzają rewizję i na starszej kończą start błędem z poleceniem migracji; migracja to krok `schemat --migruj` w haku `przed_przelaczeniem_aplikacji`, w stagingu w `kontrole_etapu_aplikacji` i w `deploy/instalacja.sh`** |
| `potok-kontroli` | Automatyczne uruchamianie kontroli jakości przy każdej zmianie | Kontrole istnieją jako polecenia — `backend/pyproject.toml`, `frontend/package.json` | nowa definicja potoku, `deploy/` | 3–4 d | — | wysoki — **zastąpione: `/danaco-nexus/danaco-projects/danaco-nexus-1.0/repositories/danaco-nexus-1.0/wydania/zbuduj.sh` łączy ruff, pytest, tsc, vitest i budowę w jedną kontrolę, a wydanie powstaje tylko po jej przejściu; wyzwalacz przy każdej zmianie wykreślono decyzją właściciela (testy najwyżej raz w całym procesie, bez automatycznego uruchamiania) — kontrolę uruchamia człowiek** |
| `srodowisko-probne` | Druga instalacja na tym samym serwerze, z własnym klastrem i portem | Nie ma gdzie ćwiczyć migracji i wdrożeń przed dotknięciem danych właściciela | `deploy/instalacja.sh`, `/danaco-nexus/danaco-projects/danaco-nexus-1.0/repositories/danaco-nexus-1.0/platforma/jednostki/szablony/` | 3–4 d | `migracje-schematu` | wysoki — **wykonane: przedsionek ma własną bazę (`nexus_przedsionek`), własny katalog danych, własny port 8950 i — od 21 września — własny proces roboczy (`danaco-nexus-worker-staging.service`); do tego dnia przyjmował zlecenia, których nikt nie wykonywał** |
| `aktualizacja-dokumentacji-rdzenia` | Doprowadzenie `README.md` i `CHANGELOG.md` do stanu kodu | `README.md` i `CHANGELOG.md` mówiły o 22 narzędziach, w kodzie jest 101 | `README.md`, `CHANGELOG.md` | 1–2 d | — | średni — **poprawione 11.10.2026 według audytu: usunięto opisy kopii zapasowych i dokumentu Demo, płatności i zgodność opisano po przeniesieniu do Nexus Home, poczta na Stalwarcie, odsyłacze naprawione** |

---

## 3. Grupa: odzyskanie stanu z pamięci procesu

| Identyfikator | Tytuł | Uzasadnienie | Zakres plików | Szacunek | Zależności | Priorytet |
|---|---|---|---|---|---|---|
| `zadania-modulowe-w-bazie` | Tabela `module_jobs` zamiast rejestru w pamięci | Zadania obróbki obrazów i tłumaczeń giną przy restarcie API — `backend/nexus/tworczy/zadania.py` | `backend/nexus/tworczy/zadania.py`, nowy `backend/nexus/models/tworczy.py`, `backend/nexus/api/modules/obrazy.py`, `backend/nexus/api/modules/tlumacz.py` | 5–7 d | `migracje-schematu` | krytyczny — **w kodzie (11.10.2026): `models/tworczy.py`, `tworczy/zadania.py`, rewizja 0002; kontrakt REST bez zmian** |
| `proces-media` | Wydzielenie wykonania zadań modułowych do osobnego procesu | Obróbka obrazu blokuje pętlę zdarzeń obsługującą strumienie | nowy `backend/nexus/proces_media.py`, `/danaco-nexus/danaco-projects/danaco-nexus-1.0/repositories/danaco-nexus-1.0/platforma/jednostki/szablony/`, `backend/nexus/tworczy/zadania.py` | 4–5 d | `zadania-modulowe-w-bazie` | wysoki — **zrealizowane: w kodzie `nexus/proces_media.py`; szablony jednostek leżą w `platforma/jednostki/szablony/` w `main` tego repozytorium (renderuje je `platforma/jednostki/renderuj.py`, instaluje `nexus/deploy/instalacja.sh`)** |
| `limit-logowan-w-valkey` | Przeniesienie licznika nieudanych logowań do Valkey | Licznik w pamięci procesu znika po restarcie i nie działa przy wielu replikach — `backend/nexus/api/auth.py` | `backend/nexus/api/auth.py`, `backend/nexus/api/app.py` | 2–3 d | — | wysoki — **wykonane dla jedynego licznika, który został w Nexusie: formularz kontaktowy liczy nieudane próby w Valkey (`nexus/licznik_prob.py`, rezerwa w pamięci bez Valkey); logowanie prowadzi Nexus Home, więc jego licznik jest sprawą Home** |
| `proces-notifier` | Wydzielenie nasłuchu `nexus:run-finished` z procesu API | Nasłuch działa w każdej replice; przy dwóch replikach powiadomienie poszłoby dwa razy — `backend/nexus/api/modules/push.py` | nowy `backend/nexus/proces_powiadomien.py`, `backend/nexus/api/modules/push.py`, `backend/nexus/push_service.py`, `/danaco-nexus/danaco-projects/danaco-nexus-1.0/repositories/danaco-nexus-1.0/platforma/jednostki/szablony/` | 3–4 d | — | wysoki — **w kodzie: `nexus/proces_powiadomien.py`; API nie słucha kanału** |
| `wybor-jednego-notifiera` | Dzierżawa wyznaczająca jeden aktywny proces powiadomień | Bez wyboru dwie instancje `notifier` powielą powiadomienia | `backend/nexus/dzierzawa.py`, `backend/nexus/proces_powiadomien.py` | 2 d | `proces-notifier` | wysoki — **w kodzie: `nexus/dzierzawa.py`, sesyjna blokada doradcza PostgreSQL (znika razem z połączeniem)** |
| `sumy-instalatorow-przy-publikacji` | Liczenie sum kontrolnych instalatorów przy publikacji | Pamięć podręczna sum żyje w procesie API — `backend/nexus/api/modules/pobieranie.py` | `backend/nexus/api/modules/pobieranie.py`, `deploy/android/buduj-apk.sh` | 1–2 d | — | niski — **w kodzie: `nexus-cli pobieranie --sumy` zapisuje `SUMY.json`; serwowanie z wydania wymaga akceptacji paczek (`NEXUS_POBIERANIE_Z_WYDANIA`)** |
| `gotowosc-repliki` | Punkt „gotów do ruchu” sprawdzający bazę i Valkey | `GET /api/health` nie sprawdza zależności — `backend/nexus/api/app.py` | `backend/nexus/api/app.py` | 1–2 d | — | średni — **w kodzie: `GET /api/ready` (PostgreSQL i Valkey); `/api/health` bez zmian** |

---

## 4. Grupa: obserwowalność

| Identyfikator | Tytuł | Uzasadnienie | Zakres plików | Szacunek | Zależności | Priorytet |
|---|---|---|---|---|---|---|
| `dzienniki-strukturalne` | Dzienniki w formacie JSON z polami stałymi | Format tekstowy uniemożliwia filtrowanie po `run_id` — `backend/nexus/logging_setup.py` | `backend/nexus/logging_setup.py` | 2–3 d | — | wysoki — **w kodzie: `FormatJson` w `logging_setup.py`, pola stałe czas, poziom, proces, modul, komunikat i kontekst** |
| `identyfikator-zadania-w-kontekscie` | Przenoszenie `run_id`, `conversation_id` i identyfikatora żądania do kontekstu dziennika | Bez korelacji nie da się złożyć historii jednego przebiegu z trzech procesów | `backend/nexus/logging_setup.py`, `backend/nexus/agent/runner.py`, `backend/nexus/mcp_server.py`, `backend/nexus/api/app.py` | 3–4 d | `dzienniki-strukturalne` | wysoki — **w kodzie: `ContextVar` w `logging_setup.py`, middleware `api/obserwowalnosc.py`, przebieg i serwer MCP (kontekst z `NEXUS_RUN_ID`)** |
| `metryki-podstawowe` | Punkt `/metrics` na porcie wewnętrznym z metrykami kolejki i przebiegów | Brak jakichkolwiek metryk; planowanie zdolności odbywa się na wyczucie | nowy moduł metryk, `backend/nexus/api/app.py`, `/danaco-nexus/danaco-projects/danaco-nexus-1.0/repositories/danaco-nexus-1.0/platforma/jednostki/szablony/danaco-nexus-api.service.szablon` | 4–5 d | — | wysoki — **w kodzie: `nexus/metryki.py`, port wewnętrzny `NEXUS_METRYKI_PORT` każdego procesu** |
| `metryki-narzedzi` | Metryki wywołań narzędzi: liczba, czas, błędy, pliki wynikowe | `tool_calls` zawiera dane, nikt ich nie agreguje — `backend/nexus/db.py` | moduł metryk, `backend/nexus/mcp_server.py` | 2–3 d | `metryki-podstawowe` | średni — **w kodzie: liczniki zapisywane tam, gdzie powstaje wpis `tool_calls` (runner)** |
| `metryka-utraty-sesji` | Licznik przebiegów, które nie wznowiły sesji CLI i użyły streszczenia | Najgroźniejsza cicha degradacja: kontekst ginie, a system nie zgłasza błędu — `backend/nexus/agent/runner.py` | `backend/nexus/agent/runner.py`, moduł metryk | 1–2 d | `metryki-podstawowe` | krytyczny — **w kodzie: licznik, kolumna `runs.utrata_sesji` i alarm** |
| `slady-rozproszone` | Ślady OpenTelemetry korelowane po `run_id` | Przebieg przechodzi przez trzy procesy; dziś nie da się go prześledzić | `backend/nexus/api/app.py`, `backend/nexus/worker.py`, `backend/nexus/agent/runner.py`, `backend/nexus/mcp_server.py` | 5–7 d | `identyfikator-zadania-w-kontekscie` | średni — **w kodzie: `nexus/slady.py`, identyfikator śladu = `run_id`; eksport OTLP po ustawieniu adresu** |
| `alerts` | Alarmy dla kolejki, błędów, niedostępności usług i limitu konta Claude | Awaria usługi pomocniczej jest dziś widoczna dopiero w objawach | konfiguracja alarmów, `backend/nexus/doctor.py`, `backend/nexus/agent/runner.py` | 3–4 d | `metryki-podstawowe` | wysoki — **w kodzie: `nexus-cli alerts` i jednostki w `platforma/jednostki/szablony` (OnFailure przez `danaco-powiadom`); opis w `dokumentacja/eksploatacja/ALERTS.md`** |
| `przeglad-dziennikow-pod-katem-danych` | Sprawdzenie, czy dzienniki nie zawierają treści rozmów i sekretów | Wymóg odbioru etapu 3; dziś brak świadomej kontroli | `backend/nexus/logging_setup.py`, `backend/nexus/agent/runner.py`, `backend/nexus/mcp_server.py` | 1–2 d | `dzienniki-strukturalne` | średni — **do fali zabezpieczeń** |

---

## 5. Grupa: skalowanie poziome

| Identyfikator | Tytuł | Uzasadnienie | Zakres plików | Szacunek | Zależności | Priorytet |
|---|---|---|---|---|---|---|
| `rejestr-gniazd-w-valkey` | Rejestr połączeń komputerów z dzierżawą zamiast słownika w pamięci | Wykrycie podwójnego połączenia działa tylko w jednym procesie — `backend/nexus/api/modules/pulpit.py` | `backend/nexus/api/modules/pulpit.py`, `backend/nexus/pulpit.py` | 4–5 d | `limit-logowan-w-valkey` | wysoki — **w kodzie (11.10.2026): dzierżawa `nexus:pc:socket:<urządzenie>` i kanał przejęcia w `pulpit.py`; zamknięcie 4409 w dowolnej replice; niepotwierdzone uruchomieniem** |
| `proces-mowy` | Wydzielenie rozpoznawania i syntezy mowy z procesu API | Modele mowy zajmują pamięć procesu API i konkurują z obsługą strumieni — `backend/nexus/api/app.py`, `backend/nexus/voice.py` | nowy proces, `backend/nexus/api/voice.py`, `backend/nexus/voice.py`, `/danaco-nexus/danaco-projects/danaco-nexus-1.0/repositories/danaco-nexus-1.0/platforma/jednostki/szablony/` | 5–7 d | `gotowosc-repliki` | wysoki — **w kodzie: `proces_mowy.py` (gniazdo uniksowe), klient `mowa_klient.py`, szablon jednostki w `platforma/jednostki/szablony`** |
| `proces-indeksujacy` | Wydzielenie osadzeń i operacji Qdrant do procesu `indexer` | Model osadzeń ładuje się w każdym procesie, który go dotknie — `backend/nexus/knowledge.py` | nowy proces, `backend/nexus/knowledge.py`, `backend/nexus/research/store.py`, `backend/nexus/tools/knowledge.py` | 5–7 d | `gotowosc-repliki` | wysoki — **w kodzie: `proces_indeksujacy.py`, klient `indexer_klient.py`, `knowledge.baza_wiedzy`** |
| `dwie-repliki-api` | Uruchomienie drugiej repliki API za Caddy | Cały ruch obsługuje jedna pętla zdarzeń — `/danaco-nexus/danaco-projects/danaco-nexus-1.0/repositories/danaco-nexus-1.0/platforma/jednostki/szablony/danaco-nexus-api.service.szablon` | `/danaco-nexus/danaco-projects/danaco-nexus-1.0/repositories/danaco-nexus-1.0/platforma/jednostki/szablony/danaco-nexus-api.service.szablon`, `/danaco-nexus/danaco-projects/danaco-nexus-1.0/repositories/danaco-nexus-1.0/platforma/caddy/danaco-nexus-aplikacja.caddy` | 2–3 d | `limit-logowan-w-valkey`, `proces-notifier`, `rejestr-gniazd-w-valkey`, `zadania-modulowe-w-bazie` | wysoki — **w kodzie: szablon `danaco-nexus-api-replika` i opis serwera Caddy bez powinowactwa w `dokumentacja/eksploatacja/SKALOWANIE.md`; wdrożenie na serwerze czeka** |
| `pula-polaczen-bazy` | Policzenie i ustawienie puli połączeń z uwzględnieniem serwerów MCP | Każdy serwer MCP otwiera własne połączenie — `backend/nexus/mcp_server.py`; przy większej równoległości limit bazy zostanie przekroczony | `backend/nexus/db.py`, `deploy/postgres/`, `backend/nexus/config.py` | 2–3 d | `dwie-repliki-api` | wysoki — **w kodzie: `pula_polaczen.py`, `nexus-cli baza-polaczenia`** |
| `drugi-proces-roboczy` | Uruchomienie drugiego procesu roboczego | Podwojenie przepustowości bez zmian w kodzie kolejki — `backend/nexus/worker.py` | `/danaco-nexus/danaco-projects/danaco-nexus-1.0/repositories/danaco-nexus-1.0/platforma/jednostki/szablony/danaco-nexus-worker.service.szablon` | 1 d | `pula-polaczen-bazy`, `metryka-utraty-sesji` | średni — **w kodzie: szablon `danaco-nexus-worker-2`; uruchomienie czeka** |
| `limit-strumieni-na-sesje` | Ograniczenie liczby równoległych strumieni SSE na sesję | Brak wstecznego ciśnienia; jedno aktywne zadanie może zdominować ruch — `backend/nexus/api/runs.py` | `backend/nexus/api/runs.py`, `backend/nexus/api/auth.py` | 2 d | `dwie-repliki-api` | niski — **w kodzie: `limit_strumieni.py`, odpowiedź 429 w `GET /api/runs/{id}/events`** |

---

## 6. Grupa: magazyn plików i cykl życia danych

W wydaniu 1.0 tylko kolejka z priorytetami, ponowienia, zadania martwe i proces porządków; magazyn S3 i migracja plików są poza 1.0 (decyzja z 15.11.2026).

| Identyfikator | Tytuł | Uzasadnienie | Zakres plików | Szacunek | Zależności | Priorytet |
|---|---|---|---|---|---|---|
| `interfejs-magazynu` | Wydzielenie interfejsu magazynu z dzisiejszej implementacji dyskowej | Warunek podmiany; dziś klasa jest jednocześnie interfejsem i implementacją — `backend/nexus/storage.py` | `backend/nexus/storage.py`, `backend/nexus/file_service.py`, `backend/nexus/api/files.py` | 2–3 d | — | wysoki — **w kodzie: protokół `FileStorage` i `DiskFileStorage` w `storage.py`** |
| `magazyn-obiektowy` | Implementacja magazynu zgodnego z S3 i jego uruchomienie | Pliki na dysku lokalnym wiążą API i proces roboczy z jedną maszyną — `backend/nexus/storage.py` | `backend/nexus/storage.py`, `backend/nexus/config.py`, `/danaco-nexus/danaco-projects/danaco-nexus-1.0/repositories/danaco-nexus-1.0/platforma/jednostki/szablony/`, `.env.example` | 6–8 d | `interfejs-magazynu` | wysoki — **w kodzie: `storage_s3.py` (boto3), konfiguracja `NEXUS_S3_*`; usługi S3 repozytorium nie stawia** |
| `migracja-plikow` | Przeniesienie istniejących plików z weryfikacją SHA-256 | Migracja bez weryfikacji jest nie do przyjęcia; suma jest już w bazie — `backend/nexus/db.py` | jednorazowy skrypt w `deploy/`, `backend/nexus/storage.py` | 3–4 d | `magazyn-obiektowy` | wysoki — **w kodzie: `nexus-cli migracja-plikow` (`migracja_plikow.py`)** |
| `pliki-robocze-narzedzi` | Pobieranie i odsyłanie plików narzędzi przez interfejs magazynu | Narzędzia dostają dziś ścieżkę na dysku — `backend/nexus/tools/base.py`, `backend/nexus/file_service.py` | `backend/nexus/tools/base.py`, `backend/nexus/file_service.py` | 3–4 d | `magazyn-obiektowy` | wysoki — **w kodzie: `FileService.resolve` pobiera plik do katalogu roboczego, wyniki przez `import_file`** |
| `miniatury-w-magazynie` | Przeniesienie pamięci podręcznej miniatur do magazynu | Miniatury są liczone i trzymane na dysku repliki — `backend/nexus/api/files.py` | `backend/nexus/api/files.py` | 1–2 d | `magazyn-obiektowy` | średni — **w kodzie: miniatury przez `read/write_thumbnail`** |
| `priorytety-kolejki` | Priorytet zadania w wyborze z kolejki | Zadanie głosowe czeka za sześciogodzinnym badaniem — `backend/nexus/worker.py`, `backend/nexus/config.py` | `backend/nexus/worker.py`, `backend/nexus/db.py`, `backend/nexus/api/conversations.py` | 3–4 d | `migracje-schematu` | wysoki — **w kodzie: rewizja 0003, `runs.priorytet`, wirtualny wiek w `worker.CLAIM_SQL`** |
| `ponowienia-zadan` | Ponowienia dla błędów przejściowych i kolejka martwych zadań | Każdy błąd kończy zadanie; awaria startu CLI wygląda jak błąd użytkownika — `backend/nexus/agent/runner.py`, `runner.py` | `backend/nexus/worker.py`, `backend/nexus/agent/runner.py`, `backend/nexus/db.py` | 4–5 d | `priorytety-kolejki` | wysoki — **w kodzie: `agent/bledy.py`, `runs.proby` i `martwe_at`, `nexus-cli kolejka --ponow`** |
| `widocznosc-kolejki` | Widok głębokości kolejki, wieku zadań i podziału na pule | Dziś widać tylko listę aktywnych — `backend/nexus/api/modules/w_toku.py` | `backend/nexus/api/modules/w_toku.py`, `backend/nexus/api/modules/agenci.py`, moduł metryk | 2–3 d | `metryki-podstawowe` | średni — **w kodzie: `GET /api/w-toku/kolejka`, metryki `nexus_kolejka_*`, alarm zadań martwych** |
| `proces-porzadkow` | Proces egzekwujący cykl życia danych | Nic nie usuwa starych zdarzeń, wygasłych sesji, plików bez rozmowy i katalogów roboczych | nowy proces, `backend/nexus/db.py`, `backend/nexus/config.py`, `/danaco-nexus/danaco-projects/danaco-nexus-1.0/repositories/danaco-nexus-1.0/platforma/jednostki/szablony/` | 4–5 d | `magazyn-obiektowy` | średni — **w kodzie: `proces_porzadkow.py` (zdarzenia, katalogi robocze, osierocone pliki, migawki, oznaczanie plików bez rozmowy po 90 dniach bez usuwania, wektory bez pliku w bazie wiedzy)** |
| `limit-zadan-w-tle` | Ograniczenie liczby zadań zlecanych przez moduł Agenci | Nic nie ogranicza liczby zadań zlecanych naraz — `backend/nexus/api/modules/agenci.py` | `backend/nexus/api/modules/agenci.py`, `backend/nexus/api/conversations.py` | 2 d | — | średni — **wykonane inną drogą: zadanie z modułu Agenci przechodzi przez wspólną ścieżkę wiadomości, która egzekwuje limit „zadania naraz” planu z Nexus Home (`api/conversations.py`, liczony w bazie); licznika w Valkey nie ma** |

---

## 7. Grupa: zabezpieczenia i audyt

| Identyfikator | Tytuł | Uzasadnienie | Zakres plików | Szacunek | Zależności | Priorytet |
|---|---|---|---|---|---|---|
| `dziennik-audytowy` | Tabela audytu i zapis działań zmieniających stan | Brak rozliczalności działań wykonywanych w imieniu użytkownika | nowy `backend/nexus/models/audyt.py`, `backend/nexus/api/modules/urzadzenia.py`, `backend/nexus/api/modules/poczta.py`, `backend/nexus/api/modules/kalendarz.py`, `backend/nexus/api/conversations.py`, `backend/nexus/api/modules/kod.py` | 5–6 d | `migracje-schematu` | wysoki — **wykonane w kodzie: `audyt.py`, `models/audyt.py`, rewizja `0005`, dziewięć działań** |
| `termin-klucza-urzadzenia` | Termin ważności i widoczne ostatnie użycie klucza urządzenia | Klucz jest bezterminowy — `backend/nexus/db.py` | `backend/nexus/db.py`, `backend/nexus/api/auth.py`, `backend/nexus/api/modules/urzadzenia.py`, `frontend/src/modules/urzadzenia/` | 3–4 d | `migracje-schematu` | wysoki — **wykonane w kodzie: `expires_at`, 401 po terminie, termin widoczny w module Sprzęt** |
| `zakres-klucza-urzadzenia` | Zakres uprawnień klucza odwzorowany na rodzaj urządzenia | Klucz rozszerzenia daje dziś ten sam dostęp co sesja przeglądarki — `backend/nexus/api/auth.py` | `backend/nexus/api/auth.py`, `backend/nexus/api/modules/__init__.py`, wszystkie moduły API | 5–7 d | `termin-klucza-urzadzenia`, `dziennik-audytowy` | wysoki — **wykonane w kodzie: `api/zakresy.py`, 403 poza zakresem** |
| `drugi-skladnik-logowania` | Drugi składnik uwierzytelniania administratora | Dostęp do wszystkich danych właściciela chroni dziś samo hasło — `backend/nexus/api/auth.py` | zadanie Nexus Home (repozytorium `nexus-home`, zaplecze logowania i panel konta); w Nexusie bez zmian w kodzie | 5–7 d | `dziennik-audytowy` | wysoki — **należy do Nexus Home: logowanie prowadzi Home, więc drugi składnik (TOTP, kody zapasowe, klucze dostępu) wprowadza Home; Nexus przyjmuje już uwierzytelnioną sesję i nie ma własnego hasła do wzmocnienia** |
| `ograniczenie-czestosci-api` | Ograniczenie częstości żądań dla całego API | Limit obejmuje dziś wyłącznie logowanie — `backend/nexus/api/auth.py` | `backend/nexus/api/app.py`, nowe middleware, Valkey | 3–4 d | `limit-logowan-w-valkey` | wysoki — **wykonane w kodzie: `limit_zadan.py`, `OgraniczenieCzestosci` w `api/app.py`** |
| `limity-zasobow-narzedzi` | Uruchamianie programów zewnętrznych z limitem pamięci, procesora i czasu | Jedno wywołanie powiększania obrazu może wysycić maszynę — `backend/nexus/tools/base.py` | `backend/nexus/tools/base.py`, `/danaco-nexus/danaco-projects/danaco-nexus-1.0/repositories/danaco-nexus-1.0/platforma/jednostki/szablony/` | 4–5 d | — | wysoki — **wykonane w kodzie: `prlimit` w `ToolContext.run_command`; limit pamięci wirtualnej domyślnie wyłączony** |
| `izolacja-plikowa-narzedzi` | Ograniczenie widoczności systemu plików do katalogu roboczego przebiegu | Narzędzia dziedziczą uprawnienia procesu serwera MCP — `backend/nexus/tools/base.py` | `backend/nexus/tools/base.py`, `backend/nexus/mcp_server.py` | 5–7 d | `limity-zasobow-narzedzi` | średni — **wykonane w kodzie dla programów z `run_command` (bwrap), domyślnie włączone z odmową uruchomienia bez `bwrap`; potwierdzenie na stagingu przed production; kod narzędzi w procesie MCP bez izolacji** |
| `tryb-code-bez-sieci` | Odcięcie sieci dla przebiegów w trybie `code` | Reguły blokujące są „w dobrej wierze”, nie piaskownicą — `backend/nexus/agent/runner.py` | `backend/nexus/agent/runner.py`, `/danaco-nexus/danaco-projects/danaco-nexus-1.0/repositories/danaco-nexus-1.0/platforma/jednostki/szablony/` | 4–6 d | `limity-zasobow-narzedzi` | średni — **wykonane: piaskownica bez sieci hosta, internet przez proxy** |
| `twardy-limit-podagentow` | Egzekwowanie limitu równoległych podagentów po stronie serwera | Limit był prośbą w prompcie — `backend/nexus/agent/prompt.py`, `backend/nexus/config.py` | `backend/nexus/agent/runner.py`, `backend/nexus/config.py` | 3–4 d | `metryki-narzedzi` | średni — **wykonane: limit wymusza CLI (`CLAUDE_CODE_MAX_CONCURRENT_SUBAGENTS`)** |
| `przeglad-uprawnien-rozszerzenia` | Zawężenie uprawnień rozszerzenia przeglądarki | `host_permissions: ["<all_urls>"]` przy MV3 to najszersze możliwe uprawnienie — `extension/manifest.json` | `extension/manifest.json`, `extension/src/tlo.ts` | 2–3 d | — | średni — **wykonane: `optional_host_permissions`** |
| `szyfrowanie-w-spoczynku` | Szyfrowanie danych w spoczynku dla bazy i plików | Dane osobiste i poczta leżą bez szyfrowania | `deploy/`, `deploy/postgres/`, magazyn obiektowy | 4–6 d | `magazyn-obiektowy` | średni — **zamknięte decyzją właściciela 54: bez szyfrowania dysku serwera (LUKS); kontrolę z `doctor` usunięto** |
| `skanowanie-zaleznosci` | Regularne sprawdzanie zależności Pythona i Node pod kątem podatności | Brak jakiejkolwiek kontroli zależności | potok kontroli, `backend/pyproject.toml`, `frontend/package.json`, `desktop/package.json`, `extension/package.json` | 2–3 d | `potok-kontroli` | średni — **wykonane: gitleaks i osv-scanner w kontroli wydań** |

---

## 8. Grupa: praca wielomaszynowa

Cała grupa jest poza wydaniem 1.0 (decyzja z 15.11.2026: brak lustra, jedna maszyna).

| Identyfikator | Tytuł | Uzasadnienie | Zakres plików | Szacunek | Zależności | Priorytet |
|---|---|---|---|---|---|---|
| `pule-sesji` | Powinowactwo rozmowy do puli procesów roboczych | Bez powinowactwa kolejny przebieg rozmowy może trafić na proces bez pliku sesji i cicho stracić kontekst — `backend/nexus/agent/runner.py` | `backend/nexus/worker.py`, `backend/nexus/db.py`, `backend/nexus/config.py` | 5–7 d | `metryka-utraty-sesji`, `migracje-schematu` | wysoki — **w kodzie: `conversations.pula`, `NEXUS_PULA_ROBOCZA`, przejęcie po `NEXUS_PULA_PRZEJECIE_S`** |
| `migawki-sesji-cli` | Zapis i odtwarzanie plików sesji CLI z magazynu | Utrata maszyny oznacza utratę kontekstu wszystkich rozmów | `backend/nexus/agent/runner.py`, `backend/nexus/storage.py` | 4–5 d | `magazyn-obiektowy`, `pule-sesji` | wysoki — **w kodzie: `migawki_sesji.py`, wywołania w `AgentRunner`; `NEXUS_MIGAWKI_SESJI`** |
| `wdrozenie-kroczace` | Wdrożenie replik API po kolei z kontrolą gotowości | Dziś wdrożenie to restart usług przez skrypt instalacyjny — `deploy/instalacja.sh` | `deploy/instalacja.sh`, `/danaco-nexus/danaco-projects/danaco-nexus-1.0/repositories/danaco-nexus-1.0/platforma/jednostki/szablony/`, `/danaco-nexus/danaco-projects/danaco-nexus-1.0/repositories/danaco-nexus-1.0/platforma/caddy/danaco-nexus-aplikacja.caddy` | 3–4 d | `gotowosc-repliki`, `dwie-repliki-api` | średni — **w kodzie: `deploy/wdrozenie-kroczace.sh` (skrypt i opis, bez wykonania)** |
| `wersja-minimalna-klientow` | Sprawdzanie wersji minimalnej dla Nexus Desktop i Androida | Wzorzec istnieje tylko dla rozszerzenia — `backend/nexus/config.py`, `backend/nexus/api/modules/rozszerzenie.py` | `backend/nexus/config.py`, nowy moduł API albo rozszerzenie istniejącego, `desktop/src/main.js`, `android/…/config/NexusConfig.kt` | 3–4 d | — | średni — **w kodzie: `GET /api/klienci/wersja-minimalna`, sprawdzenie w Desktopie i Androidzie, minimum rozszerzenia 1.0.0** |
| `aktualizacja-desktop` | Automatyczna aktualizacja Nexus Desktop | Brak mechanizmu aktualizacji; użytkownik musi pobrać instalator ręcznie | `desktop/package.json`, `desktop/src/main.js`, `backend/nexus/api/modules/pobieranie.py` | 4–6 d | `wersja-minimalna-klientow` | średni — **w kodzie: `aktualizacje.js` (electron-updater) i kanał `/aktualizacje/desktop`; działa po opublikowaniu podpisanego wydania** |
| `powiadomienia-android` | Powiadomienia wypychane zamiast odpytywania na Androidzie | Aplikacja odpytuje stan co 30 s przez maksymalnie 3 godziny — `android/…/notify/RunWatch.kt` | `android/android/app/src/main/java/pl/danaco/nexus/notify/`, `backend/nexus/push_service.py` | 5–7 d | `proces-notifier` | niski — **w kodzie: UnifiedPush (`NexusPushService`, `PushSetup`); wybór w ARCHITEKTURA-DOCELOWA, sekcja „Decyzje i odrzucone warianty”** |

---

## 9. Zadania poza etapami

Zadania, które nie blokują żadnego etapu, ale usuwają realne niedogodności.

| Identyfikator | Tytuł | Uzasadnienie | Zakres plików | Szacunek | Zależności | Priorytet |
|---|---|---|---|---|---|---|
| `kolejnosc-modulow-interfejsu` | Rozdzielenie jednakowych wartości `order` w rejestrze modułów | Moduły `kod` i `strony` miały obie wartość 60, więc kolejność w nawigacji zależała od kolejności wpisów — `frontend/src/modules/kod/index.tsx`, `frontend/src/modules/strony/index.tsx` | `frontend/src/modules/kod/index.tsx`, `frontend/src/modules/strony/index.tsx` | 0,5 d | — | niski — **wykonane (11.10.2026): moduł `strony` ma `order` 61; test pilnuje niepowtarzalności** |
| `instrukcja-trybu-chat` | Uzupełnienie brakującej instrukcji trybu `chat` albo usunięcie trybu z listy | `MODES` zawiera `chat`, ale pliku `tryby/chat.md` nie ma, więc instrukcja jest pusta — `backend/nexus/agent/runner.py` | `backend/nexus/agent/tryby/`, `backend/nexus/agent/runner.py` | 0,5 d | — | niski — **rozstrzygnięte (11.10.2026): `chat` to tryb domyślny na instrukcji głównej, bez pliku `chat.md`; brak pliku innego trybu jest błędem w dzienniku** |
| `testy-instrumentowane-androida` | Wypełnienie pustego katalogu testów instrumentowanych | Katalog istnieje, testów nie ma; budowa APK nie sprawdza zachowania interfejsu | `android/android/app/src/androidTest/` | 3–5 d | `potok-kontroli` | niski — **napisane (11.10.2026): `androidTest` — klucz urządzenia, powiadomienia, ustawienia; kompilują się, nie uruchamiano (brak emulatora)** |
| `kontrakt-zdarzen-sse` | Spisanie kontraktu typów zdarzeń jako jednego źródła dla serwera i klientów | Lista typów jest dziś powtórzona po obu stronach — `backend/nexus/agent/runner.py` (emisje) i `frontend/src/api.ts` | `dokumentacja/architektura/`, `frontend/src/api.ts`, `backend/nexus/agent/runner.py` | 2–3 d | — | średni — **w kodzie: `narzedzia/zdarzenia-sse` (schemat i generator), sprawdzenie w kontroli wydań** |
| `limit-rozmiaru-historii` | Ograniczenie objętości historii pobieranej przy otwarciu rozmowy | Historia rozmowy jest pobierana w całości — `backend/nexus/api/conversations.py` | `backend/nexus/api/conversations.py`, `frontend/src/shell/useChat.ts` | 3–4 d | — | średni — **w kodzie: strona historii (`limit`, `przed`, `od`) i strona listy rozmów (kursor), przycisk „Pokaż wcześniejsze wiadomości”** |

---

## 10. Podsumowanie nakładu

| Grupa | Zadań | Nakład (dni, przedział) |
|---|---|---|
| Fundament jakości | 5 | 12–18 |
| Odzyskanie stanu z pamięci procesu | 7 | 18–25 |
| Obserwowalność | 8 | 21–30 |
| Skalowanie poziome | 7 | 21–28 |
| Magazyn plików i cykl życia danych | 10 | 30–40 |
| Zabezpieczenia i audyt | 12 | 45–62 |
| Praca wielomaszynowa | 6 | 24–33 |
| Poza etapami | 5 | 9–13 |
| **Razem** | **60 pozycji w 8 grupach** | **180–249 dni pracy jednej osoby** |

Rozkład priorytetów:

| Priorytet | Liczba zadań | Charakter |
|---|---|---|
| krytyczny | 3 | ochrona danych i wykrywanie cichej degradacji |
| wysoki | 30 | warunki skalowania i bezpieczeństwa |
| średni | 21 | trwałość operacyjna i wygoda utrzymania |
| niski | 6 | uporządkowanie i drobne niedogodności |

Szacunki dotyczą pracy jednej osoby znającej repozytorium i nie obejmują przestojów na
uzgodnienia. Przedział odzwierciedla niepewność, nie zapas.

---

*Koniec dokumentu. Backlog architektoniczny — Rejestr zadań, wersja 1.2, 2026-10-11.*

---
*Danaco Nexus — Personal AI Workspace · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone.*
*Warunki korzystania: plik LICENSE. Kontakt: support@danaco-nexus.pl*
