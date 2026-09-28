# Serwer poczty Stalwart (ns341156)

Pliki fali W2c pkt 1 planu przeprowadzki (W3a, Załączniki B i C). Kroki wykonuje koordynator
na ns341156, jako root, z katalogu repozytorium.

| Plik | Rola |
|---|---|
| `instaluj.sh` | Stalwart i `stalwart-cli` w przypiętych wersjach w `/danaco/uslugi/stalwart` (usługi Nexusa poza katalogiem programów agenta — bez wpisu w jego rejestrze i indeksie), katalogi `/danaco/poczta`, `config.json`, jednostki, pliki statyczne; z `--caddy` witryny Caddy |
| `zastosuj.sh` | plan `konfiguracja.ndjson` przez `stalwart-cli apply`; pierwszy raz `--recovery` |
| `konfiguracja.ndjson` | plan konfiguracji (operacje `upsert`, `reconcile`, `update`) — bez sekretów |
| `plan.py` | kontrola planu (także wobec schematu serwera), lista plików, rendering haseł |
| `config.json` | jedyny plik konfiguracji Stalwarta: magazyn RocksDB w `/danaco/poczta/dane/` |
| `danaco-poczta.service` | jednostka Stalwarta według Załącznika C |
| `danaco-poczta-cert.path`, `.service`, `danaco-poczta-cert` | kopia certyfikatu `mail.danaco-nexus.pl` z magazynu Caddy i przeładowanie w Stalwarcie |
| `danaco-poczta-logi.service`, `.timer` | raz na dobę usuwa z `/danaco/poczta/logi` dzienniki starsze niż 30 dni (Stalwart dzieli je codziennie, starych nie kasuje) |
| `www/` | `mta-sts/`, `autoconfig/`, `nexus-mail-pl/` → `/var/www/<katalog>/` dla `deploy/caddy/poczta.caddy` |

## Kolejność (W3a)

```
sudo deploy/poczta/instaluj.sh --sprawdz && sudo deploy/poczta/instaluj.sh
sudo deploy/poczta/zastosuj.sh --sprawdz
sudo deploy/poczta/zastosuj.sh --recovery    # tylko pierwszy raz; na końcu snapshot obiektów domyślnych
sudo deploy/poczta/instaluj.sh --caddy       # witryny poczty; mta-sts./autoconfig. dostaną certyfikat w W5
```

Każdy następny raz: `sudo deploy/poczta/zastosuj.sh` (po zmianie nasłuchów z `--restart`).
Dzienniki: `.tmp/przeprowadzka/dzienniki/poczta-*.log`.

Stalwart i `stalwart-cli` nie mają wpisu w katalogu programów agenta (`/danaco/programy/katalog`):
usługi z `/danaco/uslugi` do niego nie należą (decyzja właściciela z 28.09.2026). `instaluj.sh`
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
kodowanie wartości: zbiory i listy jako obiekty, czasy w ms, rozmiary w bajtach.
Podstawy: https://stalw.art/docs/management/cli/apply,
https://stalw.art/docs/configuration/declarative-deployments,
https://stalw.art/docs/configuration/object-encoding,
https://stalw.art/docs/configuration/recovery-mode.

| Wiersz | Operacja | Co ustawia | Dokumentacja |
|---|---|---|---|
| 1 | `upsert Domain` (`name`) | `danaco-nexus.pl`, `nexus.mail.pl`; DNS, DKIM i certyfikat zarządzane ręcznie (`Manual`) — strefą rządzi `ustaw-dns.py`, certyfikatem Caddy | https://stalw.art/docs/ref/object/domain, https://stalw.art/docs/domains/dkim-rotation |
| 2 | `upsert Certificate` (`certificate`) | certyfikat typu `File`: `/danaco/poczta/konfiguracja/tls/mail.danaco-nexus.pl.{crt,key}` | https://stalw.art/docs/ref/object/certificate, https://stalw.art/docs/server/tls/certificates, https://stalw.art/docs/server/reverse-proxy/caddy |
| 3 | `reconcile NetworkListener` (`name`) | dokładnie: `smtp` [::]:25, `submission` [::]:587 (STARTTLS), `submissions` [::]:465 i `imaptls` [::]:993 (TLS od razu), `management` 127.0.0.1:8080 (HTTP); pozostałe, w tym domyślne 443, 143, 110, 995, 4190, usuwa | https://stalw.art/docs/ref/object/network-listener, https://stalw.art/docs/server/listener |
| 4 | `upsert Account` (`name`, `domainId`) | `postmaster@`, `abuse@`, `dmarc@`, `tlsrpt@` w obu domenach, `noreply@danaco-nexus.pl` i `administrator@danaco-nexus.pl` (rola Admin, logowanie tylko z 127.0.0.1 i ::1); hasła `{"@plik": …}` z `/danaco/poczta/konfiguracja/hasla/<adres>` | https://stalw.art/docs/ref/object/account, https://stalw.art/docs/auth/principals/individual, https://stalw.art/docs/management/cli/create |
| 5 | `upsert DkimSignature` (`selector`, `domainId`) | RSA-SHA256 `r202609` i Ed25519 `e202609` w obu domenach, klucze typu `File` z `/danaco/poczta/konfiguracja/dkim/<domena>/<selektor>.key` (W3b) | https://stalw.art/docs/ref/object/dkim-signature, https://stalw.art/docs/mta/authentication/dkim/sign |
| 6 | `upsert MtaRoute` (`name`) | trasa `mx` z `ipLookupStrategy: v4Only` (do czasu PTR IPv6) i trasa `local` | https://stalw.art/docs/ref/object/mta-route, https://stalw.art/docs/mta/outbound/routing |
| 7 | `upsert MtaInboundThrottle` (`description`) | klucz `authenticatedAs`: 100 adresatów / 1 h, 400 / 1 d; nowe skrzynki (lista `nowe-skrzynki`, 72 h): 30 / 1 d; tylko sesje zalogowane (`!is_empty(authenticated_as)`) — bez tego anonimowe sesje dzieliłyby jeden limit; przekroczenie → `452 4.4.5` (sprawdzone na Stalwarcie 0.16.24) | https://stalw.art/docs/ref/object/mta-inbound-throttle, https://stalw.art/docs/mta/outbound/rate-limit, https://stalw.art/docs/ref/expression/variable/mta-rcpt-to-variable, https://stalw.art/docs/configuration/expressions/functions |
| 8 | `upsert MtaOutboundThrottle` (`description`) | wariant zapasowy limitu wiadomości 30 / 1 h i 200 / 1 d z kluczem `sender`, **wyłączony** (`enable: false`) — włączyć, jeśli próba pokaże, że limit z wiersza 7 liczy adresatów | https://stalw.art/docs/ref/object/mta-outbound-throttle, https://stalw.art/docs/ref/expression/variable/mta-queue-host-variable |
| 9 | `update MtaStageRcpt` | `maxRecipients` 100 | https://stalw.art/docs/ref/object/mta-stage-rcpt |
| 10 | `update MtaStageData` | `maxMessageSize` 50 MiB (52 428 800 B) | https://stalw.art/docs/ref/object/mta-stage-data |
| 11 | `update SystemSettings` | `defaultHostname` `mail.danaco-nexus.pl` (nie nazwa systemu), domyślna domena i certyfikat, MX do generowanych rekordów | https://stalw.art/docs/ref/object/system-settings |

Poza planem: `config.json` (https://stalw.art/docs/ref/object/data-store,
https://stalw.art/docs/configuration), akcje `ReloadSettings`, `ReloadTlsCertificates`,
`ReloadLookupStores` (https://stalw.art/docs/ref/object/action,
https://stalw.art/docs/management/tasks-actions/actions). Przekazywanie poczty tylko po
zalogowaniu (także z 127.0.0.1) to domyślne `MtaStageRcpt.allowRelaying`; plan go nie zmienia.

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
   działającą do `zarzadzanie.env`; od niej zależy też `%EMAILADDRESS%` w autokonfiguracji.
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
9. Adres nasłuchu trybu recovery (8080) — może nie być ograniczony do pętli zwrotnej; zapora z W1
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

## Uwagi eksploatacyjne

- Pliki haseł zawierają hasła jawne (0600 danaco-poczta); Stalwart zapisuje je w bazie jako skrót
  (`Authentication.passwordHashAlgorithm`, domyślnie argon2id). Losowe hasła `zastosuj.sh` (32 znaki
  alfanumeryczne) spełniają domyślną politykę (8–128 znaków, zxcvbn ≥ 3).
- `upsert` zawsze wysyła aktualizację: każde `zastosuj.sh` ustawia na nowo listę `credentials`
  kont z planu (hasło z pliku). Hasła aplikacji dodane ręcznie do tych kont zniknęłyby — konta
  systemowe ich nie używają. Skrzynek użytkowników plan nie dotyka (zakłada je Nexus przez API).
- Limity z wiersza 7 obejmują też `noreply@` (poczta systemowa Nexusa): 100 adresatów na godzinę
  i 400 na dobę.
- Hasło `noreply@danaco-nexus.pl` (`/danaco/poczta/konfiguracja/hasla/noreply@danaco-nexus.pl`)
  trafia do konfiguracji Nexusa w W3c pkt 1 (przepisuje koordynator).
- API zarządzania (127.0.0.1:8080) jest dostępne dla każdego procesu hosta; ograniczenie do kont
  (zapora według uid, P-01) i dostęp Nexusa (W3c) są poza tym katalogiem.
- Rotacja DKIM raz w roku: nowe klucze (W3b), nowe selektory w wierszu 5 i rekordy DNS.
