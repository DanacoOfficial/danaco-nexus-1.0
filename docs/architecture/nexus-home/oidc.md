<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/architecture/nexus-home/oidc.md -->
<!-- Responsibility:   Documents oidc.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus Home — Dostawca OpenID Connect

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
| **Tytuł** | Dostawca OpenID Connect |
| **Klasa dokumentu** | Stan wdrożenia |
| **Odbiorcy** | programista aplikacji logującej się kontem Danaco Nexus, administrator Nexus Home |
| **Przeznaczenie** | Opisuje trasy, klientów, zakresy, tokeny i wylogowanie dostawcy tożsamości, żeby aplikacja mogła zalogować użytkownika kontem Home. |
| **Zakres** | trasy `/oauth/*` i odkrywanie, klienci i adresy powrotu, zakresy i oświadczenia, przebieg logowania, tokeny, klucze podpisu, wylogowanie, `prompt`/`acr`/`amr` |
| **Poza zakresem** | pytanie aplikacji o dostęp ([Integracja aplikacji](integration-app.md)), drugi składnik ([Drugi składnik](second-factor.md)), konta i sesje przeglądarki ([Konta i sesje](accounts-and-sessions.md)) |
| **Dokument nadrzędny** | [Dokumentacja Nexus Home](README.md) |
| **Dokumenty powiązane** | [Konta i sesje](accounts-and-sessions.md) · [Integracja aplikacji](integration-app.md) · [Drugi składnik](second-factor.md) · [Runbook](runbook.md) |
| **Źródła normatywne** | `services/nexus-api/nexus_accounts/api/oidc.py`, `services/nexus-api/nexus_accounts/oidc/`, `services/nexus-api/nexus_home/models/oidc.py`, `services/nexus-api/nexus_accounts/backchannel_logout.py`, umowa `contracts/accounts/openapi.yaml` w repozytorium głównym platformy, ADR-0003 |
| **Zasada nadrzędna** | Gdy dokument i kod różnią się, obowiązuje kod; operacje umowy o stanie `zaimplementowane` mają odpowiedniki w kodzie. |

## Spis treści

1. [Model](#1-model)
2. [Punkty końcowe](#2-punkty-końcowe)
3. [Klienci i adresy powrotu](#3-klienci-i-adresy-powrotu)
4. [Zakresy, odbiorcy i oświadczenia](#4-zakresy-odbiorcy-i-oświadczenia)
5. [Przebieg logowania](#5-przebieg-logowania)
6. [Tokeny i ich czas życia](#6-tokeny-i-ich-czas-życia)
7. [Klucze podpisu](#7-klucze-podpisu)
8. [Wylogowanie](#8-wylogowanie)
9. [Uwierzytelnienie: prompt, max_age, acr, amr](#9-uwierzytelnienie-prompt-max_age-acr-amr)
10. [Czego dostawca nie robi](#10-czego-dostawca-nie-robi)
11. [Kryteria odbioru](#11-kryteria-odbioru)

---

## 1. Model

Nexus Home jest jedynym dostawcą tożsamości platformy (Nexus, Nexus One, Nexus Mail). Aplikacje są
klientami publicznymi pierwszej strony: bez sekretu klienta (`token_endpoint_auth_methods_supported:
none`), z obowiązkowym PKCE `S256` i bez ekranu zgody. Hasło widzi wyłącznie Home; aplikacja dostaje
kod, a w zamian tokeny. Logowaniem w `/oauth/authorize` jest istniejąca sesja przeglądarki konta
([Konta i sesje](accounts-and-sessions.md), rozdz. „Sesja w przeglądarce”).

---

## 2. Punkty końcowe

Trasy leżą pod wystawcą etapu (`DANACO_NEXUS_1_HOME_OIDC_ISSUER`: `https://danaco-nexus.pl` albo
`https://test.danaco-nexus.pl`).

| Trasa | Działanie |
|---|---|
| `GET /.well-known/openid-configuration` | odkrywanie (publiczne, pamięć podręczna 5 minut); bez wystawcy w konfiguracji 503 |
| `GET /.well-known/jwks.json` | klucze publiczne: aktywny i poprzednie z okresu retencji |
| `GET /oauth/authorize` | kod autoryzacji; niezalogowanego kieruje na `/zaloguj?next=…`, przy `prompt=none` zwraca `login_required`; obsługuje `prompt=login`, `prompt=create`, `max_age`, `acr_values` (rozdz. „Uwierzytelnienie: prompt, max_age, acr, amr”) |
| `POST /oauth/token` | `authorization_code` i `refresh_token` (z rotacją); wymiana z kluczem aplikacji nie ma limitu po adresie IP |
| `GET`, `POST /oauth/userinfo` | oświadczenia konta według zakresów tokenu |
| `POST /oauth/revoke` | RFC 7009; unieważnia rodzinę tokenów i odpowiada 200 także dla nieznanego tokenu |
| `GET`, `POST /oauth/end-session` | wylogowanie z `id_token_hint` i opcjonalnym `post_logout_redirect_uri` |
| `GET /oauth/nexus-one/callback`, `/oauth/nexus-one/android` | strony zapasowe adresu powrotu Nexus One |

Nieudane wymiany w `/oauth/token` z jednego adresu IP (dla IPv6 sieć `/64`) kończą się po 30 próbach
w 15 minut odpowiedzią 429. Licznik jest w bazie, więc jest wspólny dla procesów i trwały po restarcie.

Konto z hasłem początkowym ([Konta i sesje](accounts-and-sessions.md), rozdz. „Konta startowe i hasło początkowe”) nie loguje aplikacji:
`/oauth/authorize` kieruje je na `/konto#bezpieczenstwo`, dopóki nie ustawi własnego hasła.

---

## 3. Klienci i adresy powrotu

Wykaz klientów jest w kodzie (`oidc/clients.py`), nie w bazie.

| `client_id` | Aplikacja | Adresy powrotu |
|---|---|---|
| `nexus-one-desktop` | Nexus One (komputer) | `<wystawca>/oauth/nexus-one/callback` |
| `nexus-one-android` | Nexus One (Android) | `<wystawca>/oauth/nexus-one/android` |
| `nexus-web` | Nexus (witryna) | `<adres aplikacji>/api/auth/home/return` z `DANACO_NEXUS_1_HOME_ADDRESSES_APP`; wylogowanie także na `/` |
| `nexus-mail-web`, `nexus-mail-account-center`, `nexus-mail-admin`, `nexus-mail-desktop`, `nexus-mail-mobile` | Nexus Mail (przeglądarka, skrzynki, administracja, komputer, telefon) | z `DANACO_NEXUS_1_HOME_OIDC_ADDRESSES_CLIENTS` (JSON `{"<client_id>": {"powrot": […], "wylogowanie": […]}}`) |

Adresy `redirect_uri` i `post_logout_redirect_uri` porównuje się dokładnie z wykazem etapu. Klient bez
adresów (na przykład Nexus Mail bez wpisu w konfiguracji etapu) dostaje błąd żądania logowania.
Dozwolone adresy: `https`, `http` wyłącznie na pętli zwrotnej, schemat własny aplikacji w odwróconej
domenie (RFC 8252), bez fragmentu.

---

## 4. Zakresy, odbiorcy i oświadczenia

Zakresy tożsamości: `openid`, `email`, `profile`, `offline_access`. Zakresy zasobowe: `nexus.sync`,
`nexus.assistant`, `nexus.cloud`, `nexus.browser_policy`, `nexus.calendar`, `nexus.mail`. Odbiorca
(`aud`) access tokenu wynika z zakresów; aplikacja może go zawęzić parametrem `resource`.

| Odbiorca | Zakresy |
|---|---|
| `nexus-api` | asystent, chmura, polityka przeglądarki, kalendarz |
| `nexus-one-sync` | `nexus.sync` |
| `nexus-mail` | `nexus.mail` |

Asystent w Nexus Mail działa wyłącznie przez asystenta Nexusa: klient `nexus-mail-*` prosi w
`authorize` o `nexus.assistant` (razem z `nexus.mail` albo osobno), a w wymianie kodu podaje
`resource=nexus-api`. Dostaje wtedy access token dla odbiorcy `nexus-api` z zakresem zasobowym
`nexus.assistant` (bez `nexus.mail`; zakresy tożsamości `openid` i `email` zostają). Usługę `agent`
planu aplikacja odczytuje z `/api/access` (`nexus_uslugi`); jest tylko w planach z asystentem, bez niej
Nexus odpowiada 402. Zakresy nie
są ograniczone do klienta: każdy klient z wykazu może poprosić o każdy, a o zakresie decyduje aplikacja
(test `services/nexus-api/tests/test_clients_mail.py`).

Oświadczenia konta w `id_token` i `userinfo` są wyłącznie tożsamością konta (decyzja Danaco Official z
15.11.2026). Plan, usługi, limity i dostęp do aplikacji nie trafiają do tokenów: aplikacja odczytuje je z
`GET /api/access/me` albo `GET /api/access/accounts/{sub}` ([Integracja aplikacji](integration-app.md),
rozdz. „Pytanie o dostęp i plan”). Dawne oświadczenia `nexus_plan`, `nexus_active`, `nexus_uslugi`,
`nexus_krotnosc_agenta`, `nexus_apps` i `nexus_grupa` usunięto; `claims_supported` ich nie ogłasza.

| Oświadczenie | Treść |
|---|---|
| `sub` | identyfikator konta (zawsze) |
| `email`, `email_verified` | z zakresem `email` |
| `name`, `locale` | z zakresem `profile` |
| `sid`, `auth_time`, `nonce` | rodzina tokenów, chwila zalogowania sesji przeglądarki, wartość z żądania |

---

## 5. Przebieg logowania

1. Aplikacja przekierowuje na `/oauth/authorize` z `response_type=code`, `client_id`, `redirect_uri`,
   `scope` (z `openid`), `state`, `nonce`, `code_challenge` (`S256`) i opcjonalnie `device_id` oraz
   `device_name` (nazwa na liście „Zalogowane aplikacje” w panelu).
2. Home sprawdza sesję konta; bez niej kieruje na logowanie i wraca na ten sam adres.
3. Kod (60 sekund, jednorazowy, związany z PKCE i adresem powrotu) wraca w `code`, `state` i `iss`.
4. `POST /oauth/token` z `code`, `redirect_uri` i `code_verifier` daje access token, id token i, przy
   `offline_access`, refresh token.

---

## 6. Tokeny i ich czas życia

| Token | Czas | Uwagi |
|---|---|---|
| kod autoryzacji | 60 s | ponowne użycie unieważnia rodzinę wydaną z kodu |
| access token (JWT ES256, `typ=at+jwt`) | 15 min | `sub`, `aud`, `scope`, `client_id`, `sid`, `jti` |
| id token | 15 min | oświadczenia z rozdz. „Zakresy, odbiorcy i oświadczenia” |
| refresh token | 30 dni | jednorazowy: odświeżenie wydaje następny w tej samej rodzinie; ponowne użycie zużytego unieważnia rodzinę |

W bazie leżą wyłącznie skróty kodów i refresh tokenów. Zasoby Home i aplikacje używające
`sprawdz_token_dostepu` sprawdzają dodatkowo, czy rodzina nie została unieważniona, a konto jest
aktywne, więc wylogowanie, zmiana hasła, zmiana adresu i blokada działają od razu, a nie po wygaśnięciu
access tokenu.

---

## 7. Klucze podpisu

Klucze ES256 leżą jako pliki `<kid>.pem` (PKCS#8, 0600) w katalogu `oidc-klucze/` konfiguracji etapu
(0700). Nazwa `kid` zaczyna się znacznikiem czasu utworzenia, a najnowszy klucz jest aktywny.
Poprzednie zostają w JWKS przez 31 dni od utworzenia następcy — dłużej niż sesja aplikacji, bo
wylogowanie sprawdza `id_token_hint` bez wygaśnięcia. Obsługa: `nexus-home-cli oidc-klucze
pokaz|rotuj|sprzataj|przenies` (procedura: [Runbook](runbook.md), rozdz. „Klucze podpisu OIDC”).

---

## 8. Wylogowanie

`/oauth/end-session` z `id_token_hint` kończy rodzinę tokenów i sesję przeglądarki tego konta. Gdy
`post_logout_redirect_uri` jest na liście klienta, użytkownik wraca do aplikacji (z `state`); inaczej
widzi stronę „Wylogowano”. Panel konta pozwala wylogować pojedynczą aplikację
(`DELETE /api/account/devices/{id}`).

### 8.1 Wylogowanie jednokrotne (back-channel)

Gdy rodzina tokenów kończy się poza aplikacją (zakończenie sesji w panelu, zmiana hasła, blokada,
zmiana adresu, usunięcie konta, cofnięcie aplikacji), Home zapisuje w tej samej transakcji wpis w
kolejce `wylogowania_zaplecza` i wysyła klientowi `POST` z polem `logout_token`.

| Cecha `logout_token` | Wartość |
|---|---|
| typ | JWT ES256, `typ=logout+jwt` |
| pola | `iss`, `sub`, `aud` (klient), `iat`, `exp` po 2 godzinach, `jti`, `events`, bez `nonce` |
| `sid` | jest przy wylogowaniu jednej sesji, brak przy wylogowaniu całego konta u klienta |

Odpowiedź 2xx kończy wpis, 400 odrzuca go bez ponawiania, a inne odpowiedzi i błędy połączenia są
ponawiane po 1, 10 i 60 minutach, po czym wpis jest porzucany. Wywołanie nie blokuje operacji na koncie;
pewność daje pytanie `GET /api/access/…` przy odświeżeniu. Adresy klientów podaje
`DANACO_NEXUS_1_HOME_OIDC_LOGOUT_BACKEND` (JSON `{"<client_id>": "https://…"}`); klient bez wpisu niczego
nie dostaje. Odkrywanie ogłasza `backchannel_logout_supported` i `backchannel_logout_session_supported`
tylko przy niepustej konfiguracji. Kontrola: `nexus-home-cli wylogowania-zaplecza kontrola|ponow`.

| Klient | Odbiorca | Adres (staging pod `test.danaco-nexus.pl`) |
|---|---|---|
| `nexus-mail-*` | płaszczyzna sterowania Nexus Mail | `/v1/auth/backchannel-logout` na hoście poczty |
| `nexus-one-desktop`, `nexus-one-android` | Sync Nexus One | `https://api.danaco-nexus.pl/nexus-one2/konto/oauth2/backchannel-logout` |
| `nexus-web` | aplikacja Nexus (`aud=nexus-web`) | `https://app.danaco-nexus.pl/api/auth/home/logout-backend` (staging: `https://test-app.danaco-nexus.pl/api/auth/home/logout-backend`) |

---

## 9. Uwierzytelnienie: prompt, max_age, acr, amr

| Parametr | Zachowanie |
|---|---|
| `prompt=create` | rejestracja z aplikacji: bez sesji kieruje na `/create-account?next=<ten sam adres bez prompt=create>`; po założeniu konta użytkownik wraca do `/oauth/authorize` już zalogowany, więc nie loguje się drugi raz; z sesją parametr jest ignorowany |
| `prompt=login`, `max_age` | ponowne logowanie ze znacznikiem `wymus_od` podpisanym kluczem wystawcy |
| `prompt=none` | brak sesji albo wymagane nowe logowanie daje `login_required`; w połączeniu z inną wartością `invalid_request` |
| `acr_values=https://refeds.org/profile/mfa` | wymusza logowanie tylko dla konta z drugim składnikiem (życzenie klienta, OpenID Connect Core §3.1.2.1); konto bez niego dostaje token z faktycznym `acr` |

`id_token` niesie `amr` (`pwd`, `otp`, `hwk`, `swk`, `user`, `mfa`, `fed` dla konta zewnętrznego) oraz
`acr`: `https://refeds.org/profile/mfa` przy `mfa` w `amr`, inaczej `https://refeds.org/profile/sfa`.
Kod autoryzacji i rodzina refresh tokenów przenoszą `amr` i skrót sesji przeglądarki (`sesja_hash`),
więc odświeżenie zachowuje te wartości, a zakończenie sesji kończy logowania aplikacji wydane z niej.
Klient może też użyć wprost `/create-account?next=…`. Szczegóły drugiego składnika: [Drugi składnik](second-factor.md).

---

## 10. Czego dostawca nie robi

| Czego nie robi | Powód |
|---|---|
| nie sprawdza atestacji producenta kluczy dostępu | decyzja [ADR-0001](../../adr/nexus-home/0001-second-factor-and-access-keys.md) |
| nie wysyła wylogowania jednokrotnego do klienta bez wpisu w `DANACO_NEXUS_1_HOME_OIDC_LOGOUT_BACKEND` | klient nie ma adresu odbiorcy |
| nie przyjmuje odpowiedzi SAML [BRAK] | brak zatwierdzonej biblioteki podpisu XML ([ADR-0006](../../adr/nexus-home/0006-saml-organization-configuration-without-acceptance.md)) |

---

## 11. Kryteria odbioru

| Warunek | Sposób sprawdzenia |
|---|---|
| PKCE `S256` jest obowiązkowe, a kod jednorazowy | `services/nexus-api/tests/test_oidc.py` |
| Wylogowanie jednokrotne trafia do klientów z adresem, z ponowieniami 1, 10 i 60 minut | `services/nexus-api/tests/test_logout_backoffice.py` |
| `prompt=create` kieruje na formularz rejestracji z powrotem do `/oauth/authorize` | `services/nexus-api/tests/test_account_nexus_mail.py` |
| `amr` i `acr` odpowiadają sposobowi logowania | `services/nexus-api/tests/test_two_step.py` |

---

*Koniec dokumentu. Dostawca OpenID Connect — Stan wdrożenia, wersja 1.0.0, 2026-10-12.*

---
*Danaco Nexus Home — konta, logowanie, plany i płatności · v1.0.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone.*
*Warunki korzystania: [Licencja produktu](../../../apps/nexus-one-browser/LICENSE). Kontakt: support@danaco-nexus.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
