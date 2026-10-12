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
┌───────────────┐  OIDC, /api/dostep ┌─────┴──────┐  │   │   │
│ Nexus Home    │◄───────────────────│  admin-api  │◄─┼───┼───┤  role, audyt
│ (konta, OIDC, │                    └─────────────┘  │   │   │
│ MFA, plany)   │◄──────────── BFF: webmail (13100), Account Center (13101), portal (13102)
└───────────────┘                                    │
       │                     assistant (13003) ◄─────┘  pośrednik do asystenta Nexusa (ADR-0073)
  PostgreSQL · Valkey
```

| Składnik | Repozytorium | Rola | ADR |
|---|---|---|---|
| Stalwart 0.16.24 | konfiguracja w `nexus-mail-server` | wszystkie protokoły poczty, kalendarza i kontaktów; antyspam, DKIM/SPF/DMARC/ARC | 0001, 0002, 0003 |
| `stalwart-plan`, `stalwart-init` | `nexus-mail-server` | konfiguracja serwera jako kod, nakładana w trybie recovery | 0016, 0026 |
| control-plane | `nexus-mail-server` | domeny i kreator DNS, skrzynki, samoobsługa, ślad wiadomości, organizacje, tokeny serwera poczty (`/mail-tokens`) | 0019, 0022, 0031 |
| Nexus Home (poza Nexus Mail) | `nexus-home` | konta, logowanie OIDC, MFA, urządzenia, plany; umowa `repozytorium/umowy/konta` | 0031 |
| assistant (Nexus) | `nexus-mail-assistant` | pośrednik do asystenta Nexusa: weryfikacja tokenu Home, limity, treść poczty jako dane, filtr akcji | 0012, 0024, 0073 |
| admin-api + portal | `nexus-mail-admin`, `aplikacja/apps/admin` | RBAC 4 role × 23 operacje, audyt | 0025 |
| webmail, Account Center | `aplikacja/apps/web`, `apps/account-center` | Next.js z BFF: tokeny tylko na serwerze, sesje szyfrowane w Valkey | 0007, 0020, 0021 |
| desktop, mobile | `aplikacja/apps/desktop`, `apps/mobile` | Tauri 2 (okno webmaila, powiadomienia), Expo (PKCE, Keystore/Keychain) | 0005, 0006 |
| wspólne pakiety | `aplikacja/packages/*` | klient JMAP, domena, synchronizacja, design system (4 motywy), i18n, marka | 0009, 0013, 0017 |
| wdrożenie | `infrastruktura` | Compose, stos etapów na danaco-nexus, monitoring, bramka lokalna wydań (bez Helm, Terraform i kopii) | 0026, 0032, 0034, 0038 |

## Uwierzytelnianie i autoryzacja

- Jeden dostawca tożsamości: Nexus Home (OIDC, PKCE; ADR-0031). Klienci Nexus Mail dostają token dla odbiorcy
  `nexus-mail` (zakres `nexus.mail`), który przyjmują płaszczyzna sterowania (`/v1/me`), asystent i `admin-api`.
  Do Stalwarta idzie krótki token serwera poczty wydany przez płaszczyznę sterowania za token Home
  (`POST /v1/me/mail-token`; `email` = skrzynka logowania); katalog OIDC Stalwarta wskazuje `/mail-tokens`.
- Aplikacje web nie trzymają tokenów w przeglądarce (BFF, ciasteczko sesji `__Host-`, sesja AES-256-GCM
  w Valkey). Natywne: PKCE i bezpieczny magazyn systemu.
- Usługi między sobą: tokeny usług płaszczyzny sterowania; Nexus Home — klucz aplikacji `nexus-mail`
  (`/api/dostep/konta/{sub}`); Stalwart — klucz API tworzony przez `stalwart-init`.
- Portal: rola sprawdzana w `admin-api` wobec organizacji celu wziętej z danych celu, nie z żądania.

## Przepływy

- **Przyjęcie poczty**: MX → Stalwart (SPF/DKIM/DMARC, reguły antyspamowe, milter ClamAV) → Sieve
  użytkownika → skrzynka; webhook do płaszczyzny sterowania zapisuje ślad (bez treści).
- **Wysyłka**: klient (JMAP `EmailSubmission` lub SMTP 587/465) → limity (godzinowe, dobowe, nowe konta)
  → podpis DKIM (RSA i Ed25519) → doręczenie MX (wobec STARTTLS, MTA-STS i DANE odbiorcy działa domyślne zachowanie Stalwarta).
- **Rejestracja**: konto w Nexus Home → Account Center (logowanie kontem Home) → control-plane tworzy
  skrzynkę w domenie samoobsługowej (pierwsza = adres logowania) → webmail.
- **Czas rzeczywisty**: JMAP push (EventSource) do webmaila i desktopu.

## Dane

Schematy tabel: `dane.md`.

| Magazyn | Zawartość |
|---|---|
| RocksDB Stalwarta | poczta, kalendarze, kontakty, zadania, notatki, ustawienia serwera |
| PostgreSQL `control` | domeny, organizacje, skrzynki z właścicielem (`sub` Home), konta poczty, ślad wiadomości (retencja 30 dni), raporty DMARC i TLS-RPT, limity, konta zewnętrzne, urządzenia push, zgody rezerwacji, klucze WKD |
| PostgreSQL `admin` | role portalu, audyt |
| Valkey | sesje BFF (szyfrowane), limity, pamięć podręczna |

Kopii zapasowych nie ma (ADR-0034, decyzja właściciela z 11.10.2026).
