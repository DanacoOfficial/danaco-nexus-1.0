# nexus-mail-server

Serwer pocztowy Nexus Mail: konfiguracja Stalwarta 0.16.24 (plan NDJSON), lokalny stos
deweloperski z bramką integracyjną oraz płaszczyzna sterowania NestJS (`apps/control-plane`).

## Zawartość

| Katalog                    | Zawartość                                                                                                                                                                                          |
| -------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `packages/stalwart-plan`   | Generator deklaratywnego planu Stalwarta (listenery, TLS, DKIM/SPF/DMARC, antyspam, ClamAV, limity, webhooki).                                                                                     |
| `packages/stalwart-client` | Typowany klient API zarządzania Stalwarta (JMAP `x:*`).                                                                                                                                            |
| `packages/dns-zone`        | Generator rekordów DNS domeny pocztowej, weryfikator rekordów, klient DNS.                                                                                                                         |
| `apps/control-plane`       | Płaszczyzna sterowania: domeny, klucze DKIM z rotacją, skrzynki, aliasy, listy dystrybucyjne, okres próbny nowych kont, rezerwacja usuniętych adresów, message trace z webhooków, dziennik audytu. |
| `stalwart/environments`    | Środowiska planu (deweloperskie porty zastępcze).                                                                                                                                                  |
| `scripts/dev-stack.sh`     | Lokalny stos: Stalwart, autorytatywny DNS stref testowych, SMTP sink, ClamAV milter.                                                                                                               |
| `tests/integration`        | Bramka F4 i testy płaszczyzny sterowania na żywym Stalwarcie.                                                                                                                                      |

## Płaszczyzna sterowania

Usługa słucha na `127.0.0.1:13002`. Trasy `/v1/*` (poza `/v1/me/*`) wywołują wyłącznie usługi Nexus Mail
(API panelu administratora, zadania okresowe) tokenem usługowym `Authorization: Bearer …`; osoba, w imieniu
której działa usługa, trafia do dziennika audytu z nagłówka `x-nexus-actor`. Trasy `/v1/me/*` przyjmują
token dostępu konta Nexus Home (odbiorca `nexus-mail`, zakres `nexus.mail`, klient Nexus Mail, ADR-0031);
właścicielem skrzynek jest `sub` konta Home. Błędy mają format RFC 9457
(`application/problem+json`). Kontrakt: `apps/control-plane/openapi.json` (OpenAPI 3.1, generowany).

| Obszar               | Punkty końcowe                                                                                                                                                                                          |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Domeny               | `GET/POST /v1/domains`, `GET/DELETE /v1/domains/{name}`, `GET /v1/domains/{name}/dns`, `POST /v1/domains/{name}/verify`                                                                                 |
| DKIM                 | `POST /v1/domains/{name}/dkim/rotate`, `POST /v1/domains/{name}/dkim/advance`                                                                                                                           |
| Skrzynki             | `GET /v1/mailboxes/availability`, `GET/POST /v1/mailboxes`, `GET/DELETE /v1/mailboxes/{id}`, `PUT …/quota`, `…/suspended`, `…/legal-hold`, `…/aliases`, `POST /v1/mailboxes/maintenance/end-probations` |
| Listy dystrybucyjne  | `GET/POST /v1/domains/{domain}/lists`, `PUT …/{id}/recipients`, `DELETE …/{id}`                                                                                                                         |
| Śledzenie wiadomości | `GET /v1/trace`, `POST /internal/webhooks/stalwart` (podpis HMAC-SHA256 w `X-Signature`)                                                                                                                |
| Organizacje          | `GET /v1/organizations`, `PUT /v1/organizations/{id}`, `GET /v1/organizations/{id}/members` (właściciele skrzynek w domenach organizacji)                                                               |
| Konta Nexus Home     | `POST /v1/me/mail-token` (token konta → token serwera poczty), `POST /v1/mailboxes/maintenance/sync-accounts`                                                                                           |
| Wystawca tokenów     | `GET /mail-tokens/.well-known/openid-configuration`, `GET /mail-tokens/jwks`, `GET /mail-tokens/userinfo` (dla katalogu OIDC Stalwarta)                                                                 |
| Audyt                | `GET /v1/audit`                                                                                                                                                                                         |
| Stan                 | `GET /health/live`, `GET /health/ready`                                                                                                                                                                 |

Konfiguracja (zmienne środowiskowe, walidowane przy starcie — `apps/control-plane/src/config.ts`):

| Zmienna                                                                      | Znaczenie                                                                                                                                                 |
| ---------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `DATABASE_URL`                                                               | PostgreSQL płaszczyzny sterowania (migracje przy starcie)                                                                                                 |
| `STALWART_URL`, `STALWART_API_KEY` albo `STALWART_API_KEY_PATH`              | API zarządzania Stalwarta i klucz API konta administracyjnego (z pliku: czytany przy pierwszym użyciu, bo wystawca tokenów musi działać przed Stalwartem) |
| `SERVICE_TOKENS`                                                             | tokeny usług uprawnionych do wywołań (po przecinku, min. 32 znaki)                                                                                        |
| `HOME_ISSUER`, `HOME_AUDIENCE`, `HOME_CLIENTS`                               | wystawca Nexus Home, odbiorca (`nexus-mail`) i klienci Nexus Mail tokenów `/v1/me`                                                                        |
| `HOME_APP_KEY`                                                               | klucz aplikacji Nexus Mail w Home (`nxa_…`, `/api/dostep/konta/{sub}`)                                                                                    |
| `MAIL_TOKEN_ISSUER`, `MAIL_TOKEN_SIGNING_KEY`, `MAIL_TOKEN_PREVIOUS_KEY`     | wystawca (kończy się `/mail-tokens`) i klucze ES256 (PKCS#8) tokenów serwera poczty                                                                       |
| `MAIL_TOKEN_AUDIENCE`, `MAIL_TOKEN_SCOPE`, `MAIL_TOKEN_TTL_SECONDS`          | `requireAudience`/`requireScopes` katalogu OIDC Stalwarta i czas życia tokenu                                                                             |
| `ACCOUNT_SYNC_BATCH_SIZE`, `ACCOUNT_SYNC_INTERVAL_HOURS`                     | synchronizacja kont: liczba kont na przebieg i odstęp sprawdzeń konta                                                                                     |
| `WEBHOOK_SECRET`                                                             | wspólny sekret podpisu webhooków Stalwarta (`NEXUS_WEBHOOK_KEY` po stronie serwera)                                                                       |
| `SYSTEM_DOMAINS`                                                             | domeny platformy (weryfikowane od razu), domyślnie `danaco-nexus.pl`                                                                                      |
| `MAIL_HOST`, `WEB_HOST`, `MAIL_HOST_IPV4`, `MAIL_HOST_IPV6`, `REPORT_DOMAIN` | parametry generowanych rekordów DNS                                                                                                                       |
| `DNS_RESOLVER`                                                               | resolver do weryfikacji rekordów klientów (`host:port`)                                                                                                   |
| `NEW_ACCOUNT_LIST`, `PROBATION_DAYS`                                         | lista Stalwarta z obniżonym limitem wysyłki i długość okresu próbnego                                                                                     |
| `ADDRESS_GRACE_DAYS`                                                         | karencja usuniętych adresów (domyślnie 365 dni)                                                                                                           |
| `DEFAULT_QUOTA_BYTES`, `TRACE_RETENTION_DAYS`                                | domyślna quota i retencja message trace                                                                                                                   |

Zadania okresowe (harmonogram w `nexus-mail-infra`): `POST /v1/domains/{name}/dkim/advance`
(codziennie dla każdej domeny), `POST /v1/mailboxes/maintenance/end-probations` (co godzinę),
`POST /v1/mailboxes/maintenance/sync-accounts` (co godzinę; konto, którego Nexus Home już nie zna —
`konto_nieznane` — traci skrzynki, skrzynki pod legal hold zostają),
`POST /v1/organizations/maintenance/apply-retention` (codziennie; usuwa wiadomości starsze niż
retencja organizacji ustawiona przez `PUT /v1/organizations/{id}/retention`, z pominięciem skrzynek
objętych legal hold; paczka `RETENTION_BATCH_SIZE`, domyślnie 500). Retencja woła `Email/query`
i `Email/set` na kontach użytkowników kluczem API administratora (uprawnienia `Inherit`, jak klucz
ze `stalwart-init`); test `tests/integration/retention.test.ts` sprawdza to na żywym Stalwarcie.

Kwarantanna (ADR-0029): spam trafia do folderu Junk skrzynki. `GET /v1/organizations/{id}/quarantine?limit=`
zwraca z folderów Junk skrzynek domen organizacji tylko nagłówki (nadawca, temat, `receivedAt`, wynik
z `X-Spam-Score`, które Stalwart 0.16 dopisuje obok `X-Spam-Status: Yes|No`; `X-Spam-Status` ze `score=` jako zapasowe),
nigdy treści. `POST …/quarantine/{mailboxId}/{emailId}/release` przenosi wiadomość
do Inbox (`$junk` zdjęte, `$notjunk` ustawione), `DELETE …/quarantine/{mailboxId}/{emailId}` ją usuwa;
w skrzynce objętej legal hold usunięcie kończy się 409. Każda operacja, także odczyt, trafia do audytu.
Test `tests/integration/quarantine.test.ts` sprawdza to na żywym Stalwarcie; filtr dev nie oznacza GTUBE
od zaufanej domeny lokalnej jako spamu, więc test umieszcza wiadomości w Junk przez IMAP APPEND.

Skrzynki współdzielone (ADR-0030): `POST /v1/organizations/{id}/shared-mailboxes` zakłada w zweryfikowanej
domenie organizacji konto grupowe Stalwarta (bez hasła i właściciela, bez okresu próbnego; nazwy ról
typu `biuro` są dozwolone w domenach klienta). `PUT …/shared-mailboxes/{mailboxId}/members`
z `{ address, rights: "read" | "read-send" }` nadaje skrzynce użytkownika tej samej organizacji prawa
JMAP `shareWith` (RFC 4314 w Stalwarcie) do każdego folderu skrzynki współdzielonej; `read-send` dodaje
`mayAddItems`, `mayRemoveItems` i `maySubmit`. `DELETE …/members/{memberId}` odbiera prawa,
`DELETE …/shared-mailboxes/{mailboxId}` usuwa skrzynkę (409 pod legal hold). Nadania są w tabeli
`shared_mailbox_grants`; każda zmiana trafia do audytu. Brak testu integracyjnego na żywym Stalwarcie.

## Polecenia

```bash
. ../env.sh
pnpm install
pnpm lint && pnpm typecheck
pnpm test:cov                 # testy jednostkowe, próg 95% linii i gałęzi
scripts/dev-stack.sh up       # lokalny stos na 127.0.0.1
pnpm test:integration         # bramka F4 i płaszczyzna sterowania na żywym Stalwarcie
pnpm build
pnpm openapi:export           # po zmianie kontrolerów; CI wykonuje openapi:check
```

## Licencja

Kod własny: własność Danaco, wszelkie prawa zastrzeżone (`LICENSE`). Stalwart działa jako
niezmodyfikowany, odrębny program na licencji AGPL-3.0-only (ADR-0001).
