<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           services/nexus-api/nexus/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# Pakiet nexus

## Cel

Kod usługi Nexusa: API, agent, moduły pracy, portal produktu, płatności i integracje.

## Kto korzysta

Usługi `danaco-nexus-api` i `danaco-nexus-worker`, zespół Nexusa.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `agent/` | Agent: instrukcja systemowa i pętla rozmowy z Claude | zespół (git) | tak |
| `api/` | API HTTP (FastAPI) | zespół (git) | tak |
| `demo/` | Pliki przykładowe zadań (``przyklady``): skany, nagrania i notatki dla pomiaru koszyka zadań wzorcowych | zespół (git) | tak |
| `home/` | Konta Nexus Home: logowanie OIDC, sesje Nexusa na tożsamości z Home, rozliczenie pracy przez API Home | zespół (git) | tak |
| `checks/` | Kontrole diagnostyki (``nexus-cli doctor``) zapisane w osobnych modułach tego pakietu | zespół (git) | tak |
| `funnel/` | Pomiar lejka sprzedażowego po stronie serwera (pierwszy etap planu lejka) | zespół (git) | tak |
| `models/` | Tabele modułów (Cloud, Research, Poczta, Kod…) | zespół (git) | tak |
| `nexus_one/` | Wsparcie aplikacji Nexus One po stronie Nexusa: hasła WebDAV urządzeń, zasady profilu przeglądarki i katalog zasad organizacji | zespół (git) | tak |
| `families_organizations/` | Rodziny (rodzice, dzieci, zasady dziecka) i organizacje (administratorzy, członkowie, zasady Chromium), zaproszenia kodem i dziennik zmian; punkty dla panelu Home: `api/modules/families_organizations_internal.py` | zespół (git) | tak |
| `ocr/` | Moduł OCR: przygotowanie obrazu, rozpoznawanie Tesseract, warstwa tekstowa PDF | zespół (git) | tak |
| `payments/` | Kredyty i limity planu w Nexusie: cennik pracy, pułapy zadań i limity, które Nexus egzekwuje | zespół (git) | tak |
| `portal/` | Portal produktowy danaco-nexus.pl: treści (CMS na własnej bazie), konta klientów i kanały SEO | zespół (git) | tak |
| `research/` | Research i Baza wiedzy: pobieranie stron, wyszukiwarki prac naukowych, zapis źródeł | zespół (git) | tak |
| `mailboxes/` | Skrzynki w domenie Nexusa (``nexus.mail.pl``) założone wcześniej przez Nexusa (hasła aplikacji, eksport, usuwanie, uzgodnienie z serwerem Stalwart); Nexus nie zakłada nowych — skrzynkę ma konto Nexus Home | zespół (git) | tak |
| `tools/` | Narzędzia agenta. Import modułów rejestruje narzędzia w rejestrze | zespół (git) | tak |
| `creative/` | Logika modułów twórczych: strony WWW, obróbka obrazów, tłumaczenia, zadania w tle | zespół (git) | tak |
| `__init__.py` | znacznik pakietu Pythona | zespół (git) | tak |
| `libraries_server.py` | Biblioteki materiałów serwera w instrukcji agenta: szablony, bloki, ikony, kroje, style, 3D, ruch | zespół (git) | tak |
| `calendar.py` | Kalendarz: CalDAV chmury osobistej (Nextcloud) – kalendarze, wydarzenia, zmiany | zespół (git) | tak |
| `cloud_accounts.py` | Własne konta Nextcloud dla kont klientów, których plan obejmuje synchronizację | zespół (git) | tak |
| `cli.py` | Polecenia administracyjne: ``python -m nexus.cli doctor``, ``materialy-portalu``, | zespół (git) | tak |
| `cloud_service.py` | Chmura osobista dla modułu Cloud: asynchroniczny klient Nextcloud (WebDAV i OCS) | zespół (git) | tak |
| `config.py` | Konfiguracja aplikacji odczytywana ze zmiennych środowiskowych ``NEXUS_*`` | zespół (git) | tak |
| `db.py` | Model danych i dostęp do bazy PostgreSQL (SQLAlchemy, asyncio) | zespół (git) | tak |
| `doctor.py` | Diagnostyka środowiska: baza, usługi pomocnicze, programy narzędziowe, Claude Code CLI | zespół (git) | tak |
| `annotations.py` | Wiadomości dopisane w trakcie pracy agenta („dopiski”) | zespół (git) | tak |
| `events.py` | Powiadomienia o nowych zdarzeniach zadań przez Redis (Valkey) | zespół (git) | tak |
| `file_service.py` | Dostęp narzędzi do plików: odczyt po identyfikatorze i rejestracja wyników | zespół (git) | tak |
| `incognito.py` | Rozmowy incognito: co je omija, kiedy znikają i jak są kasowane | zespół (git) | tak |
| `indeksy.py` | Uzgadnianie indeksów schematu z bazą — poza startem API i procesu roboczego | zespół (git) | tak |
| `knowledge.py` | Baza wiedzy: indeksowanie treści dokumentów w Qdrant i wyszukiwanie semantyczne | zespół (git) | tak |
| `queue_tasks.py` | Kolejka zadań agenta: priorytety, ponowienia, zadania martwe, widok kolejki, pozycja zadania | zespół (git) | tak |
| `logging_setup.py` | Konfiguracja dziennika zdarzeń: konsola (journald) i plik z rotacją — bez pełnych adresów e-mail | zespół (git) | tak |
| `mail.py` | Poczta e-mail: IMAP (odczyt, wyszukiwanie, szkice) i SMTP (wysyłanie) | zespół (git) | tak |
| `mcp_server.py` | Serwer MCP (stdio) udostępniający narzędzia Nexusa sesji Claude Code CLI | zespół (git) | tak |
| `code_cli_profile.py` | Polecenie klienta brokera Code CLI dla profili ``nexus/*`` szybkiego pytania, tłumacza i kontroli kont | zespół (git) | tak |
| `code_cli_broker.py` | Broker Code CLI: serwer jednostki ``danaco-nexus-code-cli`` (launcher ``--profile``) i klient wywoływany przez aplikację | zespół (git) | tak |
| `model_short.py` | Jednorazowe pytanie do modelu, bez narzędzi i bez zapisu sesji (Claude Code CLI) | zespół (git) | tak |
| `pending.py` | Działania czekające na zatwierdzenie użytkownika (wysłanie e-maila, usunięcie wydarzenia) | zespół (git) | tak |
| `provenance.py` | Oznaczanie treści generowanych: znacznik IPTC ``DigitalSourceType`` w wynikach programów | zespół (git) | tak |
| `wizerunek.py` | Zgoda na przetwarzanie wizerunku: rozpoznanie programów twarzy, rejestr zgód, wycofanie z usunięciem danych biometrycznych | zespół (git) | tak |
| `programs_server.py` | Programy serwera a agent: katalog ``$DANACO_NEXUS_1_PROGRAMS_DIR`` i droga do każdego programu | zespół (git) | tak |
| `pulpit.py` | Przekaźnik narzędzi ``pc_*`` między agentem a komputerem z Nexus Desktop | zespół (git) | tak |
| `push_service.py` | Powiadomienia Web Push o zakończonych zadaniach | zespół (git) | tak |
| `paths_programs.py` | Ścieżki programów serwera | zespół (git) | tak |
| `storage.py` | Magazyn plików: protokół, implementacja dyskowa i wybór implementacji z konfiguracji | zespół (git) | tak |
| `indexer_client.py` | Klient procesu indeksującego: operacje bazy wiedzy przez gniazdo uniksowe | zespół (git) | tak |
| `klienci.py` | Wersje minimalne klientów (Desktop, Android, rozszerzenie) i porównanie wersji | zespół (git) | tak |
| `limit_streams.py` | Limit równoległych strumieni SSE na konto, wspólny dla replik (Valkey z dzierżawą) | zespół (git) | tak |
| `snapshots_session.py` | Migawki zapisów sesji CLI w magazynie plików: zapis, odtworzenie, sprzątanie | zespół (git) | tak |
| `migration_files.py` | Przeniesienie plików z dysku do S3 z weryfikacją SHA-256 (`nexus-cli migracja-plikow`) | zespół (git) | tak |
| `speech_client.py` | Klient procesu mowy: rozpoznawanie i synteza przez gniazdo uniksowe | zespół (git) | tak |
| `process_indexing.py` | Proces indeksujący: osadzenia i operacje Qdrant bazy wiedzy poza innymi procesami | zespół (git) | tak |
| `process_speech.py` | Proces mowy: rozpoznawanie (faster-whisper) i synteza (Piper, Google) poza API | zespół (git) | tak |
| `process_cleanup.py` | Proces porządków: stare zdarzenia przebiegów, katalogi robocze, osierocone pliki | zespół (git) | tak |
| `pool_connections.py` | Pule połączeń PostgreSQL per rola procesu i budżet sumy połączeń | zespół (git) | tak |
| `storage_s3.py` | Magazyn plików w usłudze zgodnej z S3 (boto3) | zespół (git) | tak |
| `services_socket.py` | Wspólne elementy usług wewnętrznych na gniazdach uniksowych (klient, uruchomienie) | zespół (git) | tak |
| `deletion_accounts.py` | Usunięcie danych konta w Nexusie: rozmowy, pliki, baza wiedzy, strony, projekty, chmura | zespół (git) | tak |
| `voice.py` | Rozmowa głosowa: rozpoznawanie mowy (faster-whisper) i synteza mowy (Piper) | zespół (git) | tak |
| `voice_google.py` | Mowa przez Google Cloud: synteza (Text-to-Speech, głosy Chirp 3 HD) i rozpoznawanie (Speech-to-Text) | zespół (git) | tak |
| `worker.py` | Proces roboczy: pobiera zadania z kolejki PostgreSQL i wykonuje przebiegi agenta | zespół (git) | tak |
| `events_sse.py` | Typy zdarzeń strumienia zadania (wygenerowane ze schematu `narzedzia/zdarzenia-sse`) | zespół (git) | tak |
| `selection.py` | Zaznaczenie obiektu myszką przez człowieka: prośba agenta i odpowiedź z okna rozmowy | zespół (git) | tak |
| `alerts.py` | alarmy progowe: reguły nad stanem systemu i kod wyjścia dla `OnFailure=` | zespół (git) | tak |
| `audyt.py` | zapis do dziennika audytowego (`audit_log`) i kontrolowane usunięcie wpisów konta | zespół (git) | tak |
| `lease.py` | dzierżawa procesu: z kilku instancji pracuje jedna | zespół (git) | tak |
| `counter_attempts.py` | licznik nieudanych prób w Valkey wspólny dla replik | zespół (git) | tak |
| `limit_tasks.py` | ograniczenie częstości żądań API wspólne dla replik (Valkey) | zespół (git) | tak |
| `metrics.py` | metryki Prometheus procesu i punkt `/metrics` | zespół (git) | tak |
| `migrations/` | migracje schematu bazy (Alembic): rewizje i kontrola aktualności | zespół (git) | tak |
| `process_media.py` | proces `media`: zadania modułów twórczych poza API | zespół (git) | tak |
| `process_notifications.py` | proces powiadomień: nasłuch zakończonych zadań i wysyłka Web Push | zespół (git) | tak |
| `slady.py` | ślady OpenTelemetry: jeden ślad na przebieg | zespół (git) | tak |
| `layout.py` | układ katalogów etapów Nexusa na serwerze | zespół (git) | tak |

## Sprzątanie

Zmiany wyłącznie commitem w tym repozytorium; zbędny plik usuwa się `git rm` i wpisem w tym wykazie. Plików roboczych, kopii i wyników uruchomień tu się nie zostawia.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
