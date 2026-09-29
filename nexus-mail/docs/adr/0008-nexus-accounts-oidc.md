# ADR-0008. Nexus Accounts: `nexus-mail-accounts` jako dostawca OIDC ekosystemu

| | |
|---|---|
| **Status** | przyjęta |
| **Data** | 2026-09-29 |
| **Dotyczy** | `nexus-mail-accounts`, Stalwart (`x:Directory` typu `Oidc`), wszystkie klienty |

## Kontekst

Repozytorium `nexus-account` (Nexus One) nie istnieje. System kont Danaco Nexus
(`/danaco/nexus/repozytorium/backend/nexus/portal/konta.py`, FastAPI) nie jest dostawcą OIDC —
nie ma JWKS, WebAuthn ani przepływów OAuth. Zlecenie wymaga jednego konta w ekosystemie.

Fakty ze źródeł Stalwarta 0.16.24 (`crates/common/src/auth/authentication.rs`,
`crates/directory/src/backend/oidc/lookup.rs`):
1. katalog zewnętrzny przypisuje się **per domena**;
2. hasła aplikacji są sprawdzane **przed** katalogiem zewnętrznym (działają dla kont zsynchronizowanych);
3. katalog OIDC przyjmuje wyłącznie poświadczenia `Bearer`; JWT jest weryfikowany kluczami z JWKS
   (algorytmy HMAC odrzucone), z wymaganym `aud` i zakresami; konto jest synchronizowane do
   rejestru lokalnego przy pierwszym logowaniu (`synchronize_account`).

## Rozważone warianty

| Kryterium | Rozszerzyć Danaco Nexus (FastAPI) o OIDC | `nexus-mail-accounts` (NestJS) jako IdP ekosystemu | Katalog wewnętrzny Stalwarta + jego OAuth |
|---|---|---|---|
| Zgodność ze zleceniem (NestJS, OIDC, MFA, passkeys) | inny stos, zmiana produkcji Nexusa | pełna | brak passkeys, SAML, urządzeń, RODO |
| Ryzyko dla produkcji Nexusa | wysokie | brak | brak |
| Jedno konto w ekosystemie | tak | tak — Nexus federuje się jako klient OIDC | nie |
| Integracja ze Stalwartem | przez OIDC | przez OIDC (katalog per domena) | natywna |

## Decyzja

`nexus-mail-accounts` jest dostawcą OpenID Connect dla całego ekosystemu Nexus
(issuer `https://accounts.danaco-nexus.pl`): OAuth 2.1 (kod autoryzacyjny + PKCE obowiązkowo,
bez implicit i password grant), tokeny dostępu JWT podpisane asymetrycznie (ES256, rotacja kluczy,
JWKS), refresh token z rotacją i wykrywaniem ponownego użycia, MFA (TOTP, passkeys), SAML 2.0
i OIDC jako federacja wejściowa dla organizacji.

Stalwart: dla domen zarządzanych przez Nexus (`danaco-nexus.pl`, domeny systemowe, domeny klientów)
katalog `x:Directory` typu `Oidc` z `issuerUrl` = issuer kont, `claimUsername` = `email`,
`requireAudience` = `nexus-mail`, `requireScopes` = `mail`. Klienci Nexus wysyłają do JMAP, CalDAV
i CardDAV token dostępu jako `Bearer`. Klienci zewnętrzni IMAP/SMTP/POP3 używają haseł aplikacji
(zakładanych przez płaszczyznę sterowania) albo OAUTHBEARER.

Danaco Nexus (FastAPI) przechodzi na logowanie przez OIDC w osobnym, późniejszym kroku
(poza zakresem zlecenia; instrukcja w dokumentacji integracji).

## Konsekwencje

- Skrzynka powstaje w rejestrze Stalwarta przed pierwszym logowaniem (provisioning `x:Account`
  przez płaszczyznę sterowania) — współdziałanie provisioningu z katalogiem OIDC jest weryfikowane
  testem integracyjnym F4; jeśli Stalwart odrzuca konta lokalne w domenie z katalogiem
  zewnętrznym, provisioning przechodzi na wyzwolenie synchronizacji (pierwsze żądanie z tokenem
  usługowym `impersonation`) — decyzja zostanie uzupełniona wynikiem testu.
- Tokeny dostępu są krótkie (5 min) — Stalwart buforuje klucze JWKS, nie tokeny; unieważnienie
  sesji działa w ciągu czasu życia tokenu.
