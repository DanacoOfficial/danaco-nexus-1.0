# nexus-mail-server

Serwer pocztowy Nexus Mail: konfiguracja Stalwarta 0.16.24 (plan NDJSON), lokalny stos
deweloperski z bramką integracyjną oraz płaszczyzna sterowania NestJS (`apps/control-plane`).

## Zawartość

| Katalog                    | Zawartość                                                                                                                                                                                          |
| -------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `packages/stalwart-plan`   | Generator deklaratywnego planu Stalwarta (listenery, TLS, DKIM/SPF/DMARC, antyspam, ClamAV, limity, webhooki).                                                                                     |
| `packages/stalwart-client` | Typowany klient API zarządzania Stalwarta (JMAP `x:*`).                                                                                                                                            |
| `packages/dns-zone`        | Generator rekordów DNS domeny pocztowej, weryfikator rekordów, klient DNS.                                                                                                                         |
| `apps/control-plane`       | Płaszczyzna sterowania: domeny, klucze DKIM z rotacją, skrzynki, aliasy, listy dystrybucyjne, rezerwacja usuniętych adresów, message trace z webhooków, dziennik audytu. |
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

| Obszar               | Punkty końcowe                                                                                                                                                                                                           |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Domeny               | `GET/POST /v1/domains`, `GET/DELETE /v1/domains/{name}`, `GET /v1/domains/{name}/dns`, `POST /v1/domains/{name}/verify`                                                                                                  |
| DKIM                 | `POST /v1/domains/{name}/dkim/rotate`, `POST /v1/domains/{name}/dkim/advance`                                                                                                                                            |
| Skrzynki             | `GET /v1/mailboxes/availability`, `GET/POST /v1/mailboxes`, `GET/DELETE /v1/mailboxes/{id}`, `PUT …/quota`, `…/suspended`, `…/legal-hold`, `…/aliases` |
| Listy dystrybucyjne  | `GET/POST /v1/domains/{domain}/lists`, `PUT …/{id}/recipients`, `DELETE …/{id}`                                                                                                                                          |
| Śledzenie wiadomości | `GET /v1/trace`, `POST /internal/webhooks/stalwart` (podpis HMAC-SHA256 w `X-Signature`)                                                                                                                                 |
| Organizacje          | `GET /v1/organizations`, `PUT /v1/organizations/{id}`, `GET /v1/organizations/{id}/members` (właściciele skrzynek w domenach organizacji)                                                                                |
| Konta Nexus Home     | `POST /v1/me/mail-token` (token konta → token serwera poczty), `POST /v1/mailboxes/maintenance/sync-accounts`                                                                                                            |
| Wystawca tokenów     | `GET /mail-tokens/.well-known/openid-configuration`, `GET /mail-tokens/jwks`, `GET /mail-tokens/userinfo` (dla katalogu OIDC Stalwarta)                                                                                  |
| Raporty              | `GET /v1/reports/dmarc`, `GET /v1/reports/tls`, `POST /v1/reports/maintenance/collect` i `…/purge` (raporty zbiorcze DMARC i TLS-RPT ze skrzynek `dmarc@` i `tlsrpt@`)                                                   |
| Kolejka i monitoring | `GET /v1/queue`, `GET /v1/queue/summary`, `DELETE /v1/queue/{id}`, `GET /v1/monitoring` (usługi, certyfikaty, kolejka)                                                                                                   |
| Domeny klientów      | `GET /.well-known/mta-sts.txt`, `GET /mail/config-v1.1.xml`, `POST /autodiscover/autodiscover.xml` (po nazwie hosta), `GET /internal/tls-ask` (zgoda dla Caddy `on_demand_tls`), `GET /v1/domains/report-authorizations` |
| Wylogowanie z Home   | `POST /v1/auth/backchannel-logout` (logout token OIDC, tabela `session_revocations`)                                                                                                                                     |
| Powiadomienia push   | `POST /v1/me/push-devices`, `GET …/{id}/verification`, `DELETE …/{id}`; publiczny odbiór JMAP push `POST /v1/push/receive/{id}.{sekret}` (ADR-0074; FCM i APNs, bez treści wiadomości)                                  |
| Eksport              | `GET /v1/me/mailboxes/{id}/export` (mboxrd)                                                                                                                                                                              |
| Strony rezerwacji    | `PUT/DELETE /v1/me/booking-grant` (zgoda osoby), `POST /v1/booking-grants/{sub}/mail-token` (token poczty strony; tylko token usługowy webmaila, ADR-0076) |
| Pośrednik            | `GET /v1/me/proxy/image?url=`, `GET /v1/me/proxy/calendar-feed?url=` (obrazy zdalne i kalendarze dla klientów natywnych, token Home; ADR-0077) |
| Klucze OpenPGP (WKD) | `GET /v1/me/openpgp-keys`, `PUT/DELETE /v1/me/openpgp-keys/{adres}`; publiczny katalog `GET /.well-known/openpgpkey/{domena}/hu/{skrót}` i `…/policy` na hoście `openpgpkey.<domena>` (ADR-0078) |
| Aktualizacje desktopu | `GET /desktop-releases/{platforma}/{wersja}` (200 z pakietem, 204 gdy aktualna, 404 bez manifestu; ADR-0079) |
| Dziennik bezpieczeństwa | `GET /v1/security-events` (niepowodzenia logowania i blokady serwera poczty; ADR-0093) |
| Konta Nexus Home     | `POST /v1/service/accounts/{sub}/mailbox` (token `HOME_SERVICE_TOKENS`; skrzynka `<nazwa>@nexus.mail.pl`, idempotentna; ADR-0100), `POST /wewnetrzne/zdarzenia-konta` (`X-Nexus-Sekret`; `konto_usuniete`, `dane_ponad_plan_do_usuniecia`; ADR-0102, ADR-0103); obie tylko po pętli zwrotnej, bramy ich nie wystawia |
| Audyt                | `GET /v1/audit`                                                                                                                                                                                                          |
| Stan                 | `GET /health/live`, `GET /health/ready`                                                                                                                                                                                  |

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
| `PUSH_FCM_SERVICE_ACCOUNT_PATH`, `PUSH_APNS_KEY_PATH`, `PUSH_APNS_KEY_ID`, `PUSH_APNS_TEAM_ID`, `PUSH_APNS_TOPIC`, `PUSH_APNS_ENVIRONMENT` | poświadczenia bramy push jako ścieżki plików sekretów (ADR-0074); bez nich wysyłka do platformy jest wyłączona i widać to w dzienniku |
| `PUSH_PUBLIC_URL`, `PUSH_MIN_INTERVAL_SECONDS`, `PUSH_MAX_DEVICES` | adres bazowy bramy (domyślnie `https://<WEB_HOST>`), najkrótszy odstęp między powiadomieniami do jednego urządzenia, limit urządzeń osoby |
| `DNS_RESOLVER`                                                               | resolver do weryfikacji rekordów klientów (`host:port`)                                                                                                   |
| `PERSONAL_MAIL_DOMAIN`                                                       | domena adresów osobistych kont Home: `<login>@<domena>` (domyślnie `nexus.mail.pl`; ADR-0100) |
| `HOME_SERVICE_TOKENS`, `HOME_EVENT_SECRETS`                                  | token trasy skrzynki dla Nexus Home i sekret jego zdarzeń konta (po przecinku, min. 32 znaki; puste = trasy odpowiadają 401; ADR-0100, ADR-0102) |
| `ADDRESS_GRACE_DAYS`                                                         | karencja usuniętych adresów (domyślnie 365 dni)                                                                                                           |
| `DEFAULT_QUOTA_BYTES`, `TRACE_RETENTION_DAYS`                                | przydział nowej skrzynki w bajtach (domyślnie 0 = bez przydziału, ADR-0101) i retencja message trace                                                       |
| `MTA_STS_MODE`                                                               | tryb polityki MTA-STS domen (`testing` domyślnie, `enforce`); identyfikator w DNS to `${tryb}v1`                                                          |
| `BOOKING_SERVICE_TOKENS`                                                     | tokeny webmaila otwierające wyłącznie trasę tokenu poczty stron rezerwacji (po przecinku, min. 32 znaki; puste = strony nie odpowiadają) |
| `DESKTOP_RELEASES_DIR`                                                       | katalog z manifestem `latest.json` aktualizacji desktopu (puste = trasa `/desktop-releases/` odpowiada 404) |
| `TRUSTED_PROXY_HOPS`                                                         | ile serwerów pośredniczących stoi przed usługą (adres klienta z końca `X-Forwarded-For`; Compose: 1) |
| `DANE_CERTIFICATE_PATH`                                                      | certyfikat (PEM) hosta poczty dla rekordu DANE domen systemowych; puste = bez rekordu (ADR-0083) |
| `OFFER_POP3`                                                                 | autokonfiguracja i autodiscover oferują POP3S obok IMAPS                                                                                                  |
| `REPORT_BATCH_SIZE`, `REPORT_MAX_ATTACHMENT_BYTES`                           | liczba wiadomości na skrzynkę i przebieg oraz największy skompresowany załącznik raportu                                                                  |
| `REPORT_MAIL_RETENTION_DAYS`, `REPORT_DATA_RETENTION_DAYS`                   | jak długo wiadomości raportów zostają w skrzynce po przeczytaniu i jak długo zestawienia w bazie                                                          |
| `TRASH_EXPUNGE_DAYS`                                                         | po ilu dniach serwer poczty sam opróżnia Kosz i Spam (domyślnie 30); wyłączone, dopóki jakakolwiek skrzynka ma legal hold (ADR-0037)                      |
| `EXPORT_MAX_MESSAGE_BYTES`                                                   | największa pojedyncza wiadomość eksportu skrzynki                                                                                                         |
| `MONITOR_CERTIFICATE_TARGETS`                                                | punkty TLS `host:port`, których ważność certyfikatu pokazuje monitoring                                                                                   |

Zadania okresowe (harmonogram w `infrastruktura`, `scripts/maintenance.sh`): `POST /v1/push/maintenance/flush` (co minutę;
wysyła powiadomienia wstrzymane przez odstęp `PUSH_MIN_INTERVAL_SECONDS`), `POST /v1/mailboxes/maintenance/wake-snoozed` (co minutę;
przenosi z folderu `Snoozed` do Odebranych nieprzeczytane wiadomości, których termin zapisany w słowie kluczowym
`$snooze-RRRRMMDDTGGMMZ` minął, ADR-0051), `POST /v1/external-accounts/maintenance/reseal` (codziennie; zapisuje ponownie
poświadczenia kont zewnętrznych zaszyfrowane starszym kluczem głównym), `POST /v1/domains/maintenance/advance-dkim`
(codziennie dla wszystkich domen),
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

Raporty zbiorcze (ADR-0039): `collect-reports` czyta przez JMAP skrzynki `dmarc@` i `tlsrpt@` domeny `REPORT_DOMAIN`, rozpakowuje załączniki
(gzip, ZIP, XML; limit rozmiaru po rozpakowaniu), parsuje je ścisłym parserem XML bez DOCTYPE i encji (RFC 7489, RFC 8460), zapisuje zestawienia i
oznacza wiadomość kluczem `$processed`. Raport nieparsowalny zostaje nieoznaczony i trafia do dziennika zadania.

Dokumenty domen klientów (ADR-0035): `mta-sts.`, `autoconfig.` i `autodiscover.` domeny zweryfikowanej wskazują CNAME-em na host usługi; brama
(Caddy `on_demand_tls`, `ask` = `/internal/tls-ask`) wydaje certyfikat tylko dla takich nazw, a płaszczyzna sterowania zwraca politykę lub
konfigurację klienta według nagłówka `Host`. Fragment bramy produkcyjnej: `infrastruktura/deploy/stos/caddy-domeny-klientow.caddy`.

### Rotacja kluczy DKIM domen systemowych

Domena systemowa (`SYSTEM_DOMAINS`) istnieje najpierw w planie serwera z kluczami `r202609` i `e202609`. Pierwsze `POST /v1/domains` dla jej nazwy
nie tworzy kluczy od nowa, tylko przejmuje istniejące (`adoptKeys`): zapisuje je w bazie płaszczyzny sterowania z publiczną częścią odczytaną z
rekordu DNS (`p=`) w Stalwarcie. Klucz, którego części publicznej nie da się odczytać, zostaje przy serwerze; gdy nie ma żadnego aktywnego klucza,
powstaje nowa para. Od tego momentu rotacja jest taka jak dla domen klientów: `POST /v1/domains/{name}/dkim/rotate` dodaje klucze w stanie
oczekującym (409 `rotation-in-progress`, gdy rotacja trwa), po publikacji rekordów DNS `…/dkim/advance` (zadanie `advance-dkim`) uaktywnia nowe i wycofuje
dotychczasowe, a wycofany klucz jest usuwany po okresie karencji.

### Serwer poczty hosta: plan z jednego generatora

`packages/stalwart-plan` generuje zarówno plan dla Compose (`--container`, zmienne środowiskowe), jak i plan hosta danaco-nexus z pliku środowiska
`stalwart/environments/host-production.json`. Skrypt `scripts/render-host-plan.sh [--check] <katalog>` zapisuje dwa pliki: etap pierwszy
(`--without-oidc`: konta systemowe z haseł w plikach, katalog wewnętrzny) i etap końcowy (katalog tokenów poczty domyślny, konta bez poświadczeń).
`--check` porównuje wynik z plikami w katalogu zamiast je zapisywać; pliki z `nexus/deploy/poczta` są przez to odtwarzalne (ADR-0036).

Zmienne trybu `--container` poza opisanymi powyżej: `SIEVE_MAX_REDIRECTS` i `SIEVE_MAX_OUT_MESSAGES` (limity interpretera Sieve, domyślnie 3 i 3),
`SPAM_GREYLIST_MINUTES` (0 = wyłączone, ADR-0033) oraz `WARMUP_DAILY_LIMIT` (dobowy limit wysyłki całego serwera na czas rozgrzewania IP;
bez zmiennej brak limitu). Nazwy pól Sieve i działanie limitu bez klucza `MtaOutboundThrottle` sprawdza `plan.py sprawdz --schemat` na żywym serwerze.

## Polecenia

```bash
. ../env.sh
pnpm install
pnpm lint && pnpm typecheck
pnpm test:cov                 # testy jednostkowe, próg 95% linii i gałęzi
scripts/dev-stack.sh up       # lokalny stos na 127.0.0.1
pnpm test:integration         # bramka F4 i płaszczyzna sterowania na żywym Stalwarcie
pnpm build
pnpm openapi:export           # po zmianie kontrolerów; bramka wydania wykonuje openapi:check
```

## Licencja

Kod własny: własność Danaco, wszelkie prawa zastrzeżone (`LICENSE`). Stalwart działa jako
niezmodyfikowany, odrębny program na licencji AGPL-3.0-only (ADR-0001).
