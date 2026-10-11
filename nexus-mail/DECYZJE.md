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
| [0050](dokumentacja/adr/0050-edytor-html-tiptap.md) | Edytor HTML wiadomości to TipTap 3 z własnym paskiem narzędzi, węzłem podpisu i obrazami zamienianymi na części `cid:` przy wysyłce. |
| [0051](dokumentacja/adr/0051-dane-uzytkownika-w-skrzynce.md) | Kategorie, przypięcia, terminy i odłożenie to słowa kluczowe JMAP; ustawienia i szablony to wiadomości w ukrytych folderach skrzynki. |
| [0052](dokumentacja/adr/0052-praca-offline.md) | Offline: replika IndexedDB, kolejka wychodząca z dostarczeniem po powrocie sieci i service worker z powłoką aplikacji. |
| [0053](dokumentacja/adr/0053-reguly-sieve-v2-i-autoresponder.md) | Reguły z wieloma warunkami, wyjątkami i oknem dat; autoresponder wewnętrzny/zewnętrzny jako dwie reguły zarządzane. |
| [0054](dokumentacja/adr/0054-delegacje-jmap-sharing.md) | Delegacje (odczyt, odczyt i wysyłanie) przez JMAP Sharing, „wyślij jako” przez tożsamości konta. |
| [0055](dokumentacja/adr/0055-druk-wiadomosci-bez-skryptow-w-tresci.md) | Druk: dokument serwera z nagłówkiem wiadomości i jednym skryptem dopuszczonym hashem w CSP; ramka czytnika bez zmian. |
| [0070](dokumentacja/adr/0070-konta-zewnetrzne-w-plaszczyznie-sterowania.md) | Konta zewnętrzne obsługuje serwer (webmail też): adaptery w pakiecie, moduł w płaszczyźnie sterowania; unieważnia ADR-0023, zmienia miejsce usługi z ADR-0010. |
| [0071](dokumentacja/adr/0071-asystent-nexusa-jako-dostawca-copilota.md) | Copilot korzysta z asystenta Nexusa tokenem Home (`nexus.assistant`, rozmowa incognito); brama modeli zostaje dla Ollamy, cloudowe adaptery wycofane. |
| [0072](dokumentacja/adr/0072-tryb-lokalny-asystenta-i-zadania-copilota.md) | Tryb lokalny asystenta per osoba i organizacja (reguła w płaszczyźnie sterowania, egzekwowana przed każdym żądaniem); zadania kalendarza i produktywności z potwierdzeniem; korpus prompt injection. |
| [0032](dokumentacja/adr/0032-jeden-adres-i-serwer-poczty-hosta.md) | Jeden adres poczty i serwer poczty hosta danaco-nexus z katalogiem tokenów poczty jako domyślnym. |
| [0033](dokumentacja/adr/0033-antyspam.md) | Greylisting wyłączony, Bayes i DNSBL domyślne Stalwarta. |
| [0034](dokumentacja/adr/0034-bez-helm-terraform-i-kopii.md) | Bez Helm, Terraform i kopii zapasowych produkcji. |
| [0035](dokumentacja/adr/0035-mta-sts-i-autokonfiguracja-domen-klientow.md) | MTA-STS i autokonfiguracja domen klientów serwuje płaszczyzna sterowania, certyfikaty na żądanie. |
| [0036](dokumentacja/adr/0036-plan-hosta-z-jednego-generatora.md) | Plan serwera poczty hosta z jednego generatora w dwóch etapach. |
| [0037](dokumentacja/adr/0037-legal-hold-uprawnienia-serwera.md) | Legal hold egzekwowany uprawnieniami konta na serwerze poczty. |
| [0038](dokumentacja/adr/0038-bramka-lokalna-zamiast-ci.md) | Bramka lokalna wydań zamiast CI. |
| [0039](dokumentacja/adr/0039-raporty-dmarc-i-tls-rpt.md) | Raporty DMARC i TLS-RPT zbiera i parsuje płaszczyzna sterowania. |
| [0040](dokumentacja/adr/0040-wylogowanie-z-nexus-home.md) | Back-channel logout z Nexus Home unieważnia tokeny poczty. |
| [0041](dokumentacja/adr/0041-eksport-skrzynki.md) | Eksport skrzynki w formacie mboxrd. |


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
- 2026-10-11 — ADR-0050…0055 (webmail i offline): TipTap jako edytor HTML; dane użytkownika w skrzynce (słowa kluczowe `$label-`, `$pinned`, `$due-`, `$snooze-`, ustawienia i szablony w ukrytych folderach); replika IndexedDB, kolejka wychodząca i service worker; reguły Sieve z wieloma warunkami i autoresponder wewnętrzny/zewnętrzny; delegacje przez JMAP Sharing; druk z hashem skryptu w CSP. Numery 0050+ omijają ADR-0033…0041 zajęte przez równoległe prace. Obsługa Blob/upload, MDN/send, Principal/shareWith i rozszerzeń Sieve w Stalwarcie nie została potwierdzona uruchomieniem.
- 2026-10-07 — ADR-0032: jeden adres poczty (`poczta.danaco-nexus.pl`: webmail, `/ustawienia`, `/admin`) i serwer poczty hosta `danaco-poczta` z katalogiem tokenów poczty jako domyślnym; konta systemowe na hasłach aplikacji.
- 2026-10-11 — ADR-0033: greylisting wyłączony, Bayes i listy DNSBL domyślne Stalwarta (opóźnienie kodów weryfikacyjnych Home przeważa nad zyskiem z greylistingu).
- 2026-10-11 — ADR-0034: Helm i Terraform usunięte, produkcja bez kopii zapasowych (decyzja właściciela); `dokumentacja/dr.md` opisuje wyłącznie powrót wersji aplikacji i skutki braku kopii.
- 2026-10-11 — ADR-0035: MTA-STS, autoconfig i autodiscover domen klientów serwuje płaszczyzna sterowania według `Host`, brama wydaje certyfikaty na żądanie po potwierdzeniu nazwy (`/internal/tls-ask`); tryb polityki `MTA_STS_MODE`, domyślnie `testing`.
- 2026-10-11 — ADR-0036: plan serwera poczty hosta pochodzi z jednego generatora (`stalwart-plan`, środowisko `host-production.json`) w dwóch etapach; klucz API `administrator` powstaje w trybie recovery.
- 2026-10-11 — ADR-0037: legal hold wycofuje uprawnienia usuwania konta na serwerze poczty (`setRestrictions`), złożone z wstrzymaniem wysyłki.
- 2026-10-11 — ADR-0038: bramka lokalna `aplikacja.sh` zastępuje CI (testy z pokryciem, `make check`, integracyjne, dym Compose, dym produkcji).
- 2026-10-11 — ADR-0039: raporty DMARC i TLS-RPT zbiera i parsuje płaszczyzna sterowania (ścisły parser XML, gzip i ZIP z limitami), zestawienia w bazie z retencją.
- 2026-10-11 — ADR-0040: odbiornik OIDC Back-Channel Logout (`session_revocations`); `userinfo` odrzuca tokeny poczty wystawione przed unieważnieniem.
- 2026-10-11 — ADR-0041: eksport skrzynki w formacie mboxrd z nagłówkami `X-Nexus-Folder` i `X-Nexus-Keywords`, jeden eksport naraz, wpis w audycie.
- 2026-10-11 — ADR-0003 poprawiony: ochronę przed pętlami Sieve zapewniają limity interpretera serwera; nagłówek `X-Nexus-Loop` nie jest generowany. Rejestr blokad zewnętrznych: `dokumentacja/blokady.md`.
- 2026-10-11 — ADR-0070: konta zewnętrzne (Gmail, Microsoft 365, Exchange on-premises przez EWS, dowolny IMAP/SMTP) obsługuje serwer, więc także webmail; ADR-0023 unieważniona, ADR-0010 zachowana poza miejscem usługi (moduł `external-accounts` płaszczyzny sterowania i pakiet `mail-connectors` zamiast osobnej aplikacji). Poświadczenia szyfrowane kopertowo kluczem z pliku sekretu, odświeżanie tokenów OAuth, ochrona przed adresami wewnętrznymi. Wspólna skrzynka JMAP i kont zewnętrznych z akcjami i stronicowaniem, równoległe sesje kont w przeglądarce. Nie uruchamiano testów ani żywych kont.
- 2026-10-11 — ADR-0071: Copilot korzysta z asystenta Nexusa tokenem Home (`nexus.assistant`, rozmowa incognito, treść jako dane w `kontekst_strony`); adaptery OpenAI, OpenRouter, Anthropic i Gemini wycofane, brama zostaje dla Ollamy (tryb lokalny). Spełnia wymóg „ten sam asystent” z ADR-0043.
- 2026-10-11 — ADR-0072: tryb lokalny asystenta per osoba i organizacja (reguła w płaszczyźnie sterowania, egzekwowana przed każdym żądaniem, przy braku odczytu reguły odpowiedzią jest model lokalny); zadania kalendarza i produktywności z potwierdzeniem każdej akcji; korpus prompt injection rozszerzony do 35 przypadków (wielojęzyczne, kodowane, przez załączniki, kalendarz, szkice).
