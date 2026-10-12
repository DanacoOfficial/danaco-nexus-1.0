# Dostawca OIDC Nexus Home

| | |
|---|---|
| **Zakres** | `backend/nexus_home/api/oidc.py`, `oidc/` (`klienci.py`, `serwis.py`, `tokeny.py`, `klucze.py`, `roszczenia.py`, `ponowne_logowanie.py`), `models/oidc.py`, `wylogowanie_zaplecza.py` |
| **Czytelnik** | programista aplikacji logującej się kontem Danaco Nexus i administrator Nexus Home |
| **Umowa** | `umowy/konta/openapi.yaml` w repozytorium głównym platformy (operacje `zaimplementowane` mają odpowiedniki w kodzie) |

## Spis treści

1. [Model](#1-model)
2. [Punkty końcowe](#2-punkty-końcowe)
3. [Klienci i adresy powrotu](#3-klienci-i-adresy-powrotu)
4. [Zakresy, odbiorcy i oświadczenia](#4-zakresy-odbiorcy-i-oświadczenia)
5. [Przebieg logowania](#5-przebieg-logowania)
6. [Tokeny i ich czas życia](#6-tokeny-i-ich-czas-życia)
7. [Klucze podpisu](#7-klucze-podpisu)
8. [Wylogowanie](#8-wylogowanie)
9. [Uwierzytelnienie: `prompt`, `max_age`, `acr`, `amr`](#9-uwierzytelnienie-prompt-max_age-acr-amr)
10. [Czego dostawca nie robi](#10-czego-dostawca-nie-robi)

## 1. Model

Nexus Home jest jedynym dostawcą tożsamości platformy (Nexus, Nexus One, Nexus Mail). Aplikacje są klientami
**publicznymi** pierwszej strony: bez sekretu klienta (`token_endpoint_auth_methods_supported: none`), z
obowiązkowym PKCE `S256`, bez ekranu zgody. Hasła widzi wyłącznie Home; aplikacja dostaje kod, a w zamian
tokeny. Logowaniem w `/oauth/authorize` jest istniejąca sesja przeglądarki konta (`konta-i-sesje.md`).

## 2. Punkty końcowe

Pod wystawcą etapu (`NEXUS_HOME_OIDC_WYSTAWCA`: `https://danaco-nexus.pl` albo `https://test.danaco-nexus.pl`).

| Trasa | Działanie |
|---|---|
| `GET /.well-known/openid-configuration` | odkrywanie (publiczne, pamięć podręczna 5 minut); bez wystawcy w konfiguracji `503` |
| `GET /.well-known/jwks.json` | klucze publiczne: aktywny i poprzednie z okresu retencji |
| `GET /oauth/authorize` | kod autoryzacji; niezalogowanego (albo wymagającego ponownego logowania) kieruje na `/zaloguj?next=…`, a przy `prompt=none` zwraca `login_required`; obsługuje `prompt=login`, `max_age`, `acr_values` (rozdz. 9) |
| `POST /oauth/token` | `authorization_code` i `refresh_token` (rotacja); wymiana z kluczem aplikacji nie ma limitu po adresie IP |
| `GET`, `POST /oauth/userinfo` | oświadczenia konta według zakresów tokenu |
| `POST /oauth/revoke` | RFC 7009; unieważnia rodzinę tokenów, odpowiada `200` także dla nieznanego tokenu |
| `GET`, `POST /oauth/end-session` | wylogowanie z `id_token_hint` i opcjonalnym `post_logout_redirect_uri` |
| `GET /oauth/nexus-one/callback`, `/oauth/nexus-one/android` | strony zapasowe adresu powrotu Nexus One |

Nieudane wymiany w `/oauth/token` z jednego adresu IP (sieć `/64` dla IPv6): po 30 w 15 minut odpowiedź `429`;
licznik jest w bazie (wspólny dla procesów, trwały po restarcie).

## 3. Klienci i adresy powrotu

Wykaz klientów jest w kodzie (`oidc/klienci.py`), nie w bazie:

| `client_id` | Aplikacja | Adresy powrotu |
|---|---|---|
| `nexus-one-desktop` | Nexus One (komputer) | `<wystawca>/oauth/nexus-one/callback` |
| `nexus-one-android` | Nexus One (Android) | `<wystawca>/oauth/nexus-one/android` |
| `nexus-web` | Nexus (witryna) | `<adres aplikacji>/api/auth/home/powrot` z `NEXUS_HOME_ADRESY_APLIKACJI`; wylogowanie także na `/` |
| `nexus-mail-web`, `nexus-mail-account-center`, `nexus-mail-admin`, `nexus-mail-mobile` | Nexus Mail | z `NEXUS_HOME_OIDC_ADRESY_KLIENTOW` (JSON `{"<client_id>": {"powrot": […], "wylogowanie": […]}}`) |

`redirect_uri` i `post_logout_redirect_uri` porównuje się dokładnie z wykazem etapu; klient bez adresów (np. Nexus
Mail bez wpisu w konfiguracji etapu) dostaje błąd żądania logowania. Dozwolone adresy: `https`, `http` tylko na
pętli zwrotnej, schemat własny aplikacji w odwróconej domenie (RFC 8252), bez fragmentu.

## 4. Zakresy, odbiorcy i oświadczenia

Zakresy: `openid`, `email`, `profile`, `offline_access` oraz zasobowe `nexus.sync`, `nexus.assistant`, `nexus.cloud`,
`nexus.browser_policy`, `nexus.calendar`, `nexus.mail`. Odbiorca (`aud`) access tokenu wynika z zakresów:
`nexus-api` (asystent, chmura, polityka przeglądarki, kalendarz), `nexus-one-sync` (`nexus.sync`), `nexus-mail`
(`nexus.mail`); aplikacja może zawęzić odbiorcę parametrem `resource`.

Asystent w Nexus Mail działa wyłącznie przez asystenta Nexusa: klient `nexus-mail-*` prosi w `authorize` o
`nexus.assistant` (razem z `nexus.mail` albo osobno), a w wymianie kodu podaje `resource=nexus-api`; dostaje wtedy
access token dla odbiorcy `nexus-api` z zakresem zasobowym `nexus.assistant` (bez `nexus.mail`; zakresy tożsamości `openid` i `email` zostają) i `nexus_uslugi` w `id_token`
(usługa `agent` tylko w planach z asystentem, inaczej Nexus odpowiada 402). Zakresy nie są ograniczone do klienta:
każdy klient z wykazu może o każdy poprosić, a o zakresie decyduje aplikacja (test:
`backend/tests/test_klienci_poczty.py`). Telefon Nexus One to klient `nexus-one-android` (adres powrotu
`<wystawca>/oauth/nexus-one/android`).

Oświadczenia konta (`id_token`, `userinfo`): zawsze `sub`, `nexus_plan` (kod planu z asystentem albo `null`),
`nexus_active`, `nexus_uslugi`, `nexus_krotnosc_agenta`, `nexus_apps` (aplikacje dostępne kontu — wszystkie dla
aktywnego konta) i `nexus_grupa` (zawsze `null`, grup nie ma); z zakresem `email`: `email`, `email_verified`;
z `profile`: `name`, `locale`. Id token niesie też `sid` (rodzina tokenów), `auth_time` (chwila zalogowania
sesji przeglądarki) i `nonce`.

## 5. Przebieg logowania

1. Aplikacja przekierowuje na `/oauth/authorize` z `response_type=code`, `client_id`, `redirect_uri`, `scope`
   (z `openid`), `state`, `nonce`, `code_challenge` (`S256`) i opcjonalnie `device_id`, `device_name` (nazwa na
   liście „Zalogowane aplikacje” panelu).
2. Home sprawdza sesję konta; bez niej kieruje na logowanie i wraca na ten sam adres.
3. Kod (60 sekund, jednorazowy, związany z PKCE i adresem powrotu) wraca w `code`, `state` i `iss`.
4. `POST /oauth/token` z `code`, `redirect_uri`, `code_verifier` daje access token, id token i (przy
   `offline_access`) refresh token.

## 6. Tokeny i ich czas życia

| Token | Czas | Uwagi |
|---|---|---|
| kod autoryzacji | 60 s | ponowne użycie unieważnia wydaną z niego rodzinę |
| access token (JWT ES256, `typ=at+jwt`) | 15 min | `sub`, `aud`, `scope`, `client_id`, `sid`, `jti` |
| id token | 15 min | patrz rozdz. 4 |
| refresh token | 30 dni | jednorazowy: każde odświeżenie wydaje następny w tej samej rodzinie; ponowne użycie zużytego unieważnia rodzinę |

W bazie są wyłącznie skróty kodów i refresh tokenów. Zasoby Home i aplikacje używające `sprawdz_token_dostepu`
sprawdzają dodatkowo, czy rodzina nie została unieważniona, a konto jest aktywne — wylogowanie, zmiana hasła,
zmiana adresu e-mail i blokada działają od razu, nie po wygaśnięciu access tokenu.

## 7. Klucze podpisu

Klucze ES256 leżą jako pliki `<kid>.pem` (PKCS#8, 0600) w katalogu `…/nexus-home/config/oidc-klucze/` etapu
(0700); `kid` zaczyna się znacznikiem czasu utworzenia, najnowszy jest aktywny. Poprzednie zostają w JWKS przez
31 dni od utworzenia następcy — dłużej niż sesja aplikacji, bo wylogowanie sprawdza `id_token_hint` bez
wygaśnięcia. Obsługa: `nexus-home-cli oidc-klucze pokaz|rotuj|sprzataj|przenies` (procedura: `runbook.md`).

## 8. Wylogowanie

`/oauth/end-session` z `id_token_hint` kończy rodzinę tokenów i sesję przeglądarki tego konta, a gdy
`post_logout_redirect_uri` jest na liście klienta — wraca do aplikacji (z `state`); inaczej pokazuje stronę
„Wylogowano”. Panel konta pozwala wylogować pojedynczą aplikację (`DELETE /api/konto/urzadzenia/{id}`).

### 8.1 Wylogowanie jednokrotne (back-channel)

Gdy rodzina tokenów kończy się poza aplikacją (zakończenie sesji w panelu, zmiana hasła, blokada, zmiana adresu,
usunięcie konta, cofnięcie aplikacji), Home zapisuje w tej samej transakcji wpis w kolejce `wylogowania_zaplecza`
i wysyła klientowi `POST` z polem `logout_token` (JWT ES256, `typ=logout+jwt`, `iss`, `sub`, `aud` = klient, `iat`,
`exp` po 2 godzinach, `jti`, `events`, bez `nonce`; z `sid` dla jednej sesji, bez `sid` dla całego konta u klienta).
2xx kończy wpis, 400 odrzuca bez ponawiania, inne odpowiedzi i błędy połączenia ponawia po 1, 10 i 60 minutach, a
potem porzuca wpis. Wywołanie nie blokuje operacji na koncie; pewność daje pytanie `GET /api/dostep/…` przy odświeżeniu.
Adresy klientów podaje `NEXUS_HOME_OIDC_WYLOGOWANIE_ZAPLECZA` (JSON `{"<client_id>": "https://…"}`); klient bez wpisu
niczego nie dostaje. Odkrywanie ogłasza `backchannel_logout_supported` i `backchannel_logout_session_supported` tylko
przy niepustej konfiguracji. Kontrola: `nexus-home-cli wylogowania-zaplecza kontrola|ponow` (`runbook.md`, rozdz. 12).

| Klient | Odbiorca | Adres (produkcja; przedsionek pod `test.danaco-nexus.pl`) |
|---|---|---|
| `nexus-mail-*` | płaszczyzna sterowania Nexus Mail (ADR-0040) | `/v1/auth/backchannel-logout` na hoście poczty |
| `nexus-one-desktop`, `nexus-one-android` | Sync Nexus One (ADR-0063 Nexus One) | `https://api.danaco-nexus.pl/nexus-one2/konto/oauth2/backchannel-logout` |
| `nexus-web` | aplikacja Nexus (`aud=nexus-web`) | `https://app.danaco-nexus.pl/api/auth/home/wylogowanie-zaplecza` (przedsionek: `https://test-app.danaco-nexus.pl/api/auth/home/wylogowanie-zaplecza`) |

## 9. Uwierzytelnienie: `prompt`, `max_age`, `acr`, `amr`

`prompt=create` (rejestracja z aplikacji, decyzja 34) bez sesji kieruje na `/zaloz-konto?next=<ten sam adres bez
prompt=create>`; po założeniu konta użytkownik wraca do `/oauth/authorize` już zalogowany, więc nie loguje się drugi
raz (z sesją `prompt=create` jest ignorowane). Klient może też od razu użyć `/zaloz-konto?next=…`.
`prompt=login` i `max_age` kończą się ponownym logowaniem ze znacznikiem `wymus_od` podpisanym kluczem wystawcy;
`prompt=none` z brakiem sesji albo wymaganym nowym logowaniem daje `login_required`, a w połączeniu z inną wartością
`invalid_request`. `acr_values=https://refeds.org/profile/mfa` wymusza logowanie tylko dla konta z drugim składnikiem
(życzenie klienta, OIDC Core §3.1.2.1); konto bez niego dostaje token z faktycznym `acr`. `id_token` niesie `amr`
(`pwd`, `otp`, `hwk`, `swk`, `user`, `mfa`, `fed` dla konta zewnętrznego) i `acr`: `https://refeds.org/profile/mfa`
przy `mfa` w `amr`, inaczej `https://refeds.org/profile/sfa`. Kod autoryzacji i rodzina refresh tokenów przenoszą
`amr` i skrót sesji przeglądarki (`sesja_hash`), więc odświeżenie zachowuje wartości, a zakończenie sesji kończy
logowania aplikacji wydane z niej. Szczegóły drugiego składnika: `drugi-skladnik.md`.

## 10. Czego dostawca nie robi

- Nie sprawdza atestacji producenta kluczy dostępu.
- Nie wysyła wylogowania jednokrotnego do klienta bez wpisu w `NEXUS_HOME_OIDC_WYLOGOWANIE_ZAPLECZA`.
- Nie przyjmuje odpowiedzi SAML (brak zatwierdzonej biblioteki podpisu XML, ADR-0006).
