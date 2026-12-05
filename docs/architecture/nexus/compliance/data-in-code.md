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
`rg -n "__tablename__" services/nexus-api/nexus/models services/nexus-api/nexus/db.py services/nexus-api/nexus/payments`.

Kolumnę `owner_id` mają `conversations`, `files`, `sessions`, `device_tokens`, `research_collections`
oraz `obciazenia_home` (zdefiniowane w modelach, schemat zakładają migracje Alembic). Czego ta kolumna nie
obejmuje, mówi sekcja „Braki rejestru” rejestru czynności.

| Tabela | Plik | Dane osobowe | Czynność |
|---|---|---|---|
| `portal_messages` | `services/nexus-api/nexus/models/portal.py` | tak | „formularz kontaktu” |
| `portal_content` | `services/nexus-api/nexus/models/portal.py` | nie — treść redakcyjna portalu | — |
| `konta_home` | `services/nexus-api/nexus/models/accounts_home.py` | **tak — adres e-mail, nazwa, plan i rola konta** (pamięć odpowiedzi Home o koncie) | „prowadzenie konta” |
| `logowania_home` | `services/nexus-api/nexus/models/accounts_home.py` | nie — stan logowania w toku (skrót stanu, weryfikator PKCE, nonce), wygasa po kilku minutach | „utrzymanie sesji” |
| `obciazenia_home` | `services/nexus-api/nexus/models/accounts_home.py` | tak — obciążenia kredytów konta czekające na zaksięgowanie w Home | „kredyty konta” |
| `zgody` | `services/nexus-api/nexus/models/consents.py` | tak — rejestr zgód konta (rodzaj, wersja treści, czas udzielenia i wycofania); usuwana z kontem | „Wizerunek na zdjęciach i nagraniach użytkownika” |
| `oidc_hasla_chmury` | `services/nexus-api/nexus/models/nexus_one.py` | tak — hasła WebDAV urządzeń konta | „poczta, kalendarz i chmura” |
| `lejek_zrodla_wejscia` | `services/nexus-api/nexus/models/funnel.py` | tak — źródło wejścia konta (UTM, strona wejścia, domena odsyłająca) | „prowadzenie konta” |
| `lejek_zdarzenia` | `services/nexus-api/nexus/models/funnel.py` | tak — zdarzenia lejka powiązane z kontem | „prowadzenie konta” |
| `module_jobs` | `services/nexus-api/nexus/models/creative.py` | tak — zadania modułów twórczych: dane wejściowe i wynik | „praca agenta na materiałach” |
| `agenci_uzytkownika` | `services/nexus-api/nexus/models/agents.py` | tak — treść pracy (własne opisy agentów konta) | wymaga przeglądu |
| `pliki_katalogi` | `services/nexus-api/nexus/models/files.py` | tak — nazwy i opisy katalogów konta | wymaga przeglądu |
| `ustawienia_konta` | `services/nexus-api/nexus/models/settings.py` | tak — preferencje konta | wymaga przeglądu |
| `rodziny`, `rodziny_czlonkowie`, `rodziny_zaproszenia`, `rodziny_zasady_dzieci` | `services/nexus-api/nexus/models/families_organizations.py` | tak — przynależność kont do rodziny, role, adres e-mail osoby zaproszonej, skrót kodu zaproszenia, ustawienia profilu dziecka | „rodziny i organizacje” |
| `organizacje`, `organizacje_czlonkowie`, `organizacje_zaproszenia`, `organizacje_zasady` | `services/nexus-api/nexus/models/families_organizations.py` | tak — przynależność kont do organizacji, role, adres e-mail osoby zaproszonej, skrót kodu zaproszenia, zasady Chromium | „rodziny i organizacje” |
| `audit_log` | `services/nexus-api/nexus/models/audit.py` | tak — dziennik audytowy tylko do dopisywania: podmiot (sesja, urządzenie, aplikacja, agent), identyfikator konta, działanie, przedmiot, wynik, adres klienta, `run_id` | „dziennik audytowy” |
| `nadzor_zdarzenia` | `services/nexus-api/nexus/models/families_organizations.py` | tak — dziennik zmian ustawień rodzin i organizacji (konto wykonujące, rodzaj zmiany) | „rodziny i organizacje” |
| `poczta_skrzynki`, `poczta_skrzynki_hasla` | `services/nexus-api/nexus/models/mailboxes.py`, `services/nexus-api/nexus/mailboxes/model.py` | tak — adres skrzynki założonej wcześniej przez Nexusa w domenie `nexus.mail.pl`, stan, zajętość, identyfikatory haseł aplikacji i ich etykiety (same hasła są tylko na serwerze poczty); Nexus nowych skrzynek nie zakłada (skrzynkę zakłada rejestracja w Nexus Home) | „poczta, kalendarz i chmura” |
| `poczta_skrzynki_nagrobki` | `services/nexus-api/nexus/models/mailboxes.py`, `services/nexus-api/nexus/mailboxes/model.py` | nie — skrót adresu usuniętej skrzynki i data usunięcia (rezerwacja adresu, bez danych osoby) | „poczta, kalendarz i chmura” |
| `sessions` | `services/nexus-api/nexus/db.py` | tak | „utrzymanie sesji” |
| `settings` | `services/nexus-api/nexus/db.py` | skrót hasła administratora | „utrzymanie sesji” |
| `device_tokens` | `services/nexus-api/nexus/db.py` | tak | „klucze urządzeń” |
| `conversations` | `services/nexus-api/nexus/db.py` | tak — treść pracy | „praca agenta na materiałach” |
| `messages` | `services/nexus-api/nexus/db.py` | tak — treść pracy | „praca agenta na materiałach” |
| `files` | `services/nexus-api/nexus/db.py` | tak — metadane; treść w magazynie plików | „praca agenta na materiałach” |
| `runs` | `services/nexus-api/nexus/db.py` | pośrednio — status i zużycie tokenów | „praca agenta na materiałach” |
| `run_events` | `services/nexus-api/nexus/db.py` | tak — zdarzenia przebiegu | „praca agenta na materiałach” |
| `tool_calls` | `services/nexus-api/nexus/db.py` | tak — dane wejściowe narzędzi | „praca agenta na materiałach” |
| `research_collections` | `services/nexus-api/nexus/models/research.py` | tak — materiały użytkownika | „praca agenta na materiałach” |
| `research_sources` | `services/nexus-api/nexus/models/research.py` | tak — materiały użytkownika | „praca agenta na materiałach” |
| `research_notes` | `services/nexus-api/nexus/models/research.py` | tak — materiały użytkownika | „praca agenta na materiałach” |
| `research_reports` | `services/nexus-api/nexus/models/research.py` | tak — materiały użytkownika | „praca agenta na materiałach” |
| `biuro_oczekujace` | `services/nexus-api/nexus/models/office.py` | tak — treść wiadomości do wysłania | „praca agenta na materiałach” |
| `push_subscriptions` | `services/nexus-api/nexus/models/push.py` | tak | „powiadomienia” |
| `poczta_kolejka` | `services/nexus-api/nexus/models/correspondence.py` | **tak — adres odbiorcy i zmienne wiadomości** (między innymi adres IP i urządzenie przy nowym logowaniu, odsyłacz zaproszenia do grupy) do chwili wysyłki; potem sam kod, odbiorca i stan, kasowane po 400 dniach | wymaga przeglądu |

## 2. Ciasteczka

| Nazwa | Stała w kodzie | Plik | Czas życia | Zasięg |
|---|---|---|---|---|
| `nexus_session` | `COOKIE_NAME` | `services/nexus-api/nexus/api/auth.py` | `settings.session_days` — domyślnie 30 dni | `/` |
| `nexus_logowanie_home` | `CIASTECZKO_LOGOWANIA` | `services/nexus-api/nexus/api/auth.py` | `CZAS_LOGOWANIA` (`services/nexus-api/nexus/home/login.py`) — 10 minut | `/api/auth/home` |

Obie ustawiane są z `httponly=True` i `samesite="lax"`, a flaga `secure`
pochodzi z `settings.cookie_secure` (domyślnie włączona) — nie z tego, czy połączenie jest
szyfrowane. Innych ciasteczek kod nie ustawia — sprawdzenie: `rg "set_cookie" services/nexus-api/nexus`.

`nexus_session` dostaje `domain=settings.cookie_domain or None` (`auth.py`). Przy
`DANACO_NEXUS_1_COOKIE_DOMAIN=danaco-nexus.pl` (`.env.example`) zasięg obejmuje domenę wraz z poddomenami, w tym
`cloud.danaco-nexus.pl` — to jest mechanizm logowania jednokrotnego do chmury. `nexus_logowanie_home`
ograniczony jest ścieżką.

## 3. Pamięć przeglądarki

| Klucz | Plik | Rodzaj | Zawartość |
|---|---|---|---|
| `nexus-theme` | `apps/nexus-web/src/theme.ts` | `localStorage` | wybrany motyw |
| `nexus-voice` | `apps/nexus-web/src/voice/voice-mode.tsx` | `localStorage` | wybrany głos czytania |
| `nexus.research.preferencje` | `apps/nexus-web/src/modules/research/index.tsx` | `localStorage` | rodzaj i głębokość badania |
| `dn-ladowanie` | `apps/nexus-web/public/loading/loading.js:7`, zapis `:32-33` | `sessionStorage` | wartość `"1"` — ekran ładowania pokazał się już w tej sesji |
| `nexus-share` | `apps/nexus-web/public/share-target.js:5`, zapis `:14-31`, odczyt i kasowanie `apps/nexus-web/src/share.ts:14-28` | `Cache Storage` | pliki i tekst przekazane do Nexusa przez Web Share Target, do czasu odebrania przez aplikację |
| pamięć podręczna powłoki | `apps/nexus-web/vite.config.ts:89-91` (Workbox) | `Cache Storage` | pliki statyczne aplikacji, bez danych użytkownika |

Innych wpisów klient nie zapisuje — sprawdzenie:
`rg --no-ignore "localStorage|sessionStorage|indexedDB|caches.open" apps/nexus-web/src apps/nexus-web/public`.
Bez członu `caches.open` wyszukiwanie pomija `nexus-share`, a to jedyny zasobnik przeglądarki,
w którym leżą pliki użytkownika — informacja o cookie (rozdz. 3) musi go wymieniać.
Przełącznik `--no-ignore` jest konieczny: katalog `apps/nexus-web/public/loading/` jest wyłączony
w `.gitignore:41`, bo skrypt pochodzi z pakietu marki i kopiuje go `apps/nexus-web/scripts/assets.py:48`.
Bez tego przełącznika wyszukiwanie pomija `dn-ladowanie` i daje obraz niepełny.

Zapis `dn-ladowanie` wykonuje się przy każdym wejściu na stronę, bo skrypt jest wpięty
w `apps/nexus-web/index.html:93` (`<script src="/loading/loading.js" data-raz="sesja">`).
Każdy odczyt i zapis jest w bloku `try`, więc blokada pamięci przeglądarki nie psuje aplikacji.

## 4. Dane poza bazą relacyjną

| Miejsce | Zawartość | Skąd |
|---|---|---|
| `data_dir/files` | treść przesłanych i wytworzonych plików | `services/nexus-api/nexus/storage.py`, `file_service.py` |
| `data_dir/work` | pliki tymczasowe zadań narzędzi | `services/nexus-api/nexus/tools/base.py` |
| kolekcja `nexus_documents` w bazie wektorowej | fragmenty dokumentów i ich osadzenia | `services/nexus-api/nexus/knowledge.py` |
| `claude_profile_dir` | profil Claude Code CLI wraz z tokenem konta | `services/nexus-api/nexus/agent/runner.py` |
| plik konfiguracji poczty — osobny dla każdego konta użytkownika (`mail/<konto>.json`; konto administratora zostaje przy pliku sprzed podziału) | login, hasło i adresy serwerów skrzynki, w postaci czytelnej, prawa 600 | `services/nexus-api/nexus/mail.py` (`config_path`, `save_accounts`), `settings.poczta_config_file` |
| chmura osobista Nextcloud (`chmura_url`, domyślnie `http://127.0.0.1:8940`) | pliki i foldery użytkownika wraz z treścią | `services/nexus-api/nexus/cloud_service.py`, `services/nexus-api/nexus/config.py:49-52` |
| kalendarze CalDAV tej samej chmury (`/remote.php/dav/calendars/<user>/`) | wydarzenia wraz z terminem, opisem, miejscem i uczestnikami | `services/nexus-api/nexus/calendar.py` (`CalendarClient`) |
| `chmura_token_file` | hasło aplikacji do konta Nextcloud (chmura i kalendarz) | `services/nexus-api/nexus/config.py` (`chmura_token_file`) |
| `voice_google_key_file` | klucz API Google Cloud dla mowy; jego obecność włącza wysyłkę nagrań do Google | `services/nexus-api/nexus/config.py:57`, `services/nexus-api/nexus/voice_google.py` (`available`) |
| katalog roboczy `work_dir` — nagranie rozmowy głosowej | plik nagrania z mikrofonu, kasowany po rozpoznaniu (`NamedTemporaryFile`) | `services/nexus-api/nexus/api/voice.py:59-73` |

## 5. Wyjście danych na zewnątrz

| Kierunek | Co wychodzi | Kiedy | Plik |
|---|---|---|---|
| Anthropic | treść bieżącego zadania, fragmenty plików, wyniki narzędzi, polecenie systemowe | przy każdym poleceniu dla agenta | `services/nexus-api/nexus/agent/runner.py` |
| Anthropic | zapytanie wyszukiwania i adres strony | gdy agent użyje `WebSearch` lub `WebFetch` | `services/nexus-api/nexus/agent/runner.py` (`WEB_TOOLS`) |
| Google Cloud — Speech-to-Text | nagranie z mikrofonu (FFmpeg przekodowuje je na 16 kHz mono PCM) i kod języka; punkt końcowy `https://speech.googleapis.com/v1/speech:recognize` | przy **każdej** transkrypcji rozmowy głosowej, o ile `GoogleSpeech.available()` znajdzie klucz; model lokalny Whisper jest zapasem | `services/nexus-api/nexus/voice.py:97-99`, `services/nexus-api/nexus/voice_google.py:24` |
| Google Cloud — Text-to-Speech | tekst, który agent ma przeczytać na głos; punkt końcowy `https://texttospeech.googleapis.com/v1` | gdy wybrany głos ma przedrostek `google:` (takie są wszystkie głosy chmurowe na liście) | `services/nexus-api/nexus/voice.py:179-181`, `services/nexus-api/nexus/voice_google.py:23` |
| wyszukiwarka i serwisy naukowe | zapytanie i adres strony, bezpośrednio z serwera Danaco | zadanie badawcze | `services/nexus-api/nexus/research/web.py` |
| Nexus Home | kod autoryzacji i identyfikator konta; obciążenia kredytów za zakończoną pracę (konto, liczba kredytów, opis) | logowanie przez OIDC i rozliczenie pracy; płatności (Stripe) obsługuje wyłącznie Home | `services/nexus-api/nexus/home/login.py`, `services/nexus-api/nexus/home/settlement.py` |
| dostawca powiadomień przeglądarki | punkt odbioru i zaszyfrowana treść powiadomienia | wysyłka powiadomienia | `services/nexus-api/nexus/push_service.py` |
| serwer poczty użytkownika (IMAP i SMTP) | treść czytanych i wysyłanych wiadomości wraz z załącznikami; wysyłka po zatwierdzeniu działania | praca w module Poczta | `services/nexus-api/nexus/mail.py` |
| serwer poczty portalu (SMTP) | adres odbiorcy, imię z profilu, temat i treść korespondencji stałej: wiadomości portalu (formularz kontaktu, wycofanie publikacji stron) | gdy `DANACO_NEXUS_1_PORTAL_MAIL_SENDER=smtp` i konto poczty jest skonfigurowane; inaczej `NadawcaDoDziennika` zapisuje w dzienniku odbiorcę, kod i temat (bez treści z odsyłaczem) i nic nie wysyła | `services/nexus-api/nexus/portal/mail_portal.py` (`NadawcaSmtp`, `nadawca`), `services/nexus-api/nexus/portal/queue_mail.py` |

Stan klucza mowy na tym serwerze: plik `dane/app/google-api-key` istnieje (40 B, prawa 600),
a `.env.example` ustawia go domyślnie — czyli kierunek „Google Cloud” jest aktywny, nie hipotetyczny.

**Czego w tej tabeli nie ma i dlaczego.** Chmura osobista i kalendarz CalDAV korzystają
z `settings.chmura_url`, domyślnie `http://127.0.0.1:8940` (`services/nexus-api/nexus/config.py:49`), czyli
z Nextcloud działającego na tym samym serwerze. To nie jest wyjście na zewnątrz i sekcja „Dane poza bazą relacyjną”
opisuje je jako magazyn własny. Kierunkiem zewnętrznym stają się dopiero wtedy, gdy
`DANACO_NEXUS_1_CLOUD_URL` wskaże obcy serwer — wtedy trzeba je dopisać tutaj i do rejestru czynności.

Klient nie wczytuje żadnego skryptu ani kroju z serwera zewnętrznego — kroje i tła są
serwowane z katalogu aplikacji, co opisuje `design/brand/nexus/design-system/deployment.md`, sekcja „Kroje”. Nie dotyczy
to stron publikowanych modułem Twórca stron pod `/s/<adres>`: `SITE_CSP`
(`services/nexus-api/nexus/api/modules/pages.py:35-44`) dopuszcza w nich skrypty z unpkg.com,
cdn.jsdelivr.net, cdnjs.cloudflare.com, esm.sh i cdn.tailwindcss.com oraz `connect-src https:`.
Treść tych stron układa użytkownik i to on za nią odpowiada.

### Przegląd dzienników aplikacji pod kątem treści rozmów i sekretów (11.10.2026)

Wynik lektury kodu (bez uruchomienia): `services/nexus-api/nexus/logging_setup.py` maskuje adresy e-mail i poświadczenia w adresach;
treść wiadomości i odpowiedzi modelu nie trafia do dzienników wywołań `logger.*` w `agent/runner.py` ani w
`mcp_server.py` (zapisują identyfikatory przebiegu, nazwy narzędzi, liczniki, powody). Dwa miejsca mogły wypuścić fragment
treści i zostały zawężone: ogon komunikatu błędu CLI (z 2000 do 500 znaków, `agent/runner.py`) oraz zawartość wiersza
standardowego wyjścia CLI spoza JSON (poziom DEBUG; teraz tylko liczba bajtów). Dziennik wykonań narzędzi
(`tool_calls`) jest w bazie, nie w dzienniku. Przegląd próbki z production (kryterium 3.5) czeka na sesję z prawami roota.

## 6. Wartości liczbowe przytoczone w dokumentach

| Wartość w dokumencie | Stała | Plik |
|---|---|---|
| sesja aplikacji 30 dni | `session_days` | `services/nexus-api/nexus/config.py` |
| plik do 2 GB | `upload_limit_mb` | `services/nexus-api/nexus/config.py` |
| przestrzeń konta według planu (limity podaje Home) | `przestrzen_mb` | `services/nexus-api/nexus/payments/permissions.py`, sprawdzenie `services/nexus-api/nexus/api/files.py` przez `limity_uzytkownika` |
| kredyty: 1 za 1000 żetonów wejścia, 5 za 1000 wyjścia, minimum 1 za przebieg | `DOMYSLNIE_1K_WEJSCIE`, `DOMYSLNIE_1K_WYJSCIE`, `DOMYSLNIE_MINIMUM` | `services/nexus-api/nexus/payments/credits.py` |
| zadanie do 24 godzin (1440 minut) | `run_timeout_minutes` | `services/nexus-api/nexus/config.py` |
| model domyślny i zapasowy | `claude_model`, `claude_fallback_model` | `services/nexus-api/nexus/config.py` |

---

*Koniec dokumentu. Mapa danych w kodzie — wersja 1.0, 2026-09-20.*

---
*Danaco Nexus — Personal AI Workspace · wersja 1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone.*
*Kontakt: support@danaco-nexus.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
