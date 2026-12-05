<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-one/decisions.md -->
<!-- Responsibility:   Documents decisions.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus One — Rejestr decyzji

| | |
|---|---|
| **Produkt** | Nexus One |
| **Rodzaj** | Przeglądarka internetowa z asystentem Nexus |
| **Opis** | Nexus One jest przeglądarką opartą na Chromium (nakładka łatek i własny kod) z kontem Nexus Home, asystentem Nexus, plikami w chmurze Nexus, synchronizacją danych i własnym systemem projektowym. |
| **Producent** | Danaco Holding Group Sp. z o.o. |
| **Twórca** | Danaco Holding Group Sp. z o.o. (Dariusz Naharnowicz) |
| **Wersja** | 1.0 |
| **Status** | Deweloperski |
| **Data** | 2026-11-15 |

**Informacje szczegółowe dokumentu:**

| | |
|---|---|
| **Tytuł** | Rejestr decyzji |
| **Klasa dokumentu** | Nawigacja |
| **Odbiorcy** | właściciel produktu · deweloper · architekt |
| **Przeznaczenie** | Wykazuje decyzje architektoniczne i produktowe Nexus One zapisane w katalogu `docs/adr/`, z krótkim stanem każdej. |
| **Zakres** | 75 decyzji z katalogu `docs/adr/`, ich stan i jednozdaniowe streszczenie; decyzje Danaco Official z 15.11.2026 dotyczące Nexus One, zapisane w planie wykonawczym Danaco Nexus 1.0 |
| **Poza zakresem** | treść decyzji — dokumenty w katalogu `docs/adr/`; wymagania — [Wymagania produktu](../../architecture/nexus-one/architecture/prd.md) |
| **Dokument nadrzędny** | [Dokumentacja Nexus One](../../architecture/nexus-one/README.md) |
| **Dokumenty powiązane** | [Decyzje (katalog)](README.md) · [Wymagania produktu](../../architecture/nexus-one/architecture/prd.md) · [Stan weryfikacji](../../architecture/nexus-one/validation/gates.md) |
| **Źródła normatywne** | metryki dokumentów w `docs/adr/` |
| **Zasada nadrzędna** | Pełny stan decyzji opisuje dokument decyzji; ten rejestr tylko do niego odsyła. |

---

## Spis treści

1. [Sposób czytania](#1-sposób-czytania)
2. [Wykaz decyzji](#2-wykaz-decyzji)
3. [Decyzje z planu wykonawczego Danaco Nexus 1.0](#3-decyzje-z-planu-wykonawczego-danaco-nexus-10)

---

## 1. Sposób czytania

Każda decyzja jest osobnym dokumentem w katalogu `docs/adr/`; numer w nazwie pliku porządkuje kolejność powstania i nie jest identyfikatorem do przywoływania w tekście (w tekście odsyła się nazwą decyzji
z odsyłaczem). Stany: „Przyjęta” (obowiązuje), „Przyjęta w części” (część zastąpiona późniejszą decyzją), „Proponowana” (czeka na właściciela), „Zastąpiona” (obowiązuje inna decyzja).

---

## 2. Wykaz decyzji

| Decyzja | Stan | Streszczenie |
|---|---|---|
| [Model nakładki na Chromium](0001-chromium-overlay-model.md) | Przyjęta | Ustala sposób utrzymywania zmian Nexus One względem drzewa Chromium: nakładka łatek, nadpisań i własnego kodu na przypiętą wersję. |
| [Interfejs przeglądarki: rama w Views, strony w WebUI](0002-browser-ui-views-and-webui-lit.md) | Przyjęta | Ustala technologię każdej warstwy interfejsu przeglądarki: rama natywna w Views, strony wewnętrzne w WebUI z Lit i Mojo. |
| [Brak Electrona](0003-no-electron.md) | Przyjęta | Rozstrzyga, że żaden komponent Nexus One nie używa Electrona, i wskazuje odpowiedniki w drzewie Chromium. |
| [Portale webowe w React i Tailwind (zastąpione)](0004-web-portals-react-tailwind.md) | Zastąpiona | Zachowuje pierwotną decyzję o portalach webowych Nexus One i wskazuje, które decyzje ją zastąpiły. |
| [Serwer protokołu Chromium Sync z szyfrowaniem end-to-end](0005-sync-protocol-server.md) | Przyjęta | Ustala, że synchronizację przeglądarki obsługuje serwer protokołu Chromium Sync, a dane wrażliwe są szyfrowane po stronie klienta. |
| [Warstwa serwerowa: NestJS, PostgreSQL, Valkey](0006-backend-nestjs-postgres-redis.md) | Przyjęta w części | Ustala technologie warstwy serwerowej Nexus One (konto Gaia i Sync) oraz zasadę bezstanowych procesów. |
| [Nexus Updater: Omaha 4 i repozytoria pakietów](0007-updater.md) | Przyjęta | Ustala mechanizm aktualizacji przeglądarki na każdej platformie: aktualizator Chromium z serwerem Omaha 4 na Windows i macOS, repozytoria pakietów na Linuksie. |
| [Rozszerzenia Manifest V3 z Chrome Web Store](0008-extensions-mv3-cws.md) | Przyjęta | Ustala, że przeglądarka zachowuje pełną zgodność z rozszerzeniami Manifest V3 i instalację z Chrome Web Store. |
| [Identyfikatory techniczne asystenta](0009-assistant-naming.md) | Przyjęta w części | Ustala, że kod, interfejsy i nazwy techniczne używają identyfikatora `assistant`, a nazwa marketingowa asystenta występuje tylko w zasobach tekstowych. |
| [Brak kluczy Google API i usług Google](0010-no-google-services.md) | Przyjęta | Ustala, które usługi Google przeglądarka wyłącza lub zastępuje, i jakie połączenia z Google zostają. |
| [Schemat nexus:// dla stron wewnętrznych](0011-nexus-url-scheme.md) | Przyjęta | Ustala, że strony wewnętrzne pozostają pod schematem `chrome://`, a użytkownik widzi i wpisuje `nexus://`. |
| [Serwer Sync jako moduł konta w osobnym procesie](0012-sync-module-placement.md) | Przyjęta | Ustala miejsce serwera Sync w kodzie: moduł wspólnego projektu z fasadą konta, uruchamiany jako osobny proces. |
| [Własne typy synchronizacji (zastąpione)](0013-custom-sync-types.md) | Zastąpiona | Zachowuje pierwotny projekt własnych typów Sync dla kolekcji i przestrzeni roboczych i wskazuje decyzję, która go zastąpiła. |
| [Widevine i kodeki własnościowe wyłączone domyślnie](0014-proprietary-codecs-widevine.md) | Przyjęta | Ustala, że budowa domyślna nie zawiera kodeków własnościowych ani Widevine, i opisuje procedurę ich włączenia po uzyskaniu licencji. |
| [Tokeny dostępu i sesje fasady konta](0015-auth-tokens.md) | Przyjęta w części | Ustala rodzaje i czas życia tokenów wystawianych przez fasadę konta Nexus One oraz zasady podpisywania i unieważniania. |
| [Testy integracyjne na Testcontainers](0016-local-stack-without-containers.md) | Przyjęta | Ustala, że testy integracyjne usług uruchamiają PostgreSQL i Valkey wyłącznie przez Testcontainers. |
| [Kierunek znaku „Ciągła N” (zastąpiony)](0017-logo-direction.md) | Zastąpiona | Zachowuje pierwotny wybór kierunku znaku Nexus One i kryteria oceny, z których korzystały kolejne decyzje o znaku. |
| [Narzędzia warstwy klienckiej: TypeScript, Vitest, pnpm](0018-frontend-toolchain.md) | Przyjęta | Ustala kompilator, narzędzia testowe i menedżer pakietów dla kodu TypeScript w repozytorium. |
| [Uwierzytelnianie przeglądarki przez punkty zgodne z Gaia](0019-browser-authentication.md) | Przyjęta w części | Ustala, że przeglądarka loguje się przez punkty OAuth zgodne z formatem Gaia i wbudowaną konfigurację Gaia, dzięki czemu silnik Sync działa bez zmian. |
| [Znak w rodzinie Danaco Nexus: kierunek „Okno” (zastąpiony)](0020-logo-danaco-nexus-family.md) | Zastąpiona | Zachowuje decyzję o znaku Nexus One spójnym ze znakiem Danaco Nexus: wspólne cechy rodziny, cztery kierunki i ocenę. |
| [Szyfrowanie end-to-end w Sync: hasło synchronizacji dla danych wrażliwych](0021-sync-end-to-end-passphrase.md) | Przyjęta | Ustala, że dane wrażliwe synchronizują się wyłącznie jako szyfrogram wyprowadzony z hasła synchronizacji, którego serwer nie zna. |
| [Wspólny pakiet usług (zastąpiony)](0022-shared-service-kit.md) | Zastąpiona | Zachowuje pierwotną decyzję o współdzieleniu podstawy usług między repozytoriami i opisuje obecne użycie pakietu. |
| [Wspólny origin portali i tokeny usług (zastąpione)](0023-portal-origin-and-service-tokens.md) | Zastąpiona | Zachowuje pierwotną decyzję o wspólnym originie portali i wymianie tokenów usług oraz wskazuje, co ją zastąpiło. |
| [Szyfrowanie i skanowanie plików w usłudze Cloud (zastąpione)](0024-cloud-storage-encryption-and-scanning.md) | Zastąpiona | Zachowuje pierwotne decyzje projektowe usługi plików Nexus One: szyfrowanie segmentowe, wznawialne wysyłanie, skanowanie antywirusowe. |
| [Proxy modeli asystenta (zastąpione)](0025-assistant-gateway.md) | Zastąpiona | Zachowuje decyzje projektowe wycofanego proxy modeli asystenta jako materiał historyczny. |
| [Budowa stron WebUI i panel boczny](0026-webui-build-and-side-panel.md) | Przyjęta w części | Ustala sposób budowy stron WebUI Nexus (Lit, Vite, GRIT), kanał komunikacji z przeglądarką i użycie panelu bocznego upstream. |
| [Synchronizacja kolekcji przez typ PREFERENCES](0027-collections-sync-via-preferences.md) | Przyjęta | Ustala, że kolekcje i przestrzenie robocze synchronizują się jako preferencje profilu typu PREFERENCES, bez zmian serwera Sync. |
| [Rodzaje profili](0028-profile-kinds-and-family-filter.md) | Przyjęta w części | Ustala rodzaje profili przeglądarki (osobisty, służbowy, rodzinny) i wskazuje, skąd pochodzą ich ograniczenia. |
| [Serwer aktualizacji: Omaha 4 z CUP](0029-update-server.md) | Przyjęta | Ustala budowę serwera aktualizacji dla Nexus Updater: lekka usługa Node z podpisem odpowiedzi CUP. |
| [Strona nowej karty](0030-new-tab-page.md) | Przyjęta | Ustala, że nowa karta jest własną stroną WebUI Nexus zamiast strony upstream zależnej od usług Google. |
| [Strona powitalna i wybór rodzaju profilu](0031-welcome-page.md) | Przyjęta | Ustala stronę powitalną pierwszego uruchomienia: logowanie kontem Nexus i wybór rodzaju profilu, który zmienia wyłącznie profil osobisty. |
| [Zapis pobranych plików do Nexus Cloud](0032-save-downloads-to-cloud.md) | Przyjęta | Ustala sposób zapisu ukończonych pobrań i kopii ustawień profilu do plików Nexusa z panelu Cloud przeglądarki. |
| [Panel rodzica i dostarczanie filtra rodzinnego (zastąpione)](0033-family-parent-panel.md) | Zastąpiona | Zachowuje pierwotny projekt panelu rodzica i dostarczania filtra przez Sync oraz opisuje, co z niego zostało w kodzie. |
| [Przełączniki adresów usług Nexus w czasie uruchomienia](0034-service-endpoint-switches.md) | Przyjęta | Ustala przełączniki wiersza poleceń zmieniające adresy usług Nexus bez ponownej budowy przeglądarki. |
| [Dostęp paneli WebUI Nexus do sieci](0035-webui-network-access.md) | Przyjęta | Ustala, które strony WebUI Nexus mogą wysyłać żądania sieciowe do usług Nexus, i jak ogranicza je CSP. |
| [Polityki łańcucha dostaw pnpm](0036-pnpm-supply-chain-policies.md) | Przyjęta | Ustala jawne polityki instalacji zależności pnpm ograniczające ryzyko przejętego wydania pakietu. |
| [Edycja pliku przez link udostępnienia (zastąpiona)](0037-cloud-edit-share-links.md) | Zastąpiona | Zachowuje pierwotny projekt prawa edycji w linku udostępnienia pliku i opisuje, jak funkcję realizuje chmura Nexusa. |
| [Dostęp do modułów panelu bocznego z menu i klawiatury](0038-sidebar-module-access.md) | Przyjęta | Ustala menu i skróty klawiszowe otwierające moduły panelu bocznego Nexus. |
| [Budowa Windows na serwerze Linux i maszyna testowa Windows](0039-windows-cross-build-and-test-machine.md) | Przyjęta | Ustala sposób budowy przeglądarki dla Windows na serwerze Linux i maszynę testową do sprawdzania instalacji i uruchomienia. |
| [Decyzje właściciela z 30.09.2026: platformy, hosting, ochrona, klucze, Android](0040-owner-decisions.md) | Przyjęta | Zbiera sześć decyzji właściciela o platformach pierwszego wydania, hostingu usług, ochronie przed złośliwymi stronami, kluczach, Androidzie i kontach. |
| [Jedno konto z Danaco Nexus i usługi w domenie danaco-nexus.pl](0041-single-account-with-danaco-nexus.md) | Przyjęta | Ustala, że Nexus One używa jednego konta wspólnego z Danaco Nexus i plików z chmury Nexusa, a własnej usługi plików nie ma. |
| [Strona startowa z rozmową z Nexus i pasek narzędzi Nexus](0042-start-page-and-toolbar-design.md) | Przyjęta | Ustala układ nowej karty z rozmową z Nexus, pasek narzędzi i pasek modułów oraz znak Nexus One („Satelita” na gradiencie „Laguna”). |
| [Część pakietu połączonych aplikacji Nexus](0043-connected-nexus-suite.md) | Przyjęta | Ustala, że Nexus One jest klientem tych samych usług co pozostałe aplikacje Nexus: konta, asystenta i plików, a własne usługi zachowuje tylko tam, gdzie wymagają ich protokoły Chromium. |
| [Ochrona przed niebezpiecznymi stronami z otwartych list zagrożeń](0044-protection-open-threat-lists.md) | Przyjęta | Ustala ochronę przed niebezpiecznymi stronami opartą na otwartych listach zagrożeń scalanych przez serwer aktualizacji zamiast Google Safe Browsing. |
| [Logowanie przeglądarki kontem Nexus (OIDC) i dostęp stron do API Nexusa](0045-nexus-oidc-in-the-browser.md) | Przyjęta | Ustala klienta OIDC w przeglądarce, dostęp stron WebUI do API Nexusa bez CORS i wymianę tokenu dla Sync. |
| [Usługi na stagingu i production Danaco Nexus oraz jedno logowanie](0046-nexus-one2-staging-services.md) | Przyjęta | Ustala usługi Nexus One na serwerze Danaco Nexus (fasada konta, Sync, serwer aktualizacji z listą zagrożeń), adresy, klucze i jedno logowanie. |
| [Domknięcie luk z decyzji właściciela: edycja plików, kalendarz, apt, Google Safe Browsing](0047-closing-owner-gaps.md) | Przyjęta | Ustala cztery funkcje domykające luki wskazane przez właściciela: edycję plików w chmurze, kalendarz na nowej karcie, repozytoria pakietów i przełącznik Google Safe Browsing. |
| [Zasady profilu z konta Nexus jako zasady Chromium](0048-nexus-profile-policies.md) | Przyjęta | Ustala, że zasady profilu służbowego i rodzinnego pochodzą z konta Nexus i działają w przeglądarce jako zasady Chromium. |
| [„@nexus” w pasku adresu zamiast „@gemini”](0049-nexus-keyword-in-address-bar.md) | Przyjęta | Ustala, że słowo kluczowe pakietu startowego „@gemini” zastępuje „@nexus”, a pasek adresu proponuje zadanie pytania Nexusowi. |
| [Automatyczne aktualizacje na Windows](0050-windows-auto-update.md) | Proponowana | Ustala rejestrację przeglądarki w Nexus One Updater na Windows, instalator online, własne identyfikatory COM, pakiety CRX3 i sprawdzenie w maszynie testowej. |
| [Konta wyłącznie w Nexus Home](0051-accounts-only-in-nexus-home.md) | Przyjęta | Ustala, że konta, hasła, logowanie i dostęp do aplikacji prowadzi wyłącznie Nexus Home, a Nexus One zachowuje tylko fasadę Gaia, Sync i dane przeglądarki. |
| [Brak formatu AppImage](0052-no-appimage.md) | Przyjęta | Rozstrzyga, że pierwsze wydanie nie zawiera formatu AppImage, i wskazuje formaty pakietów Linuksa. |
| [Wzorzec wizualny stron WebUI, motywy na stronach i strona ostrzeżenia ochrony](0053-webui-visual-pattern.md) | Proponowana | Ustala wzorzec wizualny stron WebUI wyprowadzony z nowej karty, dostarczanie odmian ciemnych na strony i stronę ostrzeżenia ochrony jako stronę WebUI. |
| [Asystent w przeglądarce: modele wybiera Nexus, dokumenty jako pliki, plan z uprawnień](0054-assistant-models-documents-plan.md) | Przyjęta | Ustala, że przeglądarka nie wybiera modelu asystenta, że dokumenty trafiają do Nexusa jako pliki i że plan konta jest odczytywany z uprawnień. |
| [Kopia profilu: stan i warianty](0055-profile-backup-options.md) | Przyjęta | Opisuje stan kopii zapasowej profilu przeglądarki, rozważane warianty i przyjęte rozstrzygnięcie: kopia szyfrowana hasłem użytkownika z przywracaniem. |
| [Budowa, podpis i notaryzacja na macOS](0056-macos-build-and-signing.md) | Proponowana | Opisuje stan przygotowania wydania macOS, warianty budowy z rekomendacją i listę tego, czego nie sprawdzono. |
| [Platformy i formaty pierwszego wydania: Windows ARM64 i Linux arm64](0057-first-release-platforms.md) | Przyjęta | Ustala zakres pierwszego wydania (Windows x64 i Android) i opisuje stan przygotowania pozostałych platform, w tym architektur ARM, oraz stan już opublikowanych pakietów Linux. |
| [Procedura przejścia na nową wersję Chromium](0058-chromium-update-procedure.md) | Proponowana | Ustala procedurę przejścia na nową wersję Chromium i narzędzie `update-chromium.py` z trzema poleceniami: `check`, `conflicts` i `bump`. |
| [Rodziny i organizacje w Nexusie, zasady jako zasady Chromium](0059-families-and-organisations-in-nexus.md) | Przyjęta w części „dane starych rodzin w Sync zostają” | Ustala, że rodziny i organizacje prowadzi Nexus, a zasady dziecka i organizacji docierają do przeglądarki wyłącznie jako zasady Chromium. |
| [Kontrola czasu u dziecka](0060-child-screen-time-control.md) | Przyjęta w wariancie „okno godzin dostępu” | Ustala kontrolę czasu dziecka jako okno godzin dostępu w filtrze nawigacji przeglądarki i opisuje pole `access_windows` odpowiedzi `zasady-profilu`. |
| [Szablony zasad i instalator MSI dla administratorów IT](0061-enterprise-deployment-templates.md) | Przyjęta w zakresie kluczy i aktualizatora | Ustala szablony zasad (ADMX, ADML, rejestr, profil macOS, JSON Linuksa) generowane z katalogu zasad Nexusa oraz instalator MSI dla organizacji. |
| [Dostęp do Sync a plan płatny; pozostałości kont w Sync](0062-access-plan-and-leftover-account-tables.md) | Proponowana | Rozstrzyga, jak plan płatny wpływa na dostęp do Sync i co robić z punktami i tabelami pozostałymi po usunięciu portalu konta. |
| [Odbiorca wylogowania jednokrotnego (back-channel logout) w Sync](0063-backchannel-logout-receiver-in-sync.md) | Proponowana | Ustala punkt `POST /oauth2/backchannel-logout` w fasadzie konta, który kończy sesje Nexus One po wylogowaniu zgłoszonym przez Nexus Home. |
| [Natychmiastowe usunięcie konta Nexus One po usunięciu konta w Nexus Home](0070-immediate-account-erasure.md) | Przyjęta | Ustala, że usunięcie konta w Nexus Home kasuje w Nexus One konto ze wszystkimi danymi, w tym dziennikiem audytowym, natychmiast i bez wpisu o samym usunięciu. |
| [Brak opłaty subskrypcji a dane Sync](0071-lapse-of-payment-and-sync-data.md) | Przyjęta w części „dane po 30 dniach są usuwane, a konto zostaje” | Ustala, które dane Sync wymagają planu płatnego, i opisuje odbiornik zdarzeń konta Home w Sync. |
| [Konto przeglądarki to konto Nexus Home z adresem @nexus.mail.pl](0072-browser-account-is-the-home-account.md) | Przyjęta | Ustala, że konto przeglądarki jest kontem Nexus Home z adresem `@nexus.mail.pl`, a rejestracja odbywa się wyłącznie w Home. |
| [Przejście na Chromium 156.0.8078.25](0073-chromium-156.md) | Zastąpiona 2026-11-15 przejściem na 157.0.8103.78 ([Raport konfliktów Chromium 157.0.8103.78](../../architecture/nexus-one/releases/chromium-157.0.8103.78-conflicts.md)) | Ustalała przypięcie Chromium 156.0.8078.25, wykaz łatek przeniesionych i sprawdzonych oraz listę tego, czego bez budowy nie sprawdzono. |
| [Wydania przez lokalną kontrolę skryptów wydań, bez GitHub Actions](0074-releases-through-the-local-gate.md) | Przyjęta | Ustala, że wydania Nexus One przechodzą przez lokalną kontrolę skryptów wydań repozytorium głównego, a repozytorium nie używa GitHub Actions. |
| [Własny klucz zasad Windows Software\Policies\Danaco\NexusOne](0075-own-windows-policy-key.md) | Przyjęta | Ustala, że przeglądarka na Windows czyta zasady komputera z własnego klucza rejestru, a nie z klucza wspólnego z innymi przeglądarkami na Chromium. |
| [Instalator MSI instaluje też Nexus One Updater](0076-msi-with-updater.md) | Przyjęta | Ustala, że instalator MSI instaluje przeglądarkę razem z aktualizatorem, który administrator wyłącza parametrem instalatora albo zasadą grupy. |
| [Publikacja pliku APK Androida na serwer i wpis w wykazie pobrań](0077-android-apk-publication.md) | Przyjęta | Ustala skrypt `publish-android.sh` (staging i production bez nadpisywania production z stagingu), kontrolę podpisu kluczem wydania na production oraz wpisy `apk` i `sklep` w wykazie pobrań strony produktu. |
| [Repozytorium apt i dnf niedostępne publicznie do wydania Linuksa](0078-package-repository-not-public.md) | Przyjęta | Ustala, że repozytorium apt i dnf nie jest dostępne publicznie do wydania Linuksa (404 w konfiguracji serwera Caddy platformy), a pakiety zostają na serwerze; konfiguracja Nexus One bez zmian. |
| [Schemat nexus rejestrowany przez instalator Windows](0079-nexus-scheme-in-the-windows-installer.md) | Przyjęta | Ustala, że instalator Chromium rejestruje schemat `nexus://` (wartość `direct_launch_url_scheme` w łatce `120`), więc odnośnik „Otwórz w Nexus One” działa po instalacji z `NexusOneSetup.exe`; potwierdzenie budową otwarte. |
| [Windows bez podpisu Authenticode do czasu certyfikatu](0080-windows-unsigned-release.md) | Przyjęta | Ustala, że instalatory Windows wychodzą bez podpisu Authenticode, metainstalator dostaje podpis nośnikowy tylko na oznaczenie, publikacja ostrzega w dzienniku, a prawdziwy podpis dochodzi sam po dostarczeniu certyfikatu. |
| [Program kont Nexus Home jako dostawca tożsamości](0081-home-accounts-program.md) | Przyjęta | Uzupełnia [Konta wyłącznie w Nexus Home](0051-accounts-only-in-nexus-home.md): logowanie, tokeny OIDC, wylogowanie jednokrotne i zdarzenia konta dla Nexus One obsługuje program kont Nexus Home pod niezmienionym wystawcą, tokeny niosą tylko tożsamość, a plan i dostęp Sync odczytuje z `/api/access` Nexus Home. |

---

## 3. Decyzje z planu wykonawczego Danaco Nexus 1.0

Decyzje Danaco Official z 15.11.2026 obowiązują Nexus One bez osobnego dokumentu w `docs/adr/`. Źródło:
`dokumentacja/plan-wykonawczy/README.md`
(rozdz. 2).

| Decyzja | Skutek dla Nexus One |
|---|---|
| Najpierw dokończenie kodu i architektury, bez wydań i budowy przeglądarki (D1); testy uruchamia się (D2) | zakaz testów i budów z 11.10.2026 nie obowiązuje; [Stan weryfikacji](../../architecture/nexus-one/validation/gates.md) ma wyniki z 15.11.2026, a kod wymagający budowy stan „wymaga budowy” |
| Token logowania służy wyłącznie uwierzytelnieniu (D3) | `id_token` i `userinfo` niosą tylko `sub`, adres i nazwę; plan i limity Sync bierze wyłącznie z `GET /api/access/me` (`sync/apps/api/src/sync/home-token.verifier.ts`); uzupełnia [Konta wyłącznie w Nexus Home](0051-accounts-only-in-nexus-home.md) |
| Konta klientów prowadzi program kont Nexus Home (D4, D5) | konto przeglądarki pozostaje kontem Nexus Home; wystawca tokenów jest konfigurowalny (`DANACO_NEXUS_1_HOME_ISSUER`, `DANACO_NEXUS_1_HOME_JWKS_URL`, `DANACO_NEXUS_1_HOME_API_URL` w `sync/apps/api/src/config.ts`); [Program kont Nexus Home jako dostawca tożsamości](0081-home-accounts-program.md) |
| Jednostki systemd i strony Caddy usług Nexus mają źródło w `platforma` repozytorium głównego (D7) | kopie jednostek w `infrastruktura/deploy/stos/` zastępuje odwołanie do szablonów platformy po ich scaleniu |
| macOS po wersji 1.0 (D9) | bez zmian wobec [Platformy i formaty pierwszego wydania](0057-first-release-platforms.md) |
| Przejście na bieżącą wersję stabilną Chromium przed budową, w planie tylko łatki i konfiguracja (D10) | pin 157.0.8103.78 (`przegladarka/CHROMIUM_VERSION`) i 22 łatki przeniesione 2026-11-15 bez kompilacji ([Raport konfliktów Chromium 157.0.8103.78](../../architecture/nexus-one/releases/chromium-157.0.8103.78-conflicts.md)); definicje protokołu Sync odświeżone do 157.0.8103.78; [Przejście na Chromium 156.0.8078.25](0073-chromium-156.md) opisuje stan poprzedni |
| Klucze Androida wygenerowane, konto Google Play zakłada Danaco Official (D12) | Blokady, wiersz „Android: konto Google Play, klucze i assetlinks” |
| Gałęzie zamknięte usuwa się lokalnie i zdalnie (D16) | gałęzie `bezpieczenstwo`, `caddy-niezawodnosc`, `jednostki/prefiks-danaco` i `archiwum/infrastruktura/jednostki/{prefiks-danaco,working-directory}` (bez treści do przeniesienia) usunięte 2026-11-15; repozytorium nie ma zdalnych |
| `system-projektowy` wchodzi do 1.0 (D21) | lint, typy i testy z progiem pokrycia 95% zielone i objęte kontrolą wydań (`infrastruktura/tools/nexus/release-checks/aplikacja.sh`, [Kontrola wydań](../../runbooks/nexus-one/check-releases.md)) |

---

*Koniec dokumentu. Rejestr decyzji — Nawigacja, wersja 1.0, 2026-11-15.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
