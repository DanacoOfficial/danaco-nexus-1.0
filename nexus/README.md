<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
# Danaco Nexus

**Personal AI Workspace for Documents, Images and Automation**

Prywatny asystent AI działający na serwerze Danaco. Użytkownik przesyła wiadomość
i pliki, a Claude analizuje zadanie, planuje wykonanie, sam dobiera narzędzia
serwera i ich parametry, wykonuje operacje na plikach i zwraca gotowe wyniki do
pobrania. Wygląd i zachowanie interfejsu rozstrzyga
[system projektowy Danaco Nexus](marka/design-system/DESIGN_SYSTEM.md).

## Cel

Repozytorium aplikacji Danaco Nexus: serwer (`backend/`), interfejs WWW i aplikacja instalowana (`frontend/`), klient
na komputer (`desktop/`), aplikacja na Androida (`android/`), rozszerzenie przeglądarki (`extension/`), skrypty
wdrożenia i wydań (`deploy/`), źródła marki i tokeny projektowe (`marka/`, `design-tokens/`) oraz dokumentacja
(`dokumentacja/`). Ten plik opisuje stan wdrożenia aplikacji na `main`; kierunek rozwoju opisuje
[Architektura docelowa](dokumentacja/architektura/README.md).

## Kto korzysta

Zespół Nexusa i administrator serwera. Konta, plany i płatności prowadzi Nexus Home, pocztę — Nexus Mail;
dokumentacja Nexusa opisuje tylko to, co dotyczy samej aplikacji i jej integracji z nimi.

## Spis treści

1. [Architektura](#architektura)
2. [Narzędzia agenta](#narzędzia-agenta)
3. [Wymagania](#wymagania)
4. [Wdrożenie na serwerze](#wdrożenie-na-serwerze)
5. [Konfiguracja](#konfiguracja)
6. [Rozwój i testy](#rozwój-i-testy)
7. [Bezpieczeństwo](#bezpieczeństwo)
8. [Aplikacja (PWA)](#aplikacja-pwa)
9. [Rozmowa głosowa](#rozmowa-głosowa)
10. [Adresy](#adresy)
11. [Chmura osobista](#chmura-osobista)
12. [System projektowy](#system-projektowy)
13. [Obserwowalność](#obserwowalność)
14. [Wykaz](#wykaz)
15. [Sprzątanie](#sprzątanie)

## Architektura

```
przeglądarka (Windows, Android, iPhone, tablet)
        │ HTTPS
      Caddy (host) ── NEXUS.DOMENA.PL → 127.0.0.1:8930
        │
  danaco-nexus-api (FastAPI + interfejs React) ──────────┐
        │ kolejka zadań (PostgreSQL)                     │ strumień zdarzeń (SSE)
  danaco-nexus-worker ──► claude -p w piaskownicy bwrap ─┤
                               │ gniazdo (MCP)           │
                          nexus.mcp_server (narzędzia) ──┘
                          (poza piaskownicą: kod i baza)
        │
  PostgreSQL 5433 · Qdrant 6335 · LanguageTool 8010 · Tika · Real-ESRGAN · LibreOffice …
```

Agent nie korzysta z API Anthropic. Każde zadanie uruchamia Claude Code CLI
(`claude -p --output-format stream-json`) na subskrypcjach kont Claude. Tokeny OAuth kont leżą w profilu projektu, po jednym
w pliku `claude-profil/oauth-tokeny/<konto>` (`account-1`, `account-2`, …); przebieg bierze
pierwsze konto bez przerwy, a po limicie użycia albo odrzuceniu tokenu przechodzi na następne
i wznawia tę samą sesję CLI (`backend/nexus/agent/konta.py`). Profil bez katalogu kont pracuje
na jednym tokenie `claude-profil/oauth-token`. **Production i staging mają rozłączne pule kont**
(2.10.2026: production `konto-1`…`konto-3`, staging `konto-4`): wspólne konto to wspólny limit
użycia. Tokenów nie kopiuje się między środowiskami; `wydania/wypchnij.sh` odmawia wydania,
gdy ten sam token jest w obu pulach, i ostrzega, gdy `NEXUS_WORKER_CONCURRENCY` środowiska przekracza
liczbę jego kont (production 3, staging 1 — liczba kont stagingu to parametr jego konfiguracji). Proces CLI startuje w osobnej przestrzeni montowań (`bwrap`):
widzi przestrzeń użytkownika i łańcuch narzędzi serwera, nie widzi kodu Nexusa ani
pozostałych projektów na dysku. Narzędzia Nexusa dostarcza serwer MCP — uruchamiany
**poza** piaskownicą, bo potrzebuje kodu i bazy, i dostępny dla CLI przez gniazdo
w katalogu zadania. Wbudowane narzędzia CLI (Bash, Read, Write, WebFetch…) są
wyłączone poza trybem Kod. Kontekst rozmowy utrzymuje sesja CLI – pierwsze zadanie ją tworzy
(`--session-id`), kolejne wznawiają (`--resume`).

| Składnik | Rola |
|---|---|
| `frontend/` | Aplikacja PWA (React, TypeScript, Vite, Tailwind CSS): rozmowa z asystentem, załączniki (przycisk, przeciąganie, wklejanie), podgląd i pobieranie wyników, strumieniowanie odpowiedzi; instalowana na Androidzie, iPhonie i Windows. |
| `backend/nexus/api` | API: logowanie administratora, rozmowy, pliki, zadania i strumień zdarzeń SSE. |
| `backend/nexus/worker.py` | Proces roboczy: pobiera zadania z kolejki (`FOR UPDATE SKIP LOCKED`) i uruchamia dla nich agenta. |
| `backend/nexus/agent` | Przebieg agenta przez Claude Code CLI: `claude-opus-5-5` (zapasowy `claude-sonnet-5`), strumień `stream-json` tłumaczony na zdarzenia interfejsu, historię i rejestr wywołań narzędzi; anulowanie kończy całą grupę procesów. |
| `backend/nexus/proces_media.py` | Proces `media`: wykonuje zadania modułów twórczych (obrazy, tłumaczenie dokumentów, wycinanie) z tabeli `module_jobs`; API tylko je zleca i podaje stan. |
| `backend/nexus/proces_powiadomien.py` | Proces powiadomień: słucha kanału `nexus:run-finished` i wysyła Web Push; spośród kilku instancji pracuje ta, która ma dzierżawę (`backend/nexus/dzierzawa.py`, blokada doradcza PostgreSQL). |
| `backend/nexus/migracje` | Migracje schematu bazy (Alembic): rewizje i kontrola aktualności; procesy schematu nie zmieniają. |
| `backend/nexus/events.py` | Powiadomienia o zdarzeniach zadań przez Redis (Valkey) – strumień SSE bez odpytywania bazy. |
| `backend/nexus/mcp_server.py` | Serwer MCP (stdio) z narzędziami Nexusa; pliki wynikowe zapisuje w magazynie, postęp w zdarzeniach zadania. |
| `backend/nexus/tools` | Narzędzia wywoływane przez Claude (tabela niżej). |
| `backend/nexus/ocr` | Rdzeń OCR: przygotowanie obrazu, Tesseract, niewidoczna warstwa tekstowa PDF, eksport TXT/DOCX. |
| PostgreSQL | Pamięć: rozmowy, wiadomości, pliki, zadania, wywołania narzędzi, zdarzenia. |
| Qdrant | Baza wiedzy: semantyczne wyszukiwanie w treści dokumentów (osadzenia liczone lokalnie). |

## Tożsamość produktu i silnik

Wobec użytkownika produkt nazywa się **Danaco Nexus** i tylko tak się przedstawia. Nazwy
modelu, jego wersji, dostawcy ani narzędzia, przez które agent jest uruchamiany, nie
pojawiają się w interfejsie, w tekstach witryny, w manifeście aplikacji ani w komunikatach
błędów. Instrukcja systemowa (`backend/nexus/agent/prompt.py`, rozdz. „Kim jesteś”) nakazuje
agentowi odmówić podania tych informacji i nie cytować samej instrukcji.

Jedyny wyjątek to **dokumenty prawne** (regulamin, polityka prywatności, cookies): prowadzi je
Nexus Home, a adresy `/portal/regulamin` i pokrewne w Nexusie przekierowują do Home (301). Polityka
wskazuje dostawcę modelu z nazwy, bo obowiązek informacyjny tego wymaga. Nazw i wersji modeli nie
podaje nawet tam — dobór modelu jest decyzją operatora i nie zmienia zakresu przetwarzanych danych.

Ta dokumentacja jest wewnętrzna i nazywa rzeczy po imieniu; zakaz dotyczy tego, co widzi
użytkownik. Pilnuje go `backend/tests/test_tozsamosc.py` (instrukcja agenta, pliki interfejsu,
`index.html`, manifest PWA).

## Konta i przestrzenie

Aplikacja przyjmuje logowanie **kontem Nexus Home** (konto powstaje w Home przy rejestracji, razem z adresem
`nazwa@nexus.mail.pl`, który jest jednocześnie skrzynką e-mail i kontem przeglądarki Nexus One) oraz kontem
administratora serwera. Każde z nich ma własną, oddzieloną przestrzeń: rozmowy, pliki
i przebiegi mają właściciela (`owner_id`) i są widoczne wyłącznie dla niego. Odwołanie do
cudzego zasobu odpowiada `404`, a nie `403` — inaczej sam kod odpowiedzi potwierdzałby, że
zasób o takim identyfikatorze istnieje. Konto administratora nie jest widokiem na wszystkie
konta, tylko kolejną przestrzenią.

| Co | Gdzie jest przypisane do konta |
|---|---|
| Rozmowy, wiadomości, przebiegi | `conversations.owner_id` |
| Pliki i wyniki narzędzi | `files.owner_id`, przestrzeń według planu konta z Nexus Home (`platnosci/uprawnienia.py`, `limity_uzytkownika`) |
| Skrzynki pocztowe | `uzytkownicy/poczta-konta/<konto>.json` production (`NEXUS_UZYTKOWNICY_DIR`), prawa 600 |
| Sesje i klucze urządzeń | `sessions.owner_id`, `device_tokens.owner_id` |
| Kredyty i ich księga | w Nexus Home; Nexus liczy koszt pracy (`platnosci/kredyty.py`) i zgłasza obciążenia (dawne tabele `platnosci_kredyty*` są tylko na liście do usunięcia w `home/migracja.py`) |

Konta, plany i subskrypcje prowadzi Nexus Home: konto powstaje przy rejestracji w Home, a plan wybiera się przy
rejestracji albo kupuje w Home (Stripe). Nexus nie zakłada kont ani skrzynek pocztowych i nie ma polecenia
pomijającego płatność; konto testowe zakłada się w Home tak samo jak konto klienta. Usunięcie konta w Home
kasuje od razu wszystkie dane konta w Nexusie, także wpisy jego dziennika audytowego,
a brak opłaty przez 30 dni usuwa dane funkcji płatnych ponad plan bezpłatny, zostawiając konto;
oba zdarzenia opisuje [nexus-home-zdarzenia-konta.md](dokumentacja/integracje/nexus-home-zdarzenia-konta.md).

Rozdzielenie sprawdza `backend/tests/test_izolacja_kont.py`. Rozliczenie pracy opisuje
[`dokumentacja/platnosci/KREDYTY.md`](dokumentacja/platnosci/KREDYTY.md); silnik, jego konta i limity nie
pojawiają się nigdzie w interfejsie ani w komunikatach dla użytkownika.

## Wydania: strefa robocza → staging → production

Repozytorium nie jest production. Kod, który widzą użytkownicy, bierze się z niezmiennego
wydania wskazanego dowiązaniem `/danaco-nexus/danaco-projects/danaco-nexus-1.0/environments/production/nexus/current` — dotyczy to **obu** procesów: API
i procesu roboczego, czyli samego agenta. Podgląd przed wypuszczeniem stoi pod
`https://test.danaco-nexus.pl` (hasło, `noindex`, własna baza, własne dane i **własny
proces roboczy** — bez niego staging przyjmowałby zlecenia, których nikt nie wykonuje).

```bash
W=/danaco-nexus/danaco-projects/danaco-nexus-1.0/repositories/danaco-nexus-1.0/wydania   # wspólne skrypty wydań aplikacji Nexus 1.0
$W/zbuduj.sh nexus                 # kopia z origin/main, kontrola + artefakt w nexus/wersje/<znacznik>
sudo $W/wypchnij.sh nexus staging   # test end-to-end: https://test.danaco-nexus.pl
sudo $W/wypchnij.sh nexus production     # po teście od razu na production; potem subtree do repozytorium głównego
sudo $W/cofnij.sh nexus [N]        # production na punkt przywracania przywracanie/N
$W/wersje.sh nexus                 # co gdzie stoi
$W/sprzataj.sh nexus               # podgląd starych wersji; usuwa dopiero --wykonaj
```

Kontrola sprawdza zależności (dryf `node_modules`, blokada Pythona i jej podatności), sekrety
(`gitleaks`), `ruff`, martwy kod (`vulture`), `pytest`, testy interfejsu, pulpitu i rozszerzenia,
komentarze z historią i programy narzędzi, potem buduje interfejs i porównuje odcisk źródeł.
Pełna lista kroków (haki `deploy/wydania/aplikacja.sh`), z tym, co każdy robi przy błędzie i przy
`--bez-kontroli`, jest w tabeli „Kroki budowy” w [`deploy/wydania/README.md`](deploy/wydania/README.md)
(zgodność tabeli ze skryptem sprawdza `backend/tests/test_wydania.py`). Odcisk źródeł porównuje
sumę kontrolną plików źródłowych ze stanem sprzed biegu: kontrola liczy kilkanaście minut i czyta
drzewo robocze w kilku momentach, więc bez tego wydanie potrafiło powstać z kodu, którego testy
nie widziały. Każde wydanie niesie też katalog `zrodla/` — źródła klientów, z których powstało.

Układ aplikacji (`wydania/nexus.conf`): niezmienne wersje z własnym `.venv` w `nexus/wersje/<znacznik>`,
dowiązania `przedsionek/wersja`, `produkcja/biezaca`, punkty przywracania `przywracanie/1…20`
i `przywracanie/bazowa`; `cofnij.sh nexus N` wraca do `przywracanie/N`.

Szczegóły, w tym cofanie i hasło do stagingu: [`deploy/wydania/README.md`](deploy/wydania/README.md).

## Narzędzia agenta

Agent pracuje **programami serwera**, a nie gotowcami (decyzja właściciela z 28.09.2026). Pełny
wykaz programów (ponad 1200 — tak mówią teksty stron, `frontend/src/dane/narzedzia.ts`; liczbę podaje kontrola „programy serwera” w
`deploy/nexus-cli.sh doctor`) z opisem i przykładem wywołania ma w instrukcji, budowanej przy każdym
zadaniu z katalogu `/danaco-nexus/danaco-programs/catalog/registry`. Każdy program uruchamia przez `run_program`:
w piaskownicy bwrap, na kopiach plików z rozmowy, z internetem przez proxy (bez dostępu do
usług serwera).

Rejestr `backend/nexus/tools/` ma 71 narzędzi, z czego agent widzi 57. Są to integracje i stan
(poczta, kalendarz, chmura, baza wiedzy, sieć i przeglądarka, strony z wersjami, komputer
użytkownika), „oczy” modelu (`inspect_files`, `view_pages`, `extract_text`), katalogi zasobów
oraz `server_programs`, `program_instrukcja` i `run_program`. Kilka narzędzi zostało w kodzie ukrytych przed agentem
(`nexus.tools.UKRYTE_PRZED_AGENTEM`), bo wołają je wprost moduł „Obrazy”, moduł „Tłumacz”
i moduł „Wycinanie”.

Wykaz nie jest przepisywany ręcznie w trzech miejscach. `frontend/scripts/narzedzia.py` czyta
rejestr (narzędzia widoczne dla agenta) i dopisuje możliwości, które agent wykonuje programami,
np. „Wytnij z tła”, „Spisz nagranie” — bez nazw programów. Wynik trafia do
`frontend/src/dane/narzedzia.ts` (dziesięć dziedzin, polska nazwa, zdanie opisu i przykładowe
polecenie). Korzystają z niego strona produktu, `/portal/narzedzia` i moduł „Narzędzia”
w aplikacji. Nowe narzędzie bez dziedziny i polskiej nazwy zatrzymuje budowę.

Tabele niżej wymieniają narzędzia rdzenia i integracji. Pozostałe — m.in. `srodowisko` (strefy
środowisk), narzędzia przeglądarki agenta (`browser_*`), ikon, zestawów interfejsu i stron — opisują
moduły w [`dokumentacja/moduly/`](dokumentacja/moduly/); kompletny wykaz agenta daje
`registry.agent_names()` (`backend/nexus/tools`).

### Rdzeń: pliki, programy, chmura, wiedza

| Narzędzie | Działanie | Technologia |
|---|---|---|
| `inspect_files` | Rodzaj pliku, strony, warstwa tekstowa, metryki jakości obrazu, parametry audio/wideo, zawartość ZIP | PyMuPDF, OpenCV, FFprobe |
| `view_pages` | Podgląd stron PDF/DOCX/XLSX/PPTX i obrazów dla modelu | PyMuPDF, LibreOffice |
| `extract_text` | Tekst z PDF i dokumentów biurowych | PyMuPDF, Apache Tika |
| `server_programs` | Szczegóły programu serwera: do czego służy, kiedy go używać, przykład wywołania | katalog `/danaco-nexus/danaco-programs/catalog` |
| `program_instrukcja` | Pełna instrukcja programu (skill: `SKILL.md`, na żądanie plik z `references/`), dociągana dopiero przed użyciem programu; tylko pliki .md z katalogu skilla, do 40 tys. znaków na odpowiedź | `/danaco-nexus/danaco-programs/catalog/skills` (`NEXUS_SKILLE_PROGRAMOW`), mapa `indeks.json` utrzymywana przez serwer katalogu programów |
| `run_program` | Uruchomienie dowolnego programu serwera na kopiach plików z rozmowy, na szkicu strony (`strona`, zmiany wracają po zapisaniu wersji) albo na projekcie modułu Kod (`projekt`, tylko do odczytu); pliki źródłowe pisze model, nowe pliki wracają jako wyniki | bwrap, proxy sieci, `xvfb-run` dla programów okienkowych |
| `check_grammar` | Pisownia, gramatyka, interpunkcja, styl | LanguageTool (usługa serwera) |
| `cloud_browse`, `cloud_import`, `cloud_save` | Pliki w chmurze osobistej: przeglądanie, pobieranie, zapis wyników | Nextcloud (WebDAV) |
| `create_archive`, `extract_archive` | Archiwa ZIP (z ochroną przed zip-slip i bombami ZIP) | zipfile |
| `index_documents`, `search_documents` | Indeksowanie i wyszukiwanie semantyczne dokumentów | Qdrant, fastembed |

### Moduły: wiedza, poczta, kalendarz, strony, tłumaczenie, komputer

| Narzędzie | Działanie | Moduł |
|---|---|---|
| `web_fetch_page`, `web_search` | Pobranie strony i wyszukiwanie w sieci | Research |
| `scholar_search`, `scholar_paper` | Wyszukiwanie prac naukowych i odczyt pracy | Research |
| `knowledge_save`, `knowledge_notes`, `knowledge_read` | Zapis źródła, notatki i odczyt w bazie wiedzy | Baza wiedzy |
| `mail_list`, `mail_search`, `mail_read`, `mail_draft`, `mail_send` | Skrzynka: przegląd, wyszukiwanie, odczyt, szkic, wysyłka po zatwierdzeniu | Poczta |
| `calendar_list`, `calendar_create`, `calendar_update`, `calendar_delete` | Terminy i spotkania | Kalendarz |
| `site_list`, `site_read_file`, `site_write_file`, `site_import_file`, `site_delete_file`, `site_save_version`, `site_publish`, `site_unpublish` | Twórca stron: pliki, wersje, publikacja | Strony |
| `pc_info`, `pc_find_files`, `pc_read_file`, `pc_screenshot` | Odczyt stanu komputera użytkownika przez Nexus Desktop | Pulpit |
| `pc_powershell` | Polecenie systemowe na komputerze użytkownika — zawsze po jego zatwierdzeniu i monicie UAC | Pulpit |

## Wymagania

Production działa na serwerze danaco-nexus (5.39.69.152; identyfikator ns341156 w nazwach plików i ustawieniach oznacza ten sam serwer) bez Dockera — usługi są instalowane
natywnie (systemd), jako konta usług `danaco-nexus` i `danaco-nexus-agent` (API, worker, media,
monitor i staging pracują na koncie `danaco-nexus-agent`, pozostałe usługi na koncie `danaco-nexus`; wartości: `platforma/kontrole/wartosci-ns341156.env`):

| Katalog | Zawartość |
|---|---|
| `/danaco-nexus/danaco-projects/danaco-nexus-1.0/repositories/danaco-nexus-1.0/nexus` | repozytorium (strefa robocza, stąd instalacja i kontrola wydań) |
| `/danaco-nexus/danaco-projects/danaco-nexus-1.0/releases/nexus/<znacznik>` | niezmienne wersje z kontroli: kod, interfejs, własne `.venv` |
| `/danaco-nexus/danaco-projects/danaco-nexus-1.0/environments/production/nexus/current` | dowiązanie do wersji production |
| `/danaco-nexus/danaco-projects/danaco-nexus-1.0/releases/nexus/rollback/` | punkty przywracania `1…20` i `bazowa` (cofnięcie: `wydania/cofnij.sh nexus N`) |
| `/danaco-nexus/danaco-projects/danaco-nexus-1.0/environments/production/nexus/config/` | klucze (prawa 600) i pliki usług pomocniczych (`postgres/`, `valkey/`, `qdrant/`, `chmura/`) |
| `/etc/danaco/secrets/danaco-nexus-1.0/nexus/production/` | pliki zmiennych `nexus.env` i `produkcja.env` (prawa 0600, konto usług); jednostki czytają je stąd wprost (etap próbny: `.../staging/`, `nexus.env` i `przedsionek.env`) |
| `/danaco-nexus/danaco-projects/danaco-nexus-1.0/environments/production/nexus/data/` | klaster PostgreSQL 18 (`postgres/`, gniazdo w `run/`, port 5433), `qdrant/` (127.0.0.1:6335), `valkey/`, Nextcloud (`nextcloud/`), profil Claude Code CLI (`claude-profil/`, tokeny w `oauth-tokeny/`), `tmp/`, `cache/` |
| `/danaco-nexus/danaco-projects/danaco-nexus-1.0/environments/production/nexus/data/uzytkownicy/` | dane kont (pliki, kod, strony, poczta), pliki chmury (`chmura/`) |
| `/danaco-nexus/danaco-projects/danaco-nexus-1.0/environments/production/nexus/data/logs/` | miejsce na dzienniki (`NEXUS_LOGI_DIR`) |
| `/danaco-nexus/danaco-projects/danaco-nexus-1.0/environments/staging/nexus/` | `wersja` → wersja stagingu, własne `konfiguracja/` i `dane/` |
| `/danaco-nexus/danaco-services/<usługa>` | PostgreSQL, Valkey, Qdrant, FrankenPHP, LanguageTool (z własnym JDK 21), Caddy, Stalwart — usługi samego Nexusa poza katalogiem programów agenta (`backend/nexus/sciezki_programow.py`) |

Programy agenta z `/danaco-nexus/danaco-programs` są tylko używane: Apache Tika (tika-app), Tesseract
(pol, eng, osd), unpaper, ImageMagick, LibreOffice, Inkscape, GIMP, FFmpeg, Real-ESRGAN,
Node.js i Claude Code CLI (`/danaco-nexus/danaco-programs/bin/claude`).

## Wdrożenie na serwerze

```bash
cd /danaco-nexus/danaco-projects/danaco-nexus-1.0/repositories/danaco-nexus-1.0/nexus
git pull
deploy/instalacja.sh
```

Skrypt jest idempotentny (służy też do aktualizacji). Instaluje zależności Pythona
repozytorium i buduje interfejs, pobiera Qdrant, Valkey, FrankenPHP i Nextcloud (do
`/danaco-nexus/danaco-services` i danych production), zakłada klaster PostgreSQL i bazę `nexus`, renderuje
pliki usług pomocniczych do `konfiguracja/`, instaluje jednostki systemd, stawia pierwsze
wydanie przez kontrolę (tylko na świeżej maszynie) i uruchamia usługi:

| Usługa | Rola |
|---|---|
| `danaco-nexus-postgres` | baza (gniazdo `dane/run`, port 5433, uwierzytelnianie peer) |
| `danaco-nexus-qdrant` | baza wiedzy (127.0.0.1:6335/6336) |
| `danaco-nexus-languagetool` | sprawdzanie tekstu (127.0.0.1:8010) |
| `danaco-nexus-api` | API i interfejs (127.0.0.1:8930) |
| `danaco-nexus-worker` | proces roboczy agenta (kod z `produkcja/biezaca`) |
| `danaco-nexus-staging` | API wydania wystawionego do sprawdzenia (127.0.0.1:8950) |
| `danaco-nexus-worker-staging` | proces roboczy stagingu (własna baza, własne dane) |
| `danaco-nexus-media`, `danaco-nexus-media-staging` | zadania modułów twórczych poza API (szablony w `platforma/jednostki/szablony`, instalacja jednostek wraz z platformą) |
| `danaco-nexus-notify`, `danaco-nexus-notify-staging` | Web Push o zakończonych zadaniach poza API (szablony w `platforma/jednostki/szablony`) |
| `danaco-nexus-cleanup`, `danaco-nexus-cleanup-staging` | porządki: stare zdarzenia przebiegów, katalogi robocze, osierocone pliki i `data/tmp` (szablony w `platforma/jednostki/szablony`) |
| `danaco-nexus-alerts.timer` | `nexus-cli alerts` co dwie minuty; alarm kończy usługę kodem 1, a `OnFailure=` wysyła e-mail (szablony w `platforma/jednostki/szablony`, [alarmy](dokumentacja/eksploatacja/ALERTS.md)) |
| `danaco-nexus-cloud` | chmura osobista Nextcloud (127.0.0.1:8940) |
| `danaco-nexus-cloud-cron.timer` | zadania w tle Nextcloud co 5 minut |
| `danaco-nexus-kontrola.timer` | `doctor --cykliczny` dwa razy dziennie, 06:00 i 18:00 czasu polskiego |
| `danaco-notify@` | wpis w dzienniku i e-mail o upadku każdej usługi Nexusa (`OnFailure=`, `platforma/kontrole/POWIADOMIENIA.md`; dawny cel `danaco-powiadom@` wycofany) |
| `danaco-nexus-valkey` | Redis (Valkey): zdarzenia zadań Nexusa, pamięć podręczna i blokady chmury |
| `danaco-nexus-valkey-staging` | osobny Valkey stagingu — po oddzieleniu stagingu (`platforma/kontrole/STAGING-SEPARATION.md`) |
| `danaco-nexus.target` | usługi Nexusa razem (lista kontrolna po starcie: `platforma/kontrole/ZIMNY-START.md`) |

Usługi działają jako `danaco-nexus` z zabezpieczeniami systemd (`ProtectSystem=strict`,
`ProtectHome`, `NoNewPrivileges`, zapis tylko do danych, logów i danych kont etapu). Szablony API,
procesu roboczego i stagingu mają ponadto utwardzenie zgodne z piaskownicą bwrap (pusty zbiór
uprawnień, `PrivateDevices`, `ProtectProc=invisible`, filtr wywołań systemowych i inne; ocena
`systemd-analyze security --offline` szablonów 3,0 — na serwerze po instalacji jednostek) i limity
pamięci — program ponad limit ginie sam, usługa zostaje (`OOMPolicy=continue`); bazy mają
pierwszeństwo przy procesorze (`CPUWeight=200`).

Konto, dane i wydanie production zmieniają `NEXUS_KONTO`, `NEXUS_DANE`
i `NEXUS_WYDANIE_PRODUKCJI` (muszą się zgadzać z plikiem wartości serwera), a programy
serwera i pamięć podręczną `NEXUS_PROGRAMY` i `NEXUS_PAMIEC`. Skrypt:

- nie zakłada plików zmiennych ani kluczy — administrator zakłada pliki zmiennych w
  `/etc/danaco/secrets/danaco-nexus-1.0/nexus/<etap>/` według `.env.example` (wspólny `nexus.env`) i
  `deploy/wydania/{production,staging}.env.example`;
- po pierwszym wydaniu wykonuje migrację schematu (`deploy/nexus-cli.sh schemat --migruj`), bo
  procesy usług schematu nie zakładają;
- katalogi danych zakłada i sprawdza z konta usług;
- jednostki systemd bierze z `platforma/jednostki/renderuj.py` i kopiuje do `/etc/systemd/system`
  (`install -m 0644`) — przełączenie gałęzi w repozytorium nie zmienia jednostek production;
- kończy się kodem 1, gdy `doctor` zgłosi czerwoną kontrolę spoza
  `NEXUS_CZERWONE_Z_ZALOZENIA` (domyślnie pusta lista; kontrola „kopia zapasowa” tylko informuje,
  że aplikacja kopii nie robi) albo nie dojdzie do końca listy.

Szablony jednostek procesów `media`, powiadomień, porządków, mowy, indeksowania, drugiej repliki API, drugiego
procesu roboczego i timera alarmów leżą w `platforma/jednostki/szablony/` w `main` tego repozytorium; renderuje je
`platforma/jednostki/renderuj.py`, a instaluje `nexus/deploy/instalacja.sh`. Hak wydań odmawia promocji bez tych jednostek.

Jednostki mają szablony w `platforma/jednostki/szablony/` (wartości serwera:
`platforma/kontrole/wartosci-ns341156.env`), a pliki usług pomocniczych — `pg_hba.conf`,
`valkey.conf`, `qdrant/config.yaml`, `chmura/Caddyfile`, `chmura/php` — szablony `*.szablon`
(dla `chmura/php` katalog `chmura/php.szablon/`), renderowane przez `platforma/kontrole/renderuj.py`
z tego samego pliku wartości serwera. Repozytorium nie trzyma gotowych jednostek ani plików usług.

Kroki administratora po instalacji (skrypty bez parametrów biorą konto i ścieżki production):

```bash
claude setup-token                                   # na każdym koncie Claude właściciela
sudo -u danaco-nexus-agent deploy/zapisz-token.sh --konto account-1   # wklejenie tokenu (bez echa); tak samo account-2, account-3
deploy/nexus-cli.sh doctor --online
deploy/nexus-cli.sh materialy-portalu --katalog dokumentacja/portal/tresci-startowe --rodzaj dokumentacja
deploy/nexus-cli.sh materialy-portalu --katalog dokumentacja/portal/tresci-wiedza   --rodzaj wiedza
deploy/nexus-cli.sh materialy-portalu --katalog dokumentacja/portal/tresci-blog     --rodzaj blog
```

Trzy ostatnie polecenia zapisują materiały jako szkice; `--opublikuj` wystawia je od razu,
a `--synchronizuj` dokłada usuwanie pozycji, których nie ma już w katalogu.

`deploy/nexus-cli.sh` uruchamia kod wersji stojącej na produkcji (`produkcja/biezaca`),
a z pierwszym argumentem `--przedsionek` — wersji przedsionka, z jego konfiguracją; nie kod
drzewa roboczego.

### Schemat bazy i migracje

Schemat PostgreSQL zakładają i zmieniają wyłącznie migracje Alembic (`backend/nexus/migracje`). Procesy
usług — API, proces roboczy, `media`, powiadomienia, CLI i `doctor` — schematu nie dotykają:
sprawdzają, czy baza jest na rewizji kodu, a na starszej kończą start błędem z poleceniem migracji
(baza w rewizji nowszej od kodu, np. po cofnięciu wydania, jest przyjmowana, bo rewizje tylko dodają).

```bash
deploy/nexus-cli.sh schemat --migruj   # doprowadza bazę do ostatniej rewizji (jedyne polecenie zmieniające schemat)
deploy/nexus-cli.sh schemat --stan     # rewizja bazy i kodu; kod 1, gdy kod nie obsłuży bazy
deploy/nexus-cli.sh schemat --sql      # SQL migracji od pustej bazy, bez łączenia się z bazą
deploy/nexus-cli.sh schemat --indeksy  # brakujące indeksy istniejących tabel (CONCURRENTLY)
```

Wdrożenie wykonuje `--migruj` samo: haki wydań (`deploy/wydania/aplikacja.sh`) kodem nowej wersji,
zanim ta przejmie ruch — na production w `przed_przelaczeniem_aplikacji`, w stagingu (osobna baza)
w `kontrole_etapu_aplikacji`; `NEXUS_WYDANIE_MIGRACJA=0` pomija krok świadomie. Rewizja początkowa
(`0001`) przyjmuje pustą bazę i bazę założoną dawnym `create_all` (dopisuje tylko brakujące tabele
i kolumny). Nowy model albo zmiana modelu wymaga nowej rewizji w `backend/nexus/migracje/wersje`;
rewizje po początkowej wyłącznie dodają (nowa tabela, kolumna z wartością domyślną), żeby wersja,
do której cofa `cofnij.sh`, działała na nowszym schemacie — pilnuje tego
`backend/tests/test_migracje_dodajace.py`.

Aplikacja nie robi kopii zapasowych (decyzja właściciela z 11.10.2026); kontrola „kopia zapasowa”
w `doctor` tylko o tym informuje ostrzeżeniem.

Sprawdzenie po restarcie serwera: `platforma/kontrole/ZIMNY-START.md`
(`sudo platforma/kontrole/po-starcie.sh`). Wymiana sekretów: `platforma/kontrole/ROTACJA-SEKRETOW.md`.

Polecenie `doctor` sprawdza bazę i rolę, którą aplikacja się łączy, kolejkę zadań (czy ktokolwiek
ją odbiera), katalog danych i ścieżki etapu (staging nie wskazuje plików production), pliki
konfiguracji, limit czasu zadania, czcionkę warstwy tekstowej, programy narzędziowe i programy
serwera (także ich sumy SHA-256 z rejestru), izolację narzędzi (czy działa `bwrap`), miejsce na dysku, informację o kopii zapasowej
(ostrzeżenie: aplikacja jej nie robi), rewizję schematu bazy (tylko odczyt), pocztę portalu, Real-ESRGAN, Qdrant (z kluczem API), Tikę, LanguageTool,
Valkey, chmurę, `kernel.yama.ptrace_scope`, Claude Code CLI z tokenem oraz serwer MCP. Kontrole leżą w
`backend/nexus/doctor.py` i w modułach `backend/nexus/kontrole/` (rejestr). `--cykliczny`
wykonuje tylko lekkie kontrole (timer `danaco-nexus-kontrola`), `--online` — dodatkowo jedno
krótkie zapytanie przez CLI. Kontrola, która zawiedzie, jest jednym wynikiem z wielu —
diagnostyka zawsze dochodzi do końca listy.

Publikacja pod domeną: rekordy DNS w strefach OVH ustawia `platforma/domeny/ustaw-dns.py`
z plików `platforma/domeny/<strefa>.json` (`danaco-nexus.pl` i `nexus.mail.pl`). Bez parametrów
wyrównuje rekordy witryny `danaco-nexus.pl` (`@`, `www`, `api`, `cloud`, `test`) do adresu
ns341156 (5.39.69.152, bez AAAA); `--sprawdz` tylko pokazuje różnice, `--ipv4`, `--ipv6` i `--ttl` ustawiają
adresy i TTL, `--tylko-ttl N` zmienia sam TTL, `--etap` bierze zamiast rekordów witryny
rekordy poczty do podanego etapu, a `--ptr` ustawia rekord odwrotny (pełna lista:
`platforma/domeny/ustaw-dns.py --help`). Witrynę Caddy hosta opisuje
pliki `platforma/caddy/*.caddy` (jeden na grupę domen, opis w README tego katalogu); serwer Caddy i jego wdrożenie
należą do platformy:

```bash
P=/danaco-nexus/danaco-projects/danaco-nexus-1.0/repositories/danaco-nexus-1.0/platforma
$P/domeny/ustaw-dns.py
sudo cp $P/caddy/*.caddy /etc/caddy/witryny/
/danaco-nexus/danaco-services/caddy/caddy validate --config /etc/caddy/Caddyfile
sudo systemctl reload danaco-caddy
```

Aktualizacja: `git pull`, potem polecenie instalacji production z początku tego rozdziału.

Dziennik zdarzeń: `journalctl -u danaco-nexus-worker -u danaco-nexus-api -f` oraz
pliki w `produkcja/dane/logs/` (`api.log`, `worker.log`, `media.log`, `powiadomienia.log`, `mcp-RRRR-MM-DD.log`;
katalog zmienia `NEXUS_LOGI_DIR`). Wpisy są wierszami JSON — opis w rozdziale „Obserwowalność”.

## Aplikacja (PWA)

Nexus jest progresywną aplikacją WWW: działa w przeglądarce i instaluje się jak
zwykła aplikacja – z własną ikoną, w osobnym oknie na pełnym ekranie, bez pasków
przeglądarki.

| Urządzenie | Instalacja |
|---|---|
| Android (Chrome, Edge, Samsung Internet) | przycisk „Zainstaluj aplikację” w panelu bocznym albo menu przeglądarki → „Zainstaluj aplikację” |
| iPhone / iPad (Safari) | Udostępnij → „Do ekranu początkowego” (instrukcja w panelu bocznym) |
| Windows (Edge, Chrome) | przycisk „Zainstaluj aplikację” albo ikona instalacji w pasku adresu; okno bez paska tytułu (Window Controls Overlay) |

Elementy PWA: manifest (`display: standalone`, skrót „Nowa rozmowa”), pełny zestaw
ikon z pakietu marki (`marka/logo/pwa/` — zwykłe, maskowalne, jednobarwna dla ikon
motywowanych Androida), ikona iOS, service worker (Workbox) z powłoką aplikacji
dostępną offline i komunikatem o nowej wersji. API, pliki, strumień zadań, tła
strony produktu i materiały wideo nigdy nie są buforowane. Interfejs: Tailwind
CSS 4 na tokenach systemu projektowego, motyw ciemny domyślnie (jasny i systemowy
do wyboru), obsługa wycięć ekranu (safe area) na telefonach.

## Rozmowa głosowa

Przycisk z falą dźwięku obok pola wiadomości otwiera tryb rozmowy: Nexus słucha,
sam wykrywa koniec wypowiedzi, rozpoznaje mowę na serwerze, przekazuje ją Claude
(z dostępem do wszystkich narzędzi i plików rozmowy) i czyta odpowiedź zdanie po
zdaniu, zanim cała zostanie wygenerowana. Potem słucha dalej. Odpowiedź można
przerwać głosem albo dotknięciem kuli; mikrofon można wyciszyć, a głos zmienić.
W trakcie rozmowy ekran się nie wygasza.

Mowa idzie dwutorowo. Gdy zapisany jest klucz Google (`google-api-key` w katalogu sekretów etapu),
pierwszeństwo ma usługa Google: rozpoznawanie Cloud Speech i 30 polskich głosów
Chirp3-HD — domyślnie `pl-PL-Chirp3-HD-Achernar`. Modele na serwerze są zapasem
i przejmują pracę, gdy klucza nie ma albo usługa odpowie błędem; dzięki temu
rozmowa głosowa działa również bez sieci. Lista głosów z obu źródeł wraca
z `/api/voice/config`, a wybór zapamiętuje się w ustawieniach.

| Element | Technologia | Położenie |
|---|---|---|
| Rozpoznawanie mowy — pierwsze | Google Cloud Speech | klucz `google-api-key` (katalog sekretów etapu) |
| Rozpoznawanie mowy — zapas | Whisper large-v3-turbo (faster-whisper, CTranslate2, int8, CPU) | `programy/models/whisper-large-v3-turbo` |
| Synteza mowy — pierwsza | Google Chirp3-HD, 30 głosów polskich | klucz `google-api-key` (katalog sekretów etapu) |
| Synteza mowy — zapas | Piper, polskie głosy gosia, mc_speech, darkman (Gosia, Magda, Marek) | `programy/models/piper` |
| API | `/api/voice/config`, `/api/voice/transcribe`, `/api/voice/speak` | proces `mowa` (`backend/nexus/proces_mowy.py`, gniazdo `NEXUS_MOWA_GNIAZDO`; bez ustawionego gniazda modele ładuje proces API) — [SKALOWANIE.md](dokumentacja/eksploatacja/SKALOWANIE.md) |

Wypowiedzi z rozmowy głosowej trafiają do tej samej rozmowy co tekst; Claude
dostaje wtedy wskazówkę, by odpowiadać zwięźle i bez formatowania, oraz niższy
poziom wysiłku (`NEXUS_CLAUDE_VOICE_EFFORT`, domyślnie `low`), żeby odpowiedź
przychodziła szybciej.

## Adresy

| Adres | Zawartość |
|---|---|
| `https://app.danaco-nexus.pl` | aplikacja (PWA) i API (staging: `https://test-app.danaco-nexus.pl`) |
| `https://danaco-nexus.pl` | witryna firmowa: strona Nexus Home z kontami i logowaniem; adresy produktowe dawnej witryny dostają 301 na `nexus.`; `/api/*` dawnych klientów trafia do aplikacji, `/cloud` przechodzi do chmury |
| `https://nexus.danaco-nexus.pl` | strona produktu Nexusa i portal (`/portal/…`) podawane przez aplikację (serwer Caddy kieruje na zaplecze aplikacji; ekrany aplikacji dostają 301 na `app.`; wersja zaakceptowana 01.10.2026, ochrona zrzutami wzorcowymi) |
| `https://api.danaco-nexus.pl` | samo API (`/api/*`) dla integracji i automatyzacji |
| `https://cloud.danaco-nexus.pl` | chmura osobista Nextcloud z logowaniem jednokrotnym |

Logowanie jednokrotne: ciasteczko sesji Nexusa obejmuje domenę `danaco-nexus.pl`;
Caddy przed wejściem do chmury pyta Nexusa o sesję (`forward_auth` →
`/api/auth/sso`) i przekazuje tożsamość do Nextcloud (aplikacja `user_saml`, tryb
zmiennej środowiskowej). Wejście do chmury bez sesji prowadzi do logowania Nexusa
i z powrotem. Konto klienta z planem z synchronizacją (Professional, Ultra AI) wchodzi na własne konto
Nextcloud `nexus-<id>`, zakładane przy pierwszym wejściu na chmurę albo na ekran chmury w aplikacji;
konto z planem bez synchronizacji dostaje stronę logowania Nextcloud. Klienci synchronizacji (komputer, telefon) logują się przez
przeglądarkę tym samym mechanizmem; awaryjnie `https://cloud.danaco-nexus.pl/login?direct=1`.

## Chmura osobista

Częścią Nexusa jest chmura osobista **Nextcloud** pod adresem `cloud.danaco-nexus.pl`:
przechowywanie plików, synchronizacja z komputerem i telefonem (aplikacje Nextcloud
na Windows, Android i iOS), udostępnianie, podgląd i wyszukiwanie. Nextcloud działa
w danych production na **FrankenPHP** (pojedynczy program PHP, bez instalowania PHP
w systemie) jako usługa `danaco-nexus-cloud` na `127.0.0.1:8940`, z bazą `nextcloud`
we własnym klastrze PostgreSQL projektu. Zadania w tle wykonuje co 5 minut
`danaco-nexus-cloud-cron.timer`.

| Ścieżka | Zawartość |
|---|---|
| `/danaco-nexus/danaco-services/frankenphp/` | serwer PHP (FrankenPHP) |
| `produkcja/dane/nextcloud/nextcloud/` | kod Nextcloud i jego `config/config.php` |
| `produkcja/uzytkownicy/chmura/` | pliki użytkowników w chmurze |
| `environments/production/nexus/config/chmura/` | konfiguracja serwera (`Caddyfile`) i PHP z szablonów `deploy/chmura/*.szablon` |
| `deploy/chmura/` | szablony, skrypt instalacji (`konfiguracja.sh`) i `occ.sh` |

Asystent korzysta z chmury przez WebDAV (hasło aplikacji w `chmura-token` w katalogu sekretów etapu, `/etc/danaco/secrets/danaco-nexus-1.0/nexus/production`):

| Narzędzie | Działanie |
|---|---|
| `cloud_browse` | przeglądanie katalogów chmury |
| `cloud_import` | pobranie plików lub całego katalogu z chmury do rozmowy |
| `cloud_save` | zapis wyników (np. PDF po OCR) we wskazanym katalogu chmury |

Przykład: „Zrób OCR wszystkich skanów z katalogu Faktury 2026 w chmurze i zapisz
przeszukiwalne PDF-y w Faktury 2026/OCR”. W interfejsie Nexusa odnośnik
„Chmura osobista” otwiera Nextcloud.

Administracja: `deploy/chmura/occ.sh` (np. `deploy/chmura/occ.sh user:resetpassword admin`
ustawia hasło logowania do chmury – hasło początkowe instalacji jest losowe).

## Konfiguracja

Ustawienia z plików zmiennych etapu w `konfiguracja/` (wzór z opisami: `.env.example`):

| Zmienna | Znaczenie | Domyślnie |
|---|---|---|
| `NEXUS_DATABASE_URL` | Baza PostgreSQL (gniazdo projektu) | `…@/nexus?host=…/dane/run&port=5433` |
| `NEXUS_CLAUDE_BIN` | Program Claude Code CLI | `claude` z `PATH` (na serwerze `/danaco-nexus/danaco-programs/bin/claude`) |
| `NEXUS_CLAUDE_PROFILE_DIR` | Profil CLI projektu (tokeny kont w `oauth-tokeny/`, zapasowo `oauth-token`) | `dane/claude-profil` |
| `NEXUS_CLAUDE_MODEL` | Model agenta | `claude-opus-5-5` |
| `NEXUS_CLAUDE_FALLBACK_MODEL` | Model zapasowy przy przeciążeniu | `claude-sonnet-5` |
| `NEXUS_CLAUDE_EFFORT` | Poziom wysiłku (`low`…`max`); puste = domyślny CLI | puste |
| `NEXUS_RUN_TIMEOUT_MINUTES` | Limit czasu jednego zadania | `1440` |
| `NEXUS_TOOL_TIMEOUT_MINUTES` | Limit czasu jednego wywołania narzędzia | `90` |
| `NEXUS_DATA_DIR` | Katalog danych aplikacji | `dane/app` |
| `NEXUS_WORKER_CONCURRENCY` | Zadania wykonywane naraz przez proces roboczy — wspólne miejsca dla wszystkich kont (na serwerze nadpisane w `nexus.env`) | `24` |
| `NEXUS_TOOL_THREADS` | Wątki narzędzi (OCR) na zadanie | `8` |
| `NEXUS_TIKA_URL` | Serwer Tika; puste = tika-app w trybie wsadowym | puste |
| `NEXUS_UPLOAD_LIMIT_MB` | Limit rozmiaru przesyłanego pliku | `2048` |

Ścieżki poza katalogiem danych (na serwerze ustawione w `nexus.env`); nieustawione (albo puste)
zostają w katalogu danych:

| Zmienna | Znaczenie | Domyślnie |
|---|---|---|
| `NEXUS_LOGI_DIR` | Dzienniki API, procesu roboczego i serwera MCP | `<NEXUS_DATA_DIR>/logs` |
| `NEXUS_UZYTKOWNICY_DIR` | Dane kont: `pliki/`, `kod/`, `strony/`, `poczta-konta/`, `chmura-konta/` | pliki, kod i strony w `NEXUS_DATA_DIR` (`files/`, `kod/`, `strony/`), skrzynki klientów w `poczta/` obok pliku poczty właściciela, hasła kont chmury obok tokenu chmury |
| `NEXUS_PRACA_DIR` | Katalogi robocze `work/` i `agent/` | `NEXUS_DATA_DIR` |
| `NEXUS_CACHE_DIR` | Pamięć podręczna | `<NEXUS_DATA_DIR>/cache` |
| `NEXUS_POBIERANIE_DIR` | Instalatory udostępniane pod `/pobierz/<plik>` | `<NEXUS_DATA_DIR>/pobieranie` |
| `NEXUS_WERSJE_DIR` | Magazyn wersji (`doctor` liczy w nim wersje; skrypty wydań wyznaczają go z `wydania/nexus.conf`) | `/danaco-nexus/danaco-projects/danaco-nexus-1.0/releases/nexus` |
| `NEXUS_CHMURA_OCC` | Skrypt `occ` do zakładania kont chmury klientów | `/danaco-nexus/danaco-projects/danaco-nexus-1.0/environments/production/nexus/current/deploy/chmura/occ.sh` |

Moduły dołożone później mają własne rodziny zmiennych — opisy i wartości domyślne
są w `.env.example` oraz w dokumentacji modułu: `NEXUS_PORTAL_*`
([portal](dokumentacja/portal/README.md)) i `NEXUS_PLATNOSCI_*` ([płatności](dokumentacja/platnosci/README.md)).
Obserwowalność i procesy dodatkowe: `NEXUS_DZIENNIK_JSON`, `NEXUS_METRYKI_ADRES`, `NEXUS_METRYKI_PORT`,
`NEXUS_SLADY_WLACZONE`, `NEXUS_SLADY_OTLP_ADRES`, `NEXUS_SLADY_PROBKA`, `NEXUS_MEDIA_WSPOLBIEZNOSC` oraz progi
alarmów `NEXUS_ALARM_KOLEJKA_GLEBOKOSC`, `NEXUS_ALARM_KOLEJKA_WIEK_S`, `NEXUS_ALARM_UDZIAL_BLEDOW`,
`NEXUS_ALARM_LIMIT_KONTA` (domyślne wartości: `backend/nexus/config.py`). Skalowanie, magazyn S3, kolejka i
procesy wydzielone (`NEXUS_STORAGE_BACKEND`, `NEXUS_S3_*`, `NEXUS_PULA_ROBOCZA`, `NEXUS_MIGAWKI_SESJI`,
`NEXUS_KOLEJKA_*`, `NEXUS_PONOWIENIA_*`, `NEXUS_STRUMIENIE_*`, `NEXUS_BAZA_*`, `NEXUS_MOWA_GNIAZDO`,
`NEXUS_INDEXER_GNIAZDO`, `NEXUS_PORZADKI_*`, `NEXUS_*_WERSJA_MINIMALNA`) opisuje
[SKALOWANIE.md](dokumentacja/eksploatacja/SKALOWANIE.md). Modułu „Piaskownica” (pokazu
bez konta) w Nexusie nie ma; `/wyprobuj` zakłada konto próbne w Nexus Home.

Zabezpieczenia (domyślne wartości: `backend/nexus/config.py`, opis: `dokumentacja/architektura/ARCHITEKTURA-DOCELOWA.md`,
rozdziały 10 i 11): `NEXUS_KLUCZ_URZADZENIA_WAZNOSC_DNI` (ważność nowego klucza urządzenia, `180`, `0` = bez terminu),
`NEXUS_KLUCZE_OSTRZEGAJ` (klucze istniejące przed terminem i zakresem: `1` = przekroczenie tylko w audycie jako
`klucz_ostrzezenie`, `0` = egzekwowanie), `NEXUS_LIMIT_ZADAN_SESJA_MIN` i `NEXUS_LIMIT_ZADAN_ADRES_MIN` (limit żądań API na minutę dla poświadczenia i dla
adresu klienta, `600` i `3000`, `0` = bez limitu), `NEXUS_NARZEDZIA_LIMIT_PAMIECI_MB`, `NEXUS_NARZEDZIA_LIMIT_PLIKU_MB`,
`NEXUS_NARZEDZIA_LIMIT_PLIKOW`, `NEXUS_NARZEDZIA_CPU_MNOZNIK` (limity `prlimit` programów zewnętrznych narzędzi),
`NEXUS_NARZEDZIA_IZOLACJA` (domyślnie `wlaczona`: programy narzędzi pracują w `bwrap`, a bez
działającego `bwrap` narzędzie odmawia uruchomienia; opis i lista do potwierdzenia na stagingu:
[Izolacja narzędzi](dokumentacja/eksploatacja/IZOLACJA-NARZEDZI.md)) i `NEXUS_NARZEDZIA_SIEC`. Szyfrowania dysku
serwera nie ma.

## Obserwowalność

| Co | Jak | Gdzie |
|---|---|---|
| Dzienniki | wiersze JSON: `czas`, `poziom`, `proces`, `modul`, `komunikat`, `run_id`, `conversation_id`, `device_id`, `request_id`, `trace_id`, `wyjatek`; adresy e-mail i poświadczenia w adresach są maskowane; `NEXUS_DZIENNIK_JSON=0` wraca do tekstu | `backend/nexus/logging_setup.py` |
| Identyfikator żądania | nagłówek `X-Request-ID` (przyjęty od serwera Caddy, gdy ma bezpieczną postać, inaczej nadany) wraca w odpowiedzi i trafia do dziennika | `backend/nexus/api/obserwowalnosc.py` |
| Metryki | Prometheus na porcie wewnętrznym każdego procesu (`NEXUS_METRYKI_ADRES`, `NEXUS_METRYKI_PORT`; port 0 wyłącza): przebiegi wg statusu i trybu, czas, tokeny, narzędzia (liczba, czas, pliki), strumienie SSE, żądania HTTP wg wzorca trasy, kolejka, zadania modułów, limit konta Claude, usługi pomocnicze, **utrata sesji CLI** | `backend/nexus/metryki.py` |
| Ślady | OpenTelemetry; identyfikator śladu to `run_id`, więc API, proces roboczy, `media` i serwer MCP składają się w jeden ślad; eksport OTLP/HTTP po ustawieniu `NEXUS_SLADY_OTLP_ADRES` (kolektora kod nie stawia) | `backend/nexus/slady.py` |
| Gotowość | `GET /api/ready` — PostgreSQL i Valkey (503, gdy nie odpowiadają); `GET /api/health` bez zależności | `backend/nexus/api/app.py` |
| Alarmy | reguły progowe nad stanem systemu; kod 1 przy alarmie | `backend/nexus/alerts.py`, [opis](dokumentacja/eksploatacja/ALERTS.md) |

Utrata sesji CLI (przebieg dostał streszczenie rozmowy zamiast wznowionej sesji) jest zapisana
w `runs.utrata_sesji`, liczona w `nexus_utrata_sesji_cli_total` i objęta alarmem — wcześniej przechodziła bez śladu.

## Rozwój i testy

```bash
python -m venv .venv && .venv/bin/pip install -e "backend[test]"   # środowisko w nexus/.venv (używa go też frontend: ../.venv/bin/python)
cd backend
../.venv/bin/python -m pytest -q          # testy narzędzi wymagają zainstalowanych programów
../.venv/bin/python -m ruff check nexus tests

cd ../frontend
npm ci && npm test && npm run build
```

Testy obejmują rdzeń OCR (dokładność rozpoznawania polskiego tekstu, położenie
warstwy tekstowej na stronach obróconych), wszystkie narzędzia, API (logowanie,
CSRF, limity, kolejka, SSE) i przebieg agenta z atrapą Claude Code CLI
(`tests/fake_claude.py`), która wypisuje strumień `stream-json` i wywołuje
narzędzie przez prawdziwy serwer MCP. Testy wymagające programów narzędziowych
są pomijane, gdy programu brak; testy PostgreSQL wymagają zmiennej
`NEXUS_TEST_POSTGRES_URL` (pusta baza testowa).

## System projektowy

Wszystkie wartości wizualne aplikacji — barwy, kroje, odstępy, promienie, cienie,
czasy i krzywe ruchu — pochodzą z tokenów w `design-tokens/`. Komponenty odwołują
się wyłącznie do ról semantycznych (`bg-app`, `text-muted`, `border-line`,
`bg-accent-fill`), nigdy do wartości wpisanej wprost.

```bash
python3 design-tokens/build.py     # *.json → design-tokens/dist/tokens.css
cd frontend && npm run zasoby      # tokeny, kroje, znak, tła, nagrania i film do public/
```

`npm run zasoby` uruchamia się samo przed `npm run dev` i `npm run build`. Wyniki
(`frontend/src/tokens.css`, `frontend/public/{kroje,icons,znak,tla,ruch,film,ladowanie}`)
są pomijane w repozytorium — źródłem prawdy pozostają pakiety marki.

| Dokument | Zakres |
|---|---|
| [System projektowy](marka/design-system/DESIGN_SYSTEM.md) | zasady, role, kontrast, typografia, stany |
| [Wdrożenie systemu](marka/design-system/WDROZENIE.md) | jak tokeny i pakiety są użyte w kodzie |
| [Tokeny projektowe](design-tokens/README.md) | architektura tokenów i generator |
| [Biblioteka komponentów](marka/ui-kit/COMPONENT_LIBRARY.md) | specyfikacja komponentów |
| [Wytyczne ruchu](marka/motion/MOTION_GUIDELINES.md) | czasy, krzywe, choreografia |
| Znak i logotyp (`marka/logo/LOGO_CONCEPTS.md`) · wytyczne ikon (`marka/logo/ICON_GUIDELINES.md`) | marka i ikony (pliki tylko w drzewie głównym na serwerze, poza gitem — wykaz w `marka/README.md`) |
| Strona produktu (`marka/landing/LANDING_PAGE_SPEC.md`) | treść i zachowanie strony produktu (plik tylko w drzewie głównym na serwerze) |

Dokumentacja techniczna poza warstwą projektową:

| Dokument | Zakres |
|---|---|
| [Architektura](dokumentacja/architektura/README.md) | architektura docelowa, roadmapa, backlog |
| [Moduły](dokumentacja/moduly/) | opisy poszczególnych modułów aplikacji i klientów |
| [Portal produktowy](dokumentacja/portal/README.md) | witryna `/portal`: treść, konta, kanały dla wyszukiwarek |
| [Płatności](dokumentacja/platnosci/README.md) | co zostało w Nexusie po przeniesieniu płatności do Nexus Home: kredyty, uprawnienia planu, publikacja stron |
| [Alarmy](dokumentacja/eksploatacja/ALERTS.md) | reguły alarmowe, progi i powiadomienia |
| Kampania promocyjna (`marka/promocja/kampania/README.md`) | filmy i animacje kampanii, odtworzenie renderu (plik tylko w drzewie głównym na serwerze) |
| [Izolacja narzędzi](dokumentacja/eksploatacja/IZOLACJA-NARZEDZI.md) | izolacja programów narzędzi, kontrola i lista do potwierdzenia na stagingu |
| [Zdarzenia Nexus Home o koncie](dokumentacja/integracje/nexus-home-zdarzenia-konta.md) | usunięcie konta, dane ponad plan, odesłanie do skrzynki konta |

## Bezpieczeństwo

- serwis wielokontowy: konta klientów z portalu i konto administratora serwera, każde z własną
  przestrzenią (rozdział „Konta i przestrzenie”); logowanie i hasła prowadzi
  Nexus Home (OIDC), sesje w bazie (w ciasteczku `HttpOnly`, `Secure`, `SameSite=Lax` tylko
  losowy token),
- żądania zmieniające stan wymagają nagłówka `X-Nexus-Request` (ochrona CSRF),
- nagłówki bezpieczeństwa (CSP, `X-Frame-Options`, `nosniff`); pliki pobierane jako
  załączniki, podgląd w przeglądarce tylko dla bezpiecznych typów,
- narzędzia otrzymują wyłącznie identyfikatory plików; programy zewnętrzne są
  uruchamiane bez powłoki, z limitem czasu i możliwością anulowania,
- treść plików traktowana jest przez agenta jako dane, a nie polecenia,
- agent działa przez Claude Code CLI z białą listą narzędzi (tylko serwer MCP Nexusa
  i ToolSearch); wbudowane narzędzia CLI (powłoka, pliki, sieć) są zakazane, a klucz
  API nie jest przekazywany do procesu CLI,
- token OAuth leży w profilu projektu z prawami `600` (właściciel `danaco-nexus`),
- procesy konta usług nie czytają nawzajem swojej pamięci: `kernel.yama.ptrace_scope = 1`
  (`platforma/kontrole/sysctl-danaco-nexus.conf`, kontrola doctor „ptrace”),
- API i usługi pomocnicze nasłuchują wyłącznie na pętli zwrotnej hosta; PostgreSQL
  tylko na gnieździe uniksowym z uwierzytelnianiem peer. Aplikacja ma łączyć się rolą bez uprawnień
  superużytkownika (`deploy/postgres/rola-nexus-app.sql`) i Qdrant ma pracować z kluczem API
  (`deploy/zapisz-klucz-qdrant.sh`; plik klucza istnieje); aktualny stan pokazują kontrole „rola bazy”
  i „qdrant” w `deploy/nexus-cli.sh doctor`, nie ten opis.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `CHANGELOG.md` | dziennik zmian aplikacji | zespół (git) | tak |
| `NOWOSCI.md` | lista nowości pokazywana użytkownikowi | zespół (git) | tak |
| `LICENSE` | prawa do kodu: © 2025–2026 Danaco Holding Group Sp. z o.o., wszelkie prawa zastrzeżone | zespół (git) | tak |
| `.env.example` | wzór zmiennych środowiskowych z opisami | zespół (git) | tak |
| `.gitattributes`, `.gitignore`, `.gitleaks.toml` | ustawienia gita i skanera sekretów | zespół (git) | tak |
| `backend/` | serwer: API, proces roboczy, agent, narzędzia, migracje i testy | zespół (git) | tak |
| `frontend/` | interfejs WWW i aplikacja instalowana (PWA) | zespół (git) | tak |
| `desktop/` | klient na komputer (Nexus Desktop) | zespół (git) | tak |
| `android/` | aplikacja na Androida | zespół (git) | tak |
| `extension/` | rozszerzenie przeglądarki | zespół (git) | tak |
| `deploy/` | instalacja, wydania, usługi pomocnicze, poczta hosta i skrypty eksploatacji | zespół (git) | tak |
| `design-tokens/` | tokeny projektowe i generator `tokens.css` | zespół (git) | tak |
| `marka/` | źródła marki: logo, system projektowy, ruch, zestaw UI | zespół (git) | tak |
| `narzedzia/` | kontrole wydań, generator poczty, pulpit lejka, schemat zdarzeń SSE | zespół (git) | tak |
| `dokumentacja/` | architektura, moduły, zgodność, płatności, poczta, lejek, eksploatacja, portal | zespół (git) | tak |

## Sprzątanie

Dokument aktualizuje się razem ze zmianą kodu, której dotyczy; nieaktualny fragment poprawia się albo usuwa w tym
samym commicie. Plików roboczych, kopii i wyników uruchomień w korzeniu repozytorium się nie zostawia.
