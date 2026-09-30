# Architektura Nexus Mail

## Składniki

```
             Internet (SMTP 25/465/587, IMAP 993, POP3 995, ManageSieve 4190, HTTPS 443)
                 │                                         │
          ┌──────┴───────┐                       ┌─────────┴──────────┐
          │   Stalwart   │◄──── JMAP / DAV ──────│  Caddy (brzeg TLS) │
          │   0.16.24    │                       └─┬───┬───┬───┬──────┘
          │ SMTP IMAP    │   milter    ┌───────┐   │   │   │   │
          │ POP3 JMAP    │────────────►│ clamd │   │   │   │   │
          │ CalDAV/Card  │             └───────┘   │   │   │   │
          │ DAV, Sieve   │──webhook (ślad)──┐      │   │   │   │
          └──────▲───────┘                  ▼      │   │   │   │
                 │ API zarządzania   ┌──────────────┐  │   │   │
                 └───────────────────│ control-plane│◄─┼───┼───┤  domeny, skrzynki, DNS, ślad
                                     │  (NestJS)    │  │   │   │
                                     └──────▲───────┘  │   │   │
┌───────────────┐  OIDC/RFC 8707   ┌───────┴──────┐   │   │   │
│ Nexus Accounts│◄────────────────│  admin-api   │◄──┼───┼───┤  role, audyt
│ OIDC, MFA,    │                 └──────────────┘   │   │   │
│ passkeys      │◄──────────── BFF: webmail (13100), Account Center (13101), portal (13102)
└──────┬────────┘                                    │
       │                     assistant (13003) ◄─────┘  brama modeli: Ollama / OpenAI / Anthropic / Gemini
  PostgreSQL · Valkey
```

| Składnik | Repozytorium | Rola | ADR |
|---|---|---|---|
| Stalwart 0.16.24 | konfiguracja w `nexus-mail-server` | wszystkie protokoły poczty, kalendarza i kontaktów; antyspam, DKIM/SPF/DMARC/ARC | 0001, 0002, 0003 |
| `stalwart-plan`, `stalwart-init` | `nexus-mail-server` | konfiguracja serwera jako kod, nakładana w trybie recovery | 0016, 0026 |
| control-plane | `nexus-mail-server` | domeny i kreator DNS, skrzynki, samoobsługa, ślad wiadomości, organizacje | 0019, 0022 |
| Nexus Accounts | `nexus-mail-accounts` | dostawca OIDC, rejestracja, MFA (TOTP, passkeys), urządzenia, provisioning | 0008, 0011, 0014 |
| assistant (Copilot) | `nexus-mail-copilot` | brama modeli z przełączaniem, limity, treść poczty jako dane | 0012, 0024 |
| admin-api + portal | `nexus-mail-admin`, `nexus-mail/apps/admin` | RBAC 4 role × 21 operacji, audyt | 0025 |
| webmail, Account Center | `nexus-mail/apps/web`, `apps/account-center` | Next.js z BFF: tokeny tylko na serwerze, sesje szyfrowane w Valkey | 0007, 0020, 0021 |
| desktop, mobile | `nexus-mail/apps/desktop`, `apps/mobile` | Tauri 2 (okno webmaila, powiadomienia), Expo (PKCE, Keystore/Keychain) | 0005, 0006 |
| wspólne pakiety | `nexus-mail/packages/*` | klient JMAP, domena, synchronizacja, design system (4 motywy), i18n, marka | 0009, 0013, 0017 |
| wdrożenie | `nexus-mail-infra` | Compose, Helm, Terraform, monitoring, kopie | 0026 |

## Uwierzytelnianie i autoryzacja

- Jeden dostawca tożsamości: Nexus Accounts (OIDC, PKCE). Tokeny dostępu mają odbiorcę z RFC 8707:
  `urn:nexus:mail` (JMAP w Stalwarcie — katalog OIDC jako domyślny), `urn:nexus:accounts`,
  `urn:nexus:control-plane`, `urn:nexus:assistant`, `urn:nexus:admin`.
- Aplikacje web nie trzymają tokenów w przeglądarce (BFF, ciasteczko sesji `__Host-`, sesja AES-256-GCM
  w Valkey). Natywne: PKCE i bezpieczny magazyn systemu.
- Usługi między sobą: client credentials (`accounts:admin`) i tokeny usług płaszczyzny sterowania;
  Stalwart — klucz API tworzony przez `stalwart-init`.
- Portal: rola sprawdzana w `admin-api` wobec organizacji celu wziętej z danych celu, nie z żądania.

## Przepływy

- **Przyjęcie poczty**: MX → Stalwart (SPF/DKIM/DMARC, reguły antyspamowe, milter ClamAV) → Sieve
  użytkownika → skrzynka; webhook do płaszczyzny sterowania zapisuje ślad (bez treści).
- **Wysyłka**: klient (JMAP `EmailSubmission` lub SMTP 587/465) → limity (godzinowe, dobowe, nowe konta)
  → podpis DKIM (RSA i Ed25519) → doręczenie MX z MTA-STS/DANE.
- **Rejestracja**: Account Center → Accounts (konto, e-mail weryfikacyjny od `no-reply@`) → control-plane
  tworzy skrzynkę w domenie samoobsługowej → webmail.
- **Czas rzeczywisty**: JMAP push (EventSource) do webmaila i desktopu.

## Dane

| Magazyn | Zawartość | Kopia |
|---|---|---|
| RocksDB Stalwarta | poczta, kalendarze, kontakty, zadania, notatki, ustawienia serwera | archiwum wolumenu |
| PostgreSQL `accounts` | konta, MFA (sekrety szyfrowane), sesje OIDC, klienci | `pg_dump` |
| PostgreSQL `control` | domeny, organizacje, ślad wiadomości (retencja 30 dni) | `pg_dump` |
| PostgreSQL `admin` | role portalu, audyt | `pg_dump` |
| Valkey | sesje BFF (szyfrowane), limity, pamięć podręczna | nie (ulotne) |
