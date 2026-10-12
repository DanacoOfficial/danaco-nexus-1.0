# Runbook Nexus Home

| | |
|---|---|
| **Zakres** | czynności administratora na działającym etapie Nexus Home: klucze, kolejki, konta, dokumenty, kontrole |
| **Czytelnik** | administrator (konto `admin`, `sudo`) |
| **Narzędzie** | `deploy/nexus-home-cli.sh ETAP POLECENIE`, gdzie ETAP to `produkcja` albo `przedsionek` (wersja i konfiguracja etapu, konto usług) |

W przykładach `CLI` oznacza `sudo deploy/nexus-home-cli.sh produkcja` uruchomione z katalogu aktualnej wersji etapu
(`environments/production/nexus-home/app`); dla przedsionka ostatni argument to `przedsionek`. Wartości sekretów nie pojawiają się w poleceniach ani wynikach.

## Spis treści

1. [Kontrole stanu](#1-kontrole-stanu)
2. [Klucze podpisu OIDC](#2-klucze-podpisu-oidc)
3. [Klucze aplikacji](#3-klucze-aplikacji)
4. [Poczta systemowa](#4-poczta-systemowa)
5. [Płatności i zdarzenia Stripe](#5-płatności-i-zdarzenia-stripe)
6. [Usuwanie danych Sync](#6-usuwanie-danych-sync)
7. [Konto klienta: blokada, plan, podgląd](#7-konto-klienta-blokada-plan-podgląd)
8. [Zmiana regulaminu lub polityki prywatności](#8-zmiana-regulaminu-lub-polityki-prywatności)
9. [Wydanie aplikacji w panelu konta](#9-wydanie-aplikacji-w-panelu-konta)
10. [Schemat bazy](#10-schemat-bazy)
11. [Czego runbook nie obejmuje](#11-czego-runbook-nie-obejmuje)
12. [Bezpieczeństwo kont: drugi składnik, wylogowanie zaplecza, konta zewnętrzne, captcha, SAML](#12-bezpieczeństwo-kont)

## 1. Kontrole stanu

`CLI kontrola` uruchamia po kolei kontrole płatności, usuwania danych Sync, poczty systemowej i wylogowań zaplecza (`CLI wylogowania-zaplecza kontrola`); kod 1 znaczy, że
któraś wymaga uwagi (wynik wskazuje którą). Cyklicznie ma to robić `danaco-nexus-home-kontrola.timer` co godzinę,
a `OnFailure=` wysyła powiadomienie e-mail. Timer nie działa, dopóki platforma go nie zainstaluje: szablony leżą
w repozytorium głównym (`platforma/jednostki/szablony/danaco-nexus-home-kontrola.*.szablon`), instalacja to
`platforma/jednostki/instaluj.sh`, a włączenie `sudo systemctl enable --now danaco-nexus-home-kontrola.timer`.
Do tego czasu kontrolę uruchamia się ręcznie. Pojedynczo: `CLI platnosci kontrola`,
`CLI usuwanie-sync kontrola`, `CLI poczta kontrola`, `CLI zdarzenia-aplikacji kontrola`,
`CLI zachowanie-danych kontrola` (te dwie wchodzą też do `CLI kontrola`). Zdrowie zaplecza: `GET /api/konto/stan` (test dymny wydania).

## 2. Klucze podpisu OIDC

| Cel | Polecenie |
|---|---|
| podgląd (zakłada pierwszy klucz, gdy nie ma żadnego) | `CLI oidc-klucze pokaz` |
| rotacja | `CLI oidc-klucze rotuj` — nowy klucz jest aktywny, poprzednie zostają w JWKS 31 dni |
| sprzątanie przeterminowanych | `CLI oidc-klucze sprzataj` |
| przejęcie kluczy Nexusa (ważność wydanych tokenów) | `CLI oidc-klucze przenies --z <katalog kluczy Nexusa>` |

Po rotacji aplikacje pobierają JWKS same (pamięć podręczna 5 minut), bez restartu. Klucze nie opuszczają katalogu
`oidc-klucze/` (0700); usługa czyta je tylko do odczytu.

## 3. Klucze aplikacji

`CLI klucz-aplikacji nexus|nexus-one|nexus-mail` drukuje nowy klucz **jeden raz** i skrót do wpisu
`NEXUS_HOME_KLUCZE_APLIKACJI`. Klucz przekazuje się wyłącznie przez plik 0600 serwera aplikacji. Rotacja:
nowy skrót do konfiguracji etapu, przeładowanie etapu, zmiana klucza u aplikacji, usunięcie starego skrótu.

## 4. Poczta systemowa

| Sytuacja | Działanie |
|---|---|
| sprawdzenie konta SMTP i kolejki | `CLI poczta kontrola` |
| wiadomości czekają po naprawie SMTP | `CLI poczta ponow` (wszystkie oczekujące od razu) |
| nowe hasło konta `noreply` | podmiana pliku `poczta-systemowa.json` w `sekrety/` etapu (0600, konto usług); proces czyta plik przy każdej wysyłce |
| wiadomość nie wychodzi po 8 próbach | stan `blad` w `poczta_kolejka`, wpis w dzienniku (adres zamaskowany); po naprawie przyczyny klient prosi o nowy odsyłacz |

Bez pliku konta wiadomości czekają do końca terminu ważności (odsyłacz odzyskiwania: 60 minut). Wiadomości o planie
i płatnościach żyją 3 doby. Wiadomość z formularza kontaktowego idzie do `support@danaco-nexus.pl`
(`NEXUS_HOME_POCZTA_ODPOWIEDZ_DO`), a odpowiedź — na adres nadawcy.

## 5. Płatności i zdarzenia Stripe

`CLI platnosci kontrola` podaje liczby zdarzeń z błędem, porzuconych i osieroconych oraz płatności starsze niż
godzina bez przydziału kredytów. `CLI platnosci ponow` przetwarza od razu zdarzenia z błędem i osierocone (to samo
robi co 5 minut każdy proces usługi). Zdarzenie `porzucone` (8 prób) wymaga wyjaśnienia ręcznego: ładunek jest w
`platnosci_zdarzenia`. Przydziału kredytów za opłaconą fakturę nie wpisuje się ręcznie: klucz `klucz_stripe` czyni go idempotentnym,
więc po usunięciu przyczyny wystarcza `platnosci ponow`.
Potwierdzenie ustawień po stronie Stripe (adres webhooka, zdarzenia, klucz, ceny) wykonuje właściciel w panelu Stripe.

## 6. Usuwanie danych Sync

`CLI usuwanie-sync kontrola` (kod 1: wpis zaległy ponad 48 godzin albo po 20 próbach, stan serwera Sync) i
`CLI usuwanie-sync ponow` (wszystkie oczekujące od razu). Szczegóły i konfiguracja: `deploy/README.md`,
„Usuwanie danych Sync Nexus One”.

### 6a. Zdarzenia konta do aplikacji, adresy w domenie kont i zachowanie danych

- `CLI zdarzenia-aplikacji kontrola` (kod 1: zdarzenie zaległe ponad 48 godzin albo po 20 próbach; wypisuje aplikacje
  bez adresu lub sekretu) i `CLI zdarzenia-aplikacji ponow`. Zdarzenia: `konto_usuniete` (Nexus, Mail) i
  `dane_ponad_plan_do_usuniecia` (Nexus, Sync, Mail); wysyłka z `X-Nexus-Sekret` (ADR-0011) na adres
  **wewnętrzny** każdej aplikacji (pętla zwrotna; brama publiczna zwraca 404 dla tras wewnętrznych), ustawiany
  osobno: `NEXUS_HOME_NEXUS_URL` (`POST …/api/wewnetrzne/zdarzenia-konta`, np. `http://127.0.0.1:8930`),
  `NEXUS_HOME_SYNC_URL` i `NEXUS_HOME_MAIL_URL` (`POST …/wewnetrzne/zdarzenia-konta`), osobne sekrety odbioru
  w plikach `NEXUS_HOME_ZDARZENIA_NEXUS_SEKRET_PLIK`, `…_ZDARZENIA_SYNC_SEKRET_PLIK`, `…_ZDARZENIA_MAIL_SEKRET_PLIK`
  (te same bajty, co ma odbiorca). 401/403 i 409 (np. `legal-hold` skrzynki w Mail, decyzja 43) trzymają
  zdarzenie w kolejce do skutku; odmowa trwała (400/404/410/422) kończy ponawianie, wpis dostaje stan
  „odrzucone” i `kontrola` zwraca kod 1 — po poprawie odbiorcy `CLI zdarzenia-aplikacji ponow` próbuje je jeszcze raz.
- `CLI zachowanie-danych kontrola|wykonaj`: konta po utracie planu płatnego, okres zachowania
  (`NEXUS_HOME_ZACHOWANIE_DANYCH_DNI`, 30), konta po terminie bez zgłoszenia (ADR-0013).
- Rejestracja z adresem `@nexus.mail.pl` wymaga `NEXUS_HOME_POCZTA_DOMENA_KONT`, `NEXUS_HOME_MAIL_URL` i pliku
  `NEXUS_HOME_MAIL_SEKRET_PLIK` (klucz usługi Home dla płaszczyzny sterowania Nexus Mail). Bez Mail rejestracja
  odpowiada 503 `poczta_niedostepna` i nie zakłada konta (ADR-0010). Osierocona skrzynka (konto nie powstało po
  założeniu skrzynki) znika w uzgodnieniu Mail (`konto_nieznane`).

## 7. Konto klienta: blokada, plan, podgląd

| Cel | Polecenie |
|---|---|
| stan konta | `CLI konto pokaz klient@example.com` |
| blokada (kończy sesje i logowania aplikacji) | `CLI konto blokuj klient@example.com --powod "<powód>"` |
| odblokowanie | `CLI konto odblokuj klient@example.com --powod "<powód>"` |
| plan bez limitów (konto właściciela) | `CLI konto plan klient@example.com` |
| powrót do planu bezpłatnego | `CLI konto plan klient@example.com --cofnij` |

Plan `bez_limitu` odrzucają konta z subskrypcją Stripe (najpierw rezygnacja). Po cofnięciu saldo kredytów zostaje
bez zmian. Historia czynności: `administracja_czynnosci` (konto systemowe, powód, szczegóły).
Konto, którego klient nie może odzyskać hasłem (zła skrzynka): zmianę adresu wykonuje klient w panelu z hasłem;
bez hasła i bez dostępu do skrzynki sprawa idzie przez pomoc (`support@danaco-nexus.pl`) i wymaga decyzji
właściciela — Home nie ma polecenia zmiany adresu za klienta.

## 8. Zmiana regulaminu lub polityki prywatności

1. Edycja `deploy/dokumenty/tresc.json` (nowa `wersja`, `obowiazuje_od`).
2. `python3 deploy/dokumenty/generuj.py` — strony oraz `backend/nexus_home/dokumenty_wersje.json` (nowe zgody
   zapisują nową wersję); `--sprawdz` w bramce pilnuje zgodności.
3. Zapowiedź klientom co najmniej 14 dni przed wejściem w życie (regulamin, rozdz. 14):
   `CLI zmiana-dokumentow --od RRRR-MM-DD --dokument regulamin=WERSJA --zmiana "Zdanie." [--wyslij]`
   (bez `--wyslij` tylko podgląd i liczba odbiorców).
4. Wydanie wersji ze zmienionymi stronami po upływie terminu.

## 9. Wydanie aplikacji w panelu konta

Gdy Nexus One albo Nexus Mail jest wydany: wpis w `NEXUS_HOME_APLIKACJE_WEJSCIA` (adres `https`), ewentualnie
`NEXUS_HOME_OIDC_ADRESY_KLIENTOW` dla klientów Nexus Mail, przeładowanie etapu. W tym samym wydaniu strony
zmienia się karta produktu w `strona/index.html` (stan „W przygotowaniu” jest tam tekstem statycznym) oraz
teksty „w przygotowaniu” w `platnosci/plany.py` (plan Free). Strona `/nexus-mail` pokazuje wejście do poczty i zakładanie
skrzynki sama, z tego samego wpisu `NEXUS_HOME_APLIKACJE_WEJSCIA` co panel; ręcznie zostają w niej tylko stany aplikacji
na komputer i telefon (`strona/nexus-mail.html`, sekcja `#aplikacje`). Po uruchomieniu poczty brama `poczta.` ma
kierować na webmail (dziś 302 na `#nexus-mail`), a strona produktu zostaje pod `danaco-nexus.pl/nexus-mail`.

## 10. Schemat bazy

`CLI schemat` zakłada brakujące tabele i kolumny (pod blokadą doradczą PostgreSQL); wydanie produkcji robi to
samo kodem nowej wersji przed przełączeniem. Nowe kolumny w istniejących tabelach doklejają listy `COLUMNS` modeli.

## 11. Czego runbook nie obejmuje

Home nie tworzy własnych kopii zapasowych (decyzja właściciela z 11.10.2026); kopie serwera prowadzi platforma i
opisuje je polityka prywatności (14 dni). Awarie bramy, bazy i wydań: dokumentacja platformy (`danaco-nexus-1.0`).

## 12. Bezpieczeństwo kont

| Sprawa | Czynność |
|---|---|
| Klucz szyfrujący sekrety TOTP | `CLI mfa-klucz utworz` raz na etap (plik 0600, istniejącego nie nadpisuje); `CLI mfa-klucz pokaz` sprawdza plik. Bez klucza aplikacja uwierzytelniająca jest niedostępna. Utrata klucza unieważnia sekrety wszystkich kont |
| Klient zgubił telefon i kody | `CLI konto mfa-wylacz ADRES --powod "…"`: zdejmuje TOTP, kody i klucze dostępu, kończy sesje; wpis w `administracja_czynnosci` |
| Wylogowanie jednokrotne | `NEXUS_HOME_OIDC_WYLOGOWANIE_ZAPLECZA` (JSON `{"<client_id>": "https://…"}`) dla `nexus-mail-*`, `nexus-web` (`https://app.danaco-nexus.pl/api/auth/home/wylogowanie-zaplecza`, przedsionek `https://test-app.danaco-nexus.pl/api/auth/home/wylogowanie-zaplecza`), `nexus-one-desktop`, `nexus-one-android` (Sync: `https://api.danaco-nexus.pl/nexus-one2/konto/oauth2/backchannel-logout`, przedsionek `https://test.danaco-nexus.pl/nexus-one2/konto/oauth2/backchannel-logout`); kontrola `CLI wylogowania-zaplecza kontrola` (kod 1 przy zaległych, porzuconych albo odrzuconych), `ponow` wysyła wszystkie oczekujące od razu |
| Logowanie Google i Microsoft | `NEXUS_HOME_SSO_GOOGLE_CLIENT_ID`, `NEXUS_HOME_SSO_MICROSOFT_CLIENT_ID` (+ `…_DZIERZAWA`) i pliki sekretów `sekrety/sso-google-sekret`, `sekrety/sso-microsoft-sekret` (0600); adres powrotu u dostawcy: `<NEXUS_HOME_PUBLIC_URL>/api/konto/sso/<google\|microsoft>/powrot`. Bez wartości przycisków nie ma |
| Captcha Turnstile | `NEXUS_HOME_TURNSTILE_KLUCZ_WITRYNY` i plik `sekrety/turnstile-sekret`; brama dopuszcza `challenges.cloudflare.com` w CSP. Pusty klucz wyłącza kontrolę |
| Klucze dostępu | `NEXUS_HOME_WEBAUTHN_RP_ID` i `NEXUS_HOME_WEBAUTHN_ORIGINS` (domyślnie z `PUBLIC_URL`); etap pod adresem IP ich nie oferuje |
| SAML | konfiguracja i metadane działają, odbiór odpowiedzi jest wyłączony do zatwierdzenia biblioteki podpisu XML (ADR-0006) |
| Wiadomości o blokadzie i odblokowaniu | włączone zawsze (decyzja 39, ADR-0014) |
| Nowe logowanie i wznowienie planu | `NEXUS_HOME_POCZTA_WIADOMOSCI_DODATKOWE=true` po decyzji właściciela (ADR-0002) |
