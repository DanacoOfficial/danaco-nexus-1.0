# Konta i sesje Nexus Home

| | |
|---|---|
| **Zakres** | `backend/nexus_home/konta.py`, `api/konto.py`, `api/auth.py`, `zgody.py`, `eksport_danych.py`, `administracja_kont.py`, `models/konta.py`, `models/zgody.py` |
| **Czytelnik** | programista i administrator Nexus Home |
| **Stan** | opis kodu na dzień 11.10.2026; nie deklaruje wdrożenia produkcji |

## Spis treści

1. [Konto i dane w nim](#1-konto-i-dane-w-nim)
2. [Sesja w przeglądarce](#2-sesja-w-przeglądarce)
3. [Wykaz tras](#3-wykaz-tras)
4. [Hasło, odzyskiwanie i potwierdzenie adresu](#4-hasło-odzyskiwanie-i-potwierdzenie-adresu)
5. [Zmiana adresu e-mail](#5-zmiana-adresu-e-mail)
6. [Zgody](#6-zgody)
7. [Dane nabywcy](#7-dane-nabywcy)
8. [Eksport danych i usunięcie konta](#8-eksport-danych-i-usunięcie-konta)
9. [Blokada i administracja](#9-blokada-i-administracja)
10. [Granice znane z kodu](#10-granice-znane-z-kodu)

## 1. Konto i dane w nim

Konto to wiersz `portal_users`: adres e-mail (małymi literami, unikalny), skrót hasła Argon2, imię lub nazwa,
firma, dane nabywcy (NIP i adres, puste dopóki klient ich nie poda), `active`, potwierdzenie adresu
(`email_confirmed_at`), daty założenia i ostatniego logowania. Kolumna `plan` jest pozostałością po koncie
przeniesionym z Nexusa i służy tylko przeniesieniu planów; **plan obowiązujący wynika z subskrypcji**
(`platnosci.uprawnienia.limity_uzytkownika`), a API profilu podaje go w polach `plan` i `nazwa_planu`.
Identyfikator konta (`id`, UUID) jest kluczem we wszystkich aplikacjach (`sub` w tokenach OIDC, klucz
subskrypcji i kredytów).

## 2. Sesja w przeglądarce

- Logowanie zakłada sesję: losowy token (32 bajty) w ciasteczku `NEXUS_HOME_COOKIE_NAME` (domyślnie `nexus_home`,
  `HttpOnly`, `SameSite=Lax`, `Secure` poza testami); w bazie leży wyłącznie skrót SHA-256 (`portal_sessions`).
- Ważność: `NEXUS_HOME_SESSION_DAYS` (14 dni) albo 7 dni bezczynności — rozstrzyga krótszy termin;
  aktywność zapisuje się najwyżej raz na 5 minut. Wygasłe sesje sprząta kolejne logowanie.
- Zmiana stanu wymaga nagłówka `X-Nexus-Request: 1` (ochrona CSRF); odczyty (`GET`) go nie wymagają.
- Ta sama sesja jest „zalogowaniem” dla `/oauth/authorize` — aplikacje nie dostają hasła ani ciasteczka.
- Zmiana hasła z `wyloguj_wszedzie`, odzyskanie hasła, zmiana adresu e-mail i blokada kończą sesje oraz
  logowania aplikacji (rodziny refresh tokenów).

## 3. Wykaz tras

Wszystkie pod `/api/konto`. „sesja” = ważne ciasteczko; „CSRF” = nagłówek `X-Nexus-Request`.

| Metoda i trasa | Ochrona | Działanie |
|---|---|---|
| `GET /stan` | brak | `registration_open` |
| `GET /aplikacje` | brak | aplikacje platformy: kod, nazwa, `dostepna`, `adres` (z konfiguracji etapu) |
| `POST /rejestracja` | CSRF, limit IP | zakłada konto i loguje; wymaga `zgoda: true`; zapisuje zgodę `rejestracja` |
| `POST /logowanie`, `POST /wylogowanie` | CSRF, limity prób | sesja; zwraca profil i `dalej` (zatwierdzony adres powrotu) |
| `GET /ja`, `GET /sesja` | sesja (`/sesja` bez sesji daje `{"konto": null}`) | profil z planem |
| `PATCH /profil` | sesja + CSRF | imię, firma, NIP i adres do faktury (pominięte pole zostaje, pusty tekst usuwa) |
| `POST /haslo` | sesja + CSRF | zmiana hasła (wymaga obecnego), opcjonalnie wylogowanie wszędzie |
| `POST /odzyskiwanie`, `POST /odzyskiwanie/haslo` | CSRF, limity | odsyłacz do nowego hasła i ustawienie hasła tokenem |
| `POST /potwierdzenie`, `POST /potwierdzenie/adres` | sesja albo token | odsyłacz potwierdzający adres i jego potwierdzenie |
| `POST /zmiana-adresu`, `POST /zmiana-adresu/potwierdzenie` | sesja + hasło; token | prośba o zmianę adresu i jej potwierdzenie (rozdz. 5) |
| `GET /urzadzenia`, `DELETE /urzadzenia/{id}` | sesja | aplikacje zalogowane kontem (OIDC) i ich wylogowanie |
| `GET /eksport` | sesja | plik JSON z danymi konta (rozdz. 8) |
| `POST /kontakt` | CSRF, limit 5 na 15 minut z adresu IP | wiadomość z formularza kontaktowego do pomocy; odpowiedź idzie na podany adres |
| `DELETE /api/konto` (ścieżka bez przyrostka) | sesja + CSRF + hasło + słowo `USUWAM` | usunięcie konta (rozdz. 8) |

Plany i płatności: `dokumentacja/platnosci/README.md`; dostawca OIDC: `oidc.md`.

## 4. Hasło, odzyskiwanie i potwierdzenie adresu

Hasło ma 12–500 znaków i nie może być adresem konta ani poprzednim hasłem. Odsyłacze w wiadomościach niosą
token we fragmencie adresu (`#token=…`), więc nie trafia on do dziennika serwera ani do nagłówka Referer;
strona przekazuje go zapleczu w treści żądania i usuwa z paska adresu. Odsyłacz odzyskiwania hasła żyje
`NEXUS_HOME_ODZYSKIWANIE_MINUTY` (60), potwierdzenie adresu 24 godziny; każdy działa raz, a nowy unieważnia
poprzedni. Potwierdzenie adresu niczego nie blokuje: konto działa od razu.

## 5. Zmiana adresu e-mail

1. Zalogowany klient podaje nowy adres i hasło (`POST /zmiana-adresu`). Adres musi być wolny i inny od obecnego.
2. Na **nowy** adres wychodzi odsyłacz `/potwierdz-zmiane-adresu#token=…` (ważny 24 godziny, jeden raz),
   na **dotychczasowy** — powiadomienie o prośbie z czasem, urządzeniem i adresem IP.
3. Potwierdzenie (`POST /zmiana-adresu/potwierdzenie`, bez logowania) zmienia adres, oznacza go jako potwierdzony
   (odbiór odsyłacza to dowód własności), kończy wszystkie sesje i logowania aplikacji (tokeny niosą stary adres)
   i wysyła na dotychczasowy adres wiadomość, że konto ma już nowy.
4. Nowa prośba unieważnia poprzednią; do potwierdzenia konto loguje się dotychczasowym adresem.

## 6. Zgody

`portal_zgody` zapisuje: rodzaj (`rejestracja`, `kasa`, `natychmiastowe-wykonanie`), wersję regulaminu
i polityki prywatności z chwili zgody, brzmienie, które klient zobaczył, i czas. Wersje pochodzą z
`deploy/dokumenty/tresc.json` przez `backend/nexus_home/dokumenty_wersje.json` (zapisuje je generator
`deploy/dokumenty/generuj.py`; test pilnuje zgodności). Wpisów się nie zmienia; powtórzenie identycznej zgody
w ciągu godziny nie dodaje wiersza. Rejestracja bez `zgoda: true` kończy się `422`; zakup planu i przedłużenie
dostępu wymagają `zgoda_regulamin` i `zgoda_natychmiastowe` (rozdz. „Ścieżka zakupu” w dokumentacji płatności).

## 7. Dane nabywcy

NIP (10 cyfr z sumą kontrolną; przyjmuje myślniki, spacje i prefiks `PL`) i adres (ulica z numerem, kod
`00-000`, miejscowość — albo wszystko, albo nic) trafiają do klienta Stripe przy zakupie: adres jako
`customer.address`, NIP jako numer `eu_vat` (`PL` i cyfry). Kraj adresu to zawsze `PL`.

## 8. Eksport danych i usunięcie konta

`GET /api/konto/eksport` zwraca plik JSON (`Content-Disposition: attachment`, `Cache-Control: no-store`):
profil, zgody z wersjami, subskrypcja, faktury, aplikacje zalogowane, sesje przeglądarki (adres IP i przeglądarka)
oraz księga kredytów (do 200 ostatnich wpisów). Nie zawiera skrótu hasła ani tokenów. Dane prowadzone w samych
aplikacjach (rozmowy i pliki Nexusa, dane synchronizacji Nexus One, skrzynki Nexus Mail) eksportuje aplikacja.

Usunięcie konta (`DELETE /api/konto`) wymaga hasła i słowa `USUWAM`. Jest wstrzymane, dopóki plan się odnawia
(najpierw rezygnacja). W jednej transakcji: wpis w kolejce usunięć Sync (wysyła go `sync_usuwanie`, rozdz.
„Usuwanie danych Sync” w `deploy/README.md`), dane OIDC, sesje, tokeny, zgody, dane kredytów i konto;
subskrypcja ze Stripe i faktury zostają dla rozliczeń. Klient dostaje wiadomość o usunięciu.

## 9. Blokada i administracja

`nexus-home-cli konto blokuj|odblokuj|plan|pokaz ADRES` (opis w `deploy/README.md`). Blokada ustawia `active=false`,
kasuje sesje i unieważnia rodziny refresh tokenów; zablokowane konto dostaje `403` z komunikatem w panelu,
odmowę w `/api/dostep/*` (konto nieaktywne) i nie wydaje nowych kodów OIDC. Access token wydany przed blokadą
działa do końca swojego 15-minutowego życia, chyba że aplikacja pyta Home o dostęp przy każdym użyciu (zalecane,
`integracja-aplikacji.md`). Każda czynność ma wpis w `administracja_czynnosci`.

## 10. Granice znane z kodu

- Liczniki prób logowania i innych operacji są w pamięci procesu (jest ich kilka), więc limit liczy się osobno
  w każdym procesie i znika po restarcie.
- Brak drugiego składnika, kluczy dostępu, listy i odwoływania pojedynczych sesji przeglądarki oraz dziennika
  bezpieczeństwa konta; plan tych prac jest w rejestrze audytu (fala bezpieczeństwa).
- Wylogowanie jednokrotne aplikacji działa przez odpytywanie, nie przez wywołanie zwrotne ze strony Home.
