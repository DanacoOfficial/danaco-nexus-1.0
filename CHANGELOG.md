<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           CHANGELOG.md -->
<!-- Responsibility:   Documents CHANGELOG.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# Historia zmian

Format: [Keep a Changelog](https://keepachangelog.com/pl/1.1.0/), wersjonowanie: [Semantic Versioning](https://semver.org/lang/pl/). Sekcje „Składnik” zawierają dzienniki zmian poszczególnych aplikacji i usług; opis wydań dla użytkowników zawiera `services/nexus-api/content/release-notes.md`.

## [Niewydane]

### Zmienione
- Układ repozytorium wieloskładnikowego: `apps/`, `services/`, `packages/`, `contracts/`, `tests/`, `docs/`, `design/`, `deploy/`, `tools/`, `.github/`, `.githooks/`.
- Projekt globalny: konfiguracja hosta (katalogi projektu, sekretów, programów, usług, pamięci podręcznej) pochodzi wyłącznie ze zmiennych środowiska opisanych w `.env.example`; kod nie zawiera ścieżek, nazw hostów ani jednostek serwera.
- Jedno miejsce przepisu wydań: `deploy/release.conf` z krokami `deploy/steps/build-nexus` i `deploy/steps/activate-nexus`.
- Jeden obszar pnpm w korzeniu (`pnpm-workspace.yaml`, `pnpm-lock.yaml`) dla składników Nexus Mail i Nexus One.
- Nazwy plików i katalogów wyłącznie angielskie, według funkcji elementu.
- Kontrole jakości egzekwują haki git (`.githooks/pre-commit`, `.githooks/pre-push`) i program `danaco-release`.

### Dodane
- Kontrola standardu projektu (`tools/standard`, profil `wieloskladnikowy`, `.github/project-standard.json`) w hakach `pre-commit` i `pre-push`.
- Kontrola wartości zależnych od środowiska (`tests/environment`): zero ścieżek serwera, zapadka dla adresów z portem, adresów baz i domen własnych.
- Krok `links` w `tools/run-tests.sh` (`fast` i `full`): odnośniki lokalne i kotwice w plikach Markdown śledzonych przez git (lychee offline).
- Krok `mail` w `tools/run-tests.sh` z lintem czterech obszarów Nexus Mail; skrypty `test:nexus-mail:e2e` i `test:nexus-mail:perf`.
- Strona główna Nexus Home pokazuje stan „Dostępna” Nexus Mail według `GET /api/account/apps`.

### Naprawione
- Budowa wydania Nexusa (`deploy/steps/build-nexus`) znów robi prerender stron mapy witryny i kontrolę języka witryny; bez tego wydanie podawało robotom pustą powłokę.
- Płaszczyzna sterowania Nexus Mail przyjmuje partie webhooka Stalwarta do 64 MB i 250 000 zdarzeń (wcześniej 413 powyżej 8 MB i ponowienia w pętli) i zapisuje je wielowierszowo.
- Wykaz pobrań Nexus One trafia do `apps/nexus-home-web/download/nexus-one.json` (wcześniej poza stronę).
- Plan Stalwarta serwera poczty hosta z pliku wskazanego `DANACO_NEXUS_1_MAIL_HOST_ENVIRONMENT`.
- Okno nowej wiadomości Nexus Mail desktop otwiera się bez blokady wątku głównego (komenda `open_compose` asynchroniczna).
- Test dymny izolacji kont przez Nexus Home (rejestracja, logowanie SSO, usunięcie konta).
- Skrypty `lint:nexus-mail*` działają w `sh` pnpm (bez rozwijania nawiasów); 41 zgłoszeń lintu poprawionych.

### Bezpieczeństwo
- Aktualizacje zależności z podatnościami: nodemailer 10.1.4, fastify 5.12.6, vitest 5.0.5, fast-xml-parser 5.12.1, crate'y Rust klienta desktop (rustls, tokio, url i inne).
- Obrazy Nexus Mail i `stalwart-init` aktualizują pakiety Debiana przy budowie: 0 naprawialnych podatności HIGH i CRITICAL (Trivy).

### Usunięte
- Pliki zależne od konkretnego serwera: jednostki systemd, strony serwera HTTP, instalatory hosta, skrypty dotychczasowego systemu wydań, pliki ze zmiennymi etapów.
- Dokumenty fazowe, plany wykonawcze i raporty jednorazowe.


## Składnik nexus

Format zgodny z [Keep a Changelog](https://keepachangelog.com/pl/1.1.0/),
numeracja wersji zgodna z [SemVer](https://semver.org/lang/pl/).

Sekcje wydań odpowiadają katalogom `$NEXUS_PROJECT_DIR/releases/nexus/<wydanie>`
(rewizja w pliku `WYDANIE-COMMIT`, czas w `WYDANIE-DATA`, UTC). Rejestr commitów wydania obejmuje commity katalogu
`nexus/` monorepo (do 14.10.2026 — repozytorium samodzielnego Nexusa) od rewizji poprzedniego wydania do rewizji
wydania, bez commitów scalających; wpisy z autoryzacją pochodzą z rejestru `danaco-changelog` (06–17.10.2026).
Numery nr-7, nr-9, nr-12, nr-13 i nr-19…nr-21 nie mają katalogów wydań; `releases/nexus/rollback` nie jest wydaniem.

### [Nieopublikowane]

Zmiany po wydaniu nr-27 (`72a7f9f4c`).

#### Rejestr commitów

- 2026-11-15 · docs(nexus): wynik potwierdzenia izolacji narzędzi na stagingu (15.11.2026) · `3ec56024c`
- 2026-11-15 · docs(nexus): stan realizacji z dowodami etapów 1–4 i 6, zakres 1.0 bez etapu 7 i magazynu S3 · `13abc181a`
- 2026-11-15 · chore(nexus): konfiguracja ruff dla skryptów poza zapleczem i poprawki lintu · `068d5cc4d`
- 2026-11-15 · feat(konta): token tylko tożsamości; Nexus czyta plan i dostęp z /api/dostep · `72a23f3fc`
- 2026-11-15 · feat(umowy): godziny dostępu dziecka w umowach nexus-one i rodzina-firma · `f67b62b38`
- 2026-11-13 · refactor(platforma): usunięcie nieużywanych skryptów sum, indeksu instrukcji i wykazu programów · `17b0c8211`
- 2026-11-13 · refactor(wydania): usunięcie obsługi dawnego układu katalogów wydań · `ca2863770`
- 2026-11-13 · docs(nexus): stan bieżący kont usług, środowiska deweloperskiego i dokumentów · `009dd5c95`
- 2026-11-13 · docs(nexus): usunięcie odwołań do planów i wyników z dni wdrożeń · `29caa8ea2`
- 2026-11-13 · chore(nexus): usunięcie historycznego pulpitu lejka sprzedażowego · `935abd5ac`
- 2026-11-13 · docs(nexus): usunięcie planu usługi poczty i protokołu prób przekaźnika · `b8ac31096`
- 2026-11-13 · fix(docs): restore base file names and revert unsourced designation replacements · `99fc75243`
- 2026-11-13 · chore(repo): apply server name and designation closure changes · `c3d84272a`
- 2026-11-13 · chore(repo): commit pending changes and server name and designation updates · `8f86893b2`

### [nr-27] — 2026-11-11

Wydanie `2026-11-11_0601_nr-27`, rewizja `72a7f9f4c`; poprzednie wydanie: nr-26.

#### Rejestr commitów (6)

- 2026-11-11 · feat(units): add the staging cleanup process unit · `72a7f9f4c`
- 2026-11-08 · fix(cleanup): remove locked work directories and stale tmp artifacts in the cleanup process · `8953d80ad`
- 2026-11-08 · fix(package): import the onnx runtime environment module at package load · `05483879e`
- 2026-11-08 · feat(cleanup): add locked tree removal, tmp cleanup and onnx telemetry switch · `492b71257`
- 2026-11-06 · feat(nexus): name the stages staging and production · `1cdde1ff7`
- 2026-11-06 · chore(nexus): align .env.example with renamed program directories · `ffc29afed`

### [nr-26] — 2026-11-06

Wydanie `2026-11-06_0216_nr-26`, rewizja `252ac90aa`; poprzednie wydanie: nr-25.

#### Rejestr commitów (2)

- 2026-11-05 · docs(nexus): list test_runner_node_bin.py in the backend tests README · `5d56530ba`
- 2026-11-05 · fix(nexus): rename the browser session socket directory to nexus-browser · `6190a88cd`

### [nr-25] — 2026-11-05

Wydanie `2026-11-05_2203_nr-25`, rewizja `49313a409`; poprzednie wydanie: nr-24.

#### Rejestr commitów (5)

- 2026-11-05 · style(nexus): shorten the node_bin test names to the line limit · `49313a409`
- 2026-11-05 · fix(nexus): remove temporary directories and lock files left by the backend tests · `31d26d75d`
- 2026-11-05 · fix(nexus): fall back to node from PATH when the Code CLI version store is not readable · `a8e3e9aab`
- 2026-11-05 · refactor(nexus): rename the mail secret paths hasla and zarzadzanie.env to passwords and management.env · `f0db59aa4`
- 2026-11-05 · fix(config): read the Nexus server rules from $NEXUS_RULES_DIR/rules · `7e5b42596`

### [nr-24] — 2026-11-05

Wydanie `2026-11-05_0644_nr-24`, rewizja `d2ae84739`; poprzednie wydanie: nr-23.

#### Rejestr commitów (4)

- 2026-11-05 · test(nexus): wait for the release marker in the Co nowego section test · `d2ae84739`
- 2026-11-05 · fix(nexus): refuse the Kod mode on the launcher path until a nexus/code profile exists · `a976e65db`
- 2026-11-05 · feat(nexus): run the agent through the launcher and the API gateway · `d27ad6d36`
- 2026-11-05 · refactor(nexus): rename the alarmy module, command and units to alerts · `4f6f4e11a`

### [nr-23] — 2026-11-05

Wydanie `2026-11-05_0607_nr-23`, rewizja `5cd4f5ee5`; poprzednie wydanie: nr-22.

#### Rejestr commitów (1)

- 2026-11-05 · fix(nexus): run occ through a broker and map the sandbox SDK overlay group · `5cd4f5ee5`

### [nr-22] — 2026-11-05

Wydanie `2026-11-05_0551_nr-22`, rewizja `864f711f8`; poprzednie wydanie: nr-18.

#### Rejestr commitów (21)

- 2026-11-05 · fix(nexus): require the renamed alerts timer before a production promotion · `864f711f8`
- 2026-11-05 · fix(nexus): point the Code CLI overlays to the renamed config templates · `9cc827d41`
- 2026-11-05 · feat(nexus): run helper model functions through a Code CLI broker · `0f5789eca`
- 2026-11-05 · fix(deps): upgrade vulnerable npm dependencies of the Nexus clients · `7a8597c48`
- 2026-11-05 · refactor(nexus): migrate program and engine paths to the current server layout · `9c81e76e1`
- 2026-10-19 · Podział kont: test usług pomocniczych w formacie ruff (po skróceniu nazwy konta w 783a92f9a) · `db127d192`
- 2026-10-19 · Poczta nexusa: test planu oczekuje podpisu DKIM obu domen kluczami z katalogu sekretów · `ba6dea08b`
- 2026-10-19 · Poczta nexusa: plan Stalwarta z podpisem DKIM (upsert DkimSignature, klucze z $NEXUS_SECRETS_DIR) · `3fd2599e9`
- 2026-10-19 · Poczta nexusa: zastosuj.sh woła logowanie_curl (literówka logowania_curl wyłączała kontrolę schematu) · `07ad00ac4`
- 2026-10-19 · Nexus: przywrócony pełny dziennik zmian (CHANGELOG.md nadpisany 17.10 przez danaco-changelog) · `3bd32ef8f`
- 2026-10-19 · Podział kont: konto i rola usług Nexusa 1.0 to danaco-nexus, etap B przejściowo na danaco-nexus-agent · `783a92f9a`
- 2026-10-19 · Poczta nexusa: plan Stalwarta z resolverem DNS po TCP (OVH) i zastosuj.sh --tylko · `53b5e73f9`
- 2026-10-19 · Audyt i naprawa kompleksowa: bezpieczeństwo, poprawność, umowy, wydania, narzędzia, dokumentacja (#1) · `0369b97e6`
- 2026-10-17 · Grafiki marki Nexus: „okno” zamiast dawnej nazwy w nazwach plików tła, key visuali i zrzutów (decyzja Danaco Official 17.10.2026) · Autoryzował: BRAK AUTORYZACJI · `acfdf713b`
- 2026-10-17 · Bez słowa „pośrednik” (decyzja Danaco Official 17.10.2026): monorepo bez katalogów komponentów · Autoryzował: BRAK AUTORYZACJI · `5714565cf`
- 2026-10-17 · Kontrola jakości zamiast „bramki” (decyzja Danaco Official 17.10.2026): monorepo bez katalogów komponentów · Autoryzował: BRAK AUTORYZACJI · `7f31b0e6a`
- 2026-10-17 · Katalog kont danaco-user prowadzi do danaco-users (oba serwery) · Autoryzował: Danaco Official (17.10.2026, przekazane przez sesję kluczy SSH) · `edfacfe56`
- 2026-10-17 · Nazwy kont 17.10.2026 (danaco-nexus) · Autoryzował: Danaco Official (17.10.2026, tabela konta-nazwy-docelowe-2026-10-17.md, przekazane przez sesję kont usługowych) · `a8b06f1d8`
- 2026-10-16 · Okno nexusa: domyślne konto usług danaco-nexus-agent w skryptach wdrożeń i wartościach jednostek · Autoryzował: Danaco Official (17.10.2026, „No to działaj … wszystko zatwierdzone”) · `937f817dd`
- 2026-10-16 · Okno nexusa: konto danaco-nexus prowadzi do danaco-nexus-agent (UID 999), rola bazy Nexusa 1.0 razem z kontem · Autoryzował: Danaco Official (16.10.2026, „Przygotuj okno nexusa: zmiana nazwy roli bazy danaco-nexus na danaco-nexus-agent razem z kontem”) · `ac76e29be`
- 2026-10-14 · katalog konfiguracja serwera w komunikacie wydania (dawniej danaco-serwer-config) · autoryzacja: brak danych (przed wprowadzeniem zapisu) · `34e8f5aa6`

### [nr-18] — 2026-10-14

Wydanie `2026-10-15_0140_nr-18`, rewizja `fdd88769d`; poprzednie wydanie: nr-17.

#### Rejestr commitów (2)

- 2026-10-14 · Nexus: test adresu bazy w granicy długości wiersza (ruff E501, po fdbe0d5f5) · autoryzacja: brak danych (przed wprowadzeniem zapisu) · `fdd88769d`
- 2026-10-14 · Drugi katalog gniazd bazy Nexusa 1.0: /run$NEXUS_SOCKETS_DIR/nexus-1.0 (dawniej /run/danaco-nexus-gniazda, decyzja) · autoryzacja: brak danych (przed wprowadzeniem zapisu) · `fdbe0d5f5`

### [nr-17] — 2026-10-14

Wydanie `2026-10-15_0053_nr-17`, rewizja `3f07325b9`; poprzednie wydanie: nr-16.

#### Rejestr commitów (2)

- 2026-10-14 · Nexus: test jednostek poczty w granicy długości wiersza (ruff E501) · autoryzacja: brak danych (przed wprowadzeniem zapisu) · `3f07325b9`
- 2026-10-14 · Nexus: jednostki poczty danaco-mail-cert i danaco-mail-logs-cleanup (dawniej danaco-poczta-cert, danaco-poczta-logi) · autoryzacja: brak danych (przed wprowadzeniem zapisu) · `d039c5e4e`

### [nr-16] — 2026-10-14

Wydanie `2026-10-15_0000_nr-16`, rewizja `06aef0271`; poprzednie wydanie: nr-15.

#### Rejestr commitów (2)

- 2026-10-14 · Nexus 1.0: jednostki danaco-nexus-cleanup i danaco-nexus-notify (dawniej porzadki, powiadomienia) · autoryzacja: brak danych (przed wprowadzeniem zapisu) · `06aef0271`
- 2026-10-14 · Nexus: jawne wpisy .gitignore zasobów marki przeniesionych ze starego klonu (F9a) · autoryzacja: brak danych (przed wprowadzeniem zapisu) · `1840fc5ea`

### [nr-15] — 2026-10-14

Wydanie `2026-10-14_2206_nr-15`, rewizja `810a16702`; poprzednie wydanie: nr-14.

#### Rejestr commitów (15)

- 2026-10-14 · podpolecenie `command` programu Code CLI serwera zamiast `polecenie` (adapter miejsca, testy, opisy) · autoryzacja: brak danych (przed wprowadzeniem zapisu) · `480e76be1`
- 2026-10-14 · Nexus: wyjątek LanguageTool dla subdomeny app.danaco-nexus.pl w tekstach witryny · `4c19c8204`
- 2026-10-14 · Nexus: test poczty na telefonie z atrapą stanu skrzynek konta · `efcd806db`
- 2026-10-14 · Nexus: media marki w kopii do budowy szukane w podkatalogu aplikacji monorepo · `c125c3fcd`
- 2026-10-14 · Nexus: plik środowiska etapu według układu (nexus_env_etapu) w nexus-cli i przedsionek-zaloz · `1d134544c`
- 2026-10-14 · Platforma: szablony jednostek procesów Nexusa (media, powiadomienia, porządki, alarmy) w main · `a1cd1a44a`
- 2026-10-14 · Nexus: test bramki klientów z atrapą budowy pulpitu · `2aaca8a62`
- 2026-10-14 · Nexus: piaskownica ukrywa pamięci kont pod nową nazwą katalogu (accounts) · `164beba5e`
- 2026-10-14 · Nexus: test limitów poczty zgodny z planem bez dławików (dokończenie przeniesienia 4f0f3b6a) · `3c6a1bf89`
- 2026-10-14 · Nexus: nazwy plików sekretów etapów zgodne z P10.2 w skryptach deploy i testach · `1e8c5e6f6`
- 2026-10-14 · Nexus: nazwy kont modelu account-N spójnie w testach kont i opisach · `cc495afd3`
- 2026-10-14 · test: testy zgodne z kodem i platformą po rundach 4–6 oraz zmianie nazw · `d615863b8`
- 2026-10-14 · refactor(deploy): nazwy jednostek i plików bramy zgodne z platformą (staging, cloud, mail-server) · `2564eddb3`
- 2026-10-14 · Nexus: testy zbierane tak samo w każdym procesie pytest-xdist; ruff czysty · `ce9df9bb0`
- 2026-10-14 · Nexus: krok „sekrety” bramki uwzględnia wyjątki gitleaks całego monorepo · `7e8ec94ca`

### [nr-14] — 2026-10-14

Wydanie `2026-10-14_1945_nr-14`, rewizja `a6585df74`; poprzednie wydanie: nr-11.

#### Nazwy pul studia projektowego (14.10.2026)

- **Narzędzie `srodowisko`:** strefa studia nazywa się `design-studio` (dawniej `studio-projektowe`); strefy
  pośrednika `design-studio-graphics`, `design-studio-3d`, `design-studio-video`, skill maszyny `vm-design-studio`.
  Bez nazw dawnych: pośrednik zna wyłącznie nowe. Wyniki studia trafiają do `wyniki-design-studio/` projektu
  (reguła `wyniki-<strefa>/`; dawne katalogi `wyniki-studio-projektowe/` w projektach klientów zostają bez zmian).
- **Podgląd studia:** rodzaj piaskownicy w adresie panelu to `graphics`, `3d` albo `video`.

#### Rozmowy Nexus Mail w pamięci konta, instalator bez podpisu, odciski Androida (12.10.2026)

- **Rozmowy z Nexus Mail:** Nexus nie wymusza incognito dla żadnego źródła (`incognito` ustawia klient w
  `POST /api/conversations`, domyślnie `false`); dokumentacja opisuje zapis rozmów Mail do wiedzy i pamięci konta.
- **Umowa silnika:** `DPA.md` i rejestr czynności nie powołują się na standardową umowę powierzenia Anthropic;
  rodzaj umowy dla silnika do oceny radcy prawnego. Pole wyboru w Home dotyczy Google, Stripe i OVH.
- **Instalator Nexus Desktop:** `desktop/buduj.sh` bez certyfikatu buduje instalator bez podpisu (ostrzeżenie zamiast
  odmowy), z certyfikatem podpisuje; bramka wydań dołącza niepodpisany instalator do wydania, a `/pobierz` serwuje go
  także bez znacznika `podpisany` (APK nadal wymaga podpisu).
- **Odciski Androida:** `deploy/android/dopisz-assetlinks.sh` dopisuje odciski certyfikatów pakietu (na przykład
  `pl.danaco.nexusone`) do `assetlinks.json` etapu.

#### Sekrety etapu poza projektem, umowy powierzenia, porządek w komentarzach (12.10.2026)

- **Sekrety etapu:** klucze, tokeny i pliki `*.env` etapów leżą w katalogu sekretów
  (`$NEXUS_SECRETS_DIR/nexus/<production|staging>`, `nexus.uklad.katalog_sekretow`); domyślne
  ścieżki w `config.py`, skrypty zapisu kluczy, instalacja, przedsionek, chmura i wykaz kontroli „pliki
  konfiguracji” zgodne z tym układem (scalona gałąź `sekrety-poza-projektem`).
- **Umowy powierzenia:** `DPA.md`, rejestr czynności i zgodność opisują model z decyzji właściciela z 12.10.2026:
  użytkownik przyjmuje standardowe umowy Anthropic, Google, Stripe i OVH polem wyboru przy zakładaniu konta w Nexus
  Home; inspektor ochrony danych — stan bez zmiany (nie wyznaczono).
- **Porządek:** numery decyzji koordynatora w komentarzach kodu, testach i dokumentach zastąpione opisem rzeczy.

#### Zgoda na wizerunek, migawki sesji, jeden asystent (12.10.2026)

- **Zgoda na wizerunek:** programy do twarzy działają po wyraźnej zgodzie użytkownika (art. 9 ust. 2 lit. a
  RODO). Okno zgody przy pierwszym użyciu, rejestr zgód (`zgody`, rewizja `0011`: wersja treści, czas udzielenia i
  wycofania), wycofanie w Ustawieniach blokuje narzędzia i usuwa dane biometryczne konta, rejestr znika z kontem,
  wpisy audytu `zgoda_wizerunek_udzielona` i `zgoda_wizerunek_wycofana`. Rejestr czynności i zgodność zaktualizowane.
- **Migawki sesji CLI:** `NEXUS_MIGAWKI_SESJI` domyślnie włączone przy `NEXUS_STORAGE_BACKEND=s3`;
  usuwane z rozmową, kontem i danymi ponad plan.
- **Jeden asystent na użytkownika:** Nexus, Nexus One i Nexus Mail dzielą pamięć i kontekst per `sub`;
  test współdzielenia i izolacji, opis w architekturze i `integrations/nexus-one.md`.

#### Izolacja narzędzi, bez szyfrowania dysku, dokumentacja (12.10.2026)

- **Izolacja narzędzi domyślnie włączona:** `NEXUS_NARZEDZIA_IZOLACJA` ma domyślnie wartość `wlaczona`.
  Bez działającego `bwrap` narzędzie nie uruchamia programu i zgłasza czytelny błąd (izolacja nie wyłącza się po
  cichu). Nowa kontrola `izolacja narzędzi` w `nexus-cli doctor`. Potwierdzenie na przedsionku przed produkcją i lista
  programów do sprawdzenia: `dokumentacja/operations/isolation-tools.md`.
- **Bez szyfrowania dysku:** usunięta kontrola `szyfrowanie dysku` i ustawienie
  `NEXUS_SZYFROWANIE_DYSKU_WYMAGANE`; architektura, roadmapa i backlog zapisują decyzję.
- **Godziny dostępu dziecka:** `rodziny_zasady_dzieci.godziny_dostepu` (rewizja `0010`), pole
  `godziny_dostepu` w ustawieniach dziecka (punkt dla panelu Home) i `access_windows` w `zasady-profilu` dla `kind:
  "family"` (kształt z ADR-0060 Nexus One). Panel rodziny jest w Nexus Home; kontrakt dla niego w
  `dokumentacja/integrations/nexus-one.md`.
- **Dokumentacja:** README katalogów według standardu (Cel, Kto korzysta, Wykaz, Sprzątanie), usunięte
  dokumenty nieaktualne (projekt dokumentów prawnych 1.4, rozdział witryny, otwarta decyzja o nazwach skrzynek,
  szkice stron zaufania), pulpit lejka i raport marży oznaczone jako historyczne (raport marży prowadzi Nexus Home),
  teksty o usuwaniu konta i planach zgodne z obecnym stanem.

- **Poczta bez limitów zależnych od planu i stażu:** uzgodnienie wznawia skrzynki wstrzymane dawniej,
  zdejmuje z nich limit miejsca i wpis na liście nowych skrzynek; przestrzeń konta na pliki nie liczy poczty;
  plan hosta poczty nie ustawia dławika adresatów ani progu nowych skrzynek (zostaje limit adresatów jednej
  wiadomości i jej rozmiaru).
- **Raport marży:** timer raportu marży wywołuje Nexus Home i jest włączany na serwerze produkcji.
- **Witryna i portal:** `danaco-nexus.pl` to strona Nexus Home; portal Nexusa działa pod
  `nexus.danaco-nexus.pl`.
- **Licencja i metryki:** plik `LICENSE`; w dokumentach twórca „Danaco Holding Group Sp. z o.o. (Dariusz
  Naharnowicz)” i status „Deweloperski”.
- **Nazwy zamiast kodów:** kody zadań i decyzji roboczych w dokumentach, komentarzach i testach zastąpione opisem;
  lista kontrolna CLI i rejestr czynności używają nazw pozycji.

#### Konta, skrzynki i dane po przeniesieniu kont do Nexus Home (12.10.2026)

- **Skrzynki:** Nexus nie zakłada skrzynek. Zniknęły trasy `POST /api/poczta/skrzynki` i
  `GET /api/poczta/skrzynki/sprawdz`, usługa zakładania, reguły nazw, wiadomość powitalna i ustawienie
  `NEXUS_SKRZYNKI_KONTA`. `GET /api/poczta/skrzynki` zwraca `skrzynka_konta` (adres konta Nexus Home i adres jego
  panelu), a ustawienia modułu Poczta odsyłają do skrzynki konta zamiast formularza. Skrzynki założone wcześniej są
  dalej obsługiwane (hasła aplikacji, eksport, usunięcie, uzgodnienie).
- **Zdarzenia Home:** `POST /api/wewnetrzne/zdarzenia-konta` (nagłówek `X-Nexus-Sekret` z osobnego pliku `NEXUS_HOME_ZDARZENIA_SEKRET_FILE`, nie ze wspólnego sekretu punktów rodzin i organizacji; umowa kont).
  `konto_usuniete` usuwa natychmiast wszystkie dane konta razem z wpisami jego dziennika audytowego;
  `dane_ponad_plan_do_usuniecia` usuwa dane funkcji płatnych ponad plan bezpłatny (rozmowy asystenta, zadania, baza
  wiedzy, pliki ponad przydział), konto zostaje. Opis: `dokumentacja/integrations/nexus-home-events-accounts.md`.
- **Dziennik audytowy:** rewizja `0008` zmienia funkcję wyzwalacza `audit_log_bez_zmian`: `DELETE` wiersza jest
  dopuszczony tylko dla konta ustawionego w transakcji usuwania (`audyt.usun_wpisy_konta`); `UPDATE` i każde inne
  usunięcie nadal są odrzucane. Zamyka decyzję otwartą o retencji `audit_log` przy usunięciu konta.
- **Rewizja `0009`:** `konta_home.dane_platne_usuniete_at` (kolumna opcjonalna).

#### Rodziny i organizacje dla Nexus One (11.10.2026)

- **Zasady profilu przeglądarki z konta**: `GET /api/nexus-one/zasady-profilu` zwraca prawdziwy profil —
  `business` z zasadami organizacji albo `family` z zasadami złożonymi z ustawień rodzica (blokada stron albo
  lista dozwolonych, bezpieczne wyszukiwanie, blokada incognito). Organizacja ma pierwszeństwo przed rodziną;
  dziecko pod nadzorem nie zakłada organizacji i do niej nie dołącza.
- **Model danych** (`models/families_organizations.py`, `rodziny_organizacje/`): rodziny z rodzicami i dziećmi,
  organizacje z administratorami i członkami, zaproszenia jednorazowym kodem (w bazie tylko skrót), dziennik zmian.
  Nowe tabele zakłada rewizja `0004`; usunięcie konta usuwa członkostwa i wpisy dziennika.
- **Katalog zasad** `GET /api/nexus-one/katalog-zasad` (publiczny) — zasady Chromium ustawiane przez organizację;
  źródło szablonów ADMX, plist i JSON dla administratorów IT.
- **Punkty wewnętrzne dla panelu Nexus Home** `/api/wewnetrzne/konta/{sub}/…` z sekretem
  `NEXUS_HOME_SEKRET_WEWNETRZNY_FILE`; opis w `contracts/family-organization`.

#### Zabezpieczenia i audyt (11.10.2026)

- **Klucze urządzeń**: rewizja `0005` dodaje `device_tokens.expires_at` i `scope`. Klucz ma termin (domyślnie 180 dni,
  `NEXUS_KLUCZ_URZADZENIA_WAZNOSC_DNI`; istniejące klucze dostały 180 dni od migracji) i zakresy rodzaju urządzenia
  (`api/scopes.py`): wygasły klucz dostaje 401, klucz poza zakresem — 403 (rozszerzenie nie otwiera modułu Kod ani
  przekaźnika komputera). Moduł Sprzęt pokazuje termin ważności i wygasłe klucze.
- **Dziennik audytowy**: tabela `audit_log` tylko do dopisywania (wyzwalacz PostgreSQL) i `nexus.audyt`; zapisują
  wydanie i cofnięcie klucza, wysyłka poczty, usunięcie wydarzenia, polecenie PowerShell, publikacja i wycofanie
  strony, usunięcie rozmowy (poza incognito) i projektu.
- **Limit częstości żądań**: `OgraniczenieCzestosci` zlicza żądania do `/api/` w Valkey osobno dla poświadczenia i
  adresu klienta, ponad próg odpowiada 429 z `Retry-After`; sondy `health` i `ready` są wyłączone z limitu.
- **Narzędzia**: programy zewnętrzne z `run_command` idą przez `prlimit` (czas procesora, plik, deskryptory,
  opcjonalnie pamięć), a po `NEXUS_NARZEDZIA_IZOLACJA=wlaczona` — przez `bwrap` z dostępem tylko do łańcucha
  narzędzi, katalogu przebiegu i plików z argumentów (domyślnie wyłączone).
- **Szyfrowanie w spoczynku**: propozycja (wolumen dm-crypt) do decyzji właściciela w `architecture-target.md`, sekcja „Szyfrowanie danych w spoczynku”; kontrola
  `szyfrowanie dysku` w `nexus-cli doctor`. Wolumenu nie założono — to operacja na serwerze.
- **Skany**: Semgrep (Python), Bandit, OSV-Scanner i Gitleaks bez znalezisk wymagających zmiany logiki; wyciszenia
  z uzasadnieniem (`# nosec`) przy szablonie tekstowym wiadomości, wykazie tabel i stałym adresie arXiv; katalog
  sesji przeglądarki w `/tmp` sprawdza właściciela.
- Zmiany nie były sprawdzone uruchomieniem testów (zakaz właściciela) — tylko `ruff`, `mypy` na zmienionych plikach
  i `tsc --noEmit`.

#### Realizacja audytu, część bezpieczeństwa (11.10.2026)

- **Rewizje:** audyt przenumerowany na `0005` (po rodzinach `0004`); `0006` — kolumna `device_tokens.tryb_ostrzegawczy`;
  `0007` — kolumna `runs.zakresy_klucza`.
- **Tryb ostrzegawczy kluczy istniejących:** klucze sprzed terminu i zakresu (flaga ustawiona migracją `0006`) przy
  `NEXUS_KLUCZE_OSTRZEGAJ=1` (domyślnie) nie dostają 401 ani 403, tylko wpis `klucz_ostrzezenie` w audycie (najwyżej
  raz na godzinę dla klucza i przedmiotu), a narzędzia agenta tych kluczy nie są ograniczane; nowe klucze podlegają
  regułom od razu. `NEXUS_KLUCZE_OSTRZEGAJ=0` włącza egzekwowanie.
- **Licznik prób w Valkey:** formularz kontaktowy liczy nieudane próby w Valkey (`nexus/counter_attempts.py`), a bez Valkey
  — w pamięci procesu (rezerwa).
- **Narzędzia agenta w zakresie klucza:** przebieg zlecony kluczem urządzenia dostaje tylko narzędzia z zakresów tego
  klucza (`runs.zakresy_klucza`, `NEXUS_ZAKRESY_KLUCZA` serwera MCP, `api/scopes.narzedzie_dozwolone`).
- **Wylogowanie jednokrotne z Home:** odbiorca back-channel logout `POST /api/auth/home/wylogowanie-zaplecza`
  (`home/logout.py`): podpis, wymagane `exp`, `iat` w oknie dwóch godzin, `jti` jednorazowe, koniec sesji po `sid`
  albo `sub`.
- **Dziennik audytowy:** los wpisów po usunięciu konta rozstrzyga usunięcie konta (patrz „Konta, skrzynki i dane po przeniesieniu kont do Nexus Home” niżej); retencji czasowej
  dziennika nie ma.
- **Dzienniki aplikacji:** ogon błędu CLI skrócony do 500 znaków, wiersze spoza JSON bez treści.

#### Skalowanie poziome, magazyn plików i praca wielomaszynowa (11.10.2026)

- **Magazyn plików**: `FileStorage` jest protokołem; implementacje `DiskFileStorage` (domyślna) i `S3FileStorage`
  (`storage_s3.py`, boto3; poświadczenia z pliku 0600). Klucz obiektu to `storage_path`, więc przełączenie to
  konfiguracja (`NEXUS_STORAGE_BACKEND`). Miniatury, pliki robocze narzędzi i migawki sesji idą przez ten sam
  interfejs. `nexus-cli migracja-plikow` kopiuje pliki z weryfikacją SHA-256 każdego pliku. Nowa zależność: `boto3`.
- **Kolejka**: rewizja `0003` — priorytet przebiegu i kolejność po „wirtualnym wieku”, ponowienia błędów przejściowych
  z opóźnieniem i wznowieniem sesji CLI, kolejka zadań martwych (`runs.martwe_at`), pula rozmowy. Widok:
  `GET /api/w-toku/kolejka`, `nexus-cli kolejka [--ponow <id>]`, metryki `nexus_kolejka_*`, alarm zadań martwych.
- **Praca na wielu replikach**: rejestr gniazd komputerów Nexus Desktop w Valkey z dzierżawą, limit strumieni SSE na
  konto, pule połączeń PostgreSQL z budżetem (`nexus-cli baza-polaczenia`), osobne procesy mowy, indeksowania bazy
  wiedzy i porządków (`proces_mowy`, `proces_indeksujacy`, `proces_porzadkow`), szablony drugiej repliki API i drugiego
  procesu roboczego, migawki sesji CLI w magazynie i pule procesów roboczych, skrypt wdrożenia kroczącego.
- **Klienci**: punkt `GET /api/klienci/wersja-minimalna` i sprawdzenie wersji w Desktopie i Androidzie (minimum
  rozszerzenia podniesione do 1.0.0); kanał `/aktualizacje/desktop` i moduł `electron-updater` w Desktopie (działa
  po opublikowaniu podpisanego wydania); powiadomienia Androida przez UnifiedPush zamiast odpytywania; testy
  instrumentowane Androida.
- **Zdarzenia SSE**: schemat `narzedzia/zdarzenia-sse` jest jedynym źródłem typów dla serwera, interfejsu WWW i
  Androida; serwer odrzuca w `emit` typ spoza schematu, a bramka wydań sprawdza zgodność wygenerowanych plików.
- Zmiany nie były sprawdzone uruchomieniem testów (zakaz właściciela) — `ruff`, `mypy`, `vulture`, `shellcheck`,
  `tsc --noEmit` oraz kompilacja Kotlina (`compileDebugKotlin`, testy jednostkowe i instrumentowane).

#### Klienci i dystrybucja (11.10.2026)

- **Podpis Authenticode**: hak electron-builder `win.signtoolOptions.sign` (`desktop/podpis-hak.js`) podpisuje aplikację,
  `elevate.exe`, deinstalator i instalator w jednej budowie; certyfikat i hasło to pliki sekretów
  (`podpis-authenticode.pfx`, `.haslo` w katalogu sekretów produkcji). Bez certyfikatu czytelny komunikat, a bramka
  wydań pomija pulpit w manifeście.
- **Klucz Androida**: jedna lokalizacja — `android-keystore/` w katalogu sekretów produkcji (`KLUCZE` ma pierwszeństwo);
  `MANIFEST.json` oznacza podpisane pliki znacznikiem `podpisany`.
- **`/pobierz` z wydania** (`NEXUS_POBIERANIE_Z_WYDANIA=1`, nadal domyślnie wyłączone): tylko pliki wersji, instalator i APK
  tylko z podpisem, bez liczenia sum przy żądaniu.
- **Aplikacje Android**: `GET /.well-known/assetlinks.json` (odcisk aplikacji Nexus z repozytorium, pozostałe pakiety
  z pliku konfiguracji).
- **Przenikanie z Nexus One**: formularz nowego wydarzenia z adresu (`/m/kalendarz?nowe=1&tytul=&opis=`), odnośnik
  „Otwórz w Nexus One” (`GET /api/urzadzenia/nexus-one`), `POST /api/nexus-one/kalendarz/wydarzenia`.
- **Dokumentacja**: listy kontrolne sprawdzenia na Windows i na telefonie; wykaz `brand/README.md`.

#### Fundament: migracje, procesy pomocnicze, obserwowalność (11.10.2026)

- **Migracje Alembic**: schemat zakładają i zmieniają rewizje w `backend/nexus/migrations`
  (`0001` schemat początkowy, idempotentny wobec baz sprzed migracji; `0002` tabela `module_jobs`
  i `runs.utrata_sesji`). API, proces roboczy, CLI i `doctor` nie zmieniają już schematu — sprawdzają
  rewizję i przy rozbieżności kończą się czytelnym błędem. Polecenie: `nexus-cli schemat --migruj|--stan|--sql`.
  Migracja jest krokiem wydania (`deploy/wydania/aplikacja.sh`, pominięcie: `NEXUS_WYDANIE_MIGRACJA=0`)
  i instalacji (`deploy/instalacja.sh`). Usunięto ręczne listy `COLUMNS` z modeli.
- **Zadania modułów twórczych w bazie**: tabela `module_jobs` zastępuje słownik w pamięci procesu API
  (kolejka z `FOR UPDATE SKIP LOCKED`, sygnał życia, wznowienie porzuconych, rezerwacja kredytów pod
  blokadą konta). Wykonuje je nowy proces `media` (`process_media.py`, szablon jednostki w `platforma/jednostki/szablony`).
- **Proces powiadomień**: nasłuch Valkey wyniesiony z API do `process_notifications.py`; działa jedna instancja
  naraz (dzierżawa przez blokadę doradczą PostgreSQL, `lease.py`).
- **Obserwowalność**: dzienniki JSON z kontekstem (`run_id`, `conversation_id`, `device_id`, `request_id`,
  `trace_id`) przenoszonym także do serwera MCP narzędzi; `GET /api/ready`; metryki Prometheus na
  osobnych portach wewnętrznych (`/metrics`), metryki narzędzi i licznik utraty sesji CLI; ślady
  OpenTelemetry po `run_id` (eksport tylko po ustawieniu adresu OTLP); alarmy progowe (`nexus-cli alarmy`,
  timer co 2 minuty, powiadomienie przez `danaco-powiadom@`) — opis w `dokumentacja/eksploatacja/ALARMY.md`.
- **Jednostki procesów w platformie**: szablony `media`, powiadomień i alarmów przeniesione do
  `platforma/jednostki/szablony` (razem z portami metryk API, procesu roboczego i przedsionka); hak wydań
  `sprawdz_jednostki_procesow` odmawia promocji, gdy tych jednostek nie ma w systemie.
- **Poprawki po kontroli**: pliki wyniku zadania modułu, którego baza nie przyjęła (przejęte przez inny proces),
  są usuwane; `od=` w historii rozmowy zwraca najwyżej 1000 wiadomości (górny limit strony); metryki narzędzi spoza rejestru mają etykietę
  `mcp`; wycofanie rewizji `0001` wymaga `NEXUS_ZGODA_NA_USUNIECIE_TABEL=1`.
- **Pobieranie**: sumy kontrolne instalatorów zapisywane przy publikacji (`SUMY.json`), `nexus-cli pobieranie --sumy`.
- **Interfejs**: stronicowanie historii rozmowy (`limit`, `przed`, `od`; przycisk „Pokaż wcześniejsze wiadomości”)
  i listy rozmów kursorem („Pokaż starsze rozmowy”); moduł „Strony” po właściwym w kolejności (order 61);
  tryb `chat` jako tryb domyślny bez pliku trybu.
- **Dokumentacja**: usunięto dokumentację Demo; zrezygnowano z wymagań kopii zapasowych (decyzja właściciela);
  „hartowanie” zastąpiono „zabezpieczeniami”; poprawiono odsyłacze architektury i marki.
- Zmiany nie były sprawdzone uruchomieniem testów (zakaz właściciela) — tylko `ruff`, `mypy`, `tsc --noEmit`
  i SQL migracji w trybie offline.

#### Realizacja audytu, część funkcjonalna (11.10.2026)

- **Scalenia:** `rodzina-firma` (rewizja `0004`), `zgodnosc-umow` i `poczta-hosta`.
- **Kopie zapasowe (decyzja z 11.10.2026):** kontrola „kopia zapasowa” tylko informuje (bez oceny świeżości i składników);
  domyślna lista czerwonych kontroli w instalacji jest pusta; usunięto wzmianki o kopii zapasowej z komentarzy.
- **Porządki:** pliki bez rozmowy i katalogu są po 90 dniach oznaczane w metadanych (bez usuwania); z bazy wiedzy znikają
  wektory plików, których nie ma w bazie (nowy punkt `/identyfikatory` procesu indeksującego).
- **Proces roboczy:** start wymaga programów narzędzi na ścieżce (`NEXUS_WORKER_WYMAGA_PROGRAMOW`); narzędzie zwraca
  najwyżej `NEXUS_NARZEDZIA_MAX_PLIKOW_WYNIKU` plików.
- **API:** replika po SIGTERM kończy strumienie SSE komentarzem `: zamykanie`; metryki `nexus_pierwszy_znak_sekundy`
  i `nexus_opoznienie_zdarzenia_sekundy`.
- **Android:** magazyn klucza urządzenia szyfruje AES-256-GCM kluczem z Android Keystore (bez `security-crypto`);
  stary magazyn jest usuwany, urządzenie prosi o nowy klucz.
- **Dokumentacja:** portal, lista kontrolna poczty, integracja Nexus One (porty drugiego toru, brama, `assetlinks.json`
  na domenie głównej), rejestr czynności i mapa danych (rodziny, organizacje), cennik kredytów z 04.10, ROADMAPA,
  BACKLOG i architektura (wyzwalacz bramek wykreślony decyzją o testach, limit zadań w tle, cykl życia danych).

#### Rejestr commitów (137)

- 2026-10-14 · Nexus: nazwy plików sekretów etapów po P10.2 w testach E2E, kontroli konfiguracji i ścieżkach domyślnych · autoryzacja: brak danych (przed wprowadzeniem zapisu) · `a6585df74`
- 2026-10-14 · Nexus: wyjątek LanguageTool dla subdomeny app.danaco-nexus.pl w tekstach witryny · autoryzacja: brak danych (przed wprowadzeniem zapisu) · `344000d70`
- 2026-10-14 · Nexus: krok „sekrety” bramki uwzględnia wyjątki gitleaks całego monorepo · autoryzacja: brak danych (przed wprowadzeniem zapisu) · `fae5b6f71`
- 2026-10-14 · Nexus: pule studia projektowego design-studio-{graphics,3d,video} (regulamin danaco-nexus 21.2) · autoryzacja: brak danych (przed wprowadzeniem zapisu) · `ea0376d82`
- 2026-10-14 · Nexus: test poczty na telefonie z atrapą stanu skrzynek konta · autoryzacja: brak danych (przed wprowadzeniem zapisu) · `bbdce9af4`
- 2026-10-14 · README narzędzi agenta nexus/backend/nexus/tools (bez przenoszenia) · autoryzacja: brak danych (przed wprowadzeniem zapisu) · `62b8445de`
- 2026-10-14 · Nexus: media marki w kopii do budowy szukane w podkatalogu aplikacji monorepo · autoryzacja: brak danych (przed wprowadzeniem zapisu) · `88b938142`
- 2026-10-14 · Nexus: plik środowiska etapu według układu (nexus_env_etapu) w nexus-cli i przedsionek-zaloz · autoryzacja: brak danych (przed wprowadzeniem zapisu) · `6a2708205`
- 2026-10-14 · Platforma: szablony jednostek procesów Nexusa (media, powiadomienia, porządki, alarmy) w main · autoryzacja: brak danych (przed wprowadzeniem zapisu) · `df798089a`
- 2026-10-14 · Nexus: test bramki klientów z atrapą budowy pulpitu · autoryzacja: brak danych (przed wprowadzeniem zapisu) · `bc3c34a4b`
- 2026-10-14 · Nexus: piaskownica ukrywa pamięci kont pod nową nazwą katalogu (accounts) · autoryzacja: brak danych (przed wprowadzeniem zapisu) · `a838e4f97`
- 2026-10-14 · Nexus: test limitów poczty zgodny z planem bez dławików (dokończenie przeniesienia 4f0f3b6a) · autoryzacja: brak danych (przed wprowadzeniem zapisu) · `6da9d85f0`
- 2026-10-14 · Nexus: nazwy plików sekretów etapów zgodne z P10.2 w skryptach deploy i testach · autoryzacja: brak danych (przed wprowadzeniem zapisu) · `03509875d`
- 2026-10-14 · Nexus: nazwy kont modelu account-N spójnie w testach kont i opisach · autoryzacja: brak danych (przed wprowadzeniem zapisu) · `091d5faf7`
- 2026-10-14 · test: testy zgodne z kodem i platformą po rundach 4–6 oraz zmianie nazw · autoryzacja: brak danych (przed wprowadzeniem zapisu) · `740679072`
- 2026-10-14 · refactor(deploy): nazwy jednostek i plików bramy zgodne z platformą (staging, cloud, mail-server) · autoryzacja: brak danych (przed wprowadzeniem zapisu) · `d26e52298`
- 2026-10-14 · Nexus: testy zbierane tak samo w każdym procesie pytest-xdist; ruff czysty · autoryzacja: brak danych (przed wprowadzeniem zapisu) · `c3f08c522`
- 2026-10-14 · Nexus: krok „sekrety” bramki uwzględnia wyjątki gitleaks całego monorepo · autoryzacja: brak danych (przed wprowadzeniem zapisu) · `96c4acb43`
- 2026-10-14 · P10.2–P10.4: nazwy kont, jednostek i ścieżek sekretów, zmiennych DANACO_* (łatki 14.10) · `41c21f5ec`
- 2026-10-14 · P11.15: clients.sh i testy wydań Nexusa na monorepo · autoryzacja: brak danych (przed wprowadzeniem zapisu) · `745dbc99a`
- 2026-10-14 · P11.15: skrypty wydań na monorepo (bez siblingów i git subtree pull) · autoryzacja: brak danych (przed wprowadzeniem zapisu) · `d39142b8f`
- 2026-10-14 · P11.15: zmiany robocze P10.2 z siblingów i drzewa main (nazwy plików sekretów EN, konto danaco-mail) · autoryzacja: brak danych (przed wprowadzeniem zapisu) · `f6b6879e3`
- 2026-10-14 · P11.15: dowiązanie etapu current w kodzie układu (nexus/layout.py, deploy/layout.sh, nexus-home-cli.sh, zapisz-poczte.sh) i testach · autoryzacja: brak danych (przed wprowadzeniem zapisu) · `a8ebab91a`
- 2026-10-14 · P11.15: dowiązanie etapu programu app prowadzi do current (mapa p11-c/mapa-app-current-nexus.tsv: 52 wiersze, 23 pliki; deploy/server-release/layout.sh nazwa_dowiazania) · autoryzacja: brak danych (przed wprowadzeniem zapisu) · `bec20bc21`
- 2026-10-14 · P11.15: nazwy W-I nałożone na treść siblingów (mapa p11-c/mapa-w-i-nexus-1.0.tsv: 47 wierszy, 29 plików) · autoryzacja: brak danych (przed wprowadzeniem zapisu) · `e6aee33a8`
- 2026-10-14 · Nexus 1.0: gniazdo brokera maszyn /run/danaco-vm-broker/api.sock · `576c09d10`
- 2026-10-13 · Zmiana nazw (W-I, E11d): nazwy plikow sekretow bramy staging w Caddy, instalacji i dokumentacji · autoryzacja: brak danych (przed wprowadzeniem zapisu) · `0b70e1adc`
- 2026-10-13 · Zmiana nazw (W-I, E11d): jednostki chmury i stagingu — szablony, skrypty, testy, Caddy i dokumentacja · autoryzacja: brak danych (przed wprowadzeniem zapisu) · `4d3e08616`
- 2026-10-13 · Zmiana nazw (W-I, E11c): danaco-poczta.service na danaco-mail-server.service w jednostce, skryptach, testach i dokumentacji poczty · autoryzacja: brak danych (przed wprowadzeniem zapisu) · `921ab1e1e`
- 2026-10-12 · fix(poczta): plan hosta przyjmuje None dla pola identyfikatora z nullable · `be6420858`
- 2026-10-12 · docs(zgodnosc): DPA zgodny z wpisem powierzenie i dokumentami prawnymi Home · `206861bc2`
- 2026-10-12 · feat(android): skrypt dopisujący odciski certyfikatów do assetlinks.json; porządek komentarzy godzin dostępu · `7bfcb1a1c`
- 2026-10-12 · feat(desktop): instalator Windows bez podpisu dozwolony, podpis gdy jest certyfikat · `7de6af6ba`
- 2026-10-12 · docs: rozmowy Nexus Mail zapisują się do pamięci konta; umowa silnika do oceny radcy · `be3fb0829`
- 2026-10-12 · docs(zgodnosc): DPA — akceptacja umów opisana jako do wdrożenia w Home, bez dopowiedzeń · `b10ed6667`
- 2026-10-12 · fix(dzienniki): format tekstowy maskuje też poświadczenia w adresach; przegląd dzienników zapisany w ROADMAPIE · `5d71363df`
- 2026-10-12 · docs(zgodnosc): umowy powierzenia przyjmowane polem wyboru w Nexus Home; inspektor bez zmiany · `11a4d4804`
- 2026-10-12 · docs: numery decyzji koordynatora w komentarzach i dokumentach zastąpione opisem rzeczy · `74ce125b5`
- 2026-10-12 · Runda piąta: dokumentacja zgody na wizerunek, migawek sesji i jednego asystenta; test wspólnej przestrzeni · `c5d55ee11`
- 2026-10-12 · Zgoda na przetwarzanie wizerunku (decyzja 64) i migawki sesji domyślnie przy S3 (decyzja 65) · `efc162720`
- 2026-10-12 · CHANGELOG: usunięte kody robocze; README portalu: adres aplikacji w wiadomościach · `511f13e74`
- 2026-10-12 · Dokumentacja wydań i SEO: nazwy plików bramy, adresy strony produktu i aplikacji · `a3aa509e4`
- 2026-10-12 · Dokumentacja: rejestr czynności, DPA, dostępność i plan usługi poczty zgodne z kodem i decyzjami · `72505ca95`
- 2026-10-12 · Zawinięcie wiersza w teście agregatów · `1929be542`
- 2026-10-12 · Adresy publiczne według bramy (decyzja 41): odsyłacze do aplikacji na app., strona produktu i portal na nexus. · `a1522a6bd`
- 2026-10-12 · Roadmapa: aktualizacja Desktop w kodzie; drobne poprawki dokumentów · `6e64c7673`
- 2026-10-12 · Dokumentacja: poczta hosta, wykazy README, CHANGELOG, zdarzenia konta · `6a1c41ab3`
- 2026-10-12 · README poczty hosta: plan bez limitów zależnych od planu (decyzja 37) · `f69337885`
- 2026-10-12 · Dokumentacja: przegląd względem kodu i decyzji; poprawione liczby, adresy, wersje i opisy nieaktualne · `61a437feb`
- 2026-10-12 · Odwołania do kart, rozdziałów planów i decyzji roboczych zastąpione opisem; stopki z licencją · `2aed792ee`
- 2026-10-12 · Komentarze i komunikaty: opis rzeczy zamiast kodów zadań i decyzji; ruff czysty · `880cda741`
- 2026-10-12 · Skrócenie komentarzy po zmianie odwołań do rejestru czynności · `e8b0b43fa`
- 2026-10-12 · Rejestr czynności: czynności pod nazwami zamiast numerów CZ · `2b349b2b5`
- 2026-10-12 · Lista kontrolna CLI: pozycje pod nazwami zamiast identyfikatorów wtyczki · `9ef05cbee`
- 2026-10-12 · Dokumentacja: nazwy zamiast kodów wymyślonych, metryka z twórcą spółki, LICENSE, stan bramy witryny · `b0aa5354e`
- 2026-10-12 · Poczta bez limitów zależnych od planu i stażu konta (decyzja 37), timer raportu marży (decyzja 56) · `cbcbd4101`
- 2026-10-12 · Zawinięcie wierszy dłuższych niż 110 znaków w kodzie z poprzednich rund · `c753ab00e`
- 2026-10-12 · feat(rodziny): godziny dostępu dziecka (access_windows w zasady-profilu, ustawienia dziecka, rewizja 0010) — decyzja 50 · `8089916c7`
- 2026-10-12 · docs: słownik wiążący (warstwa serwerowa i kliencka zamiast backend i frontend w prozie) · `72a5ee98a`
- 2026-10-12 · docs: odsyłacz do opublikowanej strony zaufania · `593b0fc2f`
- 2026-10-12 · docs: CHANGELOG rundy 4, rejestr czynności (decyzja 50) · `4912d29ab`
- 2026-10-12 · docs: uzupełnione wykazy README (backend, testy, deploy, frontend, poczta hosta) · `94e48420d`
- 2026-10-12 · docs: README zgodności, płatności i biblioteki komponentów według standardu katalogów · `eb7e95f2e`
- 2026-10-12 · docs: README zgodności, płatności i biblioteki komponentów według standardu katalogów · `275fa3832`
- 2026-10-12 · docs: README katalogów dokumentacji i tokenów według standardu, usunięte nieaktualne (rozdział witryny, szkice zaufania), blog o planach i usuwaniu danych zgodnie z decyzjami 33–37 · `4f9b02341`
- 2026-10-12 · docs: usunięte dokumenty nieaktualne (projekt 1.4, otwarta decyzja o nazwach skrzynek), zgodność bez projektów tekstów prawnych (decyzja 53), usuwanie konta według decyzji 35 i 36 · `55595e583`
- 2026-10-12 · docs: README katalogów deploy według standardu (chmura, claude, lejek, poczta); pulpit lejka oznaczony jako historyczny, raport marży w Home (decyzja 56) · `7778bddbf`
- 2026-10-12 · docs: izolacja narzędzi (decyzja 55), bez szyfrowania dysku (decyzja 54), README według standardu katalogów · `de8ca4059`
- 2026-10-12 · feat(narzedzia): izolacja programów domyślnie włączona z kontrolą w doctorze (decyzja 55); usunięta kontrola szyfrowania dysku (decyzja 54) · `5d97e043d`
- 2026-10-12 · Code CLI: NEXUS_CLAUDE_BIN wskazuje wersję przypiętą w magazynie Code CLI (claude-produkcja) · `8f10b76a1`
- 2026-10-12 · fix(konta): usunięcie danych obejmuje zadania modułów twórczych i obciążenia kredytów; zadania modułów zatrzymywane przed usunięciem · `006fdadb0`
- 2026-10-12 · docs(changelog): osobny sekret zdarzeń konta z Home · `9b1cccea8`
- 2026-10-12 · feat(konta): osobny sekret zdarzeń konta z Home (NEXUS_HOME_ZDARZENIA_SEKRET_FILE, ADR-0011 Home) · `97190460a`
- 2026-10-12 · docs: zdarzenia Home o koncie, usunięcie wpisów audytu, odesłanie do skrzynki konta (ROADMAPA, architektura, CZ-19, zgodność, CHANGELOG) · `3a2f940e2`
- 2026-10-12 · feat(poczta): Nexus nie zakłada skrzynek, odsyła do skrzynki konta Nexus Home (decyzje 33 i 34) · `886e02368`
- 2026-10-12 · feat(konta): zdarzenia Home konto_usuniete i dane_ponad_plan_do_usuniecia; kontrolowane usunięcie wpisów audytu konta (rewizje 0008, 0009) · `6dc0ad40e`
- 2026-10-12 · fix: poprawki po przebiegu testów (zmienne we wzorze, bramka shellcheck, README kroków, komentarze bez dat, dostęp Vite do schematu SSE) · `9d13b77c3`
- 2026-10-12 · fix(klucze): tryb ostrzegawczy nie zawęża zakresu narzędzi agenta; poprawki dokumentacji (README, CHANGELOG, komentarz 401) · `46c312e41`
- 2026-10-12 · fix(wylogowanie): token wylogowania wymaga exp i iat w oknie dwóch godzin; komentarz o zawężeniu reguły rewizji · `2971ff1fa`
- 2026-10-11 · chore(poczta): plan hosta odświeżony generatorem (forwardedHeaders, encryptionAtRest, MtaTlsStrategy) · `a8d4c9100`
- 2026-10-11 · feat(bezpieczenstwo): odbiorca wylogowania jednokrotnego z Home, retencja audytu jako decyzja otwarta, szyfrowanie dysku jako propozycja, dokumentacja · `83c060ea6`
- 2026-10-11 · feat(bezpieczenstwo): tryb ostrzegawczy kluczy istniejących, licznik prób w Valkey, narzędzia agenta w zakresie klucza (rewizje 0006, 0007) · `2eb452565`
- 2026-10-11 · Chmura: poprawiona ścieżka sekretu SSO w opisie sprawdzenia · `26b5399b9`
- 2026-10-11 · docs: ROADMAPA, BACKLOG, architektura, eksploatacja, README, cennik kredytów i zmienne zgodne z kodem · `b965484df`
- 2026-10-11 · docs: portal, poczta, rejestr czynności i mapa danych zgodne ze stanem kodu · `663ed5e99`
- 2026-10-11 · docs(integracje): Nexus One — porty drugiego toru, brama, assetlinks na domenie głównej, wykonane · `a39edf5c9`
- 2026-10-11 · fix(android): magazyn klucza urządzenia na AES-GCM z Android Keystore zamiast security-crypto · `cb0ea0867`
- 2026-10-11 · feat(porzadki): oznaczanie plików bez rozmowy, sprzątanie wektorów bez pliku, gotowość procesu roboczego, zamykanie strumieni SSE i metryki poziomu usługi · `9b3b57963`
- 2026-10-11 · refactor(kontrole): kontrola kopii zapasowej tylko informuje, bez ocen kopii (decyzja 10) · `5415bf7d6`
- 2026-10-11 · Sekrety etapu: zapis w miejscu bez wyścigu i zasiew chmura-token w przedsionku · `e55523dfb`
- 2026-10-11 · Sekrety etapu poza projektem: skrypty deploy i domyślne ścieżki w katalogu sekretów · `ef5b48362`
- 2026-10-11 · Moduł Sprzęt pokazuje termin klucza; dokumentacja etapu 6 zgodna z kodem · `4073f5b1f`
- 2026-10-11 · Skany kodu: wyciszenia z uzasadnieniem i sprawdzenie właściciela katalogu sesji przeglądarki · `84fe50ff6`
- 2026-10-11 · Kontrola szyfrowania dysku w doctor (NX-052) · `a84c07e9b`
- 2026-10-11 · Ograniczenie częstości żądań API w Valkey (NX-046) · `df1456040`
- 2026-10-11 · Narzędzia: audyt działań agenta, limity zasobów i izolacja plikowa programów (NX-042, NX-047, NX-048) · `9d2e73a55`
- 2026-10-11 · Dziennik audytowy oraz termin i zakres klucza urządzenia (NX-042, NX-043, NX-044) · `576c272ae`
- 2026-10-11 · Narzędzie srodowisko: pobranie wyniku renderu czekającego w strefie · `d1edfc6ca`
- 2026-10-11 · Zgodność z umowami: źródło rozmowy i odsyłacz zakupu według klienta tokenu, komunikat chmury z planu konta, bez zapasu planu asystenta · `597ce09fe`
- 2026-10-11 · Rodziny i organizacje: kody sekretu 401, awans administratora po usunięciu konta, punycode hostów, strony Nexus One w liście dozwolonych · `f3d6377ba`
- 2026-10-11 · Rodziny i organizacje: rewizja migracji 0004 z dziewięcioma tabelami, obsługa błędu nadzoru bez type: ignore · `14c6c1301`
- 2026-10-11 · Hak wydań wymaga jednostki procesu porządków na produkcji · `20c4eca09`
- 2026-10-11 · Fundament: poprawki po kontroli · `4b082a6f8`
- 2026-10-11 · Skalowanie i magazyn: poprawki po kontroli · `3fecade23`
- 2026-10-11 · Szablony jednostek procesów przeniesione do platformy, hak wydań odmawia promocji bez jednostek · `feb201cd5`
- 2026-10-11 · Test pełnej historii: typ tury użytkownika i zawężenie w asercji · `55f5676f7`
- 2026-10-11 · Teksty zgodne ze stanem, komentarz cennika, wykaz marki · `b98fa6902`
- 2026-10-11 · Przenikanie z Nexus One: formularz wydarzenia z adresu, Otwórz w Nexus One, POST wydarzenia · `f6c2ae059`
- 2026-10-11 · Dystrybucja klientów: podpis Authenticode hakiem, klucz Androida w sekretach, /pobierz z wydania, assetlinks · `2b8a885aa`
- 2026-10-11 · Wzór zmiennych środowiska: skalowanie, magazyn, kolejka · `19b13da4a`
- 2026-10-11 · Aktualizacja Desktop: latest.yml z podpisanego instalatora, włączenie tylko z nazwą wydawcy certyfikatu; kasowanie plików poza pętlą zdarzeń · `a027d1220`
- 2026-10-11 · Dokumentacja: skalowanie i magazyn, decyzje architektoniczne, stan Roadmapy i Backlogu, wykazy katalogów · `61fdb0e5c`
- 2026-10-11 · Praca wielomaszynowa i klienci: wersje minimalne, aktualizacja Desktop, push UnifiedPush na Androidzie, jedno źródło zdarzeń SSE, wdrożenie kroczące · `ec2935264`
- 2026-10-11 · Skalowanie i magazyn: interfejs magazynu z implementacją S3, kolejka z priorytetami i ponowieniami, rejestr gniazd w Valkey, procesy mowy, indeksujący i porządków · `1e09454d2`
- 2026-10-11 · Dokumentacja: stan po przeniesieniu do Home, migracje, procesy pomocnicze, alarmy, plan poczty na Stalwarcie · `7b67a1122`
- 2026-10-11 · Rodziny i organizacje: wykazy README modułu i testów · `b010ff278`
- 2026-10-11 · Fundament: migracje Alembic, zadania modułów w bazie, procesy media i powiadomień, obserwowalność · `ddaf9036f`
- 2026-10-11 · Rodziny i organizacje: członkostwo, zaproszenia, zasady profilu Chromium, katalog zasad, punkty dla panelu Home · `ce939b7ac`
- 2026-10-11 · Poczta hosta: plan z generatora stalwart-plan w dwóch etapach, POP3S/IMAP/ManageSieve, klucz API, sondy i listy DNSBL · `ee16f7e02`
- 2026-10-11 · Nexus 1.0: instalatory, jednostki poczty, plan Stalwarta, wzory env i testy wskazują $NEXUS_SECRETS_DIR wprost, polecenie właściciela 11.10 · autoryzacja: brak danych (przed wprowadzeniem zapisu) · `8e1197eaa`
- 2026-10-11 · ścieżka sekretu wprost, polecenie właściciela 11.10 · `5261626d0`
- 2026-10-10 · Miejsca Code CLI: właściwości jednostki ze spacjami w wartości · `a71e96ec3`
- 2026-10-10 · Pomocnicze funkcje modelu biorą program Claude z miejsc Code CLI · `d2d220e0f`
- 2026-10-10 · Studio projektowe w narzędziu srodowisko: operacje arkusz i renderuj · `001fd9676`
- 2026-10-10 · Ścieżki po przeprowadzce: wartości domyślne skryptów, montowanie /danaco-nexus i dokumentacja na układzie /danaco-nexus · autoryzacja: brak danych (przed wprowadzeniem zapisu) · `89cad7fa0`
- 2026-10-07 · Usunięcie kopii witryny z 28.09 z drzewa nexus · autoryzacja: brak danych (przed wprowadzeniem zapisu) · `27a9d42a7`
- 2026-10-14 · Scalenie: nexus-testy drugiego wykonawcy (stan bbdce9af: nexus-testy eb3b8f45 + 88b93814 + bbdce9af) do main przed oknem scalania · autoryzacja: brak danych (przed wprowadzeniem zapisu) · `1d29ac50c`
- 2026-10-14 · P11.15: scalenie siblinga nexus (main 576c09d1, gniazdo brokera maszyn) · autoryzacja: brak danych (przed wprowadzeniem zapisu) · `1865263e3`
- 2026-10-14 · P11.15: scalenie repozytorium samodzielnego nexus (f4598936) do katalogu nexus/ · autoryzacja: brak danych (przed wprowadzeniem zapisu) · `bf96bf338`
- 2026-10-10 · Wydanie nexus 2026-10-10_2358_nr-11 na produkcji (88ea824045eb) · autoryzacja: brak danych (przed wprowadzeniem zapisu) · `0e524e382`
- 2026-10-10 · Nexus: wydanie 2026-10-10_2338_nr-10 (subtree pull e8d991e6) · autoryzacja: brak danych (przed wprowadzeniem zapisu) · `f96861bd6`
- 2026-10-07 · Wydanie nexus 2026-10-07_0922_nr-8 na produkcji (5074e812286a) · autoryzacja: brak danych (przed wprowadzeniem zapisu) · `eef03a1a0`
- 2026-10-07 · Wydanie nexus 2026-10-07_0533_nr-6 na produkcji (3540fc4aeadc) · autoryzacja: brak danych (przed wprowadzeniem zapisu) · `06790c292`
- 2026-10-07 · Subtree nexus: agregaty SEO zgodne z serwerem · autoryzacja: brak danych (przed wprowadzeniem zapisu) · `342fb3ecc`
- 2026-10-07 · Subtree nexus: porządki po przeprowadzce · autoryzacja: brak danych (przed wprowadzeniem zapisu) · `3425a7a90`
- 2026-10-07 · Nexus: wydanie 2026-10-07_0208_nr-5 · autoryzacja: brak danych (przed wprowadzeniem zapisu) · `94fd80c27`
- 2026-10-06 · Nexus do nexus/ z pełną historią · autoryzacja: brak danych (przed wprowadzeniem zapisu) · `00a941431`

### [nr-11] — 2026-10-10

Wydanie `2026-10-10_2358_nr-11`, rewizja `88ea82404`; poprzednie wydanie: nr-10.

#### Rejestr commitów (1)

- 2026-10-10 · Agent: krótkie ścieżki gniazd mostu MCP i pośrednika sieci po przeniesieniu TMPDIR; nowy wzorzec strony · `88ea82404`

### [nr-10] — 2026-10-10

Wydanie `2026-10-10_2338_nr-10`, rewizja `e8d991e6c`; poprzednie wydanie: nr-8.

#### Studio projektowe w Nexusie (10.10.2026)

- **Narzędzie `srodowisko`, strefa `studio-projektowe`**: piaskownica z ekranem do projektów wizualnych
  (profile `grafika`, `strony`, `3d`, `animacja`, `wideo`). Strefę pośrednika (`studio-projektowe-<rodzaj>`)
  wybiera profil albo trwająca sesja rozmowy; operacje `start`, `polecenie`, `ekran`, `sterowanie`, `pobierz`,
  `zmien_profil`, `podglad`, `koniec`. Katalog projektu wskazuje wyłącznie serwer (projekt sesji Kod albo
  projekt konta po nazwie), pośrednik montuje go w piaskownicy tylko do odczytu; wyniki wracają do
  `wyniki-studio-projektowe/`. Limit: trzy piaskownice na konto. Model nie dostaje ścieżek serwera,
  gniazda ani hasła podglądu.
- **Studio projektowe, `arkusz` i `renderuj`**: `arkusz` zwraca modelowi arkusz podglądu pracy jako obraz
  z oceną maszynową (zapis w `wyniki-studio-projektowe/arkusze/`; `bez_obrazu` daje sam opis). `renderuj`
  zgłasza render finalny poza gniazdem (`.blend`, kompozycja HyperFrames, `.kdenlive`, `.mlt`) z ustawieniami,
  pokazuje listę z postępem i anuluje; wynik trafia do `renders/render-<id>/` projektu. Konto usługi jest
  wspólne dla klientów, więc zgłoszenia znaczy plik `renders/.zlecenia/<id>` w projekcie: lista i anulowanie
  obejmują tylko rendery projektu klienta, limit to dwa rendery w toku na projekt.
- **Podgląd na żywo w interfejsie**: `api/modules/studio_preview.py` (lista piaskownic konta, hasło VNC,
  WebSocket przekazujący noVNC; tożsamość zadania składa serwer z konta z sesji logowania, kontrola `Origin`,
  sesji i istnienia piaskownicy co 20 s) oraz panel „Studio” (`components/studio-preview`, przycisk
  „Pokaż ekran studia” w kroku narzędzia). Nowe zależności: `websockets` (backend, już w locku jako zależność
  uvicorn) i `@novnc/novnc` 1.7.0 (frontend, MPL-2.0).
- **Dostęp pośrednika do projektów klientów**: `deploy/studio-projektowe-dostep.sh <NEXUS_UZYTKOWNICY_DIR>`
  nadaje kontu `danaco-vm-api` przejście do katalogu `kod` etapu i odczyt jego drzewa (ACL, bez zmiany
  właścicieli i trybów; wykazu właścicieli nie czyta).

#### Rejestr commitów (99)

- 2026-10-10 · Bramka wydania: zgoda na zmianę strony produktu czytana bez grep -q pod pipefail · `e8d991e6c`
- 2026-10-10 · Test jednostek: raport marży z Nexus Home (nexus-home-cli marza) · `ed4bc41cf`
- 2026-10-10 · Wykaz maszyn: rodzaje piaskownic studia jako jedna maszyna studio-projektowe z instrukcją · `770e6f8c8`
- 2026-10-10 · Studio projektowe w Nexusie: strefa narzędzia srodowisko, podgląd ekranu klienta, dostęp pośrednika do projektów · `2b0541efc`
- 2026-10-10 · Strona produktu: kafelki o trzech maszynach wirtualnych i wirtualnym studiu projektowym · `7b7c47868`
- 2026-10-10 · Cenniki stron w kwotach netto, liczba programów jako hasło „ponad 1200” · `21a502dc4`
- 2026-10-10 · Strona produktu i portal: hasło „nawet 2 GB” miejsca w chmurze zamiast opisu zależnego od planu · `453cdbc1e`
- 2026-10-10 · Testy katalogu serwera: indeks skilli sprawdzany spójnością z katalogiem, wzorce przeprowadzki naprawione · `a916f463b`
- 2026-10-10 · Dokumentacja portalu: odsyłacz do listy kontrolnej poczty w dokumentacja/ · `eef4af57d`
- 2026-10-10 · Uprawnienia: opis bez limitów członka grupy · `73b6802d8`
- 2026-10-10 · Płatności: bez martwego widoku członka grupy w pasku i panelu wykorzystania · `587a1a009`
- 2026-10-10 · Lista kontrolna poczty: wiadomości okresu próbnego i grup odpadły z umową planów · `a33e8fe7e`
- 2026-10-10 · Kredyty: odmowa zlecenia konta bez planu prowadzi do wyboru planu, nie do dokupienia · `2e6a425af`
- 2026-10-10 · Lejek: stan pulpitu i raportu marży po przeniesieniu kont do Nexus Home · `38a69a74f`
- 2026-10-10 · Dokumentacja poczty i portalu: wiadomości i zmienne po przeniesieniu kont do Nexus Home · `04b405fb6`
- 2026-10-10 · Portal: usunięcie konta w panelu konta Nexus Home · `1775884e6`
- 2026-10-10 · Portal: rezygnacja z planu w panelu konta Nexus Home · `126ec573c`
- 2026-10-10 · Komunikaty synchronizacji: plany Professional i Ultra AI, zmiana planu w panelu Nexus Home · `a7619646b`
- 2026-10-10 · Płatności: konto bez przydziału widzi brak planu zamiast obietnicy dostępu startowego · `eca31efd5`
- 2026-10-10 · Dokumentacja płatności i lejka: przydziały, plany i zestawienia po przeniesieniu do Nexus Home · `18049ab4e`
- 2026-10-10 · README: konta i logowanie w Nexus Home, liczba narzędzi 71/57, bez nieistniejących poleceń CLI · `2fd264ba7`
- 2026-10-10 · Dokumentacja: model claude-opus-5-5 i limit 1440 min w README, bez nieużywanych zmiennych gości w .env.example · `51769664a`
- 2026-10-10 · Oczekujące działania: poprawka i odrzucenie sprawdzają stan pod blokadą, więc nie trafią do wiadomości w trakcie wysyłki · `2d6c75a8e`
- 2026-10-10 · vulture: wyjątki bez nazw z usuniętych modułów (demo, grupy, zgody, płatności przeniesione do Home) · `012098243`
- 2026-10-10 · Android: usunięte szablonowe testy Capacitora (pakiet com.getcapacitor.app, test bez zależności androidTest) · `a3c6fdd61`
- 2026-10-10 · Panel portalu: filtr statusu w zapytaniu, przed stronicowaniem (liczba i strony się zgadzają) · `d91ec60a6`
- 2026-10-10 · Wycinanie: punkt o złym kształcie albo nieskończona współrzędna daje 422 zamiast 500 · `239049741`
- 2026-10-10 · Studio i montaż: polecenia bez usuniętych i ukrytych narzędzi (media_process, video_compose, transcribe_audio, write_document) · `6a9e350c9`
- 2026-10-10 · Przeglądarka na żywo: utrata fokusu puszcza klawisze, które zostałyby wciśnięte w zdalnej przeglądarce · `81e85c06b`
- 2026-10-10 · Przeglądarka na żywo: unikalne identyfikatory pola adresu i zakładek, gdy dwa podglądy są obok siebie · `d6cb61fcc`
- 2026-10-10 · Podgląd WWW: Odśwież ładuje bieżącą stronę (także otwartą odsyłaczem w ramce) · `8ff7fae68`
- 2026-10-10 · Narzędzia: zapętlone nagrania mają przycisk wstrzymania (WCAG 2.2.2) · `d64149b92`
- 2026-10-10 · Wylogowanie usuwa zapisany układ paneli (identyfikatory rozmów, nazwy plików) · `fc3429ceb`
- 2026-10-10 · Paleta poleceń: Shift+Tab wraca do poprzedniego trybu · `1cb1191fd`
- 2026-10-10 · Checkbox: komunikat błędu pola wskazany w aria-describedby (WCAG 3.3.1) · `5aaa474f2`
- 2026-10-10 · Portal: przejście między Blogiem a Centrum wiedzy zaczyna listę od nowa (strona, filtr, wpisy) · `721eb47ae`
- 2026-10-10 · Wiedza: źródła i notatki poprzedniej kolekcji nie trafiają do bieżącej · `ca1993be2`
- 2026-10-10 · Poczta i Kalendarz: lista poprzedniego folderu albo zakresu dat nie zastępuje bieżącej · `aec685630`
- 2026-10-10 · Chmura: zawartość opuszczonego folderu i stare wyniki wyszukiwania nie nadpisują bieżących · `f94b8b376`
- 2026-10-10 · Pliki: spóźniona odpowiedź na starszy filtr nie nadpisuje bieżącej listy · `8a862e403`
- 2026-10-10 · Pliki: katalogu nie można przenieść do własnego podkatalogu (pętla w drzewie) · `76023083d`
- 2026-10-10 · Szyna zdarzeń: strumień wraca do powiadomień Redisa po jego przerwie zamiast odpytywać bazę do końca · `1569aa204`
- 2026-10-10 · Poczta: IMAP na porcie 143 przez STARTTLS, koniec wiersza w temacie nie psuje ani nie dopisuje nagłówków · `5039b87a6`
- 2026-10-10 · Interfejs: Ctrl+Enter w oknie podlega blokadom przycisku, dyktowanie nie otwiera drugiego strumienia mikrofonu · `4cc2767d0`
- 2026-10-10 · Poprawki z audytu: limit zadań naraz pod blokadą, pliki źródeł wiedzy zostają, dane lejka przy usuwaniu konta, wersja minimalna rozszerzenia · `26be253db`
- 2026-10-10 · Front: brak sieci nie wylogowuje i nie udaje wylogowania · `40712c71b`
- 2026-10-10 · Poczta: ponowna wysyłka po błędzie nie zakłada kolejnej oczekującej wiadomości · `df1ace0c6`
- 2026-10-10 · Front: blokada podwójnej wysyłki płatnych zadań · `76dcba5df`
- 2026-10-10 · Desktop: bez ścieżek sieciowych, poleceń na innym komputerze i zapisu pliku · `b00a0e6c8`
- 2026-10-10 · Narzędzia: konwersja LibreOffice w piaskownicy bez sieci · `141316273`
- 2026-10-10 · Wzór konfiguracji: model i limit czasu zadania zgodne z wartościami domyślnymi · `4a4d71fbc`
- 2026-10-10 · Tłumacz: tłumaczenie tekstu pobiera stawkę tłumaczenia i wymaga środków · `50153f2d3`
- 2026-10-10 · Push: adres subskrypcji tylko na publiczny serwer powiadomień · `86cbf8400`
- 2026-10-10 · Rozliczenie: wywołania narzędzi z gniazda MCP z pominięciem CLI · `8b0d11fdd`
- 2026-10-10 · Kod: operacje na plikach projektu bez wyjścia przez podmienione dowiązania · `981980631`
- 2026-10-10 · Sesje: terminal, przeglądarka na żywo i SSO chmury potwierdzają sesję w Home · `dd8c42e2f`
- 2026-10-10 · Strona produktu: dane strukturalne JSON-LD z ucieczką znaku < · `e7ec94321`
- 2026-10-10 · Front: adres powrotu po logowaniu odrzuca znaki sterujące · `e4a14102d`
- 2026-10-10 · Portal: zapis w panelu redakcji zachowuje noindex, canonical i og_image · `1067e6c98`
- 2026-10-10 · Pośrednik sieci: odmowa zamiast wyjątku przy niepoprawnej nazwie hosta · `87a9becc0`
- 2026-10-10 · Agent: świeży katalog przebiegu przy wznowieniu · `fc8ccef85`
- 2026-10-10 · Agenci: usunięcie własnego agenta obsługuje odpowiedź 204 i błąd · `5a0fda518`
- 2026-10-10 · Front: kanał ramki podglądu sprawdza kształt wskazanego węzła · `9bf6bc9e4`
- 2026-10-10 · Poczta: załączniki oczekującej wiadomości tylko z plików konta · `e4ade5c6a`
- 2026-10-10 · Front: zamknięcie rozmowy głosowej w trakcie rozpoznawania nie wysyła wypowiedzi · `f47b86746`
- 2026-10-10 · Front: spóźniona odpowiedź poprzedniej rozmowy nie nadpisuje bieżącej · `279266f34`
- 2026-10-10 · Front: dymek nieudanego zadania rozpoznaje stan failed z zaplecza · `fac1267eb`
- 2026-10-10 · Chmura: udostępnienia i miniatury tylko z przestrzeni konta · `a8d3b5369`
- 2026-10-10 · Układ katalogów Nexus 1.0: etapy w environments/, wersje w releases/, sekrety w secrets/ · `2af8f3e42`
- 2026-10-10 · Przeprowadzka: ścieżki serwera pod /danaco-nexus i opisy katalogów · `8d99e7c5c`
- 2026-10-10 · Przeprowadzka: docs/ prowadzi do dokumentacja/, tools/ prowadzi do narzedzia/ · `c59b3ba01`
- 2026-10-10 · Poczta: ścieżki po przeprowadzce (data/, logs/, app/config.json, sekrety w danaco-config/secrets/danaco-mail) · `825774515`
- 2026-10-10 · Ruch kroków: programy dźwięku rozpoznawane pod $NEXUS_PROGRAMS_DIR · `acc63e758`
- 2026-10-10 · Ścieżki po przeprowadzce: wartości domyślne skryptów, montowanie /danaco-nexus i dokumentacja na układzie /danaco-nexus · `1cf896437`
- 2026-10-10 · Poczta: jednostki i skrypty wdrożenia na ścieżkach /danaco-nexus · `06d0dfee1`
- 2026-10-08 · Agent: limit opisów MCP 32 000 znaków, bo drzewo dziedzin z wykazem maszyn ma już ok. 8,5 tysięcy · `b84684c29`
- 2026-10-08 · Zawinięcie wierszy po zamianie ścieżek usług, JDK usług w runtimes/java · `52a54980b`
- 2026-10-08 · Usługi Nexusa pod $NEXUS_SERVICES_DIR: katalog usług, JDK usług i testy zgodne z platformą · `152603e06`
- 2026-10-08 · Zawinięcie wierszy wydłużonych przez nowe ścieżki (ruff E501) · `ba9d40b1f`
- 2026-10-08 · Ścieżki środowiska po przeprowadzce: $NEXUS_HOST_ROOT/danaco-projects, $NEXUS_SERVICES_DIR, $NEXUS_PROGRAMS_DIR · `8a55b9234`
- 2026-10-07 · Pomiar czasu na stronie: skrypt /_o.js w index.html frontendu · `b246faa43`
- 2026-10-07 · Karty planów: przycisk w jednym wierszu, kwota mniejsza w rzędzie czterech kart · `390cd2b3b`
- 2026-10-07 · Teksty witryny po kontroli LanguageTool; prerender bez stron przeniesionych do Nexus Home · `3a886c384`
- 2026-10-07 · Cennik strony produktu w jednym rzędzie kart jak 01.10, plan bezpłatny wierszem pod kartami · `19389f8d5`
- 2026-10-07 · Backend bez wzmianek o koncie i okresie próbnym · `bc598b42a`
- 2026-10-07 · Karta plików na stronie produktu bez zmiany układu · `417d464be`
- 2026-10-07 · Część asystenta zamknięta bez planu z asystentem, liczby katalogu z rejestru · `2b6ed2a71`
- 2026-10-07 · Kontrola treści portalu bez konta próbnego w teście backendu · `defef0209`
- 2026-10-07 · Portal bez własnych dokumentów prawnych i treści o koncie próbnym · `b24200e69`
- 2026-10-07 · Treści portalu bez konta próbnego i dawnych planów · `99f1eca9d`
- 2026-10-07 · Strona produktu i portal na planach platformy Nexus · `c220e52b0`
- 2026-10-07 · Nexus bez konta próbnego, asystent według planu z Nexus Home · `cf3b30940`
- 2026-10-07 · README wydań: krok kontroli wyglądu strony produktu · `44845c1e5`
- 2026-10-07 · Bramka: pełna bramka przerywa bez kontroli wyglądu strony; opis różnicy wzorca wobec znacznika z 01.10 · `92dc3cb2e`
- 2026-10-07 · Bramka: ochrona wyglądu zaakceptowanej strony produktu (wzorzec 1440 i 390 px) · `ab85d88a4`
- 2026-10-07 · Witryna z 28.09 usunięta (decyzja właściciela 07.10): kod Astro, haki wydań i ich testy · `ab4692e8d`
- 2026-10-07 · Testy wydań: atrapa testów E2E platformy po przedsionku (WYDANIA_E2E) · `d4b61ac81`
- 2026-10-07 · Witryna: testy haków wydań na repozytorium próbnym, opis wydań w README · `3aa83fb1d`
- 2026-10-07 · Witryna: haki wydań we wspólnym standardzie (nexus-witryna), bramka języka na stronach witryny; stare skrypty wydań witryny i łatka usunięte · `866dd2ea1`

### [nr-8] — 2026-10-07

Wydanie `2026-10-07_0922_nr-8`, rewizja `5074e8122`; poprzednie wydanie: nr-6.

#### Rejestr commitów (10)

- 2026-10-07 · Test promocji: atrapa E2E platformy (WYDANIA_E2E) zamiast sudo i żywych przedsionków · `2886fee3a`
- 2026-10-07 · [witryna] Treści prawne 1.3.1 z aplikacji (4a8c4519) · `d0b3f1706`
- 2026-10-07 · Dokumenty prawne 1.3.1: konto, plany, płatności i grupy w Nexus Home · `4a8c45190`
- 2026-10-07 · Zakładanie konta w Home wraca do logowania Nexusa (next z adresem publicznym) · `39599503d`
- 2026-10-07 · Dokumentacja klientów i tabela adresów: aplikacja pod app.danaco-nexus.pl, Nexus Home pod domeną główną · `8d75e30e1`
- 2026-10-07 · Android: logowanie w Nexus Home i chmura w obrębie domeny danaco-nexus.pl po przejściu aplikacji na app. · `a74801a28`
- 2026-10-07 · Rozszerzenie: domyślny adres app.danaco-nexus.pl i przejście zapisanego dawnego adresu · `69762b406`
- 2026-10-07 · Cennik: limit pliku z ustawień Nexusa zamiast „NaN GB” · `8314f394e`
- 2026-10-07 · Desktop: domyślny adres app.danaco-nexus.pl, przejście zapisanego dawnego adresu, logowanie Home w oknie aplikacji · `40a52ece4`
- 2026-10-07 · SEO: agregaty z dziennika danaco-nexus.pl w nexus-home/produkcja/caddy (po przełączeniu domen) · `0a5f5bcac`

### [nr-6] — 2026-10-07

Wydanie `2026-10-07_0533_nr-6`, rewizja `3540fc4ae`; poprzednie wydanie: nr-5.

#### Rejestr commitów (20)

- 2026-10-07 · Testy wydań i jednostek: Nexus Home w targecie, budowa z origin/main jawnie w testach gita · `f11347ccf`
- 2026-10-07 · Rozliczenie z Home: wznowiona część przebiegu z własnym kluczem obciążenia, testy bez księgi Nexusa · `a5c17b103`
- 2026-10-07 · SEO: dziennik danaco-nexus.pl w nexus/produkcja/caddy (stan bramy sprzed przełączenia domen) · `99979a433`
- 2026-10-07 · Praca w toku, wstrzymana decyzją właściciela 07.10.2026 · `cadf9793b`
- 2026-10-07 · Testy usług plików, konta, przybornika, research i modułów twórczych na kontach Home; wzór środowiska pod Home · `5b8175121`
- 2026-10-07 · Android: aplikacja pod app.danaco-nexus.pl (Nexus Home na danaco-nexus.pl) · `11c5e47b5`
- 2026-10-07 · Android i rozszerzenie: konta Nexus Home · `1b8e3818c`
- 2026-10-07 · Interfejs: testy logowania w oknie aplikacji i konta w Ustawieniach · `9c0316e4c`
- 2026-10-07 · Bez kolejki usunięć Sync i sekretu Sync w Nexusie; instalacja i dokumentacja pod konta Home · `ccdfacda9`
- 2026-10-07 · Interfejs i witryna: porządki po kontach w Nexus Home · `df19a1b7d`
- 2026-10-07 · Interfejs: plan, dostęp i płatności przez panel konta Nexus Home · `a30766cde`
- 2026-10-07 · Dane kont usuniętych w Nexus Home znikają z Nexusa; testy kredytów na fasadzie nad Home · `ef91a9ae2`
- 2026-10-07 · SEO: agregaty z dziennika Nexus Home w układzie dzienników Nexus 1.0 · `dcf45f303`
- 2026-10-07 · Test dymny wydania sprawdza logowanie kontem Home zamiast hasła; testy indeksów bez tabel Stripe · `40019e59a`
- 2026-10-07 · Interfejs: logowanie kontem Nexus Home · `28ecff89a`
- 2026-10-07 · Poczta Nexusa bez wiadomości kont i płatności; testy skrzynek, stron i pułapów na atrapie Home · `e7ec90d93`
- 2026-10-07 · Testy kont na atrapie Home, adres powrotu przy nieudanym logowaniu, usunięte skrypty Stripe · `2bfa3b37c`
- 2026-10-07 · Konta Nexus Home: pakiet home, sesje i fasady kredytów (praca w toku, etapy 3-5) · `49b378ec9`
- 2026-10-07 · Porządki: bez jednorazowych skryptów, planów faz i wyników pomiarów · `c59eabbdc`
- 2026-10-07 · Klaster PostgreSQL: role etapów Nexus Home przez mapy pg_ident · `cdf318e90`

### [nr-5] — 2026-10-07

Wydanie `2026-10-07_0208_nr-5`, rewizja `3a45b7e91`; poprzednie wydanie: nr-4.

#### Rejestr commitów (5)

- 2026-10-07 · Bramka wydania: kod Pythona w krokach bez wcięcia · `9982798d0`
- 2026-10-07 · Test instalacji: repozytorium główne podane jawnie (budowa w kopii poza drzewem) · `23ac09804`
- 2026-10-06 · Ścieżki drzewa /danaco-projects/danaco-nexus-1.0 w kodzie, skryptach, testach i dokumentacji · `aa201a19a`
- 2026-10-06 · Wydania wspólnymi skryptami repozytorium głównego; platforma poza Nexusem · `c003ca77e`
- 2026-10-07 · [dns] Subdomeny aplikacji Nexus 1.0: nexus, one, poczta i ich przedsionki (#111) · `7f45506dd`

### [nr-4] — 2026-10-06

Wydanie `2026-10-06_2231_nr-4`, rewizja `a3b2a50c3`; poprzednie wydanie: nr-3.

#### Rejestr commitów (3)

- 2026-10-06 · [testy] Test powłoki portalu odporny na wolne ładowanie strony głównej pod obciążeniem · `a3b2a50c3`
- 2026-10-06 · [porządki] Opis łatek wydań witryny bez łatki CI · `09ed505e7`
- 2026-10-06 · [porządki] Usunięte łatki witryny już nałożone i łatka CI GitHuba · `b910804cc`

### [nr-3] — 2026-10-06

Wydanie `2026-10-06_2212_nr-3`, rewizja `f9eff4a10`; poprzednie wydanie: nr-2.

#### Rejestr commitów (1)

- 2026-10-06 · [kontrole] Skrzynka konta test-saldo w wykazie plików konfiguracji produkcji · `65172074a`

### [nr-2] — 2026-10-06

Wydanie `2026-10-06_2137_nr-2`, rewizja `17eae949d`; poprzednie wydanie: nr-1.

#### Rejestr commitów (1)

- 2026-10-06 · [deploy] Wersje przyrostowe: współdzielenie plików, 20 wydań do cofnięcia, wersja bazowa · `17eae949d`

### [nr-1] — 2026-10-06

Wydanie `2026-10-06_2123_nr-1`, rewizja `d5fb7f6c0`; poprzednie wydanie: 20261006-185828-b19fccaa.

#### Rejestr commitów (1)

- 2026-10-06 · [deploy] Czytelne nazwy wersji: data, godzina i numer wydania · `d5fb7f6c0`

### [20261006-185828-b19fccaa] — 2026-10-06

Wydanie `20261006-185828-b19fccaa`, rewizja `b19fccaaf`; poprzednie wydanie: 20261001-124942-6b56faec.

#### Konfiguracja Claude Code CLI agenta (plan naprawczy, część G; 02.10.2026)

- **Polecenia „/”**: lista dozwolonych w runnerze (`agent/commands.py`) zamiast przepuszczania
  wszystkiego — `/config`, `/model`, `/effort`, `/mcp`, `/heapdump` i inne zmieniające konfigurację
  albo konto silnika nie trafiają do CLI; skille pracy (`/simplify`, `/code-review`, `/security-review`,
  `/verify`, `/run`, `/init` w sesji Kod, `/compact`, `/goal`, `/recap`) działają; `/context`, `/usage`,
  `/status`, `/agents`, `/tasks`, `/insights`, `/help`, `/rename`, `/btw`, `/plan` wykonuje Nexus.
  Menu poleceń w polu wiadomości po wpisaniu „/” (`GET /api/polecenia`, grupy i opisy po polsku).
- **Instrukcja w plikach z granicą cache**: `--system-prompt-file` (rdzeń, zasady serwera
  `$NEXUS_RULES_DIR/nexus.md` z instrukcją właściciela, biblioteki i indeks programów nad
  `__SYSTEM_PROMPT_DYNAMIC_BOUNDARY__`, część konta pod nim), `--system-prompt-snapshot off` (wznowiona
  rozmowa dostaje bieżącą instrukcję), fragment trybu `--append-system-prompt-file`, podagenci
  `--append-subagent-system-prompt-file`, definicje podagentów w pliku.
- **Plik `--settings`** z wydania (`deploy/claude`): wygenerowany generatorem wtyczki
  `claude-code-konfiguracja`, z nakładkami Nexusa, walidatorem i listą kontrolną 28/28; między innymi
  `attribution: false` (commity w Kod bez podpisu), `disableAutoMode`, zakaz bypass, deny
  `Agent(model:*)`/`Agent(isolation:*)`, pamięć automatyczna wyłączona, TTL cache 1 h.
- **Tryb uprawnień jawny** (`dontAsk`, w Kod `acceptEdits`), effort według trybu, `--max-turns`,
  bez zdublowanego `--add-dir`; sesja Kod: zgoda na polecenia Bash z hooka `PreToolUse`
  (`deploy/claude/hooks/consent_bash.py`) zamiast szerokiej reguły.
- **Wbudowani agenci CLI wyłączeni** (`CLAUDE_AGENT_SDK_DISABLE_BUILTIN_AGENTS`), twardy limit
  równoległych podagentów i głębokości.
- **Izolacja kont**: `CLAUDE_CONFIG_DIR` i `CLAUDE_CODE_PROJECT_DIR_NAME` na konto Nexusa; piaskownica
  widzi tylko sesje swojego konta; zapis sesji ze starego układu przechodzi do katalogu konta przy
  następnej turze.
- **Anulowanie przez `interrupt`**: przerwana tura zostaje w zapisie sesji; SIGTERM dopiero po 10 s.
- **Konto Claude przyklejone do rozmowy** przy rotacji (`Conversation.meta["konto_claude"]`).
- Diagnostyka: kontrola „konfiguracja CLI agenta” (pliki wydania, zasady serwera, granica cache).

#### Piaskownica programów: zapis, klucze darmowych API, porządki katalogu (02.10.2026)

- **Klucze darmowych API** (`$NEXUS_API_KEYS_DIR`: pixabay, freesound, smithsonian) widoczne w piaskownicy tylko
  do odczytu — `pixabay`, `freesound` i `muzea-cc0` działają w `run_program`; reszta `$NEXUS_HOST_CONFIG_DIR` niewidoczna.
- **Zapis programów w piaskownicy** (audyt zapisu programów): zmienne `/etc/environment` wskazujące katalogi
  zapisu dostają katalog uruchomienia (`piaskownica.srodowisko_programow`), także w terminalu i poleceniach modułu
  Kod; pnpm, npm, Gradle i Maven piszą do **trwałej pamięci budów konta** (`<cache_dir>/budowy-kont/<konto>`,
  limit 6 GB, znika z kontem); Flutter dostaje zapisywalne kopie blokady i wtyczki Gradle
  (`flutter build appbundle`) w `run_program`, terminalu i CLI agenta; Chrome przez nakładkę z `--no-sandbox`
  (mmdc, marp, lighthouse), katalog gniazd `/run/user/<uid>` dla gpg-agent, `~/.bazelrc` z katalogiem
  wyjściowym Bazela poza projektem; pamięci kont serwera (`$NEXUS_HOST_CACHE_DIR/konta`) w piaskownicy puste;
  Java dostaje przekaźnik sieci (Maven: `MAVEN_OPTS` z transportem `wagon`, Gradle: `gradle.properties`).
- **ffmpeg 9** (`wideo/ffmpeg-9/program/bin`) zamiast usuniętego 7.0.2.
- **Katalog programów**: bez klientów płatnych API obrazu, wideo i mowy, XTTS-v2 i ACE-Step w Pythonie;
  muzykę i piosenki agent tworzy silnikiem C++ (`acestep-ace-lm` prowadzi do `acestep-ace-synth`).

#### Rejestr commitów (107)

- 2026-10-06 · [aplikacja] Tłumacz: odmowa z braku środków przy dokumencie pokazuje baner z dokupieniem i zmianą planu · `1f5e6a698`
- 2026-10-06 · [aplikacja] Kod: lista sesji projektu odświeża się po założeniu sesji w panelu obok · `9546efb1a`
- 2026-10-06 · [aplikacja] Poczta odświeża foldery, liczniki i listę sama, także po wysłaniu · `1b5dd9d29`
- 2026-10-06 · [aplikacja] Odmowa z braku środków odróżnia za mało na zadanie od wyczerpania i prowadzi do dokupienia albo zmiany planu · `0db4d23dd`
- 2026-10-06 · [aplikacja] Tłumacz łączy tłumaczenie jednego segmentu zwrócone zdanie po zdaniu · `61497d588`
- 2026-10-06 · [aplikacja] Tłumacz dzieli akapit dłuższy od partii na zdania · `73682a681`
- 2026-10-06 · [portal] Opis wylogowania urządzeń zgodny z polem wyboru przy zmianie hasła · `a959a475d`
- 2026-10-06 · [aplikacja] Tłumacz dokumentów nie pokazuje surowego wyniku CLI przy błędzie modelu · `aad6596a3`
- 2026-10-06 · [deploy] Rotacja sekretu Sync restartuje jednostkę Nexus One drugiego toru · `6939e0d6e`
- 2026-10-06 · [kontrole] Konta sprawdzeń po wdrożeniu w wykazie plików konfiguracji produkcji · `ed45493c3`
- 2026-10-06 · [aplikacja] Tłumacz dokumentów podaje treść CLI przez standardowe wejście narzędzia · `1439842f5`
- 2026-10-06 · [piaskownica] Pamięć pakietów Tectonic w pamięci budów konta · `a024f2626`
- 2026-10-06 · [testy] Test bezczynności po wyniku odporny na wolny start atrapy CLI · `da61a8ab9`
- 2026-10-06 · [kontrole] Konto testu dymnego i poczta przedsionka w wykazie plików konfiguracji · `432a1e608`
- 2026-10-06 · [deploy] Bez GitHub Actions: warunkiem promocji pełna lokalna bramka · `2be57b307`
- 2026-10-06 · [deploy] Promocja na produkcję bez czasu oczekiwania w przedsionku · `81bdc7ebd`
- 2026-10-06 · [deploy] Blokady npm: source-map-js 1.2.2, wyjątki osv dla postcss-selector-parser i sprintf-js · `afe8f7b62`
- 2026-10-06 · [deploy] Dzienniki Caddy w /danaco-services/logs zamiast /var/log/caddy · `56b3647f9`
- 2026-10-05 · [testy] Testy flag CLI i aliasu programu niezależne od plików serwera · `e9e9ce1b8`
- 2026-10-04 · [wydania] Sprzątanie bramki kończy najpierw rodzica testów w tle; testy bramki bez prawdziwego npx · `db62869a2`
- 2026-10-04 · [ci] Skrypty zgodne z shellcheck 0.9 runnera (SC2015) po rozszerzeniu zakresu kontroli · `cc5b5b9b6`
- 2026-10-04 · [aplikacja] Nieudany start CLI zamyka most MCP i usuwa katalogi zadania · `0fe2051cc`
- 2026-10-04 · [aplikacja] Cennik kredytów: zapis do pamięci modelu, dopłata czasowa narzędzi, minuty maszyn, szybka akcja i indeksowanie Research · `49a89e8cf`
- 2026-10-04 · [aplikacja] Szybka akcja: rezerwacja kosztu akcji w toku · `2db70ed2a`
- 2026-10-04 · [aplikacja] Zadania modułów twórczych płacą kredytami i działają we własnej puli wątków · `05d8bf5e9`
- 2026-10-04 · [aplikacja] Rejestr zadań modułów twórczych: miejsce zwalniają zadania zakończone · `04df4f628`
- 2026-10-04 · [zaleznosci] DOMPurify 3.4.16 i serialize-javascript 7.1.2, skan osv-scanner wszystkich blokad w bramce i CI · `1cb0e3c90`
- 2026-10-04 · [aplikacja] Wznowienie bez zapisu sesji CLI przekazuje modelowi treść zadania · `d7ab11122`
- 2026-10-04 · [aplikacja] Tłumacz przekazuje treść do CLI przez standardowe wejście · `9235cb035`
- 2026-10-04 · [aplikacja] Błędny wpis rejestru programów albo manifestu bibliotek nie zatrzymuje zadań · `24a8db284`
- 2026-10-04 · [wydania] Bramka: gitleaks git, sprzątanie katalogów tymczasowych także po błędzie · `4814d0ecd`
- 2026-10-04 · [aplikacja] Wznowiony przebieg nie płaci drugi raz za rozliczone narzędzia · `5c274cde6`
- 2026-10-04 · [aplikacja] Most MCP: limit połączeń i uruchomień serwera narzędzi na przebieg · `a88197b0f`
- 2026-10-04 · [ci] shellcheck wszystkich skryptów powłoki, Python 3.12 jak produkcja · `3509d1e2f`
- 2026-10-04 · [wydania] prune.sh --wykonaj przycina dziennik promocji do 90 dni · `d4f3716d3`
- 2026-10-04 · [aplikacja] Przeglądarka agenta w piaskownicy, bez środowiska serwera · `021e207a6`
- 2026-10-04 · [aplikacja] Katalog zadania usuwany w wątku, poza pętlą zdarzeń procesu roboczego · `4558fcdf8`
- 2026-10-04 · [aplikacja] Kontrola limitu czasu zadania czyta plik wartości bieżącego serwera (NEXUS_SERWER) · `1b66f59f8`
- 2026-10-04 · [aplikacja] Przebieg przerwany wyjątkiem poza obsługą kończy się błędem zamiast wisieć w running · `54957ec85`
- 2026-10-04 · [deploy] .env.example: wszystkie ustawienia aplikacji (zakomentowane wartości domyślne) i test kompletności · `f7e0f7f83`
- 2026-10-04 · [deploy] Limity pamięci i zadań w jednostkach usług Nexusa · `b28db9759`
- 2026-10-04 · [aplikacja] Poczta łączy się z adresem sprawdzonym w DNS · `8f83452d2`
- 2026-10-04 · [deploy] LanguageTool: kod 143 po SIGTERM to planowe zatrzymanie · `9ca035bc4`
- 2026-10-04 · [wydania] Jedna blokada zmian etapów na cały przebieg promocji, przedsionka i cofnięcia · `d553083ac`
- 2026-10-04 · [aplikacja] Usunięcie konta najpierw zatrzymuje jego zadania · `bc1648143`
- 2026-10-04 · [aplikacja] Błąd konta Claude rozpoznawany z pola error zdarzenia CLI, węższy wzorzec /login · `cab4c18c0`
- 2026-10-04 · [aplikacja] Kontrola „certyfikat poczty”: dobowy timer danaco-poczta-cert · `cee2477a5`
- 2026-10-04 · [aplikacja] Chwilowy błąd bazy nie wyłącza anulowania ani strażnika kredytów przebiegu · `0a6eaf044`
- 2026-10-04 · [aplikacja] Pozycja w kolejce liczy tylko zadania możliwe do podjęcia · `583b3bc0d`
- 2026-10-04 · [aplikacja] Usunięcie pliku w module Pliki usuwa jego fragmenty z bazy wiedzy · `ff1c170c1`
- 2026-10-04 · [aplikacja] Pobieranie stron odrzuca adresy samego serwera jak pośrednik sieci · `2fb24d009`
- 2026-10-04 · [aplikacja] Usunięcie konta portalu w jednej transakcji z jego danymi · `b8e9d6ee9`
- 2026-10-04 · [aplikacja] Pobieranie zadań z kolejki szeregowane blokadą doradczą PostgreSQL · `3a4139ada`
- 2026-10-04 · [deploy] instalacja.sh: przypięta suma SHA-256 Qdranta · `1f0c82664`
- 2026-10-04 · [aplikacja] Tryb Kod: git serwera w piaskownicy, odczyt .git bez dowiązań · `1174bceb1`
- 2026-10-04 · [wydania] Promocja: udane CI i PR, obserwacja 30 min, logowanie w teście dymnym produkcji · `8bd13ba51`
- 2026-10-04 · [deploy] zapisz-stripe.sh: umask 077, konto root albo usług, zapis atomowy, filtr wartości · `c032c64fb`
- 2026-10-04 · [aplikacja] Konto obowiązkowe w kontekście narzędzi, usłudze plików i bazie wiedzy · `42863a27a`
- 2026-10-04 · [aplikacja] Odzyskiwanie hasła wysyła wiadomość po odpowiedzi · `6953b350c`
- 2026-10-04 · [seo] Agregaty dziennika z kopii roota w /usr/local/sbin · `6925a72d8`
- 2026-10-04 · [deploy] Brama: CSP i ochrona ramek stron poczty, nagłówki na odpowiedziach błędów przedsionka · `e607dd553`
- 2026-10-04 · [aplikacja] Nieudany zapis rekordu wyniku usuwa plik z magazynu · `628e3e1e5`
- 2026-10-04 · [aplikacja] Zmiana hasła: wybór „Wyloguj mnie ze wszystkich urządzeń”, z nim cofnięte także klucze urządzeń · `537f3c5ca`
- 2026-10-04 · [deploy] Brama: 404 dla /nexus-one/* do uruchomienia Sync pierwszego toru · `dc87b476b`
- 2026-10-04 · [testy] Osobna baza PostgreSQL na proces xdist, pełny przebieg bramki przy zmianach wdrożenia · `0158e8eb0`
- 2026-10-04 · [aplikacja] Błąd narzędzia: stały komunikat z numerem zdarzenia, szczegóły tylko w dzienniku · `9da04f92c`
- 2026-10-04 · [aplikacja] Wyniki narzędzi agenta liczone do przestrzeni planu · `63ac5c281`
- 2026-10-04 · [aplikacja] Tryb Kod: .git projektu i drzewo sesji montowane z deskryptorów, bez dowiązań · `10ae9ca0e`
- 2026-10-04 · [aplikacja] Limit nieudanych logowań na konto i na sieć IPv6 /64 dla aplikacji i portalu · `1c15bd748`
- 2026-10-04 · [aplikacja] Sesja i klucz konta, którego nie ma w portalu, dostają 401 · `ca54cfa35`
- 2026-10-04 · [aplikacja] Zapis obrazu w innym formacie niż plik odrzucany kodem 415 · `98c118fa1`
- 2026-10-04 · [aplikacja] Kolejka usunięć Sync bez limitu prób, kontrole kolejki i serwera Sync · `d7f6476a3`
- 2026-10-04 · [deploy] Katalog gniazd wspólnych PostgreSQL dla serwera Sync Nexus One · `1af8f0661`
- 2026-10-04 · [aplikacja] Licznik nieudanych logowań bez narastania pamięci · `34656b321`
- 2026-10-04 · [aplikacja] Zapis treści pliku podmienia plik dopiero po zatwierdzeniu rekordu · `bdc4f9efc`
- 2026-10-04 · [aplikacja] Identyfikator procesu roboczego z losowym składnikiem · `38d6a073e`
- 2026-10-04 · [aplikacja] Kontrola cykliczna dwa razy dziennie, bez kontroli licencji narzędzi; timery kontroli i poczty obowiązkowe · `93d65c8ad`
- 2026-10-04 · [wydania] Promocja ostrzega o jednostkach systemd innych niż szablony wersji · `d5247a7e1`
- 2026-10-04 · [aplikacja] Usunięcie pliku kasuje jego miniaturę; sprzątanie miniatur bez pliku · `a5155480b`
- 2026-10-04 · [aplikacja] Logowanie liczy tyle samo weryfikacji Argon2 dla każdego loginu · `b166d8886`
- 2026-10-04 · [deploy] Klucz API Qdranta: zmienna w plikach etapów, instalacja i diagnostyka · `e20f83f66`
- 2026-10-04 · [aplikacja] Usunięcie danych Sync potwierdza tylko 200, 202 albo 204 · `6be427e88`
- 2026-10-04 · [deploy] Sekrety Caddy tylko w $NEXUS_HOST_CONFIG_DIR/caddy, bez dowiązań w $NEXUS_HOST_CONFIG_DIR · `73fbb319b`
- 2026-10-04 · [deploy] Poświadczenia OVH skryptu DNS z ~admin/.sekrety zamiast dowiązania w $NEXUS_HOST_CONFIG_DIR · `44bc90942`
- 2026-10-04 · [aplikacja] Orkiestracja (Workflow) w agencie Nexusa włączona, do 256 agentów naraz · `facadbbd4`
- 2026-10-03 · [aplikacja] Maszyny stref w instrukcji serwera narzędzi, srodowisko: wykaz i instrukcja maszyny obowiązkowa przed wejściem · `9b009e2b5`
- 2026-10-03 · [aplikacja] CLI agenta: granica instrukcji serwera MCP 16 000 znaków, żeby drzewo dziedzin nie było ucinane · `53bc73f4a`
- 2026-10-03 · [aplikacja] Opis program_instrukcja bez słowa „skill” w tekście dla klienta (LanguageTool) · `e925809f3`
- 2026-10-03 · [aplikacja] Podagent dostaje dziedziny programów hookiem SubagentStart, nie instrukcją systemową · `58c7ec114`
- 2026-10-03 · [aplikacja] Testy: dziedziny, spis dziedziny, opis programu i obowiązek opisu w run_program; katalog narzędzi interfejsu · `4f46291bd`
- 2026-10-03 · [aplikacja] Programy serwera dla agenta: dziedziny w instrukcji serwera narzędzi, programy dziedziny na żądanie, opis obowiązkowy przed uruchomieniem · `b8d892c4c`
- 2026-10-02 · [wdrożenie] Skrypty wydań bez uwag shellcheck (SC2015, SC2016) · `af33686fc`
- 2026-10-02 · [wdrożenie] Usunięcie pakietu katalog-naprawa (kopie plików /danaco/programy z naprawy 29–30.09) · `728da68e3`
- 2026-10-02 · wydania: wspólna pula kont prod/przedsionek to ostrzeżenie, nie błąd (decyzja właściciela); wymuszenie rozdziału przez NEXUS_WYMUS_ROZDZIAL_KONT=1 · `a606e4120`
- 2026-10-02 · [wdrożenie] przedsionek-zaloz: komunikat o puli kont zaczyna się od „token Claude” (test drugiego biegu) · `59088c9f4`
- 2026-10-02 · [wdrożenie] Rozłączne pule kont Claude produkcji i przedsionka · `80ee64c16`
- 2026-10-02 · [witryna] Liczba narzędzi w polskiej odmianie (82 narzędzia) — bramka LanguageTool · `526c3a686`
- 2026-10-02 · [aplikacja] Strefy środowisk: Android i Linux w narzędziu srodowisko, warstwy overlay zamiast kopii SDK · `82a17fc81`
- 2026-10-02 · [aplikacja] Runner: CLI z dowiązania startuje w piaskownicy spod ścieżki docelowej; /usage liczy nieudane zadania · `fee144d7f`
- 2026-10-02 · [aplikacja] /status i /tasks bez przebiegu, który odpowiada na polecenie · `ea5c7e712`
- 2026-10-02 · [aplikacja] Runner: kopia hooków bez praw wydania — kolejna próba na innym koncie Claude · `aac310c8a`
- 2026-10-02 · [aplikacja] Menu poleceń „/” w polu wiadomości (GET /api/polecenia) · `688d0335b`
- 2026-10-02 · [aplikacja] Konfiguracja CLI agenta: pliki instrukcji, --settings, polecenia „/”, izolacja kont · `5d2614a50`
- 2026-10-02 · [aplikacja] Windows dla modelu: narzędzie srodowisko (strefy środowisk), zapis SDK bez kopii programu · `fcef792cb`
- 2026-10-02 · [aplikacja] Piaskownica: Java przez przekaźnik sieci (Gradle i Maven) · `53306919c`
- 2026-10-02 · [aplikacja] Piaskownica: zapis programów, Flutter, Chrome, gpg, Bazel, trwała pamięć budów konta · `d55883e78`
- 2026-10-02 · [aplikacja] Piaskownica: klucze darmowych API; ffmpeg 9; katalog bez płatnych API, XTTS i ACE-Step w Pythonie · `d5c67de43`

### [20261001-124942-6b56faec] — 2026-10-01

Wydanie `20261001-124942-6b56faec`, rewizja `6b56faeca`; poprzednie wydanie: 20260929-010654-ab8663d.

#### Nexus One: logowanie OIDC i API przeglądarki (PR #54)

- **Dostawca OIDC** (`/.well-known/openid-configuration`, `/.well-known/jwks.json`, `/oauth/*`): kod z PKCE,
  rotacja refresh tokenów z wykrywaniem ponownego użycia, `revoke` i `end-session`; zakres i `resource`
  sprawdzane przed zużyciem kodu albo refresh tokenu; klient publiczny z niepustym sekretem dostaje 401.
  Klucze podpisu: `deploy/nexus-cli.sh oidc-klucze`. Szczegóły: `docs/architecture/NEXUS-ONE-OIDC.md`.
- **API Nexus One** (Bearer): `uprawnienia`, rozmowy i SSE, `/api/cloud/*`, `chmura/dostep` (hasło aplikacji
  Nextcloud urządzenia, usuwane przy wylogowaniu i cofnięciu), `zasady-profilu`, `kalendarz/nastepne`
  (zakres `nexus.calendar`). Konto bez aktywnego planu płatnego dostaje 402 `wymagana_usluga_nexus`.
  Kontrakt: `docs/integrations/nexus-one.md`.
- **Chmura testowa przedsionka**: osobny Nextcloud pod `https://test.danaco-nexus.pl/chmura`
  (`deploy/chmura/staging.sh`); Caddy w repozytorium zgodny z bramą.
- **Zaległości**: `nexus-cli konto-testowe --plan` zakłada aktywną subskrypcję planu; przycisk „Zobacz plany”
  przy kroku `browser_*` odrzuconym dla konta próbnego; serwery agenta jako osobne kopie w `$NEXUS_PROGRAMS_DIR`;
  `wgraj.sh` nie zostawia kopii zapasowych po udanym wgraniu.

#### Nexus One: rozmowy incognito i link z edycją

- **Rozmowy incognito** (`POST /api/conversations` z `{"incognito": true}`, sesja i Bearer): poza listą, eksportem
  konta, modułem Pliki, historią zadań i bazą wiedzy; kasowane z plikami i zapisem sesji CLI po `DELETE` albo po
  bezczynności (`NEXUS_INCOGNITO_BEZCZYNNOSC_MIN`, domyślnie 120, krok procesu roboczego co 5 minut). Kolumna
  `conversations.incognito`. Przełącznik i pasek „Incognito” w aplikacji.
- **Link z prawem edycji pliku** (`allow_edit` w `/api/cloud/udostepnienia`): Nextcloud 3 dla pliku, 15 dla folderu;
  zapis nowej wersji przez publiczny WebDAV, wybór „Tylko podgląd / Może edytować” w module Chmura.
  Kontrakt: `docs/integrations/nexus-one.md`, sekcja „Punkty dla przeglądarki”.

#### Serwer, dane i brama (naprawy po audycie, tor serwerowy)

- **Certyfikat poczty:** kopia z dowolnego katalogu wystawcy (zapasowy ZeroSSL), timer dobowy i kontrola
  portów 25/465/587/993 po każdej kopii (`deploy/poczta/PROBA-PRZEKAZNIKA.md`).
- **Jądro:** `kernel.yama.ptrace_scope = 1` z wdrożenia i kontrola doctor „ptrace”.
- **Jednostki:** aplikacja startuje po Valkey; sprawdzenie po zimnym starcie `deploy/serwer/po-starcie.sh`;
  utwardzenie zgodne z piaskownicą bwrap i limity pamięci — ocena `systemd-analyze security` od 8,3 do 3,0.
- **Baza:** rola aplikacji bez superużytkownika.
- **Przedsionek:** oddzielenie od produkcji — konto, rola bazy, własny Valkey, token Qdranta; za przełącznikami.
- **DNS:** gotowe rekordy CAA i harmonogram egzekwowania DMARC/MTA-STS; warianty dla nexus.mail.pl.
- **Programy agenta:** sumy SHA-256 w rejestrze i kontrola „sumy programów” (część w repozytorium).
- **Porządki:** test pilnujący braku układu starego serwera; dokumentacja na układ serwera.

#### Rejestr commitów (674)

- Rejestr nie jest wypisany: obejmuje 674 commity repozytorium samodzielnego Nexusa od wydania
  20260929-010654-ab8663d; zmiany opisują podsekcje powyżej. Wykaz: `git -C <korzeń repozytorium>
  log --no-merges --oneline ab8663d40..6b56faeca`.

### [2026-09-29] — wydanie 20260929-010654-ab8663d (naprawy po audycie)

Znacznik git wydań — po wprowadzeniu znacznika wydań. Wpisy torów innych niż serwerowy dopisują ich wykonawcy.

#### Serwer, dane i brama (tor serwerowy)

- **Qdrant z kluczem API** i kontrola doctor pytająca zawsze o `/collections`.
- **Powiadomienia** o upadku usług (`danaco-powiadom@`, `OnFailure=`) i kontrola cykliczna.
- **Przedsionek** bez wskazań na pliki produkcji i kontrola „ścieżki etapu”; kontrole „limit czasu zadania”
  i „pliki konfiguracji” z runbookiem rotacji sekretów; przegląd sekretów w katalogu programów;
  archiwa poza repozytorium.

### [2026-09-28] — wydanie 20260928-225754-d8c2131 i wcześniejsze wydania na serwerze

#### Bezpieczeństwo

- **Agent konta klienta nie pracuje bez piaskownicy (28.09.2026).** Gdy `bwrap` nie działał
  (brak pakietu albo zablokowane przestrzenie nazw użytkownika), proces roboczy zapisywał tylko
  ostrzeżenie i uruchamiał Claude Code CLI bez piaskownicy — agent każdego konta widział wtedy
  dysk serwera. Teraz, tak jak terminal modułu Kod, zadanie konta klienta kończy się od razu
  czytelną odmową, bez naliczenia kredytów; to samo przy wyłączniku `agent_piaskownica=false`,
  który zostaje narzędziem diagnostyki właściciela instalacji. `test_sandbox.py`
  z `NEXUS_WYMAGAJ_PIASKOWNICY=1` nie pomija się przy niedziałającym `bwrap`, tylko kończy błędem.
- **Agent konta klienta nie sięga już do danych innych kont (24.09.2026).** Serwer narzędzi
  wystawia te same narzędzia każdemu kontu, a kilka z nich nie było zawężonych do konta,
  dla którego pracuje agent: `cloud_browse`, `cloud_import` i `cloud_save` działały na korzeniu
  konta technicznego Nextcloud (pliki właściciela i przestrzenie wszystkich kont),
  `knowledge_read` i `knowledge_notes` czytały kolekcje, źródła i notatki wszystkich kont,
  a narzędzia przyjmowały plik dowolnego konta po numerze. W module Pliki kosz chmury
  pokazywał klientowi pliki usunięte przez innych i pozwalał je przywrócić. Sprawdzone w bazie
  produkcyjnej: żaden agent klienta nie wywołał narzędzi chmury ani bazy wiedzy, a baza wiedzy
  była pusta — luki nie zostały wykorzystane.
- **Powiadomienia push, szkice maili i zadania modułów należą do konta.** Zakończone zadanie
  wysyłało tytuł rozmowy na urządzenia wszystkich kont, lista oczekujących maili i usunięć
  wydarzeń pokazywała propozycje wszystkich kont (z adresatami i treścią), a stan zadania
  modułu twórczego dało się odczytać po numerze z innego konta. W produkcji nie było ani
  subskrypcji push, ani oczekujących działań. Pełny przegląd: `docs/compliance/isolation-accounts.md`.
- **Cofnięcie klucza urządzenia wylogowuje okno aplikacji, a zmiana hasła — pozostałe okna.**
  Okno aplikacji na Androidzie i w Nexus Desktop ma własną sesję (do 30 dni), niezwiązaną
  z kluczem urządzenia: po „Cofnij” w module Sprzęt zgubiony telefon dalej pracował w oknie
  i przy następnym otwarciu zakładał sobie nowy klucz. Klucz zapamiętuje teraz sesję, z której
  go założono, i jej cofnięcie tę sesję kończy; lista mówi przy kluczu, czy tak będzie (klucze
  sprzed zmiany i klucze dla rozszerzenia działają jak dotąd). Zmiana hasła — w aplikacji,
  w portalu i przy odzyskiwaniu — kasowała tylko sesje portalu; teraz kończy też sesje okien
  aplikacji i cofa klucze założone z tych okien (w aplikacji zostaje okno, z którego zmieniono
  hasło; klucze rozszerzeń zostają). Klucz okna zna tylko sesję, z której go założono — po
  ponownym zalogowaniu telefonu lista nie obiecuje już, że „Cofnij” wyloguje okno; pełne
  przepinanie klucza przy każdym logowaniu wymaga nowej wersji aplikacji na Androida.

#### Zmieniono

- **Indeks programów zamiast pełnego wykazu, instrukcje programów na żądanie (28.09.2026).**
  Pełny wykaz programów z opisem i przykładem zajmował ok. 54 tysięcy z 76 tysięcy znaków instrukcji
  agenta. Teraz instrukcja ma zwięzły indeks według dziedzin nowego układu `$NEXUS_PROGRAMS_DIR`
  (obraz, grafika, wideo, dźwięk, 3D, dokumenty, web, kod, bezpieczeństwo, serwery, Danaco,
  system) — nazwa, kilka słów opisu i znacznik `[s]`, gdy program ma pełną instrukcję (skill);
  aliasy jednego skilla i programy o tym samym opisie stoją w jednym wierszu, a programy
  systemu i pakietów Pythona — z samej nazwy. Indeks mieści się w 14 tysięcy znaków (opisy
  skracają się same, gdy katalog rośnie). Dziedzinę programu rozstrzyga pole rejestru, katalog
  skilla, prawdziwa ścieżka programu (także przez dowiązanie i nakładkę w `bin/`), a na końcu
  dział rejestru. Nowa stała sekcja „Środowisko pracy” mówi, co widzi piaskownica
  `run_program`, jak działa sieć, liczba wątków procesora, limity, położenie modeli
  i materiałów, ekran dla programów z oknem i brak kosza. Pełną instrukcję programu agent
  pobiera nowym narzędziem `program_instrukcja` (skille z `$NEXUS_PROGRAMS_DIR/katalog/skille`,
  mapa polecenie prowadzi do skill w `indeks.json` z generatora `deploy/serwer/indeks-skilli.py`);
  bez katalogu skilli indeks nie ma znaczników, a narzędzie mówi to wprost.
- **Agent bez gotowców — pracuje programami serwera (28.09.2026).** Decyzja właściciela: agent
  nie dostaje narzędzi, które robią pracę za model. Ma w instrukcji pełny wykaz programów
  serwera (ok. 540 pozycji z opisem i przykładem wywołania, budowany z katalogu
  `$NEXUS_PROGRAMS_DIR/katalog/rejestr` przy każdym zadaniu) i sam z nich korzysta przez
  `run_program`. Z rejestru zniknęło 40 nakładek (między innymi `generate_image`, `generate_music`,
  `voice_over`, `master_audio`, `print_ready_pdf`, `render_diagram`, `design_vector`,
  `design_compose`, `video_compose`, `colorize_photo`, `restore_faces`, `transcribe_speakers`,
  `pdf_*`, `media_process`, `web_screenshot`, `web_audit`, `site_optimize_assets`,
  `code_check`), część z nich po usunięciu z serwera gotowców `danaco-*`. `run_program`
  dostał parametr `strona`: szkic strony w katalogu roboczym, zmiany wracają do szkicu po
  zapisaniu wersji. Dostał też parametr `projekt`: projekt modułu Kod tylko do odczytu.
  Naprawione przy okazji: `sed -i` i `cp -p` w piaskownicy (dziedziczone ACL) oraz `rm`
  (w piaskownicy kasuje, a nie przenosi do kosza serwera).
  Czternaście zostało w kodzie, ale agent ich nie widzi (`nexus.tools.UKRYTE_PRZED_AGENTEM`),
  bo wołają je wprost moduł „Obrazy”, „Tłumacz” i pokaz dla gości. Instrukcja agenta wskazuje
  w każdym przepisie konkretny program. Kolejka ciężkich modeli, zgody na głos i wizerunek,
  oznaczanie treści AI i licencje przeszły do `run_program` i do instrukcji. Budowa witryn
  z Web Kitu woła generator samego zestawu. Przegląd „programów bez decyzji” zniknął.
  Szczegóły: `docs/LUKA-NARZEDZI.md`.
- **Biblioteki materiałów w instrukcji agenta, bez narzuconej drogi (28.09.2026).** Właściciel:
  biblioteki mają iść w setki i tysiące, a model sam wybiera najlepsze. Instrukcja ma spis
  bibliotek serwera liczony z dysku przy każdym zadaniu: 1029 szablonów otwartych i 54 biblioteki
  bloków, Web Kit (presety, motywy, 262 sekcje), 243 zestawy Iconify (412 tysięcy znaków) i 26
  kolekcji ikon 3D i animowanych, 2055 rodzin krojów do stron i 228 do projektów, 1044 biblioteki
  npm, grafika, ruch (tła WebGL, shadery, 459 animacji Lottie), dźwięk i przejścia wideo, 3D.
  `site_kit_catalog` szuka po całej kolekcji szablonów (`szukaj_szablonu`, `tylko_gotowe`),
  a nie zwraca już jednej listy „kilkudziesięciu”. Instrukcja przestała kierować do Web Kitu jako
  pierwszej drogi: agent porównuje kandydatów i wybiera szablon, sekcje, bibliotekę albo własny
  projekt. `nexus/libraries_server.py`.
- **Generator stron znika (28.09.2026, decyzja właściciela).** `site_from_kit` i `site_from_template`
  zniknęły. Agent sam wybiera szablon w kolekcji, ogląda go i układa stronę przez `run_program`
  z parametrem `strona`. Instrukcja mówi, jak złożyć stronę z gotowej witryny szablonu, ze źródeł
  albo z rdzenia Web Kitu. Moduł Strony nadal pozwala wskazać preset albo szablon, ale jako
  punkt wyjścia dla agenta, a nie polecenie dla narzędzia. Uwagi przed publikacją o zasobach
  z cudzych serwerów przeszły do `nexus/creative/notes_sites.py`.

#### Dodano

- **Korespondencja stała: 23 wiadomości e-mail w jednej oprawie (28.09.2026).** Wiadomości,
  które Nexus wysyła sam, mają szablony HTML i tekstowe (Jinja2, `multipart/alternative`,
  tryb jasny i ciemny, sygnet w nagłówku, dane spółki w stopce z `NEXUS_PORTAL_FIRMA_*`)
  z generatora `tools/mail/`. Poza czterema wiadomościami konta (teraz w nowej oprawie; zmiana
  hasła w aplikacji też powiadamia) dochodzą: nowe logowanie z nieznanego urządzenia, okres
  próbny i jego koniec, zakup planu z rachunkiem, odnowienie, zapowiedź odnowienia planu rocznego,
  zmiana planu, rezygnacja i wznowienie, koniec planu, nieudana płatność i potwierdzenie 3-D
  Secure, przedłużenie dostępu, dostęp na 85 % i wyczerpany (raz na okres), zaproszenie do grupy,
  odłączenie od grupy, przejęcie roli założyciela i zapowiedź zmiany dokumentów (polecenie
  `nexus-cli.sh zmiana-dokumentow`). Wiadomości ze zdarzeń idą przez kolejkę w bazie
  (`poczta_kolejka`) z kluczem jednoznaczności i ponowieniami procesu roboczego; nagłówki
  Reply-To (`NEXUS_PORTAL_MAIL_REPLY_TO`), Auto-Submitted i Content-Language. Webhook przyjmuje
  `customer.subscription.trial_will_end`, `invoice.payment_action_required` i `invoice.upcoming`.
- **Zaznaczanie obiektu myszką i moduł „Wycinanie” (28.09.2026).** Obiekt do wycięcia wskazuje
  człowiek: agent narzędziem `ask_user_selection` pokazuje w rozmowie zdjęcie albo pierwszą
  klatkę filmu, użytkownik klika obiekt, obszary do pominięcia albo rysuje ramkę, a agent liczy
  maskę programem `sam3` przez `run_program`, pokazuje nakładkę i pyta, czy pasuje. Osobny moduł
  „Wycinanie” robi to samo bez agenta (plik prowadzi do kliknięcia prowadzi do maska i podgląd, film: 12 klatek
  podglądu) i ma obok rozmowę, która dostaje plik i maskę jako załączniki.
- **Pliki robocze agenta nie trafiają do rozmowy.** `run_program` ma pole `do_wgladu`: próby,
  kanały i maski pośrednie agent ogląda w podglądach, a w rozmowie zostają tylko wyniki. Po
  zaznaczeniu obiektu agent pokazuje maskę i czeka na potwierdzenie, zanim zmieni obraz.
- **Programy bez uruchamiaczy `python-*` (28.09.2026).** Serwer zdejmuje uruchamiacze
  `python-*`, `moss-tts`, `comfyui`, `rife`, `rvm` i `wav2lip`. `run_program` przyjmuje teraz
  program podany pełną ścieżką z $NEXUS_PROGRAMS_DIR (na przykład `srodowiska/dzwiek/bin/python`), kolejka
  ciężkich modeli rozpoznaje je po ścieżce, także w skryptach bash, a piaskownica nie dostaje
  wspólnego ekranu serwera (`DISPLAY`) i ma własne katalogi numba i matplotlib.

- **Pisanie do Nexusa w trakcie pracy (27.09.2026).** Wiadomość wysłana, gdy agent pracuje,
  nie dostaje już odmowy „Poprzednie zadanie jeszcze trwa”: trafia do agenta zaraz po
  bieżącym kroku (CLI w trybie `--input-format stream-json`), stoi w jego turze z oznaczeniem
  „przeczyta po bieżącym kroku” prowadzi do „przeczytał”. Nieodebrana przed końcem pracy (koniec,
  zatrzymanie, restart) otwiera następne zadanie rozmowy — nie ginie. Wiadomość do zadania
  w kolejce dołącza do jego treści. `backend/nexus/annotations.py`, testy `test_annotations.py`.
- **Rozmowa głosowa obok zajętej rozmowy.** Głos uruchomiony, gdy bieżąca rozmowa pracuje,
  rusza w nowej rozmowie (równoległe zadanie), zamiast czekać na koniec cudzej pracy.
- **Wszystkie programy serwera w rozmowie (27.09.2026).** Na serwerze stoi ponad 500 programów,
  a agent widział tylko te z własnym narzędziem — na prośbę o piosenkę odpowiadał, że nie umie,
  choć kompozytor stał na serwerze od trzech dni. Teraz `server_programs` podaje spis z katalogu
  serwera (do czego służy program, kiedy go używać, przykład wywołania), a `run_program`
  uruchamia każdy z nich na kopiach plików z rozmowy w piaskownicy bez sieci: nuty i MIDI,
  zdjęcia RAW, 3D i CAD, dźwięk, PDF, dane, także kilka programów po kolei skryptem i programy
  okienkowe przez `xvfb-run`. Dla najważniejszych doszło siedem narzędzi dedykowanych —
  `generate_image`, `generate_music`, `voice_over`, `master_audio`, `print_ready_pdf`,
  `render_diagram` (D2, Mermaid i PlantUML) i `cut_silence` — z ustawieniami zawodowymi,
  kontrolą licencji wag na każdym wyniku i oznaczeniem treści AI. Ciężkie modele liczą po jednym
  naraz na całym serwerze, a przerwanie zabija też proces potomny nakładki, który liczy model.
  Tryb Kod dostał wskazanie spisu `$NEXUS_PROGRAMS_DIR/INDEKS.md`, a diagnostyka i bramka budowy —
  kontrolę „programy serwera”, która wypisuje programy dołożone na serwer, a jeszcze
  nierozpatrzone (`docs/LUKA-NARZEDZI.md`). Programy dostają środowisko systemu
  (`/etc/environment`: pełny `PATH`, położenia Rusta, Javy, Go, przeglądarek i modeli), więc
  skrypt znajduje je po nazwie; usługi w tle (postgres, qdrant) są dozwolone w obrębie skryptu.
  Internet idzie przez pośrednika, który wpuszcza tylko adresy publiczne — usługi serwera
  i sieci prywatne zostają poza zasięgiem programu.
- **Materiały portalu sprawdzone z kodem i opublikowane (24.09.2026).** Dokumentację, centrum
  wiedzy i blog napisano 21 września, ale do bazy — z której portal je pokazuje — trafiło tylko
  5 z 24 materiałów, i to w starszych wersjach. Każde twierdzenie wszystkich 24 materiałów
  porównano z kodem (ustalenia potwierdzane przez trzech niezależnych sprawdzających: 133 ze
  148), naniesiono poprawki, każdy plik sprawdził potem osobny kontroler, a na końcu cały
  zestaw — pod kątem sprzeczności między materiałami. Najczęstsze błędy: nazwy przycisków
  i układ ekranów, limity skrzynek pocztowych przypisane usłudze, której jeszcze nie ma,
  „rozdzielanie mówców” bez modelu na serwerze, obietnice wersji i synchronizacji we wszystkich
  planach, zakres danych przekazywanych do modelu. Wszystkie 24 pozycje są opublikowane.
- **Własna chmura dla planów z synchronizacją.** Konto z planem Pro albo Grupa dostaje przy
  pierwszym wejściu do chmury własne konto Nextcloud (`nexus-<konto>`) z limitem przestrzeni
  planu; pliki z dotychczasowego folderu przechodzą tam same. Logowanie do chmury, także
  z aplikacji Nextcloud na komputerze i telefonie, idzie przez Nexusa. Pozostałe plany pracują
  jak dotąd w module Pliki, a ekran synchronizacji mówi, w którym planie ją znajdą. Nowe konta
  Nextcloud zaczynają bez przykładowych plików. Kalendarze konta przechodzą do tego konta
  razem z wydarzeniami, więc w planach Pro i Grupa kalendarz synchronizuje się z telefonem
  przez CalDAV z loginem konta, a nie konta technicznego.

#### Poprawiono

- **Członek opłaconej Grupy widzi plan Grupa założyciela, a nie konto bez planu (28.09.2026).**
  Świeżo przyjęty członek widział w module Płatności „Konto bez wykupionego planu”, „Wybierz
  plan” i „Plan Osobisty”, choć serwer stosował już u niego limity planu Grupa. Teraz widzi
  „Plan Grupa — opłaca założyciel <nazwa>”, grupę, datę „opłacony do”, wspólny zakres pracy
  i zadania naraz oraz własne 2 GB; cennik jest tylko do wglądu, a pasek nad rozmową nie
  proponuje zmiany planu. Kasa odmawia członkowi zakupu i zmiany planu oraz przedłużenia
  dostępu (`409`, zanim cokolwiek trafi do Stripe) — wpłata trafiłaby na jego konto, z którego
  w grupie nic nie schodzi. Po wyjściu z grupy albo wygaśnięciu planu założyciela wraca zwykły
  widok własnego planu.
- **Plik większy niż wolne miejsce nie przechodzi już przez limit przestrzeni (28.09.2026).**
  Wysyłka sprawdzała tylko, czy konto jest już pełne: konto z 2047 MB z 2048 przyjęło plik
  5 MB, a jeden plik mógł przekroczyć przydział planu nawet o 2 GB. Teraz zapis urywa się
  na granicy wolnego miejsca z odpowiedzią `413`, częściowy plik znika z dysku, a rekord nie
  powstaje; pliki wysłane naraz z rozmowy rozstrzyga zajętość tuż przed zapisem. Komunikat
  odróżnia plik za duży od braku miejsca i radzi wyższy plan tylko wtedy, gdy któryś plan
  daje więcej miejsca (Pro i Grupa mają po 2 GB na osobę); wysyłka i import z chmury mówią
  tym samym zdaniem. Pasek przestrzeni w module Pliki liczy zajętość tak samo jak wysyłka —
  razem ze skrzynkami poczty.
- **Animacje w kartach narzędzi.** Karta kroku odtwarzała nagrania `motion/states/wideo` — plansze
  specyfikacji z tytułem, podpisami i miniaturą okna — przycięte do paska 112 px. Teraz gra
  kod referencyjny pakietu (`frontend/src/motion/states`, kopia 1:1 `motion/states/code`), wersja
  „duża” 160 px, tylko dla rodziny „praca agenta”. Nakładka upuszczania pliku dostała spinacz
  zamiast zmniejszonej planszy.
- **Rysunki `design_vector` bez fałszywych odmów.** Walidator odrzucał poprawne SVG:
  `xlink:href="#id"`, każdy obraz `data:` i komentarze z `--`. Teraz wolno odwołania do wnętrza
  pliku i osadzone obrazy rastrowe, komentarze znikają, gołe `&`, encje HTML i brakujące
  przestrzenie nazw są poprawiane, a kontrola działa też na drzewie po rozwinięciu encji
  (`u&#114;l(file:…)`, `<svg:script>`). Błąd składni wskazuje wiersz.
- **Usunięcie konta usuwa dane, a nie tylko logowanie.** Konto portalu jest kontem aplikacji,
  a jego usunięcie kasowało wyłącznie rekord konta i sesje portalu: rozmowy, pliki, baza wiedzy,
  strony, projekty i przestrzeń w chmurze zostawały na serwerze bez właściciela, a sesja okna
  aplikacji działała dalej do wygaśnięcia. Teraz znikają razem z kontem (zostają dokumenty
  rozliczeniowe). Konta z opłacanym planem nie da się usunąć przed rezygnacją z planu — inaczej
  Stripe pobierałby opłaty za konto, którego już nie ma.
- **Konta próbne znikają po dwóch dniach, jak obiecuje portal.** Nic ich dotąd nie sprzątało
  (w produkcji było ich 73). Proces roboczy usuwa raz na godzinę konta próbne starsze niż
  dwa dni i bez ważnej sesji, razem z rozmowami i plikami.
- Ekran synchronizacji kalendarza nie podaje kontom klientów loginu konta technicznego i przy
  odmowie pokazuje komunikat zamiast niekończącego się ładowania.
- Adres `danaco-nexus.pl` zawsze otwiera stronę produktu, także zalogowanym; aplikacja stoi
  pod `/czat`. Zalogowany widzi na stronie „Otwórz aplikację” zamiast „Zaloguj się”.
  Poprawka tej zmiany (331bb5d): „Nowa rozmowa”, zamknięcie rozmowy oraz Czat i Głos bez
  otwartej rozmowy prowadziły na „/”, czyli na stronę produktu — w oknie zostało pięć
  nawigacji do starego adresu. Wykryte próbą w przeglądarce na produkcji 24.09.
- Wyniki agenta i modułów twórczych zapisują się na konto zlecającego — klient mógł nie
  pobrać wyniku własnego zlecenia, bo plik należał do konta właściciela instalacji.
- Wpisy bazy wiedzy trafiają do indeksu z właścicielem; wcześniej wyszukiwanie filtrowane
  po koncie nie znajdowało ich wcale (`nexus-cli.sh przeindeksuj-wiedze` poprawia stare wpisy).
- Zmiana planu widoczna z wnętrza aplikacji: moduł „Twój plan” i pasek „Zmień plan”, gdy
  dostęp w okresie dobiega końca.
- **Webhook płatności na wspólnym koncie Stripe i w bieżącej wersji API.** Konto Stripe
  obsługuje też inne produkty, a zdarzenie bez rozpoznanego konta trafiało do właściciela
  instalacji — po podpięciu webhooka faktury i subskrypcje cudzych klientów zmieniałyby jego
  plan, fakturę i kredyty. Zdarzenie przypisuje się teraz wyłącznie do istniejącego konta
  Nexusa (metadane, klient Stripe z kasy), obce jest pomijane, a jego ładunek nie zostaje
  w bazie. Konto pracuje na wersji API 2026-06-24: faktura subskrypcji nie ma już pola
  `subscription` (jest w `parent.subscription_details`), pozycje — `price` (jest w
  `pricing.price_details`), kupon kodu rabatowego przychodzi jako identyfikator. Bez tego
  żadna opłacona faktura nie dawała przydziału, a kody rabatowe liczyły 0%. Plan przydziału
  bierze się z faktury, a nie z rekordu, który mógł jeszcze nie znać subskrypcji. Uwaga:
  webhooka Nexusa nie ma jeszcze na koncie Stripe (są tylko danaco-lex i e-kancelaria).
- **Plan Grupa — osiem zadań naraz na całą grupę**, jak w cenniku (dotąd liczone na osobę);
  przekazanie roli założyciela tylko osobie z opłaconym planem Grupa; limity chmury
  uzgadniają się po przyjęciu zaproszenia, a po zdarzeniu Stripe w tle, po odpowiedzi.
- **Członkowie planu Grupa mają limity planu Grupa.** Z grupy szła tylko pula pracy
  założyciela; zadania naraz, przestrzeń i synchronizacja brały się z własnej subskrypcji
  członka, czyli bez niej z zakresu próbnego (jedno zadanie, 100 MB, bez synchronizacji).
  Limit chmury członków idzie za zmianą subskrypcji założyciela i za wyjściem z grupy,
  a moduł „Twój plan” pokazuje limity, które serwer naprawdę stosuje.
- **Okres próbny daje zakres z cennika.** Faktura na 0 zł otwierająca 7-dniowy okres próbny
  dawała pełny przydział planu (2000), a cennik obiecuje zakres próbny (300); pełny przydział
  wchodzi teraz z pierwszą płatną fakturą. Przydział startowy konta bez planu to też zakres
  próbny — wcześniej samo założenie konta dawało pełny przydział planu Osobisty.
- Poczta na telefonie ma przycisk „Skrzynki i ustawienia” — lewa kolumna z nim znika na
  wąskim ekranie, więc skrzynki nie dało się dodać ani odłączyć.
- Paleta poleceń (Ctrl + K) zawęża listę do wpisanego tekstu, bez względu na wielkość liter
  i polskie znaki; wyszukiwarka „Wszystkie moduły” znajduje „Głos” po wpisaniu „glos”.
- Teksty, które obiecywały więcej niż aplikacja: opis planu Osobisty („własny adres e-mail” —
  w przygotowaniu), „podział na mówców” (brak modelu na serwerze), przeniesienie pracy
  z konta próbnego na zwykłe konto (w FAQ strony produktu), „przestrzeń na pliki i pocztę”
  (poczta zostaje u dostawcy), odpowiedź „Kto widzi moje pliki?”, opis pola Firma, warunek
  „zadanie dłuższe niż chwila” przy powiadomieniach, adres w komunikacie mikrofonu (`/czat`),
  ekran „nie jest jeszcze podłączony” w Chmurze i Kalendarzu (przyczyną jest konfiguracja
  serwera, nie konto próbne), podpowiedź wyszukiwarki narzędzi dająca pusty wynik.

#### Dodano

- **Strona produktu przestała pobierać pakiet okna aplikacji.** Wyprzedzające pobranie
  `Workspace` dołożono po to, żeby zalogowany nie oglądał zasłony na czas ściągania pakietu —
  ale stało bez warunku, więc płacił za nie **każdy**, także ktoś, kto pierwszy raz wszedł
  na stronę produktu i nigdy się nie zaloguje. Pomiar Lighthouse'em (profil mobilny,
  dławienie łącza): `Workspace-*.js` to 560 kB i największe pobranie strony publicznej,
  więcej niż oba nagrania hero razem. Teraz pakiet wyprzedza tylko pod adresem aplikacji
  (`/c/…`, `/m/…`, `/wyprobuj`) albo gdy na tym urządzeniu ktoś już był zalogowany — ślad
  w `localStorage`, wyłącznie jako podpowiedź wydajnościowa. Brak śladu (prywatne okno,
  wyczyszczone dane) niczego nie psuje: pakiet pobiera się wtedy po odpowiedzi o sesji,
  z zasłoną ekranu startowego. Ślad kasuje wyłącznie odpowiedź `401` — zerwane łącze ani
  błąd serwera nie są wylogowaniem i nie mogą zabierać wyprzedzenia komuś, kto ma konto.

- **Bramka wydania sprawdza, czy testowała ten sam kod, który wydaje.** Bramka liczy
  kilkanaście minut i czyta drzewo robocze w kilku momentach: pytest na początku, testy
  interfejsu w środku, budowa na końcu. Gdy źródła zmienią się w międzyczasie, wydanie
  powstaje z innego kodu niż ten, który przeszedł testy — a znacznik niesie tylko skrót
  commita, więc po artefakcie tego nie widać. Zdarzyło się to 21 września trzy razy w ciągu
  godziny i za każdym razem po cichu. Bramka liczy teraz sumę kontrolną treści plików
  źródłowych na starcie i sprawdza ją ponownie przed skopiowaniem artefaktu; różnica
  przerywa budowę z komunikatem zamiast wydawać niesprawdzony kod. Koszt: 16 ms na
  9 MB źródeł, dwa razy na bieg. Dwa pliki odtwarzane przez haki budowy
  (`frontend/src/tokens.css`, `frontend/src/data/tools.ts`) są z pomiaru wyłączone.

- **Wydanie zabiera ze sobą źródła klientów.** Artefakt miał dotąd `frontend/dist` — kod
  zbudowany, bez map źródeł — i nie dawało się z niego odtworzyć tego, z czego powstał.
  Kopia zapasowa serwera obejmuje dane użytkowników, nie repozytorium, więc jedynym
  miejscem, gdzie żyły źródła, było drzewo robocze na jednym dysku, z ponad dwustu
  sześćdziesięcioma zmienionymi plikami poza commitami. Teraz każde wydanie niesie katalog
  `zrodla/`: `frontend/src`, skrypty budowy, `desktop/src`, `extension` i `android/scripts`.
  Koszt to niecałe 3 MB przy wydaniu ważącym ok. 7 MB. Materiały źródłowe (`landing/`
  395 MB, `motion/` 114 MB) zostają poza wydaniem — ich wynik jest już w `frontend/dist`.

- **Bramka wydania sprawdza sekrety.** Klucz wpisany do repozytorium „na chwilę”
  zostaje w historii na zawsze i zauważa się go dopiero po wycieku — dziś ten produkt ma
  już klucz Stripe, więc rzecz przestała być teoretyczna. Nowy pierwszy krok bramki to
  `gitleaks detect` na całej historii: ćwierć sekundy na 115 commitów. Skan zgłaszał dotąd
  dziesięć trafień, wszystkie fałszywe (hasła kont testowych i jedna stała w skrypcie
  zasobów) — a skan, który zawsze świeci na czerwono, przestaje cokolwiek znaczyć.
  `.gitleaks.toml` zawęża **wyłącznie** regułę ogólną i **wyłącznie** w tych plikach;
  prawdziwy klucz w pliku testu nadal zatrzymuje bramkę, co sprawdzono podstawionym
  tokenem GitHuba. Bez `gitleaks` na ścieżce krok mówi o pominięciu i idzie dalej.

- **O nowej wersji aplikacja mówi także na telefonie.** Komunikat „nowa wersja” miał
  dotąd jedno miejsce: przycisk w stopce panelu rozmów. Pomiar na zbudowanym interfejsie
  pokazał, że na szerokości 390 px panel ma `visibility: hidden` — a telefon jest
  podstawowym miejscem tej aplikacji, bo klient to instalacja PWA. Użytkownik telefonu
  dowiadywał się o aktualizacji wyłącznie wtedy, gdy sam otworzył szufladę z historią
  rozmów; service worker sprawdza wersję co godzinę, więc gotowa aktualizacja mogła czekać
  dowolnie długo. Pasek stoi teraz nad rozmową, obok pasków „brak połączenia” i „konto
  próbne”, na każdej szerokości. Nie znika sam — odświeżenie przeładowuje aplikację, więc
  decyzję podejmuje użytkownik („Odśwież” albo „Później”).

- **Treść, która dochodzi w oknie aplikacji, wchodzi kaskadą.** Pomiar na wydaniu
  `20260921-100926-f0a53ff`, kliknięciem w pasku modułów, potwierdził, że sama zmiana
  modułu rusza się jak trzeba — jedenaście animacji w szczycie, pełne przejście widoku.
  Ale to, co przychodzi chwilę później, pojawiało się skokiem: siatka plików po odpowiedzi
  serwera, karty stron, gotowy obraz po pracy narzędzia. Komponent kaskady
  (`frontend/src/ui/stagger.tsx`) miał komplet testów i nie był w aplikacji użyty ani
  razu — żył wyłącznie na stronie produktu i w portalu. Teraz obejmuje siatkę plików,
  karty stron, blok wyniku w Obrazach i wyniki wyszukiwania w Bazie wiedzy. Kaskada trzyma się kluczy Reacta, więc przy
  filtrowaniu listy animują się tylko nowe pozycje, a te, które już były, stoją.
  Granica jest świadoma: treść montowana **razem** z widokiem ruchu nie dostaje, bo
  biegłaby równolegle z przejściem — dwa ruchy na jednej zmianie czytają się jak usterka.
  Pomiar na zbudowanym interfejsie pokazał, że sama ostrożność w doborze miejsc nie
  wystarcza: przy szybkiej odpowiedzi serwera lista bywa na miejscu od razu i kaskada
  ruszała razem z przejściem (osiem pozycji przez pierwsze 480 ms). Kaskada milczy teraz
  na czas przejścia i rusza dopiero po nim — zmierzone: 0 animacji w trakcie przejścia,
  8 w chwili jego końca.

- **Diagnostyka pilnuje miejsca na dysku i liczby wydań.** Każde wydanie waży ok. 0,65 GB,
  a powstaje ich po kilkanaście dziennie; nic ich nie kasuje samoczynnie — `prune.sh`
  uruchamia człowiek. Brak miejsca odbija się naraz na bazie i pracy
  agenta, a widać go dopiero po awarii. Nowa kontrola „miejsce na dysku” podaje wolne
  miejsce, liczy wydania i przy ponad dwudziestu podpowiada sprzątanie; poniżej 10%
  wolnego zgłasza błąd. Dziś: 363 GB wolnego (39%), 89 wydań.

- **Diagnostyka pyta, czy nie sprzedajemy funkcji, której licencja zabrania sprzedaży.**
  `find_faces` działa na modelach InsightFace o licencji **wyłącznie niekomercyjnej**.
  Dopóki produkt nie był sprzedawany, warunek był spełniony; przestał być w chwili wpisania
  klucza Stripe — i nikt tego nie zauważył, bo nic się nie zepsuło. Nowa kontrola „licencje
  narzędzi” zgłasza błąd, gdy sprzedaż jest włączona, a w rejestrze stoi narzędzie z tego
  wykazu. Sprzeczność jest teraz widoczna przy każdym wdrożeniu, a nie tylko w dokumencie
  zgodności. Rozstrzygnięcie (model komercyjny, zgoda autorów albo wyłączenie funkcji)
  pozostaje decyzją właściciela.

- **To samo dla obietnicy o przestrzeni.** Cennik na stronie idzie z serwera, ale zdanie
  „1 GB w planie Osobistym, 2 GB w Pro, 10 GB w Grupie” jest wpisane w tekst na stałe —
  zmiana pojemności w katalogu planów nie ruszyłaby go. Nowy test wymaga, żeby dla każdego
  planu z katalogu tekst strony podawał jego nazwę i jego pojemność. Dziś zgadza się
  w trzech planach na trzy.

- **Obietnica „101 narzędzi” na stronie nie miała żadnego zabezpieczenia.** Katalog narzędzi
  w interfejsie powstaje ze skryptu, ale nic nie pilnowało, żeby go po dołożeniu narzędzia
  uruchomić — a liczba wchodzi wprost w zdania sprzedażowe i w nagłówek „Zobacz wszystkie N”.
  Nowy test porównuje katalog strony z rejestrem narzędzi serwera: zgłasza i brakujące
  pozycje, i rozjazd liczby. Dziś zgadza się co do jednego: 101 = 101.

- **Błąd w danych żądania pokazywał się jako „Błąd serwera (422)”.** Domyślna odpowiedź
  FastAPI na nieprawidłowe dane to lista obiektów z angielskim opisem („Input should be
  a valid integer…”). Interfejs bierze treść błędu tylko wtedy, gdy jest napisem, więc
  z tego zostawało użytkownikowi „Błąd serwera (422)” — komunikat **nieprawdziwy** (to nie
  serwer się pomylił, tylko dane) i nic nie mówiący. Odpowiedź ma teraz polskie zdanie
  ze wskazaniem pola **i powodu** („Pole «strona» musi być liczbą.”, „Brakuje pola «email».”,
  „Pole «text» jest za długie.”), a wykaz pól zostaje osobno, do diagnozy.

- **„Wybierz zagadnienie ze spisu obok” — na telefonie obok niczego nie było.** Spis treści
  dokumentacji stoi obok tekstu dopiero na szerokim ekranie; na telefonie jest **nad** nim.
  Zdanie kazało więc szukać czegoś, czego w tamtym miejscu nie ma. Teraz brzmi „ze spisu
  treści” i jest prawdziwe w obu układach. Ta sama pomyłka była jeszcze w dwóch miejscach:
  w twórcy stron („zobaczysz efekt na żywo **obok**” — poniżej szerokości `lg` podgląd
  siedzi w zakładce, nie obok) i w synchronizacji chmury („zeskanuj kod QR **obok**” —
  kod stoi w osobnej sekcji **nad** kartami platform, na każdej szerokości).

- **Szukanie znaku `%` oddawało wszystko.** Wyszukiwanie plików (`/api/pliki?q=…`)
  i notatek w module Badania wstawiało tekst od użytkownika wprost do wzorca `LIKE`.
  `%` i `_` są tam znakami wieloznacznymi, więc zapytanie „50%” zwracało **wszystkie**
  pozycje, a „raport_2026” trafiało też w „raport-2026”. Oba miejsca zasłaniają teraz
  te znaki. To samo dotyczyło **znacznika** na portalu: słowa zapytania przechodzą przez
  filtr, który przepuszcza tylko litery i cyfry, ale znacznik szedł do wzorca prosto
  z adresu — `?tag=%` pasowało do każdej pozycji w bazie.

- **Wyszukiwarka portalu nie znała polskiej odmiany.** Dopasowanie działa od początku
  wyrazu, a polszczyzna odmienia końcówki — więc klient piszący „faktury” **nie znajdował**
  artykułu, w którym stoi „fakturach”, bo żadne z tych słów nie jest początkiem drugiego.
  Sprawdzone na przedsionku: „faktury” prowadzi do 0 wyników, „faktur” prowadzi do 1, „fakturach” prowadzi do 1.
  Obok całego słowa próbujemy teraz jego rdzeni (najwyżej dwie litery krócej, nie poniżej
  czterech znaków), więc „umowa” trafia w „umowy” i „umowie”, a „faktury” w „fakturach”.
  Krótkich słów („ai”, „ocr”, „kody”) nie skracamy wcale. Ocena trafności liczy się z tych
  samych rdzeni — inaczej pozycja znaleziona rdzeniem spadałaby na koniec listy.

- **Mapa modułów na portalu nie wymieniała Płatności.** Artykuł „Co gdzie znajdziesz” jest
  pierwszym miejscem, do którego zagląda klient, który czegoś nie może znaleźć — a brakowało
  w nim akurat tego modułu, w którym załatwia się subskrypcję i faktury. Moduł dopisany,
  a nowy test pilnuje, żeby każdy moduł z rejestru interfejsu miał w tym artykule swój wiersz.
  Przy okazji w `deploy/wydania/README.md` stoi teraz wprost, że poprawka w pliku sama nie
  dochodzi do klienta: portal czyta bazę i materiały trzeba wczytać poleceniem.

- **Udostępnianie do Nexusa z innych aplikacji ma wreszcie testy.** Web Share Target to
  wejście ogłoszone w manifeście PWA: system pokazuje Nexusa na liście „Udostępnij”,
  service worker odkłada treść do pamięci podręcznej, a okno ją stamtąd odbiera. Cała ta
  droga nie miała ani jednego testu, a gdy się zepsuje, udostępnienie kończy się pustą
  rozmową i niczym więcej. Przy okazji naprawiona usterka, którą te testy odsłoniły:
  nazwa pliku wracała przez `decodeURIComponent` **bez zabezpieczenia**, a ta funkcja rzuca
  wyjątek na niepełnym kodowaniu (samotny „%”). Service worker zawsze koduje nazwę, ale to
  osobny plik z własnym cyklem życia — po wydaniu w przeglądarce jeszcze przez chwilę
  pracuje poprzednia wersja. Jedna taka nazwa przewracała **całe** odebranie, razem
  z pozostałymi plikami i tekstem. Cztery nowe przypadki: bez znacznika w adresie nic się nie dzieje,
  plik i tekst wracają (z nazwą rozkodowaną z nagłówka), adres wraca do „/”, a pamięć
  podręczna jest kasowana, żeby odświeżenie nie odebrało tego samego drugi raz.

- **Most do serwera MCP ma wreszcie testy.** `nexus/agent/most_mcp.py` był jedynym plikiem
  w module agenta, którego nie dotykał żaden test — a to jedyna droga agenta do narzędzi,
  kiedy działa piaskownica (testy przebiegu agenta pracują z wyłączoną piaskownicą i idą
  serwerem MCP wprost). Trzy nowe przypadki sprawdzają granice (gniazdo poza katalogiem
  zadania, prawa `0600`, puste środowisko przelotki, sprzątanie po zamknięciu) i całą drogę
  naprawdę: klient MCP uruchamia przelotkę w Node tym samym poleceniem, które trafia do
  `--mcp-config`, a wykaz narzędzi wraca przez gniazdo.

- **Pokazu w hero nie dało się zatrzymać.** Scena produktu to nagranie z `autoplay loop`
  o obiegu 2,9 s — ruch nie kończy się więc sam, dopóki ktoś patrzy na stronę, a WCAG 2.2.2
  wymaga przy takim ruchu sposobu wstrzymania go. Przycisku nie było: specyfikacja strony
  opisywała „Wstrzymaj pokaz” pod oknem, ale w kodzie nie został po nim ślad. Scena ma teraz
  przycisk „Wstrzymaj pokaz / Wznów pokaz” w lewym dolnym rogu. Wstrzymanie jest mocniejsze
  niż obserwator widoczności: przewinięcie strony w dół i z powrotem nie wznawia ruchu,
  którego ktoś przed chwilą świadomie nie chciał.

- **Paska przykładowych poleceń nie dało się zatrzymać z klawiatury.** Dwa tory kapsuł
  przesuwają się w pętli (70 i 80 s na obieg), więc ruch nigdy się nie kończy, a WCAG 2.2.2
  wymaga przy takim ruchu sposobu wstrzymania go. Zatrzymanie było jedno — `:hover`
  i `:focus-within` — a kapsuły to zwykłe `<span>`, do których fokus nie wchodzi: myszą
  dało się pasek zatrzymać, klawiaturą nie było czym. Pasek ma teraz przycisk
  „Wstrzymaj / Wznów”. (Zatrzymanie poza polem widzenia działało już wcześniej — regułę
  ma `motion/inputs.css`.)

- **Logotyp znikał w trybie wysokiego kontrastu.** Wariant logotypu dobiera motyw
  aplikacji, ale przy `forced-colors` barwy narzuca system: jasny napis lądował na białym
  tle narzuconym przez Windows i przestawał być widoczny (obrazów tryb wysokiego kontrastu
  nie przemalowuje). W tym trybie wariant idzie teraz za schematem systemu, a nie za naszym
  motywem. Poza nim nic się nie zmienia.

- **Jedno zdanie zamiast białej kartki bez JavaScriptu.** Ani powłoka aplikacji, ani portal
  nie mają wersji serwerowej, więc przeglądarka z wyłączonym JavaScriptem pokazywała pustą
  stronę. `index.html` ma teraz `<noscript>` z wyjaśnieniem i adresem kontaktu (styl wpisany
  wprost, bo arkusz stylów też wchodzi dopiero z modułem).

- **Siatka pod interfejsem (`GranicaBledu`).** Gdy którykolwiek komponent rzucił wyjątek
  w trakcie rysowania, React zdejmował **całe** drzewo i użytkownik zostawał z pustą
  stroną — bez słowa wyjaśnienia i bez wyjścia; w kodzie nie było ani granicy błędu, ani
  globalnego przechwytywania. Teraz w takim miejscu staje zdanie („Twoje rozmowy i pliki
  są na serwerze — odświeżenie nic nie kasuje”) i przycisk odświeżenia, a treść wyjątku
  idzie do konsoli przeglądarki, nie na ekran.

- **Bramka wydania sprawdza programy narzędzi ścieżką usługi.** Testy tego nie łapały:
  przy braku programu pomijają przypadek, zamiast zgłosić błąd — dlatego pięć kontroli
  `code_check` i cały skład Typsta mogły być martwe, a bramka świeciła na zielono. Nowy
  krok bramki czyta `PATH` z `.env` (czyli ścieżkę, która obowiązuje po wdrożeniu, a nie
  tę z powłoki dewelopera) i przerywa budowę, gdy któregoś programu tam nie ma.

- **Diagnostyka pyta, czy poczta portalu ma jak dojść.** Portal wysyła dwie wiadomości,
  bez których konta nie da się używać: potwierdzenie adresu przy rejestracji i odsyłacz do
  nowego hasła. Domyślny nadawca zapisuje je **do dziennika**, a ekran i tak mówi
  „wysłaliśmy odsyłacz” — brak wysyłki wychodzi dopiero wtedy, gdy klient czeka na
  wiadomość, która nigdy nie przyjdzie. Nowa kontrola „poczta portalu” zgłasza to jako błąd,
  gdy rejestracja jest otwarta **albo gdy są już założone konta** — zamknięcie rejestracji
  nie zdejmuje sprawy, bo odzyskanie hasła dotyczy kont, które istnieją. Przechodzi dopiero
  wtedy, gdy nikt nie czeka: rejestracja zamknięta i baza kont pusta.

- **Diagnostyka pyta o programy narzędzi.** Nowa kontrola „programy narzędzi” sprawdza, czy
  każdy program wywoływany przez narzędzia agenta jest na ścieżce usługi — to jedyny sposób,
  żeby dowiedzieć się o braku wcześniej niż użytkownik, bo narzędzie widnieje w rejestrze
  niezależnie od tego, czy jego program istnieje. Test pilnuje, żeby lista w `doctor`
  nadążała za źródłami narzędzi (w obie strony).

- **Umowa wśród szablonów składu (`typeset_document`).** Narzędzie składało raport, ofertę,
  CV, broszurę i plakat — umowy, czyli dokumentu, o który prosi się najczęściej zaraz po
  ofercie, nie było. Nowy układ: pismo szeryfowe i szersze marginesy (umowę czyta się
  linijka po linijce, często z dopiskami), tytuł na środku zamiast reklamowego pasa,
  strony i data zawarcia pod tytułem, rozdziały numerowane paragrafami — bo tak się je
  cytuje — i miejsce na podpisy obu stron na końcu.

- **Proces roboczy przedsionka (`danaco-nexus-worker-staging.service`).** Przedsionek
  miał API bez wykonawcy: kolejką zadań jest tabela `runs` w bazie, a przedsionek pracuje na
  własnej bazie, więc jedyny proces roboczy — ten produkcyjny — nigdy nie widział jego zleceń.
  Skutek: wysłana tam wiadomość dostawała kod 202 i nie działo się nic, bez słowa na ekranie;
  w bazie stały przebiegi `queued` sprzed kilku godzin. Nowa jednostka pracuje na kodzie
  z wydania stojącego w przedsionku i na jego danych, bierze jedno zadanie naraz
  (`NEXUS_WORKER_CONCURRENCY=1` w `przedsionek.env`). Po włączeniu zaległa kolejka
  opróżniła się w kilka sekund. Produkcji usterka nie dotyczyła.

- **Wczytywanie materiałów portalu z plików
  (`python -m nexus.cli materialy-portalu`).** Treść portalu mieszka w bazie, bo to z niej
  powstają adresy, zajawki, indeks wyszukiwania i mapa witryny — do tej pory jedyną drogą
  do niej było wklejanie tekstu pozycja po pozycji w panelu administratora. Polecenie
  wczytuje cały katalog plików `NN-adres.md` za jednym razem: numer w nazwie ustala
  kolejność w spisie, nazwa staje się adresem, nagłówek `# ` tytułem (i znika z treści, bo
  stronę pozycji rysuje tytuł osobno). Domyślnie zapisuje szkice — publikacja zostaje
  osobną decyzją (`--opublikuj`). Wczytanie jest powtarzalne: pozycja o tym samym adresie
  zostaje nadpisana, a nie powielona, więc poprawiony plik wystarczy wczytać ponownie.

- **Szkice pierwszych materiałów dokumentacji portalu
  (`docs/portal/content-starter/`).** Blog, centrum wiedzy i dokumentacja mają dziś zero
  pozycji, więc odwiedzający trafia na puste sekcje. Pięć gotowych tekstów — pierwsze
  uruchomienie, jak zlecać zadania, ustawienia okna, pliki i chmura, mapa modułów —
  opisują wyłącznie zachowanie sprawdzone w działającym wydaniu. Wczytuje je polecenie
  opisane wyżej; README w katalogu podaje drogę publikacji, znaczenie nazw plików
  i zasadę pisania akapitów w jednym wierszu.

- **Sprzątanie starych wydań (`deploy/deploy/server-release/prune.sh`).** Każde wydanie to pełna
  kopia artefaktu — z nagraniami kampanii 652 MB — a bramka buduje je kilka razy
  dziennie: na dysku leżało 56 wydań, razem 36 GB, bez żadnego mechanizmu kasowania.
  Skrypt bez argumentów wyłącznie pokazuje, co poszłoby do usunięcia; zostawia pięć
  najnowszych (`--ile N`) oraz wydania wskazane przez przedsionek, produkcję
  i `POPRZEDNIA-PRODUKCJA`. Usuwa dopiero `--wykonaj` — decyzja należy do człowieka;
  razem z wydaniem kasuje jego dziennik budowy.

- **Zestaw Danaco Web Kit po orkiestracji agentów z weryfikatorem:** motywy 10 prowadzi do **50**
  (30 branżowych i 10 stylowych, każdy z polskim opisem, charakterem i sprawdzonym
  kontrastem — 100 par motyw/tryb bez ani jednego niespełnionego progu), sekcje 148 prowadzi do **261**
  w 34 rodzinach, typy podstron 35 prowadzi do **65**. Weryfikator liczył wszystko od nowa i budował
  witryny: 20 budów na nowych motywach (45–235 podstron), dwie regresyjne na starych.
  Dziesięciu pierwotnych motywów przebieg nie ruszył — sprawdzone przebudową i porównaniem
  bit po bicie. Po całej rozbudowie sprawdzono jeszcze wszystkie dwanaście presetów
  branżowych: każdy buduje się bez błędu (45–235 podstron), więc urośnięcie biblioteki
  niczego nie zepsuło.

- **Montaż filmu ze zdjęć (`video_compose`, Studio prowadzi do „Montaż”).** Nexus umiał dotąd
  wyłącznie przerabiać gotowe nagranie — nie umiał go *złożyć*, więc na „zrób filmik
  promocyjny z tych zdjęć” nie miał czym odpowiedzieć. Narzędzie bierze listę ujęć,
  każde zdjęcie ożywia ruchem kamery (najazd, odjazd, panorama), nakłada napis
  z przyciemnieniem pod spodem, spina ujęcia przenikaniem i podkłada muzykę z biblioteki
  serwera (`$NEXUS_PROGRAMS_DIR/media-zasoby/muzyka`, 148 nagrań w odmianach: firmowy,
  spokojny, energetyczny, kinowy, sygnały). Kadr do wyboru: 16:9, 9:16, 1:1, 4:5.
  Napisy rysuje Pillow do przezroczystej nakładki, nie `drawtext` FFmpeg — polskie znaki
  i cudzysłowy w tekście użytkownika łamały cytowanie filtru. W Studiu doszła zakładka
  „Montaż”: wgranie paczki zdjęć naraz, kolejność ujęć strzałkami, czas i napis na
  każdym, wybór nastroju podkładu. Przejścia to 26 wbudowanych w FFmpeg **oraz 21 własnych
  z biblioteki serwera** (`media-zasoby/przejscia/xfade-danaco`) — zegar, żaluzje, schody,
  spirala, rozbłysk bielą; do tej pory leżały na dysku bez możliwości użycia.
  Przyciemnienie pod napisem dobiera się do jasności kadru: na ciemnym zdjęciu tylko muśnie,
  na jasnym przyciemni wyraźnie — stałe przyciemnienie zabijało rysunek na ciemnych ujęciach.
  Klip krótszy od zamówionego ujęcia nie urywa filmu — ostatnia klatka czeka (`tpad`).
  **Film mówi:** każde ujęcie może mieć zdanie lektora, czytane od początku tego ujęcia
  tym samym silnikiem co rozmowa głosowa (Piper, po polsku); podkład schodzi pod głos do
  35% głośności, żeby zdanie było słychać. Sprawdzone przez rozpoznanie mowy z gotowego
  filmu: wszystkie trzy zdania wróciły z transkrypcji w kolejności ujęć. Test sprawdza
  rdzenie słów, nie pełne formy — rozpoznanie mowy myli końcówki („wymiar” potrafi wrócić
  jako „wymian”) i na jednym słowie test byłby chwiejny; pierwszy przebieg bramki to
  pokazał.
  Rejestr narzędzi: od 95 do 96 (z szablonami aplikacji niżej — 98).

- **„Co nowego” w Ustawieniach.** Produkt zmienia się po kilkanaście razy dziennie,
  a użytkownik nie miał gdzie tego zobaczyć — jedyną informacją o nowym wydaniu było to,
  że coś wygląda inaczej. Sekcja czyta dziennik zmian **tego wydania** (jest w artefakcie
  obok kodu), więc nie trzeba pisać listy drugi raz ani pamiętać o jej aktualizacji.
  Pokazuje cztery pozycje, reszta pod przyciskiem. Wpisy w dzienniku pisze się dla kogoś,
  kto wchodzi w kod, więc do okna idzie sam tytuł i pierwsze zdania (do 220 znaków);
  składnia Markdowna zostaje po drodze — razem z wyróżnieniami, które w dzienniku
  przechodzą przez złamanie wiersza.
- **Spot i intro dźwiękowe (`audio_compose`).** Z listy, o którą prosiłeś, brakowało
  dźwięku: `media_process` przerabiał gotowe nagranie, `read_document_aloud` czytał dokument,
  ale nic nie **składało** materiału. Narzędzie bierze kwestie lektora po kolei (głos serwera,
  po polsku, z przerwami między zdaniami) i podkład z biblioteki — muzyka wchodzi przed
  pierwszym zdaniem, schodzi pod głos i wybrzmiewa po ostatnim. Bez kwestii daje sam podkład
  przycięty z wyciszeniem. Sprawdzone przez rozpoznanie mowy z gotowego pliku: kwestie wracają
  w kolejności. Rejestr narzędzi: od 99 do 100.
- **Zasoby strony ściągane z cudzych serwerów na własny (`site_vendor_assets`).** Kroje
  to była pierwsza połowa sprawy; druga to skrypty i arkusze z CDN-ów oraz zdjęcia ze
  stocków — w kolekcji sięga po nie 44 z 81 zbudowanych szablonów. Narzędzie przechodzi
  szkic, pobiera te pliki do katalogu `zewnetrzne/<serwer>/` i podmienia odwołania
  (z uwzględnieniem zagnieżdżenia podstrony). Rozróżnia zasób od odsyłacza: `href` na
  `<link>` to arkusz do pobrania, `href` na `<a>` to cudza strona i zostaje nietknięty.
  Adresy przechodzą przez tę samą blokadę co badania sieciowe (tylko http/https, tylko
  publiczne adresy IP), plik ma limit 8 MB, a błąd przy jednym pliku nie przekreśla reszty.
  Kroje Google pomija — te przenosi `site_fonts_local`. Rejestr narzędzi: od 100 do 101.
- **Kroje strony z serwera zamiast z Google (`site_fonts_local`).** Gotowe szablony
  wczytują kroje z `fonts.googleapis.com` — 44 z 81 zbudowanych szablonów kolekcji sięga po
  zasoby z sieci, a kroje Google są w tym najczęstsze. To nie jest kwestia wyglądu: każde
  wejście na stronę wysyła adres IP odwiedzającego do Google, więc strona firmowa musi to
  wpisać do informacji o przetwarzaniu. Narzędzie czyta rodziny z odsyłaczy w szkicu,
  wycina z lokalnego repozytorium (2050 rodzin) podzbiór Latin + Latin Extended z polskimi
  znakami programem serwera `danaco-kroj`, wkłada `.woff2` i licencję OFL do szkicu, składa
  `kroje/kroje.css` i podmienia odsyłacze — razem z `preconnect` do Google i `@import`
  w arkuszach. Rodzina spoza repozytorium (krój firmowy, płatny) zostaje bez zmian i wraca
  w wyniku. Rejestr narzędzi: od 98 do 99. Rejestr czynności przetwarzania dostał pozycję
  **„strona użytkownika”** (strona opublikowana pod `/s/<adres>/`): kto jest administratorem wobec
  odwiedzających, jakie dane wychodzą przy odwołaniach do cudzych serwerów i czym to
  ograniczamy.
- **Szablony aplikacji przestały być niewidoczne (`app_templates`, `app_from_template`).**
  W `$NEXUS_PROGRAMS_DIR/web/kit/apps` leżą kompletne aplikacje webowe z opisem
  `danaco-szablon.json` (marka, tokeny, kroje, polecenia dev/build), ale **żadne narzędzie
  ich nie czytało** — na „zrób mi panel” agent pisał aplikację od zera zamiast wziąć gotową.
  Teraz jeden spis pokazuje, co jest, a drugie narzędzie zakłada z wybranej pozycji projekt
  w module Kod (bez `node_modules` i bez historii gita autora) i podaje, które pliki trzeba
  przebrać w markę użytkownika. W „Możliwościach” doszła dziedzina „Aplikacje i kod”;
  `code_check` przeniósł się tam z „Twojego komputera”, gdzie nie miał czego szukać.
  Rejestr narzędzi: od 96 do 98. **Spis nie kończy się na dwóch pozycjach zestawu Danaco**:
  w kolekcji szablonów otwartych leżały 33 gotowe aplikacje i panele (AdminLTE, CoreUI,
  Tabler, TailAdmin, shadcn-admin, Vuestic, Sakai, Horizon UI…), oznaczone w metadanych
  jako `charakter: [panel, aplikacja]` — narzędzie ich nie czytało, bo patrzyło tylko
  w `kit/apps`. Razem: **35 szablonów aplikacji**, każdy z licencją, stosem
  technologicznym i adresem źródła. Projekt powstaje z katalogu `zrodlo/` (do edycji),
  nie z `witryna/` (zbudowanej). Szablony zestawu Danaco niosą mapę marki (`pliki_marki`,
  `tokeny`); te z kolekcji jej nie mają, więc wynik mówi wprost, gdzie szukać nazwy i barw
  autora, zamiast zostawiać agenta ze zgadywaniem.

- **Dokumentacja zgodności: trzecia luka polityki opisana z gotowym tekstem.** Dodatek do
  przeglądarki ma dostęp do wszystkich adresów i na polecenie użytkownika odczytuje tytuł,
  adres i treść odwiedzanej strony (do 24 000 znaków), a przy włączonym ustawieniu także
  zrzut widocznej karty. W polityce prywatności rozszerzenie pada raz, przy kluczach
  urządzeń — o czytaniu stron nie ma ani słowa. `docs/compliance/README.md` ma teraz rozdz. 6.3
  z gotowym wierszem tabeli i akapitem do wklejenia. Samej polityki nie zmieniam: dokument
  prawny zmienia właściciel.

- **Presety Web Kitu dają się w końcu zbudować.** Dziewięć presetów na dwanaście kończyło
  budowę błędem „nieznany typ podstrony”: mapy stron nazywają część podstron po swojemu
  („menu”, „product-index”, „courses-index”, „article”), a rdzeń zestawu zna 35 typów
  i krótką listę nazw zastępczych. Rdzeń leży w katalogu programów serwera, więc
  `site_from_kit` uzupełnia tę mapę w wygenerowanym projekcie tuż przed budową. Sprawdzone
  budową wszystkich dwunastu presetów: agency 55, ecommerce-showcase 101, education 87,
  institution 167, law-firm 221, legal-portal 235, local-services 133, medical 77,
  personal-brand 45, real-estate 74, restaurant 53, saas 96 podstron — każdy w 2–4 s.
  Statyczny test (`test_kazdy_preset_ma_pokryte_typy_podstron`) pilnuje, żeby nowy preset
  nie wszedł z typem bez odpowiednika.
- **Rejestr narzędzi agenta: od 91 do 95.** Doszły `lottie_library` (spis animacji na serwerze),
  `asset_library` i `asset_to_site` (biblioteki materiałów) oraz `site_from_template` (gotowa
  witryna z kolekcji wprost do szkicu strony).
- **Biblioteki materiałów serwera w rejestrze narzędzi.** Na serwerze leżą gotowe materiały —
  ilustracje SVG, wzory i tekstury teł, gradienty, makiety urządzeń, animowane tła WebGL,
  shadery, biblioteki animacji CSS, dźwięki, podkłady muzyczne, LUT-y i przejścia wideo — ale
  dla agenta nie istniały, bo nic ich nie wypisywało. `asset_library` pokazuje, co jest
  (z zawężaniem po nazwie i dziale), `asset_to_site` wstawia wybrany plik do szkicu strony.
  Ścieżka materiału jest rozwiązywana wyłącznie wewnątrz katalogu działu — „..” odpada.
  Same biblioteki (ilustracje unDraw, Carbon, Twemoji, Open Peeps, Humaaans, wzory, tekstury,
  gradienty, makiety, tła WebGL, shadery, dźwięki, podkłady, LUT-y, przejścia) leżą
  w `$NEXUS_PROGRAMS_DIR`, nie w repozytorium — korzysta z nich każdy projekt na serwerze,
  a repozytorium nie puchnie. Materiał, którego tutejsze programy nie otworzą (dziewięć LUT-ów
  ACES z niestandardowym zakresem wejścia), leży osobno w `nieobslugiwane-ffmpeg` i nie trafia
  do spisu — dla programów do montażu jest poprawny, więc go nie kasujemy. Stan po instalacji: grafika 27 zestawów (między innymi unDraw 1415
  ilustracji, Carbon 6315 piktogramów, Twemoji 4027, Open Peeps), ruch 43 zestawy (tła WebGL,
  shadery, biblioteki animacji, kolejne animacje Lottie), media 19 zestawów (dźwięki CC0,
  podkłady, LUT-y, przejścia GL Transitions). Wszystko na licencjach z allowlisty; licencja
  każdego zestawu jest w manifeście i wraca w spisie narzędzia.
- **Biblioteka animacji Lottie na serwerze.** Był sam odtwarzacz i zero animacji — „ożywienie”
  strony albo materiału oznaczało, że użytkownik musi przynieść plik. Teraz na serwerze leży
  **451 animacji** (`airbnb/lottie-android`, Apache-2.0) z wykazem; `lottie_library` je wyszukuje,
  a `render_lottie` renderuje wybraną pozycję do MP4, WEBM, GIF-a albo klatki PNG bez pliku od
  użytkownika. Nazwa animacji jest sprawdzana wzorcem i rozwiązywana wyłącznie wewnątrz biblioteki.
- **Kolekcja szablonów otwartych w końcu widoczna i użyteczna.** `site_kit_catalog`
  zgłaszał zero szablonów, bo czytał wyłącznie zbiorczy wykaz, który bywa starszy od kolekcji
  albo go w ogóle nie ma. Teraz spis idzie ze stanu na dysku: `meta.json` każdego szablonu
  plus sprawdzenie, czy ma gotową, zbudowaną witrynę. Kolekcja urosła tego wieczoru ze 74 do
  113 szablonów, a gotowych witryn z 42 do 81. Wstawienie sprawdzone na całej kolekcji:
  80 z 81 wchodzi do szkicu bez błędu; jedna przekracza limit 2000 plików strony i mówi o tym
  przed kopiowaniem, a nie w jego połowie. Ośmiu szablonów Next.js dobudowanych wcześniej
  nie ma w tej liczbie — dały artefakty serwerowe bez arkuszy stylów i zostały usunięte.
  Nowe narzędzie `site_from_template` wstawia taką witrynę do szkicu strony bez budowania —
  w sekundy (witryna na 135 podstron — 0,75 s), razem z informacją o licencji szablonu.
  Pojedynczy plik spoza wykazu typów szkicu (animacja Rive, mapa źródeł, `.htaccess`)
  jest pomijany z adnotacją, a nie wywala całej witryny — sprawdzone wstawieniem
  wszystkich 42 gotowych szablonów. W module Strony obie drogi stoją obok
  siebie: „Albo zacznij od gotowego układu” (preset branżowy, treści po polsku, budowa
  w minuty) i „Gotowe witryny z kolekcji” (projekt otwarty, od ręki, licencja przy każdej
  pozycji).
- **Gotowe układy branżowe w module Strony.** Na serwerze stoi Danaco Web Kit z presetami
  i motywami, ale moduł pokazywał wyłącznie puste pole „opisz stronę”. `GET /api/strony/kit`
  podaje presety z polskimi nazwami, a pusty moduł proponuje je jednym kliknięciem —
  witrynę buduje z nich agent narzędziem `site_from_kit`.
- **Limit kont próbnych na adres IP: od 5 do 20 (i do ustawienia).** Pięć kont na dobę z jednego
  adresu blokowało całe biuro i użytkowników jednego operatora komórkowego — wszyscy siedzą za
  wspólnym adresem, a „Wejdź bez rejestracji” jest główną drogą wejścia ze strony produktu.
  Limit jest teraz w ustawieniach (`goscie_na_adres`), więc da się go zmienić bez zmiany kodu.
- **Znaczniki strony w końcu zmieniają się razem z ekranem.** Moduł `seo.ts` (tytuł, opis,
  adres kanoniczny, Open Graph, reguła dla robotów) istniał, ale nikt go nie wołał — aplikacja
  jest jednostronicowa, więc wyszukiwarka i podgląd odsyłacza widziały znaczniki z `index.html`
  niezależnie od tego, co jest na ekranie, a ekrany za logowaniem nie dostawały „noindex”.
  Teraz `App` aktualizuje je przy każdej zmianie ekranu; pilnuje tego test.
- **Podgląd odsyłacza działa też dla robotów bez JavaScriptu.** Facebook, LinkedIn, Slack
  i WhatsApp nie uruchamiają skryptów — widzą wyłącznie HTML z serwera, więc każdy odsyłacz
  do cennika, funkcji czy wpisu bloga pokazywał ten sam tytuł i opis z `index.html`. Serwer
  podmienia teraz znaczniki w serwowanym dokumencie: adresy stałe z wykazu
  (`backend/nexus/api/markers.py`), a wpisy bloga, artykuły bazy wiedzy i dokumentację —
  z danych w bazie, razem z `og:image` i regułą `noindex` ze szkicu. Adresy aplikacji idą bez
  zmian, więc zachowują żądania warunkowe i nie kosztują ani jednego zapytania do bazy.
- **Podpowiedź „Strona, która żyje”.** Pusty czat proponował osiem rezultatów, ale żaden nie
  mówił, że strona może mieć animowane tło i ilustracje z biblioteki serwera zamiast płaskiego
  koloru. Dziewiąta podpowiedź to pokazuje.
- **Puste moduły mówią, co potrafią.** Studio wypisuje osiem działań, jakie wykona
  z nagraniem, Baza wiedzy proponuje gotowe nazwy kolekcji, Poczta pokazuje obsługiwanych
  dostawców i to, co zrobi ze skrzynką. Pole na plik ma własną wysokość zamiast paska
  na środku pustego ekranu.
- **Strefa robocza, przedsionek i produkcja.** Do tej pory usługa serwowała wprost z katalogu
  repozytorium: każdy zapis pliku był natychmiast produkcją, nie było czego obejrzeć przed
  wypuszczeniem i nie było do czego wrócić po awarii. Teraz `deploy/deploy/server-release/build.sh` robi
  z drzewa roboczego niezmienny artefakt — ale dopiero po bramce (ruff, pytest, tsc, vitest),
  więc wydanie z czerwonym testem w ogóle nie powstaje. `promote.sh przedsionek` wystawia je
  pod `https://test.danaco-nexus.pl` (hasło, `noindex`, osobna baza `nexus_przedsionek`
  i osobne dane), `promote.sh produkcja` promuje to, co stoi w przedsionku, a `rollback.sh`
  wraca do poprzedniego sprawnego wydania przestawieniem dowiązania — w kilka sekund, bez
  budowania. Opis: `deploy/wydania/README.md`.

- **„Wypróbuj” otwiera aplikację, a nie pokaz obok niej.** Wejście pod `/wyprobuj` zakłada
  konto próbne (`POST /api/auth/gosc`) i wpuszcza gościa do tego samego okna, z którego
  korzystają klienci: rozmowa, pliki, narzędzia, przydział kredytów okresu próbnego i własna
  przestrzeń. Konto ma termin ważności, a z jednego adresu wolno założyć pięć takich kont.
  Osobna piaskownica (`/api/demo`, ekran `Piaskownica`) zniknęła — pokazywała atrapę
  produktu zamiast produktu. Testy: `backend/tests/test_konto_probne.py`.
- **Programy serwera podpięte pod agenta — od 59 do 82 narzędzia.** Na dysku leżały programy,
  z których agent nie mógł skorzystać, bo nie miały narzędzia w rejestrze. Doszło dwadzieścia
  trzy: projekt graficzny od zera (`design_vector`, `design_compose`, `icon_find`,
  `render_lottie`), praca na zdjęciu (`colorize_photo`, `restore_faces`, `inpaint_photo`,
  `depth_map`, `blur_background_by_depth`, `animate_photo`), dźwięk i nagrania
  (`clean_audio`, `split_audio_tracks`, `transcribe_speakers`, `edit_subtitles`,
  `video_to_gif`), dokumenty (`typeset_document` — skład do druku Typstem,
  `convert_text_format`, `analyze_document_structure`, `read_document_aloud`) oraz strony
  i kod (`web_audit`, `web_screenshot`, `site_optimize_assets`, `code_check`).
  Świadomie pominięte: rozpoznawanie twarzy (modele niekomercyjne, dane biometryczne
  wymagają osobnej decyzji o zgodzie), GIMP Script-Fu i surowy FFmpeg (pokrywają się
  z `imagemagick` i `media_process`). Wykaz reszty luki: `docs/LUKA-NARZEDZI.md`.
- **Projektowanie grafiki.** Dwa narzędzia domykają lukę, przez którą agent umiał wyłącznie
  poprawiać cudze pliki: `design_vector` projektuje grafikę od zera (logo, plakat, okładka,
  ulotka, ikona, infografika) jako dokument SVG i oddaje PNG, SVG oraz PDF do druku, a
  `design_compose` składa kadr z warstw (baner, post, miniatura) z warstwą wektorową na
  wierzchu. Rysunek nie może pobierać zasobów z sieci ani zawierać kodu. Rejestr ma teraz
  61 narzędzi w dziewięciu dziedzinach. Testy: `backend/tests/test_projekt.py`.
- **Sprzedaż włączona.** Konto Stripe było wspólne dla projektów Danaco, ale produktów
  Nexusa nigdy w nim nie założono — stąd „Cena przy starcie” i przycisk „Powiadom mnie”
  zamiast zakupu. `deploy/stripe-zaloz-produkty.py` zakłada je idempotentnie (rozpoznaje
  po `metadata.nexus`, więc powtórne uruchomienie niczego nie dubluje) i wypisuje gotowe
  wpisy do `.env`. Ceny: Osobisty 89 zł/mies. (890/rok), Pro 199 (1990), Grupa 49 za
  użytkownika (490); pakiety kredytów 5 000 za 79 zł, 20 000 za 249 zł, 60 000 za 599 zł —
  przy największym stawka za kredyt schodzi do poziomu planu Pro. Rok to dziesięciokrotność
  miesiąca, czyli dwa miesiące w prezencie.
- **Cennik na stronie czyta ceny z serwera.** Karty planów miały kwoty i przyciski wpisane
  w treść strony, więc mówiły o niedostępnej sprzedaży także wtedy, gdy ceny już były
  w Stripe. Teraz kwota, znacznik i przycisk pochodzą z `GET /api/platnosci/cennik`,
  a treść strony zostaje przy tym, czego serwer nie zna: dla kogo jest plan i co obejmuje.
  Przy wyłączonej sprzedaży albo braku odpowiedzi wracamy do treści statycznej.
- **Plan „Zespół” to teraz „Grupa”.** Cena liczy się za każdego użytkownika, a zakres pracy
  jest wspólny i przedłuża go założyciel grupy; rolę założyciela można przekazać. Nazwa,
  opis i lista funkcji mówią to samo co katalog planów i co Stripe. Mechanikę tego planu
  opisuje osobny wpis niżej.
- **Włączenie sprzedaży jednym poleceniem** (`deploy/zapisz-stripe.sh`). Moduł płatności
  był gotowy — plany, kredyty, pakiety, faktury, kupony, portal rozliczeniowy, webhooki —
  ale bez poświadczeń konta Stripe `sprzedaz_aktywna` jest fałszem i cennik pokazuje
  „powiadom mnie” zamiast przycisku zakupu. Skrypt pyta o klucz i ceny, zapisuje sekrety
  z prawami 600, uzupełnia `.env`, restartuje API i sprawdza, czy cennik naprawdę wystawia
  zakup. Przyjmuje klucze prawdziwe i testowe — o tym, czym sprzedajemy, decyduje właściciel.
- **Synchronizacja i wersje plików zaczynają się w planie Pro.** Plan Osobisty miał
  w katalogu `synchronizacja=True`, choć to właśnie synchronizacja i wersjonowanie mają być
  powodem przejścia wyżej. Katalog planów i lista funkcji na stronie mówią teraz to samo.
- **Przycisk instalacji w pasku przestał się łamać na telefonie.** Pełna nazwa „Zainstaluj
  aplikację” schodziła przy 390 px do dwóch wierszy i rozpychała nagłówek; na wąskim ekranie
  zostaje samo „Zainstaluj”, a pełne wezwanie i tak stoi w hero kilka centymetrów niżej.
- **Kalendarz konta nie wita już czerwonym paskiem.** Moduł i agent pytają o kalendarz
  równolegle przy pierwszym wejściu na konto; obie próby zakładały tę samą kolekcję,
  a przegrywająca dostawała z Nextcloud 500 zamiast 405 i użytkownik widział „utworzenie
  kalendarza konta nie powiodło się” nad działającym kalendarzem. Teraz przed ogłoszeniem
  awarii sprawdzamy stan faktyczny: gdy kalendarz jest, nie ma o czym mówić.
- **Słowo „kredyt” zniknęło z tego, co widzi klient.** Pasek wykorzystania był już bez
  liczb, ale obok stały zdania, które je przywracały: cennik tłumaczył, czym jest kredyt,
  opis okresu próbnego obiecywał „300 kredytów”, a regulamin opisywał nieistniejące już
  „pakiety kredytów”. Wszystkie trzy mówią teraz o zakresie pracy i o przedłużeniu dostępu
  kwotą — czyli o tym, co klient naprawdę kupuje i widzi. Regulamin dostał przy okazji
  poprawny opis przelicznika kwoty na zakres. Ten sam przegląd objął treści portalu
  (opis planu Grupa, odpowiedź w „Najczęstszych pytaniach”) i katalog planów po stronie
  serwera, żeby jedno i drugie mówiło to samo.
- **Bramka wydania nie wisi już w nieskończoność.** Dwa pełne przebiegi testów naraz
  potrafią się zakleszczyć w okolicy `test_agent.py::test_subagents_become_nested_events`
  (atrapa CLI uruchamia prawdziwy serwer MCP jako proces wnuka). Budowa stała wtedy
  godzinami i trzymała blokadę bramki, więc żadne kolejne wydanie nie mogło powstać.
  Teraz przebieg ma limit czasu i zrzut stosów (`faulthandler`), a blokadę bramki da się
  wskazać osobno (`BRAMKA_LOCK=…`), żeby po zakleszczeniu uruchomić budowę obok zamiast
  czekać na proces, który nigdy nie skończy. Samo zakleszczenie zostaje do zdiagnozowania.
- **Plan Grupa przestał być samym opisem w cenniku.** Dało się go kupić, ale nie dało się
  nikogo do grupy dodać. Teraz jest mechanika: założyciel zakłada grupę, zaprasza adresem
  e-mail (jednorazowy odsyłacz z terminem ważności), a praca każdego członka schodzi ze
  wspólnej puli — czyli z konta założyciela, bo to on płaci za każde miejsce. Rolę
  założyciela można przekazać innemu członkowi; założyciel nie wyjdzie z grupy, dopóki
  tego nie zrobi, żeby nie została grupa bez płatnika. Konto należy najwyżej do jednej
  grupy, a zaproszenie działa tylko z adresu, na który je wystawiono.
  Panel w module Płatności trzyma się tej samej zasady co reszta interfejsu: skład to
  lista z rolami, zaproszenie to jedno pole, a rzeczy nieodwracalne (usunięcie kogoś,
  przekazanie roli, rozwiązanie grupy) stoją pod trzema kropkami.
  Rozliczenie jest naprawdę za użytkownika: w kasie Stripe kupujący ustala liczbę miejsc
  (od 2 do 20), a 49 zł mnoży się przez tę liczbę — wcześniej była to cena całej grupy,
  czyli co innego, niż mówi cennik. Liczbę opłaconych miejsc zapisuje webhook i to ona,
  a nie limit z katalogu planów, rozstrzyga, ile osób zmieści się w grupie.
  Testy: `backend/tests/test_grupy.py`, `frontend/src/payments/grupa.test.tsx`.
- **Terminal modułu Kod: nazwa programu, limit tempa, wykaz właścicieli pod blokadą.**
  Trzy usterki zgłoszone przez parę wykonawców. (1) Wykaz dozwolonych programów sprawdzał samą
  nazwę pliku, więc `./git` z własnego projektu przechodził jako „git” — program podaje się
  teraz nazwą, a ścieżkę rozwiązuje PATH piaskownicy. (2) Wykonywanie poleceń nie miało
  ograniczenia tempa, a każde polecenie to proces, który potrafi zająć rdzeń na minuty;
  jest limit na konto (60 poleceń na pięć minut). (3) Wykaz właścicieli projektów czytał
  i zapisywał się bez blokady, a każdy błąd odczytu dawał pusty wykaz — czyli po cichu
  przepisywał projekty wszystkich kont na właściciela instalacji. Teraz odczyt-zmiana-zapis
  idzie pod `flock`, a uszkodzony plik kończy się odmową, nie zmianą właściciela.
- **Środowisko serwera przestało wchodzić do piaskownicy.** `bwrap` bez `--clearenv`
  dziedziczy całe środowisko procesu roboczego, a w nim stoją adres bazy, ścieżki do plików
  z kluczem Stripe i hasłem chmury oraz adresy usług wewnętrznych. Z konta próbnego
  wystarczyło `node -p process.env` w terminalu modułu Kod, żeby to wypisać — plików
  z sekretami nie było widać, ale mapa do nich już tak. Teraz środowisko powstaje od zera
  z wykazu dodającego (`piaskownica.srodowisko`): do środka wchodzi `PATH`, `HOME`, język
  i katalog tymczasowy, a proces CLI dodatkowo własne zmienne `CLAUDE_*`, `MCP_*` i `GIT_*`.
  Żadnej zmiennej `NEXUS_*`. Wykaz jest dodający, nie odejmujący — nowa zmienna
  konfiguracji nie przecieka sama z siebie. Testy: `backend/tests/test_sandbox.py`
  (podstawiona zmienna z sekretem nie dociera do wnętrza).
  Usterkę zgłosiła para wykonawców z fali „dostępność, wydajność, bezpieczeństwo”.
- **Agent nie widzi już plików serwera.** Instrukcja trybu Kod mówiła „nie wychodź poza
  katalog projektu”, ale niczego to nie egzekwowało: `Read` i `Bash` przyjmują ścieżki
  bezwzględne, więc sesja programistyczna mogła przeczytać kod samego Nexusa, cudze projekty
  na dysku i katalog producenta. Teraz proces CLI startuje w osobnej przestrzeni montowań
  (`bwrap`): widzi katalog projektu użytkownika, profil sesji, katalog roboczy zadania oraz
  łańcuch narzędzi `$NEXUS_PROGRAMS_DIR` do odczytu — i nic poza tym. Reszty dysku w tej
  przestrzeni po prostu nie ma, więc nie da się jej ani odczytać, ani wymienić.
  Serwer narzędzi MCP potrzebuje kodu Nexusa i bazy, więc został **poza** piaskownicą:
  CLI rozmawia z nim przez gniazdo w katalogu zadania (`nexus/agent/most_mcp.py`).
  Testy: `backend/tests/test_sandbox.py`.
- **Agent dostał przeglądarkę.** Miał wyszukiwarkę, odczyt strony po HTTP i jednorazowy
  zrzut — czyli wszystko, co zaczyna się od kliknięcia, było dla niego zamknięte: zakładka,
  rozwijana lista, wyszukiwarka wewnątrz serwisu, formularz, strona doczytywana skryptem.
  Teraz ma jedno okno Chromium na czas zadania: `browser_open`, `browser_click`,
  `browser_type`, `browser_scroll`, `browser_back`. Każde działanie zwraca adres, tytuł,
  tekst i wykaz elementów, w które da się kliknąć — model wskazuje je napisem widocznym na
  stronie, a przy chybieniu dostaje listę tego, co na stronie jest. Adresy przechodzą przez
  tę samą ochronę przed SSRF co odczyt po HTTP; sieć wewnętrzna serwera zostaje zamknięta.
- **Animacja wyjaśniająca zamiast obrazka.** Na serwerze stał silnik Manim i nie był
  podpięty do niczego, więc „wytłumacz mi to na animacji” kończyło się statycznym rysunkiem.
  Narzędzie `animate_explainer` renderuje scenę pisaną przez agenta: rysujący się wykres,
  przekształcający wzór, schemat wchodzący element po elemencie. Scena to kod, więc render
  idzie przez tę samą piaskownicę co sesja programistyczna — bez wyjścia do sieci i bez
  dostępu do czegokolwiek poza katalogiem zadania. Narzędzi agenta: od 83 do 91.
- **Witryny powstają z zestawu Danaco Web Kit, a nie od pustego pliku.** Na serwerze stał
  gotowy warsztat — 12 presetów branżowych, 11 motywów, 147 sekcji, 36 typów podstron,
  18 krojów nagłówkowych i kolekcja 74 szablonów otwartych z 2744 blokami — i nie był
  podpięty do niczego. Doszły dwa narzędzia: `site_kit_catalog` pokazuje, co jest do
  wzięcia, a `site_from_kit` generuje witrynę z presetu i motywu, buduje ją offline
  (zależności ze wspólnego magazynu pnpm) i wstawia gotowe pliki do szkicu strony
  użytkownika. Publikuje dalej wyłącznie człowiek przyciskiem.
  Sprawdzone na prawdziwym presecie: „law-firm” daje 221 podstron zbudowanych offline
  w dwie sekundy — 486 plików i 21 MB, czyli mieści się w limitach szkicu strony.
- **Angielskie napisy zniknęły z modułu Badania.** Historia badań podpisywała wyniki
  „Deep Research” i „Scholar Research”, a tytuły raportów zaczynały się od „Research:”
  i „Scholar:” — w produkcie, który cały jest po polsku. Teraz to „Sieć” i „Prace naukowe”,
  a nowe raporty noszą tytuł „Badanie sieci: …” albo „Prace naukowe: …”. Nazwa kolekcji
  domyślnej zostaje w bazie bez zmian (to identyfikator, nie etykieta) — zmienia się tylko
  jej opis w oknie wyboru.
- **Żądanie warunkowe z gwiazdką odpowiada zgodnie z normą.** `If-None-Match: *` znaczy
  „dowolna wersja tego zasobu” (RFC 9110 §13.1.2) — skoro plik istnieje, należy odpowiedzieć
  304. Gwiazdka wpadała w porównanie znaczników, nie pasowała do żadnego i serwer odsyłał
  całą treść przy każdym odświeżeniu.
- **Nazwa zajętego projektu nie mówi, czyj on jest.** Katalogi projektów leżą we wspólnej
  przestrzeni nazw, więc 409 potwierdzało zajętość także wtedy, gdy projekt należał do kogoś
  innego, i komunikat mówił „Projekt o tej nazwie już istnieje”. Teraz mówi tylko tyle,
  że nazwa odpada.
- **Plakaty filmów w formacie WebP.** Dwie okładki ważyły 940 KB w PNG przy 78 KB w WebP,
  a obie wersje leżały obok siebie na dysku; strona pobierała cięższą. Oszczędność:
  861 KB na pierwszym wejściu.
- **Portal przestał zapisywać błąd w konsoli przy każdym wejściu.** Sprawdzenie, czy ktoś
  jest zalogowany, szło przez `/api/portal/konto/ja` — zasób chroniony, który gościowi
  odpowiada 401. Przeglądarka odnotowywała to jako błąd na każdej stronie publicznej,
  choć nic złego się nie działo. Doszedł punkt `GET /api/portal/konto/sesja`: pytanie
  o stan, nie o zasób, więc brak sesji to zwykła odpowiedź `{"konto": null}`. Zasób
  chroniony nadal odmawia — to nie jest obejście uwierzytelnienia.
- **Konto w panelu bocznym otwiera menu.** Pozycja z nazwą użytkownika miała obok dwie
  ikony bez nazwy i nic poza nimi — ustawienia, wygląd i rozliczenia leżały rozsypane po
  modułach, a stanu dostępu nie dało się sprawdzić bez wyjścia z rozmowy. Teraz to jedno
  wejście: pasek wykorzystania dostępu (bez liczb, jak wszędzie), Ustawienia, Plan i dostęp,
  przełącznik motywu z nazwą tego, co jest ustawione, i wylogowanie.
- **Dwa menu w panelu przestały się powtarzać.** Trzy kropki u góry i konto na dole
  oferowały to samo (Ustawienia, Wyloguj), więc trzeba było zgadywać, czym się różnią.
  Trzy kropki dotyczą teraz wyłącznie panelu rozmów (zwijanie), a wszystko, co dotyczy
  konta, stoi w menu konta.
- **Uszkodzony wykaz właścicieli projektów daje czytelną odmowę, nie pięćsetkę.**
  Odmowa jest chwilowa i mówi, co się stało; wcześniej wychodził z tego błąd wewnętrzny.
- **Pasek modułów bez napisów nad grupami.** Nagłówki „ROZMOWA”, „TWOJE RZECZY” i reszta
  musiały być skracane do wersalików wysokich na 10 px w pasku szerokim na 88 px —
  czytało się je gorzej, niż gdyby ich nie było. Podział został, ale robi go odstęp
  i kreska; czytnik ekranu dostaje go przez `aria-label` grupy.
- **Wejście na konto próbne ma to samo domknięcie co logowanie.** Pasek postępu znikał,
  a okno aplikacji pojawiało się w tej samej klatce. Teraz po założeniu konta leci ujęcie
  z pakietu ruchu — jedno miejsce (`motion/screen-transitions.tsx`) obsługuje logowanie, wejście
  gościa i wylogowanie, więc wszystkie trzy przejścia zachowują się tak samo.
- **Ekran logowania przestał puszczać film o logowaniu.** Ujęcie „logowanie” pokazuje to,
  co dopiero ma się wydarzyć, a chodziło w tle formularza, pod polami, w których człowiek
  właśnie pisze. Zostało spokojne tło; ujęcie gra po udanym logowaniu, jako przejście do
  aplikacji — tak jak ujęcie wylogowania przy wyjściu.
- **Zmiana modułu jest widoczna.** Aplikacja podmieniała cały obszar bez śladu ruchu, więc
  nie było widać, że to zmiana widoku, a nie przeładowanie. Przejście bierze sam podmieniany
  obszar, więc pasek modułów i panel rozmów stoją nieruchomo.
- **Otwarcie strony nie nakłada się już na wejście nagłówka.** Sygnał „plansza schodzi”
  szedł w chwili rozpoczęcia zanikania: znak był jeszcze na ekranie, a pod nim leciały już
  słowa nagłówka — z boku wyglądało to jak dwie animacje naraz. Strona rusza teraz dopiero
  wtedy, gdy plansza zejdzie do końca.
- **Moduł Kod przestał wyglądać na niegotowy.** Ekran bez wybranego projektu zajmuje trzy
  czwarte okna, a stała na nim jedna linijka na środku pustki. Teraz jest tam nazwa, zdanie
  o tym, co moduł naprawdę robi, i przycisk „Nowy projekt” — czyli to, co człowiek ma zrobić
  dalej. Podgląd pliku bez wyboru tłumaczy, skąd wziąć plik i gdzie są zmiany; sesja zaczyna
  się trzema gotowymi zdaniami do kliknięcia zamiast akapitu z przykładem w cudzysłowie,
  który trzeba było przepisać ręcznie. Kolumna projektów nazywa się „Projekty”, a nie drugi
  raz „Kod”.
- **Strona produktu ma nawigację na telefonie.** Pasek chował wszystkie odsyłacze poniżej
  `lg`, a „Zaloguj się” poniżej `sm` — na telefonie zostawał sam przycisk instalacji i do
  cennika, pytań czy logowania trzeba było przewinąć dwadzieścia parę tysięcy pikseli do
  stopki. Doszło menu: wszystkie sekcje paska, wypróbowanie i logowanie, zamykane Escape
  i wyborem pozycji. Testy: `frontend/src/__tests__/mobile.test.tsx`.
- **Propozycje na pustym ekranie dostały hierarchię.** Osiem jednakowych kafli czytało się
  jak spis treści — wszystko wyglądało tak samo ważne, więc oko nie miało się czego złapać.
  Zostały dwie karty z opisem, które mają zaczepić, i sześć jednowierszowych podpowiedzi,
  bo do nich wystarczy sama nazwa rezultatu. Opis dalszych widać po najechaniu.
- **Arkusz „Więcej” przestał być kalkulatorem.** Osiemnaście jednakowych kafli zasłaniało
  trzy czwarte ekranu i każda pozycja wyglądała tak samo ważna, choć mówiła tylko nazwę.
  Teraz każda forma ma swoje zadanie: pole wyszukiwania dla tych, którzy wiedzą, czego
  szukają (szuka też bez polskich znaków); wiersz szybkiego wyboru dla czterech rzeczy
  codziennych; zgrupowana lista z jednozdaniowym opisem przy każdej pozycji zamiast siatki
  ikon; ustawienia i rozliczenia w osobnym pasku pod kreską, bo to nie są narzędzia do
  pracy. Arkusz ma limit wysokości i przewija się w środku.
  Przy okazji wyszła usterka, która by go uziemiła: pasek dolny chowa się na czas pisania,
  a nowe pole wyszukiwania ustawia w nim kursor — arkusz zamykał się w tej samej chwili,
  w której się otwierał. Chowanie obejmuje teraz sam pasek, nie arkusz.
- **Pusty ekran rozmowy mieści się na telefonie.** Osiem kafli podpowiedzi w jednej kolumnie
  to było półtora ekranu przewijania, zanim człowiek dochodził do pola wiadomości; do tego
  podpowiedź o skrócie Ctrl+K na urządzeniu bez klawiatury i trzywierszowy pasek konta
  próbnego. Na telefonie zostają cztery kafle, krótsze zdanie w pasku i żadnych skrótów
  klawiszowych; od `sm` wszystko wraca.
- **Wyjście z aplikacji ma swoje domknięcie.** Pakiet ruchu wydał osobne ujęcie na
  wylogowanie i jako jedyne nie było podpięte: kliknięcie „Wyloguj” gasiło okno w tej samej
  klatce, co wyglądało na awarię, nie na zamknięcie sesji. Sesja zamyka się dalej od razu —
  ujęcie przykrywa tylko ten moment i ma bezpiecznik, gdyby się nie wczytało. Przy
  `prefers-reduced-motion` przejście jest natychmiastowe.
- **Nagrania na stronie stają, gdy nikt na nie nie patrzy.** Scena produktu w hero i dwie
  zajawki filmów chodziły w pętli przez całą wizytę — także kilkanaście tysięcy pikseli
  niżej, gdzie ich nie widać. Procesor dekodował wtedy obraz, którego nie ma na ekranie,
  a na telefonie schodziła z tego bateria. Odtwarzanie jest teraz związane z widocznością
  (`useOdtwarzajWWidoku`): wchodzi w kadr — gra, wychodzi — staje. Ten sam hak obsługuje
  ujęcia z pakietu ruchu, więc reguła jest jedna dla całej strony.
- **Animacja instalacji pokazuje wreszcie animację, a nie czarny prostokąt.** Scena
  z pakietu ruchu ma 1920 × 1080 px, ale cały ruch — okno instalacji, oderwanie ikony, lot
  i lądowanie w doku — mieści się w środkowej kolumnie (35–65% szerokości) i schodzi z góry
  na dół. Pokazana w całości była w siedmiu dziesiątych pusta: widać było czarne pole
  i pasek ikon przy dolnej krawędzi. Ujęcie jest teraz przycięte do tego, co się w nim
  dzieje (720 × 840 px, kadr zmierzony na pierwszej i ostatniej klatce), a sekcja pokazuje
  je w rozmiarze, w którym dok i ikona są czytelne.
- **Kreska w stopce idzie po krawędzi treści.** Obramowanie stało na paśmie treści, które
  ma własne odstępy boczne — linia wychodziła o te odstępy poza tekst z obu stron i nie
  trzymała się kolumn wyżej. Dotyczyło stopki strony produktu i stopki portalu.
- **Regulamin zgodny z tym, co jest w sprzedaży.** Paragraf o planach mówił, że Pro
  i „Zespół” są oznaczone jako „Wkrótce” i nie podają ceny — a ceny stoją w Stripe i zakup
  działa. Plan nazywa się „Grupa”, a jego paragraf opisuje wreszcie rozliczenie za
  użytkownika, wspólny zakres pracy i przekazanie roli założyciela.
- **Cennik: koniec z „Wkrótce” przy planach, które da się kupić.** Znacznik z treści strony
  jest wartością zastępczą na czas, gdy serwer milczy; przy włączonej sprzedaży mówił
  nieprawdę o planach Pro i Grupa. Karty dostały też rozwijane „Co dokładnie obejmuje”
  z pełnym zakresem planu i limitem pliku prosto z serwera — wcześniej karta kończyła się
  na sześciu hasłach i po resztę trzeba było iść do portalu.
- **Sekcja pytań nie zasłania już strony.** Dwadzieścia pozycji jedna pod drugą było dłuższe
  niż cała reszta strony. Widać sześć pierwszych; resztę otwiera przycisk.
- **Animacja instalacji przestała się urywać.** Ujęcie „moment-instalacja” trwa 1200 ms,
  a grało od razu po wczytaniu strony — zanim ktokolwiek zszedł do sekcji „Instalacja”,
  było po wszystkim i zostawała zamrożona ostatnia klatka. Teraz startuje dopiero, gdy
  sekcja wejdzie w pole widzenia, i wraca co trzy sekundy. Przy okazji zniknęła z niego
  wypalona plansza „Instalacja zakończona · 1200 ms” — to był podpis z pokazu dla zespołu,
  nie element produktu (nagranie `-alfa`, jak w pozostałych momentach).
- **Moduł Agenci pozwala wreszcie tworzyć agentów.** Nazywał się „Agenci”, a dało się
  w nim wyłącznie zlecić zadanie w tle — żadnego agenta nie można było zdefiniować.
  Teraz użytkownik zapisuje własne specjalizacje (nazwa, opis, instrukcja, tryb, projekt)
  i uruchamia je jednym kliknięciem; instrukcja dokleja się do zadania, więc agent trzyma
  swoją rolę. Zestaw startowy: Redaktor, Analityk, Sekretarz. Agenci należą do konta
  i nie przeciekają między kontami. Testy: `backend/tests/test_own_agents.py`.
- **Kalendarz przestał być samą tabelą.** Obok siatki stoi kolumna „Co przed Tobą”
  z najbliższymi terminami oraz pole, w którym zleca się pracę Nexusowi wprost z kontekstu
  dnia — wcześniej po każde zlecenie trzeba było wracać do czatu i opisywać terminy od nowa.
- **Moduł Kod: terminal i podział okna.** Doszła zakładka Terminal — polecenie wykonuje
  się w katalogu projektu i widać surowe wyjście, zamiast czytać relację agenta.
  To celowo nie jest powłoka: jedno polecenie naraz, bez potoków i przekierowań, wyłącznie
  z wykazu programów (`git`, `npm`, `pytest`, `ruff`, `go`, `cargo`…), z limitem czasu
  i obciętym wyjściem. Sesję można też rozdzielić na dwie obok siebie, żeby prowadzić dwa
  wątki naraz. Testy: `backend/tests/test_code_terminal.py`.
- **Przybornik zaznaczenia w przeglądarce — praca bez otwierania okna.** Panel boczny
  jest dobry, gdy ktoś chce rozmawiać; częściej wystarczy jedna czynność na zaznaczonym
  fragmencie. Rozszerzenie pokazuje teraz przy kursorze pasek ze skrótami użytkownika —
  niewidoczny, dopóki nic nie jest zaznaczone — a wynik wraca do banera obok, z kopiowaniem
  jednym kliknięciem. Kliknięcie gdziekolwiek indziej zamyka wszystko. Skróty układa sobie
  użytkownik w opcjach rozszerzenia: każdy to zwykłe zdanie dla modelu, więc tłumacz ustawi
  sobie inne niż programista. Zestaw startowy: przetłumacz, wyjaśnij, skróć, popraw, rozwiń,
  odpowiedz, sprawdź kod. Po stronie serwera obsługuje to `POST /api/rozszerzenie/szybka-akcja`:
  jedno pytanie bez narzędzi, bez zapisu w historii rozmów, rozliczane kredytami. Zaznaczenie
  trafia do modelu opisane jako dane, nigdy jako polecenie — pochodzi z obcej strony.
  Testy: `extension/tests/toolbox.test.ts`, `backend/tests/test_toolbox.py`.
- **Rozpoznawanie twarzy** (`find_faces`): wykrywanie twarzy i grupowanie zdjęć tej samej
  osoby — do porządkowania archiwum rodzinnego. Czynność jest opisana w rejestrze RODO
  wraz z dwiema sprawami do zamknięcia przed wejściem do sklepów z aplikacjami:
  licencją modeli InsightFace i podstawą przetwarzania danych biometrycznych.
- **Trzy sposoby mówienia do Nexusa.** Obok pisania i rozmowy głosowej doszło dyktowanie:
  mikrofon w polu wiadomości nagrywa wypowiedź, a rozpoznany tekst dopisuje się do tego, co
  już jest w polu — zostaje do poprawienia przed wysłaniem. Kto nie chce pisać na klawiaturze,
  nie musi od razu wchodzić w tryb rozmowy.
- **Podpowiedzi startowe napisane po ludzku.** Osiem kafli na pustym czacie mówiło językiem
  poleceń dla maszyny („Rozbij stos skanów") i pokrywało ułamek zakresu. Teraz brzmią jak
  zdania, które człowiek naprawdę napisze, i dotykają kolejno: projektu graficznego, zdjęć,
  dokumentów, pisma, poczty z terminarzem, nagrania, badania ze źródłami i strony internetowej.
- **Przełącznik motywu jako ikona.** Zajmował wiersz w panelu bocznym obok pozycji nawigacji,
  choć jest przełącznikiem, nie miejscem, do którego się przechodzi. Stoi teraz przy koncie,
  obok wylogowania. Zniknął też odsyłacz „Chmura osobista” otwierający chmurę w nowej karcie —
  chmura jest zakładką w oknie aplikacji, sąsiadem zakładki Pliki, a nie wyjściem na zewnątrz.
- **Pakiet ruchu podpięty do aplikacji.** Ujęcia z `motion/start`, które leżały niewykorzystane,
  grają tam, gdzie powstały: uruchomienie okna, tło ekranu logowania, chwila przed pierwszym
  słowem agenta, zakończone zadanie, brak połączenia, instalacja i otwarcie strony produktu.
  Nagranie narzędzia z `motion/states` leci w karcie kroku, kiedy to narzędzie pracuje — to
  samo ujęcie, które strona pokazuje przy danej dziedzinie. Każde wywołanie respektuje
  ustawienie ograniczonego ruchu. Nagrania mają na sobie wypaloną planszę opisową
  („Intro znaku · 2200 ms”) — podpis z demonstracji dla zespołu, który trafił na produkcję;
  aplikacja bierze teraz warianty `-alfa` bez podpisu, a wykaz momentów, które taki wariant
  mają, jest pilnowany testem zaglądającym na dysk. Testy: `frontend/src/motion/__tests__/recording-start.test.tsx`.

- **Konta użytkownika z rozdzielonymi przestrzeniami.** Aplikacja przyjmuje logowanie kontem
  portalu, a rozmowy, pliki i przebiegi mają właściciela (`owner_id`) i są widoczne wyłącznie
  dla niego — cudzy zasób odpowiada 404, tak samo jak nieistniejący. Konto administratora
  serwera jest osobną przestrzenią, a nie widokiem na wszystkie. Skrzynki pocztowe są osobne
  dla każdego konta (`dane/app/poczta/<konto>.json`). Przestrzeń konta ma limit 2 GB
  (`NEXUS_KONTO_LIMIT_MB`) sprawdzany przy przesyłaniu plików. Osiem testów w
  `backend/tests/test_isolation_accounts.py`.
- **Kredyty konta.** Kredyt jest jednostką pracy agenta: konto dostaje przydział z planu,
  każdy zakończony przebieg pomniejsza saldo według cennika (żetony modelu plus dopłata za
  narzędzia liczone czasem maszyny), a puste konto nie przyjmuje kolejnego zlecenia. Każda
  zmiana salda ma wpis w księdze. Saldo i historia w module Płatności oraz pod
  `GET /api/platnosci/kredyty`; cennik opisuje `docs/payments/credits.md`.
- **Podłączanie skrzynki pocztowej w aplikacji.** Konto, hasło i serwery podaje się w module
  Poczta (z podpowiedziami dla Gmaila, Outlooka, WP, Onetu, Interii i o2); zapis następuje
  dopiero po udanym logowaniu IMAP i SMTP. Zniknęło zapisywanie poświadczeń skryptem na
  serwerze, przez które każdy zalogowany czytał tę samą skrzynkę.
- Katalog możliwości agenta w trzech miejscach, wszystkie z jednego źródła: sekcja
  „Osiem dziedzin. Jedna rozmowa." na stronie produktu (zakładki dziedzin, nagranie
  pracy narzędzia, przykładowe polecenia), publiczna strona `/portal/narzedzia`
  z wyszukiwaniem oraz moduł „Narzędzia" w aplikacji, w którym kliknięcie przykładu
  otwiera nową rozmowę z gotowym zdaniem. Spis wypisuje `frontend/scripts/tools.py`
  z rejestru `backend/nexus/tools`, więc nie da się obiecać narzędzia, którego nie ma.
- Strona `/portal/zastosowania`: osiem sytuacji z życia i z pracy z animacją kampanijną,
  przykładowym poleceniem i wykazem narzędzi, które wykonują pracę.
- Pełny katalog materiałów ruchomych w aplikacji: `frontend/scripts/assets.py` przenosi
  wszystkie nagrania z pakietów `promocja/film`, `promocja/kampania`, `motion/states`
  i `motion/start` (9 filmów, 20 animacji kampanijnych, 27 animacji stanów, 18 animacji
  startu) i wypisuje ich spis do `frontend/src/media/catalog.ts`.
- Tryb rozmowy głosowej: komunikaty o mikrofonie po polsku (brak zgody, brak urządzenia,
  urządzenie zajęte, brak HTTPS) zamiast surowego tekstu przeglądarki oraz przycisk
  „Spróbuj ponownie" po podłączeniu mikrofonu lub udzieleniu zgody.
- Założenie projektu Danaco Nexus.
- Asystent AI z interfejsem czatu: historia rozmów, przesyłanie plików (przycisk,
  przeciąganie, wklejanie), strumieniowanie odpowiedzi i działań narzędzi, podgląd
  i pobieranie wyników, anulowanie zadań, układ dla komputerów, tabletów i telefonów.
- Agent działający przez Claude Code CLI (`claude-opus-5`, zapasowo `claude-sonnet-5`)
  na subskrypcji konta Claude, z sesją CLI utrzymującą kontekst rozmowy; narzędzia
  udostępnia serwer MCP projektu. Zadania w kolejce PostgreSQL wykonuje proces roboczy.
- Narzędzia agenta (rdzeń): OCR z przeszukiwalnym PDF (Tesseract), poprawa skanów
  (OpenCV, unpaper), korekta zdjęć, retusz portretów, powiększanie Real-ESRGAN,
  ImageMagick, konwersje obrazów i dokumentów (LibreOffice, Inkscape), tworzenie
  dokumentów, korekta językowa (LanguageTool), podział, łączenie i edycja PDF,
  wykrywanie granic dokumentów, audio i wideo (FFmpeg), archiwa ZIP, baza wiedzy
  z wyszukiwaniem semantycznym (Qdrant).
- Logowanie administratora (Argon2, sesje w bazie, ochrona CSRF, limit prób).
- Wdrożenie bez Dockera: skrypt instalacji, własny klaster PostgreSQL 18, Qdrant
  i LanguageTool w katalogu projektu, usługi systemd, szablon witryny Caddy.
- Chmura osobista Nextcloud (FrankenPHP, baza w klastrze projektu, zadania w tle co 5 minut)
  z synchronizacją na komputer i telefon oraz narzędzia agenta `cloud_browse`,
  `cloud_import` i `cloud_save`; odnośnik do chmury w interfejsie.
- Skrypt rekordów DNS w strefie OVH i witryna Caddy dla `danaco-nexus.pl`
  i `cloud.danaco-nexus.pl`.
- Aplikacja PWA: instalacja na Androidzie, iPhonie i Windows, własna ikona, tryb
  pełnoekranowy, powłoka offline, powiadomienie o nowej wersji.
- Nowy interfejs na Tailwind CSS 4: motyw ciemny domyślnie, jasny i systemowy.
- Rozmowa głosowa: mówisz i słuchasz odpowiedzi (Whisper large-v3-turbo, głosy Piper),
  odpowiedź czytana zdanie po zdaniu, przerywanie głosem.
- Transkrypcja mowy z audio i wideo (`transcribe_audio`, faster-whisper).
- Valkey (Redis) projektu: powiadomienia o zdarzeniach zadań i pamięć podręczna chmury.
- Logowanie jednokrotne do chmury z sesji Nexusa; adresy `api.` i `cloud.danaco-nexus.pl`.
- Polecenie diagnostyczne `doctor` (programy, usługi, Claude Code CLI, serwer MCP).
- `frontend/scripts/assets.py` — przeniesienie pakietów marki (tokeny, kroje, znak,
  tła, nagrania, film) do katalogu publicznego aplikacji; uruchamiane automatycznie
  przed `dev` i `build`.
- Paleta poleceń pod `Ctrl K`: moduły, rozmowy, zmiana motywu i przekazanie pytania
  do pola wiadomości.
- Klawisz `Esc` zatrzymuje pracującego agenta (obietnica ze strony produktu).
- Dane strukturalne `FAQPage` z czternastoma pytaniami na stronie produktu.
- Piaskownica „Wypróbuj teraz” pod adresem `/wyprobuj` — pokaz bez konta:
  pięć scenariuszy na plikach przykładowych, twarde limity gościa, kasowanie danych
  po wygaśnięciu sesji (`backend/nexus/demo/`, `frontend/src/demo/`).
- Portal produktowy pod `/portal`: oferta, funkcjonalności, cennik, dokumentacja,
  blog, centrum wiedzy, kontakt, konto klienta, panel klienta i panel redaktora;
  własny model treści, wyszukiwanie, kanał Atom, `sitemap.xml` i `robots.txt`
  (`backend/nexus/portal/`, `frontend/src/portal/`).
- Moduł Płatności: plany, subskrypcje, faktury i kupony na Stripe Checkout
  i Billing Portal, webhooki przetwarzane idempotentnie
  (`backend/nexus/payments/`, `frontend/src/payments/`).
- Materiały kampanii w `promocja/kampania/`: film marki i film funkcji po 30 s oraz
  sześć animacji tematycznych po 15 s w trzech formatach (16:9, 1:1, 9:16) —
  dwadzieścia materiałów, czterdzieści plików wideo (MP4 i WebM), osiemdziesiąt
  plików napisów PL i EN, dwadzieścia okładek i osiem scenopisów.
- Biblioteka komponentów i ruchu (`frontend/src/ui/`) zbudowana na tokenach.
- Metadane wyszukiwarek na stronie produktu (opis, canonical, Open Graph, dane
  strukturalne); ekrany za logowaniem oznaczone jako nieindeksowane.

#### Zmieniono

- **Mapa danych w kodzie nie znała sześciu tabel.** `docs/compliance/data-in-code.md` stawia
  zasadę „tabela bez wiersza w tym dokumencie jest luką dokumentacji”, a porównanie
  `Base.metadata.tables` z treścią dokumentu pokazało brak sześciu: `grupy`,
  `grupy_czlonkowie`, `grupy_zaproszenia`, `agenci_uzytkownika`, `pliki_katalogi`,
  `ustawienia_konta`. Najważniejsza z nich trzyma **adres e-mail osoby zapraszanej do
  grupy**, także takiej, która nie ma konta. Wiersze dopisane; przypisanie do czynności
  przetwarzania zostawione do przeglądu prawnego.

- **Blokada bramki nie zostawia już śmieci w korzeniu repozytorium.** `BRAMKA_LOCK` jest
  ścieżką pliku blokady, więc podanie samej nazwy (`BRAMKA_LOCK=gate7`) tworzyło pusty plik
  tam, skąd uruchomiono skrypt. Nazwa bez ukośnika oznacza teraz plik w `wydania/`.

- **Wydanie przestało kopiować te same nagrania od nowa.** Artefakt waży 652 MB, z czego
  589 MB to filmy galerii i kampanii — identyczne w każdym wydaniu, a właściwy kod strony
  to 1,4 MB. Przy kilkunastu wydaniach dziennie katalog `wydania` urósł do 48 GB. Kopia
  gotowego interfejsu idzie teraz przez `rsync --link-dest` do poprzedniego wydania: plik
  bez zmian staje się twardym dowiązaniem, zmieniony kopiuje się normalnie. Wydania są
  tylko do odczytu, a `prune.sh` usuwa całe katalogi — współdzielenie i-węzłów niczego nie psuje.
  Bez rsynca albo przy pierwszym wydaniu skrypt kopiuje po staremu. Przy okazji znika
  koszt po stronie użytkownika: dowiązany plik zachowuje czas modyfikacji z poprzedniego
  wydania, więc ETag nagrania przestaje się zmieniać po każdym wdrożeniu i przeglądarka
  nie ściąga tych samych 400 MB filmów jeszcze raz.

- **Portal obiecywał pokaz, którego nie ma.** Odpowiedź „Jak zacząć bez zakładania konta?”
  mówiła o pięciu gotowych zadaniach pod `/wyprobuj` (faktura ze skanu, stare zdjęcie…).
  Ten ekran zniknął dawno temu — `/wyprobuj` zakłada konto próbne i wpuszcza do pełnej
  aplikacji, a w `frontend/src/demo/` został sam `WejscieGoscia.tsx`; żaden kod interfejsu
  nie sięga do `/api/demo`. Odpowiedź opisuje teraz to, co gość naprawdę zastanie.
  `docs/demo/README.md` też mówił o ekranie „do podpięcia” — rozdział opisuje stan
  faktyczny i zostawia właścicielowi decyzję, czy zaplecze pokazu (pięć scenariuszy,
  `/api/demo/*`) ma doczekać własnego ekranu, czy zniknąć.
- **Trzy inne miejsca w dokumentacji mówiły o stanie sprzed wdrożeń.** Płatności:
  „brakuje wyłącznie konfiguracji Stripe”, a cennik na produkcji odpowiada
  `sprzedaz_aktywna: true`. Roadmapa i architektura docelowa: „bramki istnieją,
  brakuje automatu” — bez wzmianki, że `deploy/deploy/server-release/build.sh` spina je w jeden
  bieg i bez kompletu zielonych nie wypuszcza wydania. Wszystkie trzy opisują teraz
  stan z dzisiaj.

- **Dokumentacja portalu przestała straszyć niezałataną dziurą.** `docs/portal/README.md`
  opisywał patch „do wykonania” w `auth.py` — licznik nieudanych logowań miał dać się
  obejść nagłówkiem `X-Forwarded-For`. Kod jest poprawiony od dawna i szerzej niż
  w szkicu: nagłówek liczy się wyłącznie w żądaniu z pętli zwrotnej i brany jest jego
  ostatni wpis (`SIECI_PROXY`, `_proxy_zaufane`, `client_ip`), a pilnują tego dwa testy
  w `test_security.py`. Rozdział i lista spraw otwartych mówią teraz, jak jest.

- **Jeden tytuł strony na każdej szerokości.** Przemiatanie nagłówków (liczone tylko
  elementy widoczne) pokazało dwie odwrotne usterki. Na komputerze pięć modułów nie miało
  żadnego `h1`: poczta, kalendarz i chmura rysują go tylko w gałęzi z pełnym interfejsem,
  więc w stanie „niepodłączone” znikał, a wiedza i badania miały tytuł jako `h2`. Na
  telefonie siedem modułów miało dwa `h1` naraz — pasek kompaktowy powłoki i własny
  nagłówek modułu: sześć razy z tą samą nazwą („Obrazy”, „Studio”, „Strony”, „Tłumacz”,
  „Ustawienia”, „Agenci”) i raz z dwiema różnymi („Kod” w pasku, „Projekty” w kolumnie).
  Pasek jest teraz etykietą (`p`), a tytuł niesie wyłącznie moduł: widoczny tam, gdzie
  był, i `sr-only` tam, gdzie widocznego nie ma (poczta, kalendarz, chmura, wiedza,
  badania oraz pliki na telefonie). Wygląd bez zmian, a na każdej szerokości jest dokładnie
  jeden `h1`.

- **Nieistniejąca strona portalu też zwraca 404.** Po poprawce dla wpisów został drugi
  przypadek miękkiego 404: adres w rodzaju `/portal/takiej-strony-nie-ma` odpowiadał
  kodem 200 z powłoką. Serwer sprawdza teraz adres na liście stron z mapy witryny
  (`nexus.portal.kanaly.STRONY_STALE` — jedno źródło dla mapy i dla tej kontroli) plus
  cztery strony zamknięte przed robotami: wyszukiwarka, konto klienta, panel klienta
  i panel administratora. Nowa strona portalu i tak musi trafić do tej listy, bo inaczej
  nie ma jej ani w mapie witryny, ani we własnych znacznikach podglądu — a teraz pilnuje
  tego test, który czyta spis stron wprost z `frontend/src/portal/routes.ts`.

- **Dwie karty podpowiedzi na pustym czacie stoją równo.** Przycisk domyślnie centruje
  swoją treść w pionie, więc karta z krótszym opisem miała tytuł jedenaście pikseli
  niżej niż sąsiednia — na ekranie, który widać po każdym uruchomieniu. Karty układają
  treść od góry (`flex flex-col items-start`).

- **Każde ze 101 narzędzi ma podgląd na karcie.** „Co potrafi Nexus” dobiera do karty
  nagranie z pakietu ruchu, ale wykaz przypisań obejmował 69 pozycji — pozostałe 32
  (wyszukiwanie ikon, biblioteki Lottie i materiałów, przeglądarka agenta, napisy,
  większość narzędzi stron) pokazywały sam znak na szarym tle i wyglądały na
  niedokończone. Wykaz jest domknięty: każda pozycja bierze nagranie sąsiada z tej samej
  rodziny, więc nie przybył ani jeden plik.

- **Koniec cyklu importów w warstwie ruchu.** `motion/screen-transitions.tsx` brał `ZnakRuchu`,
  `NagranieStartu` i `ograniczonyRuch` z beczki `motion/index.ts`, a ta eksportuje ten sam
  plik — madge pokazywał cykl `motion/index.ts > motion/screen-transitions.tsx`. Import idzie
  teraz wprost do sąsiadów; po zmianie „No circular dependency found” na 252 plikach.

- **Zapasowe pobranie z arXiv ma limit rozmiaru.** Gdy brama arXiv odrzuca zapytanie
  httpx kodem 406, moduł badawczy powtarza je biblioteką standardową — i czytał
  odpowiedź bez żadnego pułapu (`response.read()`), więc obca brama mogła oddać dowolnie
  duży dokument. Teraz obowiązuje 8 MB (odpowiedź dla setki prac to ułamek megabajta),
  a przekroczenie kończy się czytelnym błędem zamiast rosnącym zużyciem pamięci.
  Znalezione przemiataniem semgrep regułami z serwera.

- **Nagłówki w pustych modułach bez przeskoku.** Przemiatanie struktury nagłówków
  (13 modułów i 15 stron portalu) znalazło trzy miejsca ze skokiem z `h1` na `h3`:
  pustostan poczty, kalendarza i chmury stoi wprost pod tytułem modułu, a `EmptyState`
  zawsze rysował `h3`. Komponent przyjmuje teraz poziom nagłówka; w tych trzech
  miejscach jest `h2`, w pustostanach zagnieżdżonych w sekcji z własnym `h2` zostaje
  `h3`. Portal: po jednym `h1` na stronę, zero przeskoków.

- **Puste sekcje portalu przestały odsyłać donikąd.** Blog i centrum wiedzy bez wpisów
  radziły „zajrzyj do dokumentacji”, dokumentacja bez spisu — „wybierz zagadnienie ze
  spisu obok”, a wyszukiwarka bez trafień — „przejrzyj spis dokumentacji”. Wszystkie trzy
  rady prowadziły do miejsca, które też jest puste (blog, wiedza i dokumentacja mają dziś
  zero pozycji). Teraz każda pusta sekcja mówi, jak jest, i podaje dwa wyjścia, które
  działają niezależnie od redakcji: wypróbowanie Nexusa bez rejestracji i kontakt.
  Dokumentacja pobiera przy okazji spis raz zamiast dwa razy.

- **Odsyłacz do strony portalu pokazuje jej własny opis.** Znaczniki z serwera miały
  tylko trzy strony portalu (cennik, funkcje, kontakt) — pozostałe dziewięć dostawało je
  dopiero od przeglądarki, a Facebook, LinkedIn, Slack i komunikatory skryptów nie
  uruchamiają: wrzucony odsyłacz do oferty, zastosowań, dokumentacji, bloga, centrum
  wiedzy, narzędzi, polityki prywatności, regulaminu i plików cookie pokazywał opis całej
  witryny. Wszystkie dziewięć ma teraz własny tytuł, opis, Open Graph i adres kanoniczny
  w HTML-u z serwera. Tytuł kanału Atom dostał pauzę zamiast półpauzy — zgodnie z resztą
  materiałów marki.

- **Nieistniejący wpis portalu zwraca 404.** Adres w rodzaju `/portal/blog/czegos-takiego-nie-ma`
  odpowiadał kodem 200 z powłoką aplikacji — to „miękkie 404”: wyszukiwarka trzyma taki
  adres w indeksie i pokazuje go zamiast działającej strony. Serwer rozpoznaje teraz
  adresy pozycji portalu (`sciezka_tresci`) i przy braku wpisu odsyła 404 z tą samą
  powłoką. Awaria bazy nie jest brakiem wpisu: wtedy odpowiedź zostaje przy 200, żeby
  chwilowy błąd nie wyrzucił opublikowanego wpisu z wyników wyszukiwania.

- **Logotyp pobiera tylko ten plik, który widać.** W drzewie stały oba warianty
  (jasny i ciemny), a jeden był chowany klasą `dark:hidden` — przeglądarka pobiera
  obrazek także przy `display: none`, więc każde wejście ciągnęło 9 kB grafiki, której
  nikt nie zobaczy; w pasku i stopce portalu razem 18 kB. Teraz wariant wybiera stan
  motywu (obserwator klasy `.dark`), więc przełączenie motywu nadal podmienia logotyp
  od razu. Test: `frontend/src/__tests__/logo.test.tsx`.

- **Strona produktu mówi prawdę o mowie.** Tekst obiecywał „mowę rozpoznaje Whisper,
  odpowiedź czyta Piper jednym z trzech polskich głosów”, a od czasu wpięcia klucza
  Google pierwszym torem jest Cloud Speech i trzydzieści głosów Chirp3-HD; modele na
  serwerze są zapasem na brak sieci (README, rozdz. „Rozmowa głosowa”). Poprawione
  w odpowiedzi na pytanie o głos, w podpisie karty, na liście technologii i w opisie
  „Mowa” w portalu. Zamyka pozycję z `docs/orkiestracja/DO-WPIECIA.md`, która od dnia
  opisania stała jako „opisane, niewpięte”.

- **API na osobnej domenie kompresuje odpowiedzi.** `danaco-nexus.pl` miało
  `encode zstd gzip`, a `api.danaco-nexus.pl` — po którym chodzą integracje — nie, więc
  ten sam JSON szedł tam nieskompresowany. Wyrównane; strumień zdarzeń zadań nadal idzie
  bez buforowania (`flush_interval -1`). Zmiana wymaga przeładowania Caddy hosta.

- **HEAD odpowiada tym samym co GET.** Trasa zbiorcza serwera przyjmowała wyłącznie
  `GET`, więc `HEAD` na pliku albo stronie kończyło się 405 — a tym pytają sprawdzarki
  odsyłaczy, monitoring dostępności i pośredniki, zanim cokolwiek pobiorą. Teraz
  odpowiedź ma ten sam status i nagłówki (`etag`, `content-length`, `cache-control`),
  tylko bez ciała, zgodnie z RFC 9110 §9.3.2.

- **Adres /m/czat otwiera rozmowę.** W pasku „Czat” stoi obok modułów i nazywa się tak
  samo, ale w rejestrze modułem nie jest — wejście pod `/m/czat` (zakładka, wpisany
  adres) kończyło się planszą „Moduł »czat« nie jest zainstalowany w tej wersji
  Nexusa”. Trasowanie rozpoznaje teraz `czat`, `chat` i `rozmowa` jako rozmowę, tak jak
  już wcześniej rozpoznawało `/m/glos` jako nakładkę głosową.

- **Pasek portalu mieści się w jednym wierszu.** Pomiar na siedmiu szerokościach
  (1024–1920 px) pokazał 108 px wysokości wszędzie powyżej 1280 px: dziewięć nazw
  zajmowało 874 px przy 650 px dostępnych, więc „Szukaj”, „Konto klienta” i
  „Aplikacja” spadały pod spód. W pasku zostaje ścieżka produktu — Oferta, Funkcje,
  Zastosowania, Narzędzia agenta, Cennik (482 px) — a Dokumentacja, Blog, Centrum
  wiedzy i Kontakt przechodzą pod przycisk „Menu”, który jest teraz widoczny także na
  dużym ekranie i rozwija pełną mapę portalu. Po zmianie pasek ma 64 px na każdej
  z mierzonych szerokości. Rozwinięcie zamyka Escape i wchodzi ruchem (`ui-wejscie`),
  tak samo jak menu na stronie produktu.
- **Wąski telefon dostaje sam znak zamiast logotypu.** Przy 360 px — najczęstszej
  szerokości ekranu Androida — logotyp z napisem (151 px) nie mieścił się obok
  „Aplikacji” i „Menu” i pasek miał 98 px zamiast 64 px. Poniżej 390 px zostaje sam łuk
  (23 px); od 390 px w górę logotyp jest jak był.

- **Plan nazywa się wszędzie tak samo.** Katalog planów i portal mówiły „Grupa”, a
  strona produktu w trzech miejscach „Zespół” — ta sama oferta pod dwiema nazwami.
  Teksty na stronie produktu, komentarz w `config.py` i dokumentacja (płatności,
  kredyty, rejestr czynności, plan poczty) idą teraz za katalogiem
  (`backend/nexus/payments/plans.py`): Osobisty, Pro, Grupa.
- **Karty cennika podają przestrzeń.** Lista w karcie planu wymieniała „Chmura
  osobista” bez liczby, choć opis Open Graph i odpowiedzi w pytaniach mówią o 1 GB,
  2 GB i 10 GB. Każda karta pokazuje teraz swoją wielkość — i mówi o niej tak jak katalog
  planów: „2 GB na pliki, pocztę i chmurę”, bo przestrzeń konta jest jedna i wspólna dla
  plików rozmów, chmury i skrzynek. „Chmura — 2 GB” czytało się jak osobny zapas.
- **Podpis wybranej głębokości badania czytelny.** Pomiar kontrastu w całym oknie
  (13 modułów, tekst kontra tło składane z przezroczystościami) znalazł jedno miejsce
  poniżej progu: podpis pod wybraną głębokością w module Badania był bielą przy 80%
  krycia na wypełnieniu Iris — 3,6 przy 11 px, próg WCAG 1.4.3 to 4,5. Pełna biel daje
  5,5 i nadal czyta się jako podpis, bo jest mniejsza i lżejsza od nazwy.

- **Schowany panel rozmów zniknął też dla klawiatury.** Na telefonie panel jest przesuwany
  za krawędź ekranu (`-translate-x-full`), ale przesunięcie nie wyjmuje go z kolejności
  tabulacji ani z drzewa dostępności: pomiar na ekranie 390 px pokazał **pięć kontrolek,
  które można było wybrać, choć ich nie widać** — „Zamknij panel”, pole szukania rozmów,
  „Nowa rozmowa”, „Więcej działań” i przycisk konta. Schowany panel dostaje teraz
  `visibility: hidden` (na komputerze `md:visible`, bo tam nie ma go czym wysuwać).
  `visibility` zmienia się skokowo dopiero na koniec przejścia, więc wysuwanie wygląda
  tak samo jak dotąd. Ta sama pułapka była w module Pliki: przyciski „Zmień” i „Usuń”
  przy katalogu wychodziły spod `opacity-0` dopiero po najechaniu myszą, a tabulacja
  zatrzymywała się na nich mimo to — teraz odsłania je także ustawienie ostrości.

- **Usterki dostępności z audytu Lighthouse (oś axe).** Cztery znaczki niosły nazwę
  w `aria-label` na zwykłym `span` bez roli — ARIA in HTML tego zabrania, więc nazwa mogła
  w ogóle nie dotrzeć do czytnika ekranu. Kropka rodzaju karty w sekcji „Funkcje” i kropka
  „nieprzeczytana” w Poczcie dostały rolę `img`, wskaźnik pracy w Badaniach rolę `status`. Przycisk odtwarzania filmu miał widoczny podpis („60 s ·
  lektor PL · napisy PL i EN”), którego nie było w jego nazwie dostępnej — to łamie
  WCAG 2.5.3 („Label in Name”): czytnik ekranu czyta jedno, a sterowanie głosem szuka
  drugiego. Ten sam podpis wchodzi więc teraz do nazwy dostępnej co do znaku (jedna stała
  w kodzie na oba miejsca), a `aria-hidden` na podpisie chroni przed przeczytaniem go dwa
  razy. Ocena dostępności strony produktu w Lighthouse: od 97 do 100.

- **Karta strony w mediach społecznościowych podaje prawdziwą przestrzeń.** `og:description`
  i `twitter:description` obiecywały „2 GB na start”, a plan Osobisty daje 1 GB — 2 GB jest
  dopiero w Pro. Treść samej strony była poprawna (100 MB przez 7 dni próbnych, 1 GB
  w Osobistym, 2 GB w Pro, 10 GB w Zespole), rozmijał się z nią wyłącznie opis karty.

- **Widać, że wyszło nowe wydanie.** Ustawienia mają sekcję „Co nowego” z wykazem zmian
  bieżącego wydania, ale nic do niej nie prowadziło: produkt zmienia się po kilkanaście
  razy dziennie, a jedyną informacją o nowym wydaniu było to, że coś wygląda inaczej.
  Przy „Więcej” w pasku modułów (tam mieszkają Ustawienia) zapala się teraz kropka, gdy
  wyszło wydanie, którego wykazu na tym urządzeniu jeszcze nie otwierano — i gaśnie, gdy
  ktoś go otworzy. Pytanie o wydanie idzie raz na uruchomienie okna; brak pamięci
  przeglądarki (tryb prywatny) niczego nie psuje.

- **Jedno otwarcie zamiast dwóch — i zawsze.** Pomiar w przeglądarce pokazał, skąd brało
  się wrażenie zepsutej animacji na wejściu: strona ma ekran ładowania marki
  (`public/loading/loading.js` — iskra rysuje łuk znaku pociągnięciem światła, punkt
  opada, Aurora rozlewa się z punktu, łuk przelatuje w łuk nagłówka), a **na wierzchu
  dokładała się druga plansza**: nakładka Reacta z nagraniem `intro-znaku`. Pakiet
  aplikacji wchodzi po ponad sekundzie, więc kolejność na ekranie była taka: otwarcie
  marki, gotowa strona, a po chwili znowu zasłona z tym samym znakiem — tym razem białym,
  bez Aurory. Do tego ekran ładowania **kasował się sam**, gdy strona była gotowa szybciej
  niż w 150 ms (pamięć podręczna, szybkie łącze) — wtedy otwarcia nie było w ogóle.
  Teraz otwarcie jest jedno, rysuje je ekran ładowania i gra zawsze przy pierwszym wejściu
  w sesji (`prog: 0`), a strona czeka z wejściem nagłówka na jego sygnał
  (`dn:ladowanie-przejscie`). Ustawienie idzie osobnym plikiem (`/ladowanie/options.js`),
  a nie skryptem wpisanym w stronę: nagłówek Content-Security-Policy aplikacji ma
  `script-src 'self'` bez `'unsafe-inline'`, więc wersja wpisana wprost w dokument działała
  wyłącznie na serwerze deweloperskim, a na produkcji nie wykonała się ani razu. Plik jest
  wyjęty spod `.gitignore` (`frontend/public/loading/` to skład kopii z pakietu marki):
  bez tego w świeżym klonie otwarcie wracałoby do domyślnego progu, czyli znikałoby na
  gotowej stronie — dokładnie ta usterka, od której się zaczęło. Strona
  czyta też stan planszy prosto z dokumentu, nie tylko ze zdarzenia — plansza potrafi zejść,
  zanim pakiet aplikacji się wykona, i sygnał nie miał wtedy kogo zastać — a wtedy nagłówek
  stał w pierwszej klatce (przy kryciu zero) przez kilka sekund. Samo czekanie ma teraz
  sufit: 1,4 s **od otwarcia dokumentu** na wejście strony i 4 s na gotowość planszy —
  element o kryciu zero nie liczy się do „największego wyrysowania treści”, więc bez sufitu
  wynik czekałby dokładnie tyle, co plansza. Limit liczony od dokumentu, a nie od chwili
  powstania komponentu, nie psuje choreografii: na normalnym łączu pakiet wchodzi ok. 450 ms,
  a przelot zaczyna się ok. 600 ms, czyli grubo przed limitem; na łączu tak wolnym, że sam
  pakiet wchodzi później, wstrzymania nie ma wcale.

  **Pomiar.** To samo wydanie przed i po, ten sam host, Lighthouse: zmierzone w przeglądarce
  LCP **od 1201 ms do 409 ms**. Wynik symulowany (Lantern, dławione łącze) idzie w drugą stronę:
  od 4,0 s do 5,2 s, ocena wydajności od 81 do 74. Rozjazd bierze się stąd, że Lantern nie dławi
  zegarów strony, tylko przelicza zapisany przebieg na modelowe łącze: plansza i wejście
  dzieją się w nim w czasie rzeczywistym, a reszta w spowolnionym. Prawdziwej przeglądarce
  nowe otwarcie wyrysowuje treść trzy razy szybciej; gorszy jest wyłącznie model. Przy ograniczonym ruchu
  strona nie czeka na planszę w ogóle. Łuk znaku dostał wreszcie swój cel: łuk hero ma
  znacznik `data-dn-brama` opisany tak, żeby przelot kończył się dokładnie na nim, a nie na
  zastępczym rozchodzącym się kole. Nakładka `Otwarcie` i jej style zniknęły.

- **Uruchomienie aplikacji: plansza czeka na sesję, zamiast ustępować drugiemu ujęciu.**
  Okno grało tak samo dwa razy — ekran ładowania marki, a za nim ujęcie `uruchomienie-*`
  trzymane sztucznym minimum 820 ms. Teraz aplikacja zgłasza pobranie sesji ekranowi
  ładowania (`DanacoLadowanie.czekaj`), więc plansza schodzi dopiero nad gotowym oknem;
  ujęcie uruchomienia zostaje wyłącznie na wypadek długiego oczekiwania (słaba sieć,
  zimny serwer) i w zwykłym otwarciu nie pokazuje się wcale.

- **Pola formularzy wreszcie słuchają podanej szerokości.** Wspólne pole (`ui/field`)
  dokładało sobie `w-full` nawet wtedy, gdy wywołujący podał własną szerokość: `w-full`
  i `w-44` to dwie klasy tej samej warstwy, więc o zwycięzcy decydowała kolejność
  w arkuszu, a nie w atrybucie — i zawsze wygrywała pełna szerokość. W Tłumaczu pasek
  wyboru języków rozjeżdżał się przez to na komputerze na cztery kontrolki na całą
  szerokość, jedna pod drugą, zamiast stać w jednym wierszu; to samo dotyczyło sześciu
  innych miejsc (Ustawienia, sesja Kodu). Pole dokłada `w-full` tylko wtedy, gdy
  szerokości nikt nie podał.

- **Kalendarz i Chmura przed podłączeniem przestały wyglądać na awarię.** Konto bez własnej
  przestrzeni w chmurze (między innymi konto próbne) dostawało z serwera 503 z komunikatem dla
  administratora — „Kalendarz nie jest skonfigurowany (brak adresu chmury lub hasła
  aplikacji)”, „Chmura osobista nie jest skonfigurowana (brak adresu Nextcloud lub hasła
  aplikacji)” — i oba moduły stawiały go na czerwonym pasku alarmowym nad pustą siatką
  tygodnia albo pustym folderem. Teraz ten jeden przypadek ma w obu własny stan: spokojne
  wyjaśnienie, skąd biorą się terminy i pliki oraz co można zrobić w międzyczasie.
  Pozostałe błędy dalej idą na pasek, bo są błędami. Oba stany dają też coś do zrobienia
  teraz: Chmura otwiera moduł „Pliki”, Kalendarz zaczyna rozmowę o planie tygodnia.
  Przy okazji korzeń ścieżki w Chmurze nazywa się „Chmura”, a nie „Cloud” — było to jedyne
  angielskie słowo na tym ekranie, tuż pod nagłówkiem „Chmura”.

- **Komunikaty błędów nie wypisują już wnętrzności serwera.** W czterech miejscach treść
  wyjątku szła wprost do odpowiedzi API: wyszukiwanie po znaczeniu odsyłało `Baza wektorowa
  jest niedostępna: <treść wyjątku>` (komunikat biblioteki razem z adresem i portem usługi),
  chmura w trzech miejscach `Brak połączenia z chmurą: <treść wyjątku>` (adres serwera
  Nextcloud), a odczyt tekstu z pliku — wyjątek parsera ze ścieżką pliku na dysku serwera.
  Użytkownik i tak nie mógł z tym nic zrobić. Szczegół idzie teraz do dziennika serwera,
  a do rozmowy wraca jedno zdanie o tym, co się stało i co zrobić.

- **Adres modułu spod nazwy z paska przestał prowadzić donikąd.** Cztery moduły mają
  w pasku nawigacji inną nazwę niż identyfikator w adresie: `cloud` („Chmura”),
  `research` („Badania”), `urzadzenia` („Sprzęt”) i `mozliwosci` („Narzędzia”).
  Kto przepisał adres z nazwy na pasku albo dostał go od kogoś, trafiał pod `/m/chmura`
  na komunikat „Moduł «chmura» nie jest zainstalowany w tej wersji Nexusa” — moduł był na
  miejscu, tylko pod inną nazwą. Rejestr modułów przyjmuje teraz `aliasy`, powłoka sprowadza
  alias do identyfikatora (podświetlenie paska i przejście widoku działają jak zwykle),
  a test pilnuje, żeby żaden alias nie zasłaniał innego modułu.

- **Domknięcie logowania bez cudzego imienia na ekranie.** Po zalogowaniu (i po wejściu
  na konto próbne) grało ujęcie `logowanie-ciemny`/`logowanie-jasny` z pakietu ruchu.
  Przejrzane klatka po klatce okazało się makietą produktu, a nie ruchem znaku: widać na
  nim cudzy formularz logowania z wpisanym adresem i powitanie „Dzień dobry, Dariuszu”.
  Każdy użytkownik dostawał więc po swoim zalogowaniu obce imię i drugi raz czynność,
  którą przed chwilą wykonał — w kadrze 1920 × 1080 obciętym do okna, więc nieczytelnym.
  W to miejsce wchodzi znak w ruchu (moment `logowanie`, 1440 ms): ta sama choreografia,
  barwy marki, skaluje się do każdego ekranu. `EkranPrzejscia` przyjmuje teraz `moment`
  obok `nazwa`; wylogowanie zostaje przy swoim ujęciu, bo tamto jest ruchem znaku.
  Same nagrania (trzy warianty) przestały też trafiać do katalogu publicznego
  (`POMIJANE_NAGRANIA` w `frontend/scripts/assets.py`): nieużywany plik nie ma po co leżeć
  pod publicznym adresem razem z adresem e-mail w kadrze. Spis ujęć startowych powstaje
  z katalogu publicznego, więc zszedł z 18 pozycji na 15.

- **Pusty moduł przestał być wąskim paskiem pośrodku ekranu.** Wspólny pusty stan modułów
  biurowych trzymał treść w `max-w-sm` (384 px) bez względu na to, ile jej jest. Na ekranie
  komputera Poczta łamała przez to opis na cztery wiersze, a lista czterech rzeczy, które
  Nexus zrobi ze skrzynką, ściskała się w dwie wąskie kolumny — moduł wyglądał na
  niedokończony. Domyślna szerokość idzie na `max-w-md` (jeden akapit), a stan z bogatszą
  treścią podaje własną (Poczta: `max-w-2xl`).

- **Okno aplikacji przestało stać w miejscu.** Pakiet ruchu był podpięty do strony
  produktu i do katalogu „Możliwości”, a w samym oknie stało płaskie logo: pomiar
  w przeglądarce pokazał, że po wejściu do aplikacji nie odtwarza się **ani jedno**
  ujęcie. Teraz: znak w pustej rozmowie oddycha (nowy moment `spoczynek` — cykl cztery
  razy wolniejszy niż pętla myślenia, żeby stany się nie myliły), znak przy każdej
  odpowiedzi pulsuje w trakcie pracy, rozbłyska po skończonej turze i gaśnie przy
  niepowodzeniu, a ujęcie uruchomienia dostało 820 ms minimum — wcześniej sesja
  rozstrzygała się szybciej niż jedna klatka i animacji startu nikt nie widział. Ten sam
  oddech dostał ekran logowania — okno ma wyglądać na włączone, zanim ktokolwiek się zaloguje.
  Doszły też ujęcia stanów z pakietu `motion/states`, dotąd używane wyłącznie na stronie
  produktu: przeciąganie pliku nad oknem (`upuszczanie`), pusta lista rozmów
  (`pusta-rozmowa`) i brak wyników wyszukiwania (`brak-wynikow`). Odtwarza je nowy
  `NagranieStanu` — ten sam wzorzec co `NagranieStartu`, z tym samym wyłącznikiem ruchu.
  Dwa ujęcia po obejrzeniu wyniku z aplikacji **zdjęto**: `moment-mysli` dublowało znak przy
  tej samej odpowiedzi (dwa znaki obok siebie czytały się jak podwojone logo), a stany
  w pasku bocznym to ujęcia pełnoklatkowe, które w kolumnie szerokiej na 112 px wyglądają
  jak ciemny prostokąt. Zostały tam, gdzie mają miejsce: nakładka upuszczania pliku.
  Sprawdzone pomiarem na wdrożonym wydaniu: `znak-oddech` biegnie (cykl 9,6 s, skala rośnie
  między odczytami), a w czasie pracy agenta znak stoi na momencie `mysli`.
- **Przełącznik „ograniczony ruch” zaczął działać w całości.** Wyciszał wyłącznie
  nagrania sterowane skryptem; kaskady, przejścia widoków i ruch znaku szły dalej, bo
  CSS znał tylko ustawienie systemu. Reguła mieszka teraz w jednym miejscu
  (`preferences.ts`), a `zastosujRuch()` stawia na korzeniu dokumentu `data-ruch`, pod
  który podpięte są te same wyłączenia co pod `prefers-reduced-motion`. Trzy osobne kopie
  tej reguły (hook, karta kroku, odtwarzacz nagrań) zniknęły.
- **Gotowe sekcje Web Kitu przestały być bezimienne.** `site_kit_catalog` podawał same
  nazwy rodzin („hero”, „pricing”, „faq”) i liczbę sekcji — agent wiedział, że są, ale
  nie mógł wskazać żadnej, więc pisał je od zera. Teraz spis oddaje pozycje z nazwą, polskim
  opisem, wariantami i tagami, a `szukaj_sekcji` zawęża je po treści zapytania („cennik
  z przełącznikiem”, „kalkulator wyceny”). Katalogi bez składnika `Section.astro` odpadają
  — takie katalogi obiecują sekcje, których nie ma. Biblioteka urosła w tym czasie ze 148
  do 261 sekcji w 34 rodzinach (orkiestracja agentów), więc spis z zawężaniem przestał być
  wygodą, a stał się warunkiem korzystania z niej.
  Sprawdzone przebiegiem: preset `saas` z dołożoną sekcją `pricing/calculator`
  (`sections: [{use: …, props: …}]` w `site.yaml`, props wprost z `example.json`) buduje się
  i sekcja jest w gotowym HTML-u — 96 podstron.
- **Filmy mają wreszcie miniatury.** `/api/files/{id}/thumbnail` robił miniaturę obrazu
  i pierwszej strony PDF, a dla wideo oddawał 404 — w wykazie plików film był szarym
  prostokątem, a w storyboardzie montażu po ujęciu nie było widać, co w nim jest. Teraz
  klatkę wyjmuje FFmpeg (sekunda od początku, żeby ominąć czarną planszę) i wpada do tej
  samej pamięci podręcznej co reszta.
- **Ścieżki „/assets/…” w gotowych szablonach są prostowane przy wstawianiu.** Strony
  użytkowników stoją pod adresem `/s/<adres>/`, więc odwołanie liczone od korzenia domeny
  trafiało w pustkę — szablon wchodził do szkicu bez stylów i z martwym menu. Do tej pory
  `site_from_template` tylko o tym uprzedzał; teraz przelicza ścieżki na względne
  (atrybuty `href`, `src`, `poster`, `srcset` i `url(…)` w arkuszach) według zagnieżdżenia
  pliku i mówi w wyniku, ile ich poprawił. Adresy z protokołem (`https://`, `//cdn…`)
  zostają nietknięte — ostrzeżenie o zasobach z sieci nadal jest.
  **To samo dotyczyło witryn z presetów** (`site_from_kit`): Astro buduje je ze ścieżkami
  od korzenia (`/_astro/…`, `/_themes/…`, `/cennik`), więc **każda** witryna wstawiona do
  szkicu miała martwe style, kroje i całe menu. Sprawdzone na witrynie presetu `saas`:
  8118 poprawionych ścieżek w 228 plikach, podstrony otwierają się pod `/s/<adres>/`
  z pełnym wyglądem i działającą nawigacją. Odsyłacz do podstrony dostaje przy okazji
  kreskę na końcu (`/cennik` prowadzi do `./cennik/`), a serwer przekierowuje adres bez kreski na
  adres z kreską (308) — bez tego przeglądarka bierze ostatni człon za plik i podstrona
  otwarta z menu znów traci arkusze.
- **Open Doodles przestało być zestawem bez ani jednej ilustracji.** Zestaw przyszedł jako
  33 komponenty React z rysunkiem w środku, więc w spisie materiałów figurował z liczbą
  `liczba_svg: 0` — agent nie miał z niego czego wziąć. Rysunki zostały wyciągnięte do
  zwykłych plików SVG (`ilustracje/open-doodles/svg/`, barwy zestawu: kreska #1F2430,
  akcent #FF5678), sprawdzone renderem i opisane w `SVG-SKAD.txt` — licencja bez zmian (MIT).
- **Spis materiałów przestał proponować pliki budowy paczki.** Zestawy przychodzą czasem
  z całym repozytorium autora, więc `rollup.config.js`, aplikacja przykładowa i testy
  trafiały na początek spisu ilustracji. Teraz odpadają (`POMIJANE`, `POMIJANE_KATALOGI`
  w `backend/nexus/tools/assets.py`); `examples/` zostaje świadomie — three.js trzyma tam
  dodatki, z których agent korzysta.
- **Ustawienia na telefonie przestały wychodzić poza ekran.** Kafle sekcji brały
  szerokość najdłuższej treści (adres e-mail konta próbnego to jeden nierozdzielny wyraz)
  — pomiar w przeglądarce: kafel 506 px w kolumnie szerokiej na 358 px, więc pola, adres
  i przycisk kończyły się za krawędzią. Brakowało `min-w-0` na elemencie siatki.
- **Zakładki Chmury na telefonie zawijają się zamiast chować za krawędzią.** Pasek
  („Pliki · Ulubione · Kosz · Synchronizacja”) przewijał się w bok, ale nic tego nie
  zapowiadało — ostatnia zakładka po prostu kończyła się za ekranem. Na wąskim ekranie
  pasek zawija się teraz do dwóch rzędów; od `md` wraca kolumna z boku.
- **Podpis modułu na telefonie nie urywa się w pół słowa.** Przy nagłówku z przyciskami
  („Studio” z przełącznikiem Nagranie/Montaż) podpis przegrywał o miejsce i kończył się
  na „Nagranie: transkrypcja, n…”. Na wąskim ekranie schodzi teraz pod tytuł, na całą
  szerokość; na szerokim zostaje jak był. Przegląd ośmiu modułów przy 390 px: nigdzie nie
  ma poziomego przewijania.
- **Publikacja strony mówi, co jeszcze wychodzi do cudzych serwerów.** Odwołania do CDN-ów
  i cudzy adres kanoniczny były zgłaszane przy wstawianiu szablonu — czyli kilkanaście kroków
  przed publikacją, gdy jeszcze nikogo nie dotyczyły. `site_publish` sprawdza to teraz
  ponownie i oddaje w polu `do_sprzatniecia`, z poleceniem wymienienia tego użytkownikowi,
  zanim kliknie potwierdzenie. Rejestr czynności mówił, że takiej kontroli brakuje;
  ten brak jest zamknięty.
- **Cudzy adres kanoniczny w szablonie jest zgłaszany.** 24 z 81 zbudowanych szablonów
  kolekcji ma w podstronach `<link rel="canonical">` albo `og:url` wskazujący witrynę
  autora. Zostawione mówi wyszukiwarce, że strona użytkownika jest kopią tamtej — wynik
  `site_from_template` wymienia teraz te adresy z licznikiem. Przy okazji `canonical`
  i `alternate` przestały być liczone jako „zasób z sieci”: niczego nie pobierają, a
  zawyżały licznik i mieszały dwie różne sprawy (stąd od 48 do 44 szablonów z zasobami z sieci).
- **Ostrzeżenie o zasobach z sieci mówi, z jakich serwerów.** Podawało samą liczbę
  („witryna ma 559 odwołań”), z czego nie wynikało, co pobrać. Teraz wymienia serwery
  z licznikiem (`cdn.jsdelivr.net (557)`, `fonts.googleapis.com (16)`), a kroje z Google
  dostają osobną uwagę: to nie jest kwestia wyglądu, tylko wysyłki adresu IP
  odwiedzającego do Google — a serwer ma 2050 rodzin krojów u siebie. Przegląd kolekcji:
  48 z 81 zbudowanych szablonów sięga po zasoby z sieci.
- **Adresy w skryptach są zgłaszane, a nie po cichu przepisywane.** Przeliczanie ścieżek
  obejmuje HTML i CSS; w JavaScripcie ten sam zapis („/login”) bywa adresem strony, kluczem
  albo zwykłym tekstem, więc automat pomyliłby je ze sobą. Zamiast tego wynik mówi, ile
  takich adresów zostało i gdzie ich szukać — sprawdzone na szablonie panelu, który po
  wstawieniu przekierowywał na „/login” poza stroną użytkownika.
- **Spis szablonów aplikacji przestał zalewać odpowiedź.** Pełny wykaz z opisami to było
  12 777 znaków w jednym wyniku; teraz domyślnie 12 pozycji (4851 znaków), z liczbą
  wszystkich i podpowiedzią, czym zawęzić. Zawężanie działa też po stosie — „react”, „vue”,
  „next” dają odpowiednio po sześć pozycji.
- **Wykaz szablonów przestał kłamać o stanie zbudowania.** 21 pozycji w
  `$NEXUS_PROGRAMS_DIR/web/kolekcja` miało w `meta.json` `zbudowany: true` bez katalogu
  `witryna/` na dysku. Sam katalog narzędzia czytał ze stanu plików, więc agent nie był
  wprowadzany w błąd, ale wpisy czytają też inne projekty serwera — zostały poprawione.

- **Ustawienia przestały być trzema kafelkami.** Moduł miał wybór motywu, natywną listę
  głosów i cztery odsyłacze — i to było wszystko, co dawało się ustawić na koncie. Teraz
  są: profil (nazwa, firma, adres, plan) i zmiana hasła, praca (czym wysyła się wiadomość,
  od czego zaczyna się dzień), ograniczony ruch niezależny od ustawienia systemu, głos
  z próbką do odsłuchania, powiadomienia tej przeglądarki, wykaz zalogowanych przeglądarek
  z wylogowaniem pozostałych i eksport danych konta do JSON (RODO, art. 20). Preferencje
  trzyma konto (`/api/konto/preferencje`, tabela `ustawienia_konta`), nie `localStorage`,
  więc jadą za użytkownikiem na telefon i po wyczyszczeniu danych witryny. Każde
  ustawienie jest podpięte pod działające API — przełącznik, który niczego nie zmienia,
  jest gorszy niż jego brak. Pilnuje tego `backend/tests/test_account.py`.
- **Plansza otwarcia i ujęcie instalacji w ciasnym kadrze.** Intro znaku było nagrane
  w kadrze 1440 × 810, w którym sam znak zajmował 25% szerokości: przy wysokości 42vh
  schodził do ~160 px i pierwsze pół sekundy wyglądało jak pusty czarny ekran. Scena ma
  teraz kadr kwadratowy 640 × 640 ze znakiem na 62% szerokości, a pod nim dochodzi
  logotyp. Ujęcie instalacji dostało kadr 760 × 600 z ramą pulpitu, która zostaje przez
  całe nagranie, i kończy się otwartym oknem aplikacji — wcześniej scena była w 70% pusta
  i wyglądała jak czarny prostokąt z paskiem ikon przy dolnej krawędzi.
- **Moduł Kod przestał być pięcioma kolumnami bez hierarchii.** Pasek zaczyna się nazwą
  projektu i gałęzią, pobranie paczki i usunięcie projektu zeszły pod „⋯” (naga ikona
  kosza stała tuż obok pobierania), lista sesji korzysta z listy wyboru produktu zamiast
  natywnego `select`, a po otwarciu projektu środkowa kolumna od razu pokazuje README
  zamiast zdania w pustce.
- **Pasek modułów mieści się w oknie laptopa.** Osiemnaście pozycji nie mieściło się
  w pasku i cztery ostatnie stały poza widokiem. Wiersze są ciaśniejsze, a Narzędzia,
  Sprzęt, Płatności i Ustawienia zeszły pod przycisk „Więcej” z menu — te same pozycje
  są też w menu konta w panelu rozmów.
- **Natywne pola wyboru w barwach produktu.** W modułach zostało kilkanaście zwykłych
  `select`-ów (języki, kalendarze, formaty, konta pocztowe); każdy rysował się strzałką
  i tłem systemu i w motywie ciemnym odstawał od reszty. Jedna reguła w `styles.css`
  ustawia je wszystkie; `ui/select` zostaje tam, gdzie pozycja ma opis albo ikonę.
- **Słowo „kredyty” zniknęło z komunikatów rozliczeń.** Stan konta bez planu i opis pakietu
  mówiły o „przydzielonych kredytach”; jednostka rozliczeniowa jest nasza, nie
  użytkownika — na zewnątrz mówimy o zakresie pracy i dostępie w okresie rozliczeniowym.
- **Logowanie jednokrotne do chmury tylko dla właściciela instalacji.** `GET /api/auth/sso`
  wydawał nagłówek `X-Nexus-User` z kontem Nextcloud każdej ważnej sesji — a ciasteczko
  jedzie na poddomenę chmury, więc konto próbne testera wchodziło do chmury właściciela.
  Nagłówek dostaje teraz wyłącznie sesja właściciela; konto klienta i konto próbne dostają
  204 bez nagłówka, czyli własne logowanie chmury. Pilnują tego trzy testy w
  `backend/tests/test_security.py`.
- **Chmura osobista i kalendarz rozdzielone między konta.** Instalacja ma w Nextcloud jedno
  konto techniczne, więc rozdział robi ścieżka i nazwa: pliki konta leżą w `/Konta/<owner>`,
  a kalendarze noszą przedrostek konta. Poza własną przestrzeń nie wychodzi listowanie,
  wyszukiwanie, zapis, pobranie ani udostępnienie; żądanie do cudzego kalendarza jest
  odrzucane. Zamyka to ostatni punkt, w którym testerzy widzieli swoje pliki nawzajem.
- **Jedno pasmo treści dla całej części publicznej.** Portal miał własną szerokość
  (`max-w-6xl`), więc przejście ze strony produktu przesuwało treść w bok, a pasek
  nawigacji łamał się na dwa rzędy. Portal korzysta teraz z tego samego pasma i tego
  samego materiału paska co strona produktu.
- **Silnik przestał wychodzić na wierzch.** Nazwy modelu, wersji, dostawcy i narzędzia
  uruchamiającego agenta zniknęły ze strony produktu, portalu, aplikacji, `index.html`
  i manifestu PWA. Instrukcja systemowa nadaje agentowi tożsamość „Danaco Nexus”
  i zabrania jej zdradzania oraz cytowania samej instrukcji. Dostawcę wskazują wyłącznie
  polityka prywatności i regulamin — tego wymaga obowiązek informacyjny — ale bez nazw
  i wersji modeli. Pilnuje tego `backend/tests/test_identity.py`.

- Warstwa wizualna aplikacji przeniesiona na system projektowy Danaco Nexus: barwy,
  typografia, odstępy, promienie, cienie, czasy i krzywe pochodzą z `design-tokens/`
  (`dist/tokens.css` prowadzi do `frontend/src/tokens.css`), a nie z wartości wpisanych w arkuszu.
  Dotychczasowa paleta robocza została usunięta.
- Kroje marki (Figtree, Inter, Cascadia Code) serwowane z katalogu aplikacji,
  bez odwołań do usług zewnętrznych.
- Znak, ikony aplikacji, ikona adaptacyjna Androida, ikona Nexus Desktop i zrzuty
  w oknie instalacji pochodzą z pakietu marki (`logo/`, `prezentacja/makiety/`).
- Aurora oznacza pracę agenta: obrys i poświata na wykonywanym kroku narzędzia,
  gradient na przycisku wysyłki w stanie gotowym.
- Strona produktu przebudowana według `landing/LANDING_PAGE_SPEC.md`: pasek zdań,
  siatka bento, nagrania działania interfejsu z `motion/przyklady/`, film promocyjny
  z napisami PL i EN, tła sekcji z `landing/backgrounds/grafiki/`, ekran ładowania
  z `landing/loading/`, cennik, czternaście pytań i brama końcowa.
- Barwy Nexus Desktop, rozszerzenia przeglądarki i aplikacji Android sprowadzone
  do ról semantycznych z tokenów.
- Ekrany aplikacji ładowane na żądanie: gość na stronie produktu nie pobiera powłoki
  ani modułów.
- Czasy kroków agenta zapisywane po polsku (przecinek dziesiętny).
- `README.md` doprowadzony do stanu kodu: rejestr narzędzi rozbity na rdzeń i moduły,
  59 pozycji zamiast 22 opisanych wcześniej.
- Testy Nexus Desktop kończą się kodem 0 na Linuksie: dwa testy narzędzi plikowych
  pomijane poza Windows z podaniem powodu.
- Utrata zapisu sesji CLI nie przechodzi już bez śladu: w dzienniku pojawia się
  ostrzeżenie, a rozmowa dostaje komunikat o pracy na streszczeniu.
- Android: ikona ekranu startowego i ikona powiadomień z pakietu marki zamiast
  zastępczego znaku; tło widoku ustawione na barwę powierzchni aplikacji.
- Rozszerzenie przeglądarki: sygnet marki zamiast rysowanego w kodzie znaku,
  barwy panelu wstrzykiwanego na obce strony zgodne z tokenami.
- Nexus Desktop: kroje Inter i Cascadia Code dołączone do paczki instalacyjnej.
- Liczba narzędzi agenta na stronie produktu poprawiona z 26 na 59 (stan rejestru
  `backend/nexus/tools/`); gwarancja „zamknięty zestaw uprawnień” i odpowiedź
  w pytaniach doprecyzowane — agent ma narzędzia badawcze z dostępem do sieci,
  a działania na komputerze użytkownika wymagają potwierdzenia.
- Strona produktu jest indeksowana przez wyszukiwarki; nagłówek `X-Robots-Tag`
  w konfiguracji Caddy zawężony do ekranów za logowaniem, API i pobierania.
- Typy plików AVIF, WebP, WOFF2, VTT, MP4 i WebM podawane wprost przez serwer.

#### Naprawiono

- **Rola administratora wobec danych osób trzecich — rozstrzygnięta.** Cztery funkcje
  wnoszą do Nexusa dane osób, które nie zawarły z Danaco umowy: rozpoznawanie twarzy,
  czytanie stron przez dodatek, szkice odpowiedzi na SMS i zawartość ekranu telefonu.
  Decyzja właściciela: **administratorem jest użytkownik**, Danaco jest podmiotem
  przetwarzającym. Zapisane w rejestrze („wizerunek”, „szkice SMS”, „zawartość ekranu telefonu”) i w dokumencie zgodności
  (§6.3c) razem ze skutkami: umowa powierzenia dla klientów biznesowych, wyłączenie
  „na użytek własny” dla konsumentów i obowiązki z art. 28 oraz art. 30 ust. 2.

- **Ograniczenie ruchu wycisza też opóźnienia, nie tylko czasy trwania.** Obie gałęzie
  — systemowa (`prefers-reduced-motion`) i z ustawień konta (`data-ruch="ograniczony"`) —
  zerowały czas trwania animacji i przejść, ale zostawiały opóźnienie kaskady nietknięte.
  Pomiar na wydaniu: czas 0,00001 s, opóźnienie dalej 0,08–0,32 s. Przy `fill: both`
  znaczyło to, że treść stoi na kryciu 0 i wyskakuje schodkami, jedna pozycja po drugiej —
  czyli dokładnie to, czego ktoś z włączonym ograniczeniem ruchu chce uniknąć. Teraz obie
  gałęzie zerują również `animation-delay` i `transition-delay`. Dotyczy całej strony
  produktu i portalu, gdzie kaskada była używana od dawna.

- **Portal dostał dziesięć napisanych materiałów.** Baza produkcyjna nie miała ani jednej
  pozycji: Dokumentacja, Blog i Centrum wiedzy były puste, a pięć adresów dokumentacji
  z mapy witryny zwracało 404. Napisane od zera pięć wpisów bloga (czym jest praca
  z agentem, dzień z Nexusem poza księgowością, po co ruch w interfejsie, gdzie mieszkają
  dane, co się ostatnio zmieniło) i pięć opracowań centrum wiedzy (częste pytania, jak
  opisać zadanie, własna witryna, formaty plików, klienci na urządzeniach). Tabela formatów
  sprawdzona z `ACCEPTED_FILES` w kodzie, nie z pamięci. Mapa witryny urosła z 15 do
  30 adresów. Podział działów zapisany w `README.md` obu katalogów, żeby się nie dublowały:
  dokumentacja opisuje ekrany, wiedza uczy jak, blog mówi co nowego.

- **Zajawki na kartach spisu sklejały śródtytuł z akapitem.** Zajawka powstawała z całej
  treści sprowadzonej do jednej linii, więc w portalu czytało się „…co widać gołym okiem.
  Ruch w oknie aplikacji Treść, która dociera po odpowiedzi serwera…”. Teraz bierze
  **wstęp** materiału — czyli to, co autor napisał na zachętę. Materiał zaczynający się
  od razu śródtytułem zachowuje się jak dotąd, a zajawka wpisana ręcznie wygrywa z obiema.

- **Poczta portalu przestała obiecywać wiadomości, których nie wysyła.** Bez podłączonej
  skrzynki wiadomości trafiają do dziennika aplikacji, a ekran mówił „wysłaliśmy odsyłacz,
  sprawdź skrzynkę”. Przy odzyskiwaniu hasła znaczyło to, że ktoś czeka na coś, co nie
  przyjdzie, i nie ma jak się dowiedzieć dlaczego. Serwer podaje teraz `poczta_dziala`
  w `/api/portal/stan`, ekran „Nie pamiętam hasła” uprzedza **przed** wpisaniem adresu
  i kieruje na Kontakt, a pasek potwierdzenia adresu w profilu dodaje, że potwierdzenie
  niczego nie blokuje. Po podłączeniu skrzynki komunikaty wracają same.

- **Kontrola licencji narzędzi rozróżnia zakupy próbne od sprzedaży.** Sprzedaż jest
  włączona po to, żeby testerzy robili zakupy kartami próbnymi — a kontrola zapalała
  czerwone światło przy każdym wdrożeniu, przez co ostrzeżenie zaczynało być tłem. Klucz
  testowy Stripe (`sk_test_…`) daje teraz opis stanu, a nie błąd; przy kluczu produkcyjnym
  ostrzeżenie wraca samo, bez niczyjej zmiany w kodzie.

- **Piąta luka zgodności: zawartość ekranu telefonu.** Aplikacja Android ma języczek
  otwierający panel Nexusa nad dowolną inną aplikacją; przycisk „ekran” wysyła do asystenta
  zrzut ekranu (zgoda systemowa za każdym razem) lub tekst odczytany przez opcjonalną
  usługę dostępności. Ani polityka, ani rejestr o tym nie mówiły. To najszersza kategoria
  danych w produkcie — na ekranie może być dosłownie wszystko. Dopisany **„zawartość ekranu telefonu”**
  i §6.3b z gotowym brzmieniem akapitu polityki. Przegląd całego manifestu przy okazji:
  czternaście uprawnień, wszystkie faktycznie używane — problemem nie był nadmiar
  uprawnień, tylko brak opisu trzech z nich w dokumentach.

- **Czwarta luka zgodności: SMS-y z aplikacji Android.** Klient Android ma funkcję
  „Szkice odpowiedzi na SMS” — po włączeniu i nadaniu uprawnienia `READ_SMS` odczytuje
  ostatnie wiadomości, a wybrany wątek wysyła na serwer jako nową rozmowę. Funkcja jest
  zrobiona ostrożnie (opt-in, osobna zgoda systemowa, nic w tle, wybór jednego wątku),
  ale **nie było jej ani w polityce prywatności, ani w rejestrze czynności** — słowo „SMS”
  nie padało w `docs/zgodnosc/` ani razu. Treść wiadomości to dane osobowe nadawcy, który
  z Danaco umowy nie zawierał, a bywa, że dane szczególnej kategorii. Dopisany wpis
  **„szkice SMS”** do rejestru i §6.3a do dokumentu zgodności, z gotowym brzmieniem akapitu
  polityki do zatwierdzenia. Poprawiony też mylący komentarz w `SmsReader.kt` („nic nie
  jest zapisywane ani wysyłane” — prawda o tym pliku, nieprawda o funkcji).

- **Tekst udostępniony przed startem service workera przestał ginąć.** Manifest PWA ma
  `share_target`, więc system proponuje Nexusa w menu „Udostępnij”. Obsługuje to service
  worker — ale przy **pierwszym uruchomieniu po instalacji** workera jeszcze nie ma, a to
  właśnie wtedy ktoś najczęściej próbuje udostępnić pierwszą rzecz. Żądanie trafiało wtedy
  na zapas po stronie serwera, który wracał na stronę główną i gubił po cichu tytuł, tekst
  i adres. Teraz serwer przenosi tekst adresem, a aplikacja wstawia go do pola wiadomości.
  Pliki tą drogą nie przechodzą — przekierowanie ich nie unosi — i to jest uczciwa granica
  tego zapasu.

- **Wydanie niesie komplet źródeł.** Do `zrodla/` brakowało kodu ekranu
  ładowania marki (`landing/loading/*.js|css`, wykluczonego razem z 395 MB materiałów,
  choć to kod), pliku `frontend/public/loading/options.js` (jedyne źródło w katalogu, który
  w całości jest w `.gitignore`), testów i zasobów pulpitu oraz `.gitignore`
  i `.gitleaks.toml`. Bez nich odtworzenie z wydania nie byłoby wierne.

- **Brakujący plik dostawał 200 i stronę aplikacji zamiast 404.** Zapas jednostronicowy
  łapał każdy adres — także taki, który wygląda na plik. `GET /ruch/stany/ilustracja.webm`
  (plik nie istnieje) zwracał 200 i 7909 bajtów HTML-a. Przeglądarka brała wtedy po cichu
  następne źródło, pamięci podręczne zapisywały „sukces” dla czegoś, czego nie ma,
  a literówka w ścieżce zasobu nie odzywała się niczym. Teraz adres z kropką w ostatnim
  członie, którego nie ma na dysku, dostaje 404 — adresy aplikacji kropki nie mają, więc
  rozróżnienie jest jednoznaczne, a strony użytkownika spod `/s/` obsługuje wcześniejszy
  router.

- **`HEAD /api/health` zwracał 404, choć `GET` zwracał 200.** Trasy FastAPI (`APIRoute`)
  nie dokładają `HEAD` samoczynnie — inaczej niż zwykłe trasy Starlette. Żądanie spadało
  więc do zapasu SPA (ten `HEAD` przyjmuje) i trafiało tam na gałąź „wszystko pod `api/`
  to 404”. Sondy dostępności pytają zwykle metodą `HEAD`, bo nie potrzebują ciała
  odpowiedzi, więc monitor zgłaszałby działającą usługę jako niedostępną.

- **Pasek błędu nad polem wiadomości da się zamknąć klawiaturą.** Komunikat miał
  `role="alert"` i zamykanie kliknięciem w cały pasek — czyli `div` z `onClick`, który
  nie trafia w kolejność tabulacji i nie reaguje na Enter. Kto pracuje klawiaturą albo
  czytnikiem ekranu, zostawał z komunikatem na stałe. Dołożony prawdziwy przycisk
  „Zamknij komunikat”; zamykanie kliknięciem w pasek zostaje. `pa11y` tego nie łapał —
  sprawdza znaczniki statyczne i nie wie, że `div` niesie zachowanie.

- **Menu ikony aplikacji dostało cztery skróty zamiast jednego.** Android i Windows
  pokazują po długim przytrzymaniu (albo prawym przycisku) do czterech pozycji; manifest
  miał jedną, więc menu było niemal puste. Doszły Pliki, Obrazy i Możliwości. Skrótu do
  rozmowy głosowej **nie ma świadomie**: `/m/glos` nie jest modułem rejestru, tylko
  nakładką, i przy wyłączonym głosie odsyła na czat — sprawdzone w przeglądarce.

- **Odcisk źródeł w bramce obejmuje też konfigurację budowy interfejsu.** Pierwsza wersja
  pilnowała `frontend/src`, ale nie `vite.config.ts` (który niesie cały manifest PWA
  i reguły service workera), `index.html`, `package.json` ani `tsconfig.json` — a zmiana
  w nich też zmienia wynik budowy.

- **Tytuł okna mówi, co jest na ekranie.** Każdy widok aplikacji nazywał się tak samo —
  „Danaco Nexus” — bo znaczniki strony znają tylko rodzaj ekranu, nie moduł. Przy
  zainstalowanej aplikacji to jest tytuł w przełączniku okien systemu, a przy kilku
  otwartych kartach jedyny sposób odróżnienia ich od siebie. Teraz okno nazywa się
  „Pliki — Danaco Nexus”, „Obrazy — Danaco Nexus”, a na czacie tytułem rozmowy.
  Nazwy pochodzą z rejestru modułów, więc tytuł ustawia powłoka: rejestr ładuje się
  `eager`, a wciągnięcie go do `App.tsx` przyniosłoby z powrotem wszystkie strony modułów
  do pakietu startowego, czyli odwróciłoby dzisiejsze odchudzenie strony produktu.

- **Brakujące pola przestały być „nieprawidłowymi wartościami”.** Przy jednym polu
  odpowiedź 422 mówiła poprawnie „Brakuje pola «x»”, a przy dwóch nagle „Nieprawidłowe
  wartości pól «x», «y»” — choć pole, którego nie przysłano, żadnej wartości nie ma.
  Użytkownik czytał z tego, że wpisał coś źle, i szukał błędu tam, gdzie go nie było.

- **Strona produktu nie pobiera nagrania z sekcji instalacji, dopóki nikt tam nie zajrzy.**
  Nagranie „moment-instalacja” (125 kB) wczytywało się każdemu, kto tylko otworzył stronę,
  choć sekcja leży daleko pod pierwszym ekranem. Wchodzi teraz do strony dopiero, gdy
  zbliża się do widoku; ramka trzyma proporcje z góry, więc przesunięcia układu nadal
  nie ma (CLS 0).

- **Dwa ekrany aplikacji odzyskały nagłówek.** Tytuł „Płatności” stał tylko w gałęzi
  wczytywania i w gałęzi błędu — gotowa strona nie miała nagłówka pierwszego stopnia
  wcale (zmierzone na wydaniu: `/m/platnosci`, zero widocznych `h1`, jedyny taki moduł
  z szesnastu). Czytnik ekranu nie miał od czego zacząć strony. Cennik z kolei miał
  własny `h1`, więc po wejściu na zakładkę „Plany i ceny” byłyby dwa — cennik jest teraz
  sekcją drugiego stopnia. Ten sam brak miał ekran „ten moduł nie jest dostępny”
  (`/m/<nieznany>`): komunikat był na miejscu i po polsku, ale stał jako `h2`, bo nagłówek
  strony niesie zwykle sama strona modułu — której tam z definicji nie ma.

- **Test rozłączenia komputera przestał mierzyć obciążenie maszyny.** Sprzątanie
  rozłączenia czeka na zadanie przekazujące żądania najwyżej dwie sekundy i dopiero potem
  skreśla komputer z listy podłączonych; test czekał na zniknięcie 2,5 s. Pół sekundy zapasu
  starczało na pustej maszynie i nie starczało, gdy w tle szła budowa wydania — wariant
  redisowy wyglądał wtedy na zepsuty, choć kod był w porządku. Budżet czekania liczy się
  teraz z limitu sprzątania, więc obie liczby nie mogą się rozjechać. Komplet testów pulpitu
  na Valkeyu: 17 zdanych, oba warianty brokera.

- **Nexus Desktop zawieszał się, gdy proces pomocniczy nie mógł wystartować.**
  `WindowHelper.start()` uruchamia PowerShell i nasłuchuje jego wyjścia, ale **nie**
  nasłuchiwał zdarzenia `error` samego `spawn`. Node zamienia takie zdarzenie bez słuchacza
  w nieobsłużony wyjątek w procesie głównym Electrona — a cała reszta kodu jest napisana
  tak, żeby brak procesu pomocniczego **przeżyć** (`this.ready.catch(...)` i
  `state.helper.start().catch(...)`). Ta odporność nie działała. Widać to było dopiero poza
  Windows: test uruchomieniowy startował, zapisywał pierwszy wiersz dziennika i stawał —
  nie odpalał się nawet jego własny bezpiecznik 150 s. Po dołożeniu nasłuchu test
  **przechodzi do końca**: wszystkie pięć okien się wczytuje (główne z `danaco-nexus.pl`,
  języczek, pasek panelu, panel, ustawienia), powstają zrzuty i raport. Na Windows nic się
  nie zmienia; zmienia się to, co dzieje się, gdy PowerShella nie ma albo jest zablokowany.

- **Nieudane zadanie nie było ogłaszane czytnikowi ekranu.** Komunikat o błędzie biegu
  pojawia się w rozmowie **po** wysłaniu wiadomości, czyli wtedy, gdy nikt już na to
  miejsce nie patrzy. Pole nie miało roli, więc czytnik ekranu je przemilczał i osoba
  niewidoma zostawała z ciszą zamiast z informacją, że zadanie się nie udało. Niepowodzenie
  ogłasza się teraz stanowczo (`role="alert"`), a anulowanie spokojnie (`role="status"`) —
  bo to użytkownik je wywołał i wie, co się stało. Automat tego nie łapał: `pa11y` sprawdza
  znaczniki na stronie, a nie to, co pojawia się później.

- **Dziennik zmian miał po dwie sekcje tego samego rodzaju.** Pod jednym nagłówkiem
  `[Nieopublikowane]` stały dwie sekcje „Dodano” i dwie „Zmieniono” — starsze wpisy nigdy
  nie zostały scalone z nowszymi. Plik deklaruje format Keep a Changelog, a ten zna jedną
  sekcję danego rodzaju na wydanie; czytającego wprost dziennik dwa takie same nagłówki
  wprowadzały w błąd. Sekcje scalone (238 pozycji przed i po), kolejność od najnowszych.
  W oknie „Co nowego” nic się nie zmienia: interfejs czyta rodzaj przy każdej pozycji,
  a nie sam nagłówek.


- **Mignięcie czerni między ekranem startowym a oknem.** Zasłoną na czas pobierania
  pakietu okna była pusta powierzchnia w barwie tła. Tuż przedtem stał tam ekran startowy
  ze znakiem marki — więc znak znikał, przez ułamek sekundy było czarno i dopiero potem
  wchodziło okno. Zmierzone na wejściu „bez rejestracji” (przedsionek): ekran startowy
  widoczny do ~2,2 s, czarno do ~2,5 s, pasek modułów o 2 522 ms. Za progiem logowania
  zasłoną jest teraz ten sam ekran startowy, więc nic nie znika i nic nie miga. Strona
  produktu i portal zostają przy pustej powierzchni — tam ekran startowy byłby nie na miejscu.
  Dodatkowo pakiet ekranu, który zaraz wejdzie, pobiera się **równolegle** z pytaniem
  o sesję, więc w zwykłym otwarciu zasłony nie widać wcale: pakiet jest na miejscu, zanim
  wiadomo, kto patrzy.

- **Otwarcie logowania i okna aplikacji: znak marki rozdymał się w pałąk przez cały ekran.**
  Ekran ładowania kończy się przelotem — łuk znaku wlatuje w łuk nagłówka strony produktu.
  Celu szuka selektorem, a gdy go nie znajdzie, brał zapasowy o promieniu **0,7 szerokości
  ekranu**. Na stronie produktu łuk jest zawsze, więc nikt tego nie widział; na logowaniu
  i w oknie aplikacji łuku nie ma — i przez blisko sekundę biały pałąk szedł **przez kartę
  logowania**, w poprzek pól formularza. Dokładnie to widać było jako „animacja albo źle
  zrobiona, albo uszkodzona”. Bez celu nie ma teraz przelotu: znak gaśnie w miejscu.
  Dodatkowo karta logowania czeka, aż plansza naprawdę zejdzie — wcześniej wchodziła pod
  gasnącym znakiem. (Karta dostała przy okazji własną klasę wejścia zamiast narzędziowej:
  skrót `animation` z warstwy narzędzi zerował `animation-play-state` i wstrzymanie
  nie działało wcale.)

- **Bramka wydania testowała interfejs na plikach z poprzedniej budowy.** Krok „testy
  interfejsu” wołał `npx vitest run`, czyli z pominięciem haków npm, i stoi **przed** budową
  interfejsu. Część testów czyta pliki generowane ze źródeł (ekran ładowania w
  `frontend/public` jest kopią z `landing/`), więc sprawdzały to, co zostało po poprzednim
  przebiegu, a nie bieżące źródła. Krok woła teraz `npm test`, a ten przez `pretest`
  przegenerowuje zasoby i katalog narzędzi.

- **`npm test` nie przygotowywał sobie zasobów, choć dokumentacja tak mówiła.** Skrypt
  `frontend/scripts/tools.py` opisuje siebie jako „uruchamiane razem z `zasoby.py`
  przed `dev`, `build` i `test`”, a hak `pretest` nie istniał — były tylko `predev`
  i `prebuild`. W tym repozytorium nie było tego widać, bo katalog `frontend/public`
  leży na dysku po poprzednich budowach; na świeżym klonie `npm test` szedł na plikach,
  których jeszcze nie ma. Hak dołożony (0,04 s na przebieg).

- **Cała obsługa wdrożenia była poza repozytorium.** `.gitignore` miał wiersz `wydania/`
  — bez ukośnika, a taki wzorzec dopasowuje **każdy** katalog o tej nazwie, na dowolnej
  głębokości. Obok zamierzonego `wydania/` (artefakty budowy) złapał `deploy/wydania/`,
  czyli `build.sh`, `promote.sh`, `rollback.sh`, `prune.sh`, `versions.sh` i README.
  Świeży klon nie miał czym zbudować ani wypchnąć wydania, a poprawki w tych skryptach
  nie były nigdzie zapisane. Ten sam wzorzec w wierszu `dane/` złapał `frontend/src/data/`
  — katalog z kodem, w którym leży ręcznie pisane `uses.ts`. Oba katalogi są znowu
  widoczne dla gita; pliki `.env` z `deploy/wydania/` zostają pominięte.

- **Sprzątanie po rozłączonym komputerze mogło stanąć albo zginąć bez śladu.** Po
  rozłączeniu gniazda serwer czekał na zadanie przekazujące **bez limitu** (a ono wisi na
  odczycie z kanału Redisa), a samo skreślenie komputera z listy podłączonych szło przez
  `suppress(Exception)` — który nie łapie `CancelledError`, więc w anulowanym zadaniu
  przepadało po cichu. Teraz czekanie ma limit dwóch sekund, skreślenie idzie przez
  `asyncio.shield`, a nieudana próba zostawia ostrzeżenie w dzienniku. **Uwaga:** to nie
  domyka jeszcze całej sprawy — przy brokerze Redisa komputer nadal potrafi zostać na
  liście do wygaśnięcia wpisu (90 s); opis i sposób odtworzenia w raporcie.

- **Strony publiczne portalu pokazywały komunikaty pisane do kogoś innego.** Cennik,
  strona główna, wpisy, dokumentacja i wyszukiwanie przepisywały na ekran treść odpowiedzi
  serwera. Ta treść jest pisana do zalogowanego klienta albo do administratora — przy 401
  odwiedzający, który wszedł z wyszukiwarki, dostawał **„Wymagane logowanie.”** na stronie,
  na której nie ma czego logować. Teraz jest jedno zdanie po naszej stronie („Nie udało się
  pobrać treści. Odśwież stronę za chwilę albo napisz do nas.”), a szczegół idzie do konsoli
  przeglądarki. Komunikaty serwera zostają tam, gdzie niosą treść: przy formularzach
  kontaktu i konta, gdzie mówią, co poprawić.

- **Bieg agenta zostawiał po sobie zadania w trakcie sprzątania.** Po zakończeniu biegu
  `AgentRunner` anulował swoje zadania pomocnicze (obserwator anulowania, czytnik stderr,
  dwa oczekiwania), ale żadnego nie zbierał — a `cancel()` sam niczego nie kończy, tylko
  zaznacza prośbę. Obserwator anulowania w tej chwili siedzi w sesji bazy i ma jeszcze
  wycofać transakcję. W usłudze pętla zdarzeń żyje dalej i zdąży to dokończyć; przy pętli
  zamykanej zaraz po biegu — czyli w testach — zamykanie potrafiło stanąć **na zawsze**
  i przez to wieszało całą bramkę wydania aż do limitu czasu. Bieg czeka teraz, aż jego
  zadania naprawdę się skończą.

- **Bramka wydania mówi, na czym stanęła.** Przy błędzie kończyła się na nagłówku kroku,
  a powód leżał w osobnym dzienniku wydania. Teraz wypisuje krok, kod wyjścia, ścieżkę
  dziennika i jego piętnaście ostatnich wierszy.

- **Skrypt Stripe wpisywał do konfiguracji wartość bez cudzysłowów.** `deploy/zapisz-stripe.sh`
  zapisywał cennik `printf '%s=%s'`, więc przy kolejnym uruchomieniu średniki wróciłyby do
  pliku bez cudzysłowów i znowu rozbiłyby polecenia administracyjne. Zapis idzie teraz
  w cudzysłowach.

- **Wszystkie polecenia administracyjne były zepsute.** `deploy/nexus-cli.sh` wczytuje
  konfigurację poleceniem `source`, a wartości z niecytowanym średnikiem i spacją rozpadają
  się wtedy na osobne polecenia: cennik Stripe (`kod:okres=price_…;kod:okres=price_…`)
  kończył pracę skryptu komunikatem „command not found”, zanim cokolwiek się wykonało.
  systemd czyta ten sam plik inaczej, więc usługi działały i nic nie zwracało uwagi.
  Wartości są ujęte w cudzysłowy, a `backend/tests/test_srodowisko.py` pilnuje, żeby wzór
  konfiguracji dał się wczytać powłoką i żeby cudzysłowy nie weszły do samej wartości.
  Po poprawce `deploy/nexus-cli.sh doctor` przechodzi 23 kontrole bez błędu.

- **Osiem programów leżało poza ścieżką usług, więc całe funkcje odmawiały pracy.**
  `PATH` w `.env` wymieniał trzy katalogi `$NEXUS_PROGRAMS_DIR`, a narzędzia agenta wywołują
  programy z sześciu. Skutek widać było dopiero przy użyciu: `typeset_document` odpowiadał
  „Skład dokumentów (Typst) jest niedostępne na tym serwerze” — czyli cały skład do druku
  nie działał; `video_to_gif` tak samo; `code_check` tracił pięć kontroli z siedmiu
  (gitleaks, osv-scanner, ruff, shellcheck, typos), a `convert_documents` konwersje przez
  pandoca. `PATH` obejmuje teraz wszystkie sześć katalogów, a komentarz w `.env.example`
  wiąże każdy z narzędziem, którego dotyczy.

- **Moduł Urządzenia kazał szukać w telefonie funkcji, której tam nie ma.** Podpowiedź przy
  nowym kluczu mówiła: „W aplikacji Nexus na telefonie wybierz »Połącz z serwerem« i zeskanuj
  kod QR”. Aplikacja Android nie ma ani tego ekranu, ani czytnika kodów — zakłada klucz sama
  przy pierwszym zalogowaniu (manifest nie rejestruje schematu `danaconexus://`). Podpowiedź
  mówi teraz to, co telefon robi naprawdę; kod QR zostaje dla urządzeń wpisywanych ręcznie.

- **Agent wtrącał zdania po angielsku.** Zapowiedzi przed użyciem narzędzia („I'll load the
  typesetting tool…”) pokazywały się w polskiej rozmowie. Zasada w podpowiedzi mówiła
  „pisz po polsku”; mówi teraz wprost, że dotyczy to także jednozdaniowych zapowiedzi.

- **Nieoczekiwany błąd pokazywał użytkownikowi wnętrze serwera.** Przebieg agenta
  i zadania modułowe wpisywały do komunikatu treść wyjątku („Błąd wewnętrzny: …”), a w niej
  bywa ścieżka na dysku producenta albo fragment zapytania do bazy — czyli dokładnie to,
  czego użytkownik widzieć nie powinien i co i tak nic mu nie mówi. Treść wyjątku zostaje
  teraz w dzienniku, a na ekran idzie zdanie do przeczytania wraz ze skrótem numeru
  przebiegu, po którym da się znaleźć wpis w dzienniku przy zgłoszeniu.

- **Karta planu Pro na stronie sprzedażowej też obiecywała automatyzacje.** Ten sam
  nieistniejący punkt stał w `landing/content.ts`, czyli na najbardziej widocznej stronie
  produktu — obok rozwijanego zakresu prosto z serwera, który go nie wymieniał. W jego
  miejsce weszły pozycje, które katalog planów faktycznie zna: cztery zadania naraz,
  dziesięć adresów w domenie Nexusa, wersje plików i synchronizacja. Test
  `tresc-produktu` pilnuje, żeby słowo „automatyzacje” nie wróciło do kart planów, dopóki
  nie wróci sama funkcja.

- **Panel klienta obiecywał funkcję, której nie ma.** Zakres planu brał się z kopii
  w pliku z treścią portalu, a ta wymieniała „Automatyzacje według harmonogramu” — katalog
  płatności takiej pozycji nie zna (`uprawnienia.py`: „automatyzacje nie mają jeszcze
  modułu”). Panel czyta teraz plan z katalogu (`/api/platnosci/cennik`) po kodzie albo
  nazwie; gdy katalog nie zna planu konta, karta nie zmyśla zakresu, tylko odsyła do
  cennika. Nieużywana już lista planów zniknęła z `portal/content.ts` razem z resztą
  nieaktualnych obietnic („Cena przy starcie — wkrótce” przy planie, który ma cenę).

- **Wyszukiwarka portalu trafiała w środek wyrazów.** Warunek `LIKE '%slowo%'` uznawał
  za trafienie dowolny fragment: zapytanie „or” pasowało do „który” i wyciągało z bazy
  wszystko, więc wynik wyglądał, jakby wyszukiwarka zgadywała. Dopasowanie idzie teraz
  do początku wyrazu — „modul” nadal znajduje „moduł” i „modułu”, „or” nie znajduje już
  „który”. Ocena trafności liczy tak samo jak warunek.

- **Diagnostyka przewracała się na pierwszej kontroli, która zawiodła.** `doctor` wywołuje
  `ffmpeg` przy sprawdzaniu rozpoznawania mowy; brak programu wychodził jako
  `FileNotFoundError` i przerywał całe polecenie w połowie — reszty kontroli nikt już nie
  zobaczył, choć właśnie po to się je uruchamia. Wyjątek w kontroli jest teraz jej wynikiem
  („kontrola przerwana”), a brak `ffmpeg` — zwykłym brakiem programu.

- **Diagnostyka nie pytała, czy ktokolwiek odbiera zadania.** Nowa kontrola „kolejka zadań”
  liczy przebiegi stojące w stanie `queued` dłużej niż pięć minut i wskazuje proces roboczy
  tej bazy. To jedyny ślad, po którym widać instalację przyjmującą zlecenia bez wykonawcy —
  dokładnie tę usterkę, którą miał przedsionek.

- **Panel zadań nie mówił, jak długo zadanie czeka.** Pozycja w kolejce pokazywała samo
  „W kolejce”, więc zadanie czekające kwadrans wyglądało jak dopiero wysłane. Teraz stoi
  przy nim czas czekania — ten sam, co przy pracy w toku.

- **Zadanie stojące w kolejce udawało pracę w toku.** Tura w stanie „queued” rysowała
  dokładnie to samo co praca trwająca: migające kropki, bez końca i bez słowa. Tak wyglądał
  przedsionek bez procesu roboczego — wiadomość przyjęta, kropki migają, nic się nie dzieje.
  Po czterdziestu pięciu sekundach w kolejce tura mówi teraz wprost, że zadanie czeka
  dłużej niż zwykle, i podpowiada, co zrobić. Praca, która już ruszyła, nie zmienia
  zachowania.

- **Przy wyłączonej piaskownicy narzędzia brały kod z innego miejsca niż agent.** Gdy
  `agent_piaskownica=False`, serwer MCP ze stu jeden narzędziami uruchamia CLI w przestrzeni
  użytkownika — pakietu `nexus` przy bieżącym katalogu tam nie ma, więc import spadał na
  instalację edytowalną z `.venv`, czyli na stan roboczy repozytorium, niezależnie od
  wydania. Konfiguracja podaje teraz `PYTHONPATH` wyliczony z miejsca, z którego pakiet
  załadował się w procesie roboczym. (Przy włączonej piaskownicy — tak jest domyślnie —
  serwer startuje poza piaskownicą z mostu, dziedzicząc katalog procesu roboczego, więc
  ten problem go nie dotyczył.)

- **Świeża instalacja nie miała z czego wstać.** `deploy/instalacja.sh` budował
  `frontend/dist`, ale nigdy nie tworzył wydania, a usługi produkcji biorą kod i interfejs
  z `wydania/produkcja` — na nowej maszynie nie startowały. Instalator przechodzi teraz
  bramkę i wypycha pierwsze wydanie, gdy `wydania/produkcja` jeszcze nie ma; istniejącej
  instalacji ten krok nie dotyka.

- **Produkcyjny proces roboczy chodził na stanie roboczym repozytorium.** Usługa API bierze
  kod z wydania (`wydania/produkcja/backend`), ale proces roboczy — czyli sam agent — miał
  `WorkingDirectory` ustawione na `backend/` w repozytorium. Pracował więc na kodzie, który
  nie przeszedł bramki, zmieniał się przy każdej edycji pliku i którego `rollback.sh` nie
  cofał: cofnięcie przywracało poprzednie API i zostawiało agenta na nowym kodzie. Teraz
  obie jednostki biorą kod z tego samego wydania, a `promote.sh` i `rollback.sh` restartują
  je obie (`daemon-reload` przed restartem, bo jednostki są dowiązaniami do repozytorium;
  brakującą jednostkę skrypt pomija z komunikatem zamiast przerywać wypchnięcie).


## Składnik nexus-one-browser

Format: [Keep a Changelog](https://keepachangelog.com/pl/1.1.0/), wersjonowanie: wersja Chromium i numer wydania Nexus.

### [Unreleased]

#### Dodane
- Kopia zapasowa profilu szyfrowana hasłem użytkownika (PBKDF2-HMAC-SHA256 i AES-256-GCM) z importem i przywracaniem ustawień, karta w ustawieniach Nexus i punkt mostka `importWorkspace`
  ([Kopia profilu: stan i warianty](docs/adr/nexus-one/0055-profile-backup-options.md)). Testy napisane i nieuruchomione.
- Godziny dostępu dziecka ([Kontrola czasu u dziecka](docs/adr/nexus-one/0060-child-screen-time-control.md)): pole `access_windows` zasad profilu, filtr nawigacji poza oknem, strona `chrome://access-blocked`.

#### Zmienione

- Instalatory Windows wychodzą bez podpisu Authenticode (certyfikat opcjonalny): `NexusOneSetup.exe` powstaje zawsze, bez certyfikatu z podpisem nośnikowym tylko na oznaczenie, `publish-windows.sh` publikuje z ostrzeżeniem ([Windows bez podpisu Authenticode do czasu certyfikatu](docs/adr/nexus-one/0080-windows-unsigned-release.md)). Niepotwierdzone budową.
- Instalator Windows rejestruje schemat `nexus://` (łatka `120-windows-install-identity.patch`: `direct_launch_url_scheme = "nexus"`), więc odnośnik „Otwórz w Nexus One” działa także po instalacji z `NexusOneSetup.exe` ([Schemat nexus rejestrowany przez instalator Windows](docs/adr/nexus-one/0079-nexus-scheme-in-the-windows-installer.md)). Niepotwierdzone budową.
- Panel plików nie zapisuje już jawnej kopii profilu (przycisk „Kopia zapasowa profilu” przeniesiony do ustawień jako kopia szyfrowana); pliki kopii w wersji 1 nie są odczytywane.
- Pierwsze wydanie to Windows x64 i Android; Linux, Windows ARM64 i macOS później ([Platformy i formaty pierwszego wydania](docs/adr/nexus-one/0057-first-release-platforms.md)).
- Chromium od 156.0.8078.25 do 157.0.8103.78, wspólna wersja stabilna Linuksa, Windows, Mac i Androida z 15.11.2026
  ([Raport konfliktów Chromium 157.0.8103.78](docs/runbooks/nexus-one/chromium-releases/chromium-157.0.8103.78-conflicts.md)): przypięcie, łatki `010`, `040`, `090`, `190`, `200`
  przeniesione na kontekst 157, źródła Nexus z `//chrome` kompiluje cel `//nexus:chrome_browser_ui`; `apply-patches.sh` 22 z 22. Niepotwierdzone budową.
- Chromium od 154.0.8037.57 do 156.0.8078.25 ([Przejście na Chromium 156.0.8078.25](docs/adr/nexus-one/0073-chromium-156.md)): przypięcie, łatki `010-build-hooks`, `040-side-panel`, `045-pages`, `050-color-mixers`, `070-sync-prefs`, `140-module-rail` przeniesione na kontekst
  156, poprawki dryfu API (`SidePanelUI::From`, `WriteBehavior`, enum omnibox). Niepotwierdzone budową.
- `update-chromium.py bump` zapisuje `source` z kontroli wszystkich czterech platform.
- Zasady komputera Windows czytane z `HKLM\Software\Policies\Danaco\NexusOne` zamiast `Software\Policies\Chromium`
  ([Własny klucz zasad Windows Software\Policies\Danaco\NexusOne](docs/adr/nexus-one/0075-own-windows-policy-key.md); migracja w `docs/deployment-letterhead.md`).
- MSI instaluje też Nexus One Updater (`INSTALL_UPDATER=0` pomija); generator zasad zapisuje szablon
  `nexus-one-updater.admx` dla `Software\Policies\Danaco\Update` ([Instalator MSI instaluje też Nexus One Updater](docs/adr/nexus-one/0076-msi-with-updater.md)).

#### Bezpieczeństwo
- Logowanie OIDC: `id_token` po wymianie kodu musi zawierać `nonce` wysłany w żądaniu autoryzacji; bez zgodnego
  `nonce` (lub bez `id_token`) nic nie jest zapisywane i Sync nie jest łączony.
- Strona ostrzeżenia ochrony ma okrojony most (tylko `getDarkVariant`) i `connect-src 'self'`; wyjście, przejście
  mimo ostrzeżenia i zgłoszenie błędu obsługuje własny moduł obsługi strony.
- Safe Browsing Google: klucz wchodzi do budowy tylko przez `NEXUS_GOOGLE_API_KEY_FILE` (plik poza repozytorium);
  bez klucza stan „włączone” nie jest nigdy zgłaszany (wiersz „klucz Google API” w Blokady).
- Sync: token odrzucony przez Nexus Home (401 przy odczycie planu) dostaje w Sync 401 `token_revoked`, a nie plan
  „free”; w stosie kontenery konta i Sync mają kontrolę zdrowia.
- Sync przyjmuje back-channel logout Nexus Home (`POST /oauth2/backchannel-logout`, [Odbiorca wylogowania jednokrotnego](docs/adr/nexus-one/0063-backchannel-logout-receiver-in-sync.md)): podpis JWKS Home, `iss`,
  `aud`, `events`, brak `nonce`, jednorazowość po `jti`.
- Polityki łańcucha dostaw pnpm ([Polityki łańcucha dostaw pnpm](docs/adr/nexus-one/0036-pnpm-supply-chain-policies.md)) także w `webui/`, `update-server/` i `e2e/`; host listy zagrożeń dłuższy niż
  253 znaki odrzucany przed wyrażeniem regularnym.

#### Dodane
- Windows: rejestracja przeglądarki w Nexus One Updater (łatki `120-windows-install-identity` i `180-updater-registration`, [Automatyczne aktualizacje na Windows](docs/adr/nexus-one/0050-windows-auto-update.md)), skrypty `package-windows.sh`
  (instalator, `NexusOneSetup.exe` z oznaczeniem, sumy) i `sign-windows.sh` (Authenticode, po dostarczeniu
  certyfikatu); publikacja wydań Windows i wykaz pobrań dla strony produktu (`catalog-releases.py`).
- Nowa karta jak na makiecie: kolekcje z opisem zawartości („strony, notatki”), przestrzenie robocze
  z dopiskiem „zsynchronizowane” przy aktywnym Sync.
- Android: nazwa „Nexus One” i ikony aplikacji (zwykła, adaptacyjna, monochromatyczna).
- Szablony zasad dla administratorów IT generowane z katalogu zasad Nexusa (`scripts/generate-policy-templates.py`):
  ADMX/ADML, `.reg`, profil macOS i JSON; definicja instalatora MSI (`windows-msi/`) i opis wdrożenia
  (`docs/deployment-letterhead.md`, [Szablony zasad i instalator MSI dla administratorów IT](docs/adr/nexus-one/0061-enterprise-deployment-templates.md)). Zasady dziecka i organizacji z konta Nexus ([Rodziny i organizacje w Nexusie, zasady jako zasady Chromium](docs/adr/nexus-one/0059-families-and-organisations-in-nexus.md)).
- Znak Nexus One jako ikona kart nowej karty, ustawień Nexus i powitania (makieta).
- Pasek adresu jak na makiecie: „Zapytaj Nexus, szukaj w … albo wpisz adres”; pod podpowiedziami
  każdego wpisanego pytania (nie adresu) wiersz „@nexus – Zapytaj Nexus” (łatka `190-omnibox-ask`, [„@nexus” w pasku adresu zamiast „@gemini”](docs/adr/nexus-one/0049-nexus-keyword-in-address-bar.md)).
- Podpowiedzi nowej karty z makiety: „Podsumuj otwarte karty” i „Porównaj otwarte strony” (treść
  stron otwartych w oknie idzie do asystenta jako dane strony, tylko na to żądanie), „Znajdź plik
  w Cloud”; cztery karty nowej karty w dwóch rzędach po dwie.
- Panel asystenta jak na makiecie: nagłówek ze znakiem, odpowiedzi w kartach z podpisem „Asystent
  Nexus”, pytania w gradientowych dymkach, pole „Napisz do Nexusa…” z przyciskiem wysyłania na dole.
- Zasady profilu z konta Nexus (`/api/nexus-one/zasady-profilu`) jako zasady Chromium profilu,
  „Zarządzany przez” w ustawieniach ([Zasady profilu z konta Nexus jako zasady Chromium](docs/adr/nexus-one/0048-nexus-profile-policies.md)); wiersz stanu Sync i Cloud na nowej karcie.
- `@nexus <pytanie>` w pasku adresu pyta asystenta Nexusa (w miejscu `@gemini`, [„@nexus” w pasku adresu zamiast „@gemini”](docs/adr/nexus-one/0049-nexus-keyword-in-address-bar.md)).
- Edycja plików tekstowych Nexus Cloud w panelu, karta „Dziś w kalendarzu”, rozmowy incognito,
  przełącznik Google Safe Browsing ([Domknięcie luk z decyzji właściciela](docs/adr/nexus-one/0047-closing-owner-gaps.md)); pakiet `.rpm`.
- Ikony aplikacji z rodziny Danaco Nexus ([Znak w rodzinie Danaco Nexus](docs/adr/nexus-one/0020-logo-danaco-nexus-family.md)) i nazwa produktu „Nexus One” (`BRANDING`,
  podmiana w tekstach interfejsu).
- Schemat `nexus://` jako wyświetlana postać stron wewnętrznych ([Schemat nexus](docs/adr/nexus-one/0011-nexus-url-scheme.md)).
- Wbudowana konfiguracja Gaia: logowanie kontem Nexus i synchronizacja z Nexus Sync ([Uwierzytelnianie przeglądarki przez punkty zgodne z Gaia](docs/adr/nexus-one/0019-browser-authentication.md)).
- Sidebar: Asystent, Cloud, Kolekcje (z Workspaces), Notatki, Historia (własny moduł), Zakładki
  (upstream); `Ctrl+Shift+.` przełącza sidebar ([Budowa stron WebUI i panel boczny](docs/adr/nexus-one/0026-webui-build-and-side-panel.md)).
- Weryfikacja odpowiedzi serwera aktualizacji kluczem CUP Nexus (tylko host Nexus; CWS bez zmian).
- Logowanie kontem Nexus (OAuth 2.1 + PKCE) i tokeny per usługa dla paneli.
- Motywy z tokenów Nexus Design System, warianty ciemne Dark/AMOLED/Midnight.
- Synchronizacja kolekcji i Workspaces przez prefy Sync ([Synchronizacja kolekcji przez typ PREFERENCES](docs/adr/nexus-one/0027-collections-sync-via-preferences.md)).
- Wpis „Nexus settings” w menu aplikacji otwierający `chrome://nexus-settings`.
- Przełączniki `--nexus-account-origin`, `--nexus-sync-url`, `--nexus-portal-origin`,
  `--nexus-assistant-api`, `--nexus-cloud-api` ([Przełączniki adresów usług Nexus w czasie uruchomienia](docs/adr/nexus-one/0034-service-endpoint-switches.md); tylko https albo http pętli zwrotnej).
- Rodzaje profili i filtr treści profilu rodzinnego; katalog polityk `/etc/nexus-one/policies`
  ([Rodzaje profili](docs/adr/nexus-one/0028-profile-kinds-and-family-filter.md)).
- Nexus One Updater: tożsamość i serwer aktualizacji Nexus (`chrome/updater/branding.gni`).
- Strona nowej karty `chrome://nexus-newtab` pod `chrome://newtab` ([Strona nowej karty](docs/adr/nexus-one/0030-new-tab-page.md)).
- Strona powitalna przy pierwszym uruchomieniu (konto, rodzaj profilu; [Strona powitalna i wybór rodzaju profilu](docs/adr/nexus-one/0031-welcome-page.md)) i ustawienia Nexus
  `chrome://nexus-settings`.
- „Zapisz w Cloud” dla pobranych plików i kopia zapasowa danych Nexus profilu do Cloud ([Zapis pobranych plików do Nexus Cloud](docs/adr/nexus-one/0032-save-downloads-to-cloud.md)).
- Pakiety Linux `.deb` i `.tar.xz` (`scripts/package.sh`).
- Test dostarczania prefów rodzinnych przez Sync (`sync_integration_tests`, [Panel rodzica i dostarczanie filtra rodzinnego](docs/adr/nexus-one/0033-family-parent-panel.md)), test MV3 + CWS.

#### Usunięte
- Własny filtr stron dziecka w przeglądarce (`FamilyNavigationThrottle`, `FamilyFilter`, prefy `nexus.family.*`,
  synchronizacja prefu rodzaju profilu i test `family_prefs_sync_test.cc`); filtr to wyłącznie zasady Chromium z
  Nexusa ([Rodziny i organizacje w Nexusie, zasady jako zasady Chromium](docs/adr/nexus-one/0059-families-and-organisations-in-nexus.md)). Tryb „tylko wskazane strony” zawiera strony Nexus One (nowa karta, ustawienia, powitanie).

#### Poprawione
- Pakiet MSI nie przerywa instalacji na komputerze, na którym przeglądarka jest już zainstalowana (kody wyjścia
  instalatora „nowsza wersja”, naprawa, aktualizacja; [Szablony zasad i instalator MSI dla administratorów IT](docs/adr/nexus-one/0061-enterprise-deployment-templates.md)).
- Strony WebUI ładują teksty przeglądarki (wcześniej zawsze po angielsku).
- Sekcja Workspaces nie nadpisuje `Element.remove()`.
- Przełączanie sidebara nie zamyka panelu, który dopiero się ładuje.
- Logowanie kontem Nexus zaczyna autoryzację na originie portalu, gdzie jest sesja użytkownika;
  wcześniej niezalogowany użytkownik nie wracał z portalu do przeglądarki ([Wspólny origin portali i tokeny usług](docs/adr/nexus-one/0023-portal-origin-and-service-tokens.md)).

#### Dodane (cd.)
- `nexus_unittests`, skrypty `export-patches.sh`, `rebrand-strings.py`, `generate-strings.py`.

#### Realizacja audytu z 11.10.2026
- Skróty `Alt+Shift+1…5` otwierają moduły panelu bocznego na Windows i Linuksie (łatka `040-side-panel`, [Dostęp do modułów panelu bocznego z menu i klawiatury](docs/adr/nexus-one/0038-sidebar-module-access.md)).
- Własne identyfikatory COM i mutexy Nexus One Updater w łatce `080-updater` ([Automatyczne aktualizacje na Windows](docs/adr/nexus-one/0050-windows-auto-update.md)); schemat `nexus://` w MSI dla komputera.
- Tytuł strony asystenta „Nexus” zamiast „Nexus Copilot”.
- Test dwóch przeglądarek obejmuje kolekcję, przestrzeń roboczą i historię; raport `update-chromium.py conflicts` ma sekcję o `AccountManagerDelegate` Androida.

#### Decyzje właściciela z 12.10.2026
- Strona powitalna i ustawienia: przycisk „Załóż konto” otwiera rejestrację w Nexus Home, tekst o koncie z adresem
  `@nexus.mail.pl` ([Konto przeglądarki to konto Nexus Home z adresem @nexus.mail.pl](docs/adr/nexus-one/0072-browser-account-is-the-home-account.md)); przeglądarka nie ma własnej rejestracji.
- Sync: usunięcie konta w Home kasuje od razu konto Nexus One ze wszystkimi danymi i dziennikiem audytowym, bez wpisu
  o usunięciu ([Natychmiastowe usunięcie konta Nexus One po usunięciu konta w Nexus Home](docs/adr/nexus-one/0070-immediate-account-erasure.md)). Brak opłaty nie usuwa danych Sync, bo plan bezpłatny je obejmuje ([Brak opłaty subskrypcji a dane Sync](docs/adr/nexus-one/0071-lapse-of-payment-and-sync-data.md)).
- [Decyzje właściciela z 30.09.2026](docs/adr/nexus-one/0040-owner-decisions.md): bez Helm i Terraform, wdrożenie przez Docker Compose i skrypty wydań.


## Składnik nexus-one-design-system

Istotne zmiany systemu projektowego Nexus One według [Keep a Changelog](https://keepachangelog.com/) i [Semantic Versioning](https://semver.org/).

### [Unreleased]

#### Zmieniono

- System projektowy objęty kontrolą wydań Nexus One (lint, typy, testy z progiem pokrycia 95%); `typecheck` najpierw buduje tokeny, więc przechodzi w czystym drzewie.
- Dokumenty Markdown w formacie Prettier.

#### Naprawiono

- Generator marki czyta i usuwa w `src/logo/directions` tylko pliki `.svg` (wcześniej `README.md` katalogu przerywał wczytanie źródeł i byłby usunięty przy rysowaniu); test tokenów czyta tylko pliki `.json`; pokrycie pomija pliki Markdown.

### [1.0.0] - 2026-09-29

#### Dodano

- Tokeny projektowe W3C: paleta OKLCH, typografia, odstępy, promienie, cienie, elewacja, ruch, z-index, nieprzezroczystość.
- Motywy Light, Dark, AMOLED i Midnight z automatyczną kontrolą kontrastu WCAG 2.2 AA.
- Budowa do zmiennych CSS, motywu Tailwind 4, TypeScript i nagłówka C++ dla Chromium.
- System ruchu ograniczony do `transform` i `opacity`, z obsługą ograniczenia ruchu.
- 18 komponentów w Lit i React o identycznym wyglądzie (testy zgodności wizualnej) i kontrolą axe.
- Znak Nexus One (cztery kierunki; kierunek wybrany później zmieniono na „Satelita” na gradiencie „Laguna”) oraz generowane zasoby platform, sklepów i Chromium.


## Składnik nexus-one-sync

Wpisy prowadzi się ręcznie na podstawie historii commitów w konwencji Conventional Commits.

### 1.0.0 (niewydane)

#### Dodano

- Fasada OAuth/Gaia dla Chromium z wymianą tokenu Nexus Home (RFC 8693) i odnowieniem tokenu; punkt JWKS z kluczami Ed25519 ([Uwierzytelnianie przeglądarki przez punkty zgodne z Gaia](docs/adr/nexus-one/0019-browser-authentication.md)).
- Serwer protokołu Chromium Sync z szyfrowaniem end-to-end hasłem synchronizacji ([Serwer protokołu Chromium Sync z szyfrowaniem end-to-end](docs/adr/nexus-one/0005-sync-protocol-server.md)).
- Plan konta odczytywany z Nexus Home i limity Sync ([Serwer Sync](docs/architecture/nexus-one/sync.md)).
- Natychmiastowe usunięcie konta Nexus One po usunięciu konta w Nexus Home ([Natychmiastowe usunięcie konta Nexus One po usunięciu konta w Nexus Home](docs/adr/nexus-one/0070-immediate-account-erasure.md)) oraz odbiór wylogowania kanałem zwrotnym
  ([Odbiorca wylogowania jednokrotnego (back-channel logout) w Sync](docs/adr/nexus-one/0063-backchannel-logout-receiver-in-sync.md)).

#### Zmienione

- Token Home konta usuniętego w Nexus Home dostaje 401 `token_revoked` (nie 403 `account_not_linked`) od chwili przyjęcia usunięcia (`POST /wewnetrzne/konta/{sub}/usun` albo zdarzenie `konto_usuniete`), także gdy konto nigdy nie logowało się do Nexus One; token, który Home odrzuca (`/api/dostep/ja` 401), dostaje 401 przed sprawdzeniem powiązania konta.
- Kopia definicji protokołu Chromium Sync i wygenerowane klasy odświeżone do Chromium 157.0.8103.78 (nowy plik `tab_context_container_access_token.proto`, nowe pola opcjonalne, `entity_suppression_key` i `context_token` oznaczone jako wycofane); `scripts/sync-proto.sh` czyta wersję z `chrome/VERSION` zatwierdzonego w drzewie (nakładka zmienia `PATCH`) i formatuje klasy Prettierem.
- Kopia definicji protokołu Chromium Sync i wygenerowane klasy odświeżone do Chromium 156.0.8078.25 (nowe pola opcjonalne i nowy plik specyfikacji; `autofill_offer` i `web_apk` oznaczone jako wycofane przez Chromium) ([Przejście na Chromium 156.0.8078.25](docs/adr/nexus-one/0073-chromium-156.md)).

#### Usunięto

- Rejestracja, logowanie hasłem, MFA, tożsamości zewnętrzne, subskrypcje i portal webowy: konta prowadzi wyłącznie Nexus Home ([Konta wyłącznie w Nexus Home](docs/adr/nexus-one/0051-accounts-only-in-nexus-home.md)).
- Panel rodzica i filtr treści dostarczany przez Sync: rodziny i zasady prowadzi Nexus ([Rodziny i organizacje w Nexusie, zasady jako zasady Chromium](docs/adr/nexus-one/0059-families-and-organisations-in-nexus.md)); stare trasy odpowiadają 410.


## Składnik nexus-mail

Format: [Keep a Changelog](https://keepachangelog.com/pl/1.1.0/), wersjonowanie: SemVer.

### [Unreleased]

#### Added

- Znak Nexus Mail „Wysyłka” w palecie „Głębia” (zatwierdzony przez właściciela 12.10.2026) i generator zasobów (logo, ikony Windows, macOS, Linux,
  Android, iOS, PWA, BIMI SVG Tiny PS); kierunki odrzucone z wcześniejszych rund zostają jako historia wyboru.
- Tokeny design systemu w formacie W3C z czterema motywami i automatycznym testem kontrastu.
- Webmail: logowanie OIDC przez BFF, lista wiadomości zwinięta do wątków, czytnik z wątkiem i
  bezpiecznym renderowaniem HTML, redaktor z podpisami, załącznikami (z ponawianiem), cofaniem i
  planowaniem wysyłki, odpowiedź automatyczna, reguły wiadomości (Sieve), skróty klawiszowe.
- Account Center: skrzynki, aliasy, grupy i domeny własne z kreatorem DNS.
- Scenariusze E2E Playwright na żywym stosie (Stalwart, Nexus Accounts, płaszczyzna sterowania).
- Panele: znak i ikony karty w Account Center i panelu administratora (`pnpm sync-brand`), potwierdzenia
  operacji nieodwracalnych w oknie (`ConfirmAction`), karty sekcji panelu zgodne z WAI-ARIA, ekran błędu logowania bez surowego kodu,
  odmiana liczebników i rozmiary z `@nexus-mail/i18n`, `Tabs` pionowe, natywna lista wiadomości, skrypt motywu i `ConfirmAction` w systemie projektowym.
- Panele (uzupełnienie): przyciski, pola i listy wyboru z systemu projektowego, wspólny `AppHeader`, `DnsRecordsView`, strona serwerowa
  zasobów znaku i tekst ekranu błędu logowania w pakietach; „Nowa skrzynka” w panelu znajduje konto po adresie e-mail; testy proxy paneli w pokryciu.
- Klienci (bezpieczeństwo): szyfrowanie wiadomości OpenPGP (PGP/MIME, Autocrypt, WKD) i S/MIME w web, desktopie i telefonie przez
  `client-core` (szyfrowanie, podpis, weryfikacja, klucze z wymuszoną kopią, publikacja w katalogu kluczy, import `.p12`, wyszukiwanie w
  otwartych wiadomościach); kopia lokalna desktopu i telefonu zapieczętowana kluczem z pęku kluczy lub SecureStore; tokeny telefonu tylko na
  tym urządzeniu; CSP i uprawnienia produkcyjne desktopu bez adresów deweloperskich; limity BFF w webmailu (ADR-0096 do 0099).
- Account Center (bezpieczeństwo): limity prób sprawdzania dostępności adresu i weryfikacji domen (429 z `Retry-After`), widżet CAPTCHA Turnstile
  przy zakładaniu skrzynki (klucz witryny z `GET /v1/me/captcha`, ADR-0094; token tylko przy zakładaniu, komunikat dla `captcha-unavailable`); panel: odnośnik do ustawień bezpieczeństwa konta w Nexus Home.
- Panele (runda 6): dziennik bezpieczeństwa serwera poczty w sekcji Audyt panelu administratora (okres, filtry, eksport CSV; ADR-0131); komponenty `Card`, `DataTable`, `LinkButton`, `SignInFailure` i `SkipLink` w systemie projektowym zamiast lokalnych klas paneli (ADR-0132).

#### Removed

- Panele (runda druga): Account Center nie zakłada skrzynki (konto Nexus Home jest skrzynką `@nexus.mail.pl`; odnośnik do rejestracji w Home, usunięte: formularz, sprawdzanie adresu, widżet CAPTCHA,
  ciasteczko urządzenia i limity zakładania, ADR-0105); panel administratora nie zakłada osobistych skrzynek (zostają wyszukiwanie i zarządzanie, skrzynki współdzielone, ADR-0106); panele bez limitów
  wysyłki, odbioru i miejsca zależnych od planu — zostaje retencja poczty (ADR-0107).
- Kierunek zapasowy `neutralny` znaku Nexus Mail; generator przyjmuje tylko kierunek zatwierdzony (ADR-0130).


## Składnik nexus-mail-server

Format: [Keep a Changelog](https://keepachangelog.com/pl/1.1.0/), wersjonowanie: SemVer.
Wpisy generuje release-please z commitów Conventional Commits.

### [Unreleased]

#### Added

- Generator planu Stalwarta 0.16.24, klient API zarządzania, generator i weryfikator stref DNS.
- Lokalny stos deweloperski z bramką integracyjną fazy serwera poczty (doręczenie, DKIM, SPF/DMARC, EICAR, GTUBE,
  spójność IMAP/JMAP/POP3, brak open relay).
- Płaszczyzna sterowania: domeny z weryfikacją DNS, klucze DKIM (RSA-2048 + Ed25519) z rotacją,
  skrzynki, aliasy, listy dystrybucyjne, okres próbny nowych kont, karencja usuniętych adresów,
  legal hold, message trace z podpisanych webhooków, dziennik audytu, OpenAPI 3.1.

### Realizacja (runda 6, 12.10.2026)

#### Changed

- Usunięcie konta Home przy blokadzie prawnej: zostaje tylko skrzynka pod blokadą (odpowiedź 409, Home powtarza zdarzenie), reszta konta jest usunięta od razu; `sync-accounts` usuwa ją po zdjęciu blokady (ADR-0110).
- `@swc/core` 1.16.18 w `serwer`, `asystent` i `administracja` oraz `SWC_NATIVE_BINDING_CACHE_SKIP_SECURITY_CHECK` w `env.sh`: testy jednostkowe mogą się uruchomić w środowisku konta.

#### Added

- `sync-accounts` zwalnia rezerwacje adresów po upływie karencji.
- ADR-0111: plan serwera poczty i klient zarządzania sprawdzone ze schematem Stalwarta 0.16.24.

### Realizacja (runda druga, 12.10.2026)

#### Added

- Trasa `POST /v1/service/accounts/{sub}/mailbox` (skrzynka osobista zakładana przez Nexus Home, idempotentna) i odbiornik `POST /wewnetrzne/zdarzenia-konta` (`konto_usuniete`, `dane_ponad_plan_do_usuniecia`) (ADR-0100, ADR-0102, ADR-0103).
- Natychmiastowe usunięcie danych konta: skrzynki, kolejka, konta zewnętrzne, klucze WKD, urządzenia push, wpisy audytu, śladu i dziennika bezpieczeństwa; ten sam kod w zadaniu `sync-accounts`.
- Migracja `0016_remove_plan_limits`.

#### Removed

- Limity wysyłki i okres próbny nowych kont: moduł `limits/`, tabela `sending_limits`, kolumna `probation_until`, zasady `MtaInboundThrottle`, zadania `end-probations` i `apply-limits`, trasy `…/limits` w `admin-api`; domyślny przydział miejsca 0 (ADR-0101).
- Samoobsługowe zakładanie skrzynki osobistej, sprawdzanie dostępności osoby i captcha (`POST /v1/me/mailboxes`, `GET /v1/me/mailboxes/availability`, `GET /v1/me/captcha`; ADR-0104, ADR-0094 zastąpiona).

### Realizacja (A2, część funkcjonalna, 11.10.2026)

#### Added

- Zgoda na strony rezerwacji i token poczty dla webmaila bez sesji właściciela (ADR-0076, migracja `0013`).
- Pośrednik obrazów zdalnych i kalendarzy publikowanych dla klientów natywnych (ADR-0077).
- Katalog kluczy OpenPGP (Web Key Directory), rekord DNS `openpgpkey` i zgoda certyfikatu bramy (ADR-0078, migracja `0014`).
- Trasa aktualizacji aplikacji desktop z manifestu `latest.json` (ADR-0079).
- Test integracyjny odrzucenia nieznanego adresata w transakcji SMTP.

### Realizacja (A2, część bezpieczeństwa, 11.10.2026)

#### Added

- Limity 429 z `Retry-After`, prawdziwy adres klienta za bramą (ADR-0081); `Email.encryptAtRest` jako opcja osoby (ADR-0082); rekord DANE i strategia TLS wysyłki (ADR-0083).
- Dziennik bezpieczeństwa serwera poczty (ADR-0093, migracja `0015`); weryfikacja Turnstile przy zakładaniu skrzynki (ADR-0094).

#### Security

- Podniesione zależności (js-yaml, source-map-js) przez `overrides`; obrazy przypięte do skrótu (ADR-0092).


## Składnik nexus-mail-admin

Format: [Keep a Changelog](https://keepachangelog.com/pl/1.1.0/), wersjonowanie: SemVer.
Wpisy generuje release-please z commitów Conventional Commits.

### Realizacja (runda druga, 12.10.2026)

#### Removed

- Trasy `GET/PUT /v1/organizations/{org}/limits` i `GET/PUT /v1/mailboxes/{id}/limits` oraz typ `SendingLimits`: poczta bez limitów wysyłania zależnych od planu (decyzja właściciela o poczcie bez limitów, ADR-0101).

### [Unreleased]

#### Added

- Generator planu Stalwarta 0.16.24, klient API zarządzania, generator i weryfikator stref DNS.
- Lokalny stos deweloperski z bramką integracyjną fazy serwera poczty (doręczenie, DKIM, SPF/DMARC, EICAR, GTUBE,
  spójność IMAP/JMAP/POP3, brak open relay).
- Płaszczyzna sterowania: domeny z weryfikacją DNS, klucze DKIM (RSA-2048 + Ed25519) z rotacją,
  skrzynki, aliasy, listy dystrybucyjne, okres próbny nowych kont, karencja usuniętych adresów,
  legal hold, message trace z podpisanych webhooków, dziennik audytu, OpenAPI 3.1.


## Składnik nexus-mail-assistant

Format: [Keep a Changelog](https://keepachangelog.com/pl/1.1.0/), wersjonowanie: SemVer.
Wpisy generuje release-please z commitów Conventional Commits.

### Realizacja (runda 6b, 12.10.2026)

#### Changed

- Zadania poczty zapisują się w Nexusie jak zwykłe rozmowy konta: bez `incognito` i bez kasowania po odpowiedzi (ADR-0112).

### [Unreleased]

#### Added

- Generator planu Stalwarta 0.16.24, klient API zarządzania, generator i weryfikator stref DNS.
- Lokalny stos deweloperski z bramką integracyjną fazy serwera poczty (doręczenie, DKIM, SPF/DMARC, EICAR, GTUBE,
  spójność IMAP/JMAP/POP3, brak open relay).
- Płaszczyzna sterowania: domeny z weryfikacją DNS, klucze DKIM (RSA-2048 + Ed25519) z rotacją,
  skrzynki, aliasy, listy dystrybucyjne, okres próbny nowych kont, karencja usuniętych adresów,
  legal hold, message trace z podpisanych webhooków, dziennik audytu, OpenAPI 3.1.


## Składnik nexus-mail-infrastructure

Format: [Keep a Changelog](https://keepachangelog.com/pl/1.1.0/), wersjonowanie: SemVer.
Wpisy generuje release-please z commitów Conventional Commits.

### [Unreleased]

#### Added

- Generator planu Stalwarta 0.16.24, klient API zarządzania, generator i weryfikator stref DNS.
- Lokalny stos deweloperski z bramką integracyjną fazy serwera poczty (doręczenie, DKIM, SPF/DMARC, EICAR, GTUBE,
  spójność IMAP/JMAP/POP3, brak open relay).
- Płaszczyzna sterowania: domeny z weryfikacją DNS, klucze DKIM (RSA-2048 + Ed25519) z rotacją,
  skrzynki, aliasy, listy dystrybucyjne, okres próbny nowych kont, karencja usuniętych adresów,
  legal hold, message trace z podpisanych webhooków, dziennik audytu, OpenAPI 3.1.

### Realizacja (runda 6, 12.10.2026)

#### Added

- `NEXUS_API_URL` w `produkcja.env` i `przedsionek.env`: usługa asystenta startuje z etapem, a test dymny sprawdza jej `/health`.
- Tabela tras bramy etapu w README stosu; opis przyczyny porażki dodatku SWC i kolejności jednego przebiegu testów (instalacja od zera).

### Realizacja (runda druga, 12.10.2026)

#### Added

- Sekrety `home_service_token` i `home_event_secret` (trasa skrzynki i zdarzenia konta Nexus Home, ADR-0100 i ADR-0102) oraz zmienna `PERSONAL_MAIL_DOMAIN` w stosie.

#### Removed

- Nakładka `compose.captcha.yaml` i sekret `turnstile_secret_key` (captcha jest w Nexus Home, ADR-0094 zastąpiona).
- Zadania `end-probations` i `apply-limits` w `maintenance.sh` oraz zmienna `NEW_ACCOUNT_LIST`: poczta bez limitów zależnych od planu (decyzja właściciela o poczcie bez limitów, ADR-0101).

### Realizacja (A2, część funkcjonalna, 11.10.2026)

#### Added

- Sekret `booking_service_token`, katalog `data/desktop-releases` i trasy bramy dla pośrednika, kluczy WKD i aktualizacji desktopu.

#### Removed

- Narzędzie zrzutu i odtworzenia (`backup/`) oraz krok odtworzenia w teście dymnym: produkcja nie ma kopii zapasowych (ADR-0034).

### Realizacja (A2, część bezpieczeństwa, 11.10.2026)

#### Added

- Hasło Valkey z pliku sekretu i adresy `*_valkey_url` (ADR-0092), nakładka `compose.captcha.yaml`, `TRUSTED_PROXY_HOPS` i `TRUST_FORWARDED_HEADERS` w stosie.
- Skany gitleaks, osv-scanner i trivy w bramce wydań za przełącznikiem `NEXUS_MAIL_BEZ_SKANOW` (ADR-0095).

#### Security

- Obrazy w `Dockerfile` i plikach Compose przypięte do skrótu (ADR-0092).

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
