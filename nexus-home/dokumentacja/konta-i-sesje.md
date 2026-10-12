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
   (w tym 8a: [rejestracja z adresem w domenie kont, plan i brak opłaty](#8a-rejestracja-z-adresem-w-domenie-kont-plan-i-brak-opłaty))
9. [Blokada i administracja](#9-blokada-i-administracja)
10. [Granice znane z kodu](#10-granice-znane-z-kodu)
11. [Sesje, dziennik, konta zewnętrzne i SAML](#11-sesje-dziennik-konta-zewnętrzne-i-saml)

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
| `GET /stan` | brak | `registration_open`, `domena_kont` (pusta bez adresów w domenie kont) |
| `GET /adres/dostepnosc?nazwa=…` | brak, limit IP | dostępność adresu `nazwa@domena kont`: `{dostepny, powod}` (rozdz. 8a) |
| `GET /aplikacje` | brak | aplikacje platformy: kod, nazwa, `dostepna`, `adres` (z konfiguracji etapu) |
| `POST /rejestracja` | CSRF, limit IP | zakłada konto i loguje; wymaga `zgoda: true`; zapisuje zgodę `rejestracja`; z domeną kont zakłada też skrzynkę w Nexus Mail (rozdz. 8a) |
| `POST /logowanie`, `POST /wylogowanie` | CSRF, limity prób | sesja; zwraca profil i `dalej` (zatwierdzony adres powrotu) |
| `GET /ja`, `GET /sesja` | sesja (`/sesja` bez sesji daje `{"konto": null}`) | profil z planem |
| `PATCH /profil` | sesja + CSRF | imię, firma, NIP i adres do faktury (pominięte pole zostaje, pusty tekst usuwa) |
| `POST /haslo` | sesja + CSRF | zmiana hasła (wymaga obecnego), opcjonalnie wylogowanie wszędzie |
| `POST /odzyskiwanie`, `POST /odzyskiwanie/haslo` | CSRF, limity | odsyłacz do nowego hasła i ustawienie hasła tokenem |
| `POST /potwierdzenie`, `POST /potwierdzenie/adres` | sesja albo token | odsyłacz potwierdzający adres i jego potwierdzenie |
| `POST /zmiana-adresu`, `POST /zmiana-adresu/potwierdzenie` | sesja + hasło; token | prośba o zmianę adresu i jej potwierdzenie (rozdz. 5) |
| `GET /urzadzenia`, `DELETE /urzadzenia/{id}` | sesja | aplikacje zalogowane kontem (OIDC) i ich wylogowanie |
| `GET /sesje`, `DELETE /sesje/{id}`, `DELETE /sesje/pozostale` | sesja (+ CSRF) | sesje w przeglądarkach i ich zakończenie; kończy też logowania aplikacji wydane z sesji (rozdz. 11) |
| `GET /dziennik` | sesja | 100 ostatnich zdarzeń bezpieczeństwa konta (rozdz. 11) |
| `GET /mfa`, `POST /mfa/totp/start`, `POST /mfa/totp/potwierdz`, `POST /mfa/wylacz`, `POST /mfa/kody-zapasowe` | sesja + CSRF (+ hasło, kod) | aplikacja uwierzytelniająca i kody zapasowe (`drugi-skladnik.md`) |
| `GET /klucze-dostepu`, `POST /klucze-dostepu/opcje`, `POST /klucze-dostepu`, `DELETE /klucze-dostepu/{id}` | sesja + CSRF + hasło | klucze dostępu WebAuthn (`drugi-skladnik.md`) |
| `POST /logowanie/mfa`, `POST /logowanie/mfa/klucz/opcje`, `POST /logowanie/klucz/opcje`, `POST /logowanie/klucz` | CSRF, limity | kroki logowania z drugim składnikiem i kluczem dostępu |
| `GET /sso`, `GET /sso/{kod}/start`, `GET /sso/{kod}/powrot`, `GET /sso/polaczenia`, `DELETE /sso/polaczenia/{id}` | brak albo sesja | logowanie kontem Google i Microsoft i ich połączenia (rozdz. 11) |
| `GET`, `PUT`, `DELETE /organizacja/sso-saml` | sesja administratora organizacji | konfiguracja SAML organizacji (rozdz. 11); `GET /saml/{organizacja}/metadata` publiczne, `POST …/acs` zwraca 503 |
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
oraz cała księga kredytów. Nie zawiera skrótu hasła ani tokenów. Dane prowadzone w samych
aplikacjach (rozmowy i pliki Nexusa, dane synchronizacji Nexus One, skrzynki Nexus Mail) eksportuje aplikacja.

Usunięcie konta (`DELETE /api/konto`) wymaga hasła i słowa `USUWAM` i jest natychmiastowe, bez okresu karencji
(decyzja 35, ADR-0012). Odnawiany plan kończy się w Stripe od razu (gdy Stripe nie odpowie: 502, konto zostaje).
W jednej transakcji: wpis w kolejce usunięć Sync (wysyła go `sync_usuwanie`, rozdz. „Usuwanie danych Sync”
w `deploy/README.md`), zdarzenia `konto_usuniete` dla Nexusa i Nexus Mail (`zdarzenia_aplikacji`, ADR-0011),
dane OIDC, sesje, tokeny, zgody, drugi składnik, dziennik bezpieczeństwa, czynności administratora, oczekujące
wiadomości, dane kredytów i konto; subskrypcja ze Stripe i faktury zostają dla rozliczeń (obowiązek
przechowywania dokumentów księgowych). Wiadomość o usunięciu idzie na adres kontaktowy; konto w domenie kont
bez adresu kontaktowego traci skrzynkę razem z kontem, więc wiadomości nie ma.

## 8a. Rejestracja z adresem w domenie kont, plan i brak opłaty

Przy ustawionym `NEXUS_HOME_POCZTA_DOMENA_KONT` (produkcja: `nexus.mail.pl`) rejestracja zakłada konto
`<nazwa>@nexus.mail.pl` — login, skrzynkę w Nexus Mail i konto przeglądarki Nexus One (decyzja 33, ADR-0010):
`GET /api/konto/adres/dostepnosc?nazwa=…` (zasady nazw i rejestr Mail; `{dostepny, powod}`), a `POST /rejestracja`
z polami `nazwa` albo `adres`, opcjonalnym `email_kontaktowy`, `plan` i `okres` woła Nexus Mail
(`POST /v1/service/accounts/{sub}/mailbox`) przed zapisem konta: 409 — adres zajęty lub zastrzeżony,
503 `poczta_niedostepna` — konta nie ma. Plan płatny zostawia konto na planie bezpłatnym; odpowiedź ma
`platnosc_url` i `dalej` na stronę planów. Rejestracja z aplikacji to ten sam formularz: `prompt=create` w
`/oauth/authorize` albo wprost `/zaloz-konto?next=<adres /oauth/authorize>` (do 500 znaków).
Konta z adresem spoza domeny kont zostają bez zmian (login = adres kontaktowy), nikt nie traci konta.

Brak opłaty (decyzja 36, ADR-0013): po statusie `anulowana` dane planu są zachowane 30 dni
(`NEXUS_HOME_ZACHOWANIE_DANYCH_DNI`); opłacenie planu przed końcem okresu zeruje odliczanie, a po nim Home zgłasza
Nexusowi, Sync i Mail zdarzenie `dane_ponad_plan_do_usuniecia` z limitami planu `free` — konto, skrzynka i poczta
zostają. Kontrola: `nexus-home-cli zachowanie-danych kontrola`.

## 9. Blokada i administracja

`nexus-home-cli konto blokuj|odblokuj|plan|pokaz ADRES` (opis w `deploy/README.md`). Blokada ustawia `active=false`,
kasuje sesje i unieważnia rodziny refresh tokenów, a właściciel dostaje wiadomość o blokadzie i odblokowaniu
(zawsze, bez powodu czynności; ADR-0014); zablokowane konto dostaje `403` z komunikatem w panelu,
odmowę w `/api/dostep/*` (konto nieaktywne) i nie wydaje nowych kodów OIDC. Access token wydany przed blokadą
działa do końca swojego 15-minutowego życia, chyba że aplikacja pyta Home o dostęp przy każdym użyciu (zalecane,
`integracja-aplikacji.md`). Każda czynność ma wpis w `administracja_czynnosci`.

## 10. Granice znane z kodu

- Limit prób w bazie nie liczy się atomowo (odczyt, potem zapis), więc przy równoległych żądaniach może zostać
  przekroczony o kilka prób.
- Odbiór odpowiedzi SAML jest wyłączony do zatwierdzenia biblioteki podpisu XML (ADR-0006).
- Wylogowanie jednokrotne dochodzi tylko do klientów z adresem w `NEXUS_HOME_OIDC_WYLOGOWANIE_ZAPLECZA` (`oidc.md`, rozdz. 8.1).
- Klucz szyfrujący sekrety aplikacji uwierzytelniającej nie ma rotacji (`drugi-skladnik.md`).

## 11. Sesje, dziennik, konta zewnętrzne i SAML

- **Sesje w przeglądarkach:** `GET /sesje` pokazuje ważne sesje (urządzenie, adres IP, daty; bieżąca pierwsza), a
  zakończenie sesji kasuje ją i kończy logowania aplikacji z niej (`sesja_hash`), co wywołuje wylogowanie zaplecza.
  Bieżącej sesji nie kończy się tą trasą (od tego jest wylogowanie).
- **Dziennik bezpieczeństwa:** wpis w transakcji zdarzenia (konto założone, logowanie, nieudane logowanie, wylogowanie,
  zmiana i odzyskanie hasła, zmiana adresu, sesje, aplikacje, drugi składnik, konta zewnętrzne, blokada); żyje 180
  dni i znika z kontem. Powód nieudanego logowania (także konto zablokowane) jest tylko w dzienniku, klient dostaje
  wspólny komunikat.
- **Konta zewnętrzne:** Google i Microsoft przez OIDC z PKCE; powiązanie po (dostawca, `sub`); nowe konto tylko z
  adresu potwierdzonego przez dostawcę (nie z Microsoft); konto z drugim składnikiem dostaje po powrocie wyzwanie
  (`/zaloguj#mfa=…`). Dostawca bez konfiguracji jest wyłączony (ADR-0005).
- **SAML:** administrator organizacji zapisuje dostawcę tożsamości i domeny; logowanie jest wyłączone (ADR-0006).
- **Wiadomości o blokadzie** (`konto-zablokowane`, `konto-odblokowane`) wychodzą zawsze, bez powodu czynności
  (ADR-0014); `NEXUS_HOME_POCZTA_WIADOMOSCI_DODATKOWE` dotyczy już tylko „plan wznowiony” i „nowe logowanie”.
