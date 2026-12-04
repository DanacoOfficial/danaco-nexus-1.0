<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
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
| `0002-protokoly-klientow-jmap.md` | ADR-0002. Protokoły klientów: JMAP dla klientów Nexus, CalDAV/CardDAV/IMAP/POP3 dla zewnętrznych | zespół (git) | tak |
| `0003-reguly-sieve.md` | ADR-0003. Reguły poczty: Sieve wykonywany na serwerze | zespół (git) | tak |
| `0004-opozniona-wysylka.md` | ADR-0004. Opóźniona wysyłka i cofnięcie wysłania w kolejce serwera | zespół (git) | tak |
| `0005-desktop-tauri.md` | ADR-0005. Aplikacja desktop: Tauri 2 | zespół (git) | tak |
| `0006-mobile-react-native.md` | ADR-0006. Aplikacja mobilna: React Native (Expo) | zespół (git) | tak |
| `0007-monorepo-web.md` | ADR-0007. Webmail i portale: Next.js w monorepo pnpm | zespół (git) | tak |
| `0008-nexus-accounts-oidc.md` | ADR-0008. Nexus Accounts: `nexus-mail-accounts` jako dostawca OIDC ekosystemu | zespół (git) | tak |
| `0009-design-system.md` | ADR-0009. Nexus Mail Design System jako rozszerzenie tokenów Danaco Nexus | zespół (git) | tak |
| `0010-wielokontowosc.md` | ADR-0010. Konta zewnętrzne: usługa serwerowa `connector`, Graph dla Exchange Online | zespół (git) | tak |
| `0011-szyfrowanie.md` | ADR-0011. Szyfrowanie at rest i end-to-end | zespół (git) | tak |
| `0012-nazwa-asystenta.md` | ADR-0012. Nazwa asystenta — identyfikator techniczny `assistant` (nazwa „Copilot” zastąpiona przez ADR-0073) | zespół (git) | tak |
| `0013-logo.md` | ADR-0013: Logotyp Nexus Mail (zastąpiony przez ADR-0089) | zespół (git) | tak |
| `0014-tokeny.md` | ADR-0014: Budowa tokenów design systemu | zespół (git) | tak |
| `0015-notatki.md` | ADR-0015. Notatki: JMAP FileNode w katalogu „Notes” (zastąpiony przez ADR-0060) | zespół (git) | tak |
| `0016-kontenery-docker.md` | ADR-0016. Kontenery: Docker Engine na hoście z danymi na `/danaco`; porty tylko na 127.0.0.1 | zespół (git) | tak |
| `0017-kontrakty-api.md` | ADR-0017. Kontrakty API: OpenAPI 3.1 generowane z NestJS, klienci generowani | zespół (git) | tak |
| `0018-testy.md` | ADR-0018. Narzędzia testowe i próg pokrycia | zespół (git) | tak |
| `0019-slad-wiadomosci-i-organizacje.md` | ADR-0019. Śledzenie wiadomości, organizacje i audyt bez funkcji Enterprise Stalwarta | zespół (git) | tak |
| `0020-renderowanie-html.md` | ADR-0020. Renderowanie treści HTML wiadomości | zespół (git) | tak |
| `0021-uwierzytelnianie-klientow-web.md` | ADR-0021. Uwierzytelnianie aplikacji web: BFF z proxy JMAP | zespół (git) | tak |
| `0022-samoobsluga-skrzynek.md` | ADR-0022: Samoobsługowe zakładanie skrzynek (Account Center) | zespół (git) | tak |
| `0023-konta-zewnetrzne.md` | ADR-0023: Konta pocztowe innych dostawców (IMAP/SMTP) | zespół (git) | tak |
| `0024-proxy-modeli-asystenta.md` | ADR-0024: Uwierzytelnianie asystenta i treść poczty jako dane (proxy modeli zastąpione przez ADR-0073) | zespół (git) | tak |
| `0025-panel-administratora-rbac.md` | ADR-0025: Panel administratora — role portalu i wykonywanie operacji | zespół (git) | tak |
| `0026-wdrozenie-compose.md` | ADR-0026: Wdrożenie jednohostowe w Docker Compose | zespół (git) | tak |
| `0027-obserwowalnosc.md` | ADR-0027: Obserwowalność — metryki, logi i ślady | zespół (git) | tak |
| `0028-retencja-poczty.md` | ADR-0028: Retencja poczty organizacji | zespół (git) | tak |
| `0029-kwarantanna.md` | ADR-0029: Kwarantanna z podglądem nagłówków | zespół (git) | tak |
| `0030-skrzynki-wspoldzielone.md` | ADR-0030: Skrzynki współdzielone organizacji | zespół (git) | tak |
| `0031-konta-nexus-home.md` | ADR-0031: Konta Nexus Home zamiast Nexus Accounts | zespół (git) | tak |
| `0032-jeden-adres-i-serwer-poczty-hosta.md` | ADR-0032: Jeden adres poczty i serwer poczty hosta danaco-nexus | zespół (git) | tak |
| `0033-antyspam.md` | ADR-0033: Antyspam: ustawienia domyślne Stalwarta, greylisting wyłączony | zespół (git) | tak |
| `0034-bez-helm-terraform-i-kopii.md` | ADR-0034: Bez Helm, Terraform i kopii zapasowych produkcji | zespół (git) | tak |
| `0035-mta-sts-i-autokonfiguracja-domen-klientow.md` | ADR-0035: MTA-STS i autokonfiguracja klientów dla domen klientów | zespół (git) | tak |
| `0036-plan-hosta-z-jednego-generatora.md` | ADR-0036: Plan serwera poczty hosta z jednego generatora, dwa etapy | zespół (git) | tak |
| `0037-legal-hold-uprawnienia-serwera.md` | ADR-0037: Legal hold egzekwowany uprawnieniami serwera poczty | zespół (git) | tak |
| `0038-kontrola-lokalna-zamiast-ci.md` | ADR-0038: Kontrola lokalna wydań zamiast CI | zespół (git) | tak |
| `0039-raporty-dmarc-i-tls-rpt.md` | ADR-0039: Raporty zbiorcze DMARC i TLS-RPT | zespół (git) | tak |
| `0040-wylogowanie-z-nexus-home.md` | ADR-0040: Wylogowanie z Nexus Home (back-channel logout) | zespół (git) | tak |
| `0041-eksport-skrzynki.md` | ADR-0041: Eksport skrzynki w formacie mboxrd | zespół (git) | tak |
| `0042-limit-skrzynek-na-przegladarke.md` | ADR-0042: Limit zakładania skrzynek na przeglądarkę (urządzenie) | zespół (git) | tak |
| `0043-limity-wysylki-organizacji-i-skrzynek.md` | ADR-0043: Limity wysyłki organizacji i skrzynek | zespół (git) | tak |
| `0050-edytor-html-tiptap.md` | ADR-0050: Edytor HTML wiadomości: TipTap | zespół (git) | tak |
| `0051-dane-uzytkownika-w-skrzynce.md` | ADR-0051: Dane użytkownika webmaila przechowywane w skrzynce | zespół (git) | tak |
| `0052-praca-offline.md` | ADR-0052: Praca offline webmaila: replika, kolejka wychodząca, service worker | zespół (git) | tak |
| `0053-reguly-sieve-v2-i-autoresponder.md` | ADR-0053: Reguły Sieve z wieloma warunkami i autoresponder wewnętrzny/zewnętrzny | zespół (git) | tak |
| `0054-delegacje-jmap-sharing.md` | ADR-0054: Delegacje skrzynki przez JMAP Sharing i wysyłanie w imieniu właściciela | zespół (git) | tak |
| `0055-druk-wiadomosci-bez-skryptow-w-tresci.md` | ADR-0055: Druk wiadomości bez skryptów w treści | zespół (git) | tak |
| `0060-notatki-jako-wiadomosci-html.md` | ADR-0060: Notatki jako wiadomości HTML w folderze Notes | zespół (git) | tak |
| `0061-strony-rezerwacji-w-bff.md` | ADR-0061: Strony rezerwacji terminów obsługiwane przez BFF | zespół (git) | tak |
| `0062-replika-kolekcji-i-synchronizacja-przyrostowa.md` | ADR-0062: Replika kolekcji i synchronizacja przyrostowa modułów | zespół (git) | tak |
| `0063-katalog-osob-przez-jmap-principals.md` | ADR-0063: Katalog osób, sale i dostępność przez JMAP Principals | zespół (git) | tak |
| `0070-konta-zewnetrzne-w-plaszczyznie-sterowania.md` | ADR-0070: Konta zewnętrzne obsługuje serwer, w tym webmail | zespół (git) | tak |
| `0071-asystent-nexusa-jako-dostawca-asystenta.md` | ADR-0071 (zastąpiony przez ADR-0073): Asystent korzysta z asystenta Nexusa, proxy modeli zostaje dla trybu lokalnego | zespół (git) | tak |
| `0072-tryb-lokalny-asystenta-i-zadania-asystenta.md` | ADR-0072 (tryb lokalny zastąpiony przez ADR-0073): zadania kalendarza i produktywności | zespół (git) | tak |
| `0073-asystent-wylacznie-przez-asystenta-nexusa.md` | ADR-0073: Asystent wyłącznie przez asystenta Nexusa, bez nazwy „Copilot” (decyzja właściciela 11.10.2026) | zespół (git) | tak |
| `0074-broker-powiadomien-push.md` | ADR-0074: Broker powiadomień push w płaszczyźnie sterowania (JMAP push, FCM, APNs, bez treści) | zespół (git) | tak |
| `0075-katalogi-tekstow-aplikacji.md` | ADR-0075 (zastąpiona przez ADR-0088): Katalogi tekstów — własne w web i panelach, wspólny pakiet `@nexus-mail/i18n` w aplikacjach natywnych | zespół (git) | tak |
| `0076-poswiadczenie-stron-rezerwacji.md` | ADR-0076: Poświadczenie stron rezerwacji niezależne od sesji właściciela (zmienia ADR-0061) | zespół (git) | tak |
| `0077-proxy-obrazow-i-kalendarzy.md` | ADR-0077: Proxy obrazów zdalnych i kalendarzy publikowanych dla klientów natywnych | zespół (git) | tak |
| `0078-katalog-kluczy-openpgp.md` | ADR-0078: Katalog kluczy OpenPGP (Web Key Directory) w płaszczyźnie sterowania | zespół (git) | tak |
| `0079-trasa-aktualizacji-desktopu.md` | ADR-0079: Trasa aktualizacji aplikacji desktop | zespół (git) | tak |
| `0080-odstepstwa-od-struktury-zlecenia.md` | ADR-0080: Odstępstwa od struktury zlecenia: jedno repozytorium i serwer Caddy | zespół (git) | tak |
| `0081-limity-tempa-zadan-i-adres-klienta.md` | ADR-0081: Limity tempa żądań i prawdziwy adres klienta za serwerem Caddy | zespół (git) | tak |
| `0082-szyfrowanie-poczty-na-zyczenie-osoby.md` | ADR-0082: Szyfrowanie poczty w spoczynku kluczem osoby (opcja Stalwarta) | zespół (git) | tak |
| `0083-dane-i-strategia-tls-wysylki.md` | ADR-0083: Rekord DANE hosta poczty i strategia TLS przy wysyłce | zespół (git) | tak |
| `0084-edytor-html-i-kolejka-wysylania-w-desktopie.md` | ADR-0084: Edytor HTML i kolejka wysyłania w oknie wiadomości desktopu | zespół (git) | tak |
| `0085-asystent-w-klientach-natywnych.md` | ADR-0085: Asystent w klientach natywnych — wspólna sesja, wspólny gospodarz zadań | zespół (git) | tak |
| `0086-proxy-serwera-w-klientach-natywnych.md` | ADR-0086: Klienci natywni czytają obrazy zdalne i kalendarze z adresu przez proxy serwera | zespół (git) | tak |
| `0087-wspolna-logika-modulow-w-client-core.md` | ADR-0087: Wspólna logika modułów w client-core; webmail zależy od client-core | zespół (git) | tak |
| `0088-wspolna-logika-tekstow-paneli.md` | ADR-0088: Wspólna logika tekstów w Account Center i panelu administratora | zespół (git) | tak |
| `0089-znak-nexus-mail-wybor.md` | ADR-0089: Znak Nexus Mail — „Wysyłka” w palecie „Głębia” (przyjęta, następca ADR-0013) | zespół (git) | tak |
| `0090-potwierdzenia-operacji-nieodwracalnych.md` | ADR-0090: Potwierdzenia operacji nieodwracalnych w oknie systemu projektowego | zespół (git) | tak |
| `0091-zasoby-znaku-w-aplikacjach-web.md` | ADR-0091: Zasoby znaku w Account Center i panelu administratora | zespół (git) | tak |
| `0092-haslo-valkey-i-obrazy-po-skrocie.md` | ADR-0092: Hasło Valkey z pliku sekretu i obrazy przypięte do skrótu | zespół (git) | tak |
| `0093-dziennik-bezpieczenstwa-serwera-poczty.md` | ADR-0093: Dziennik bezpieczeństwa serwera poczty (zmienia ADR-0019) | zespół (git) | tak |
| `0094-captcha-przy-zakladaniu-skrzynek.md` | ADR-0094: Captcha (Turnstile) przy zakładaniu skrzynek | zespół (git) | tak |
| `0095-skany-w-kontroli-wydan.md` | ADR-0095: Skany bezpieczeństwa w kontroli wydań za przełącznikiem | zespół (git) | tak |
| `0096-szyfrowanie-wiadomosci-w-klientach.md` | ADR-0096: Szyfrowanie wiadomości w klientach (OpenPGP i S/MIME) przez client-core; licencja openpgp | zespół (git) | tak |
| `0097-ochrona-kluczy-prywatnych-w-klientach.md` | ADR-0097: Ochrona kluczy prywatnych w klientach — hasło, klucz urządzenia, wymuszona kopia | zespół (git) | tak |
| `0098-klucze-rozmowcow-i-katalog-wkd.md` | ADR-0098: Klucze rozmówców — Autocrypt, WKD i publikacja własnego klucza | zespół (git) | tak |
| `0099-ochrona-danych-lokalnych-w-klientach.md` | ADR-0099: Ochrona danych lokalnych — kopia zapieczętowana at rest, CSP i uprawnienia desktopu | zespół (git) | tak |
| `0100-skrzynka-osobista-zaklada-home.md` | ADR-0100: Skrzynkę osobistą zakłada Nexus Home (trasa usługowa), bez samoobsługi | zespół (git) | tak |
| `0101-poczta-bez-limitow-planu.md` | ADR-0101: Poczta bez limitów zależnych od planu — granica zabezpieczeń | zespół (git) | tak |
| `0102-usuniecie-konta-home.md` | ADR-0102: Usunięcie konta Home — natychmiastowe usunięcie danych Nexus Mail | zespół (git) | tak |
| `0103-dane-ponad-plan-bezplatny.md` | ADR-0103: Dane ponad plan bezpłatny — poczta zostaje | zespół (git) | tak |
| `0104-wycofanie-captchy-i-samoobslugi-skrzynek.md` | ADR-0104: Wycofanie captchy i samoobsługowego zakładania skrzynek (zastępuje ADR-0094) | zespół (git) | tak |
| `0105-account-center-bez-zakladania-skrzynki.md` | ADR-0105: Account Center nie zakłada skrzynki — konto Nexus Home jest skrzynką | zespół (git) | tak |
| `0106-panel-administratora-konta-osobiste-tylko-zarzadzanie.md` | ADR-0106: Panel administratora — konta osobiste tylko wyszukiwane i zarządzane | zespół (git) | tak |
| `0107-panele-bez-limitow-wysylki-odbioru-i-przydzialu.md` | ADR-0107: Panele bez limitów wysyłki, odbioru i przydziału zależnych od planu | zespół (git) | tak |
| `0108-rejestracja-konta-z-aplikacji-mail.md` | ADR-0108: Rejestracja konta z aplikacji Mail to rejestracja w Nexus Home | zespół (git) | tak |
| `0109-poczta-bez-limitow-w-klientach.md` | ADR-0109: Poczta bez limitów w klientach | zespół (git) | tak |
| `0110-blokada-prawna-przy-usunieciu-konta.md` | ADR-0110: Blokada prawna przy usunięciu konta — zostaje tylko skrzynka pod blokadą | zespół (git) | tak |
| `0111-plan-serwera-poczty-wobec-schematu-wydania.md` | ADR-0111: Plan serwera poczty i klient zarządzania sprawdzone ze schematem Stalwarta 0.16.24 | zespół (git) | tak |
| `0112-asystent-poczty-z-pelnym-zapisem.md` | ADR-0112: Asystent poczty zapisuje rozmowy jak asystent w Nexusie (bez incognito i kasowania); zmienia ADR-0071 i ADR-0073 | zespół (git) | tak |
| `0120-parytet-telefonu-z-webmailem.md` | ADR-0120: Parytet telefonu z webmailem — okno wiadomości, źródło i druk, przesył fragmentami, pasek połączenia | zespół (git) | tak |
| `0121-ustawienia-konta-w-klientach-natywnych.md` | ADR-0121: Ustawienia konta działają tak samo w desktopie i telefonie jak w webmailu | zespół (git) | tak |
| `0130-tylko-zatwierdzony-kierunek-znaku.md` | ADR-0130: W aplikacjach tylko zatwierdzony kierunek znaku — bez kierunku zapasowego | zespół (git) | tak |
| `0131-dziennik-bezpieczenstwa-w-panelu-administratora.md` | ADR-0131: Dziennik bezpieczeństwa serwera poczty w panelu administratora | zespół (git) | tak |
| `0132-strony-paneli-z-komponentow-systemu.md` | ADR-0132: Strony paneli składane z komponentów systemu projektowego | zespół (git) | tak |

## Sprzątanie

Decyzji się nie usuwa: decyzję zastąpioną oznacza się w treści i dopisuje nową.
