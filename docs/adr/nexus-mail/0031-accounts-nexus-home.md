<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-mail/0031-accounts-nexus-home.md -->
<!-- Responsibility:   Documents 0031-accounts-nexus-home.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# ADR-0031: Konta Nexus Home zamiast Nexus Accounts

- Status: przyjęta
- Data: 2026-10-07
- Zastępuje: ADR-0008 (dostawca tożsamości), część ADR-0021, ADR-0022, ADR-0024 i ADR-0025 dotyczącą Nexus Accounts
- Dotyczy: `aplikacja/` (web, account-center, admin, mobile, `packages/bff`), `serwer/` (control-plane, plan
  Stalwarta), `administracja/`, `asystent/`, `infrastruktura/`; usunięty składnik `konta/`

## Kontekst

Plan Nexus 1.0 (etap 4, krok 4.3) prowadzi wszystkie aplikacje na jedno konto: konta istnieją wyłącznie
w Nexus Home (dostawca OIDC, `/api/access/*`, plany), a umowa `repozytorium/umowy/konta` opisuje, co aplikacje
z niego biorą. Każde aktywne konto ma dostęp do wszystkich aplikacji (decyzja właściciela). Nexus Mail miał
własną usługę kont (`konta/`, ADR-0008) z bazą, MFA, passkeys, organizacjami i klientami usługowymi.

Stalwart (AGPL, ADR-0008) uwierzytelnia tokeny Bearer jednym katalogiem domyślnym typu OIDC, a nazwę konta
pocztowego bierze z roszczenia tokenu (`claimUsername: email`) i wymaga `aud` oraz zakresu. Nexus Home nie zna
adresów skrzynek: roszczenie `email` jego tokenów to adres kontaktowy konta.

## Rozważone warianty

| Kryterium | Token Home prosto do Stalwarta | Hasła aplikacji Stalwarta zakładane za konto | Token serwera poczty z płaszczyzny sterowania |
|---|---|---|---|
| Adres skrzynki w tokenie | brak (Home nie zna skrzynek) | niepotrzebny | tak — pierwsza skrzynka konta |
| Zmiana w Home | roszczenie z adresem skrzynki (Home musiałby znać pocztę) | brak | brak |
| Sekret w sesji webmaila | token Home | trwałe hasło poczty | token krótkotrwały (5 min) |
| Unieważnienie konta | po wygaśnięciu tokenu Home | ręczne usuwanie haseł | przy każdej wymianie pytanie `/api/access/me` |
| Klienci natywni (OAUTHBEARER) | tak | nie | tak |

## Decyzja

1. **Logowanie.** Webmail (i okno aplikacji desktop), Account Center, portal administratora i aplikacja mobilna
   są klientami publicznymi Nexus Home: `nexus-mail-web`, `nexus-mail-account-center`, `nexus-mail-admin`,
   `nexus-mail-mobile` (PKCE S256, refresh token z rotacją, wylogowanie przez `end-session`, w aplikacji mobilnej
   `revoke`). Adresy powrotu i wylogowania podaje konfiguracja etapu Home (`DANACO_NEXUS_1_HOME_OIDC_ADDRESSES_CLIENTS`).
   Zakres `nexus.mail` daje token dla odbiorcy `nexus-mail`.
2. **Tożsamość.** Właścicielem skrzynek, list, domen i ról portalu jest `sub` konta Home. Płaszczyzna sterowania,
   asystent i `admin-api` sprawdzają tokeny Home kluczami JWKS Home: wystawca, `aud=nexus-mail`, zakres
   `nexus.mail`, klient Nexus Mail (portal przyjmuje tylko `nexus-mail-admin`).
3. **Token serwera poczty.** Płaszczyzna sterowania wymienia token Home (`POST /v1/me/mail-token`; najpierw
   `GET /api/access/me?aplikacja=nexus-mail` w Home) na token ES256 (`typ=at+jwt`, `aud=nexus-mail`,
   `scope=mail`, `email` = skrzynka logowania, 5 min). Pod `/mail-tokens` publikuje discovery, JWKS (z poprzednim
   kluczem przy rotacji) i userinfo; to jest `issuerUrl` katalogu OIDC Stalwarta. Skrzynką logowania jest
   pierwsza skrzynka konta (tabela `mail_accounts`), a po jej usunięciu kolejna własna skrzynka.
4. **Cykl życia konta.** Home nie powiadamia aplikacji o usunięciu konta (back-channel logout jest propozycją
   umowy), więc zadanie `POST /v1/mailboxes/maintenance/sync-accounts` pyta Home kluczem aplikacji
   (`/api/access/accounts/{sub}`) o właścicieli skrzynek; `konto_nieznane` usuwa ich skrzynki (legal hold
   wstrzymuje usunięcie). Konto zablokowane zachowuje skrzynki — Home odrzuca jego tokeny, więc nie dostaje
   tokenu poczty. Limit nowych kont liczy się od pierwszego użycia Nexus Mail, bo Home nie podaje daty założenia.
5. **Portal administratora.** Organizacje prowadzi płaszczyzna sterowania (lista, członkowie = właściciele
   skrzynek w domenach organizacji); zakłada je właściciel platformy. Właściciele platformy pochodzą z
   `PLATFORM_OWNERS` (`sub` kont Home). Zasady logowania (MFA, długość hasła), blokada konta, MFA, passkeys
   i urządzenia należą do Home i znikają z portalu oraz z Account Center (odnośnik do panelu konta Home).
6. **Kolejność startu.** Płaszczyzna sterowania startuje przed `stalwart-init` (Stalwart czyta discovery
   wystawcy przy przeładowaniu ustawień), a klucz API Stalwarta czyta z pliku przy pierwszym użyciu
   (`STALWART_API_KEY_PATH`).

## Konsekwencje

- Składnik `konta/`, jego baza `accounts`, klienci `client_credentials` (`accounts:admin`, `mail:admin`) i tokeny
  dla zasobów `urn:nexus:*` znikają; usługi Nexus Mail wołają płaszczyznę sterowania tylko tokenami usług.
- Webmail trzyma w sesji token Home i krótki token poczty; zapisy sesji idą w kolejce (rotacja refresh tokenu).
- Konto bez skrzynki dostaje w webmailu odnośnik do Account Center, a w aplikacji mobilnej komunikat.
- Hasła aplikacji (IMAP/SMTP) działają jak dotąd — zakłada je token poczty.
- Wdrożenie wymaga w Home wpisów adresów klientów Nexus Mail i klucza aplikacji `nexus-mail`
  (`nexus-home-cli klucz-aplikacji nexus-mail`; sekret `home_app_key` w Nexus Mail).

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
