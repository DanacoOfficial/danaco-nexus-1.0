# Rejestr decyzji architektonicznych

Pełne zapisy: `dokumentacja/adr/`. Każdy zapis zawiera kontekst, tabelę porównania wariantów, decyzję i konsekwencje.

| ADR | Decyzja w jednym zdaniu |
|---|---|
| [0001](dokumentacja/adr/0001-serwer-pocztowy-stalwart.md) | Serwer pocztowy to niezmodyfikowany Stalwart 0.16.24 (AGPL, bez funkcji Enterprise), ClamAV przez milter, NestJS jako płaszczyzna sterowania przez API JMAP `x:*`. |
| [0002](dokumentacja/adr/0002-protokoly-klientow-jmap.md) | Klienci Nexus mówią JMAP (Mail, Calendars, Contacts, FileNode, push WebSocket), zadania to VTODO przez CalDAV, klienci zewnętrzni IMAP/POP3/SMTP/CalDAV/CardDAV. |
| [0003](dokumentacja/adr/0003-reguly-sieve.md) | Reguły, autoresponder i przekierowania to Sieve na serwerze, generowany z modelu strukturalnego UI. |
| [0004](dokumentacja/adr/0004-opozniona-wysylka.md) | Cofnięcie i planowanie wysyłki przez `EmailSubmission` z `HOLDFOR`/`HOLDUNTIL` (FUTURERELEASE) w kolejce serwera. |
| [0005](dokumentacja/adr/0005-desktop-tauri.md) | Desktop na Tauri 2 z tym samym kodem interfejsu co web. |
| [0006](dokumentacja/adr/0006-mobile-react-native.md) | Mobile na React Native (Expo) współdzielącym pakiety domenowe z webem. |
| [0007](dokumentacja/adr/0007-monorepo-web.md) | Webmail i portale w Next.js w monorepo pnpm; eksport statyczny dla desktopu. |
| [0008](dokumentacja/adr/0008-nexus-accounts-oidc.md) | `nexus-mail-accounts` jest dostawcą OIDC ekosystemu i jedynym katalogiem Stalwarta (katalog domyślny — per domena to funkcja Enterprise); płaszczyzna sterowania używa klucza API, IMAP/SMTP haseł aplikacji. |
| [0009](dokumentacja/adr/0009-design-system.md) | Design system rozszerza tokeny Danaco Nexus o warstwę pocztową i cztery motywy. |
| [0031](dokumentacja/adr/0031-konta-nexus-home.md) | Konta wyłącznie w Nexus Home: klienci OIDC Home, tożsamość = `sub` Home, token serwera poczty wydaje płaszczyzna sterowania (`/mail-tokens`), organizacje w płaszczyźnie sterowania; składnik `konta/` usunięty. |
| [0010](dokumentacja/adr/0010-wielokontowosc.md) | Konta zewnętrzne obsługuje serwerowa usługa `connector` (IMAP, Gmail API, Graph, EWS tylko on-premises) bez utrwalania treści. |
| [0011](dokumentacja/adr/0011-szyfrowanie.md) | Szyfrowanie at rest na wszystkich magazynach, E2E OpenPGP i S/MIME po stronie klienta, wyszukiwanie i asystent dla E2E wyłącznie lokalnie. |
| [0012](dokumentacja/adr/0012-nazwa-asystenta.md) | W kodzie asystent nazywa się `assistant`; „Copilot” istnieje tylko jako tekst i18n. |
| [0013](dokumentacja/adr/0013-logo.md) | Logo Nexus Mail: superelipsa i gradient Danaco Nexus z glifem „m” z dwóch łuków Nexusa. |
| [0014](dokumentacja/adr/0014-tokeny.md) | Tokeny W3C DTCG budowane Style Dictionary do CSS, TS i RN; kontrast WCAG AA testowany dla 4 motywów. |
| [0015](dokumentacja/adr/0015-notatki.md) | Notatki to pliki HTML w drzewie JMAP FileNode pod katalogiem `Notes`. |
| [0016](dokumentacja/adr/0016-kontenery-docker.md) | Docker Engine na hoście z danymi na `/danaco` i publikacją portów tylko na 127.0.0.1. |
| [0017](dokumentacja/adr/0017-kontrakty-api.md) | OpenAPI 3.1 generowane z NestJS, klienci TS generowani `openapi-typescript`, błędy RFC 9457. |
| [0018](dokumentacja/adr/0018-testy.md) | Vitest z progiem 95%, Testcontainers, Playwright, WebdriverIO+tauri-driver, Maestro, k6. |
| [0019](dokumentacja/adr/0019-slad-wiadomosci-i-organizacje.md) | Message trace, organizacje i legal hold w płaszczyźnie sterowania na podstawie webhooków Stalwarta. |
| [0020](dokumentacja/adr/0020-renderowanie-html.md) | HTML wiadomości: DOMPurify + blokada zdalnych treści + pośrednik obrazów + iframe sandbox z CSP w srcdoc. |
| [0021](dokumentacja/adr/0021-uwierzytelnianie-klientow-web.md) | Aplikacje web: BFF Next.js z sesją w ciasteczku HttpOnly i pośrednikiem JMAP; token nigdy w JavaScripcie strony. |
| [0022](dokumentacja/adr/0022-samoobsluga-skrzynek.md) | Account Center: BFF + trasy `/v1/me/mailboxes` płaszczyzny sterowania; adres skrzynki jako oświadczenie `email` tokenu poczty. |
| [0023](dokumentacja/adr/0023-konta-zewnetrzne.md) | Konta IMAP/SMTP innych dostawców tylko w klientach natywnych; serwer nie przechowuje cudzych poświadczeń. |
| [0025](dokumentacja/adr/0025-panel-administratora-rbac.md) | Panel administratora: role portalu per organizacja w `admin-api`, decyzja RBAC przed wykonaniem, wykonanie tokenem klienta usługowego, audyt odmów. |
| [0024](dokumentacja/adr/0024-brama-modeli-asystenta.md) | Asystent: brama modeli z adapterami, serwer zasobów OIDC, webmail przez BFF, treść poczty jako dane, akcje po potwierdzeniu. |


- 2026-09-30 — ADR-0023: konta innych dostawców (IMAP/SMTP) tylko w klientach natywnych; webmail obsługuje konta Nexus i skrzynki udostępnione przez JMAP, serwer nie przechowuje poświadczeń cudzych kont.
- 2026-09-30 — ADR-0024: brama modeli asystenta (adaptery OpenAI/OpenRouter, Anthropic, Gemini, Ollama; przełączanie przed pierwszym fragmentem), usługa `assistant` jako serwer zasobów OIDC, webmail przez BFF, treść poczty jako dane, akcje wyłącznie po potwierdzeniu użytkownika.
- 2026-09-30 — ADR-0025: panel administratora — role portalu (owner, admin, helpdesk, auditor) per organizacja w `admin-api`, decyzja `@nexus-mail/rbac` przed każdą operacją, wykonanie poświadczeniami klienta usługowego `nexus-admin-service`, audyt także odmów.
- 2026-09-30 — ADR-0026: wdrożenie jednohostowe w Docker Compose (nakładki dev/test/assistant/observability), sekrety wyłącznie jako pliki `*_FILE`, `stalwart-init` nakłada plan w trybie recovery i tworzy klucz API płaszczyzny sterowania, ten sam obraz uruchamia Stalwarta; kopie `pg_dump` + wolumen Stalwarta, RPO 1 h / RTO 30 min.
- 2026-09-30 — Hasła aplikacji dla programów bez OpenID Connect: tworzone przez użytkownika w webmailu jako obiekty Stalwarta `x:AppPassword` (JMAP przez BFF, token `urn:nexus:mail`), bez pośrednictwa płaszczyzny sterowania — sekret widzi tylko użytkownik, raz; konto nie ma własnego hasła na serwerze poczty (katalog OIDC domyślny).
- 2026-09-30 — ADR-0027: obserwowalność — OpenTelemetry w usługach Node przez `node --import ./dist/telemetry.js` (HTTP, Express, PostgreSQL, ioredis; wyłączone bez `OTEL_EXPORTER_OTLP_ENDPOINT`), Tempo na ślady, Loki przez Alloy na logi, Prometheus z blackbox i alertami, Grafana jako kod.
- 2026-09-30 — Zasady logowania organizacji (MFA wymagane, minimalna długość hasła) przechowuje i egzekwuje Nexus Accounts; portal zmienia je przez `admin-api` (`policies.read`/`policies.write`, PATCH `/v1/admin/organizations/{id}` klientem usługowym), zmiana trafia do audytu portalu. Retencja poczty i legal hold należą do płaszczyzny sterowania (dane skrzynek), więc portal ma dwa źródła zasad zamiast kopii w `admin-api`.
- 2026-09-30 — ADR-0028: retencja poczty organizacji w płaszczyźnie sterowania, egzekwowana dobowym zadaniem (JMAP Email/query + destroy), legal hold ma pierwszeństwo; portal przez `policies.read/write`.
- 2026-09-30 — ADR-0029: kwarantanna to foldery Junk skrzynek organizacji; portal widzi tylko nagłówki (nadawca, temat, data, wynik `X-Spam-Status`), zwalnia do Inbox (`$notjunk`) albo usuwa; usunięcie w skrzynce z legal hold odrzucane (409); nowe uprawnienie `quarantine.write` (owner, admin), każdy odczyt i akcja w audycie.
- 2026-09-30 — ADR-0030: skrzynki współdzielone organizacji to konta grupowe Stalwarta bez właściciela, zakładane w zweryfikowanej domenie organizacji (nazwy ról dozwolone w domenach klienta); dostęp `read` albo `read-send` przez JMAP `shareWith` na każdym folderze, nadania w `shared_mailbox_grants`; portal: lista `mailboxes.read`, zmiany `shared.write` (owner, admin), audyt w obu usługach.
- 2026-10-07 — ADR-0031: konta Nexus Home zamiast Nexus Accounts. Zasady logowania organizacji (MFA, długość hasła) i blokada konta przechodzą do Home i znikają z portalu (decyzja z 2026-09-30 o zasadach w Nexus Accounts nie obowiązuje); usunięcie konta w Home usuwa skrzynki przez zadanie `sync-accounts`; limit nowych kont liczy się od pierwszego użycia Nexus Mail.
- 2026-10-07 — Umowa planów Nexus Home (free, standard, premium, professional, ultra; bez grup i kont próbnych): Nexus Mail nie czyta planu, usług (`nexus_uslugi`, `nexus_krotnosc_agenta`) ani pól grup — dostęp do poczty rozstrzyga wyłącznie `dostep` z `/api/dostep`, który każde aktywne konto ma w każdym planie, także `free`.
- 2026-10-07 — Inicjalizator Stalwarta w kontenerze (przedsionek): Stalwart 0.16 zakłada role domyślne i obiekt `Authentication` z ich przydziałem tylko przy zwykłym starcie i tylko, gdy `Authentication` jeszcze nie istnieje (`manager/defaults.rs`; tryb recovery je pomija). Przełączenie katalogu domyślnego w planie nałożonym w recovery na pustym wolumenie tworzyło `Authentication` z pustym `defaultAdminRoleIds`, więc administrator i jego klucz API nie miały uprawnień (403). Pusty wolumen dostaje najpierw jeden zwykły start; dopiero potem plan. To jest przyczyna 403 — commity `f582a8d` (domeny przedsionka) i `bab4f37` (dwa etapy, plan bez poświadczeń) jej nie usuwały: pierwszy zostaje jako układ domen zgodny z produkcją, drugi usuwa osobny błąd ponownego startu („Cannot set credentials for accounts in an external directory”).
