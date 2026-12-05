<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-mail/0008-nexus-accounts-oidc.md -->
<!-- Responsibility:   Documents 0008-nexus-accounts-oidc.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# ADR-0008. Nexus Accounts: `nexus-mail-accounts` jako dostawca OIDC ekosystemu

| | |
|---|---|
| **Status** | zastąpiona przez ADR-0031 (konta w Nexus Home); fakty o katalogu OIDC Stalwarta nadal obowiązują |
| **Data** | 2026-09-29 |
| **Dotyczy** | `nexus-mail-accounts`, Stalwart (`x:Directory` typu `Oidc`), wszystkie klienty |

## Kontekst

Repozytorium `nexus-account` (Nexus One) nie istnieje. System kont Danaco Nexus
(`nexus/backend/nexus/portal/konta.py`, FastAPI) nie jest dostawcą OIDC —
nie ma JWKS, WebAuthn ani przepływów OAuth. Zlecenie wymaga jednego konta w ekosystemie.

Fakty ze źródeł Stalwarta 0.16.24 (`crates/common/src/auth/authentication.rs`,
`crates/directory/src/backend/oidc/{lookup,config}.rs`), potwierdzone testem
`serwer/tests/integration/oidc-directory.test.ts`:
1. przypisanie katalogu **per domena** (`Domain.directoryId`) działa wyłącznie w wydaniu Enterprise
   (fragment `LicenseRef-SEL`); w AGPL obowiązuje **jeden katalog domyślny** `Authentication.directoryId`
   dla wszystkich logowań;
2. klucze API (`api_…`) i hasła aplikacji (`app_…`) są weryfikowane **przed** katalogiem — działają przy
   katalogu OIDC;
3. katalog OIDC przyjmuje wyłącznie `Bearer`; JWT weryfikowany kluczami z JWKS (HMAC odrzucone), wydawca
   musi być zgodny co do znaku, `aud` wymagane, zakresy z roszczenia `scope` (napis lub tablica), tolerancja
   zegara 60 s; logowanie hasłem (Basic) przy katalogu OIDC jest odrzucane;
4. nieznany `kid` powoduje ponowne pobranie JWKS dopiero, gdy pamięć kluczy ma ≥ 300 s — nowy klucz musi być
   opublikowany w JWKS co najmniej 5 minut przed pierwszym podpisem;
5. dokument discovery pobierany jest przy budowie katalogu (start i `ReloadSettings`) z ponawianiem —
   dostawca kont musi być osiągalny przed Stalwartem;
6. konto założone przez płaszczyznę sterowania przed pierwszym logowaniem przyjmuje pocztę, a token
   z jego adresem mapuje się na to samo konto (bez duplikatu, z zachowaną quota).

## Rozważone warianty

| Kryterium | Rozszerzyć Danaco Nexus (FastAPI) o OIDC | `nexus-mail-accounts` (NestJS) jako IdP ekosystemu | Katalog wewnętrzny Stalwarta + jego OAuth |
|---|---|---|---|
| Zgodność ze zleceniem (NestJS, OIDC, MFA, passkeys) | inny stos, zmiana production Nexusa | pełna | brak passkeys, SAML, urządzeń, RODO |
| Ryzyko dla production Nexusa | wysokie | brak | brak |
| Jedno konto w ekosystemie | tak | tak — Nexus federuje się jako klient OIDC | nie |
| Integracja ze Stalwartem | przez OIDC | przez OIDC (katalog per domena) | natywna |

## Decyzja

`nexus-mail-accounts` jest dostawcą OpenID Connect dla całego ekosystemu Nexus
(issuer `https://accounts.danaco-nexus.pl`): OAuth 2.1 (kod autoryzacyjny + PKCE obowiązkowo,
bez implicit i password grant), tokeny dostępu JWT podpisane asymetrycznie (ES256, rotacja kluczy,
JWKS), refresh token z rotacją i wykrywaniem ponownego użycia, MFA (TOTP, passkeys), SAML 2.0
i OIDC jako federacja wejściowa dla organizacji.

Stalwart: **katalog domyślny** `x:Directory` typu `Oidc` (`Authentication.directoryId`) z `issuerUrl`
= issuer kont, `claimUsername` = `email`, `requireAudience` = `nexus-mail`, `requireScopes` = `mail`.
- Klienci Nexus wysyłają do JMAP, CalDAV i CardDAV token dostępu jako `Bearer`.
- Klienci zewnętrzni IMAP/SMTP/POP3/CalDAV używają haseł aplikacji zakładanych w imieniu użytkownika
  jego tokenem (Account Center, webmail) albo OAUTHBEARER/XOAUTH2 z tokenem Nexus Accounts.
- Płaszczyzna sterowania uwierzytelnia się kluczem API konta administracyjnego (zakładanym przy bootstrapie
  w trybie recovery, przechowywanym w menedżerze sekretów).
- Konta systemowe (`postmaster`, `abuse`, `dmarc`, `tlsrpt`) nie mają haseł — obsługują je osoby przez
  skrzynki współdzielone i uprawnienia.
- Kolejność startu: `nexus-mail-accounts` (zdrowy) prowadzi do Stalwart.
- Rotacja kluczy podpisu kont: nowy klucz publikowany w JWKS 24 h przed użyciem, stary pozostaje 24 h po
  wycofaniu (≫ 300 s okna odświeżania Stalwarta i czasu życia tokenu).

Danaco Nexus (FastAPI) przechodzi na logowanie przez OIDC w osobnym, późniejszym kroku
(poza zakresem zlecenia; instrukcja w dokumentacji integracji).

## Konsekwencje

- Skrzynka powstaje w rejestrze Stalwarta przed pierwszym logowaniem (provisioning `x:Account`
  przez płaszczyznę sterowania) — potwierdzone testem kontraktu.
- Jeden dostawca tożsamości dla całego serwera: domeny klientów z własnym IdP (SSO organizacji) są
  obsługiwane federacją w `nexus-mail-accounts` (OIDC/SAML wejściowe), nie katalogami Stalwarta.
- Hasło konta Nexus nigdy nie trafia do Stalwarta; IMAP bez OAuth wymaga hasła aplikacji.
- Tokeny dostępu są krótkie (5 min) — Stalwart buforuje klucze JWKS, nie tokeny; unieważnienie
  sesji działa w ciągu czasu życia tokenu.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
