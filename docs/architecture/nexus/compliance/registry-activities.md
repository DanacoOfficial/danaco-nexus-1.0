<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/architecture/nexus/compliance/registry-activities.md -->
<!-- Responsibility:   Documents registry-activities.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Danaco Nexus — Rejestr czynności przetwarzania

| | |
|---|---|
| **Produkt** | Danaco Nexus |
| **Rodzaj** | Personal AI Workspace |
| **Producent** | Danaco Holding Group Sp. z o.o. |
| **Twórca** | Danaco Holding Group Sp. z o.o. (Dariusz Naharnowicz) |
| **Wersja** | 1.0 |
| **Status** | Deweloperski |
| **Data** | 2026-10-12 |

**Informacje szczegółowe dokumentu:**

| | |
|---|---|
| **Tytuł** | Rejestr czynności przetwarzania danych osobowych — art. 30 ust. 1 RODO |
| **Klasa dokumentu** | Rejestr |
| **Odbiorcy** | administrator danych · radca prawny · organ nadzorczy |
| **Przeznaczenie** | Wykazuje czynności przetwarzania prowadzone przez produkt Danaco Nexus wraz z celem, podstawą prawną, kategoriami osób i danych, odbiorcami oraz terminem usunięcia. |
| **Zakres** | Portal produktowy, aplikacja Nexus, rozmowa głosowa, poczta, kalendarz i chmura osobista, rozliczenie kredytów, powiadomienia, strony publikowane przez użytkowników |
| **Poza zakresem** | Przetwarzanie prowadzone przez użytkownika na własnych materiałach — tam administratorem pozostaje użytkownik |
| **Dokument nadrzędny** | [Zgodność prawna produktu](README.md) |
| **Źródła normatywne** | `services/nexus-api/nexus/models/**` · `services/nexus-api/nexus/db.py` · `services/nexus-api/nexus/home/**` · `services/nexus-api/nexus/payments/credits.py` |
| **Zasada nadrzędna** | Rejestr wymienia wyłącznie czynności prowadzone przez kod, który istnieje w repozytorium. Czynność planowana trafia do rejestru dopiero razem ze swoim kodem. |

**Stan po przeniesieniu kont do Nexus Home (11.10.2026).** Czynności „prowadzenie konta”, „utrzymanie sesji”, „odzyskiwanie hasła”, „formularz kontaktu”, „sprzedaż planów” i „konto próbne” (konto klienta, sesje portalu,
odzyskiwanie hasła, płatności, konto próbne i pokaz) wykonuje Nexus Home; zachowane tu opisy dotyczą stanu sprzed przeniesienia
i wymagają przeglądu razem z rejestrem Home. W Nexusie pozostają: praca agenta, model, powiadomienia,
klucze urządzeń, głos, poczta i chmura, kredyty i dalsze.

## Spis treści

1. [Administrator i dane kontaktowe](#1-administrator-i-dane-kontaktowe)
2. [Czynności przetwarzania](#2-czynności-przetwarzania)
3. [Role administratora i podmiotu przetwarzającego](#3-role-administratora-i-podmiotu-przetwarzającego)
4. [Środki techniczne i organizacyjne](#4-środki-techniczne-i-organizacyjne)
5. [Braki rejestru](#5-braki-rejestru)

---

## 1. Administrator i dane kontaktowe

| Pozycja | Wartość |
|---|---|
| Administrator | Danaco Holding Group Sp. z o.o. |
| Siedziba i adres | ul. Gen. J. Hallera 81, 43-400 Cieszyn |
| Dane rejestrowe | KRS 0000882447, NIP 5482734802, REGON 388115432 (dane potwierdzone przez właściciela 28.09.2026); sąd rejestrowy i kapitał zakładowy — do dopisania z odpisu KRS |
| Kontakt w sprawach danych | support@danaco-nexus.pl |
| Inspektor ochrony danych | nie wyznaczono; stan bez zmiany (rozstrzygnięcie właściciela z 12.10.2026) — dokument nie twierdzi ani że inspektor jest, ani że nie jest wymagany; [DPA.md, sekcja „Stan spraw pozostałych”](dpa.md#4-stan-spraw-pozostałych) |

## 2. Czynności przetwarzania

### Prowadzenie konta klienta portalu

| Pozycja | Treść |
|---|---|
| Cel | Rejestracja, logowanie, prowadzenie profilu, wgląd w plan i faktury |
| Podstawa prawna | art. 6 ust. 1 lit. b RODO |
| Kategorie osób | klienci i osoby rejestrujące konto |
| Kategorie danych | adres poczty, skrót hasła (Argon2), imię lub nazwa, nazwa firmy, kod planu, daty założenia, zmiany i ostatniego logowania |
| Miejsce w kodzie | konto prowadzi Nexus Home; w Nexusie pamięć odpowiedzi Home o koncie — tabela `konta_home` (`services/nexus-api/nexus/models/accounts_home.py`) |
| Odbiorcy | brak |
| Przekazanie poza EOG | nie |
| Termin usunięcia | natychmiast po usunięciu konta w Nexus Home: zdarzenie Home uruchamia `usuwanie_konta.usun_dane_konta` (rozmowy, pliki, baza wiedzy, strony, projekty, poczta, kalendarze, chmura, sesje aplikacji, wpisy audytu); dokumenty rozliczeniowe zostają w Nexus Home |

### Utrzymanie sesji i ochrona logowania

| Pozycja | Treść |
|---|---|
| Cel | Utrzymanie zalogowania, wygaszanie sesji bezczynnych, ograniczenie tempa prób logowania i odzyskiwania hasła |
| Podstawa prawna | art. 6 ust. 1 lit. b oraz art. 6 ust. 1 lit. f RODO |
| Kategorie osób | klienci portalu, użytkownik aplikacji |
| Kategorie danych | skrót tokenu sesji, adres IP (do 64 znaków), nagłówek User-Agent (do 300 znaków), daty założenia, ostatniej aktywności i wygaśnięcia |
| Miejsce w kodzie | tabela `sessions` — `services/nexus-api/nexus/db.py`; sesje portalu prowadzi Nexus Home |
| Odbiorcy | brak |
| Przekazanie poza EOG | nie |
| Termin usunięcia | do wygaśnięcia sesji aplikacji (30 dni); wygasłe sesje kasuje `usuwanie_konta.sprzataj_przeterminowane`; sesje portalu i ich wygaszanie prowadzi Nexus Home |

### Odzyskiwanie hasła i potwierdzenie adresu poczty

| Pozycja | Treść |
|---|---|
| Cel | Wydanie jednorazowego tokenu: do ustawienia nowego hasła oraz do potwierdzenia, że adres poczty należy do zakładającego konto |
| Podstawa prawna | art. 6 ust. 1 lit. b RODO |
| Kategorie osób | klienci portalu |
| Kategorie danych | skrót tokenu (SHA-256), daty utworzenia, wygaśnięcia i użycia, powiązanie z kontem |
| Miejsce w kodzie | prowadzi Nexus Home; w Nexusie nie ma tabel odzyskiwania hasła ani potwierdzeń adresu |
| Odbiorcy | dostawca serwera SMTP użytego do wysyłki wiadomości, jeżeli wysyłka jest włączona |
| Przekazanie poza EOG | zależne od wybranego serwera poczty |
| Termin usunięcia | do użycia tokenu albo do wygaśnięcia: odzyskiwanie hasła domyślnie 30 minut, potwierdzenie adresu 24 godziny (`konta.POTWIERDZENIE_WAZNE`) |

### Obsługa formularza kontaktu

| Pozycja | Treść |
|---|---|
| Cel | Odpowiedź na zapytanie wysłane z portalu |
| Podstawa prawna | art. 6 ust. 1 lit. f RODO — obsługa zapytania nadawcy |
| Kategorie osób | osoby piszące przez formularz |
| Kategorie danych | imię lub nazwa, adres poczty, temat, treść wiadomości, data, stan obsługi |
| Miejsce w kodzie | tabela `portal_messages` — `services/nexus-api/nexus/models/portal.py` |
| Odbiorcy | brak |
| Przekazanie poza EOG | nie |
| Termin usunięcia | do załatwienia sprawy, następnie przez okres przedawnienia roszczeń |

### Praca agenta na materiałach użytkownika

| Pozycja | Treść |
|---|---|
| Cel | Wykonanie zadania zleconego agentowi: rozmowa, praca na plikach, rozpoznawanie tekstu, konwersje, transkrypcja wgranych nagrań, wyszukiwanie po znaczeniu. Rozmowę głosową opisuje „rozmowa głosowa”, a pracę z pocztą, kalendarzem i chmurą osobistą — „poczta, kalendarz i chmura” |
| Podstawa prawna | art. 6 ust. 1 lit. b RODO; wobec danych osób trzecich zawartych w materiałach administratorem pozostaje użytkownik |
| Kategorie osób | użytkownik oraz osoby, których dane znajdują się w przekazanych materiałach |
| Kategorie danych | rozmowy i wiadomości, pliki wraz z treścią, metadane plików (nazwa, typ, rozmiar, SHA-256), wywołania narzędzi z danymi wejściowymi, przebiegi zadań i zużycie tokenów, fragmenty dokumentów i ich osadzenia w bazie wektorowej, materiały modułu badawczego |
| Rozdzielenie kont | rozmowy, pliki, sesje, klucze urządzeń, subskrypcje push, działania oczekujące i kolekcje modułu badawczego mają kolumnę `owner_id` (`db.py:45-52`, `models/research.py:28`); zapytania ograniczają się do konta z sesji (`auth.wlasciciel`). Przestrzeń jednego konta wyznacza jego plan z Nexus Home: 0 MB w planie bezpłatnym, 100 MB, 1 GB albo 2 GB w planach płatnych (limity z Nexus Home: `payments/permissions.py:limity_uzytkownika`, sprawdzenie `api/files.py`). Wyjątki opisuje rozdz. 5 |
| Miejsce w kodzie | tabele `conversations`, `messages`, `files`, `runs`, `run_events`, `tool_calls` — `services/nexus-api/nexus/db.py`; `research_*` — `services/nexus-api/nexus/models/research.py`; kolekcja `nexus_documents` w bazie wektorowej |
| Odbiorcy | Anthropic — w zakresie treści bieżącego zadania |
| Przekazanie poza EOG | tak, w zakresie „przekazanie treści do modelu” |
| Termin usunięcia | do usunięcia przez użytkownika |

### Przekazanie treści zadania do modelu Claude

| Pozycja | Treść |
|---|---|
| Cel | Rozumowanie i planowanie wykonywane przez model językowy na polecenie użytkownika |
| Podstawa prawna | art. 6 ust. 1 lit. b RODO — element usługi zamówionej przez użytkownika |
| Kategorie osób | użytkownik oraz osoby, których dane znajdują się w przekazanych materiałach |
| Kategorie danych | treść wiadomości do agenta, fragmenty i podglądy czytanych plików, wyniki narzędzi, historia bieżącej rozmowy, stałe polecenie systemowe; przy pracy z siecią także zapytanie wyszukiwania, adres strony oraz — przy pracy w przeglądarce (`browser_*`) — tekst i wykaz elementów odwiedzanej strony, a gdy użytkownik o to poprosi, treść wpisywana w jej pola |
| Czego nie obejmuje | pełna treść plików niepotrzebnych do zadania, baza wiedzy i indeks znaczeniowy, hasła i skróty haseł, tokeny sesji, klucze urządzeń, dane kont i rozliczeń |
| Miejsce w kodzie | `services/nexus-api/nexus/agent/runner.py`, `services/nexus-api/nexus/agent/prompt.py`; praca w przeglądarce — `services/nexus-api/nexus/tools/browser.py`, `services/nexus-api/nexus/creative/browser.py`; model domyślny i zapasowy — `services/nexus-api/nexus/config.py` |
| Odbiorcy | Anthropic |
| Przekazanie poza EOG | tak — instrument zależy od umowy dla silnika, której rodzaj ocenia radca prawny ([DPA.md](dpa.md), sekcja „Silnik: rodzaj konta rozstrzyga o umowie”); pole wyboru w Home jej nie obejmuje |
| Termin usunięcia | po stronie Anthropic według warunków konta, na które zalogowany jest Claude Code CLI |

### Sprzedaż planów i rozliczenia

| Pozycja | Treść |
|---|---|
| Cel | Zakup planu, rozliczenie subskrypcji, wystawienie i udostępnienie faktury |
| Podstawa prawna | art. 6 ust. 1 lit. b RODO oraz art. 6 ust. 1 lit. c RODO |
| Kategorie osób | klienci kupujący plan płatny |
| Kategorie danych | identyfikator użytkownika, kod planu, okres, stan subskrypcji, identyfikatory klienta i subskrypcji w Stripe, numer, kwota i stan faktury, adresy dokumentu, kod rabatowy, treść zdarzeń rozliczeniowych |
| Miejsce w kodzie | plany, subskrypcje, faktury i zdarzenia Stripe prowadzi Nexus Home; w Nexusie tylko `services/nexus-api/nexus/payments/credits.py` i `services/nexus-api/nexus/home/settlement.py` |
| Odbiorcy | Stripe |
| Przekazanie poza EOG | tak — instrument ze standardowej umowy powierzenia dostawcy, którą użytkownik przyjmuje przy zakładaniu konta w Nexus Home; wpisywany po wdrożeniu pola wyboru ([DPA.md](dpa.md)) |
| Termin usunięcia | faktury i dane rozliczeniowe przez okres wymagany przepisami podatkowymi i o rachunkowości |

Numery kart płatniczych nie są przyjmowane ani przechowywane przez Nexusa; dane karty
klient podaje bezpośrednio w kasie Stripe.

### Powiadomienia w przeglądarce

| Pozycja | Treść |
|---|---|
| Cel | Powiadomienie o zakończonym zadaniu agenta |
| Podstawa prawna | art. 6 ust. 1 lit. a RODO — zgoda udzielona w przeglądarce |
| Kategorie osób | użytkownicy, którzy włączyli powiadomienia |
| Kategorie danych | adres punktu odbioru, klucze `p256dh` i `auth`, nazwa urządzenia, nagłówek User-Agent, data ostatniej wysyłki, liczba błędów |
| Miejsce w kodzie | tabela `push_subscriptions` — `services/nexus-api/nexus/models/push.py`; wysyłka — `services/nexus-api/nexus/push_service.py` |
| Odbiorcy | dostawca usługi powiadomień przeglądarki |
| Przekazanie poza EOG | tak, zależnie od przeglądarki |
| Termin usunięcia | do wycofania zgody albo do trwałego błędu doręczenia |

### Klucze urządzeń

| Pozycja | Treść |
|---|---|
| Cel | Uwierzytelnienie połączenia pomocniczego: klienta na komputerze, klienta na telefonie i dodatku do przeglądarki. Rodzaj zapisuje kolumna `kind` (`android`, `desktop`, `rozszerzenie`, `inne` — `api/modules/devices.py:25`). Nie są to osobne produkty; usługą jest portal wraz z aplikacją w przeglądarce |
| Podstawa prawna | art. 6 ust. 1 lit. b RODO |
| Kategorie osób | użytkownik aplikacji |
| Kategorie danych | nazwa i rodzaj urządzenia, skrót klucza, data utworzenia i ostatniego użycia, znacznik odwołania |
| Miejsce w kodzie | tabela `device_tokens` — `services/nexus-api/nexus/db.py` |
| Odbiorcy | brak |
| Przekazanie poza EOG | nie |
| Termin usunięcia | do odwołania klucza |

### Konto próbne (wejście bez rejestracji)

Wejście pod `/wyprobuj` prowadzi do założenia konta próbnego w Nexus Home (technicznego, z terminem ważności); Nexus
nie zakłada już takich kont sam. Gość pracuje w pełnej aplikacji, na własnej przestrzeni — czynności przetwarzania
w Nexusie są więc te same co dla zwykłego konta (prowadzenie konta, sesje, odzyskiwanie hasła, formularz kontaktu, praca agenta, model, sprzedaż planów, powiadomienia, klucze urządzeń, rozmowa głosowa, poczta i chmura), tyle że konto ma termin ważności.

| Pozycja | Treść |
|---|---|
| Cel | Udostępnienie produktu do wypróbowania bez rejestracji, przy zachowaniu limitów chroniących serwer |
| Podstawa prawna | art. 6 ust. 1 lit. f RODO — prezentacja produktu i ochrona zasobów |
| Kategorie osób | odwiedzający, który wszedł pod `/wyprobuj` |
| Kategorie danych | w Nexusie: sesja aplikacji, techniczny adres konta (z Home); dalej jak dla konta klienta — rozmowy, pliki, przebiegi. Adres IP i limit kont z jednego adresu obsługuje Nexus Home |
| Miejsce w kodzie | konto próbne zakłada i wygasza Nexus Home; w Nexusie `services/nexus-api/nexus/home/accounts.py` (pamięć odpowiedzi Home o koncie) i `services/nexus-api/nexus/deletion_accounts.py` |
| Odbiorcy | Anthropic — w zakresie „przekazanie treści do modelu” |
| Przekazanie poza EOG | tak, w zakresie „przekazanie treści do modelu” |
| Termin usunięcia | konto próbne wygasa po stronie Nexus Home; dane w Nexusie znikają natychmiast po zdarzeniu Home o usuniętym koncie |

### Rozmowa głosowa i przekazanie nagrania do Google

| Pozycja | Treść |
|---|---|
| Cel | Rozpoznanie wypowiedzi użytkownika z mikrofonu i przeczytanie odpowiedzi agenta na głos |
| Podstawa prawna | art. 6 ust. 1 lit. b RODO — element usługi uruchamianej przez użytkownika |
| Kategorie osób | użytkownik aplikacji oraz osoby, których dane padną w wypowiedzi |
| Kategorie danych | nagranie wypowiedzi z mikrofonu (po przekodowaniu na 16 kHz mono PCM), kod języka, rozpoznany tekst, tekst odpowiedzi czytanej na głos |
| Miejsce w kodzie | `services/nexus-api/nexus/api/voice.py`, `services/nexus-api/nexus/voice.py` (`transcribe`, `speak`), `services/nexus-api/nexus/voice_google.py` |
| Odbiorcy | Google — Cloud Speech-to-Text (`https://speech.googleapis.com/v1/speech:recognize`) i Cloud Text-to-Speech (`https://texttospeech.googleapis.com/v1`) |
| Warunek przekazania | obecność klucza API w pliku `voice_google_key_file` (`GoogleSpeech.available()`, `voice_google.py:61-62`). Klucz na tym serwerze istnieje — `dane/app/google-api-key`, 40 B, prawa 600; `.env.example` ustawia go domyślnie. Przy kluczu Google rozpoznaje mowę **jako pierwszy** (`voice.py:97-99`), a model lokalny Whisper jest zapasem; synteza idzie do Google dla głosów z przedrostkiem `google:` (`voice.py:179-181`) |
| Przekazanie poza EOG | tak — instrument ze standardowej umowy powierzenia dostawcy, którą użytkownik przyjmuje przy zakładaniu konta w Nexus Home; wpisywany po wdrożeniu pola wyboru ([DPA.md](dpa.md)) |
| Termin usunięcia | nagranie w katalogu roboczym kasowane zaraz po rozpoznaniu (`NamedTemporaryFile`, `api/voice.py:59-73`); rozpoznany tekst — jak „praca agenta na materiałach”, gdy użytkownik wyśle go jako wiadomość; po stronie Google według warunków usługi |

### Poczta, kalendarz i chmura osobista

| Pozycja | Treść |
|---|---|
| Cel | Czytanie i wysyłanie wiadomości, odczyt i zmiana wydarzeń kalendarza, praca na plikach chmury osobistej na polecenie użytkownika |
| Podstawa prawna | art. 6 ust. 1 lit. b RODO; wobec danych osób trzecich w korespondencji i wydarzeniach administratorem pozostaje użytkownik |
| Kategorie osób | użytkownik, jego korespondenci, uczestnicy wydarzeń oraz osoby, których dane są w plikach chmury |
| Kategorie danych | dane konta poczty (adres, serwery, login, hasło) w pliku konfiguracji; nagłówki, treść i załączniki wiadomości; wydarzenia wraz z terminem, opisem, miejscem i uczestnikami; nazwy, ścieżki i treść plików chmury; działanie przygotowane do zatwierdzenia wraz z jego treścią; dla skrzynek `@nexus.mail.pl` założonych wcześniej przez Nexusa — adres, stan, zajętość i identyfikatory haseł aplikacji (tabele `poczta_skrzynki*`; nowych skrzynek Nexus nie zakłada, a poczta nie ma limitów) |
| Miejsce w kodzie | `services/nexus-api/nexus/mail.py` (imaplib, smtplib; `mail.config_path` — plik `mail/<konto>.json` osobny dla każdego konta użytkownika, konto administratora zostaje przy pliku sprzed podziału), `services/nexus-api/nexus/calendar.py` (CalDAV), `services/nexus-api/nexus/cloud_service.py` (WebDAV), tabela `biuro_oczekujace` — `services/nexus-api/nexus/models/office.py` |
| Odbiorcy | serwer poczty wskazany w konfiguracji konta (IMAP i SMTP). Chmura i kalendarz to Nextcloud pod `settings.chmura_url`, domyślnie `http://127.0.0.1:8940`, czyli ten sam serwer — bez odbiorcy zewnętrznego, dopóki adres nie zostanie zmieniony |
| Przekazanie poza EOG | zależne od wybranego serwera poczty; chmura i kalendarz — nie, przy adresie domyślnym |
| Termin usunięcia | wiadomości i wydarzenia — po stronie odpowiednio serwera poczty i chmury, do usunięcia przez użytkownika; działanie oczekujące — do zatwierdzenia albo odrzucenia, potem 30 dni historii (`usuwanie_konta.sprzataj_przeterminowane`) |

### Kredyty konta i księga ich zmian

| Pozycja | Treść |
|---|---|
| Cel | Rozliczenie pracy agenta w jednostkach kupionych przez klienta: przydział z planu i z przedłużenia dostępu kwotą, naliczenie za wykonany przebieg, zatrzymanie zleceń przy saldzie wyczerpanym oraz odpowiedź na pytanie „za co zeszły mi kredyty” |
| Podstawa prawna | art. 6 ust. 1 lit. b RODO — rozliczenie usługi zamówionej przez klienta |
| Kategorie osób | klienci korzystający z agenta |
| Kategorie danych | identyfikator konta, saldo, suma przydzielonych i zużytych kredytów; w księdze — zmiana salda, saldo po operacji, powód, opis, identyfikator przebiegu i data |
| Miejsce w kodzie | księgę kredytów prowadzi Nexus Home; w Nexusie tabela `obciazenia_home` (`services/nexus-api/nexus/models/accounts_home.py`) z obciążeniami czekającymi na zaksięgowanie, `services/nexus-api/nexus/payments/credits.py`, `services/nexus-api/nexus/home/settlement.py`; punkt końcowy `GET /api/payments/credits` (dane z Home) |
| Odbiorcy | Stripe — wyłącznie w zakresie zapłaty za plan albo przedłużenie dostępu; sama księga kredytów nie wychodzi na zewnątrz |
| Przekazanie poza EOG | nie |
| Termin usunięcia | przez czas prowadzenia konta, a następnie przez okres rozliczenia subskrypcji i przedawnienia roszczeń — księga jest dowodem naliczenia |

Przelicznik kredytów jest wewnętrzną ceną Danaco (`docs/architecture/nexus/payments/credits.md`). Warunki i limity
po stronie dostawcy modelu nie trafiają ani do interfejsu, ani do komunikatów błędu; pilnuje tego
`services/nexus-api/tests/test_credits.py`.

## 3. Role administratora i podmiotu przetwarzającego

| Zakres | Rola Danaco | Uwaga |
|---|---|---|
| Konto klienta, sesje, rozliczenia, kredyty i ich księga, formularz kontaktu | administrator | dane zbierane przez usługodawcę na własne potrzeby |
| Materiały wgrane przez użytkownika do pracy agenta | podmiot przetwarzający wobec danych osób trzecich zawartych w tych materiałach | administratorem pozostaje użytkownik — zapisano to w rozdz. 12 regulaminu |
| Rozmowa głosowa, poczta, kalendarz i chmura osobista | jak wyżej: administrator wobec danych konta, podmiot przetwarzający wobec danych osób trzecich w wypowiedziach, korespondencji i wydarzeniach | „rozmowa głosowa” i „poczta, kalendarz i chmura” |
| Strona opublikowana przez użytkownika pod `/s/<adres>/` | podmiot przetwarzający (hosting) wobec odwiedzających | administratorem jest użytkownik: to on decyduje o treści strony i o tym, czy zostawia na niej odwołania do cudzych serwerów |
| Anthropic, Google (usługa mowy), Stripe, OVH (serwer i strefy DNS) | podmioty przetwarzające wobec Danaco | Google, Stripe i OVH: standardowe umowy powierzenia (art. 28 RODO) przyjmowane przez użytkownika polem wyboru przy zakładaniu konta w Nexus Home; Anthropic: silnik bez zmian, rodzaj umowy do oceny radcy prawnego; opis w [DPA.md](dpa.md) |
| Dostawca serwera poczty | odbiorca techniczny — przenosi wiadomość do adresata, nie przetwarza jej na zlecenie Danaco w innym celu | ta sama kwalifikacja co w rozdz. 6 polityki prywatności. Konto poczty w module Poczta należy do użytkownika i to on wybiera dostawcę; przy wiadomościach portalu (`NadawcaSmtp`) rozstrzygnięcie, czy potrzebna jest umowa z art. 28 RODO, jest w rozdz. 5 |

## 4. Środki techniczne i organizacyjne

| Środek | Gdzie |
|---|---|
| Nexus nie przechowuje haseł kont; logowanie przez OIDC w Nexus Home (skrót Argon2, minimum 12 znaków) | `services/nexus-api/nexus/home/login.py`; hasła kont — dokumentacja Nexus Home |
| Hasła do usług podłączanych przez użytkownika **nie są** skrótem — muszą dać się odczytać, bo serwer loguje się nimi w jego imieniu | skrzynka pocztowa: plik `mail/<konto>.json`, prawa 600, zapis atomowy — `mail.save_accounts`; chmura i kalendarz: `settings.chmura_token_file`. Polityka mówi o tym w rozdz. 10 |
| W bazie skrót tokenu, nigdy sam token — sesje, odzyskiwanie hasła, klucze urządzeń, punkty odbioru powiadomień | `services/nexus-api/nexus/db.py`, `models/push.py` |
| Ciasteczka `HttpOnly`, `SameSite=Lax`, `Secure` | `services/nexus-api/nexus/api/auth.py` (`set_cookie` dla sesji i początku logowania w Home) |
| Nagłówek żądania aplikacji jako ochrona przed CSRF | `auth.require_session` |
| Rozdzielenie kont: rozmowy, pliki, sesje, klucze urządzeń i kolekcje modułu badawczego mają `owner_id`, a skrzynka pocztowa własny plik konfiguracji | `db.py:45-52`, `models/research.py:28`, `auth.wlasciciel`, `mail.config_path`. Zakres rozdzielenia i jego luki — „praca agenta na materiałach” oraz sekcja „Braki rejestru” |
| Przestrzeń jednego konta na pliki według planu z Nexus Home (0 MB / 100 MB / 1 GB / 2 GB), sprawdzana przed przyjęciem pliku | `payments/permissions.py` (`limity_uzytkownika`), `api/files.py`; test `services/nexus-api/tests/test_isolation_accounts.py::test_limit_przestrzeni_konta` |
| Kredyty jako zawór na zużycie: przebieg zawsze kosztuje, saldo nie schodzi poniżej zera, puste konto nie przyjmuje zlecenia | `payments/credits.py`, test `services/nexus-api/tests/test_credits.py` |
| Ograniczenie tempa prób w formularzu kontaktowym (licznik w Valkey); logowanie i odzyskiwanie hasła — Nexus Home | `services/nexus-api/nexus/counter_attempts.py` |
| Narzędzia agenta — rozpoznawanie tekstu, obróbka obrazu, konwersje, transkrypcja wgranych nagrań (Whisper) i osadzenia (fastembed) — liczą się na serwerze, bez usług zewnętrznych; wyjątkiem są narzędzia sieciowe oraz poczta, kalendarz i chmura | `services/nexus-api/nexus/tools/**`, `services/nexus-api/nexus/knowledge.py` |
| Rozmowa głosowa **nie** działa wyłącznie lokalnie: przy kluczu Google Cloud nagranie i tekst idą do Google, a model lokalny jest zapasem — patrz „rozmowa głosowa” | `services/nexus-api/nexus/voice.py`, `services/nexus-api/nexus/voice_google.py` |
| Działanie na komputerze użytkownika dopiero po potwierdzeniu | `services/nexus-api/nexus/models/office.py`, `desktop/src/agent/powershell-policy.js` |
| Środowisko procesu modelu budowane od zera — adres bazy, ścieżki do plików z kluczami i adresy usług wewnętrznych nie wchodzą do piaskownicy | `services/nexus-api/nexus/agent/sandbox.py` (`--clearenv`, `ZMIENNE_DOZWOLONE`, `srodowisko`); test `test_srodowisko_serwera_nie_wchodzi_do_piaskownicy` |
| Proces modelu w zamkniętej przestrzeni montowań: widzi katalog projektu użytkownika, profil sesji, katalog zadania i łańcuch narzędzi serwera do odczytu — nie widzi kodu produktu, pozostałych projektów na dysku, katalogu producenta ani kluczy | `services/nexus-api/nexus/agent/sandbox.py` (`bwrap`), wpięcie w `agent/runner.py`; test `services/nexus-api/tests/test_sandbox.py` |
| Serwer narzędzi poza piaskownicą, dostępny dla modelu wyłącznie przez gniazdo — kodu produktu i poświadczeń bazy nie da się z wnętrza przeczytać | `services/nexus-api/nexus/agent/most_mcp.py` |
| Kod pisany przez model (na przykład scena animacji) uruchamiany przez `run_program` w piaskownicy bez wyjścia do sieci hosta (internet tylko przez proxy) | `services/nexus-api/nexus/agent/sandbox.py` (`bwrap`, `--unshare-all`), `services/nexus-api/nexus/agent/proxy_network.py` |
| Adresy podawane narzędziom sieciowym i przeglądarce sprawdzane przed połączeniem: sieć wewnętrzna serwera i adresy prywatne odrzucane | `services/nexus-api/nexus/research/web.py` (`check_url`); test `services/nexus-api/tests/test_browser_agent.py` |
| Idempotencja zdarzeń rozliczeniowych i weryfikacja podpisu webhooka | `services/nexus-api/nexus/payments/**` |

### Wizerunek na zdjęciach i nagraniach użytkownika

| Pozycja | Treść |
|---|---|
| Cel | Zadanie zlecone agentowi na zdjęciach albo nagraniach z ludźmi: poprawa zdjęcia twarzy, podmiana twarzy, animacja portretu, dopasowanie ruchu ust do nagrania głosu. Od 28.09.2026 (be41518) agent nie ma osobnego narzędzia rozpoznawania twarzy — uruchamia programy serwera (`run_program`, wykaz z `$DANACO_NEXUS_1_PROGRAMS_DIR/catalog`) |
| Podstawa prawna | **Rozstrzygnięte 21.09.2026**: wobec **użytkownika** — art. 6 ust. 1 lit. b RODO (wykonanie umowy). Wobec **osób widocznych na zdjęciach** administratorem jest **użytkownik**, a Danaco jest podmiotem przetwarzającym (art. 28 RODO) — to on kieruje narzędzie na konkretne zdjęcie i on odpowiada za podstawę, w tym za art. 9, gdy wizerunek służy jednoznacznej identyfikacji. Dla klienta biznesowego potrzebna umowa powierzenia; dla konsumenta w sprawach osobistych wchodzi wyłączenie z art. 2 ust. 2 lit. c |
| Podstawa z art. 9 RODO | **Rozstrzygnięte (12.10.2026):** przetwarzanie wizerunku jest dostępne klientom po **wyraźnej zgodzie użytkownika przy pierwszym użyciu** (art. 9 ust. 2 lit. a RODO). Okno zgody pojawia się przed pierwszym użyciem programów do twarzy; bez zgody `run_program` odmawia. Zgoda trafia do rejestru zgód (tabela `zgody`: konto, rodzaj `wizerunek`, wersja treści, czas udzielenia, czas wycofania, źródło) i do dziennika audytowego (`zgoda_wizerunek_udzielona`). Zmiana treści zgody (`WERSJA_TRESCI`) wymaga zgody od nowa. **Wycofanie** w Ustawieniach (sekcja „Wizerunek i programy do twarzy”) blokuje narzędzia i usuwa dane biometryczne konta: pliki wynikowe programów do twarzy, w tym wzorce twarzy (dysk albo S3, indeks plików; wpis `zgoda_wizerunek_wycofana`). Rejestr zgód znika z kontem (usunięcie konta). Zgoda dotyczy użytkownika; za osoby widoczne na zdjęciach odpowiada nadal użytkownik jako administrator (wiersz wyżej). Techniczną blokadę modeli o licencjach niekomercyjnych dla kont klientów właściciel wykreślił z planu napraw 28.09.2026 |
| Kategorie osób | użytkownik oraz każda osoba widoczna na przekazanych przez niego zdjęciach i nagraniach |
| Kategorie danych | twarz na obrazie i w nagraniu; w części programów liczbowe cechy twarzy potrzebne do wskazania, której twarzy dotyczy zadanie (dane biometryczne, art. 4 pkt 14 RODO); wynik jako plik |
| Miejsce w kodzie | `services/nexus-api/nexus/likeness.py` (rozpoznanie programów do twarzy, rejestr zgód, wycofanie), `services/nexus-api/nexus/api/modules/likeness.py` (`/api/likeness`), kontrola w `services/nexus-api/nexus/tools/programs.py`, `services/nexus-api/nexus/programs_server.py` (dziedziny i wykazy programów agenta), programy `danaco-twarze`, `python-twarze`, `python-awatar-facefusion`, `python-awatar-fasterlp`, `python-awatar-latentsync`, `python-awatar-musetalk` w `$DANACO_NEXUS_1_PROGRAMS_DIR/bin` |
| Odbiorcy | brak — model liczy na tym serwerze, nic nie wychodzi na zewnątrz |
| Przekazanie poza EOG | nie |
| Termin usunięcia | wynik jest plikiem rozmowy i trwa tak jak ona |
| Zastrzeżenie licencyjne | część modeli używanych przez programy twarzy ma licencje wyłącznie niekomercyjne, a sprzedaż jest włączona od 21.09.2026. Blokada techniczna wykreślona z planu napraw 28.09.2026 — decyzja o dostępności wizerunku dla klientów rozstrzyga także tę sprawę |

### Strona użytkownika opublikowana pod `/s/<adres>/`

| Pozycja | Treść |
|---|---|
| Cel | Udostępnienie w internecie witryny, którą użytkownik zbudował w module Strony |
| Podstawa prawna | art. 6 ust. 1 lit. b RODO — wykonanie umowy z użytkownikiem. Wobec **odwiedzających** stronę administratorem jest użytkownik, nie Danaco; Danaco jest podmiotem przetwarzającym (hosting) |
| Kategorie osób | odwiedzający opublikowaną stronę |
| Kategorie danych | adres IP i nagłówki żądania w dzienniku serwera; dane, które sam użytkownik umieści na stronie |
| Miejsce w kodzie | `services/nexus-api/nexus/api/modules/pages.py` (`_serve`, `published_file`), magazyn `nexus/creative/pages.py` |
| Odbiorcy | **zależy od treści strony.** Gotowe szablony wczytują zasoby z cudzych serwerów — przegląd kolekcji z 20 września 2026: 48 z 81 zbudowanych szablonów sięga po sieć, najczęściej po kroje Google (`fonts.googleapis.com`, `fonts.gstatic.com`), dalej `cdn.jsdelivr.net` i `images.unsplash.com`. Każde takie odwołanie wysyła adres IP odwiedzającego do właściciela tego serwera |
| Przekazanie poza EOG | tak, gdy na stronie zostaną odwołania do zasobów z sieci (Google, CDN-y) |
| Ograniczenie ryzyka | `site_from_template` i `site_from_kit` wypisują w wyniku, z jakich serwerów strona korzysta. Kroje przenosi na serwer Danaco `site_fonts_local` (repozytorium 2050 rodzin, podzbiór z polskimi znakami), resztę — skrypty, arkusze, zdjęcia — ściąga `site_vendor_assets`. Sprawdzone na szablonie `accessible-astro-dashboard`: 38 odwołań do cudzych serwerów przed, 8 po (zostają same adresy kanoniczne autora, które niczego nie pobierają); żądań do Google po operacji: 0 |
| Termin usunięcia | do czasu wycofania publikacji przez użytkownika (`site_unpublish`) albo usunięcia strony |

### Szkice odpowiedzi na SMS-y (aplikacja Android)

Dopisane 21.09.2026 po przeglądzie uprawnień klienta Android. Czynności **nie było
w rejestrze**, choć funkcja jest w kodzie i w ustawieniach aplikacji.

| Pozycja | Treść |
|---|---|
| Cel | Napisanie przez model szkicu odpowiedzi na wybrany wątek SMS, na żądanie użytkownika |
| Podstawa prawna | wobec **użytkownika** — art. 6 ust. 1 lit. b RODO. Wobec **nadawców wiadomości** — **rozstrzygnięte 21.09.2026**: administratorem jest użytkownik (to on wybiera wątek i wysyła go do asystenta), Danaco jest podmiotem przetwarzającym. Treść SMS-a bywa szczególnej kategorii (art. 9), na przykład wiadomość z przychodni — odpowiedzialność za podstawę spoczywa wtedy na użytkowniku, dlatego warto mu to powiedzieć przy włączaniu funkcji |
| Kategorie osób | użytkownik oraz **każda osoba, która wysłała mu SMS** w odczytanym zakresie |
| Kategorie danych | numer nadawcy, treść wiadomości, data, kierunek (przychodząca/wychodząca); odczyt obejmuje do 300 ostatnich wiadomości, na ekran trafia 50 wątków |
| Miejsce w kodzie | `android/.../sms/SmsReader.kt` (odczyt przez `Telephony.Sms`), `android/.../sms/SmsActivity.kt:142-143` (założenie rozmowy i przekazanie wątku do serwera), przełącznik „Szkice odpowiedzi na SMS” w `settings/SettingsActivity.kt` |
| Uprawnienie systemowe | `android.permission.READ_SMS`, nadawane osobno i tylko po włączeniu funkcji |
| Odbiorcy | serwer Danaco (rozmowa zakładana przez `api.createConversation`), a dalej **model Claude przez Claude Code CLI** — tak jak każda treść rozmowy |
| Przekazanie poza EOG | tak, na tych samych zasadach co pozostałe rozmowy |
| Termin usunięcia | treść wątku staje się zwykłą rozmową i podlega „praca agenta na materiałach” (usuwana razem z rozmową) |
| Zastrzeżenie | odczyt sam w sobie niczego nie wysyła i nic nie zapisuje na telefonie — ale **funkcja jako całość wysyła**. Komentarz w `SmsReader.kt` mówił wcześniej „nic nie jest zapisywane ani wysyłane”, co było prawdą o tym pliku i nieprawdą o funkcji; poprawiony 21.09.2026 |
| Uwaga dystrybucyjna | `READ_SMS` jest w Google Play uprawnieniem zastrzeżonym (wymaga bycia domyślną aplikacją SMS albo zatwierdzonego wyjątku). Dziś APK jest rozprowadzany poza sklepem, więc zasada nie ma zastosowania — ale ma ją, gdyby aplikacja miała trafić do Play |

### Zawartość ekranu telefonu przekazana do panelu (aplikacja Android)

Dopisane 21.09.2026, razem z „szkice SMS”, po przeglądzie uprawnień klienta Android.

| Pozycja | Treść |
|---|---|
| Cel | Odpowiedź asystenta na to, co użytkownik ma właśnie na ekranie — panel Nexusa otwierany języczkiem nad dowolną aplikacją |
| Podstawa prawna | wobec **użytkownika** — art. 6 ust. 1 lit. b RODO. Wobec **osób, których dane widać na ekranie** — **rozstrzygnięte 21.09.2026**: administratorem jest użytkownik, Danaco jest podmiotem przetwarzającym. Zrzut powstaje wyłącznie na jego kliknięcie i to on decyduje, co w tej chwili widać |
| Kategorie osób | użytkownik oraz każda osoba, której dane są widoczne na ekranie w chwili zrzutu (czyjaś wiadomość, czyjś e-mail, czyjś profil) |
| Kategorie danych | zrzut ekranu jako obraz (`ScreenContent.dataUrl`) oraz/albo tekst odczytany z widoku przez usługę dostępności; tytuł okna |
| Miejsce w kodzie | `android/.../overlay/EdgeTabService.kt` (`sendScreen`, `MediaProjection`), `android/.../access/NexusAccessibilityService.kt` (odczyt tekstu), `android/.../assist/ScreenContent.kt` |
| Warunki uruchomienia | nakładka wymaga `SYSTEM_ALERT_WINDOW`; zrzut — **zgody systemowej za każdym razem**; odczyt tekstu — usługi dostępności włączanej ręcznie w ustawieniach systemu. Nic nie dzieje się w tle ani bez naciśnięcia przycisku w panelu |
| Odbiorcy | serwer Danaco, a dalej model Claude przez Claude Code CLI — jak każda treść rozmowy |
| Przekazanie poza EOG | tak, na tych samych zasadach co pozostałe rozmowy |
| Termin usunięcia | zrzut i tekst stają się treścią rozmowy i podlegają „praca agenta na materiałach” |
| Uwaga | to jest najszersza kategoria danych w całym produkcie: na ekranie może być **wszystko**, łącznie z danymi szczególnej kategorii. Warto rozważyć ostrzeżenie w aplikacji przy pierwszym użyciu — dziś zgoda systemowa mówi tylko o „przechwytywaniu zawartości ekranu”, nie o tym, dokąd ona trafia |

### Rodziny i organizacje: zasady profilu przeglądarki Nexus One

Dopisane 11.10.2026 razem z modułem `rodziny_organizacje` (rewizja Alembic `0004`). Konta prowadzi Nexus Home;
Nexus trzyma wyłącznie przynależność konta (`sub`) do rodziny albo organizacji i ustawienia zasad.

| Pozycja | Treść |
|---|---|
| Cel | Wydanie przeglądarce Nexus One zasad profilu: organizacja ustawia zasady Chromium członkom, rodzic — ustawienia profilu dziecka (blokada stron albo lista dozwolonych, bezpieczne wyszukiwanie, blokada incognito) |
| Podstawa prawna | wobec **użytkownika** — art. 6 ust. 1 lit. b RODO (wykonanie umowy). Wobec **dziecka i członka organizacji**: administratorem zasad jest rodzic albo administrator organizacji, Danaco jest podmiotem przetwarzającym (rola jak w sekcji „Role administratora i podmiotu przetwarzającego”); tej podstawy nie rozstrzyga ten rejestr |
| Kategorie osób | rodzic, dziecko pod nadzorem, administrator i członek organizacji, osoba zaproszona kodem |
| Kategorie danych | identyfikator konta Home, adres e-mail i nazwa (przy zaproszeniu), rola, zasady (listy adresów stron, ustawienia), skrót SHA-256 kodu zaproszenia, dziennik zmian ustawień (`nadzor_zdarzenia`) |
| Miejsce w kodzie | `services/nexus-api/nexus/models/families_organizations.py`, `services/nexus-api/nexus/families_organizations/`, punkty wewnętrzne `services/nexus-api/nexus/api/modules/families_organizations_internal.py`, odczyt przez przeglądarkę `GET /api/nexus-one/rules-profile` |
| Odbiorcy | Nexus Home (panel konta woła punkty wewnętrzne z sekretem współdzielonym), przeglądarka Nexus One (zasady profilu); model Claude nie dostaje tych danych |
| Przekazanie poza EOG | nie |
| Termin usunięcia | usunięcie konta w Home usuwa członkostwa i wpisy dziennika (`services/nexus-api/nexus/deletion_accounts.py`); po odejściu ostatniego rodzica znika rodzina, a organizacja bez członków znika razem z zasadami; kody zaproszeń wygasają po 15 minutach (rodzina) i 7 dniach (organizacja) |
| Uwaga | kontrola czasu u dziecka (okno godzin dostępu w filtrze nawigacji) jest przechowywana w ustawieniach dziecka (`godziny_dostepu`, rewizja `0010`) i podawana przeglądarce Nexus One jako `access_windows`; dziennik zmian ustawień nie jest dziennikiem audytowym Nexusa — wpisy `audit_log` znikają z usunięciem konta („dziennik audytowy”) |

### Dziennik audytowy działań zmieniających stan (`audit_log`)

Dopisane 11.10.2026 razem z rewizją Alembic `0005`.

| Pozycja | Treść |
|---|---|
| Cel | Rozliczalność działań wykonywanych w imieniu użytkownika: wydanie i cofnięcie klucza urządzenia, wysyłka poczty, usunięcie wydarzenia, polecenie PowerShell, publikacja i wycofanie strony, usunięcie rozmowy i projektu |
| Podstawa prawna | uzasadniony interes administratora w bezpieczeństwie systemu (art. 6 ust. 1 lit. f RODO) wobec użytkownika; ocena równowagi interesów — **do decyzji właściciela**; okres przechowywania wpisów konta kończy się z usunięciem konta |
| Kategorie osób | użytkownik (konto), osoby korzystające z kluczy urządzeń |
| Kategorie danych | identyfikator konta, rodzaj i identyfikator podmiotu (sesja, urządzenie, aplikacja, agent), działanie, przedmiot, wynik, adres klienta (IP), `run_id`, krótkie szczegóły; treść poleceń PowerShell nie jest zapisywana |
| Miejsce w kodzie | `services/nexus-api/nexus/audit.py`, `services/nexus-api/nexus/models/audit.py`, wywołania w modułach API i narzędziach; ostrzeżenia trybu ostrzegawczego kluczy (`klucz_ostrzezenie`) |
| Odbiorcy | administrator serwera; dziennik nie wychodzi na zewnątrz |
| Przekazanie poza EOG | nie |
| Termin usunięcia | **natychmiast** (decyzja właściciela z 12.10.2026): zdarzenie Nexus Home „konto usunięte” usuwa wszystkie dane konta w Nexusie razem z jego wpisami `audit_log`. Wyzwalacz PostgreSQL nadal odrzuca każdy `UPDATE` i każde `DELETE`, z jednym wyjątkiem: `DELETE` wierszy konta ustawionego w transakcji usuwania (rewizja `0008`, `audyt.usun_wpisy_konta`). Poza usunięciem konta wpisy nie mają okresu przechowywania; osobnej retencji czasowej nie wprowadzono. Po usunięciu zostaje jeden wpis systemowy bez konta i danych osobowych (same liczby) |
| Dane po braku opłaty | zdarzenie „dane ponad plan do usunięcia” nie usuwa wpisów audytu: konto zostaje; dopisuje wpis `dane_platne_usuniete` o usunięciu danych funkcji płatnych (rozmowy asystenta, zadania, baza wiedzy, pliki ponad przydział planu bezpłatnego) |
| Opis rozstrzygnięcia | `docs/architecture/nexus/integrations/nexus-home-events-accounts.md`, `docs/architecture/nexus/architecture/architecture-target.md`, sekcja „Audyt” |

## 5. Braki rejestru

| Brak | Skutek |
|---|---|
| Sąd rejestrowy administratora | część identyfikacyjna (art. 30 ust. 1 lit. a RODO) ma firmę, adres, KRS, NIP i REGON; oznaczenie sądu rejestrowego dochodzi z odpisu KRS |
| Licencje modeli twarzy | „wizerunek”: podstawa z art. 9 rozstrzygnięta zgodą; blokadę modeli o licencjach niekomercyjnych dla kont klientów właściciel wykreślił z planu napraw 28.09.2026 |
| Rozdzielenie kont w chmurze i kalendarzu opiera się na nazwie, nie na osobnym koncie | `CloudService` i `CalendarClient` nadal logują się jednym kontem Nextcloud (`settings.chmura_user`, `chmura_token_file`), ale każde konto pracuje w swoim zakresie: pliki w `/Konta/<owner>` (`cloud_service.katalog_konta`), kalendarze z przedrostkiem `konto-<owner>-` (`calendar.przedrostek_konta`), a żądania poza ten zakres są odrzucane. Rozdział trzyma się więc kodu Nexusa — administrator Nextcloud widzi wszystko |
| Pole wyboru z umowami powierzenia Google, Stripe i OVH | model przyjęty (decyzja właściciela z 12.10.2026): użytkownik przyjmuje standardowe umowy tych dostawców przy zakładaniu konta w Nexus Home; umowa silnika (Anthropic) do oceny radcy prawnego. Pole i zapis akceptacji prowadzi Nexus Home i jeszcze go nie wdrożono; do tego czasu „przekazanie treści do modelu”, „sprzedaż planów” i „rozmowa głosowa” nie mają zapisanej akceptacji — stan w [DPA.md](dpa.md) |
| Kwalifikacja dostawcy serwera poczty portalu | rozdz. 3 tego rejestru i rozdz. 6 polityki opisują go jako odbiorcę technicznego. Jeżeli właściciel produktu uzna, że dostawca przechowuje wiadomości portalu na zlecenie Danaco, potrzebna będzie umowa z art. 28 RODO i zmiana obu dokumentów |
| Wskazanie instrumentu przekazania poza EOG | „przekazanie treści do modelu”, „sprzedaż planów”, „powiadomienia” i „rozmowa głosowa” opisują przekazanie ogólnie (art. 30 ust. 1 lit. e RODO); instrument dochodzi ze standardowych umów Google, Stripe i OVH po wdrożeniu pola wyboru w Nexus Home, a dla silnika po ocenie radcy ([DPA.md](dpa.md)) |
| Rozstrzygnięcie, czy rozmowa głosowa ma iść przez Google | dziś decyduje o tym obecność pliku z kluczem, a nie osobne ustawienie; wyłączenie wymaga usunięcia klucza albo zmiany `DANACO_NEXUS_1_VOICE_GOOGLE_KEY_FILE`. Bez świadomej decyzji właściciela produktu nagranie głosu trafia do Google przy każdej wypowiedzi |
| Warunki usługi Google Cloud w zakresie wykorzystania przekazanych nagrań | rejestr nie rozstrzyga, co Google robi z nagraniem po rozpoznaniu; potrzebne potwierdzenie umową, tak jak przy Anthropic |
| Zasoby z cudzych serwerów na stronach użytkowników | „strona użytkownika”: narzędzia (`site_fonts_local`, `site_vendor_assets`) zdejmują je na życzenie, a `site_publish` wymienia to, co zostało, zanim użytkownik potwierdzi publikację. Czego nadal nie ma: twardej blokady — użytkownik może opublikować stronę mimo ostrzeżenia. To świadomy wybór (strona jest jego), ale przed sprzedażą warto rozstrzygnąć, czy wystarczy |
| Inspektor ochrony danych | nie wyznaczono; stan bez zmiany (rozstrzygnięcie właściciela z 12.10.2026) |
| Ocena skutków dla ochrony danych | bez rozstrzygnięcia: do rozważenia dla „praca agenta na materiałach”, „przekazanie treści do modelu”, „wizerunek” i „zawartość ekranu telefonu” ze względu na zakres materiałów przekazywanych agentowi |

---

*Koniec dokumentu. Rejestr czynności przetwarzania — wersja 1.0, 2026-09-28.*

---
*Danaco Nexus — Personal AI Workspace · wersja 1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone.*
*Kontakt: support@danaco-nexus.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
