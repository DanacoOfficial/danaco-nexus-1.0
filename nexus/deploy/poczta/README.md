<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
# Serwer poczty Stalwart na hoście Nexusa

Pliki instalacji serwera poczty. Kroki wykonuje
administrator na hoście Nexusa, jako root, z katalogu repozytorium.

## Cel

Instalacja, konfiguracja i obsługa serwera poczty Stalwart na hoście Nexusa: pliki instalacji, plan konfiguracji w dwóch etapach, jednostki sond, certyfikatu, list i dzienników oraz wyniki sprawdzeń na działającym serwerze.

## Kto korzysta

Administrator serwera i koordynator wdrożenia poczty; skrypty uruchamia się jako root z katalogu repozytorium.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `instaluj.sh` | Stalwart i `stalwart-cli` w przypiętych wersjach w `/danaco-nexus/danaco-mail/server/app` (usługi Nexusa poza katalogiem programów agenta — bez wpisu w jego rejestrze i indeksie), katalogi `/danaco-nexus/danaco-mail/server`, `config.json`, jednostki, pliki statyczne; z `--caddy` witryny Caddy | zespół (git) | tak |
| `zastosuj.sh` | plan przez `stalwart-cli apply`: `--start` plan pierwszego etapu, bez opcji plan końcowy (tylko z `--recovery`); `--klucz-api` klucz API konta `administrator` | zespół (git) | tak |
| `konfiguracja-start.ndjson`, `konfiguracja.ndjson` | plany konfiguracji (operacje `upsert`, `reconcile`, `update`) — bez sekretów, **generowane** z `nexus-mail/serwer/stalwart/environments/host-production.json` przez `nexus-mail/serwer/scripts/render-host-plan.sh` (ten sam generator `stalwart-plan` co stosy kontenerowe); nie edytować ręcznie | zespół (git) | tak |
| `plan.py` | kontrola planu (także wobec schematu serwera), lista plików, rendering haseł | zespół (git) | tak |
| `zarzadzanie.py` | wywołania API zarządzania bez `stalwart-cli`: akcje przeładowania i odczyt kolejki kluczem API, tworzenie klucza API w trybie recovery (instalowany jako `/usr/local/sbin/danaco-poczta-zarzadzanie`) | zespół (git) | tak |
| `danaco-poczta-sondy.service`, `.timer`, `danaco-poczta-listy.service`, `.timer`, `danaco-poczta-sondy` | co 15 minut: TLS portów 25/587/465/993 (po zastosowaniu planu także 143/995/4190), API zarządzania, kolejka wysyłki (próg 200 wiadomości albo 120 minut), wolne miejsce na `/danaco-nexus` (próg 10%); raz na dobę adres wychodzący na listach DNSBL; odstępstwo → powiadomienie (`OnFailure=`) | zespół (git) | tak |
| `config.json` | jedyny plik konfiguracji Stalwarta: magazyn RocksDB w `/danaco-nexus/danaco-mail/server/data/` | zespół (git) | tak |
| `danaco-mail-server.service` | jednostka serwera Stalwart | zespół (git) | tak |
| `danaco-mail-cert.path`, `.service`, `.timer`, `danaco-mail-cert` | kopia certyfikatu `mail.danaco-nexus.pl` z magazynu Caddy (katalog Let's Encrypt albo zapasowego ZeroSSL — para z najpóźniejszym terminem) i przeładowanie w Stalwarcie (kluczem API albo hasłem administratora), potem kontrola: porty 25/465/587/993 (i 143/995/4190, gdy słuchają) podają ten certyfikat, do końca ważności ≥ 21 dni; `.path` przy podmianie, `.timer` raz na dobę; błąd → powiadomienie (`OnFailure=`). Próba odnowienia i test przekaźnika: `PROBA-PRZEKAZNIKA.md` | zespół (git) | tak |
| `danaco-mail-logs-cleanup.service`, `.timer` | raz na dobę usuwa z `/danaco-nexus/danaco-mail/server/logs` dzienniki starsze niż 30 dni (Stalwart dzieli je codziennie, starych nie kasuje) | zespół (git) | tak |
| `www/` | `mta-sts/`, `autoconfig/`, `nexus-mail-pl/` → `/var/www/<katalog>/` dla `repozytorium/platforma/caddy/mail.caddy` | zespół (git) | tak |

## Kolejność instalacji

```
sudo deploy/poczta/instaluj.sh --sprawdz && sudo deploy/poczta/instaluj.sh
sudo deploy/poczta/zastosuj.sh --sprawdz
sudo deploy/poczta/zastosuj.sh --recovery    # tylko pierwszy raz; na końcu snapshot obiektów domyślnych
sudo deploy/poczta/instaluj.sh --caddy       # witryny poczty; mta-sts./autoconfig. dostaną certyfikat przy włączeniu witryn poczty
```

Każdy następny raz: `sudo deploy/poczta/zastosuj.sh` (po zmianie nasłuchów z `--restart`).
Dzienniki: `.tmp/poczta/dzienniki/poczta-*.log`.

### Etapy planu przy uruchomieniu Nexus Mail na production (ADR-0032 pkt 3 i 4)

Plan powstaje z jednego źródła, `nexus-mail/serwer/stalwart/environments/host-production.json`, i dwóch
renderowań (`nexus-mail/serwer/scripts/render-host-plan.sh <ten katalog>`; `--check` pilnuje zgodności).

| Etap | Polecenie | Efekt |
|---|---|---|
| 1. przed stosem Nexus Mail | `sudo deploy/poczta/zastosuj.sh --recovery --start` | konta z hasłami z plików, katalog wewnętrzny, `WebHook` do płaszczyzny sterowania (klucz `NEXUS_WEBHOOK_KEY` w `/etc/danaco/secrets/danaco-mail/stalwart.env`), uwierzytelnianie nadawców (SPF, DKIM, DMARC, ARC), POP3S 995, IMAP 143, ManageSieve 4190, limity Sieve; klucz API konta `administrator` w `…/nexus-mail/production/stalwart/stalwart_api_key` |
| 2. stos Nexus Mail działa | `sudo deploy/poczta/zastosuj.sh --recovery` | katalog tokenów poczty (`http://127.0.0.1:8913/mail-tokens`) jako domyślny, konta bez poświadczeń; hasła kont systemowych przestają działać (hasło aplikacji, w tym `noreply@`) |

Po etapie „stos Nexus Mail działa” plan stosuje się wyłącznie przez `--recovery`, a przeładowania (certyfikat, lista `nowe-skrzynki`)
wykonuje klucz API. Zapora: `ufw allow 143/tcp`, `995/tcp`, `4190/tcp` dopiero po etapie „przed stosem Nexus Mail” (do tej chwili
nasłuchy nie istnieją). Skrzynki `@nexus.mail.pl` zakłada wyłącznie Nexus Home przez płaszczyznę sterowania
Nexus Mail (Nexus nie zakłada skrzynek ani nie ustawia ich haseł), bo po przełączeniu
katalogu Stalwart odmawia ustawiania poświadczeń.

Stalwart i `stalwart-cli` nie mają wpisu w katalogu programów agenta (`/danaco-nexus/danaco-programs/catalog`):
usługi z `/danaco-nexus/danaco-services` do niego nie należą (decyzja właściciela z 28.09.2026). `instaluj.sh`
rejestru ani indeksu nie zmienia; zastany `rejestr/poczta.json` tylko zgłasza.

## Wersje i sumy kontrolne

| Program | Wydanie | SHA-256 archiwum | Źródło sumy |
|---|---|---|---|
| Stalwart 0.16.24 (27.09.2026) | `stalwart-x86_64-unknown-linux-gnu.tar.gz` z https://github.com/stalwartlabs/stalwart/releases/tag/v0.16.24 | `51392691d4ab67864e84af5215277dbd4a069ffaf9a0ceb94a07462e22487843` | skrót zasobu wydania w API GitHub: https://api.github.com/repos/stalwartlabs/stalwart/releases/tags/v0.16.24 (`assets[].digest`); Stalwart nie publikuje pliku `.sha256` serwera, obok leży podpis `…tar.gz.sigstore.json` |
| stalwart-cli 1.0.12 (28.07.2026) | `stalwart-cli-x86_64-unknown-linux-gnu.tar.xz` z https://github.com/stalwartlabs/cli/releases/tag/v1.0.12 | `e2bb054509aaac311f13ff4f9e09c38c607195de2e9735cf84cfc6ee4776a5a2` | plik wydania https://github.com/stalwartlabs/cli/releases/download/v1.0.12/stalwart-cli-x86_64-unknown-linux-gnu.tar.xz.sha256 (i `sha256.sum`) |

Stalwart wydaje nowe wersje co tydzień; aktualizacja tylko świadomą decyzją, po lekturze
informacji o wydaniu (`WERSJA`, `SHA_SERWERA` w `instaluj.sh` i `ExecStart` w jednostce —
test `test_poczta_stalwart.py` pilnuje zgodności). Podpisu sigstore skrypt nie sprawdza
(na serwerze nie ma `cosign`); integralność zapewnia przypięta suma.

## Plan konfiguracji — obiekty i dokumentacja Stalwarta 0.16

Format planu: NDJSON bez komentarzy (dlatego opis jest tutaj), jedna operacja w wierszu;
kodowanie wartości: zbiory i listy jako obiekty, czasy w ms, rozmiary w bajtach. Pliki planu są
generowane (`stalwart-plan`, środowisko `host-production.json`); poniższa tabela opisuje obiekty
w kolejności, w jakiej generator je zapisuje, a numeracja wierszy zależy od etapu.
Podstawy: https://stalw.art/docs/management/cli/apply,
https://stalw.art/docs/configuration/declarative-deployments,
https://stalw.art/docs/configuration/object-encoding,
https://stalw.art/docs/configuration/recovery-mode.

| Wiersz | Operacja | Co ustawia | Dokumentacja |
|---|---|---|---|
| 0 | `upsert Directory` (`description`), `update Authentication` | tylko plan końcowy: katalog `Oidc` z wystawcą `http://127.0.0.1:8913/mail-tokens` (odbiorca `nexus-mail`, zakres `mail`, login z oświadczenia `email`) jako domyślny; domena `nexus.mail.pl` wskazuje go wprost | https://stalw.art/docs/ref/object/directory |
| 1 | `upsert Domain` (`name`) | `danaco-nexus.pl`, `nexus.mail.pl` (adres raportów `dmarc@<domena>`); DNS, DKIM i certyfikat zarządzane ręcznie (`Manual`) — strefą rządzi `ustaw-dns.py`, certyfikatem Caddy | https://stalw.art/docs/ref/object/domain, https://stalw.art/docs/domains/dkim-rotation |
| 2 | `upsert Certificate` (`certificate`) | certyfikat typu `File`: `/etc/danaco/secrets/danaco-mail/tls/mail.danaco-nexus.pl.{crt,key}` | https://stalw.art/docs/ref/object/certificate, https://stalw.art/docs/server/tls/certificates, https://stalw.art/docs/server/reverse-proxy/caddy |
| 3 | `reconcile NetworkListener` (`name`) | dokładnie: `smtp` [::]:25, `submission` [::]:587 (STARTTLS), `submissions` [::]:465 (TLS od razu), `imap` [::]:143 (STARTTLS), `imaps` [::]:993 i `pop3s` [::]:995 (TLS od razu), `managesieve` [::]:4190 (STARTTLS), `http` 127.0.0.1:8080 (zarządzanie i JMAP za serwerem Caddy); pozostałe, w tym domyślne 443 i 110, usuwa. Nazwy zmieniono względem pierwszej wersji planu (`imaptls` → `imaps`, `management` → `http`): `reconcile` usuwa stare i tworzy nowe, a nasłuchy zmienia dopiero `--restart` | https://stalw.art/docs/ref/object/network-listener, https://stalw.art/docs/server/listener |
| 4 | `upsert Account` (`name`, `domainId`) | `postmaster@`, `abuse@`, `dmarc@`, `tlsrpt@` w obu domenach, `noreply@danaco-nexus.pl`, `support@danaco-nexus.pl` (obsługa klientów) i `administrator@danaco-nexus.pl` (rola Admin, logowanie tylko z 127.0.0.1 i ::1); w planie pierwszego etapu hasła `{"@plik": …}` z `/etc/danaco/secrets/danaco-mail/passwords/<adres>`, w planie końcowym bez poświadczeń (ADR-0032 pkt 4) | https://stalw.art/docs/ref/object/account, https://stalw.art/docs/auth/principals/individual, https://stalw.art/docs/management/cli/create |
| 5 | `upsert DkimSignature` (`selector`, `domainId`) | klucze RSA-SHA256 `r202609` i Ed25519 `e202609` obu domen (etap `active`), typu `File`: `/etc/danaco/secrets/danaco-mail/dkim/<domena>/<selektor>.key` — wpisy `dkim` w `nexus-mail/serwer/stalwart/environments/host-production.json`. Obiekty założone 28.09 wskazywały dawny katalog `/danaco-nexus/danaco-config/secrets/…` i do 19.10.2026 Stalwart wysyłał pocztę bez podpisu (`dkim.build-error`). Rotację prowadzi płaszczyzna sterowania Nexus Mail (`POST /v1/domains/{domena}/dkim/rotate`, zadanie `advance-dkim`, `nexus-mail/serwer/README.md`, „Rotacja kluczy DKIM domen systemowych”); nowy selektor trzeba dopisać do `dkim` środowiska hosta, inaczej kolejne zastosowanie planu zostawi stary jako `active` | https://stalw.art/docs/ref/object/dkim-signature, https://stalw.art/docs/mta/authentication/dkim/sign |
| 6 | `upsert MtaRoute` (`name`) | trasa `mx` z `ipLookupStrategy: v4Only` (do czasu PTR IPv6) i trasa `local` | https://stalw.art/docs/ref/object/mta-route, https://stalw.art/docs/mta/outbound/routing |
| 7 | `reconcile MtaInboundThrottle` (`description`) | wartość pusta (poczta bez limitów wysyłania i odbierania) — plan nie ustawia limitów adresatów na konto, na godzinę ani na dobę, nie ma progu nowych skrzynek (lista `nowe-skrzynki`) ani 72 godzin; `reconcile` usuwa dławiki założone dawniejszym planem. Zostają wyłącznie zabezpieczenia protokołu z wierszy 9 i 10 (100 adresatów w jednej wiadomości, 50 MiB) | https://stalw.art/docs/ref/object/mta-inbound-throttle, https://stalw.art/docs/mta/outbound/rate-limit |
| 8 | `upsert MtaOutboundThrottle` (`description`) | tylko w rozgrzewaniu IP (`limits.warmupMessagesPerDay` w środowisku hosta): limit dzienny wiadomości dla całego serwera, bez klucza (jeden kubełek); nadwyżka czeka w kolejce do następnej doby. Dawny wyłączony wariant z kluczem `sender` (pierwsza wersja planu) zostaje w bazie nieużywany. Działanie bez klucza do potwierdzenia na serwerze (niżej, pkt 12) | https://stalw.art/docs/ref/object/mta-outbound-throttle, https://stalw.art/docs/ref/expression/variable/mta-queue-host-variable |
| 9 | `update MtaStageRcpt` | `maxRecipients` 100 | https://stalw.art/docs/ref/object/mta-stage-rcpt |
| 10 | `update MtaStageData` | `maxMessageSize` 50 MiB (52 428 800 B) | https://stalw.art/docs/ref/object/mta-stage-data |
| 11 | `update SystemSettings` | `defaultHostname` `mail.danaco-nexus.pl` (nie nazwa systemu), domyślna domena i certyfikat, MX do generowanych rekordów | https://stalw.art/docs/ref/object/system-settings |
| 12 | `reconcile Tracer` (`path`) | jeden dziennik: plik `/danaco-nexus/danaco-mail/server/logs/stalwart.log.<data>`, poziom `info`, rotacja dobowa; domyślny tracer pisze do `/var/log/stalwart`, a przy `ProtectSystem=strict` serwer nie zostawiał żadnych dzienników | https://stalw.art/docs/ref/object/tracer |
| 13 | `update SenderAuth`, `MtaStageAuth`, `MtaStageEhlo`, `MtaStageData` (nagłówki), `MtaStageRcpt` (`allowRelaying` tylko po zalogowaniu), `MtaExtensions` (FUTURERELEASE do 30 dni, ADR-0004; DSN tylko dla zalogowanych) | SPF, DKIM, DMARC (`strict`) i ARC (weryfikacja) na nasłuchu `smtp`, uwierzytelnienie wymagane na `submission`/`submissions`, nagłówki `Authentication-Results`, `Received`, `Return-Path` dla poczty przychodzącej | schemat serwera (`plan.py sprawdz --schemat`) |
| 14 | `update SpamSettings` | filtr włączony (progi: spam 5, odrzucenie 15), reguły `spam-filter` v3.0.2 przypięte do wydania, greylisting wyłączony (ADR-0033) | schemat serwera |
| 15 | `update DnsResolver` | `Custom`: resolwer OVH `213.186.33.99` i `2001:41d0:3:163::1` (oba walidują DNSSEC), wyłącznie po TCP; nie stub `127.0.0.53` — systemd-resolved po UDP ucina odpowiedzi większe niż 1232 B w środku rekordu (np. `pl. DNSKEY`, 1385 B), a hickory w Stalwarcie zamiast ponowić po TCP kończy walidację błędem „DNSSEC validation failed” (poczta do domen podpisanych w `.pl` stała w kolejce od 13.10.2026). UDP pada też przy resolverach bezpośrednich (dwa serwery UDP+TCP), więc protokół `tcp` | schemat serwera |
| 16 | `upsert WebHook` (`url`) | zdarzenia śladu wiadomości do płaszczyzny sterowania (`http://127.0.0.1:8913/internal/webhooks/stalwart`), podpis HMAC kluczem `NEXUS_WEBHOOK_KEY` ze środowiska usługi (`stalwart.env`) | schemat serwera |
| 17 | `update SieveUserInterpreter` | co najwyżej 3 przekierowania i 3 wiadomości wychodzące na jedną doręczaną wiadomość (ochrona przed pętlami, ADR-0003); nazwy pól do potwierdzenia schematem serwera przed pierwszym zastosowaniem | schemat serwera |
| 18 | `upsert MtaMilter` (`hostname`, `port`) | antywirus (decyzja D19 z 15.11.2026): milter `clamav-milter` hosta na `127.0.0.1:7357` w etapie DATA, `tempFailOnError: false` — przy niedostępnym milterze poczta przechodzi bez skanowania (fail-open), a zdarzenia `milter.io-error`, `milter.timeout`, `milter.disconnected` idą przez `WebHook` do śladu wiadomości. Wymaga na hoście usługi `clamav-milter` z `MilterSocket inet:7357@127.0.0.1`, `OnInfected Reject`, `OnFail Accept` (dziś gniazdo uniksowe, `OnFail Defer`, usługa wyłączona) i aktualnych sygnatur (`clamav-freshclam` wyłączony, sygnatury z 7.10.2026); zgodność ze schematem 0.16.24: `plan.py sprawdz --schemat` ze schematem stagingu, 15.11.2026 | https://stalw.art/docs/ref/object/mta-milter |

Poza planem: `config.json` (https://stalw.art/docs/ref/object/data-store,
https://stalw.art/docs/configuration), akcje `ReloadSettings`, `ReloadTlsCertificates`,
`ReloadLookupStores` (https://stalw.art/docs/ref/object/action,
https://stalw.art/docs/management/tasks-actions/actions). Przekazywanie poczty tylko po
zalogowaniu (także z 127.0.0.1) wymusza `MtaStageRcpt.allowRelaying` z wiersza 13.

**Nowe obiekty planu z generatora (stan 11.10.2026).** Pliki `konfiguracja-start.ndjson` i `konfiguracja.ndjson` odświeżono
z `nexus-mail/serwer/scripts/render-host-plan.sh` (gałąź `realizacja-mail-serwer`): `Http.useXForwarded` (zaufane
proxy 127.0.0.1, `forwardedHeaders`), `Email.encryptAtRest` (`encryptionAtRest`) oraz strategia `MtaTlsStrategy`
„nexus” (STARTTLS, DANE i MTA-STS odbiorcy, jeśli je publikuje) podpięta w `MtaOutboundStrategy.tls`. Nazwy obiektów
`Http`, `Email` i `MtaTlsStrategy` **czekają na potwierdzenie na schemacie Stalwarta** (`plan.py sprawdz --schemat`,
próba na serwerze) — czeka na zakres serwera poczty; do tego czasu planu nie nakłada się na serwer. Zgodność plików z generatorem
sprawdza `render-host-plan.sh --check deploy/poczta`.

Sprawdzone bez serwera: `plan.py sprawdz --schemat` wobec schematu wydania 0.16.24
(`resources/schema/schema.json`: nazwy obiektów, pól, wariantów, wartości wyliczeń, kodowanie
zbiorów i list), `stalwart-cli apply --dry-run` oraz pełny przebieg `zastosuj.sh --recovery`
na atrapie API (sesja JMAP, `*/get`, `*/set`).

## Do potwierdzenia na działającym serwerze

1. Czy start z samym `config.json` (bez kreatora) tworzy w bazie obiekty domyślne: harmonogramy
   (`MtaDeliverySchedule`: `remote`, `local`, `dsn`, `report`), strategie TLS i połączeń
   (`default`, `invalid-tls`), kolejki. `MtaOutboundStrategy` wskazuje je po nazwach; plan
   zakłada tylko trasy `mx` i `local`. Po `--recovery`: `stalwart-cli snapshot MtaDeliverySchedule
   MtaTlsStrategy MtaConnectionStrategy MtaVirtualQueue NetworkListener` i próba wysyłki.
2. `upsert Certificate` z `matchOn: ["certificate"]` — dopasowanie po polu-obiekcie (etykietą
   typu jest `subjectAlternativeNames`, ustawiane przez serwer). Gdyby CLI odrzuciło, zamienić na
   `"matchOn": "*"` (certyfikat jest jeden).
3. Postać loginu (pełny adres czy sama nazwa konta) — `zastosuj.sh` próbuje obu i zapisuje
   działającą do `management.env`; od niej zależy też `%EMAILADDRESS%` w autokonfiguracji.
4. `allowedIps` hasła administratora w zapisie `127.0.0.1/32`, `::1/128`.
5. `key_exists('nowe-skrzynki', authenticated_as)` — według dokumentacji pierwszym argumentem
   jest identyfikator magazynu, a lista `MemoryLookupKey` ma przestrzeń nazw `nowe-skrzynki`.
   Kryterium: 31. adresat w dobie z nowej skrzynki dostaje `452 4.4.5` (potwierdzone na 0.16.24).
   Potwierdzone też: kluczem na liście musi być pełny adres e-mail (tak jak `authenticated_as`),
   a lista działa dopiero po `Action/ReloadLookupStores` — Nexus (`nexus/skrzynki`) wywołuje je
   po każdej zmianie listy.
6. Czy `MtaInboundThrottle` z kluczem konta liczy adresatów (etap RCPT) czy wiadomości —
   od tego zależy włączenie wiersza 8.
7. Zmienna `sender` w `match` limitu wychodzącego (lista zmiennych `MtaQueueHostVariable` ją ma).
8. Czy po zmianie nasłuchów na działającym serwerze wystarcza `Action/ReloadSettings` (dokumentacja:
   tak dla nasłuchów), czy potrzebny restart (`zastosuj.sh --restart`; skrypt ostrzega o brakach).
9. Adres nasłuchu trybu recovery (8080) — może nie być ograniczony do pętli zwrotnej; zapora serwera poczty
   przepuszcza tylko 22, 80, 443, 25, 465, 587, 993.
10. Klucz Ed25519 w PKCS#8 z `openssl genpkey` (tak tworzy je `w3/dkim-klucze.sh`) — dokumentacja
    podaje to samo polecenie.
11. Logowanie Basic (`stalwart-cli --user`) na nasłuchu `management` bez TLS w zwykłym trybie.
    Dokumentacja CLI podaje takie wywołanie (`--url http://localhost:8080 --user …`); uwaga
    z bootstrap-mode o braku administracji po HTTP na 8080 dotyczy logowania OAuth w WebUI.
    `SystemSettings.services.*.cleartext` tylko ogłasza usługi w DNS i autokonfiguracji, nie
    zmienia przyjmowania połączeń. Gdyby Basic po HTTP nie działał: TLS na `management`
    (certyfikat `mail.danaco-nexus.pl`, `--url https://mail.danaco-nexus.pl:8080` z wpisem
    w `/etc/hosts`) albo klucz API (`--api-key`).
12. Limit dzienny całego serwera (`MtaOutboundThrottle` bez klucza) w rozgrzewaniu IP: czy pusty zbiór
    `key` daje jeden kubełek dla wszystkich wiadomości i czy nadwyżka czeka w kolejce, zamiast wrócić
    jako błąd. Próba przy włączeniu limitu (`warmupMessagesPerDay`): kolejka rośnie ponad limit, nic
    nie wraca jako DSN.
13. `SieveUserInterpreter`: nazwy pól `maxRedirects` i `maxOutMessages` — `plan.py sprawdz --schemat`
    wobec schematu serwera (`zastosuj.sh --sprawdz` robi to samo), zanim plan trafi na serwer. Próba pętli:
    dwie skrzynki z przekierowaniem Sieve na siebie nawzajem — łańcuch urywa się po 3 przekierowaniach.
14. IMAP 143: logowanie przed STARTTLS ma być odrzucone (`LOGINDISABLED`); POP3S 995 i ManageSieve 4190
    podają certyfikat `mail.danaco-nexus.pl` (`danaco-mail-cert --check` sprawdza obie po planie).
15. Klucz API w nagłówku `Authorization: Bearer` na `/api/schema` (kontrola planu wobec schematu po
    przełączeniu katalogu) i `stalwart-cli` z kluczem API (bez niego `zastosuj.sh` pomija snapshot).
16. Zastosowanie planu końcowego przez `--recovery` dwukrotnie z rzędu (idempotencja) oraz to, że
    domena `nexus.mail.pl` loguje tokenami poczty, a `danaco-nexus.pl` hasłami aplikacji.

### Wyniki na działającym serwerze (28.09.2026, Stalwart 0.16.24, stalwart-cli 1.0.12)

1. **Tak.** Start z samym `config.json` tworzy `MtaDeliverySchedule` (`remote`, `local`, `dsn`, `report`),
   `MtaTlsStrategy` (`default`, `invalid-tls`), `MtaConnectionStrategy` (`default`) i cztery
   `MtaVirtualQueue`; `MtaOutboundStrategy` wskazuje tylko istniejące nazwy (`mx`, `local`, …).
   Próba: wiadomość lokalna doręczona, wiadomość na null MX (`example.com`) wróciła jako DSN
   od `MAILER-DAEMON@danaco-nexus.pl` (kolejki `remote` i `dsn` działają).
2. **Tak.** `matchOn: ["certificate"]` dopasowuje istniejący certyfikat: kolejne `zastosuj.sh`
   aktualizują jeden obiekt. Zapas `"matchOn": "*"` **nie** działa jak „dowolny”: przy `Tracer`
   utworzył drugi obiekt obok istniejącego — nie używać.
3. Obie postaci loginu działają (`administrator@danaco-nexus.pl` i `administrator`);
   `zastosuj.sh` zapisuje pełny adres.
4. **Tak.** `allowedIps` `127.0.0.1/32`, `::1/128` przyjęte; administrator loguje się przez IMAP
   z 127.0.0.1, z adresu publicznego serwer zrywa połączenie.
5. *(Stan sprzed zniesienia limitów — plan nie ustawia już limitu.)* **Tak.** `key_exists('nowe-skrzynki', authenticated_as)` działa z kluczem = pełny adres
   (po `Action/ReloadLookupStores`): nowa skrzynka — 30 × `250`, 31. adresat `452`
   (dziennik: `smtp.rate-limit-exceeded`, limit `[30, 86400000ms]`); zwykła skrzynka — 32 × `250`.
6. *(Stan sprzed zniesienia limitów.)* **Bez zmiennej adresata — wiadomości (MAIL FROM), nie adresatów.** Plan z repozytorium
   przepuszczał 102 adresatów w dwóch transakcjach. Po dodaniu `!is_empty(rcpt)` do `match`
   limit liczy adresatów przy RCPT; wiersz 8 zbędny. Limity z tym samym kluczem mają osobne
   kubełki (próba 5 / h i 8 / d: zwykła skrzynka — 5 adresatów, nowa (3 / d) — 3).
7. **Tak (pośrednio).** Serwer sprawdza zmienne wyrażeń przy zapisie (nieznana zmienna →
   `validationFailed: Invalid variable or constant`), a `sender` w wierszu 8 został przyjęty.
   Samego limitu nie włączano.
8. **Restart.** `Action/ReloadSettings` nie otwiera nowego nasłuchu ani nie zamyka usuniętego;
   restart usługi tak (próba na 127.0.0.1:2525). Zmiana nasłuchów: `zastosuj.sh --restart`.
9. **Nie jest ograniczony.** W trybie recovery Stalwart słucha wyłącznie na `*:8080` (bez SMTP
   i IMAP); z zewnątrz zamyka go ufw (8080 nie jest przepuszczany).
10. **Tak.** Klucze Ed25519 z `openssl genpkey` (PKCS#8) działają: wiadomość ma podpisy
    `rsa-sha256 s=r202609` i `ed25519-sha256 s=e202609` (`d=danaco-nexus.pl`).
11. **Tak.** Basic po HTTP na `management` (127.0.0.1:8080) działa w zwykłym trybie.
    `/api/schema` wymaga logowania (401 bez niego), przekierowuje pod adres z wersją
    i oddaje treść skompresowaną — `zastosuj.sh` pobiera go kontem administratora.

## Uwagi eksploatacyjne

- Pliki haseł zawierają hasła jawne (0600 danaco-poczta); Stalwart zapisuje je w bazie jako skrót
  (`Authentication.passwordHashAlgorithm`, domyślnie argon2id). Losowe hasła `zastosuj.sh` (32 znaki
  alfanumeryczne) spełniają domyślną politykę (8–128 znaków, zxcvbn ≥ 3).
- Plan pierwszego etapu ustawia na nowo listę `credentials` kont (hasło z pliku), więc hasła aplikacji
  dodane ręcznie do tych kont zniknęłyby. Plan końcowy (ADR-0032 pkt 4) `credentials` nie ustawia i hasła
  aplikacji zostają. Skrzynek użytkowników plan nie dotyka (zakłada je płaszczyzna sterowania Nexus Mail).
- Poczta nie ma limitów wysyłania, odbierania i korzystania ze skrzynki, także w planie
  bezpłatnym. Plan hosta (wiersz 7) nie ustawia dławika adresatów ani progu nowych skrzynek; zostaje tylko limit
  adresatów jednej wiadomości i jej rozmiaru jako zabezpieczenie protokołu (wiersze 9 i 10), a dławik rozgrzewania IP
  (wiersz 8) działa wyłącznie przy ustawieniu `limits.warmupMessagesPerDay` w środowisku hosta.
- Limitów na adresatów nie ma także dla `noreply@` (poczta systemowa Nexusa); obowiązuje tylko limit adresatów
  jednej wiadomości.
- Hasło `noreply@danaco-nexus.pl` (`/etc/danaco/secrets/danaco-mail/passwords/noreply@danaco-nexus.pl`)
  trafia do konfiguracji Nexusa (przepisuje administrator).
- `support@danaco-nexus.pl` to skrzynka obsługi klientów czytana przez człowieka (decyzja
  właściciela z 28.09.2026), zwykłe konto bez roli Admin. Zakłada ją plan, nie Nexus, więc nie
  trafia na listę `nowe-skrzynki` (planu listy nie używa) i nie podlega limitom czasowym. Hasło:
  `/etc/danaco/secrets/danaco-mail/passwords/support@danaco-nexus.pl` (tworzy `zastosuj.sh`, jak pozostałe).
  Nazwę `support` rezerwuje Nexus Home przy rejestracji kont.
- API zarządzania (127.0.0.1:8080) jest dostępne dla każdego procesu hosta; ograniczenie do kont
  (zapora według uid) i dostęp Nexusa są poza tym katalogiem.
- Rotacja DKIM raz w roku prowadzi płaszczyzna sterowania Nexus Mail (wiersz 5): `POST /v1/domains/{domena}/dkim/rotate`
  publikuje nową parę jako oczekującą, rekordy podaje `GET /v1/domains/{domena}/dns` (do strefy przez `ustaw-dns.py`),
  a dobowe zadanie `advance-dkim` uruchamia je po zobaczeniu w DNS i wycofuje stare po 7 dniach.
- Sondy (`danaco-poczta-sondy`) wymagają, by `management.env` zawierało `POCZTA_PORTY_ROZSZERZONE=1` (zapisuje je
  `zastosuj.sh` po planie z portami 143, 995 i 4190); wcześniej sprawdzają tylko 25/587/465/993.

## Sprzątanie

Dokument aktualizuje się razem ze zmianą w katalogu; nieaktualny fragment poprawia się albo usuwa w tym samym commicie. Plików roboczych i kopii tu się nie zostawia.
