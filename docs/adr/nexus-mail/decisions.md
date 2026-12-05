<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-mail/decisions.md -->
<!-- Responsibility:   Documents decisions.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# Rejestr decyzji architektonicznych

Pełne zapisy: `docs/architecture/nexus/adr/`. Każdy zapis zawiera kontekst, tabelę porównania wariantów, decyzję i konsekwencje.

| ADR | Decyzja w jednym zdaniu |
|---|---|
| [0001](0001-server-mail-stalwart.md) | Serwer pocztowy to niezmodyfikowany Stalwart 0.16.24 (AGPL, bez funkcji Enterprise), ClamAV przez milter, NestJS jako płaszczyzna sterowania przez API JMAP `x:*`. |
| [0002](0002-protocols-clients-jmap.md) | Klienci Nexus mówią JMAP (Mail, Calendars, Contacts, FileNode, push WebSocket), zadania to VTODO przez CalDAV, klienci zewnętrzni IMAP/POP3/SMTP/CalDAV/CardDAV. |
| [0003](0003-rules-sieve.md) | Reguły, autoresponder i przekierowania to Sieve na serwerze, generowany z modelu strukturalnego UI. |
| [0004](0004-opozniona-dispatch.md) | Cofnięcie i planowanie wysyłki przez `EmailSubmission` z `HOLDFOR`/`HOLDUNTIL` (FUTURERELEASE) w kolejce serwera. |
| [0005](0005-desktop-tauri.md) | Desktop na Tauri 2 z tym samym kodem interfejsu co web. |
| [0006](0006-mobile-react-native.md) | Mobile na React Native (Expo) współdzielącym pakiety domenowe z webem. |
| [0007](0007-monorepo-web.md) | Webmail i portale w Next.js w monorepo pnpm; eksport statyczny dla desktopu. |
| [0008](0008-nexus-accounts-oidc.md) | Zastąpiona przez ADR-0031 (konta w Nexus Home); fakty o katalogu OIDC Stalwarta obowiązują. Pierwotnie: `nexus-mail-accounts` jest dostawcą OIDC ekosystemu i jedynym katalogiem Stalwarta (katalog domyślny — per domena to funkcja Enterprise); płaszczyzna sterowania używa klucza API, IMAP/SMTP haseł aplikacji. |
| [0009](0009-design-system.md) | Design system rozszerza tokeny Danaco Nexus o warstwę pocztową i cztery motywy. |
| [0010](0010-wielokontowosc.md) | Konta zewnętrzne obsługuje serwerowa usługa `connector` (IMAP, Gmail API, Graph, EWS tylko on-premises) bez utrwalania treści. |
| [0011](0011-encryption.md) | Szyfrowanie at rest na wszystkich magazynach, E2E OpenPGP i S/MIME po stronie klienta, wyszukiwanie dla E2E lokalnie, treść E2E nie trafia do asystenta. |
| [0012](0012-name-assistant.md) | W kodzie asystent nazywa się `assistant`; w interfejsie „Nexus” (nazwa „Copilot” zastąpiona przez ADR-0073). |
| [0013](0013-logo.md) | Zastąpiona przez ADR-0089: pierwotny znak (dwa łuki na gradiencie Aurora) był propozycją agenta bez zgody właściciela; gradient Aurora jest tylko dla znaku Nexusa. |
| [0014](0014-tokens.md) | Tokeny W3C DTCG budowane Style Dictionary do CSS, TS i RN; kontrast WCAG AA testowany dla 4 motywów. |
| [0015](0015-notes.md) | Zastąpiona przez ADR-0060. Pierwotnie: notatki to pliki HTML w drzewie JMAP FileNode pod katalogiem `Notes`. |
| [0016](0016-containers-docker.md) | Docker Engine na hoście z danymi na `/danaco` i publikacją portów tylko na 127.0.0.1. |
| [0017](0017-contracts-api.md) | OpenAPI 3.1 generowane z NestJS, klienci TS generowani `openapi-typescript`, błędy RFC 9457. |
| [0018](0018-tests.md) | Vitest z progiem 95%, Testcontainers, Playwright, WebdriverIO+tauri-driver, Maestro, k6. |
| [0019](0019-trace-messages-and-organizations.md) | Message trace, organizacje i legal hold w płaszczyźnie sterowania na podstawie webhooków Stalwarta. |
| [0020](0020-rendering-html.md) | HTML wiadomości: DOMPurify + blokada zdalnych treści + proxy obrazów + iframe sandbox z CSP w srcdoc. |
| [0021](0021-authentication-clients-web.md) | Aplikacje web: BFF Next.js z sesją w ciasteczku HttpOnly i proxy JMAP; token nigdy w JavaScripcie strony. |
| [0022](0022-samoobsluga-mailboxes.md) | Account Center: BFF + trasy `/v1/me/mailboxes` płaszczyzny sterowania; adres skrzynki jako oświadczenie `email` tokenu poczty. |
| [0023](0023-accounts-external.md) | Konta IMAP/SMTP innych dostawców tylko w klientach natywnych; serwer nie przechowuje cudzych poświadczeń. |
| [0024](0024-proxy-models-assistant.md) | Asystent: serwer zasobów OIDC, webmail przez BFF, treść poczty jako dane, akcje po potwierdzeniu; proxy modeli zastąpione przez ADR-0073. |
| [0025](0025-panel-admin-rbac.md) | Panel administratora: role portalu per organizacja w `admin-api`, decyzja RBAC przed wykonaniem, wykonanie tokenem klienta usługowego, audyt odmów. |
| [0026](0026-deployment-compose.md) | Wdrożenie jednohostowe w Docker Compose z sekretami jako plikami `*_FILE`; kopii zapasowych nie ma (ADR-0034). |
| [0027](0027-observability.md) | Obserwowalność: OpenTelemetry w usługach Node, Tempo na ślady, Loki przez Alloy na logi, Prometheus z alertami, Grafana jako kod. |
| [0028](0028-retention-mail.md) | Retencja poczty organizacji w płaszczyźnie sterowania, egzekwowana zadaniem dobowym; blokada prawna ma pierwszeństwo. |
| [0029](0029-quarantine.md) | Kwarantanna to foldery Junk skrzynek organizacji; portal widzi tylko nagłówki, zwalnia albo usuwa. |
| [0030](0030-mailboxes-shared.md) | Skrzynki współdzielone organizacji jako konta grupowe Stalwarta z dostępem przez udostępnienie folderów. |
| [0031](0031-accounts-nexus-home.md) | Konta wyłącznie w Nexus Home: klienci OIDC Home, tożsamość = `sub` Home, token serwera poczty wydaje płaszczyzna sterowania (`/mail-tokens`), organizacje w płaszczyźnie sterowania; składnik `konta/` usunięty. |
| [0032](0032-one-address-and-server-mail-host.md) | Jeden adres poczty i serwer poczty serwera produkcyjnego z katalogiem tokenów poczty jako domyślnym. |
| [0033](0033-antyspam.md) | Greylisting wyłączony (decyzja właściciela z 12.10.2026), klasyfikator spamu i DNSBL domyślne Stalwarta. |
| [0034](0034-without-helm-terraform-and-backup.md) | Bez Helm, Terraform i kopii zapasowych produkcji. Przyjęta (decyzja właściciela z 12.10.2026); brak kopii zapasowych to decyzja właściciela z 11.10.2026. |
| [0035](0035-mta-sts-and-autoconfiguration-domains-clients.md) | MTA-STS i autokonfiguracja domen klientów serwuje płaszczyzna sterowania, certyfikaty na żądanie. |
| [0036](0036-plan-host-with-one-generator.md) | Plan serwera poczty hosta z jednego generatora w dwóch etapach. |
| [0037](0037-legal-hold-permissions-server.md) | Legal hold egzekwowany uprawnieniami konta na serwerze poczty. |
| [0038](0038-check-local-instead-ci.md) | Kontrola lokalna wydań zamiast CI. Przyjęta (decyzja właściciela z 12.10.2026: bez GitHub Actions, wydania przez lokalną kontrolę skryptów wydań). |
| [0039](0039-reports-dmarc-and-tls-rpt.md) | Raporty DMARC i TLS-RPT zbiera i parsuje płaszczyzna sterowania. |
| [0040](0040-logout-with-nexus-home.md) | Back-channel logout z Nexus Home unieważnia tokeny poczty. |
| [0041](0041-export-mailboxes.md) | Eksport skrzynki w formacie mboxrd. |
| [0042](0042-limit-mailboxes-on-przegladarke.md) | Limit zakładania skrzynek na przeglądarkę (ciasteczko z podpisanym identyfikatorem) obok limitów na adres sieciowy i sesję. |
| [0043](0043-limits-sending-organization-and-mailboxes.md) | Limity wysyłki organizacji i skrzynek ustawiane w płaszczyźnie sterowania i nakładane na serwer poczty. |
| [0050](0050-editor-html-tiptap.md) | Edytor HTML wiadomości to TipTap 3 z własnym paskiem narzędzi, węzłem podpisu i obrazami zamienianymi na części `cid:` przy wysyłce. |
| [0051](0051-data-user-in-mailbox.md) | Kategorie, przypięcia, terminy i odłożenie to słowa kluczowe JMAP; ustawienia i szablony to wiadomości w ukrytych folderach skrzynki. |
| [0052](0052-work-offline.md) | Offline: replika IndexedDB, kolejka wychodząca z dostarczeniem po powrocie sieci i service worker z powłoką aplikacji. |
| [0053](0053-rules-sieve-v2-and-autoresponder.md) | Reguły z wieloma warunkami, wyjątkami i oknem dat; autoresponder wewnętrzny/zewnętrzny jako dwie reguły zarządzane. |
| [0054](0054-delegations-jmap-sharing.md) | Delegacje (odczyt, odczyt i wysyłanie) przez JMAP Sharing, „wyślij jako” przez tożsamości konta. |
| [0055](0055-print-messages-without-scripts-in-content.md) | Druk: dokument serwera z nagłówkiem wiadomości i jednym skryptem dopuszczonym hashem w CSP; ramka czytnika bez zmian. |
| [0060](0060-notes-as-messages-html.md) | Notatki to wiadomości HTML w folderze Notes (słowa kluczowe `$pinned`, `$tag-`), nie węzły FileNode; zastępuje ADR-0015. |
| [0061](0061-pages-reservations-in-bff.md) | Strony rezerwacji to szyfrowane rekordy w Valkey powiązane z sesją właściciela; wolne terminy z `Principal/getAvailability`, rezerwacja przez `CalendarEvent/set` z zaproszeniem. |
| [0062](0062-replica-collections-and-sync-incremental.md) | Jedna ogólna replika kolekcji z adapterami dla zdarzeń, kart i notatek; pobieranie przyrostowe, kolejka zmian, serwer wygrywa konflikt. |
| [0063](0063-catalog-people-via-jmap-principals.md) | Katalog osób, sale i dostępność przez JMAP Principals z sesji użytkownika, bez nowego endpointu płaszczyzny sterowania. |
| [0070](0070-accounts-external-in-plane-control.md) | Konta zewnętrzne obsługuje serwer (webmail też): adaptery w pakiecie, moduł w płaszczyźnie sterowania; unieważnia ADR-0023, zmienia miejsce usługi z ADR-0010. |
| [0071](0071-assistant-nexus-as-provider-assistant.md) | Zastąpiona przez ADR-0073: asystent korzysta z asystenta Nexusa tokenem Home (`nexus.assistant`, rozmowa incognito); proxy modeli dla Ollamy usunięte. |
| [0072](0072-mode-local-assistant-and-tasks-assistant.md) | Tryb lokalny zastąpiony przez ADR-0073; zadania kalendarza i produktywności z potwierdzeniem i korpus prompt injection obowiązują dalej. |
| [0073](0073-assistant-only-via-assistant-nexus.md) | Asystent wyłącznie przez asystenta Nexusa (decyzja właściciela 11.10.2026): bez proxy modeli, Ollamy i trybu lokalnego, usługa `assistant` jako cienkie proxy; w interfejsie „Nexus”, bez nazwy „Copilot”. |
| [0074](0074-broker-notifications-push.md) | Broker powiadomień push w płaszczyźnie sterowania: JMAP push z adresem brokera, FCM i APNs, powiadomienie bez treści; nową pocztą jest tylko `EmailDelivery`, zaległe powiadomienia wysyła zadanie co minutę. |
| [0075](0075-directories-texts-app.md) | Zastąpiona przez ADR-0088. Katalogi tekstów: własne w web i panelach, wspólny pakiet `@nexus-mail/i18n` w aplikacjach natywnych. |
| [0076](0076-credential-pages-reservations.md) | Zgoda osoby i token usługowy webmaila pozwalają stronie rezerwacji działać bez sesji właściciela; zmienia ADR-0061. |
| [0077](0077-proxy-images-and-calendars.md) | Proxy obrazów zdalnych i kalendarzy publikowanych w płaszczyźnie sterowania dla klientów natywnych. |
| [0078](0078-catalog-keys-openpgp.md) | Web Key Directory (metoda zaawansowana) obsługuje płaszczyzna sterowania; klucze publikuje osoba. |
| [0079](0079-route-updates-desktop.md) | Trasa `/desktop-releases/` w płaszczyźnie sterowania czyta manifest wydania i odpowiada w formacie aktualizatora Tauri. |
| [0080](0080-exceptions-from-structure-orders.md) | Zapis odstępstw: jedno repozytorium z pięcioma składnikami zamiast sześciu, serwer Caddy zamiast Nginx. |
| [0081](0081-limits-pace-tasks-and-address-client.md) | Limity tempa żądań (429 z `Retry-After`) w płaszczyźnie sterowania, `admin-api` i BFF oraz prawdziwy adres klienta za serwerem Caddy (`TRUSTED_PROXY_HOPS`, `Http.useXForwarded`). |
| [0082](0082-encryption-mail-on-zyczenie-people.md) | `Email.encryptAtRest` Stalwarta jako opcja osoby; dysk serwera nie jest szyfrowany (decyzja właściciela z 12.10.2026). |
| [0083](0083-data-and-strategy-tls-sending.md) | Rekord DANE hosta (po ustawieniu certyfikatu i DNSSEC) oraz strategia TLS wysyłki: STARTTLS, DANE i MTA-STS „opcjonalne”. |
| [0084](0084-editor-html-and-queue-sending-in-desktop.md) | Edytor HTML i kolejka wysyłania w oknie wiadomości desktopu. |
| [0085](0085-assistant-in-clients-native.md) | Asystent w klientach natywnych: wspólna sesja i wspólny gospodarz zadań. |
| [0086](0086-proxy-server-in-clients-native.md) | Klienci natywni czytają obrazy zdalne i kalendarze przez proxy serwera (ADR-0077). |
| [0087](0087-common-logic-modules-in-client-core.md) | Wspólna logika modułów (kalendarz, zadania, kontakty, notatki) w `client-core`; webmail zależy od `client-core`. |
| [0088](0088-common-logic-texts-panels.md) | Wspólna logika tekstów w Account Center i panelu administratora (gałąź `realizacja-mail-panele`). |
| [0089](0089-mark-nexus-mail-selection.md) | Znak Nexus Mail: „Wysyłka” w palecie „Głębia” (małe m z dwóch łuków, punkt w miejscu stopy; gradient Głębia, akcent interfejsu teal); przyjęta 12.10.2026, następca ADR-0013. |
| [0090](0090-confirmation-operations-irreversible.md) | Potwierdzenia operacji nieodwracalnych w oknie systemu projektowego. |
| [0091](0091-assets-mark-in-apps-web.md) | Zasoby znaku w Account Center i panelu administratora. |
| [0092](0092-password-valkey-and-images-after-shortcut.md) | Hasło Valkey z pliku sekretu (nie w argumentach procesu) i obrazy przypięte do skrótu. |
| [0093](0093-log-security-server-mail.md) | Dziennik zdarzeń `auth.*` i `security.*` serwera poczty w osobnej tabeli; zmienia ADR-0019. |
| [0094](0094-captcha-at-creating-mailboxes.md) | Turnstile weryfikowany w płaszczyźnie sterowania przy zakładaniu skrzynki. Zastąpiona przez ADR-0104 (captcha jest w Nexus Home przy rejestracji konta). |
| [0095](0095-scans-in-checks-releases.md) | Skany gitleaks, osv-scanner i trivy w kontroli wydań za przełącznikiem `DANACO_NEXUS_1_MAIL_WITHOUT_SCANS`, nieuruchamiane w etapach realizacji. |
| [0096](0096-encryption-messages-in-clients.md) | Szyfrowanie wiadomości w klientach (OpenPGP i S/MIME) przez `client-core`; licencja biblioteki openpgp. |
| [0097](0097-protection-keys-private-in-clients.md) | Ochrona kluczy prywatnych w klientach: hasło klucza, klucz urządzenia i wymuszona kopia. |
| [0098](0098-keys-interlocutors-and-catalog-wkd.md) | Klucze rozmówców: Autocrypt, WKD i publikacja własnego klucza w katalogu serwera. |
| [0099](0099-protection-data-local-in-clients.md) | Ochrona danych lokalnych w klientach: kopia zapieczętowana, polityka CSP i uprawnienia desktopu. |
| [0100](0100-mailbox-personal-creates-home.md) | Skrzynkę osobistą zakłada Nexus Home trasą usługową `POST /v1/service/accounts/{sub}/mailbox` (adres `<login>@nexus.mail.pl`); samoobsługowe zakładanie osobistej skrzynki wyłączone (decyzje właściciela z 12.10.2026). |
| [0101](0101-mail-without-limits-plan.md) | Poczta bez limitów wysyłania, odbierania i korzystania ze skrzynki zależnych od planu; zostają zabezpieczenia API (429) i limity protokołu (decyzja właściciela z 12.10.2026). |
| [0102](0102-deletion-accounts-home.md) | Zdarzenie Home `konto_usuniete` usuwa natychmiast wszystkie dane konta w Nexus Mail, także wpisy audytu; to samo robi zadanie `sync-accounts` (decyzja właściciela z 12.10.2026). |
| [0103](0103-data-over-plan-free.md) | Zdarzenie `dane_ponad_plan_do_usuniecia`: poczta zostaje, Nexus Mail nie ma danych płatnych, więc nic nie jest usuwane (decyzje właściciela z 12.10.2026). |
| [0104](0104-withdrawal-captchy-and-samoobslugi-mailboxes.md) | Wycofanie captchy (ADR-0094) i samoobsługowego zakładania skrzynek z control-plane; sprawdzanie dostępności osoby i `GET /v1/me/captcha` usunięte (decyzje właściciela z 12.10.2026). |
| [0105](0105-account-center-without-creation-mailboxes.md) | Account Center nie zakłada skrzynki: konto Nexus Home jest skrzynką. |
| [0106](0106-panel-admin-accounts-personal-only-management.md) | Panel administratora: konta osobiste tylko wyszukiwane i zarządzane; skrzynki współdzielone i organizacji zostają. |
| [0107](0107-panels-without-limits-sending-acceptance-and-allocation.md) | Panele bez limitów wysyłki, odbioru i przydziału zależnych od planu. |
| [0108](0108-registration-accounts-with-app-mail.md) | Rejestracja konta z aplikacji Mail to rejestracja w Nexus Home. |
| [0109](0109-mail-without-limits-in-clients.md) | Poczta bez limitów w klientach. |
| [0110](0110-lock-legal-at-deletion-accounts.md) | Blokada prawna przy usunięciu konta: zostaje tylko skrzynka pod blokadą, reszta konta znika od razu; zdarzenie dostaje 409 do zdjęcia blokady; zmienia ADR-0102. |
| [0111](0111-plan-server-mail-toward-schema-releases.md) | Plan serwera poczty i klient zarządzania sprawdzone ze schematem Stalwarta 0.16.24 (nazwy, typy, wartości wyliczeń); ustalenia o ARC, TLS, blokadach logowań i `Domain.directoryId`. |
| [0112](0112-assistant-mail-with-full-write.md) | Asystent poczty zapisuje rozmowy jak asystent w Nexusie (bez incognito i kasowania); zmienia ADR-0071 i ADR-0073. |
| [0120](0120-parity-phone-with-webmail.md) | Parytet telefonu z webmailem: okno wiadomości, źródło i druk, przesył fragmentami, pasek połączenia. |
| [0121](0121-settings-accounts-in-clients-native.md) | Ustawienia konta działają tak samo w desktopie i telefonie jak w webmailu. |
| [0130](0130-only-approved-direction-mark.md) | W aplikacjach tylko zatwierdzony kierunek znaku, bez kierunku zapasowego. |
| [0131](0131-log-security-in-panel-admin.md) | Dziennik bezpieczeństwa serwera poczty w panelu administratora. |
| [0132](0132-pages-panels-with-components-system.md) | Strony paneli składane z komponentów systemu projektowego. |


- 2026-09-30 — ADR-0023: konta innych dostawców (IMAP/SMTP) tylko w klientach natywnych; webmail obsługuje konta Nexus i skrzynki udostępnione przez JMAP, serwer nie przechowuje poświadczeń cudzych kont.
- 2026-09-30 — ADR-0024: usługa `assistant` jako serwer zasobów OIDC, webmail przez BFF, treść poczty jako dane, akcje wyłącznie po potwierdzeniu użytkownika.
- 2026-09-30 — ADR-0025: panel administratora — role portalu (owner, admin, helpdesk, auditor) per organizacja w `admin-api`, decyzja `@nexus-mail/rbac` przed każdą operacją, wykonanie poświadczeniami klienta usługowego `nexus-admin-service`, audyt także odmów.
- 2026-09-30 — ADR-0026: wdrożenie jednohostowe w Docker Compose (nakładki dev/test/assistant/observability), sekrety wyłącznie jako pliki `*_FILE`, `stalwart-init` nakłada plan w trybie recovery i tworzy klucz API płaszczyzny sterowania, ten sam obraz uruchamia Stalwarta; kopii zapasowych nie ma (ADR-0034).
- 2026-09-30 — Hasła aplikacji dla programów bez OpenID Connect: tworzone przez użytkownika w webmailu jako obiekty Stalwarta `x:AppPassword` (JMAP przez BFF, token `urn:nexus:mail`), bez pośrednictwa płaszczyzny sterowania — sekret widzi tylko użytkownik, raz; konto nie ma własnego hasła na serwerze poczty (katalog OIDC domyślny).
- 2026-09-30 — ADR-0027: obserwowalność — OpenTelemetry w usługach Node przez `node --import ./dist/telemetry.js` (HTTP, Express, PostgreSQL, ioredis; wyłączone bez `OTEL_EXPORTER_OTLP_ENDPOINT`), Tempo na ślady, Loki przez Alloy na logi, Prometheus z blackbox i alertami, Grafana jako kod.
- 2026-09-30 — Zasady logowania organizacji (MFA wymagane, minimalna długość hasła) przechowuje i egzekwuje Nexus Accounts; portal zmienia je przez `admin-api` (`policies.read`/`policies.write`, PATCH `/v1/admin/organizations/{id}` klientem usługowym), zmiana trafia do audytu portalu. Retencja poczty i legal hold należą do płaszczyzny sterowania (dane skrzynek), więc portal ma dwa źródła zasad zamiast kopii w `admin-api`.
- 2026-09-30 — ADR-0028: retencja poczty organizacji w płaszczyźnie sterowania, egzekwowana dobowym zadaniem (JMAP Email/query + destroy), legal hold ma pierwszeństwo; portal przez `policies.read/write`.
- 2026-09-30 — ADR-0029: kwarantanna to foldery Junk skrzynek organizacji; portal widzi tylko nagłówki (nadawca, temat, data, wynik `X-Spam-Status`), zwalnia do Inbox (`$notjunk`) albo usuwa; usunięcie w skrzynce z legal hold odrzucane (409); nowe uprawnienie `quarantine.write` (owner, admin), każdy odczyt i akcja w audycie.
- 2026-09-30 — ADR-0030: skrzynki współdzielone organizacji to konta grupowe Stalwarta bez właściciela, zakładane w zweryfikowanej domenie organizacji (nazwy ról dozwolone w domenach klienta); dostęp `read` albo `read-send` przez JMAP `shareWith` na każdym folderze, nadania w `shared_mailbox_grants`; portal: lista `mailboxes.read`, zmiany `shared.write` (owner, admin), audyt w obu usługach.
- 2026-10-07 — ADR-0031: konta Nexus Home zamiast Nexus Accounts. Zasady logowania organizacji (MFA, długość hasła) i blokada konta przechodzą do Home i znikają z portalu (decyzja z 2026-09-30 o zasadach w Nexus Accounts nie obowiązuje); usunięcie konta w Home usuwa skrzynki przez zadanie `sync-accounts`; limit nowych kont liczy się od pierwszego użycia Nexus Mail.
- 2026-10-07 — Umowa planów Nexus Home (free, standard, premium, professional, ultra; bez grup i kont próbnych): Nexus Mail nie czyta planu, usług (`nexus_uslugi`, `nexus_krotnosc_agenta`) ani pól grup — dostęp do poczty rozstrzyga wyłącznie `dostep` z `/api/access`, który każde aktywne konto ma w każdym planie, także `free`.
- 2026-10-07 — Inicjalizator Stalwarta w kontenerze (przedsionek): Stalwart 0.16 zakłada role domyślne i obiekt `Authentication` z ich przydziałem tylko przy zwykłym starcie i tylko, gdy `Authentication` jeszcze nie istnieje (`manager/defaults.rs`; tryb recovery je pomija). Przełączenie katalogu domyślnego w planie nałożonym w recovery na pustym wolumenie tworzyło `Authentication` z pustym `defaultAdminRoleIds`, więc administrator i jego klucz API nie miały uprawnień (403). Pusty wolumen dostaje najpierw jeden zwykły start; dopiero potem plan. To jest przyczyna 403 — commity `f582a8d` (domeny przedsionka) i `bab4f37` (dwa etapy, plan bez poświadczeń) jej nie usuwały: pierwszy zostaje jako układ domen zgodny z produkcją, drugi usuwa osobny błąd ponownego startu („Cannot set credentials for accounts in an external directory”).
- 2026-10-07 — ADR-0032: jeden adres poczty (`poczta.danaco-nexus.pl`: webmail, `/ustawienia`, `/admin`) i serwer poczty hosta `danaco-poczta` z katalogiem tokenów poczty jako domyślnym; konta systemowe na hasłach aplikacji.
- 2026-10-11 — ADR-0033: greylisting wyłączony, Bayes i listy DNSBL domyślne Stalwarta (opóźnienie kodów weryfikacyjnych Home przeważa nad zyskiem z greylistingu).
- 2026-10-11 — ADR-0034: Helm i Terraform usunięte (przyjęta decyzją właściciela z 12.10.2026), produkcja bez kopii zapasowych (decyzja właściciela z 11.10.2026); `docs/architecture/nexus/dr.md` opisuje wyłącznie powrót wersji aplikacji i skutki braku kopii.
- 2026-10-11 — ADR-0035: MTA-STS, autoconfig i autodiscover domen klientów serwuje płaszczyzna sterowania według `Host`, serwer Caddy wydaje certyfikaty na żądanie po potwierdzeniu nazwy (`/internal/tls-ask`); tryb polityki `MTA_STS_MODE`, domyślnie `testing`.
- 2026-10-11 — ADR-0036: plan serwera poczty hosta pochodzi z jednego generatora (`stalwart-plan`, środowisko `host-production.json`) w dwóch etapach; klucz API `administrator` powstaje w trybie recovery.
- 2026-10-11 — ADR-0037: legal hold wycofuje uprawnienia usuwania konta na serwerze poczty (`setRestrictions`), złożone z wstrzymaniem wysyłki.
- 2026-10-11 — ADR-0038: kontrola lokalna `aplikacja.sh` zastępuje CI (testy z pokryciem, `make check`, integracyjne, dym Compose, dym produkcji); przyjęta decyzją właściciela z 12.10.2026. Kontrola obejmuje też obraz i workspace `asystent`.
- 2026-10-11 — ADR-0039: raporty DMARC i TLS-RPT zbiera i parsuje płaszczyzna sterowania (ścisły parser XML, gzip i ZIP z limitami), zestawienia w bazie z retencją.
- 2026-10-11 — ADR-0040: odbiornik OIDC Back-Channel Logout (`session_revocations`); `userinfo` odrzuca tokeny poczty wystawione przed unieważnieniem.
- 2026-10-11 — ADR-0041: eksport skrzynki w formacie mboxrd z nagłówkami `X-Nexus-Folder` i `X-Nexus-Keywords`, jeden eksport naraz, wpis w audycie.
- 2026-10-11 — ADR-0003 poprawiony: ochronę przed pętlami Sieve zapewniają limity interpretera serwera; nagłówek `X-Nexus-Loop` nie jest generowany. Rejestr blokad zewnętrznych: `docs/architecture/nexus/blokady.md`.
- 2026-10-11 — ADR-0050…0055 (webmail i offline): TipTap jako edytor HTML; dane użytkownika w skrzynce (słowa kluczowe `$label-`, `$pinned`, `$due-`, `$snooze-`, ustawienia i szablony w ukrytych folderach); replika IndexedDB, kolejka wychodząca i service worker; reguły Sieve z wieloma warunkami i autoresponder wewnętrzny/zewnętrzny; delegacje przez JMAP Sharing; druk z hashem skryptu w CSP. Numery 0050+ omijają ADR-0033…0041 zajęte przez równoległe prace. Obsługa Blob/upload, MDN/send, Principal/shareWith i rozszerzeń Sieve w Stalwarcie nie została potwierdzona uruchomieniem.
- 2026-10-11 — ADR-0060…0063 (kalendarz, kontakty, notatki): notatki jako wiadomości HTML zamiast FileNode (ADR-0015 zastąpiony); strony rezerwacji w BFF żyją tylko, dopóki trwa sesja właściciela; ogólna replika kolekcji do pracy offline; katalog osób i dostępność przez JMAP Principals, bo płaszczyzna sterowania nie ma endpointu katalogu. `Principal/getAvailability`, `sendSchedulingMessages`, `CalendarEvent/changes`, udostępnianie kalendarzy i folder Notes w Stalwarcie 0.16.24 nie zostały potwierdzone uruchomieniem. Nowa zmienna `MAIL_PUBLIC_HOST` dla adresu stron rezerwacji.
- 2026-10-11 — ADR-0070: konta zewnętrzne (Gmail, Microsoft 365, Exchange on-premises przez EWS, dowolny IMAP/SMTP) obsługuje serwer, więc także webmail; ADR-0023 unieważniona, ADR-0010 zachowana poza miejscem usługi (moduł `external-accounts` płaszczyzny sterowania i pakiet `mail-connectors` zamiast osobnej aplikacji). Poświadczenia szyfrowane kopertowo kluczem z pliku sekretu, odświeżanie tokenów OAuth, ochrona przed adresami wewnętrznymi. Wspólna skrzynka JMAP i kont zewnętrznych z akcjami i stronicowaniem, równoległe sesje kont w przeglądarce. Nie uruchamiano testów ani żywych kont.
- 2026-10-11 — ADR-0071 (zastąpiony przez ADR-0073): asystent korzysta z asystenta Nexusa tokenem Home (`nexus.assistant`, rozmowa incognito, treść jako dane w `kontekst_strony`); adaptery OpenAI, OpenRouter, Anthropic i Gemini wycofane, proxy zostaje dla Ollamy (tryb lokalny). Spełnia wymóg „ten sam asystent” z ADR-0043.
- 2026-10-11 — ADR-0072 (tryb lokalny zastąpiony przez ADR-0073): tryb lokalny asystenta per osoba i organizacja (reguła w płaszczyźnie sterowania, egzekwowana przed każdym żądaniem, przy braku odczytu reguły odpowiedzią jest model lokalny); zadania kalendarza i produktywności z potwierdzeniem każdej akcji; korpus prompt injection rozszerzony do 35 przypadków (wielojęzyczne, kodowane, przez załączniki, kalendarz, szkice).
- 2026-10-11 — ADR-0073 (decyzja właściciela): asystent wyłącznie przez asystenta Nexusa (token Home, zakres `nexus.assistant`); usunięte: pakiet `model-gateway`, adapter Ollamy, łańcuch dostawców, tryb lokalny osoby i organizacji (polityka w płaszczyźnie sterowania, migracja `0009`, trasy admin-api, formularz portalu, sekcja ustawień webmaila), Ollama w Compose i `CLAUDE.md`. Usługa `assistant` zostaje cienkim proxy (prompty, filtr akcji, korpusy prompt injection, limity). Nazwa „Copilot” wykreślona: w interfejsie i dokumentach asystent nazywa się „Nexus”, identyfikator `assistant` zostaje (ADR-0012). Nie uruchamiano testów.
- 2026-10-11 — ADR-0074: broker powiadomień push (JMAP `PushSubscription` z adresem brokera, adaptery FCM i APNs, powiadomienie bez treści); nową pocztą jest tylko `EmailDelivery`, subskrypcja klienta obejmuje `EmailDelivery` i `CalendarEvent`, a zaległe powiadomienia z okna `PUSH_MIN_INTERVAL_SECONDS` wysyła zadanie `flush-push` co minutę. Nie uruchamiano testów ani żywych FCM i APNs.
- 2026-10-12 — Runda czwarta (część serwerowa): dokumentacja przebudowana według standardu redakcyjnego i językowego Danaco (metryka produktu i dokumentu, spis treści, rozdziały numerowane, stopka; opisy katalogów w standardzie katalogów); numery decyzji z rejestru wykonawców zastąpione nazwami decyzji; ADR-0082 zapisuje decyzję właściciela: bez szyfrowania dysku serwera, szyfrowanie poczty na życzenie osoby. Nie uruchamiano testów.
- 2026-10-12 — Runda trzecia, decyzja właściciela o wydaniach bez GitHub Actions: ADR-0038 przyjęta — bez GitHub Actions i bez CI zdalnego, wydania i kontrole przez lokalną kontrolę skryptów wydań (`aplikacja.sh`); usunięto `aplikacja/.github/workflows/klienci-natywne.yaml` (kontrola go nie używała), CODEOWNERS zostaje; dokumentacja (zlecenie: faza infrastruktury oraz rozdział „Definicja Ukończenia”, bezpieczeństwo, ASVS, README, testy-e2e) bez obietnicy CI. Nie uruchamiano testów.
- 2026-10-12 — Runda druga, decyzje właściciela z 12.10.2026 (część serwerowa): ADR-0100 skrzynkę osobistą zakłada Home (trasa usługowa, token `HOME_SERVICE_TOKENS`), ADR-0101 poczta bez limitów zależnych od planu (usunięte: moduł limitów, listy nowych kont, okres próbny, throttle Stalwarta; quota domyślnie 0), ADR-0102 zdarzenie `konto_usuniete` usuwa natychmiast dane konta razem z wpisami audytu, ADR-0103 `dane_ponad_plan_do_usuniecia` nic nie usuwa w poczcie, ADR-0104 captcha i samoobsługowe zakładanie skrzynek wycofane (ADR-0094 zastąpiona, ADR-0022 w części zakładania), ADR-0034 przyjęta (decyzja właściciela z 12.10.2026). Nie uruchamiano testów.
- 2026-10-11 — Poprawki po kontroli bloku (część serwerowa): klient `nexus-mail-desktop` wśród klientów Home; wylogowanie z `sid` kończy tylko tę sesję (ADR-0040); legal hold wyłącza globalnie automatyczne czyszczenie Kosza, bo `expungeTrashAfter` nie jest ustawieniem konta (ADR-0037); odłożone wiadomości wracają do Odebranych po stronie serwera (zadanie `wake-snoozed` co minutę, ADR-0051); asystent w potoku wydań. Nie uruchamiano testów.
- 2026-10-12 — Decyzja właściciela o znaku: przyjęty znak „Wysyłka” w palecie „Głębia” (ADR-0089 przyjęta, ADR-0013 zastąpiona); kierunek `dispatch-depth` zatwierdzony i aktywny w `aplikacja/packages/brand`, komplet zasobów w `packages/brand/assets/dispatch-depth`, akcent interfejsu teal w tokenach `design-system` (kontrast WCAG 2.2 AA policzony dla czterech motywów), księga znaku `docs/architecture/nexus/design-system/brand-book.md`, portfolio w `docs/architecture/nexus/marka/portfolio`.
- 2026-10-12 — Runda 6b: ADR-0112 asystent poczty zapisuje rozmowy w Nexusie jak każda rozmowa (bez incognito i kasowania); greylisting wyłączony decyzją właściciela (ADR-0033); instalatory Windows bez podpisu Authenticode dozwolone (nota w zleceniu); rekordy `konto` i `admin` usunięte z opisu DNS, bo panele są pod `/ustawienia` i `/admin` hosta poczty.
- 2026-11-15 — Plan wykonawczy Nexus 1.0, runda druga (część serwerowa): ADR-0030 uzupełniona — `read-send` dopisuje konto grupowe do `memberGroupIds` członka, bo Stalwart 0.16.24 pozwala wysłać jako skrzynka tylko członkom grupy (pełny dostęp do folderów); ADR-0033 — decyzja właściciela: antywirus `clamav-milter` fail-open (`tempFailOnError: false`, `OnFail Accept`), zdarzenia `milter.*` w śladzie wiadomości, alarm `AntivirusDown`, milter na stagingu i w planie hosta; decyzja: próby na API zarządzania Stalwarta etapu skryptem `stalwart-trials.sh`, który sam czyta klucz API w kontenerze z kontem pliku klucza.
- 2026-11-15 — Plan wykonawczy Nexus 1.0, runda trzecia (część serwerowa): decyzja Danaco Official — w Stalwarcie 0.16.24 prawo „odczyt i wysyłka” (`read-send`) skrzynki współdzielonej daje pełny dostęp do jej folderów i wysyłkę jako skrzynka; zakres przyjęty i opisany w ADR-0030 (punkt „Zakres `read-send`”), opis w `openapi.json` portalu i `docs/architecture/nexus/operations.md`.
- 2026-11-18 — Plan wykonawczy Nexus 1.0, runda czwarta (część serwerowa): decyzje Danaco Official — staging: płaszczyzna sterowania łączy się z celami HTTPS przez nasłuch proxy `danaco-api-gateway egress` `172.20.0.1:18482` (zmienne `NODE_USE_ENV_PROXY`, `HTTPS_PROXY`, `NO_PROXY` i stała podsieć `172.20.0.0/16` sieci `internal` w `compose.host-staging.yaml`, reguła ufw na hoście); produkcja: usługi w sieci hosta działają jako konto serwera produkcyjnego-mail` (UID 1076, `user:` w `compose.host-mail.yaml`, wpis ACL sekretów w `uprawnienia-sekretow.sh`), bez wyjątku reguły `danaco_api_egress`, którą miał UID 1000 obrazu.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
