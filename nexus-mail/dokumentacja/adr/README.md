# Decyzje architektoniczne

## Cel

Rejestr decyzji architektonicznych Nexus Mail (ADR), numerowanych kolejno; skrót w `DECYZJE.md`.

## Kto korzysta

Zespół Nexus Mail (programiści i agenci) oraz kontrola wydań Nexus Mail.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `0001-serwer-pocztowy-stalwart.md` | ADR-0001. Serwer pocztowy: Stalwart 0.16.24, NestJS jako płaszczyzna sterowania | zespół (git) | tak |
| `0002-client-protocols-jmap.md` | ADR-0002. Protokoły klientów: JMAP dla klientów Nexus, CalDAV/CardDAV/IMAP/POP3 dla zewnętrznych | zespół (git) | tak |
| `0003-sieve-rules.md` | ADR-0003. Reguły poczty: Sieve wykonywany na serwerze | zespół (git) | tak |
| `0004-delayed-sending.md` | ADR-0004. Opóźniona wysyłka i cofnięcie wysłania w kolejce serwera | zespół (git) | tak |
| `0005-desktop-tauri.md` | ADR-0005. Aplikacja desktop: Tauri 2 | zespół (git) | tak |
| `0006-mobile-react-native.md` | ADR-0006. Aplikacja mobilna: React Native (Expo) | zespół (git) | tak |
| `0007-monorepo-web.md` | ADR-0007. Webmail i portale: Next.js w monorepo pnpm | zespół (git) | tak |
| `0008-nexus-accounts-oidc.md` | ADR-0008. Nexus Accounts: `nexus-mail-accounts` jako dostawca OIDC ekosystemu | zespół (git) | tak |
| `0009-design-system.md` | ADR-0009. Nexus Mail Design System jako rozszerzenie tokenów Danaco Nexus | zespół (git) | tak |
| `0010-multi-account.md` | ADR-0010. Konta zewnętrzne: usługa serwerowa `connector`, Graph dla Exchange Online | zespół (git) | tak |
| `0011-szyfrowanie.md` | ADR-0011. Szyfrowanie at rest i end-to-end | zespół (git) | tak |
| `0012-assistant-name.md` | ADR-0012. Nazwa asystenta — identyfikator techniczny `assistant` (nazwa „Copilot” zastąpiona przez ADR-0073) | zespół (git) | tak |
| `0013-logo.md` | ADR-0013: Logotyp Nexus Mail (zastąpiony przez ADR-0089) | zespół (git) | tak |
| `0014-tokens.md` | ADR-0014: Budowa tokenów design systemu | zespół (git) | tak |
| `0015-notatki.md` | ADR-0015. Notatki: JMAP FileNode w katalogu „Notes” (zastąpiony przez ADR-0060) | zespół (git) | tak |
| `0016-docker-containers.md` | ADR-0016. Kontenery: Docker Engine na hoście z danymi na `/danaco`; porty tylko na 127.0.0.1 | zespół (git) | tak |
| `0017-api-contracts.md` | ADR-0017. Kontrakty API: OpenAPI 3.1 generowane z NestJS, klienci generowani | zespół (git) | tak |
| `0018-tests.md` | ADR-0018. Narzędzia testowe i próg pokrycia | zespół (git) | tak |
| `0019-slad-wiadomosci-i-organizacje.md` | ADR-0019. Śledzenie wiadomości, organizacje i audyt bez funkcji Enterprise Stalwarta | zespół (git) | tak |
| `0020-html-rendering.md` | ADR-0020. Renderowanie treści HTML wiadomości | zespół (git) | tak |
| `0021-web-client-authentication.md` | ADR-0021. Uwierzytelnianie aplikacji web: BFF z proxy JMAP | zespół (git) | tak |
| `0022-mailbox-self-service.md` | ADR-0022: Samoobsługowe zakładanie skrzynek (Account Center) | zespół (git) | tak |
| `0023-external-accounts.md` | ADR-0023: Konta pocztowe innych dostawców (IMAP/SMTP) | zespół (git) | tak |
| `0024-assistant-model-proxy.md` | ADR-0024: Uwierzytelnianie asystenta i treść poczty jako dane (proxy modeli zastąpione przez ADR-0073) | zespół (git) | tak |
| `0025-administrator-panel-rbac.md` | ADR-0025: Panel administratora — role portalu i wykonywanie operacji | zespół (git) | tak |
| `0026-wdrozenie-compose.md` | ADR-0026: Wdrożenie jednohostowe w Docker Compose | zespół (git) | tak |
| `0027-observability.md` | ADR-0027: Obserwowalność — metryki, logi i ślady | zespół (git) | tak |
| `0028-mail-retention.md` | ADR-0028: Retencja poczty organizacji | zespół (git) | tak |
| `0029-quarantine.md` | ADR-0029: Kwarantanna z podglądem nagłówków | zespół (git) | tak |
| `0030-shared-mailboxes.md` | ADR-0030: Skrzynki współdzielone organizacji | zespół (git) | tak |
| `0031-konta-nexus-home.md` | ADR-0031: Konta Nexus Home zamiast Nexus Accounts | zespół (git) | tak |
| `0032-jeden-adres-i-serwer-poczty-hosta.md` | ADR-0032: Jeden adres poczty i serwer poczty hosta danaco-nexus | zespół (git) | tak |
| `0033-antyspam.md` | ADR-0033: Antyspam: ustawienia domyślne Stalwarta, greylisting wyłączony | zespół (git) | tak |
| `0034-bez-helm-terraform-i-kopii.md` | ADR-0034: Bez Helm, Terraform i kopii zapasowych produkcji | zespół (git) | tak |
| `0035-mta-sts-and-customer-domain-autoconfiguration.md` | ADR-0035: MTA-STS i autokonfiguracja klientów dla domen klientów | zespół (git) | tak |
| `0036-host-plan-from-one-generator.md` | ADR-0036: Plan serwera poczty hosta z jednego generatora, dwa etapy | zespół (git) | tak |
| `0037-legal-hold-server-permissions.md` | ADR-0037: Legal hold egzekwowany uprawnieniami serwera poczty | zespół (git) | tak |
| `0038-local-check-instead-of-ci.md` | ADR-0038: Kontrola lokalna wydań zamiast CI | zespół (git) | tak |
| `0039-dmarc-and-tls-rpt-reports.md` | ADR-0039: Raporty zbiorcze DMARC i TLS-RPT | zespół (git) | tak |
| `0040-nexus-home-sign-out.md` | ADR-0040: Wylogowanie z Nexus Home (back-channel logout) | zespół (git) | tak |
| `0041-mailbox-export.md` | ADR-0041: Eksport skrzynki w formacie mboxrd | zespół (git) | tak |
| `0042-limit-skrzynek-na-przegladarke.md` | ADR-0042: Limit zakładania skrzynek na przeglądarkę (urządzenie) | zespół (git) | tak |
| `0043-organization-and-mailbox-sending-limits.md` | ADR-0043: Limity wysyłki organizacji i skrzynek | zespół (git) | tak |
| `0050-html-editor-tiptap.md` | ADR-0050: Edytor HTML wiadomości: TipTap | zespół (git) | tak |
| `0051-user-data-in-mailbox.md` | ADR-0051: Dane użytkownika webmaila przechowywane w skrzynce | zespół (git) | tak |
| `0052-offline-work.md` | ADR-0052: Praca offline webmaila: replika, kolejka wychodząca, service worker | zespół (git) | tak |
| `0053-sieve-rules-v2-and-autoresponder.md` | ADR-0053: Reguły Sieve z wieloma warunkami i autoresponder wewnętrzny/zewnętrzny | zespół (git) | tak |
| `0054-jmap-sharing-delegations.md` | ADR-0054: Delegacje skrzynki przez JMAP Sharing i wysyłanie w imieniu właściciela | zespół (git) | tak |
| `0055-message-printing-without-scripts.md` | ADR-0055: Druk wiadomości bez skryptów w treści | zespół (git) | tak |
| `0060-notes-as-html-messages.md` | ADR-0060: Notatki jako wiadomości HTML w folderze Notes | zespół (git) | tak |
| `0061-strony-rezerwacji-w-bff.md` | ADR-0061: Strony rezerwacji terminów obsługiwane przez BFF | zespół (git) | tak |
| `0062-collection-replica-and-incremental-sync.md` | ADR-0062: Replika kolekcji i synchronizacja przyrostowa modułów | zespół (git) | tak |
| `0063-people-directory-via-jmap-principals.md` | ADR-0063: Katalog osób, sale i dostępność przez JMAP Principals | zespół (git) | tak |
| `0070-external-accounts-in-control-plane.md` | ADR-0070: Konta zewnętrzne obsługuje serwer, w tym webmail | zespół (git) | tak |
| `0071-nexus-assistant-as-assistant-provider.md` | ADR-0071 (zastąpiony przez ADR-0073): Asystent korzysta z asystenta Nexusa, proxy modeli zostaje dla trybu lokalnego | zespół (git) | tak |
| `0072-assistant-local-mode-and-assistant-tasks.md` | ADR-0072 (tryb lokalny zastąpiony przez ADR-0073): zadania kalendarza i produktywności | zespół (git) | tak |
| `0073-assistant-only-through-nexus-assistant.md` | ADR-0073: Asystent wyłącznie przez asystenta Nexusa, bez nazwy „Copilot” (decyzja właściciela 11.10.2026) | zespół (git) | tak |
| `0074-push-notification-broker.md` | ADR-0074: Broker powiadomień push w płaszczyźnie sterowania (JMAP push, FCM, APNs, bez treści) | zespół (git) | tak |
| `0075-katalogi-tekstow-aplikacji.md` | ADR-0075 (zastąpiona przez ADR-0088): Katalogi tekstów — własne w web i panelach, wspólny pakiet `@nexus-mail/i18n` w aplikacjach natywnych | zespół (git) | tak |
| `0076-booking-page-grant.md` | ADR-0076: Poświadczenie stron rezerwacji niezależne od sesji właściciela (zmienia ADR-0061) | zespół (git) | tak |
| `0077-image-and-calendar-proxy.md` | ADR-0077: Proxy obrazów zdalnych i kalendarzy publikowanych dla klientów natywnych | zespół (git) | tak |
| `0078-openpgp-key-directory.md` | ADR-0078: Katalog kluczy OpenPGP (Web Key Directory) w płaszczyźnie sterowania | zespół (git) | tak |
| `0079-desktop-update-route.md` | ADR-0079: Trasa aktualizacji aplikacji desktop | zespół (git) | tak |
| `0080-deviations-from-assignment-structure.md` | ADR-0080: Odstępstwa od struktury zlecenia: jedno repozytorium i serwer Caddy | zespół (git) | tak |
| `0081-request-rate-limits-and-client-address.md` | ADR-0081: Limity tempa żądań i prawdziwy adres klienta za serwerem Caddy | zespół (git) | tak |
| `0082-mail-encryption-at-person-request.md` | ADR-0082: Szyfrowanie poczty w spoczynku kluczem osoby (opcja Stalwarta) | zespół (git) | tak |
| `0083-dane-and-outbound-tls-strategy.md` | ADR-0083: Rekord DANE hosta poczty i strategia TLS przy wysyłce | zespół (git) | tak |
| `0084-desktop-html-editor-and-sending-queue.md` | ADR-0084: Edytor HTML i kolejka wysyłania w oknie wiadomości desktopu | zespół (git) | tak |
| `0085-assistant-in-native-clients.md` | ADR-0085: Asystent w klientach natywnych — wspólna sesja, wspólny gospodarz zadań | zespół (git) | tak |
| `0086-server-proxy-in-native-clients.md` | ADR-0086: Klienci natywni czytają obrazy zdalne i kalendarze z adresu przez proxy serwera | zespół (git) | tak |
| `0087-shared-module-logic-in-client-core.md` | ADR-0087: Wspólna logika modułów w client-core; webmail zależy od client-core | zespół (git) | tak |
| `0088-shared-panel-text-logic.md` | ADR-0088: Wspólna logika tekstów w Account Center i panelu administratora | zespół (git) | tak |
| `0089-znak-nexus-mail-wybor.md` | ADR-0089: Znak Nexus Mail — „Wysyłka” w palecie „Głębia” (przyjęta, następca ADR-0013) | zespół (git) | tak |
| `0090-irreversible-operation-confirmations.md` | ADR-0090: Potwierdzenia operacji nieodwracalnych w oknie systemu projektowego | zespół (git) | tak |
| `0091-brand-assets-in-web-apps.md` | ADR-0091: Zasoby znaku w Account Center i panelu administratora | zespół (git) | tak |
| `0092-valkey-password-and-digest-pinned-images.md` | ADR-0092: Hasło Valkey z pliku sekretu i obrazy przypięte do skrótu | zespół (git) | tak |
| `0093-mail-server-security-log.md` | ADR-0093: Dziennik bezpieczeństwa serwera poczty (zmienia ADR-0019) | zespół (git) | tak |
| `0094-captcha-on-mailbox-creation.md` | ADR-0094: Captcha (Turnstile) przy zakładaniu skrzynek | zespół (git) | tak |
| `0095-scans-in-release-check.md` | ADR-0095: Skany bezpieczeństwa w kontroli wydań za przełącznikiem | zespół (git) | tak |
| `0096-message-encryption-in-clients.md` | ADR-0096: Szyfrowanie wiadomości w klientach (OpenPGP i S/MIME) przez client-core; licencja openpgp | zespół (git) | tak |
| `0097-private-key-protection-in-clients.md` | ADR-0097: Ochrona kluczy prywatnych w klientach — hasło, klucz urządzenia, wymuszona kopia | zespół (git) | tak |
| `0098-correspondent-keys-and-wkd-directory.md` | ADR-0098: Klucze rozmówców — Autocrypt, WKD i publikacja własnego klucza | zespół (git) | tak |
| `0099-local-data-protection-in-clients.md` | ADR-0099: Ochrona danych lokalnych — kopia zapieczętowana at rest, CSP i uprawnienia desktopu | zespół (git) | tak |
| `0100-home-creates-personal-mailbox.md` | ADR-0100: Skrzynkę osobistą zakłada Nexus Home (trasa usługowa), bez samoobsługi | zespół (git) | tak |
| `0101-mail-without-plan-limits.md` | ADR-0101: Poczta bez limitów zależnych od planu — granica zabezpieczeń | zespół (git) | tak |
| `0102-home-account-removal.md` | ADR-0102: Usunięcie konta Home — natychmiastowe usunięcie danych Nexus Mail | zespół (git) | tak |
| `0103-data-above-free-plan.md` | ADR-0103: Dane ponad plan bezpłatny — poczta zostaje | zespół (git) | tak |
| `0104-captcha-and-mailbox-self-service-withdrawal.md` | ADR-0104: Wycofanie captchy i samoobsługowego zakładania skrzynek (zastępuje ADR-0094) | zespół (git) | tak |
| `0105-account-center-without-mailbox-creation.md` | ADR-0105: Account Center nie zakłada skrzynki — konto Nexus Home jest skrzynką | zespół (git) | tak |
| `0106-administrator-panel-personal-accounts-management-only.md` | ADR-0106: Panel administratora — konta osobiste tylko wyszukiwane i zarządzane | zespół (git) | tak |
| `0107-panels-without-sending-receiving-and-quota-limits.md` | ADR-0107: Panele bez limitów wysyłki, odbioru i przydziału zależnych od planu | zespół (git) | tak |
| `0108-account-registration-from-mail-app.md` | ADR-0108: Rejestracja konta z aplikacji Mail to rejestracja w Nexus Home | zespół (git) | tak |
| `0109-mail-without-limits-in-clients.md` | ADR-0109: Poczta bez limitów w klientach | zespół (git) | tak |
| `0110-legal-hold-on-account-removal.md` | ADR-0110: Blokada prawna przy usunięciu konta — zostaje tylko skrzynka pod blokadą | zespół (git) | tak |
| `0111-mail-server-plan-against-release-schema.md` | ADR-0111: Plan serwera poczty i klient zarządzania sprawdzone ze schematem Stalwarta 0.16.24 | zespół (git) | tak |
| `0112-mail-assistant-with-full-record.md` | ADR-0112: Asystent poczty zapisuje rozmowy jak asystent w Nexusie (bez incognito i kasowania); zmienia ADR-0071 i ADR-0073 | zespół (git) | tak |
| `0120-phone-parity-with-webmail.md` | ADR-0120: Parytet telefonu z webmailem — okno wiadomości, źródło i druk, przesył fragmentami, pasek połączenia | zespół (git) | tak |
| `0121-account-settings-in-native-clients.md` | ADR-0121: Ustawienia konta działają tak samo w desktopie i telefonie jak w webmailu | zespół (git) | tak |
| `0130-approved-mark-direction-only.md` | ADR-0130: W aplikacjach tylko zatwierdzony kierunek znaku — bez kierunku zapasowego | zespół (git) | tak |
| `0131-security-log-in-administrator-panel.md` | ADR-0131: Dziennik bezpieczeństwa serwera poczty w panelu administratora | zespół (git) | tak |
| `0132-panel-pages-from-design-system-components.md` | ADR-0132: Strony paneli składane z komponentów systemu projektowego | zespół (git) | tak |

## Sprzątanie

Decyzji się nie usuwa: decyzję zastąpioną oznacza się w treści i dopisuje nową.
