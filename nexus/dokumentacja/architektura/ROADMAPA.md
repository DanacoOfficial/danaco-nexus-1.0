# Danaco Nexus — Roadmapa wdrożenia architektury

| | |
|---|---|
| **Produkt** | Danaco Nexus |
| **Rodzaj** | Personal AI Workspace |
| **Opis** | Osobisty agent AI działający na serwerze Danaco: rozmowa z modelem Claude przez Claude Code CLI, narzędzia na plikach, OCR, obrazy, poczta, kalendarz, chmura osobista, baza wiedzy, moduł Kod, klienci PWA / Android / Windows / rozszerzenie przeglądarki. |
| **Producent** | Danaco Holding Group Sp. z o.o. |
| **Twórca** | Danaco Holding Group Sp. z o.o. (Dariusz Naharnowicz) |
| **Wersja** | 1.1 |
| **Status** | Deweloperski |
| **Data** | 2026-10-11 |

**Informacje szczegółowe dokumentu:**

| | |
|---|---|
| **Tytuł** | Roadmapa wdrożenia — etapy przejścia od stanu obecnego do architektury docelowej wraz z kryteriami odbioru |
| **Klasa dokumentu** | Plan wdrożenia |
| **Odbiorcy** | architekt · zespół warstwy serwerowej · administrator serwera · właściciel produktu |
| **Przeznaczenie** | Ustala kolejność prac i warunek zamknięcia każdego etapu. Etap uznaje się za zamknięty wyłącznie po spełnieniu wszystkich kryteriów odbioru. |
| **Zakres** | Siedem etapów: fundament jakości i migracje, odzyskanie stanu, obserwowalność, skalowanie poziome, magazyn i dane, zabezpieczenia, praca wielomaszynowa |
| **Poza zakresem** | Uzasadnienia architektoniczne — [Architektura docelowa](ARCHITEKTURA-DOCELOWA.md); rozbicie na zadania — [Backlog](BACKLOG.md) |
| **Dokument nadrzędny** | [Architektura docelowa](ARCHITEKTURA-DOCELOWA.md) |
| **Dokumenty powiązane** | [Backlog](BACKLOG.md) · [README pakietu](README.md) |
| **Źródła normatywne** | kryteria odbioru z sekcji „Kryteria odbioru architektury” [Architektury docelowej](ARCHITEKTURA-DOCELOWA.md#17-kryteria-odbioru-architektury) |
| **Zasada nadrzędna** | Najpierw to, co chroni dane i pozwala zauważyć awarię. Skalowanie dopiero po tym, jak system da się obserwować i migrować. |

## Spis treści

1. [Zasady układania kolejności](#1-zasady-układania-kolejności)
2. [Przegląd etapów](#2-przegląd-etapów)
3. [Etap 1 — Fundament jakości i migracje](#3-etap-1--fundament-jakości-i-migracje)
4. [Etap 2 — Odzyskanie stanu z pamięci procesu](#4-etap-2--odzyskanie-stanu-z-pamięci-procesu)
5. [Etap 3 — Obserwowalność](#5-etap-3--obserwowalność)
6. [Etap 4 — Skalowanie poziome na jednej maszynie](#6-etap-4--skalowanie-poziome-na-jednej-maszynie)
7. [Etap 5 — Magazyn plików i cykl życia danych](#7-etap-5--magazyn-plików-i-cykl-życia-danych)
8. [Etap 6 — Zabezpieczenia i audyt](#8-etap-6--zabezpieczenia-i-audyt)
9. [Etap 7 — Praca wielomaszynowa](#9-etap-7--praca-wielomaszynowa)
10. [Ryzyka i sposób prowadzenia](#10-ryzyka-i-sposób-prowadzenia)

---

## 1. Zasady układania kolejności

| Zasada | Konsekwencja |
|---|---|
| Najpierw ochrona danych | migracje wersjonowane wyprzedzają każdą zmianę architektoniczną (kopii zapasowych plan nie obejmuje) |
| Najpierw widoczność | nie zmieniamy tego, czego nie potrafimy zmierzyć przed zmianą i po niej |
| Zmiana bez zmiany kontraktu | interfejs REST i zdarzenia SSE pozostają zgodne; klienci nie są przebudowywani przy okazji |
| Jeden powód zmiany na etap | etap ma jedno zdanie celu; gdy potrzeba dwóch — to dwa etapy |
| Każdy etap kończy się dowodem | kryterium odbioru jest sprawdzalne poleceniem albo obserwacją, nie opinią |

---

## 2. Przegląd etapów

```
Etap 1  Fundament jakości          kontrole, migracje, środowisko próbne
   │                                „da się bezpiecznie zmieniać”
   ▼
Etap 2  Odzyskanie stanu            zadania modułowe w bazie, limity w Valkey, notifier
   │                                „restart nic nie gubi”
   ▼
Etap 3  Obserwowalność              dzienniki JSON, metryki, ślady, alarmy
   │                                „widać, co się dzieje i co się zepsuło”
   ▼
Etap 4  Skalowanie poziome          wiele replik API, wydzielone obliczenia, rejestr gniazd
   │                                „można dołożyć replikę”
   ▼
Etap 5  Magazyn i dane              magazyn obiektowy, priorytety i ponowienia, porządki
   │                                „dane nie są przywiązane do dysku"
   ▼
Etap 6  Zabezpieczenia i audyt      zakresy kluczy, audyt, limity zasobów narzędzi, 2FA
   │                                „każde działanie ma ślad i granicę”
   ▼
Etap 7  Praca wielomaszynowa        pule sesji, migawki sesji CLI, wdrożenie kroczące
                                    „system przeżywa utratę maszyny”
```

| Etap | Cel jednym zdaniem | Główne ryzyko przy pominięciu |
|---|---|---|
| 1 | System da się zmieniać bez utraty danych. | zmiana schematu przy starcie procesów, bez kontroli i bez wycofania |
| 2 | Żaden restart nie gubi zleconej pracy. | zadanie modułu znika przy wdrożeniu (`backend/nexus/tworczy/zadania.py`) |
| 3 | Awarię widać zanim zgłosi ją użytkownik. | cicha degradacja (np. utrata kontekstu sesji CLI) |
| 4 | Ruch obsługuje więcej niż jeden proces. | jedna pętla zdarzeń dla strumieni, głosu i osadzeń (`backend/nexus/api/app.py`) |
| 5 | Pliki i zadania nie zależą od konkretnego dysku. | brak możliwości przeniesienia i skalowania |
| 6 | Każde działanie ma granicę i ślad. | brak rozliczalności działań agenta w imieniu użytkownika |
| 7 | Utrata maszyny nie kończy usługi. | pojedynczy punkt awarii |

### Stan realizacji (11.10.2026)

Stan wynika z kodu, nie z uruchomienia: testów nie uruchamiano (zakaz właściciela), a wydań nie robiono —
„w kodzie” znaczy, że mechanizm istnieje i jest powiązany z resztą systemu. Kryterium odbioru zamyka dopiero
dowód z tabeli etapu. Kryteria wymagające uruchomienia systemu (1.2, 2.1–2.3, 3.1, 3.3, 4.1–4.5, 5.1, 5.3–5.5,
6.1–6.7, 7.1–7.5) mają „dowód po wdrożeniu”: kod jest, pomiar czeka na wdrożenie platformy i jedyne uruchomienie
testów przewidziane przez właściciela.

| Etap | Pozycja | Stan |
|---|---|---|
| 1 | migracje Alembic (zakres 2), start bez zmiany schematu | w kodzie: `backend/nexus/migracje`, krok `schemat --migruj` w hakach wydań i instalacji |
| 1 | kontrole uruchamiane automatycznie (zakres 1) | wykreślone decyzją właściciela: testy najwyżej raz w całym procesie i bez automatycznego uruchamiania; kontrola `zbuduj.sh` zostaje uruchamiana ręcznie |
| 1 | środowisko próbne (zakres 3) | wykonane wcześniej: staging z własną bazą, danymi i procesem roboczym |
| 2 | zadania modułów w bazie, proces `media` | w kodzie: `module_jobs`, `nexus/proces_media.py` |
| 2 | powiadomienia poza API z wyborem jednej instancji | w kodzie: `nexus/proces_powiadomien.py`, dzierżawa przez blokadę doradczą PostgreSQL |
| 2 | sumy instalatorów przy publikacji | w kodzie: `nexus-cli pobieranie --sumy` zapisuje `SUMY.json` |
| 2 | licznik nieudanych prób w Valkey | w kodzie dla formularza kontaktowego (`nexus/licznik_prob.py`); logowanie prowadzi Nexus Home, więc jego licznik należy do Home |
| 3 | dzienniki JSON, kontekst zadania, metryki, ślady, alarmy | w kodzie: `logging_setup.py`, `metryki.py`, `slady.py`, `alerts.py` |
| 3 | przegląd dzienników pod kątem danych (kryterium 3.5) | przejrzane czytaniem 12.10.2026: wpisy nie niosą treści wiadomości; adresy e-mail i poświadczenia w adresach maskuje `logging_setup.py` (format JSON i tekstowy); zostaje komunikat błędu CLI (ostatnie 500 znaków w `agent/runner.py`) i ślady wyjątków, też po masce |
| 4 | rejestr gniazd w Valkey z dzierżawą, limit strumieni na konto, pule połączeń z budżetem (`nexus-cli baza-polaczenia`) | w kodzie: `pulpit.py`, `limit_strumieni.py`, `pula_polaczen.py` |
| 4 | procesy mowy i indeksujący | w kodzie: `proces_mowy.py`, `proces_indeksujacy.py` (gniazda uniksowe) |
| 4 | druga replika API, druga instancja procesu roboczego | w kodzie: szablony jednostek i opis serwera Caddy bez powinowactwa (`dokumentacja/eksploatacja/SKALOWANIE.md`); uruchomienie na serwerze i pomiar (kryteria 4.1–4.5) czekają na wdrożenie |
| 5 | magazyn: protokół `FileStorage`, implementacja S3, migracja plików z SHA-256, pliki robocze narzędzi i miniatury przez magazyn | w kodzie: `storage.py`, `storage_s3.py`, `migracja_plikow.py`; usługi S3 repozytorium nie stawia |
| 5 | kolejka: priorytety, ponowienia, zadania martwe, widok i metryki | w kodzie: rewizja `0003`, `kolejka_zadan.py`, `agent/bledy.py` |
| 5 | proces porządków | w kodzie: `proces_porzadkow.py` |
| 6 | klucze urządzeń z terminem i zakresem, dziennik audytowy, limit częstości żądań, limity zasobów i izolacja narzędzi, twardy limit podagentów, odcięcie sieci trybu `code` | w kodzie: rewizje `0005` i `0006`, `api/zakresy.py`, `audyt.py`, `limit_zadan.py`, `tools/base.py`, `kontrole/izolacja_narzedzi.py`; drugi składnik logowania należy do Nexus Home; bez szyfrowania dysku (`ARCHITEKTURA-DOCELOWA.md`, sekcja „Szyfrowanie danych w spoczynku”); izolacja plikowa narzędzi domyślnie włączona, potwierdzenie na stagingu przed production: [Izolacja narzędzi](../eksploatacja/IZOLACJA-NARZEDZI.md) |
| 7 | pule sesji, migawki sesji CLI | w kodzie: `conversations.pula`, `migawki_sesji.py` (przy magazynie S3 wspólnym dla maszyn) |
| 7 | wdrożenie kroczące | w kodzie: `deploy/wdrozenie-kroczace.sh` (skrypt i opis, nie uruchamiany na serwerze) |
| 7 | wersje minimalne klientów, aktualizacja Desktop, push Androida | w kodzie: `klienci.py`, `desktop/src/aktualizacje.js` (po podpisanym wydaniu), UnifiedPush w aplikacji Android |
| — | testy instrumentowane Androida, kontrakt zdarzeń SSE | w kodzie: `android/…/androidTest`, `narzedzia/zdarzenia-sse` |
| — | uzgodnienia z 12.10.2026: Nexus nie zakłada skrzynek, zdarzenia Home „konto usunięte” i „dane ponad plan”, usunięcie wpisów audytu konta | w kodzie: `api/modules/konta_wewnetrzne.py`, `usuwanie_konta.py`, `audyt.usun_wpisy_konta`, rewizje `0008` i `0009`; opis w `dokumentacja/integracje/nexus-home-zdarzenia-konta.md`; nadawca zdarzeń w Home — zakres wykonawcy Nexus Home (rola z planu domknięcia audytu: całe repozytorium nexus-home) |
| — | uzgodnienia z 12.10.2026: poczta bez limitów zależnych od planu i stażu, godziny dostępu dziecka w Nexus One, bez szyfrowania dysku serwera, izolacja narzędzi włączona domyślnie | w kodzie: `skrzynki/uzgodnienie.py`, `rodziny_organizacje/rodziny.py` (`godziny_dostepu`, rewizja `0010`), `kontrole/izolacja_narzedzi.py`, `tools/base.py`; opis w `dokumentacja/eksploatacja/IZOLACJA-NARZEDZI.md` |

---

## 3. Etap 1 — Fundament jakości i migracje

**Cel.** System da się zmieniać i odtworzyć bez utraty danych.

**Zakres.**

1. Kontrola jakości: `ruff`, `pytest`, `tsc --noEmit`, `vitest`, testy rozszerzenia. Polecenia
   istnieją (`backend/pyproject.toml`, `frontend/package.json`), a `repozytorium/wydania/zbuduj.sh`
   spina je w jeden bieg i bez kompletu zielonych nie wypuszcza wydania. Automatycznego wyzwalacza
   (hak gita, zadanie czasowe) nie będzie: właściciel zdecydował, że testy uruchamia się najwyżej raz
   w całym procesie i nie automatycznie — kontrolę wywołuje człowiek przy wydaniu.
2. Migracje wersjonowane (Alembic): rewizja początkowa odwzorowuje obecny schemat
   (`backend/nexus/db.py`, `backend/nexus/models/*.py`), migracja staje się osobnym
   krokiem wdrożenia zamiast tworzenia schematu przy starcie procesów
   (`backend/nexus/api/app.py`, `backend/nexus/worker.py`).
3. Środowisko próbne w osobnym katalogu, z osobnym klastrem bazy i portem; skrypt
   instalacyjny jest już sparametryzowany katalogiem (`deploy/instalacja.sh`).

Kopie zapasowe nie należą do planu: właściciel nie zgodził się na nie (decyzja z 11.10.2026).

**Kryteria odbioru.**

| # | Kryterium | Dowód |
|---|---|---|
| 1.1 | ~~Każda zmiana w repozytorium uruchamia komplet kontroli~~ — wykreślone: kontrola `zbuduj.sh` przechodzi przy każdym wydaniu, bez automatycznego wyzwalacza | wynik kontroli przy wydaniu |
| 1.2 | Pusta baza i baza sprzed migracji dochodzą do tej samej rewizji migracji | dwa przebiegi `schemat --migruj` z zapisem rewizji (`schemat --stan`) |
| 1.3 | Start API i procesu roboczego nie zmienia schematu | migracja wykonana ręcznie; procesy startują na gotowym schemacie, a na starszym kończą się błędem z poleceniem migracji |
| 1.4 | Środowisko próbne działa i ma własne dane | `GET /api/health` na porcie próbnym, brak dostępu do danych produkcyjnych |

---

## 4. Etap 2 — Odzyskanie stanu z pamięci procesu

**Cel.** Żaden restart nie gubi zleconej pracy.

**Zakres.**

1. Tabela `module_jobs` zastępuje rejestr w pamięci
   (`backend/nexus/tworczy/zadania.py`); kontrakt REST modułów Obrazy i Tłumacz
   pozostaje bez zmian (`backend/nexus/api/modules/obrazy.py`,
   `backend/nexus/api/modules/tlumacz.py`).
2. Wykonanie tych zadań przenosi się z procesu API do procesu `media`.
3. Licznik nieudanych logowań przechodzi do Valkey (dziś `backend/nexus/api/auth.py`).
4. Nasłuch `nexus:run-finished` wychodzi z procesu API do procesu `notifier`
   z wyborem jednego aktywnego przez dzierżawę (dziś `backend/nexus/api/modules/push.py`).
5. Suma kontrolna instalatorów liczona przy publikacji, nie przy żądaniu
   (dziś `backend/nexus/api/modules/pobieranie.py`).

**Kryteria odbioru.**

| # | Kryterium | Dowód |
|---|---|---|
| 2.1 | Restart API w trakcie obróbki obrazu nie gubi zadania | zadanie po restarcie ma status w bazie i kończy się wynikiem |
| 2.2 | Limit logowań przeżywa restart | ósma nieudana próba, restart, dziewiąta nadal odrzucona kodem 429 |
| 2.3 | Powiadomienie push wysyłane dokładnie raz | dwa procesy API, jedno zakończone zadanie, jedno powiadomienie |
| 2.4 | Proces API nie ma zadań w tle poza obsługą żądań | przegląd `lifespan` i routerów: brak `create_task` długożyjących |
| 2.5 | Kontrakt REST modułów nie zmienił się | testy modułów Obrazy i Tłumacz przechodzą bez zmian w kliencie |

---

## 5. Etap 3 — Obserwowalność

**Cel.** Awarię widać, zanim zgłosi ją użytkownik.

**Zakres.**

1. Dzienniki w formacie JSON z polami stałymi i identyfikatorem żądania
   (dziś format tekstowy — `backend/nexus/logging_setup.py`).
2. Punkt `GET /metrics` na porcie wewnętrznym; zestaw metryk z sekcji „Metryki”
   [Architektury docelowej](ARCHITEKTURA-DOCELOWA.md#122-metryki).
3. Ślady OpenTelemetry korelowane po `run_id` (`backend/nexus/db.py`,
   `db.py`, `db.py`, `backend/nexus/mcp_server.py`).
4. Alarmy: głębokość kolejki, wiek najstarszego zadania, udział zadań zakończonych błędem,
   niedostępność usługi pomocniczej, wykorzystanie limitu konta Claude powyżej progu
   (próg istnieje w kodzie — `backend/nexus/agent/runner.py`).
5. Wskaźnik cichej degradacji: liczba przebiegów, które nie wznowiły sesji CLI i użyły
   streszczenia historii (`backend/nexus/agent/runner.py`).

**Kryteria odbioru.**

| # | Kryterium | Dowód |
|---|---|---|
| 3.1 | Dla dowolnego zadania z ostatnich 30 dni da się pokazać ślad, metryki i dzienniki po `run_id` | trzy losowe zadania, trzy komplety danych |
| 3.2 | Metryki obejmują kolejkę, przebiegi, narzędzia, strumienie i limit konta | odczyt `/metrics` z nazwami z sekcji „Metryki” |
| 3.3 | Alarm zadziała przy sztucznie wywołanej awarii | zatrzymanie Qdrant → alarm w mniej niż 5 minut |
| 3.4 | Utrata sesji CLI jest widoczna jako metryka, nie jako cisza | wymuszone usunięcie pliku sesji podnosi licznik |
| 3.5 | Dzienniki nie zawierają treści rozmów ani sekretów | przegląd próbki z production |

---

## 6. Etap 4 — Skalowanie poziome na jednej maszynie

**Cel.** Ruch obsługuje więcej niż jeden proces.

**Zakres.**

1. Dwie repliki API za Caddy; brzeg bez wymagania powinowactwa dla SSE.
2. Wydzielenie obliczeń mowy i osadzeń z procesu API
   (dziś `backend/nexus/api/app.py`) do procesów `mowa` i `indexer`.
3. Rejestr gniazd komputerów przenosi się do Valkey z dzierżawą
   (dziś `backend/nexus/api/modules/pulpit.py`); kanały żądań i odpowiedzi już są
   rozproszone (`backend/nexus/pulpit.py`).
4. Drugi proces roboczy; policzona pula połączeń PostgreSQL z uwzględnieniem serwerów MCP
   (każdy ma własne połączenie — `backend/nexus/mcp_server.py`).
5. Punkt gotowości repliki sprawdzający bazę i Valkey.

**Kryteria odbioru.**

| # | Kryterium | Dowód |
|---|---|---|
| 4.1 | Zabicie repliki w trakcie pracy nie przerywa zadania ani strumienia | strumień wznawia się przez `Last-Event-ID` na drugiej replice |
| 4.2 | Nexus Desktop podłączony do repliki A odbiera żądanie `pc_*` zlecone przez przebieg obsługiwany gdzie indziej | przebieg z narzędziem `pc_info` kończy się poprawnie |
| 4.3 | Drugie połączenie tego samego komputera zamyka pierwsze niezależnie od repliki | kod zamknięcia 4409 na pierwszym gnieździe |
| 4.4 | Zużycie pamięci procesu API jest przewidywalne | pomiar przed i po wydzieleniu obliczeń |
| 4.5 | Liczba połączeń do PostgreSQL mieści się w limicie przy maksymalnej równoległości | pomiar przy ośmiu równoległych przebiegach |

---

## 7. Etap 5 — Magazyn plików i cykl życia danych

**Cel.** Pliki i zadania nie zależą od konkretnego dysku.

**Zakres.**

1. Magazyn obiektowy zgodny z S3 jako druga implementacja `FileStorage`
   (`backend/nexus/storage.py`); przełączenie konfiguracją.
2. Migracja istniejących plików z weryfikacją SHA-256 (suma jest w bazie —
   `backend/nexus/db.py`).
3. Miniatury i pliki wynikowe narzędzi przez ten sam interfejs
   (`backend/nexus/api/files.py`, `backend/nexus/file_service.py`).
4. Kolejka zyskuje priorytet, ponowienia dla błędów przejściowych i kolejkę martwych zadań
   (dziś `backend/nexus/worker.py`, obsługa błędu `backend/nexus/agent/runner.py`).
5. Proces `porzadki` egzekwuje zasady cyklu życia z sekcji „Cykl życia danych”
   [Architektury docelowej](ARCHITEKTURA-DOCELOWA.md#83-cykl-życia-danych).

**Kryteria odbioru.**

| # | Kryterium | Dowód |
|---|---|---|
| 5.1 | Odczyt i zapis plików działa z dwóch procesów na różnych ścieżkach | przesłanie pliku przez replikę A, odczyt przez replikę B |
| 5.2 | Migracja zachowała integralność | suma SHA-256 zgodna dla 100% rekordów |
| 5.3 | Zadanie głosowe wyprzedza długie badanie | pomiar czasu oczekiwania przy zajętej kolejce |
| 5.4 | Błąd przejściowy jest ponawiany, błąd modelu nie | wymuszona niedostępność usługi → ponowienie; błąd modelu → brak ponowienia |
| 5.5 | Porządki usuwają pliki robocze i stare zdarzenia | pomiar zajętości katalogu i tabeli przed i po |

---

## 8. Etap 6 — Zabezpieczenia i audyt

**Cel.** Każde działanie ma granicę i ślad.

**Zakres.**

1. Klucze urządzeń z terminem ważności i zakresem — wykonane w kodzie: `expires_at` i `scope`
   (`backend/nexus/db.py`, rewizje `0005` i `0006`), zakresy rodzaju urządzenia w `backend/nexus/api/zakresy.py`,
   termin sprawdzany w API i w przekaźniku komputera, termin i zakres widoczne w module Sprzęt.
2. Drugi składnik uwierzytelniania administratora — zadanie Nexus Home, nie Nexusa: logowanie prowadzi Home
   (`backend/nexus/api/auth.py`, `backend/nexus/home/logowanie.py`), więc drugi składnik (TOTP, kody
   zapasowe, klucze dostępu) wprowadza Home w zakresie bezpieczeństwa repozytorium `nexus-home`. Nexus nie ma
   własnego hasła, które dałoby się wzmocnić; po jego stronie zostaje odbiór wylogowania jednokrotnego z Home
   (`POST /api/auth/home/wylogowanie-zaplecza`, `backend/nexus/home/wylogowanie.py`).
3. Dziennik audytowy dla działań z sekcji „Audyt”
   [Architektury docelowej](ARCHITEKTURA-DOCELOWA.md#103-audyt) — wykonany w kodzie:
   `backend/nexus/audyt.py`, tabela `audit_log` (rewizja `0005`), dziewięć działań z zapisem.
4. Ograniczenie częstości żądań w Valkey dla całego API — wykonane w kodzie:
   `backend/nexus/limit_zadan.py` i `OgraniczenieCzestosci` w `backend/nexus/api/app.py`
   (osobny licznik poświadczenia i adresu, 429 z `Retry-After`; logowanie ma własny limit w Home).
5. Limity zasobów dla programów zewnętrznych uruchamianych przez narzędzia
   (`backend/nexus/tools/base.py`) i odcięcie sieci dla narzędzi, które jej nie
   potrzebują — wykonane w kodzie: limity `prlimit` na wywołanie (czas procesora, plik, deskryptory,
   opcjonalnie pamięć) oraz izolacja plikowa i sieciowa w `bwrap`, domyślnie włączona
   (`NEXUS_NARZEDZIA_IZOLACJA`): bez działającego `bwrap` narzędzie odmawia uruchomienia programu, a kontrola
   `izolacja narzędzi` w `nexus-cli doctor` pokazuje stan; działanie trzeba potwierdzić na stagingu przed production
   ([Izolacja narzędzi](../eksploatacja/IZOLACJA-NARZEDZI.md)).
6. Twardy limit równoległych podagentów po stronie serwera — wykonany: limit wymusza CLI
   (`CLAUDE_CODE_MAX_CONCURRENT_SUBAGENTS`, `backend/nexus/agent/runner.py`).
7. Tryb `code` z odciętą siecią zamiast reguł „w dobrej wierze” — wykonany: piaskownica ma
   własną przestrzeń sieciową, internet tylko przez proxy (`backend/nexus/agent/piaskownica.py`).
8. Szyfrowanie danych w spoczynku — decyzja właściciela z 12.10.2026: bez szyfrowania dysku serwera (LUKS); kontroli
   `szyfrowanie dysku` i jej ustawienia usunięto (sekcja [„Szyfrowanie danych w spoczynku”](ARCHITEKTURA-DOCELOWA.md#111-szyfrowanie-danych-w-spoczynku)).

Dowody w kodzie bez uruchomienia testów (zakaz właściciela): kryteria 6.1–6.5 mają testy napisane, ale
niewykonane (`test_klucze_urzadzen_zakres.py`, `test_limit_zadan.py`, `test_narzedzia_limity.py`).
Kryterium 6.3 liczy dziewięć działań z sekcji „Audyt” (wydanie i cofnięcie klucza liczone osobno); wszystkie
dziewięć ma zapis. Podmiot „integracja” (`nxi_…`) z sekcji „Podmioty” nie istnieje w kodzie i jest poza tym etapem.
Los wpisów `audit_log` po usunięciu konta rozstrzygnęło usunięcie konta (12.10.2026): wpisy konta znikają razem
z kontem, a wyzwalacz „tylko dopisywanie” dopuszcza to wyłącznie przez kontrolowaną ścieżkę (rewizja `0008`).

**Kryteria odbioru.**

| # | Kryterium | Dowód |
|---|---|---|
| 6.1 | Wygasły klucz urządzenia jest odrzucany | żądanie z kluczem po terminie → 401 |
| 6.2 | Klucz rozszerzenia nie otwiera modułu Kod ani przekaźnika `pc_*` | dwa żądania poza zakresem → 403 |
| 6.3 | Każde działanie z listy audytu (sekcja „Audyt”, dziewięć działań) ma wpis | dziewięć działań, dziewięć wpisów z podmiotem i wynikiem |
| 6.4 | Nadmiarowy ruch jest ograniczany | seria żądań powyżej progu → 429, bez wpływu na inne sesje |
| 6.5 | Narzędzie nie przekracza przydzielonych zasobów | wymuszone powiększanie dużego obrazu nie wysyca maszyny |
| 6.6 | Przebieg w trybie `code` nie ma dostępu do sieci | próba połączenia z wnętrza przebiegu kończy się błędem |
| 6.7 | Liczba równoległych podagentów nie przekracza ustawionej | przebieg z żądaniem 40 podagentów wykonuje najwyżej tyle, ile w konfiguracji |

---

## 9. Etap 7 — Praca wielomaszynowa

**Cel.** Utrata maszyny nie kończy usługi.

**Zakres.**

1. Pule sesji: kolumna wyznaczająca pulę w zapytaniu pobierającym zadanie
   (`backend/nexus/worker.py`), etykieta puli w konfiguracji procesu roboczego.
2. Migawki plików sesji CLI do magazynu obiektowego po każdym przebiegu
   (`backend/nexus/agent/runner.py`) i odtwarzanie przy zmianie puli.
3. Wdrożenie kroczące replik API i drenaż procesów roboczych — mechanizm drenażu już
   istnieje (`backend/nexus/worker.py`).
4. Sprawdzanie wersji minimalnej klienta dla Nexus Desktop i Androida — wzorzec istnieje
   dla rozszerzenia (`backend/nexus/config.py`,
   `backend/nexus/api/modules/rozszerzenie.py`).
5. Automatyczna aktualizacja Nexus Desktop — w kodzie (`desktop/src/aktualizacje.js`, kanał `/aktualizacje/desktop`); działa po wydaniu podpisanego instalatora.

**Kryteria odbioru.**

| # | Kryterium | Dowód |
|---|---|---|
| 7.1 | Rozmowa zachowuje kontekst mimo pracy wielu procesów roboczych | licznik użycia streszczenia z kryterium 3.4 pozostaje na zeru |
| 7.2 | Utrata maszyny z procesem roboczym nie gubi zadań | zadania wracają do kolejki i kończą się na innej maszynie |
| 7.3 | Wydanie nowej wersji nie przerywa trwającego przebiegu ani strumienia | wdrożenie w trakcie długiego badania |
| 7.4 | Stary klient jest rozpoznany i poproszony o aktualizację | żądanie z wersją poniżej minimalnej → komunikat, nie błąd |
| 7.5 | Nexus Desktop aktualizuje się bez ręcznej instalacji | wydanie nowej wersji, aktualizacja bez udziału użytkownika |

---

## 10. Ryzyka i sposób prowadzenia

| Ryzyko | Skutek | Przeciwdziałanie |
|---|---|---|
| Cicha utrata kontekstu sesji CLI przy wielu procesach roboczych | pogorszenie jakości odpowiedzi bez żadnego błędu | metryka z kryterium 3.4 **przed** etapem „Skalowanie poziome na jednej maszynie”; pule sesji w etapie „Praca wielomaszynowa” |
| Limit subskrypcji konta Claude | skalowanie nie przekłada się na przepustowość | planowanie zdolności od limitu, nie od rdzeni; alarm przy 90% (`backend/nexus/agent/runner.py`) |
| Migracja plików do magazynu obiektowego | ryzyko utraty przy błędzie | pliki zostają na dysku do końca migracji, weryfikacja SHA-256 każdego pliku, przełączenie konfiguracją z możliwością powrotu |
| Migracje schematu na żywej bazie | przerwa albo niezgodność wersji | wzorzec „rozszerz–przenieś–zawęź”, ćwiczenie na środowisku próbnym |
| Zakresy kluczy urządzeń | zablokowanie działającego klienta | wprowadzenie w trybie ostrzegawczym (wpis w audycie bez odrzucenia), dopiero potem egzekwowanie |
| Rozrost zakresu etapu | etap nigdy się nie kończy | jedno zdanie celu na etap; nowe pomysły trafiają do [Backlogu](BACKLOG.md), nie do trwającego etapu |
| Praca równoległa z rozwojem funkcji | konflikt zmian | etapy „Fundament jakości i migracje”, „Odzyskanie stanu z pamięci procesu” i „Obserwowalność” nie zmieniają kontraktu API, więc mogą iść równolegle ze strumieniami funkcjonalnymi |

Sposób prowadzenia:

1. Etap zaczyna się od zapisania stanu wyjściowego miar, których dotyczy.
2. Zmiany wchodzą pojedynczo, każda z kompletem kontroli jakości.
3. Etap zamyka przegląd kryteriów odbioru z dowodami; brak dowodu oznacza etap otwarty.

---

*Koniec dokumentu. Roadmapa wdrożenia — Plan wdrożenia, wersja 1.1, 2026-10-11.*

---
*Danaco Nexus — Personal AI Workspace · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone.*
*Warunki korzystania: plik LICENSE. Kontakt: support@danaco-nexus.pl*
