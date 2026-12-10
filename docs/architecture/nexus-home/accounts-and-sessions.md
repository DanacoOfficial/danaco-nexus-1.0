<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/architecture/nexus-home/accounts-and-sessions.md -->
<!-- Responsibility:   Documents accounts-and-sessions.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus Home — Konta i sesje

| | |
|---|---|
| **Produkt** | Danaco Nexus Home |
| **Rodzaj** | Konta, logowanie, plany i płatności platformy Danaco Nexus |
| **Opis** | Nexus Home prowadzi konta użytkowników platformy Danaco Nexus, loguje je do aplikacji jako dostawca OpenID Connect oraz obsługuje plany, płatności Stripe i kredyty. |
| **Producent** | Danaco Holding Group Sp. z o.o. |
| **Twórca** | Danaco Holding Group Sp. z o.o. (Dariusz Naharnowicz) |
| **Wersja** | 1.0.0 |
| **Status** | Deweloperski |
| **Data** | 2026-10-12 |

**Informacje szczegółowe dokumentu:**

| Pole | Wartość |
|---|---|
| **Tytuł** | Konta i sesje |
| **Klasa dokumentu** | Stan wdrożenia |
| **Odbiorcy** | programista Nexus Home, administrator Nexus Home |
| **Przeznaczenie** | Opisuje, jak działają konta, sesje w przeglądarce, rejestracja ze skrzynką, usunięcie konta i brak opłaty, żeby na tej podstawie zmieniać kod i prowadzić administrację. |
| **Zakres** | konto i jego dane; sesja; wykaz tras `/api/account`; hasło; zmiana adresu; zgody; dane nabywcy; eksport i usunięcie; rejestracja w domenie kont; konta startowe; blokada; dziennik, konta zewnętrzne, SAML |
| **Poza zakresem** | dostawca OIDC ([OIDC](oidc.md)), drugi składnik ([Drugi składnik](second-factor.md)), plany i płatności ([Plany i płatności](payments/README.md)), wiadomości ([Poczta systemowa](mail-system.md)) |
| **Dokument nadrzędny** | [Dokumentacja Nexus Home](README.md) |
| **Dokumenty powiązane** | [OIDC](oidc.md) · [Drugi składnik](second-factor.md) · [Integracja aplikacji](integration-app.md) · [Poczta systemowa](mail-system.md) · [Runbook](runbook.md) · [Rodzina i organizacja](family-company.md) |
| **Źródła normatywne** | `services/nexus-api/nexus_home/{konta,skrzynki_kont,konta_startowe,zachowanie_danych,administracja_kont,zgody,eksport_danych,dziennik_bezpieczenstwa}.py`, `services/nexus-api/nexus_home/api/{konto,sesje,sso,saml}.py`, `services/nexus-api/nexus_home/models/{konta,zgody,rezerwacje_nazw}.py`, ADR-0004, ADR-0010, ADR-0012, ADR-0013, ADR-0014, ADR-0015 |
| **Zasada nadrzędna** | Gdy dokument i kod różnią się, obowiązuje kod; dokument poprawia się w tym samym commicie. |

## Spis treści

1. [Konto i dane w nim](#1-konto-i-dane-w-nim)
2. [Sesja w przeglądarce](#2-sesja-w-przeglądarce)
3. [Wykaz tras](#3-wykaz-tras)
4. [Hasło, odzyskiwanie i potwierdzenie adresu](#4-hasło-odzyskiwanie-i-potwierdzenie-adresu)
5. [Zmiana adresu e-mail](#5-zmiana-adresu-e-mail)
6. [Zgody](#6-zgody)
7. [Dane nabywcy](#7-dane-nabywcy)
8. [Eksport danych i usunięcie konta](#8-eksport-danych-i-usunięcie-konta)
9. [Rejestracja z adresem w domenie kont](#9-rejestracja-z-adresem-w-domenie-kont)
10. [Brak opłaty i zachowanie danych](#10-brak-opłaty-i-zachowanie-danych)
11. [Konta startowe i hasło początkowe](#11-konta-startowe-i-hasło-początkowe)
12. [Blokada i administracja](#12-blokada-i-administracja)
13. [Sesje, dziennik, konta zewnętrzne i SAML](#13-sesje-dziennik-konta-zewnętrzne-i-saml)
14. [Granice znane z kodu](#14-granice-znane-z-kodu)
15. [Kryteria odbioru](#15-kryteria-odbioru)

---

## 1. Konto i dane w nim

Konto to wiersz tabeli `portal_users`. Adres konta zapisany małymi literami jest unikalny; z domeną
kont (`DANACO_NEXUS_1_HOME_MAIL_DOMAIN_ACCOUNTS`, na production `nexus.mail.pl`) ma postać `nazwa@nexus.mail.pl`
i jest jednocześnie loginem, skrzynką w Nexus Mail i kontem przeglądarki Nexus One.

| Pole | Znaczenie |
|---|---|
| `id` | UUID konta; to `sub` w tokenach OIDC i klucz subskrypcji oraz kredytów we wszystkich aplikacjach |
| `email` | adres konta (login) |
| `adres_kontaktowy` | opcjonalny adres poza skrzynką konta; na niego idą wiadomości systemowe wysłane na login |
| `password_hash` | skrót Argon2 |
| `name`, `company` | imię lub nazwa, firma |
| `nip`, `adres_linia`, `adres_kod_pocztowy`, `adres_miasto` | dane nabywcy; puste, dopóki użytkownik ich nie poda |
| `active` | czy konto jest aktywne (blokada ustawia `false`) |
| `email_confirmed_at` | potwierdzenie adresu; adres w domenie kont jest potwierdzony od założenia |
| `haslo_do_zmiany` | konto z hasłem początkowym (rozdz. „Konta startowe i hasło początkowe”) |
| `plan` | pozostałość po koncie przeniesionym z Nexusa; służy wyłącznie przeniesieniu planów |

Plan obowiązujący wynika z subskrypcji (`platnosci.uprawnienia.limity_uzytkownika`); profil podaje go
w polach `plan` i `nazwa_planu`.

---

## 2. Sesja w przeglądarce

- Logowanie zakłada sesję: losowy token (32 bajty) w ciasteczku `DANACO_NEXUS_1_HOME_COOKIE_NAME` (domyślnie
  `nexus_home`; `HttpOnly`, `SameSite=Lax`, `Secure` poza testami). W bazie leży wyłącznie skrót SHA-256
  (`portal_sessions`).
- Ważność: `DANACO_NEXUS_1_HOME_SESSION_DAYS` (14 dni) albo 7 dni bezczynności; rozstrzyga krótszy termin.
  Aktywność zapisuje się najwyżej raz na 5 minut. Wygasłe sesje sprząta kolejne logowanie.
- Zmiana stanu wymaga nagłówka `X-Nexus-Request: 1` (ochrona przed żądaniami z obcych witryn); odczyty
  (`GET`) go nie wymagają.
- Ta sama sesja jest „zalogowaniem” dla `/oauth/authorize`; aplikacje nie dostają hasła ani ciasteczka.
- Zmiana hasła z `wyloguj_wszedzie`, odzyskanie hasła, zmiana adresu i blokada kończą sesje oraz logowania
  aplikacji (rodziny refresh tokenów).

---

## 3. Wykaz tras

Wszystkie trasy leżą pod `/api/account`. „Sesja” oznacza ważne ciasteczko, „CSRF” — nagłówek
`X-Nexus-Request`.

| Metoda i trasa | Ochrona | Działanie |
|---|---|---|
| `GET /stan` | brak | `registration_open`, `domena_kont`, `captcha_klucz`, `klucze_dostepu`, `zgoda_rejestracji` (brzmienie pola akceptacji przy zakładaniu konta) |
| `GET /adres/dostepnosc?nazwa=…` | brak, limit IP | dostępność adresu: `{dostepny, powod}` (rozdz. „Rejestracja z adresem w domenie kont”) |
| `GET /aplikacje` | brak | aplikacje platformy: kod, nazwa, `dostepna`, `adres` z konfiguracji etapu |
| `POST /rejestracja` | CSRF, limit IP | zakłada konto i loguje; wymaga `zgoda: true`; z domeną kont zakłada skrzynkę (rozdz. „Rejestracja z adresem w domenie kont”) |
| `POST /logowanie`, `POST /wylogowanie` | CSRF, limity prób | sesja; zwraca profil i `dalej` (zatwierdzony adres powrotu) |
| `GET /ja`, `GET /sesja` | sesja (`/sesja` bez sesji daje `{"konto": null}`) | profil z planem |
| `PATCH /profil` | sesja + CSRF | imię, firma, NIP, adres do faktury i adres kontaktowy; pominięte pole zostaje, pusty tekst usuwa |
| `POST /haslo` | sesja + CSRF | zmiana hasła (wymaga obecnego), opcjonalnie wylogowanie wszędzie |
| `POST /odzyskiwanie`, `POST /odzyskiwanie/haslo` | CSRF, limity | odsyłacz do nowego hasła i ustawienie hasła tokenem |
| `POST /potwierdzenie`, `POST /potwierdzenie/adres` | sesja albo token | odsyłacz potwierdzający adres i jego potwierdzenie |
| `POST /zmiana-adresu`, `POST /zmiana-adresu/potwierdzenie` | sesja + hasło; token | prośba o zmianę adresu i jej potwierdzenie (rozdz. „Zmiana adresu e-mail”) |
| `GET /urzadzenia`, `DELETE /urzadzenia/{id}` | sesja | aplikacje zalogowane kontem i ich wylogowanie |
| `GET /sesje`, `DELETE /sesje/{id}`, `DELETE /sesje/pozostale` | sesja (+ CSRF) | sesje w przeglądarkach i ich zakończenie (rozdz. „Sesje, dziennik, konta zewnętrzne i SAML”) |
| `GET /dziennik` | sesja | 100 ostatnich zdarzeń bezpieczeństwa konta (rozdz. „Sesje, dziennik, konta zewnętrzne i SAML”) |
| `GET /mfa`, `POST /mfa/totp/start`, `POST /mfa/totp/potwierdz`, `POST /mfa/wylacz`, `POST /mfa/kody-zapasowe` | sesja + CSRF (+ hasło, kod) | aplikacja uwierzytelniająca i kody zapasowe ([Drugi składnik](second-factor.md)) |
| `GET /klucze-dostepu`, `POST /klucze-dostepu/opcje`, `POST /klucze-dostepu`, `DELETE /klucze-dostepu/{id}` | sesja + CSRF + hasło | klucze dostępu WebAuthn |
| `POST /logowanie/mfa`, `POST /logowanie/mfa/klucz/opcje`, `POST /logowanie/klucz/opcje`, `POST /logowanie/klucz` | CSRF, limity | kroki logowania z drugim składnikiem i kluczem dostępu |
| `GET /sso`, `GET /sso/{kod}/start`, `GET /sso/{kod}/powrot`, `GET /sso/polaczenia`, `DELETE /sso/polaczenia/{id}` | brak albo sesja | logowanie kontem Google lub Microsoft i jego połączenia (rozdz. „Sesje, dziennik, konta zewnętrzne i SAML”) |
| `GET`, `PUT`, `DELETE /organizacja/sso-saml` | sesja administratora organizacji | konfiguracja SAML organizacji; `GET` dla konta bez organizacji albo bez roli administratora zwraca 200 `{"dostepne": false, "komunikat": …}` (panel ukrywa sekcję), a `PUT` i `DELETE` w tej sytuacji 404 albo 403; `GET /saml/{organizacja}/metadata` jest publiczne, `POST …/acs` zwraca 503 |
| `GET /eksport` | sesja | plik JSON z danymi konta (rozdz. „Eksport danych i usunięcie konta”) |
| `POST /kontakt` | CSRF, 5 na 15 minut z adresu IP | wiadomość z formularza kontaktowego do pomocy |
| `DELETE /api/account` | sesja + CSRF + hasło + słowo `USUWAM` | usunięcie konta (rozdz. „Eksport danych i usunięcie konta”) |

Plany i płatności: [Plany i płatności](payments/README.md). Dostawca OIDC: [OIDC](oidc.md).

---

## 4. Hasło, odzyskiwanie i potwierdzenie adresu

Hasło ma od 12 do 500 znaków, nie może być adresem konta, a nowe nie może być poprzednim.
Odsyłacze w wiadomościach niosą token we fragmencie adresu (`#token=…`), więc nie trafia on do dziennika
serwera ani do nagłówka Referer; strona przekazuje go zapleczu w treści żądania i usuwa z paska adresu.

| Odsyłacz | Ważność | Zasada |
|---|---|---|
| odzyskiwanie hasła | `DANACO_NEXUS_1_HOME_RECOVERY_MINUTES` (60 minut) | działa raz; nowy unieważnia poprzedni |
| potwierdzenie adresu | 24 godziny | działa raz; niczego nie blokuje, konto działa od razu |

---

## 5. Zmiana adresu e-mail

Dotyczy kont z adresem spoza domeny kont. Adres w domenie kont jest skrzynką i loginem, więc
`POST /zmiana-adresu` odpowiada 409; użytkownik zmienia wtedy tylko adres kontaktowy (`PATCH /profil`).

1. Zalogowany użytkownik podaje nowy adres i hasło (`POST /zmiana-adresu`). Adres musi być wolny i
   inny od obecnego.
2. Na nowy adres wychodzi odsyłacz `/potwierdz-zmiane-adresu#token=…` (ważny 24 godziny, jeden raz),
   na dotychczasowy — powiadomienie o prośbie z czasem, urządzeniem i adresem IP.
3. Potwierdzenie (`POST /zmiana-adresu/potwierdzenie`, bez logowania) zmienia adres, oznacza go jako
   potwierdzony, kończy wszystkie sesje i logowania aplikacji i wysyła na dotychczasowy adres wiadomość
   o zmianie.
4. Nowa prośba unieważnia poprzednią; do potwierdzenia konto loguje się dotychczasowym adresem.

---

## 6. Zgody

Tabela `portal_zgody` zapisuje rodzaj zgody (`rejestracja`, `powierzenie`, `kasa`, `natychmiastowe-wykonanie`,
`kwota-brutto`), wersję
regulaminu i polityki prywatności z chwili zgody, brzmienie zgody i czas. Wersje pochodzą z
`deploy/documents/content.json` przez `services/nexus-api/nexus_home/documents_versions.json`, który zapisuje generator
`deploy/documents/generate.py`; test pilnuje zgodności stron z danymi. Wpisów się nie zmienia, a powtórzenie
identycznej zgody w ciągu godziny nie dodaje wiersza. Rejestracja bez `zgoda: true` kończy się kodem 422.
Jedno pole akceptacji przy zakładaniu konta oznacza akceptację warunków świadczenia usługi: regulaminu,
polityki prywatności i standardowych umów powierzenia przetwarzania danych Google, Stripe i OVH
(regulamin, rozdział 14). Każda ścieżka zakładania konta — formularz Home, w tym przejście z aplikacji Nexus Mail
i Nexus One, oraz rejestracja kontem zewnętrznym — zapisuje dwa wpisy (`zgody.zapisz_zgody_rejestracji`):
`rejestracja` z brzmieniem `zgody.TRESC_REJESTRACJA` i `powierzenie` z brzmieniem `zgody.TRESC_POWIERZENIE`.
Klient własnego ekranu rejestracji pokazuje brzmienie z `GET /api/account/state` (`zgoda_rejestracji`). Konta
zakładane przez administratora (`konta-startowe`) i przeniesione z Nexusa (`przenies-konta`) nie mają wpisu
`powierzenie`, bo nikt przy nich nie zaznaczał pola. Zakup planu i przedłużenie dostępu wymagają `zgoda_regulamin` i `zgoda_natychmiastowe`.

---

## 7. Dane nabywcy

NIP (10 cyfr z sumą kontrolną; przyjmuje myślniki, spacje i prefiks `PL`) oraz adres (ulica z numerem,
kod `00-000`, miejscowość — albo wszystko, albo nic) trafiają do klienta Stripe przy zakupie: adres jako
`customer.address`, NIP jako numer `eu_vat` (`PL` i cyfry). Kraj adresu to zawsze `PL`.

---

## 8. Eksport danych i usunięcie konta

`GET /api/account/export` zwraca plik JSON (`Content-Disposition: attachment`, `Cache-Control: no-store`):
profil, zgody z wersjami, subskrypcję, faktury, aplikacje zalogowane, sesje przeglądarki (adres IP i
przeglądarka) oraz całą księgę kredytów. Plik nie zawiera skrótu hasła ani tokenów. Dane prowadzone w
samych aplikacjach (rozmowy i pliki Nexusa, dane synchronizacji Nexus One, skrzynka Nexus Mail)
eksportuje aplikacja.

Usunięcie konta (`DELETE /api/account`) wymaga hasła i słowa `USUWAM` i jest natychmiastowe, bez okresu
karencji ([ADR-0012](../../adr/nexus-home/0012-immediate-deletion-accounts.md)).

| Krok | Skutek |
|---|---|
| 1. odczyt hasła i identyfikatora odnawianej subskrypcji | krótka transakcja |
| 2. zakończenie subskrypcji w Stripe | natychmiast, bez ostatniej faktury i zwrotu; gdy Stripe nie odpowie: 502, konto zostaje |
| 3. usunięcie w jednej transakcji | kolejka Sync, zdarzenia `konto_usuniete` dla Nexusa i Nexus Mail, dane OIDC, sesje, tokeny, zgody, drugi składnik, dziennik bezpieczeństwa, czynności administratora, oczekujące wiadomości, kredyty, konto |
| 4. wiadomość o usunięciu | na adres kontaktowy; konto w domenie kont bez niego traci skrzynkę razem z kontem, więc wiadomości nie ma |

Subskrypcja ze Stripe i faktury zostają w rozliczeniach (obowiązek przechowywania dokumentów księgowych).
Skrzynka objęta blokadą prawną zostaje do jej zdjęcia, a zdarzenie dla Mail jest ponawiane
([Integracja aplikacji](integration-app.md)). Adres usuniętego konta jest zarezerwowany
przez 365 dni w rejestrze Nexus Mail.

---

## 9. Rejestracja z adresem w domenie kont

Przy ustawionym `DANACO_NEXUS_1_HOME_MAIL_DOMAIN_ACCOUNTS` rejestracja zakłada konto `<nazwa>@nexus.mail.pl`
([ADR-0010](../../adr/nexus-home/0010-address-accounts-is-mailbox-nexus-mail.md)). Bez tej zmiennej
rejestracja przyjmuje dowolny adres e-mail (etapy bez Nexus Mail).

```
Formularz        Nexus Home                         Nexus Mail
   │  nazwa, hasło,  │                                   │
   │  plan, zgoda    │  rezerwacja nazwy (krótka tx)     │
   ├────────────────►├──────────────────┐                │
   │                 │  POST /v1/service/accounts/{sub}/mailbox
   │                 ├─────────────────────────────────►│
   │                 │◄─────────────────────────────────┤ 201 / 409 / 422 / 503
   │                 │  zapis konta (krótka tx)          │
   │◄────────────────┤  sesja, profil, dalej             │
```

Legenda: tx — transakcja bazy; podczas wywołania Nexus Mail baza nie jest zajęta.

| Sytuacja | Wynik |
|---|---|
| adres zajęty albo zastrzeżony | 409; zasady nazw ocenia Nexus Mail (`GET /v1/service/addresses/{nazwa}`), Home sprawdza tylko format (3–40 znaków, `a-z0-9._-`) |
| Nexus Mail nie odpowiada | 503 `poczta_niedostepna`, konta nie ma |
| zapis konta zawiódł po założeniu skrzynki | Home natychmiast woła `DELETE /v1/service/accounts/{sub}`; rezerwacja nazwy zawsze się zwalnia |
| plan płatny | konto działa na planie `free`; odpowiedź ma `platnosc_url` i `plan_do_zakupu`, a `dalej` wskazuje stronę planów albo, gdy podano `next`, zostaje adresem aplikacji |
| rejestracja z aplikacji | `prompt=create` w `/oauth/authorize` albo `/create-account?next=<adres /oauth/authorize>` (do 500 znaków) |
| konto Google lub Microsoft przy ustawionej domenie kont | nie zakłada konta (`adres_wybor`); połączenie możliwe po założeniu konta |

`GET /adres/dostepnosc?nazwa=…` zwraca `{dostepny, powod}` z powodem `zajety`, `zastrzezony` albo
`zla_nazwa`. Konta z adresem spoza domeny kont zostają bez zmian: adres jest loginem i kontaktem, nikt
nie traci konta.

---

## 10. Brak opłaty i zachowanie danych

Opisuje [ADR-0013](../../adr/nexus-home/0013-missing-fees-30-days-behavior-data.md).

| Chwila | Zdarzenie |
|---|---|
| subskrypcja przechodzi w stan `anulowana` (Stripe wyczerpał ponowienia płatności albo minął okres po rezygnacji) | przegląd zapisuje `wygasla_at`; konto pracuje na planie `free` |
| opłacenie planu przed końcem okresu | webhook ustawia status `aktywna`, a przegląd zeruje odliczanie |
| 30. dzień (`DANACO_NEXUS_1_HOME_RETENTION_DATA_DAYS`) | zdarzenie `dane_ponad_plan_do_usuniecia` do Nexusa, Sync i Mail z limitami planu `free`; konto, skrzynka i poczta zostają |

Przegląd działa co godzinę w usłudze oraz jako `nexus-home-cli zachowanie-danych wykonaj`; kontrola:
`nexus-home-cli zachowanie-danych kontrola`. Plany nadawane ręcznie (`bez_limitu`, `pro_goscinny`) nie
wchodzą w to odliczanie.

---

## 11. Konta startowe i hasło początkowe

Opisuje [ADR-0015](../../adr/nexus-home/0015-accounts-starter-and-plan-pro-guest.md).

`nexus-home-cli konta-startowe` czyta listę etapu (adres i plan, bez haseł; wzór
`deploy/konta-startowe.json.wzor`) i zakłada konta tą samą funkcją co rejestracja. Jest idempotentne.
Hasło początkowe jest losowe (32 znaki), trafia wyłącznie do pliku 0600
`konto-startowe-<nazwa>.haslo` w katalogu sekretów etapu i nigdy na ekran. Konto dostaje znacznik
`haslo_do_zmiany`: do ustawienia własnego hasła API konta odpowiada 403 poza `/api/account/password`, `/ja`,
`/sesja` i `/wylogowanie`, logowanie zwraca `dalej=/konto#bezpieczenstwo`, a `/oauth/authorize` kieruje
na `/konto#bezpieczenstwo`. Zmiana albo odzyskanie hasła zdejmuje znacznik.

---

## 12. Blokada i administracja

`nexus-home-cli konto pokaz|blokuj|odblokuj|plan|mfa-wylacz ADRES` (opis w [Runbook](runbook.md)).
Blokada ustawia `active=false`, kasuje sesje i unieważnia rodziny refresh tokenów, a właściciel dostaje
wiadomość o blokadzie i odblokowaniu (zawsze, bez powodu czynności; [ADR-0014](../../adr/nexus-home/0014-messages-about-lock-default-enabled.md)).
Zablokowane konto dostaje 403 z komunikatem w panelu i odmowę w `/api/access/*`, a kodów OIDC nie wydaje
się mu wcale. Access token wydany przed blokadą działa do końca swojego 15-minutowego życia, chyba że
aplikacja pyta Home o dostęp przy każdym użyciu (zalecane, [Integracja aplikacji](integration-app.md)).
Każda czynność ma wpis w `administracja_czynnosci`.

---

## 13. Sesje, dziennik, konta zewnętrzne i SAML

- **Sesje w przeglądarkach.** `GET /sesje` pokazuje ważne sesje (urządzenie, adres IP, daty; bieżąca
  pierwsza). Zakończenie sesji kasuje ją i kończy logowania aplikacji z niej (`sesja_hash`), co wywołuje
  wylogowanie zaplecza. Bieżącej sesji nie kończy się tą trasą — od tego jest wylogowanie.
- **Dziennik bezpieczeństwa.** Wpis powstaje w transakcji zdarzenia: konto założone, logowanie, nieudane
  logowanie, wylogowanie, zmiana i odzyskanie hasła, zmiana adresu, sesje, aplikacje, drugi składnik,
  konta zewnętrzne, blokada. Wpis żyje 180 dni i znika razem z kontem. Powód nieudanego logowania (także
  konto zablokowane) jest tylko w dzienniku; użytkownik dostaje wspólny komunikat.
- **Konta zewnętrzne.** Google i Microsoft przez OpenID Connect z PKCE; powiązanie po parze (dostawca,
  `sub`). Konto z drugim składnikiem dostaje po powrocie wyzwanie (`/zaloguj#mfa=…`). Dostawca bez
  konfiguracji jest wyłączony ([ADR-0005](../../adr/nexus-home/0005-login-account-external.md)).
- **SAML.** Administrator organizacji zapisuje dostawcę tożsamości i domeny; odbiór odpowiedzi jest wyłączony
  [BRAK] ([ADR-0006](../../adr/nexus-home/0006-saml-organization-configuration-without-acceptance.md)).
- **Wiadomości.** Wiadomości o blokadzie wychodzą zawsze; „plan wznowiony” i „nowe logowanie” wychodzą domyślnie, a przełącznik `DANACO_NEXUS_1_HOME_MAIL_MESSAGES_ADDITIONAL=false` wyłącza wyłącznie te dwie.

---

## 14. Granice znane z kodu

| Granica | Skutek |
|---|---|
| Limit prób w bazie nie liczy się atomowo (odczyt, potem zapis) | przy równoległych żądaniach limit może zostać przekroczony o kilka prób |
| Odbiór odpowiedzi SAML jest wyłączony do zatwierdzenia biblioteki podpisu XML | logowanie SAML nie działa [BRAK] |
| Wylogowanie jednokrotne dochodzi tylko do klientów z adresem w `DANACO_NEXUS_1_HOME_OIDC_LOGOUT_BACKEND` | pozostałe sesje aplikacji wygasają same ([OIDC](oidc.md), rozdz. „Wylogowanie”) |
| Klucz szyfrujący sekrety aplikacji uwierzytelniającej nie ma rotacji | zmiana klucza wymaga ponownego włączenia drugiego składnika |

---

## 15. Kryteria odbioru

| Warunek | Sposób sprawdzenia |
|---|---|
| Rejestracja w domenie kont nie zostawia konta bez skrzynki ani skrzynki bez konta | `services/nexus-api/tests/test_account_nexus_mail.py` |
| Usunięcie konta jest natychmiastowe i kończy subskrypcję w Stripe | `services/nexus-api/tests/test_account_nexus_mail.py`, `services/nexus-api/tests/test_mail.py` |
| Po 30 dniach braku opłaty idzie zdarzenie, przed nimi nie | `services/nexus-api/tests/test_account_nexus_mail.py` |
| Konto startowe nie pracuje, dopóki nie ustawi własnego hasła | `services/nexus-api/tests/test_accounts_starter.py` |
| Wiadomości o blokadzie wychodzą bez przełącznika | `services/nexus-api/tests/test_log.py` |

---

*Koniec dokumentu. Konta i sesje — Stan wdrożenia, wersja 1.0.0, 2026-10-12.*

---
*Danaco Nexus Home — konta, logowanie, plany i płatności · v1.0.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone.*
*Warunki korzystania: [Licencja produktu](../../../apps/nexus-one-browser/LICENSE). Kontakt: support@danaco-nexus.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
