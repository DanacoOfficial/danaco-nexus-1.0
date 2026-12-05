<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/architecture/nexus/compliance/data-in-code.md -->
<!-- Responsibility:   Documents data-in-code.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Danaco Nexus — Mapa danych w kodzie

| | |
|---|---|
| **Produkt** | Danaco Nexus |
| **Rodzaj** | Personal AI Workspace |
| **Producent** | Danaco Holding Group Sp. z o.o. |
| **Twórca** | Danaco Holding Group Sp. z o.o. (Dariusz Naharnowicz) |
| **Wersja** | 1.0 |
| **Status** | Deweloperski |
| **Data** | 2026-10-11 |

**Informacje szczegółowe dokumentu:**

| | |
|---|---|
| **Tytuł** | Mapa danych w kodzie — dowód, że polityka prywatności opisuje stan faktyczny |
| **Klasa dokumentu** | Opis stanu wykonania |
| **Odbiorcy** | weryfikator · radca prawny · deweloper |
| **Przeznaczenie** | Wiąże każdą kategorię danych wymienioną w polityce prywatności z miejscem w kodzie, w którym te dane powstają, i odwrotnie — wykazuje, że żadna tabela z danymi osobowymi nie została w polityce pominięta. |
| **Zakres** | Tabele bazy danych, ciasteczka, pamięć przeglądarki (`localStorage` i `sessionStorage`), magazyn plików, baza wektorowa |
| **Poza zakresem** | Dzienniki systemowe serwera i kopie zapasowe — poza repozytorium |
| **Dokument nadrzędny** | [Zgodność prawna produktu](README.md) |
| **Zasada nadrzędna** | Kierunek sprawdzenia jest dwustronny: z polityki do kodu i z kodu do polityki. Tabela bez wiersza w tym dokumencie jest luką dokumentacji. |

## Spis treści

1. [Tabele bazy danych](#1-tabele-bazy-danych)
2. [Ciasteczka](#2-ciasteczka)
3. [Pamięć przeglądarki](#3-pamięć-przeglądarki)
4. [Dane poza bazą relacyjną](#4-dane-poza-bazą-relacyjną)
5. [Wyjście danych na zewnątrz](#5-wyjście-danych-na-zewnątrz)
6. [Wartości liczbowe przytoczone w dokumentach](#6-wartości-liczbowe-przytoczone-w-dokumentach)

---

## 1. Tabele bazy danych

Wykaz obejmuje wszystkie tabele deklarowane w repozytorium. Kolumna „Czynność”
odsyła do [rejestru czynności](registry-activities.md). Sprawdzenie kompletności:
`rg -n "__tablename__" backend/nexus/models backend/nexus/db.py backend/nexus/payments`.

Kolumnę `owner_id` mają `conversations`, `files`, `sessions`, `device_tokens`, `research_collections`
oraz `obciazenia_home` (zdefiniowane w modelach, schemat zakładają migracje Alembic). Czego ta kolumna nie
obejmuje, mówi sekcja „Braki rejestru” rejestru czynności.

| Tabela | Plik | Dane osobowe | Czynność |
|---|---|---|---|
| `portal_messages` | `backend/nexus/models/portal.py` | tak | „formularz kontaktu” |
| `portal_content` | `backend/nexus/models/portal.py` | nie — treść redakcyjna portalu | — |
| `konta_home` | `backend/nexus/models/accounts_home.py` | **tak — adres e-mail, nazwa, plan i rola konta** (pamięć odpowiedzi Home o koncie) | „prowadzenie konta” |
| `logowania_home` | `backend/nexus/models/accounts_home.py` | nie — stan logowania w toku (skrót stanu, weryfikator PKCE, nonce), wygasa po kilku minutach | „utrzymanie sesji” |
| `obciazenia_home` | `backend/nexus/models/accounts_home.py` | tak — obciążenia kredytów konta czekające na zaksięgowanie w Home | „kredyty konta” |
| `zgody` | `backend/nexus/models/consents.py` | tak — rejestr zgód konta (rodzaj, wersja treści, czas udzielenia i wycofania); usuwana z kontem | „Wizerunek na zdjęciach i nagraniach użytkownika” |
| `oidc_hasla_chmury` | `backend/nexus/models/nexus_one.py` | tak — hasła WebDAV urządzeń konta | „poczta, kalendarz i chmura” |
| `lejek_zrodla_wejscia` | `backend/nexus/models/funnel.py` | tak — źródło wejścia konta (UTM, strona wejścia, domena odsyłająca) | „prowadzenie konta” |
| `lejek_zdarzenia` | `backend/nexus/models/funnel.py` | tak — zdarzenia lejka powiązane z kontem | „prowadzenie konta” |
| `module_jobs` | `backend/nexus/models/creative.py` | tak — zadania modułów twórczych: dane wejściowe i wynik | „praca agenta na materiałach” |
| `agenci_uzytkownika` | `backend/nexus/models/agents.py` | tak — treść pracy (własne opisy agentów konta) | do uzupełnienia przy przeglądzie |
| `pliki_katalogi` | `backend/nexus/models/files.py` | tak — nazwy i opisy katalogów konta | do uzupełnienia przy przeglądzie |
| `ustawienia_konta` | `backend/nexus/models/settings.py` | tak — preferencje konta | do uzupełnienia przy przeglądzie |
| `rodziny`, `rodziny_czlonkowie`, `rodziny_zaproszenia`, `rodziny_zasady_dzieci` | `backend/nexus/models/families_organizations.py` | tak — przynależność kont do rodziny, role, adres e-mail osoby zaproszonej, skrót kodu zaproszenia, ustawienia profilu dziecka | „rodziny i organizacje” |
| `organizacje`, `organizacje_czlonkowie`, `organizacje_zaproszenia`, `organizacje_zasady` | `backend/nexus/models/families_organizations.py` | tak — przynależność kont do organizacji, role, adres e-mail osoby zaproszonej, skrót kodu zaproszenia, zasady Chromium | „rodziny i organizacje” |
| `audit_log` | `backend/nexus/models/audit.py` | tak — dziennik audytowy tylko do dopisywania: podmiot (sesja, urządzenie, aplikacja, agent), identyfikator konta, działanie, przedmiot, wynik, adres klienta, `run_id` | „dziennik audytowy” |
| `nadzor_zdarzenia` | `backend/nexus/models/families_organizations.py` | tak — dziennik zmian ustawień rodzin i organizacji (konto wykonujące, rodzaj zmiany) | „rodziny i organizacje” |
| `poczta_skrzynki`, `poczta_skrzynki_hasla` | `backend/nexus/models/mailboxes.py`, `backend/nexus/mailboxes/model.py` | tak — adres skrzynki założonej wcześniej przez Nexusa w domenie `nexus.mail.pl`, stan, zajętość, identyfikatory haseł aplikacji i ich etykiety (same hasła są tylko na serwerze poczty); Nexus nowych skrzynek nie zakłada (skrzynkę zakłada rejestracja w Nexus Home) | „poczta, kalendarz i chmura” |
| `poczta_skrzynki_nagrobki` | `backend/nexus/models/mailboxes.py`, `backend/nexus/mailboxes/model.py` | nie — skrót adresu usuniętej skrzynki i data usunięcia (rezerwacja adresu, bez danych osoby) | „poczta, kalendarz i chmura” |
| `sessions` | `backend/nexus/db.py` | tak | „utrzymanie sesji” |
| `settings` | `backend/nexus/db.py` | skrót hasła administratora | „utrzymanie sesji” |
| `device_tokens` | `backend/nexus/db.py` | tak | „klucze urządzeń” |
| `conversations` | `backend/nexus/db.py` | tak — treść pracy | „praca agenta na materiałach” |
| `messages` | `backend/nexus/db.py` | tak — treść pracy | „praca agenta na materiałach” |
| `files` | `backend/nexus/db.py` | tak — metadane; treść w magazynie plików | „praca agenta na materiałach” |
| `runs` | `backend/nexus/db.py` | pośrednio — status i zużycie tokenów | „praca agenta na materiałach” |
| `run_events` | `backend/nexus/db.py` | tak — zdarzenia przebiegu | „praca agenta na materiałach” |
| `tool_calls` | `backend/nexus/db.py` | tak — dane wejściowe narzędzi | „praca agenta na materiałach” |
| `research_collections` | `backend/nexus/models/research.py` | tak — materiały użytkownika | „praca agenta na materiałach” |
| `research_sources` | `backend/nexus/models/research.py` | tak — materiały użytkownika | „praca agenta na materiałach” |
| `research_notes` | `backend/nexus/models/research.py` | tak — materiały użytkownika | „praca agenta na materiałach” |
| `research_reports` | `backend/nexus/models/research.py` | tak — materiały użytkownika | „praca agenta na materiałach” |
| `biuro_oczekujace` | `backend/nexus/models/office.py` | tak — treść wiadomości do wysłania | „praca agenta na materiałach” |
| `push_subscriptions` | `backend/nexus/models/push.py` | tak | „powiadomienia” |
| `poczta_kolejka` | `backend/nexus/models/correspondence.py` | **tak — adres odbiorcy i zmienne wiadomości** (między innymi adres IP i urządzenie przy nowym logowaniu, odsyłacz zaproszenia do grupy) do chwili wysyłki; potem sam kod, odbiorca i stan, kasowane po 400 dniach | do uzupełnienia przy przeglądzie |

## 2. Ciasteczka

| Nazwa | Stała w kodzie | Plik | Czas życia | Zasięg |
|---|---|---|---|---|
| `nexus_session` | `COOKIE_NAME` | `backend/nexus/api/auth.py` | `settings.session_days` — domyślnie 30 dni | `/` |
| `nexus_logowanie_home` | `CIASTECZKO_LOGOWANIA` | `backend/nexus/api/auth.py` | `CZAS_LOGOWANIA` (`backend/nexus/home/login.py`) — 10 minut | `/api/auth/home` |

Obie ustawiane są z `httponly=True` i `samesite="lax"`, a flaga `secure`
pochodzi z `settings.cookie_secure` (domyślnie włączona) — nie z tego, czy połączenie jest
szyfrowane. Innych ciasteczek kod nie ustawia — sprawdzenie: `rg "set_cookie" backend/nexus`.

`nexus_session` dostaje `domain=settings.cookie_domain or None` (`auth.py`). Przy
`DANACO_NEXUS_1_COOKIE_DOMAIN=danaco-nexus.pl` (`.env.example`) zasięg obejmuje domenę wraz z poddomenami, w tym
`cloud.danaco-nexus.pl` — to jest mechanizm logowania jednokrotnego do chmury. `nexus_logowanie_home`
ograniczony jest ścieżką.

## 3. Pamięć przeglądarki

| Klucz | Plik | Rodzaj | Zawartość |
|---|---|---|---|
| `nexus-theme` | `frontend/src/theme.ts` | `localStorage` | wybrany motyw |
| `nexus-voice` | `frontend/src/voice/voice-mode.tsx` | `localStorage` | wybrany głos czytania |
| `nexus.research.preferencje` | `frontend/src/modules/research/index.tsx` | `localStorage` | rodzaj i głębokość badania |
| `dn-ladowanie` | `frontend/public/loading/loading.js:7`, zapis `:32-33` | `sessionStorage` | wartość `"1"` — ekran ładowania pokazał się już w tej sesji |
| `nexus-share` | `frontend/public/share-target.js:5`, zapis `:14-31`, odczyt i kasowanie `frontend/src/share.ts:14-28` | `Cache Storage` | pliki i tekst przekazane do Nexusa przez Web Share Target, do czasu odebrania przez aplikację |
| pamięć podręczna powłoki | `frontend/vite.config.ts:89-91` (Workbox) | `Cache Storage` | pliki statyczne aplikacji, bez danych użytkownika |

Innych wpisów klient nie zapisuje — sprawdzenie:
`rg --no-ignore "localStorage|sessionStorage|indexedDB|caches.open" frontend/src frontend/public`.
Bez członu `caches.open` wyszukiwanie pomija `nexus-share`, a to jedyny zasobnik przeglądarki,
w którym leżą pliki użytkownika — informacja o cookie (rozdz. 3) musi go wymieniać.
Przełącznik `--no-ignore` jest konieczny: katalog `frontend/public/loading/` jest wyłączony
w `.gitignore:41`, bo skrypt pochodzi z pakietu marki i kopiuje go `frontend/scripts/assets.py:48`.
Bez tego przełącznika wyszukiwanie pomija `dn-ladowanie` i daje obraz niepełny.

Zapis `dn-ladowanie` wykonuje się przy każdym wejściu na stronę, bo skrypt jest wpięty
w `frontend/index.html:93` (`<script src="/loading/loading.js" data-raz="sesja">`).
Każdy odczyt i zapis jest w bloku `try`, więc blokada pamięci przeglądarki nie psuje aplikacji.

## 4. Dane poza bazą relacyjną

| Miejsce | Zawartość | Skąd |
|---|---|---|
| `data_dir/files` | treść przesłanych i wytworzonych plików | `backend/nexus/storage.py`, `file_service.py` |
| `data_dir/work` | pliki tymczasowe zadań narzędzi | `backend/nexus/tools/base.py` |
| kolekcja `nexus_documents` w bazie wektorowej | fragmenty dokumentów i ich osadzenia | `backend/nexus/knowledge.py` |
| `claude_profile_dir` | profil Claude Code CLI wraz z tokenem konta | `backend/nexus/agent/runner.py` |
| plik konfiguracji poczty — osobny dla każdego konta użytkownika (`mail/<konto>.json`; konto administratora zostaje przy pliku sprzed podziału) | login, hasło i adresy serwerów skrzynki, w postaci czytelnej, prawa 600 | `backend/nexus/mail.py` (`config_path`, `save_accounts`), `settings.poczta_config_file` |
| chmura osobista Nextcloud (`chmura_url`, domyślnie `http://127.0.0.1:8940`) | pliki i foldery użytkownika wraz z treścią | `backend/nexus/cloud_service.py`, `backend/nexus/config.py:49-52` |
| kalendarze CalDAV tej samej chmury (`/remote.php/dav/calendars/<user>/`) | wydarzenia wraz z terminem, opisem, miejscem i uczestnikami | `backend/nexus/calendar.py` (`CalendarClient`) |
| `chmura_token_file` | hasło aplikacji do konta Nextcloud (chmura i kalendarz) | `backend/nexus/config.py` (`chmura_token_file`) |
| `voice_google_key_file` | klucz API Google Cloud dla mowy; jego obecność włącza wysyłkę nagrań do Google | `backend/nexus/config.py:57`, `backend/nexus/voice_google.py` (`available`) |
| katalog roboczy `work_dir` — nagranie rozmowy głosowej | plik nagrania z mikrofonu, kasowany po rozpoznaniu (`NamedTemporaryFile`) | `backend/nexus/api/voice.py:59-73` |

## 5. Wyjście danych na zewnątrz

| Kierunek | Co wychodzi | Kiedy | Plik |
|---|---|---|---|
| Anthropic | treść bieżącego zadania, fragmenty plików, wyniki narzędzi, polecenie systemowe | przy każdym poleceniu dla agenta | `backend/nexus/agent/runner.py` |
| Anthropic | zapytanie wyszukiwania i adres strony | gdy agent użyje `WebSearch` lub `WebFetch` | `backend/nexus/agent/runner.py` (`WEB_TOOLS`) |
| Google Cloud — Speech-to-Text | nagranie z mikrofonu (FFmpeg przekodowuje je na 16 kHz mono PCM) i kod języka; punkt końcowy `https://speech.googleapis.com/v1/speech:recognize` | przy **każdej** transkrypcji rozmowy głosowej, o ile `GoogleSpeech.available()` znajdzie klucz; model lokalny Whisper jest zapasem | `backend/nexus/voice.py:97-99`, `backend/nexus/voice_google.py:24` |
| Google Cloud — Text-to-Speech | tekst, który agent ma przeczytać na głos; punkt końcowy `https://texttospeech.googleapis.com/v1` | gdy wybrany głos ma przedrostek `google:` (takie są wszystkie głosy chmurowe na liście) | `backend/nexus/voice.py:179-181`, `backend/nexus/voice_google.py:23` |
| wyszukiwarka i serwisy naukowe | zapytanie i adres strony, bezpośrednio z serwera Danaco | zadanie badawcze | `backend/nexus/research/web.py` |
| Nexus Home | kod autoryzacji i identyfikator konta; obciążenia kredytów za zakończoną pracę (konto, liczba kredytów, opis) | logowanie przez OIDC i rozliczenie pracy; płatności (Stripe) obsługuje wyłącznie Home | `backend/nexus/home/login.py`, `backend/nexus/home/settlement.py` |
| dostawca powiadomień przeglądarki | punkt odbioru i zaszyfrowana treść powiadomienia | wysyłka powiadomienia | `backend/nexus/push_service.py` |
| serwer poczty użytkownika (IMAP i SMTP) | treść czytanych i wysyłanych wiadomości wraz z załącznikami; wysyłka po zatwierdzeniu działania | praca w module Poczta | `backend/nexus/mail.py` |
| serwer poczty portalu (SMTP) | adres odbiorcy, imię z profilu, temat i treść korespondencji stałej: wiadomości portalu (formularz kontaktu, wycofanie publikacji stron) | gdy `DANACO_NEXUS_1_PORTAL_MAIL_SENDER=smtp` i konto poczty jest skonfigurowane; inaczej `NadawcaDoDziennika` zapisuje w dzienniku odbiorcę, kod i temat (bez treści z odsyłaczem) i nic nie wysyła | `backend/nexus/portal/mail_portal.py` (`NadawcaSmtp`, `nadawca`), `backend/nexus/portal/queue_mail.py` |

Stan klucza mowy na tym serwerze: plik `dane/app/google-api-key` istnieje (40 B, prawa 600),
a `.env.example` ustawia go domyślnie — czyli kierunek „Google Cloud” jest aktywny, nie hipotetyczny.

**Czego w tej tabeli nie ma i dlaczego.** Chmura osobista i kalendarz CalDAV korzystają
z `settings.chmura_url`, domyślnie `http://127.0.0.1:8940` (`backend/nexus/config.py:49`), czyli
z Nextcloud działającego na tym samym serwerze. To nie jest wyjście na zewnątrz i sekcja „Dane poza bazą relacyjną”
opisuje je jako magazyn własny. Kierunkiem zewnętrznym stają się dopiero wtedy, gdy
`DANACO_NEXUS_1_CLOUD_URL` wskaże obcy serwer — wtedy trzeba je dopisać tutaj i do rejestru czynności.

Klient nie wczytuje żadnego skryptu ani kroju z serwera zewnętrznego — kroje i tła są
serwowane z katalogu aplikacji, co opisuje `marka/design-system/deployment.md`, sekcja „Kroje”. Nie dotyczy
to stron publikowanych modułem Twórca stron pod `/s/<adres>`: `SITE_CSP`
(`backend/nexus/api/modules/pages.py:35-44`) dopuszcza w nich skrypty z unpkg.com,
cdn.jsdelivr.net, cdnjs.cloudflare.com, esm.sh i cdn.tailwindcss.com oraz `connect-src https:`.
Treść tych stron układa użytkownik i to on za nią odpowiada.

### Przegląd dzienników aplikacji pod kątem treści rozmów i sekretów (11.10.2026)

Wynik lektury kodu (bez uruchomienia): `backend/nexus/logging_setup.py` maskuje adresy e-mail i poświadczenia w adresach;
treść wiadomości i odpowiedzi modelu nie trafia do dzienników wywołań `logger.*` w `agent/runner.py` ani w
`mcp_server.py` (zapisują identyfikatory przebiegu, nazwy narzędzi, liczniki, powody). Dwa miejsca mogły wypuścić fragment
treści i zostały zawężone: ogon komunikatu błędu CLI (z 2000 do 500 znaków, `agent/runner.py`) oraz zawartość wiersza
standardowego wyjścia CLI spoza JSON (poziom DEBUG; teraz tylko liczba bajtów). Dziennik wykonań narzędzi
(`tool_calls`) jest w bazie, nie w dzienniku. Przegląd próbki z production (kryterium 3.5) czeka na sesję z prawami roota.

## 6. Wartości liczbowe przytoczone w dokumentach

| Wartość w dokumencie | Stała | Plik |
|---|---|---|
| sesja aplikacji 30 dni | `session_days` | `backend/nexus/config.py` |
| plik do 2 GB | `upload_limit_mb` | `backend/nexus/config.py` |
| przestrzeń konta według planu (limity podaje Home) | `przestrzen_mb` | `backend/nexus/payments/permissions.py`, sprawdzenie `backend/nexus/api/files.py` przez `limity_uzytkownika` |
| kredyty: 1 za 1000 żetonów wejścia, 5 za 1000 wyjścia, minimum 1 za przebieg | `DOMYSLNIE_1K_WEJSCIE`, `DOMYSLNIE_1K_WYJSCIE`, `DOMYSLNIE_MINIMUM` | `backend/nexus/payments/credits.py` |
| zadanie do 24 godzin (1440 minut) | `run_timeout_minutes` | `backend/nexus/config.py` |
| model domyślny i zapasowy | `claude_model`, `claude_fallback_model` | `backend/nexus/config.py` |

---

*Koniec dokumentu. Mapa danych w kodzie — wersja 1.0, 2026-09-20.*

---
*Danaco Nexus — Personal AI Workspace · wersja 1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone.*
*Kontakt: support@danaco-nexus.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
