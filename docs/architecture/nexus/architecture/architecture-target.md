<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/architecture/nexus/architecture/architecture-target.md -->
<!-- Responsibility:   Documents architecture-target.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Danaco Nexus — Architektura docelowa

| | |
|---|---|
| **Produkt** | Danaco Nexus |
| **Rodzaj** | Personal AI Workspace |
| **Opis** | Osobisty agent AI działający na serwerze Danaco: rozmowa z modelem Claude przez Claude Code CLI, narzędzia na plikach, OCR, obrazy, poczta, kalendarz, chmura osobista, baza wiedzy, moduł Kod, klienci PWA / Android / Windows / rozszerzenie przeglądarki. |
| **Producent** | Danaco Holding Group Sp. z o.o. |
| **Twórca** | Danaco Holding Group Sp. z o.o. (Dariusz Naharnowicz) |
| **Wersja** | 1.1 |
| **Status** | Deweloperski |
| **Data** | 2026-11-15 |

**Informacje szczegółowe dokumentu:**

| | |
|---|---|
| **Tytuł** | Architektura docelowa — warstwy, skalowanie poziome, kolejka zadań, magazyn plików, obserwowalność, wdrożenia, zabezpieczenia |
| **Klasa dokumentu** | Specyfikacja docelowa |
| **Odbiorcy** | architekt · zespół warstwy serwerowej · administrator serwera · osoba decydująca o kosztach |
| **Przeznaczenie** | Rozstrzyga, jak system ma być zbudowany, żeby dało się go utrzymywać, skalować i odtwarzać. Z tego dokumentu wynikają etapy Roadmapy i pozycje Backlogu. |
| **Zakres** | Warstwy i granice, model wykonania zadań, trwałość, magazyn plików, tożsamość i uprawnienia, obserwowalność, strategia wdrożeń, zabezpieczenia, koszty i wybory technologiczne |
| **Poza zakresem** | Kolejność prac — Roadmapa; wycena zadań — Backlog; warstwa projektowa — [System projektowy](../../../../design/brand/nexus/design-system/design-system.md) |
| **Dokumenty powiązane** | Roadmapa · Backlog · [README pakietu](README.md) |
| **Źródła normatywne** | kod repozytorium; odsyłacze wskazują pliki, których dotyczy zmiana (numerów wierszy nie podajemy: starzeją się z każdym commitem) |
| **Zasada nadrzędna** | Każda zmiana architektury ma nazwane ograniczenie, które usuwa. Bez takiego ograniczenia zmiana nie wchodzi do dokumentu. |
| **Zakres wydania 1.0** | Decyzja Danaco Official z 15.11.2026: praca wielomaszynowa (etap 7 roadmapy; pule sesji, migawki sesji CLI w magazynie wspólnym, wdrożenie kroczące wielu maszyn) i magazyn obiektowy S3 z migracją plików (rozdz. 7) są poza 1.0 — serwer nie ma lustra. W 1.0: skalowanie na jednej maszynie (rozdz. 4, 15), kolejka z priorytetami (rozdz. 6), zabezpieczenia i audyt (rozdz. 10, 11). |

## Spis treści

1. [Cele i ograniczenia brzegowe](#1-cele-i-ograniczenia-brzegowe)
2. [Warstwy](#2-warstwy)
3. [Obraz docelowy](#3-obraz-docelowy)
4. [Bezstanowa warstwa aplikacji](#4-bezstanowa-warstwa-aplikacji)
5. [Warstwa wykonawcza i powinowactwo sesji](#5-warstwa-wykonawcza-i-powinowactwo-sesji)
6. [Kolejka zadań](#6-kolejka-zadań)
7. [Magazyn plików](#7-magazyn-plików)
8. [Trwałość i schemat bazy](#8-trwałość-i-schemat-bazy)
9. [Strumieniowanie i kanały czasu rzeczywistego](#9-strumieniowanie-i-kanały-czasu-rzeczywistego)
10. [Tożsamość, uprawnienia, audyt](#10-tożsamość-uprawnienia-audyt)
11. [Zabezpieczenia wykonania narzędzi](#11-zabezpieczenia-wykonania-narzędzi)
12. [Obserwowalność](#12-obserwowalność)
13. [Kopie zapasowe — poza zakresem](#13-kopie-zapasowe--poza-zakresem)
14. [Strategia wdrożeń](#14-strategia-wdrożeń)
15. [Skalowanie poziome — plan zdolności](#15-skalowanie-poziome--plan-zdolności)
16. [Decyzje i odrzucone warianty](#16-decyzje-i-odrzucone-warianty)
17. [Kryteria odbioru architektury](#17-kryteria-odbioru-architektury)

---

## 1. Cele i ograniczenia brzegowe

### Cele

| Cel | Miara docelowa |
|---|---|
| Przeżywalność restartu | żadne zlecone zadanie nie ginie przy restarcie API ani procesu roboczego |
| Skalowanie poziome API | co najmniej trzy repliki API za wspólnym brzegiem, bez zmiany zachowania |
| Skalowanie poziome wykonania | co najmniej trzy procesy robocze, także na osobnych maszynach |
| Widoczność | każdy błąd produkcyjny ma ślad z identyfikatorem przebiegu i metryką |
| Bezpieczeństwo | każde działanie nieodwracalne jest zapisane w dzienniku audytowym |

### Ograniczenia brzegowe, których nie zmieniamy

1. **Model wdrożenia**: tylko serwer Danaco, klient jest cienką instalacją. Nie ma
   wariantu samodzielnego hostowania u odbiorcy.
2. **Agent działa przez Claude Code CLI na subskrypcji**, nie przez API Anthropic
   (`services/nexus-api/nexus/agent/runner.py`, `runner.py`). To oznacza, że
   wykonanie zadania jest **procesem systemowym**, a nie wywołaniem HTTP — każdy projekt
   skalowania musi to uwzględnić.
3. **Sesja CLI trzyma kontekst rozmowy w pliku** w profilu
   (`runner.py`). To jest źródło powinowactwa opisanego w sekcji „Warstwa wykonawcza i powinowactwo sesji”.
4. **Wdrożenie bez Dockera**, w katalogu projektu, pod systemd
   (`deploy/instalacja.sh`). Docelowa architektura tego nie odwraca; dodaje
   deklaratywność i powtarzalność w obecnym modelu.
5. **Konta prowadzi Nexus Home.** Nexus nie zakłada kont, nie przechowuje haseł i nie wystawia planów; rozdziela
   dane kont (`owner_id`), role techniczne (administrator, urządzenie, integracja) i prowadzi audyt.

---

## 2. Warstwy

```
┌──────────────────────────────────────────────────────────────────────────┐
│      BRZEG            Caddy: TLS, HSTS, limity ciała, limit częstości,   │
│                       SSO do chmury, kierowanie po rodzaju ruchu         │
├──────────────────────────────────────────────────────────────────────────┤
│      APLIKACJA        API (N replik, bezstanowe): REST, SSE, WebSocket,  │
│                       walidacja, autoryzacja, serwowanie interfejsu      │
├──────────────────────────────────────────────────────────────────────────┤
│      WYKONANIE        procesy robocze (N, z powinowactwem rozmowy):      │
│                       przebieg agenta, serwer MCP, narzędzia             │
│                       procesy pomocnicze: notifier, indexer, media       │
├──────────────────────────────────────────────────────────────────────────┤
│      DANE             PostgreSQL (prawda) · Valkey (sygnały, blokady)    │
│                       Qdrant (wektory) · magazyn obiektowy (pliki)       │
├──────────────────────────────────────────────────────────────────────────┤
│      INTEGRACJE       Nextcloud · IMAP/SMTP · CalDAV · sieć · bazy nauki │
│                       komputer użytkownika (przekaźnik pc_*)             │
└──────────────────────────────────────────────────────────────────────────┘
```

Reguły granic:

| Reguła | Uzasadnienie |
|---|---|
| Warstwa aplikacji nie wykonuje pracy długiej ani obliczeń modeli | jedna pętla zdarzeń obsługuje strumienie; obliczenia je zatrzymują (dziś: `services/nexus-api/nexus/api/app.py`) |
| Warstwa aplikacji nie trzyma stanu, który przeżywa żądanie | inaczej repliki się rozjeżdżają (dziś: `auth.py`, `creative/tasks.py`, `modules/desktop.py`) |
| Warstwa wykonania nie jest wywoływana z warstwy aplikacji synchronicznie | jedynym kontraktem jest kolejka i zdarzenia |
| Warstwa danych jest jedynym miejscem trwałego stanu | plik na dysku repliki nie jest stanem trwałym |
| Warstwa integracji zawsze za limitem czasu i z obsługą niedostępności | integracja zewnętrzna nie może zatrzymać przebiegu (wzorzec z `research/scholar.py`) |

---

## 3. Obraz docelowy

```
                       klienci: PWA · Desktop · Android · rozszerzenie
                                        │ HTTPS / WSS
                    ┌───────────────────▼────────────────────┐
                    │  Caddy (brzeg)                          │
                    │  TLS · HSTS · limit częstości · SSO      │
                    │  /api/* i /  → pula API                  │
                    └───────┬─────────────────────┬───────────┘
                            │                     │
                 ┌──────────▼────────┐ ┌──────────▼────────┐      … N replik
                 │  API #1 (bezstan.) │ │  API #2 (bezstan.) │
                 └──────┬──────┬──────┘ └──────┬──────┬──────┘
                        │      │               │      │
         zapis/odczyt ──┘      └── sygnały ────┘      └── strumienie
                        │               │                   │
   ┌────────────────────▼──┐  ┌─────────▼────────┐  ┌───────▼──────────────┐
   │ PostgreSQL            │  │ Valkey            │  │ magazyn obiektowy    │
   │ • runs (kolejka)      │  │ • pub/sub zdarzeń │  │ • pliki użytkownika  │
   │ • rozmowy, wiadomości │  │ • limity częstości│  │ • wyniki narzędzi    │
   │ • pliki (metadane)    │  │ • blokady wyboru  │  │ • migawki sesji CLI  │
   │ • audyt               │  │ • rejestr gniazd  │  └──────────────────────┘
   └────────────────────┬──┘  └─────────┬────────┘
                        │ SKIP LOCKED   │ budzenie
            ┌───────────▼───────────────▼───────────────────────────┐
            │  pula procesów roboczych (N, etykieta = pula sesji)    │
            │   ├─ przebieg agenta → claude -p → MCP → narzędzia     │
            │   ├─ notifier (jeden aktywny, wybór przez blokadę)     │
            │   ├─ indexer (osadzenia, Qdrant)                       │
            │   └─ media (obrazy, tłumaczenia — dzisiejsze „zadania”)│
            └───────────────────────┬───────────────────────────────┘
                                    │
                         Qdrant · Nextcloud · poczta · sieć
```

Zmiany względem stanu obecnego, wprost:

| Element | Dziś | Architektura przewiduje, że |
|---|---|---|
| API | jeden proces | pula replik, bezstanowa |
| Obliczenia mowy i osadzeń | w procesie API (`app.py`) | osobne procesy warstwy wykonania |
| Zadania modułów twórczych | pamięć procesu API (`creative/tasks.py`) | tabela zadań + proces `media` |
| Powiadomienia push | każda replika (`modules/push.py`) | jeden proces `notifier` z wyborem przez blokadę |
| Pliki | dysk lokalny (`storage.py`) | magazyn obiektowy za tym samym interfejsem |
| Schemat bazy | `create_all` + `ADD COLUMN` (`db.py`) | migracje wersjonowane |
| Limit logowań | pamięć procesu (`auth.py`) | licznik w Valkey |
| Rejestr gniazd komputerów | pamięć procesu (`modules/desktop.py`) | rejestr w Valkey z dzierżawą |

---

## 4. Bezstanowa warstwa aplikacji

Warunek konieczny skalowania: proces API można zabić w dowolnej chwili i uruchomić
drugi, bez zmiany zachowania systemu.

### 4.1 Wyniesienie stanu

| Stan dzisiaj w pamięci | Miejsce docelowe | Mechanizm |
|---|---|---|
| `LoginThrottle` (`auth.py`) | Valkey | licznik z oknem przesuwnym na klucz `nexus:limit:login:<ip>` |
| dawny rejestr zadań w pamięci procesu API (`creative/tasks.py`, usunięty) | PostgreSQL + proces `media` | nowa tabela zadań modułowych, ten sam kontrakt REST dla interfejsu |
| `_connections` (`modules/desktop.py`, usunięty) | Valkey | w kodzie: dzierżawa `nexus:pc:socket:<urządzenie>` z identyfikatorem połączenia i kanał ogłoszeń `nexus:pc:<urządzenie>:takeover` (`services/nexus-api/nexus/desktop.py`) |
| `_digests` (`modules/download.py`) | Valkey albo plik obok instalatora | suma liczona przy publikacji, nie przy żądaniu |
| `push_public_key`, `push_sender` (`modules/push.py`) | proces `notifier` | API tylko wystawia klucz publiczny i przyjmuje subskrypcje |

### 4.2 Wyniesienie obliczeń

`VoiceEngine` i `KnowledgeBase` są ładowane w procesie API (`app.py`). Docelowo:

- **mowa** — osobna usługa lokalna z własnym limitem współbieżności; API przekazuje
  nagranie i odbiera tekst. Modele pozostają na serwerze (treść nie wychodzi na zewnątrz),
  zgodnie z dzisiejszą zasadą (`services/nexus-api/nexus/knowledge.py`);
- **osadzenia** — proces `indexer` obsługujący indeksowanie i wyszukiwanie; API i narzędzia
  rozmawiają z nim przez kolejkę albo lokalny punkt końcowy, zamiast ładować model
  w każdym procesie (dziś model jest w słowniku klasy — `knowledge.py`).

W kodzie od 11.10.2026: `nexus.proces_mowy` i `nexus.proces_indeksujacy` nasłuchują na gniazdach
uniksowych (`DANACO_NEXUS_1_SPEECH_SOCKET`, `DANACO_NEXUS_1_INDEXER_SOCKET`), a API, serwery narzędzi i polecenia
administracyjne łączą się z nimi klientami `mowa_klient` i `indexer_klient`. Bez ustawionego gniazda
proces robi to sam, jak dotąd (testy, rozwój).

Zysk jest mierzalny: profil pamięci procesu API spada do wartości przewidywalnej, a czas
odpowiedzi strumienia przestaje zależeć od tego, czy ktoś równolegle indeksuje dokument.

### 4.3 Kontrakt repliki

Replika API musi spełniać cztery warunki:

1. Cały stan zapisuje w warstwie danych albo odrzuca żądanie.
2. Ma punkt gotowości `GET /api/health` (istnieje — `app.py`) oraz nowy punkt
   „gotów do ruchu”, który sprawdza bazę i Valkey.
3. Kończy pracę łagodnie: przestaje przyjmować nowe połączenia, domyka strumienie SSE
   komunikatem końcowym i zamyka pulę bazy (dziś `app.py`).
4. Nie posiada zadań w tle innych niż obsługa żądań.

---

## 5. Warstwa wykonawcza i powinowactwo sesji

To najtrudniejsza część, bo wynika z natury Claude Code CLI.

### 5.1 Problem

Kontekst rozmowy jest przechowywany w pliku sesji w profilu CLI
(`runner.py`). Proces roboczy, który podejmie kolejne zadanie tej samej rozmowy,
musi widzieć ten sam plik. Gdy go nie widzi, kod zachowuje się poprawnie, ale traci
kontekst: tworzy nową sesję i dokleja streszczenie ostatnich 16 wiadomości
(`runner.py`, `runner.py`). To jest degradacja jakości, nie awaria —
i dlatego łatwo ją przeoczyć.

### 5.2 Rozwiązanie: pula sesji z powinowactwem

Pule sesji i migawki sesji CLI służą pracy wielomaszynowej, która jest poza wydaniem 1.0 (decyzja z 15.11.2026);
kod zostaje, na jednej maszynie działa jedna pula.

Szkic poniżej to pierwotny zamysł (pula z hasza identyfikatora rozmowy). W kodzie rozmowa zapamiętuje pulę,
na której pracowała — opis wykonanego rozwiązania stoi pod szkicem.

```
Run(queued, pula = hash(conversation_id) % liczba_pul)
        │
        ├── proces roboczy #1  (pule 0)   ── profil CLI #0 na dysku lokalnym
        ├── proces roboczy #2  (pule 1)   ── profil CLI #1
        └── proces roboczy #3  (pule 2)   ── profil CLI #2
                 │
                 └─ po zakończeniu przebiegu: migawka pliku sesji do magazynu obiektowego
                    przy zmianie puli (przeniesienie, awaria węzła): odtworzenie z migawki
```

- Kolumna `runs.pool` (albo wyliczenie z `conversation_id`) wchodzi do zapytania
  pobierającego zadanie (`worker.py`), obok istniejącego warunku wykluczającego
  równoległość w rozmowie (`worker.py`).
- Proces roboczy startuje z etykietą puli w konfiguracji.
- Zmiana liczby pul jest operacją planowaną (jak zmiana liczby partycji), nie
  automatyczną — dzięki temu nie ma cichego gubienia kontekstu.
- Migawka pliku sesji po każdym przebiegu daje odporność na utratę węzła; odtworzenie
  jest tańsze niż streszczenie i nie gubi szczegółów.

W kodzie od 11.10.2026 (`conversations.pula`, `nexus.migawki_sesji`): pulę rozmowy ustawia proces,
który podjął jej zadanie (`DANACO_NEXUS_1_POOL_WORKING`); zadanie czekające dłużej niż `DANACO_NEXUS_1_POOL_TAKEOVER_S`
przejmuje każda pula, a brak lokalnego zapisu sesji uzupełnia migawka z magazynu (`DANACO_NEXUS_1_SNAPSHOTS_SESSION`, domyślnie włączone przy magazynie S3, usuwane z rozmową i kontem). Zamiast liczby pul z `hash(conversation_id)` rozmowa zapamiętuje
pulę, na której pracowała — zmiana liczby maszyn nie przestawia rozmów.

Wariant prostszy, dopuszczalny jako etap pośredni: **współdzielony system plików** dla
`claude_profile_dir`, `files_dir`, `kod_dir` i katalogu stron. Zdejmuje problem od razu,
kosztem zależności od magazynu sieciowego i jego opóźnień. Rekomendacja: zacząć od
współdzielonego systemu plików dla katalogu danych, a powinowactwo wprowadzić, gdy
procesy robocze wyjdą poza jedną maszynę.

### 5.3 Procesy pomocnicze

| Proces | Zadanie | Powód wydzielenia |
|---|---|---|
| `notifier` | nasłuch `nexus:run-finished`, wysyłka Web Push | dziś działa w każdej replice API (`modules/push.py`) — przy wielu replikach powiadomienie poszłoby wielokrotnie |
| `indexer` | osadzenia i operacje na Qdrant | model osadzeń zajmuje pamięć w każdym procesie, który go dotknie (`knowledge.py`) |
| `media` | obróbka obrazów, tłumaczenia dokumentów | dziś w pamięci API (`creative/tasks.py`) |
| `porzadki` | usuwanie porzuconych plików roboczych, starych zdarzeń, wygasłych sesji | dziś brak w kodzie |

Stan (11.10.2026): w kodzie są wszystkie cztery — `proces_powiadomien` (`notifier`), `proces_indeksujacy`
(`indexer`), `proces_media` oraz `proces_porzadkow` (`porzadki`: zdarzenia przebiegów starsze niż 30 dni
poza kluczowymi, katalogi robocze po czasie zadania, osierocone pliki magazynu, migawki sesji bez rozmowy).
Proces mowy (`proces_mowy`) jest szóstym procesem pomocniczym.

Jeden aktywny `notifier` zapewnia dzierżawa w Valkey (klucz z terminem ważności,
odnawiany) albo blokada doradcza PostgreSQL — ten sam mechanizm, którego kod już używa
przy tworzeniu schematu (`db.py`).

---

## 6. Kolejka zadań

Kolejka zostaje w PostgreSQL. Uzasadnienie: zlecenie i wiadomość użytkownika powstają
w jednej transakcji (`conversations.py`), więc broker zewnętrzny wprowadziłby
rozbieżność, której dzisiaj nie ma. `FOR UPDATE SKIP LOCKED` (`worker.py`) obsługuje
wiele procesów roboczych bez dodatkowej usługi.

Co dochodzi:

| Zdolność | Realizacja | Ograniczenie, które usuwa |
|---|---|---|
| Priorytety | `runs.priorytet` (z trybu rozmowy i głosu, `kolejka_priorytety`), kolejność po „wirtualnym wieku” = czas utworzenia − priorytet × `kolejka_waga_priorytetu_s` (`worker.CLAIM_SQL`) — w kodzie | zadanie głosowe czekało za sześciogodzinnym badaniem, a badanie nie głodnieje |
| Pule sesji | `conversations.pula` w warunku wyboru (`pula_robocza` procesu, przejęcie po `pula_przejecie_s`) — w kodzie | powinowactwo z sekcji „Warstwa wykonawcza i powinowactwo sesji” |
| Ponowienia | `runs.proby`, `nastepna_proba_at`, `rodzaj_bledu`; ponowienie tylko dla błędów przejściowych (`agent/errors.py`), opóźnienie podwajane, wznowienie sesji CLI — w kodzie | dotąd każdy błąd kończył zadanie |
| Kolejka martwych zadań | `runs.martwe_at` po wyczerpaniu prób (status zostaje `failed`); `nexus-cli kolejka --ponow <id>` — w kodzie | błąd przejściowy bez dalszych prób wyglądał jak błąd użytkownika |
| Widoczność | `GET /api/w-progress/queue`, metryki `nexus_kolejka_*`, alarm zadań martwych, `nexus-cli kolejka` — w kodzie | dotąd tylko lista aktywnych (`modules/in_progress.py`) |
| Limit zadań na źródło | limit „zadania naraz” planu z Nexus Home, liczony w bazie na wspólnej ścieżce wiadomości (`api/conversations.py`), przez którą idą też zlecenia z modułu Agenci (`modules/agents.py`) — w kodzie | nic nie ograniczało liczby zadań w tle |
| Twardy limit podagentów | zliczanie zdarzeń `tool.started` z opisem agenta w przebiegu i przerwanie po przekroczeniu | dziś limit jest tylko prośbą w prompcie (`agent/prompt.py`) |

Zasada ponowień: ponawiamy wyłącznie błędy, które nie zużyły limitu konta. Błąd modelu,
przekroczenie limitu konta i anulowanie nie są ponawiane — inaczej system spala
subskrypcję. Klasyfikacja ma się opierać na wzorcach, które kod już rozpoznaje
(`runner.py`).

---

## 7. Magazyn plików

W wydaniu 1.0 pliki zostają na dysku lokalnym (`DiskFileStorage`); magazyn S3 i migracja plików są poza 1.0
(decyzja z 15.11.2026).

Architektura przewiduje, że pliki trafiają do magazynu obiektowego zgodnego z S3 (MinIO albo Garage,
uruchamiane tak jak reszta usług — w katalogu projektu, pod systemd, na pętli zwrotnej).

`FileStorage` w `storage.py` jest protokołem, a implementacje wybiera konfiguracja
(`DANACO_NEXUS_1_STORAGE_BACKEND`, fabryka `create_storage`) — w kodzie od 11.10.2026:

```
FileStorage (protokół)
├── save_stream / import_file    zapis strumienia z limitem i SHA-256, przeniesienie wyniku narzędzia
├── exists / read_bytes / fetch  odczyt; fetch daje ścieżkę lokalną (kopia w magazynie obiektowym)
├── temporary_path / replace_content   podmiana treści pliku (edycja w oknie)
├── delete / delete_key          usunięcie pliku z miniaturą; usunięcie obiektu po kluczu
├── read/write/delete_thumbnail, thumbnail_ids   miniatury w tym samym magazynie
└── list_keys / put_object / get_object          spis obiektów, migawki sesji CLI

  implementacje: DiskFileStorage (domyślna)  ·  S3FileStorage (storage_s3.py, boto3)
```

Polecenie `nexus-cli migracja-plikow` kopiuje pliki z dysku do kubełka z weryfikacją SHA-256 każdego
pliku (bez `--wykonaj` tylko liczy); pliki na dysku zostają do decyzji operatora.

Ustalenia:

1. `StoredFile.storage_path` (`db.py`) staje się **kluczem obiektu**, nie ścieżką.
   Dzisiejszy układ `xx/<uuid><rozszerzenie>` (`storage.py`) nadaje się bez zmian.
2. Narzędzia pracują na plikach lokalnie — pobranie do katalogu roboczego przebiegu
   i odesłanie wyniku, w miejscu, gdzie dziś jest `ToolContext.file`
   (`tools/base.py`) i `FileService.store_outputs` (`file_service.py`).
   Reszta kodu narzędzi nie wie o zmianie.
3. Miniatury (`api/files.py`) przechodzą do osobnego prefiksu w magazynie.
4. Pobieranie idzie przez API (kontrola dostępu), z możliwością adresów podpisanych dla
   dużych plików, gdy pomiar pokaże, że to konieczne.
5. Migracja: jednorazowy przebieg kopiujący istniejące pliki i weryfikujący SHA-256 —
   suma jest już zapisana przy zapisie (`storage.py`, `db.py`), więc weryfikacja
   nie wymaga niczego nowego.

Poza magazynem obiektowym zostaje to, co musi być systemem plików: profil CLI, projekty
modułu Kod i katalog roboczy narzędzi. Dla nich rozwiązaniem jest współdzielony system
plików albo powinowactwo z sekcji „Warstwa wykonawcza i powinowactwo sesji”.

---

## 8. Trwałość i schemat bazy

### 8.1 Migracje

`create_all` plus ręczne `ALTER TABLE … ADD COLUMN` (`db.py`) wystarczają do
dodawania kolumn i nie wystarczają do niczego więcej. Docelowo:

- wersjonowane migracje (Alembic) z rewizją zapisaną w bazie;
- migracja uruchamiana **jako osobny krok wdrożenia**, nie przy starcie procesu —
  dziś schemat tworzy zarówno API (`app.py`), jak i proces roboczy (`worker.py`);
- każda migracja odwracalna albo jawnie oznaczona jako nieodwracalna;
- zgodność wstecz na czas wdrożenia kroczącego: najpierw kolumna opcjonalna, potem
  wypełnienie, potem wymagalność (wzorzec „rozszerz–przenieś–zawęź”);
- mechanizm `COLUMNS` został usunięty: dawne wpisy są w rewizji początkowej
  (`nexus/migrations/versions`), a test pilnuje, że kolejne rewizje tylko dodają.

### 8.2 Nowe tabele

| Tabela | Rola | Zastępuje |
|---|---|---|
| `module_jobs` | zadania modułów twórczych: rodzaj, status, postęp, wynik, właściciel, czas | dawny rejestr w pamięci procesu API (usunięty) |
| `audit_log` | działanie, podmiot (sesja, urządzenie, aplikacja albo agent), przedmiot, wynik, czas, adres, `run_id` | w kodzie: `models/audit.py`, rewizja `0005` (wyzwalacz PostgreSQL odrzuca zmianę i usunięcie wpisów) |
| `device_tokens` — rozszerzenie | `expires_at`, `scope` (ostatnie użycie to dotychczasowe `last_used_at`) | w kodzie: `db.py`, rewizje `0005` i `0006` |
| `zgody` | rejestr zgód konta: rodzaj (`wizerunek`), wersja treści, `udzielona_at`, `wycofana_at`, źródło | w kodzie: `models/consents.py`, rewizja `0011`; usuwana z kontem |
| `runs` — rozszerzenie | `priority`, `pool`, `attempts`, `next_attempt_at` | sekcja „Kolejka zadań” |

### 8.3 Cykl życia danych

Dziś nic nie jest usuwane automatycznie poza plikami roboczymi przebiegu
(`runner.py`) i zakończonymi zadaniami modułów po 6 godzinach
(`creative/tasks.py`). Architektura przewiduje, że proces `porzadki` egzekwuje zasady:

| Dane | Zasada |
|---|---|
| `run_events` | pełna treść przez 30 dni, potem tylko zdarzenia kluczowe |
| `sessions` | usunięcie po wygaśnięciu (`db.py`) |
| pliki bez rozmowy | oznaczenie w metadanych po 90 dniach (`porzadki_bez_rozmowy_at`), bez usuwania — usunięcie wymagałoby potwierdzenia właściciela konta, a takiego mechanizmu nie ma; w kodzie: `oznacz_pliki_bez_rozmowy` |
| pliki robocze `dane/app/work` | usunięcie katalogów starszych niż limit czasu zadania |
| sesje CLI w profilu | migawka do magazynu, usunięcie lokalne po 30 dniach |
| kolekcje Qdrant | usunięcie wektorów plików nieistniejących w bazie — w kodzie: `usun_wektory_bez_pliku` |

---

## 9. Strumieniowanie i kanały czasu rzeczywistego

Model pozostaje: **PostgreSQL jest prawdą, Valkey tylko budzi** (`events.py`).
To dobry wybór i nie wymaga zmiany. Zmieniają się trzy rzeczy.

1. **Strumień przeżywa zmianę repliki.** Dziś wznowienie działa przez `Last-Event-ID`
   (`runs.py`) i to wystarcza, bo kursor jest kluczem w bazie. Warunek: brzeg nie
   może wymagać powinowactwa dla SSE — i nie wymaga, bo każda replika odczyta te same
   zdarzenia.
2. **WebSocket komputera dostaje rejestr rozproszony.** Dzierżawa gniazda w Valkey
   (`nexus:pc:lease:<device>` z identyfikatorem repliki i terminem) zastępuje słownik
   w pamięci (`modules/desktop.py`). Nowe połączenie unieważnia dzierżawę, a replika
   trzymająca stare gniazdo zamyka je po otrzymaniu sygnału. Kanały żądań i odpowiedzi
   już są rozproszone (`services/nexus-api/nexus/desktop.py`), więc zmiana dotyczy wyłącznie
   rejestru.
3. **Wsteczne ciśnienie.** Strumień pobiera do 500 zdarzeń naraz (`runs.py`). Docelowo
   dochodzi ograniczenie liczby równoległych strumieni na sesję oraz zwięzła forma
   zdarzeń postępu, żeby jedno bardzo aktywne zadanie nie dominowało ruchu.

---

## 10. Tożsamość, uprawnienia, audyt

### 10.1 Podmioty

```
                       ┌─────────────────────────────────────┐
                       │  Podmiot                            │
                       ├──────────────┬──────────────────────┤
  ciasteczko sesji ───▶│ administrator│ pełne uprawnienia    │
  Bearer nxd_…     ───▶│ urządzenie   │ zakres + termin      │
  Bearer nxi_…     ───▶│ integracja   │ zakres wąski, audyt  │
                       └──────────────┴──────────────────────┘
```

- **Administrator** — logowanie prowadzi Nexus Home (`auth.py`, `home/login.py`), więc drugi
  składnik uwierzytelniania (klucz dostępu albo kod jednorazowy) wprowadza Home, a Nexus przyjmuje
  już uwierzytelnioną sesję. Nexus nie ma własnego hasła, które mógłby wzmacniać drugim składnikiem.
  Wylogowanie jednokrotne z Home Nexus odbiera na `POST /api/auth/home/logout-backend` (back-channel
  logout z umowy kont): `logout_token` ES256 sprawdzany JWKS-em Home, `jti` przyjmowane raz, koniec sesji po `sid`
  albo wszystkich sesji konta po samym `sub`.
- **Urządzenie** — klucz ma `expires_at` i `scope` (stan w kodzie). Termin domyślnie 180 dni
  (`DANACO_NEXUS_1_KEY_DEVICES_VALIDITY_DAYS`), wygasły klucz dostaje 401 także w przekaźniku komputera
  (`modules/desktop.py`). Zakres odwzorowuje rodzaj urządzenia (`api/scopes.py`): `desktop` (czat,
  przekaźnik `pc_*`, urządzenia), `android` (czat, urządzenia), `rozszerzenie` (czat osadzonego panelu
  i konfiguracja — `modules/extension.py`), `inne` (czat, pliki, poczta, kalendarz, strony,
  badania). Klucz bez zakresu otwierającego ścieżkę dostaje 403; ścieżka spoza wykazu jest dla
  kluczy zamknięta. **Tryb ostrzegawczy:** klucze istniejące przed wprowadzeniem terminu i zakresu
  (`device_tokens.tryb_ostrzegawczy`, rewizja `0006`) przy `DANACO_NEXUS_1_KEYS_WARN=1` (domyślnie) przechodzą
  mimo przekroczenia terminu albo zakresu, a audyt zapisuje wpis `klucz_ostrzezenie`; po sprawdzeniu, że klienci
  mają ważne klucze, ustawia się `DANACO_NEXUS_1_KEYS_WARN=0` i te klucze podlegają regułom jak nowe. **Narzędzia
  agenta:** przebieg zlecony kluczem urządzenia (`runs.zakresy_klucza`, rewizja `0007`) dostaje wyłącznie narzędzia
  z zakresów tego klucza (`api/scopes.narzedzie_dozwolone`): klucz rozszerzenia nie ma w rozmowie poczty,
  kalendarza, stron ani przekaźnika `pc_*`.
- **Integracja** — nowy rodzaj podmiotu dla automatyzacji korzystających z
  `api.danaco-nexus.pl` (`platforma/caddy/danaco-nexus-aplikacja.caddy`), z wąskim zakresem
  i obowiązkowym audytem.

### 10.2 Autoryzacja

Zależność `require_session` (`auth.py`) uwierzytelnia sesję, token aplikacji albo klucz urządzenia,
a dla klucza sprawdza jeszcze zakres: wykaz przedrostków ścieżek API i zakresów leży w jednym pliku
(`api/scopes.py`), więc nowy moduł otwiera się dla urządzeń świadomym wpisem, a nie domyślnie.
Sesja przeglądarki zakresów nie ma. Agent uruchomiony kluczem rozszerzenia nie dostaje przez to
modułu Kod ani przekaźnika `pc_*` w API, ale narzędzia `pc_*` w jego rozmowie nadal wymagają zgody
użytkownika w oknie Nexus Desktop (ograniczenie narzędzi agenta do zakresu klucza nie jest zrobione).

### 10.3 Audyt

Do `audit_log` trafia każde działanie zmieniające stan poza rozmową: wydanie i cofnięcie
klucza (`modules/devices.py`, `devices.py`), zatwierdzenie wysyłki poczty
(`api/modules/mail.py`), usunięcie wydarzenia (`api/modules/calendar.py`),
zgoda na polecenie PowerShell (`tools/pc.py`), publikacja i cofnięcie publikacji
strony (`tools/pages.py`, `strony.py`), usunięcie rozmowy
(`conversations.py`), projektu (`modules/code.py`) oraz udzielenie i wycofanie zgody na wizerunek (`wizerunek.py`).

Wpis zawiera: czas, podmiot, rodzaj działania, przedmiot, wynik, adres źródłowy oraz
`run_id`, gdy działanie pochodzi od agenta. Dziennik jest tylko do dopisywania.

Stan w kodzie (`audyt.py`, `models/audit.py`): jedenaście działań ma wpis — `klucz_wydany`,
`klucz_cofniety`, `poczta_wyslana`, `wydarzenie_usuniete` (także po zatwierdzeniu prośby asystenta),
`powershell_wykonany`, `strona_opublikowana`, `strona_wycofana` (także narzędzie agenta),
`rozmowa_usunieta`, `projekt_usuniety`, `zgoda_wizerunek_udzielona` i `zgoda_wizerunek_wycofana`. Rozmowa incognito nie zostawia wpisu. Treść polecenia
PowerShell nie trafia do dziennika (może zawierać sekrety) — tylko opis dla użytkownika, długość
i to, czy była zgoda. Zapis nie przerywa opisywanego działania; wyjątek: cofnięcie klucza zapisuje wpis
w tej samej transakcji. Wpisów nie zmienia się (wyzwalacz PostgreSQL odrzuca każdy `UPDATE`) i nie usuwa, z jednym
wyjątkiem: **usunięcie konta usuwa natychmiast także wpisy dziennika tego konta**. Retencji
czasowej dziennika nie ma; decyzja otwarta o retencji i losie wpisów po usunięciu konta jest zamknięta tą decyzją
(rejestr czynności „dziennik audytowy”).

Wyjątek jest wąski i kontrolowany (rewizja `0008`, `audyt.usun_wpisy_konta`): funkcja wyzwalacza dopuszcza `DELETE`
wiersza tylko wtedy, gdy zmienna transakcji `nexus.usuwanie_konta` jest równa `owner_id` tego wiersza. Zmienną ustawia
jedna funkcja aplikacji, wołana z usuwania danych konta w tej samej transakcji co reszta danych, i zeruje ją zaraz po
usunięciu; wpisy innych kont i wpisy bez konta pozostają nietykalne. To ochrona przed błędem aplikacji, nie przed
posiadaczem prawa zapisu do bazy (ten może zmienić wyzwalacz) — dostęp do bazy ogranicza rola bazy. Po usunięciu
zostaje jeden wpis systemowy bez konta i bez danych osobowych, z liczbami usuniętych pozycji. Zdarzenia Home, które
uruchamiają usunięcie (`konto_usuniete`, `dane_ponad_plan_do_usuniecia`), opisuje
[`nexus-home-events-accounts.md`](../integrations/nexus-home-events-accounts.md).

### 10.4 Zgoda na wizerunek

Programy do twarzy (rozpoznawanie, porównywanie, awatary mówiące) przetwarzają dane biometryczne, czyli szczególną
kategorię danych. Podstawą jest wyraźna zgoda użytkownika (art. 9 ust. 2 lit. a RODO), wyrażana przy pierwszym użyciu.
Kod (`wizerunek.py`): `run_program` rozpoznaje takie programy po poleceniu, argumentach i ścieżkach plików i bez
aktualnej zgody odmawia komunikatem zaczynającym się od „Brak zgody na przetwarzanie wizerunku”; interfejs po tym
komunikacie otwiera okno zgody. Zgoda trafia do rejestru `zgody` (kto, kiedy, wersja treści); zmiana treści
(`WERSJA_TRESCI`) wymaga zgody od nowa. Wycofanie w Ustawieniach blokuje narzędzia i usuwa pliki oznaczone
`meta.wizerunek` (wzorce twarzy i wyniki programów do twarzy, dysk lub S3 i indeks); usunięcie konta kasuje rejestr zgód
razem z resztą danych. Udzielenie i wycofanie zostawiają wpis w `audit_log`.

### 10.5 Jeden asystent na użytkownika

Gdzie użytkownik jest, tam jest jego osobisty asystent: aplikacja Nexus, Nexus Mail (`/v1/assistant/*`, token Home,
zakres `nexus.assistant`) i Nexus One (API przeglądarki) rozmawiają z tym samym Nexusem. Przestrzeń wyznacza jedna
funkcja, `konta.przestrzen(settings, sub)`, wołana zarówno przy sesji aplikacji, jak i przy tokenie Bearer, więc rozmowy,
pliki, wiedza (Qdrant) i katalog sesji CLI (pamięć rozmów) są wspólne per `sub` konta Home. Klient wpływa wyłącznie
na `meta.zrodlo` rozmowy (rozróżnienie źródła w historii), nigdy na przestrzeń. Izolacja: każde zapytanie filtruje po
`owner_id`, a rozmowa innego użytkownika zwraca 404. Trasa `/v1/assistant/{task}` należy do usługi asystenta Nexus Mail, która woła API Nexusa tokenem Home osoby; jej
rozmowy zapisują się do wiedzy i pamięci konta jak rozmowy aplikacji Nexus (decyzja właściciela z 12.10.2026:
bez incognito dla poczty). Nexus nie wymusza incognito dla żadnego źródła: `incognito` ustawia tylko klient w
`POST /api/conversations` (domyślnie `false`), a `zrodlo` służy wyłącznie do oznaczenia rozmowy. Osobnej pamięci modelu per klient nie ma (automatyczna pamięć CLI
jest wyłączona celowo); ewentualna trwała pamięć asystenta byłaby dodana per `owner_id`, nie per klient. Testy:
`services/nexus-api/tests/test_common_space_assistant.py`. Umowę `/v1/assistant/*` (Nexus Mail, Nexus One) opisuje
[`nexus-one.md`](../integrations/nexus-one.md).

---

## 11. Zabezpieczenia wykonania narzędzi

Podstawa: brak powłoki, limit czasu, anulowanie, pliki po identyfikatorach (`tools/base.py`). Do niej
dochodzą trzy warstwy; stan każdej opisuje ostatnia kolumna.

| Warstwa | Środek | Ograniczenie, które usuwa | Stan w kodzie |
|---|---|---|---|
| Zasoby | każdy program zewnętrzny z `ToolContext.run_command` idzie przez `prlimit`: czas procesora (wielokrotność limitu czasu wywołania), największy zapisywany plik, liczba otwartych plików, opcjonalnie pamięć wirtualna; liczbę zadań ogranicza `TasksMax` jednostki | jedno wywołanie ImageMagick albo Real-ESRGAN mogło zająć cały procesor | limity na wywołanie włączone (`DANACO_NEXUS_1_TOOLS_*`); limit pamięci wirtualnej domyślnie wyłączony (modele ładowane przez `mmap` potrzebują dużej przestrzeni adresowej), pamięć całej jednostki ogranicza `MemoryMax` szablonu jednostki procesu roboczego |
| System plików | program widzi w `bwrap` łańcuch narzędzi i `/usr` tylko do odczytu, katalog roboczy przebiegu do zapisu oraz istniejące pliki z argumentów tylko do odczytu | narzędzia dziedziczą uprawnienia procesu serwera MCP | w kodzie, domyślnie włączona (`DANACO_NEXUS_1_TOOLS_ISOLATION`); bez działającego `bwrap` narzędzie nie uruchamia programu i zgłasza czytelny błąd (nie wyłącza izolacji po cichu), a kontrola `izolacja narzędzi` w `nexus-cli doctor` pokazuje ten stan; potwierdzenie działania na stagingu przed production opisuje [Eksploatacja: izolacja narzędzi](../../../runbooks/nexus/isolation-tools.md) |
| Sieć | w tej piaskownicy domyślnie pusta przestrzeń sieciowa (`DANACO_NEXUS_1_TOOLS_NETWORK=1` wpuszcza do sieci hosta); narzędzia sieciowe z listą docelowych hostów — nie zrobione | ochrona jest w warstwie adresów (`research/web.py`), nie w warstwie procesu | tylko wspólny przełącznik dla wszystkich narzędzi |

Izolacja plikowa dotyczy programów uruchamianych przez `run_command`; sam kod Pythona narzędzi (na przykład odczyt
pliku przez bibliotekę w procesie serwera MCP) nadal działa z uprawnieniami tego procesu — jego izolacja
wymagałaby uruchamiania całych narzędzi w osobnym procesie.

### 11.1 Szyfrowanie danych w spoczynku

**Decyzja właściciela z 12.10.2026: serwer nie ma szyfrowania dysku (LUKS, dm-crypt).** Dane leżą na macierzy `md` z systemem
plików ext4 bez warstwy dm-crypt i taki stan jest przyjęty; repozytorium nie zakłada wolumenu szyfrowanego, nie ma
kontroli „szyfrowanie dysku” w `nexus-cli doctor` ani ustawienia `DANACO_NEXUS_1_ENCRYPTION_DISK_REQUIRED` (usunięte razem
z decyzją). Skutek trzeba znać: odczyt zdjętego lub oddanego nośnika odsłania dane. Granicę przed kontem usług ani
rootem na działającym serwerze utrzymuje i tak izolacja kont ([Izolacja kont](../compliance/isolation-accounts.md)), nie
szyfrowanie dysku.

Szyfrowane aplikacyjnie są wyłącznie sekrety, które aplikacja sama przechowuje (token odświeżania Home w sesji).
Szyfrowanie poczty na życzenie osoby (ADR-0082) należy do Nexus Mail, nie do Nexusa.

Pozostałe zabezpieczenia narzędzi, jeszcze niewykonane:

- **tryb `code`**: dzisiejsze reguły blokujące polecenia sieciowe i podnoszące uprawnienia
  (`runner.py`) są „w dobrej wierze” (komentarz `runner.py`). Docelowo
  przebieg w trybie `code` działa w katalogu projektu z odciętą siecią, a git ma dostęp
  tylko przez wyznaczone polecenie;
- **limit wielkości wyniku**: dziś 60 000 znaków w narzędziu (`tools/base.py`)
  i limit tokenów wyjścia MCP (`runner.py`) — zostaje, uzupełniony o limit liczby
  plików wynikowych na wywołanie;
- **weryfikacja programów** przy starcie (`doctor.py`) staje się warunkiem gotowości
  procesu roboczego, nie tylko poleceniem diagnostycznym.

---

## 12. Obserwowalność

Trzy filary, każdy z konkretnym punktem zaczepienia w dzisiejszym kodzie.

### 12.1 Dzienniki

Format strukturalny JSON w miejscu dzisiejszego formatu tekstowego
(`logging_setup.py`), z polami stałymi: `czas`, `poziom`, `proces`, `moduł`,
`run_id`, `conversation_id`, `device_id`, `request_id` (w kodzie klucz nazywa się `modul`, bez
znaku diakrytycznego) oraz `trace_id` w aktywnym śladzie. Identyfikator żądania nadaje brzeg i
przekazuje nagłówkiem `X-Request-ID`; API dokłada go do kontekstu dziennika i zwraca w odpowiedzi.

### 12.2 Metryki

Punkt `GET /metrics` na osobnym porcie (nieosiągalny z zewnątrz, jak reszta usług).
Zestaw minimalny:

| Metryka | Źródło |
|---|---|
| głębokość kolejki, wiek najstarszego zadania | `runs` (`db.py`) |
| przebiegi w podziale na status i tryb | `runs.status`, `Conversation.meta["mode"]` (`runner.py`) |
| czas przebiegu, liczba tur, tokeny | `runs.usage` (`runner.py`) |
| wywołania narzędzi: liczba, czas, błędy | `tool_calls` (`db.py`) |
| otwarte strumienie SSE, rozłączenia | `api/runs.py` |
| stan przekaźnika komputera | hasz `nexus:pc:online` (`services/nexus-api/nexus/desktop.py`) |
| wykorzystanie limitów konta Claude | `Setting("claude.limity")` (`runner.py`) |
| dostępność usług pomocniczych | kontrole `doctor` (`doctor.py`) |

### 12.3 Ślady

OpenTelemetry z jednym identyfikatorem śladu na przebieg: żądanie HTTP prowadzi do wpis do kolejki
 prowadzi do podjęcie przez proces roboczy prowadzi do wywołania narzędzi prowadzi do zdarzenia. `run_id` jest naturalnym
kluczem korelacji, bo występuje w każdej warstwie (`db.py`, `db.py`, `db.py`,
`mcp_server.py`).

### 12.4 Poziomy usługi

| Wskaźnik | Cel |
|---|---|
| Dostępność API | 99,5% miesięcznie |
| Czas do pierwszego znaku odpowiedzi | poniżej 3 s dla trybu `chat` w 90% przypadków — pomiar: histogram `nexus_pierwszy_znak_sekundy{tryb}` |
| Zadania zakończone błędem wewnętrznym | poniżej 1% — pomiar: `nexus_przebiegi_zakonczone_total{status}` |
| Opóźnienie zdarzenia w strumieniu | poniżej 500 ms od zapisu w bazie — pomiar: histogram `nexus_opoznienie_zdarzenia_sekundy` |

---

## 13. Kopie zapasowe — poza zakresem

Właściciel nie zgodził się na kopie zapasowe (decyzja z 11.10.2026), więc architektura ich nie
zakłada: nie ma celów RPO i RTO, retencji ani testów odtworzenia. Skutek trzeba znać: awaria dysku
oznacza utratę danych, które nie leżą nigdzie indziej. Zmniejszają go wyłącznie mechanizmy
wymienione gdzie indziej — migracje odwracalne i wyłącznie dodające (sekcja „Migracje”), pliki zostające
na dysku do końca migracji do magazynu obiektowego (sekcja „Strumieniowanie i kanały czasu rzeczywistego”) i odtwarzalność wektorów przez
ponowne indeksowanie plików i bazy (`knowledge.py`). Rozdział zostaje na miejscu, żeby numeracja
kolejnych rozdziałów i odsyłacze do nich się nie zmieniły.

---

## 14. Strategia wdrożeń

### 14.1 Potok

```
commit ──► kontrole jakości ──► budowa artefaktów ──► wydanie ──► wdrożenie ──► kontrola
            ruff                interfejs (vite)      znacznik    migracja      zdrowie
            pytest              APK (podpisany)       wersji      API krocząco  dym
            tsc + vitest        instalator Windows                worker drain  wycofanie
            testy rozszerzenia  paczka rozszerzenia
```

Kontrole istnieją w repozytorium jako polecenia (`services/nexus-api/pyproject.toml`,
`apps/nexus-web/package.json`, `extension/e2e/run.sh`) i są spięte w jeden bieg przez
`tools/run-tests.sh full`; wydanie buduje `danaco-release build` (bramki: standard projektu i status weryfikacji commita `danaco/verification`). Automatycznego
wyzwalania tego biegu nie będzie (decyzja właściciela: testy najwyżej raz w całym procesie, bez
automatycznego uruchamiania) — kontrolę wywołuje człowiek przy wydaniu. Bieg może działać na tym samym serwerze — nie wymaga usługi
zewnętrznej.

### 14.2 Wdrożenie bez przerwy

| Składnik | Sposób |
|---|---|
| Migracja bazy | osobny krok przed wdrożeniem, zgodna wstecz |
| API | wdrożenie kroczące replika po replice, z kontrolą gotowości |
| Proces roboczy | `SIGTERM`, dokończenie bieżących przebiegów, start nowej wersji — mechanizm już jest (`worker.py`) |
| Interfejs | zasoby z sumą w nazwie są niezmienne (`app.py`, `app.py`); powiadomienie o nowej wersji obsługuje klient (`apps/nexus-web/src/pwa.ts`) |
| Klienci | wersja minimalna sprawdzana po stronie serwera — wzorzec istnieje dla rozszerzenia (`config.py`, `modules/extension.py`); do rozszerzenia na Desktop i Android |
| Wycofanie | poprzednia wersja pozostaje na dysku; wycofanie to przełączenie dowiązania i restart |

### 14.3 Środowiska

Minimum dwa: produkcyjne i próbne na tym samym serwerze, w osobnym katalogu, z osobnym
klastrem bazy i osobnym portem. Skrypt instalacyjny jest już sparametryzowany katalogiem
projektu (`deploy/instalacja.sh`), więc koszt jest niewielki, a zysk duży: migracje
i wdrożenia są ćwiczone, zanim dotkną danych właściciela.

---

## 15. Skalowanie poziome — plan zdolności

| Wymiar | Dziś | Etap 1 | Etap docelowy |
|---|---|---|---|
| Repliki API | 1 (proces API) | 2 na jednej maszynie | 3+ , możliwe na wielu maszynach |
| Procesy robocze | 1 proces × 24 przebiegi (`config.py`, na serwerze według liczby kont Claude) | 2 procesy | N procesów z pulami sesji |
| Równoległe przebiegi | 24 | według liczby kont Claude | ograniczone limitem konta Claude, nie kodem |
| Miejsce plików | dysk lokalny | dysk lokalny | magazyn obiektowy |
| Przepustowość strumieni | jedna pętla zdarzeń | dwie | liniowo z replikami |

Granicą górną nie jest kod, tylko **limit subskrypcji konta Claude** — system już go
odczytuje i pokazuje (`runner.py`, `modules/agents.py`). Dlatego
planowanie zdolności musi zaczynać się od tej wielkości, a nie od liczby rdzeni.

Skutki uboczne skalowania, które trzeba przewidzieć:

- więcej równoległych przebiegów to więcej równoległych procesów CLI i serwerów MCP —
  każdy z własnym połączeniem do bazy (`mcp_server.py`); pula połączeń PostgreSQL musi
  być policzona, a nie domyślna;
- narzędzia obrazowe i Real-ESRGAN liczą na procesorze (`agent/prompt.py`), więc
  wzrost równoległości przebiegów bez limitu zasobów pogorszy czas odpowiedzi czatu;
- indeksowanie w Qdrant konkuruje o pamięć z modelem osadzeń — stąd osobny proces
  `indexer` z sekcji „Warstwa wykonawcza i powinowactwo sesji”.

---

## 16. Decyzje i odrzucone warianty

| Decyzja | Wybór | Odrzucone | Uzasadnienie |
|---|---|---|---|
| Broker kolejki | PostgreSQL `SKIP LOCKED` | RabbitMQ, Redis Streams, Celery | zlecenie powstaje w jednej transakcji z wiadomością (`conversations.py`); broker rozbiłby atomowość i dołożył usługę do utrzymania |
| Magazyn plików | obiektowy zgodny z S3, samodzielnie hostowany | dysk lokalny, usługa zewnętrzna | dysk blokuje skalowanie; usługa zewnętrzna łamie zasadę „dane nie opuszczają serwera” (`knowledge.py`) |
| Kontekst rozmowy | sesja CLI + powinowactwo + migawka | streszczenie zamiast sesji | streszczenie już istnieje jako awaryjne (`runner.py`) i jest gorszej jakości — nie może być normą |
| Konteneryzacja | pozostajemy przy systemd, dodajemy odtwarzalność instalacji | Docker/Kubernetes | wdrożenie jest jednoserwerowe i świadomie bez Dockera (`deploy/instalacja.sh`); orkiestracja dołożyłaby warstwę bez odbiorcy |
| Migracje | Alembic | dalsze `create_all` + `ADD COLUMN` | dzisiejszy mechanizm nie obsługuje zmiany typu, usunięcia ani wycofania (`db.py`) |
| Metryki | Prometheus na porcie wewnętrznym | brak / tylko dzienniki | bez liczb nie da się planować zdolności ani wykryć regresji |
| Uwierzytelnianie klientów | klucze urządzeń z zakresem i terminem | wspólny klucz, klucz bezterminowy | dziś klucz jest bezterminowy i pełnozakresowy (`db.py`) |
| Wielodostępność | konta i plany prowadzi Nexus Home; Nexus rozdziela dane kont | własny system kont i planów w Nexusie | konto powstaje w Home przy rejestracji; Nexus tylko izoluje dane i audytuje działania |
| Klucz obiektu w magazynie | ścieżka z bazy (`storage_path`, `xx/<uuid>.<rozszerzenie>`) w obu implementacjach | osobny identyfikator obiektu, zmiana kolumny | przełączenie dysk i S3 jest konfiguracją, a migracja plików nie dotyka rekordów |
| Poświadczenia S3 | plik z kluczem (`ACCESS_KEY_ID=`, `SECRET_ACCESS_KEY=`, prawa 0600) wskazany `DANACO_NEXUS_1_S3_CREDENTIALS_FILE` | zmienne środowiska, klucz w pliku konfiguracji | sekrety nie trafiają do środowiska procesów ani do logów; usługi czytają plik z `$DANACO_NEXUS_1_SECRETS_DIR` |
| Pliki dla narzędzi z magazynu obiektowego | pobranie kopii do katalogu roboczego (`FileStorage.fetch`), sprzątanie razem z katalogiem | montowanie kubełka jako systemu plików | narzędzia zostają bez zmian (`FileRef.path`), a magazyn dyskowy oddaje sam plik bez kopiowania |
| Kolejność w kolejce | „wirtualny wiek” = czas utworzenia − priorytet × waga (`kolejka_waga_priorytetu_s`) | ścisły priorytet; osobne kolejki | zadanie głosowe wyprzedza badanie, a badanie nie głodnieje; jedno zapytanie `SKIP LOCKED` bez zmiany modelu kolejki |
| Ponowienia zadań | tylko błąd przejściowy (przeciążenie usługi, sieć, start CLI), z opóźnieniem podwajanym i wznowieniem tej samej sesji CLI; po wyczerpaniu `runs.martwe_at` | ponawianie każdego błędu; nowy status „martwe” | błąd modelu lub zlecenia ponowiony dałby ten sam wynik i kolejny koszt; osobny status zepsułby zdarzenia końcowe i klientów (`failed` zostaje) |
| Powinowactwo rozmowy | `conversations.pula` ustawiana przy podjęciu zadania; po `pula_przejecie_s` oczekiwania zadanie przejmuje każda pula | stałe przypisanie rozmowy do maszyny | utrata maszyny nie blokuje rozmów, a sesję CLI odtwarza migawka z magazynu (`migawki_sesji`) |
| Migawki sesji CLI | archiwum `sesje-cli/<konto>/<sesja>.tar.gz` w tym samym magazynie plików, zapis po każdym przebiegu, rozpakowanie z filtrem `data` | wspólny system plików profilu CLI | magazyn obiektowy już jest wspólny dla maszyn; filtr odrzuca ścieżki spoza katalogu sesji |
| Komunikacja z procesami mowy i indeksującym | gniazdo uniksowe w `RuntimeDirectory` jednostki (UMask 0007) | port TCP na pętli zwrotnej; kolejka w Valkey | dostęp tylko dla procesów Nexusa bez własnego uwierzytelniania; odpowiedź synchroniczna, której oczekuje API |
| Rejestr gniazd komputerów | klucz Valkey z dzierżawą 90 s odnawianą co 20 s i kanał ogłoszeń przejęcia | słownik w pamięci procesu | nowe połączenie w dowolnej replice zamyka stare (kod 4409), a upadek repliki zwalnia dzierżawę sam |
| Limit strumieni SSE | zbiór uporządkowany Valkey z dzierżawą miejsca (domyślnie 16 na konto); niedostępny Valkey nie odcina klientów | limit tylko w pamięci procesu | działa przy wielu replikach; to ochrona przed zajęciem API, nie granica bezpieczeństwa (ta należy do fali zabezpieczeń) |
| Pule połączeń PostgreSQL | rozmiar puli per rola procesu i budżet sumy (`nexus-cli baza-polaczenia`) porównywany z `max_connections` | domyślne wartości SQLAlchemy | serwery MCP każdego przebiegu mnożą połączenia; suma musi mieścić się w limicie przy pełnej równoległości |
| Powiadomienia Androida | UnifiedPush z szyfrowaniem Web Push (ta sama wysyłka co dla przeglądarek), klucz VAPID serwera zapisany w rejestracji | Firebase Cloud Messaging; Web Push w WebView | WebView Androida nie ma Push API, FCM wymaga usług Google i przesyła metadane przez Google; UnifiedPush działa z dystrybutorem wybranym przez użytkownika (na przykład ntfy), a serwer nie zmienia ani linijki wysyłki |
| Aktualizacja Nexus Desktop | `electron-updater`, dostawca „generic” na serwerze Nexusa; włączana tylko w kompilacji z nazwą wydawcy certyfikatu (`publisherName`) | własny mechanizm pobierania; ręczna instalacja; aktualizacja bez sprawdzania podpisu | biblioteka sprawdza sumę SHA-512 z `latest.yml` i — gdy zna wydawcę — podpis instalatora; bez podpisu sama suma z serwera nie wystarczy, więc mechanizm czeka na certyfikat |
| Wersje minimalne klientów | publiczny punkt `GET /api/clients/minimum-version`; poniżej minimum odpowiedź 200 z komunikatem | kod 426 albo 4xx dla starego klienta | klient pokazuje prośbę o aktualizację i nie traktuje jej jak awarii (kryterium 7.4) |
| Typy zdarzeń SSE | schemat JSON + generator typów (Python, TypeScript, Kotlin) i sprawdzenie w kontroli wydań | ręczne listy po obu stronach | `emit` odrzuca typ spoza schematu, a rozjazd serwera z klientami zatrzymuje kontrolę |

---

## 17. Kryteria odbioru architektury

| Kryterium | Sposób sprawdzenia |
|---|---|
| API jest bezstanowe | zabicie repliki w trakcie pracy nie przerywa zadania ani strumienia; druga replika obsługuje wznowienie po `Last-Event-ID` |
| Zadania przeżywają restart | restart API i procesu roboczego w trakcie pracy: żadne zadanie nie znika, zadania modułowe mają status w bazie |
| Powiadomienie wysyłane raz | przy dwóch replikach API jedno zakończone zadanie daje dokładnie jedno powiadomienie push |
| Kolejka ma priorytety i ponowienia | zadanie głosowe wyprzedza badanie; błąd przejściowy jest ponawiany, błąd modelu nie |
| Pliki w magazynie obiektowym | odczyt i zapis działa z dwóch maszyn; suma SHA-256 zgodna dla całego zbioru |
| Migracje wersjonowane | wdrożenie na pustej bazie i na bazie sprzed migracji kończy się tą samą rewizją; wycofanie działa |
| Obserwowalność | dla dowolnego zadania z ostatnich 30 dni da się pokazać ślad, metryki i dzienniki po `run_id` |
| Audyt | każde działanie z sekcji „Audyt” ma wpis w `audit_log` |
| Zabezpieczenia narzędzi | wywołanie narzędzia nie przekracza przydzielonych zasobów i nie widzi plików spoza katalogu roboczego |
| Wdrożenie bez przerwy | wydanie nowej wersji nie przerywa trwającego przebiegu ani otwartego strumienia |
| Klucze urządzeń | klucz ma termin, zakres i widoczne ostatnie użycie; wygasły klucz jest odrzucany |

---

*Koniec dokumentu. Architektura docelowa — Specyfikacja docelowa, wersja 1.0, 2026-09-20.*

---
*Danaco Nexus — Personal AI Workspace · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone.*
*Warunki korzystania: plik LICENSE. Kontakt: support@danaco-nexus.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
