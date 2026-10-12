# API Nexus Mail

Każda usługa z własnym API ma dokument OpenAPI 3.1 w repozytorium; zgodność z kodem sprawdza bramka lokalna wydania (`zbuduj.sh nexus-mail`).

| Usługa | Dokument | Pilnowanie zgodności | Uwierzytelnianie |
|---|---|---|---|
| Nexus Home (konta) | `repozytorium/umowy/konta/openapi.yaml` | testy zgodności umowy | OIDC; `/api/dostep` tokenem konta albo kluczem aplikacji |
| control-plane (13002) | `serwer/apps/control-plane/openapi.json` | `pnpm openapi:check` | token usługi (`SERVICE_TOKENS`) z nagłówkiem `x-nexus-actor` albo token Nexus Home dla `nexus-mail` (`/v1/me`); `/mail-tokens` bez uwierzytelnienia (discovery, JWKS) |
| assistant (13003) | `asystent/apps/assistant/openapi.json` | test `openapi.test.ts` (trasy kontrolerów = ścieżki dokumentu) | token Nexus Home dla `nexus-mail` (klienci webmail i mobile) z zakresami `nexus.mail` i `nexus.assistant`; odpowiedzi pochodzą wyłącznie z asystenta Nexusa (ADR-0073) |
| admin-api (13004) | `administracja/apps/admin-api/openapi.json` | test `openapi.test.ts` | token Nexus Home klienta `nexus-mail-admin` |
| Stalwart | JMAP (RFC 8620/8621, Calendars, Contacts), CalDAV, CardDAV, IMAP, POP3, SMTP, ManageSieve | standardy | token serwera poczty z płaszczyzny sterowania (katalog OIDC) albo hasło aplikacji |

Płaszczyzna sterowania poza trasami kont i domen udostępnia raporty DMARC i TLS-RPT (`/v1/reports/*`), kolejkę (`/v1/queue`), monitoring
(`/v1/monitoring`), dokumenty domen klientów (`/.well-known/mta-sts.txt`, `/mail/config-v1.1.xml`, `/autodiscover/autodiscover.xml`),
odbiornik wylogowania z Home (`/v1/auth/backchannel-logout`), eksport skrzynki (`/v1/me/mailboxes/{id}/export`), konta zewnętrzne osoby
(`/v1/me/external-accounts`: możliwości, wykrywanie ustawień, dodanie z hasłem, logowanie OAuth `oauth/start|complete|cancel`, foldery,
wiadomości, akcje, wysyłka, wspólna skrzynka `unified`; ADR-0070), zgodę na strony rezerwacji (`/v1/me/booking-grant`, token poczty strony
`POST /v1/booking-grants/{sub}/mail-token` tokenem usługowym webmaila; ADR-0076), pośrednika obrazów i kalendarzy dla klientów natywnych
(`/v1/me/proxy/image`, `/v1/me/proxy/calendar-feed`; ADR-0077), klucze OpenPGP osoby (`/v1/me/openpgp-keys`) z katalogiem
`/.well-known/openpgpkey/{domena}/hu/{skrót}` na hoście `openpgpkey.<domena>` (ADR-0078) oraz trasę aktualizacji aplikacji desktop
(`/desktop-releases/{platforma}/{wersja}`; ADR-0079); admin-api — wyszukiwanie konta Home po adresie e-mail `GET /v1/organizations/{org}/accounts/lookup?email=` (prawo `mailboxes.write`; `id` konta idzie do `…/users/{id}/mailboxes`; Home: `/api/dostep/wyszukaj`), trasy `/v1/platform/*` (monitoring, audyt, kolejka, administratorzy platformy). Pełny wykaz: `serwer/README.md` i dokumenty OpenAPI.

## Wspólne zasady

- Błędy: RFC 9457 (`application/problem+json`), `type` pod `https://docs.danaco-nexus.pl/nexus-mail/problems/<kod>`;
  bez tekstu z usług niższego poziomu i bez danych osobowych.
- Wersjonowanie ścieżką (`/v1`); zmiany niekompatybilne tylko w nowej wersji.
- Limity (ADR-0081): płaszczyzna sterowania, `admin-api` i asystent odpowiadają 429 `rate-limited` z `Retry-After` i polem `retryAfterSeconds` (osoba 600 żądań na minutę,
  wymiana tokenu poczty 30 na minutę, odrzucone tokeny 60 na minutę na adres klienta; wykrywanie ustawień konta zewnętrznego 20 na minutę); BFF aplikacji web limituje logowanie
  i pośrednika per adres klienta. Rejestracja i logowanie należą do Nexus Home.
- Trasy usługowe dla Nexus Home (ADR-0100, ADR-0102, ADR-0103; poza bramą, tylko pętla zwrotna): `POST /v1/service/accounts/{sub}/mailbox` (token `HOME_SERVICE_TOKENS`; ciało
  `{ nazwa, nazwa_wyswietlana? }`; `201`/`200` `{ id, adres, sub }`, `409 konto_ma_skrzynke`, `409 adres_zajety`, `422 nazwa_niezgodna`, `401`, `429`) i `POST /wewnetrzne/zdarzenia-konta`
  (nagłówek `X-Nexus-Sekret` z `HOME_EVENT_SECRETS`; ciało `{ id, zdarzenie: konto_usuniete | dane_ponad_plan_do_usuniecia, sub, czas, plan_docelowy?, limity? }`; `200 { id, wykonano }`,
  `401`, `409 legal-hold`, `422`), `GET /v1/service/addresses/{nazwa}` (`{ dostepny, powod }`, powód = kod reguły: `too-short`, `too-long`, `invalid-characters`, `invalid-dots`, `numeric-only`, `reserved`, `confusable`, `taken`) i `DELETE /v1/service/accounts/{sub}` (204, idempotentne; usuwa skrzynkę świeżo założonego konta, gdy Home go nie zapisze; ten sam kod co `konto_usuniete`, 409 `legal-hold`). Osoba nie zakłada skrzynki osobistej: `POST /v1/me/mailboxes`, `GET /v1/me/mailboxes/availability` i `GET /v1/me/captcha` usunięto (ADR-0104, ADR-0094 zastąpiona).
- Odpowiedzi skrzynek nie mają `probationUntil`; `quotaBytes` 0 oznacza brak przydziału (ADR-0101). Limitów wysyłki, tras `…/limits` ani trasy `PUT /v1/mailboxes/{id}/quota` nie ma.
- Dziennik bezpieczeństwa (ADR-0093): `GET /v1/security-events` (token usługi), w portalu `GET /v1/platform/security-events`.
- Webhooki Stalwarta do płaszczyzny sterowania: podpis HMAC (`WEBHOOK_SECRET`), limit ciała 8 MB.
- Klienci: aplikacje web wołają te API z serwera (BFF, `aplikacja/packages/bff`), JMAP przez
  `aplikacja/packages/jmap-client`.
