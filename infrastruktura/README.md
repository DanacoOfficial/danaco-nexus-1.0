# nexus-mail-infra

## Cel

Wdrożenie Nexus Mail na jednym hoście: Docker Compose (`compose/`), stos etapów na danaco-nexus i haki wydań
(`deploy/`), skrypty kontrolne i konserwacyjne (`scripts/`), pomiary (`perf/`). Pozostałe elementy dawnego planu F15 nie
istnieją i nie są obiecywane: Helm i Terraform usunięto (ADR-0034), kopii zapasowych nie ma (decyzja właściciela z
11.10.2026), a CI zastępuje bramka lokalna wydań (`deploy/wydania/aplikacja.sh`).

## Kto korzysta

Administrator hosta, skrypty wydań (`repozytorium/wydania`) i programiści stosu lokalnego.

## Polecenia

| Cel | Polecenie |
|---|---|
| Sekrety (losowe, `compose/secrets`, 0600; istniejące zostają) | `make secrets` |
| Obrazy z sąsiednich repozytoriów (bez BuildKit) | `make images` (`REGISTRY`, `TAG`) |
| Kontrole statyczne: modele Compose, shellcheck skryptów, konfiguracja Prometheusa | `make check` |
| Uruchomienie produkcyjne | `cp compose/.env.example compose/.env`, uzupełnić, `docker compose -f compose/compose.yaml up -d` |
| Uruchomienie deweloperskie (porty 127.0.0.1 z tabeli CLAUDE.md, bez Caddy) | `docker compose -f compose/compose.yaml -f compose/compose.dev.yaml up -d` |
| Test dymny: start stosu do zdrowia na izolowanym projekcie | `scripts/smoke.sh` |
| Etap na danaco-nexus (produkcja, przedsionek) | `deploy/stos/README.md` |

## Kolejność startu

1. `postgres` (bazy `control`, `admin` z `postgres/init.sql`), `valkey`, `clamd` (z milterem na 7357).
2. `control-plane` — wystawca tokenów serwera poczty (`/mail-tokens`, ADR-0031) musi odpowiadać, zanim Stalwart
   zbuduje katalog OIDC; klucz API Stalwarta czyta z wolumenu przy pierwszym użyciu (`STALWART_API_KEY_PATH`).
3. `stalwart-init` — jednorazowo: Stalwart w trybie recovery na wolumenie danych, nałożenie planu
   (`stalwart-plan --container`), nowy klucz API płaszczyzny sterowania w wolumenie `stalwart-credentials`.
4. `stalwart`, `admin-api`, aplikacje Next.js, `caddy`.

Konta są wyłącznie w Nexus Home (`HOME_URL`): aplikacje logują klientami OIDC Home (`nexus-mail-web`,
`nexus-mail-account-center`, `nexus-mail-admin`, `nexus-mail-mobile`, `nexus-mail-desktop`), których adresy powrotu i wylogowania
(`https://mail.<domena>/auth/callback`, `https://mail.<domena>/` itd.) wpisuje się w konfiguracji etapu Home
(`NEXUS_HOME_OIDC_ADRESY_KLIENTOW`).

## Zadania okresowe

`scripts/maintenance.sh` wywołuje zadania płaszczyzny sterowania tokenem usługowym
(`control_plane_service_token`): co minutę `flush-push` (powiadomienia push wstrzymane odstępem między wysyłkami) i `wake-snoozed`
(odłożone wiadomości, którym minął termin, wracają do Odebranych), co godzinę `end-probations`, `sync-accounts` (skrzynki kont usuniętych z Nexus Home)
i `collect-reports` (raporty DMARC i TLS-RPT z skrzynek `dmarc@` i `tlsrpt@`), raz na dobę `apply-retention` (retencja poczty
organizacji), `purge-trace` (ślad wiadomości starszy niż `TRACE_RETENTION_DAYS`, ADR-0019), `purge-reports` (sparsowane
raporty starsze niż `REPORT_DATA_RETENTION_DAYS`), `advance-dkim` (kolejny krok rotacji kluczy DKIM domen), `apply-limits` (limity wysyłki)
i `reseal-credentials` (poświadczenia kont zewnętrznych zaszyfrowane starszym kluczem głównym). W Compose robi to
usługa `maintenance` (`maintenance.sh loop`, godzina retencji UTC w `RETENTION_HOUR`, domyślnie 3).

## Pliki do przygotowania

- `compose/tls/mail.crt`, `mail.key`, `ca.crt` — certyfikat serwera poczty (SMTP/IMAP; HTTPS robi Caddy).
- `compose/dkim/<domena>/rsa.key` i `ed25519.key` — klucze DKIM; rekordy DNS podaje płaszczyzna sterowania.
- `compose/secrets/home_app_key` — klucz aplikacji Nexus Mail w Nexus Home (`nexus-home-cli klucz-aplikacji
  nexus-mail`; Home trzyma tylko jego skrót w `NEXUS_HOME_KLUCZE_APLIKACJI`). `make secrets` go nie tworzy.
- `compose/secrets/mail_token_signing_key` — klucz ES256 tokenów serwera poczty; tworzy go `make secrets`.

Sekrety trafiają do usług wyłącznie jako pliki (`*_FILE`, `/run/secrets`); `.env` nie zawiera sekretów.

## Nakładki Compose

| Plik | Cel |
|---|---|
| `compose.dev.yaml` | porty na 127.0.0.1 (tabela CLAUDE.md), bez Caddy |
| `compose.test.yaml` | bez portów i bez Caddy — test dymny obok innych usług hosta |
| `compose.assistant.yaml` | asystent (wyłącznie asystent Nexusa, `NEXUS_API_URL`); ustawia `ASSISTANT_URL` webmaila |
| `compose.host-assistant.yaml` | asystent w etapie na danaco-nexus (ADR-0073); włącza go `NEXUS_API_URL` w `<etap>.env` |
| `compose.external-accounts.yaml` | konta zewnętrzne (ADR-0070): klucz nadrzędny i aplikacje OAuth; włącza je plik `connector_kek` w sekretach etapu |
| `compose.push.yaml` | brama powiadomień push (ADR-0074): ścieżki sekretów FCM i APNs; włączają ją pliki `fcm_service_account` i `apns_key` w sekretach etapu |
| `compose.observability.yaml` | Prometheus, blackbox, alerty, Loki, Alloy, Grafana (`grafana.<domena>` w Caddy) |
| `compose.host.yaml` | wspólna część etapów na danaco-nexus: sekrety z `SECRETS_DIR`, dane w `DATA_DIR`, obrazy wydania |
| `compose.host-mail.yaml` | produkcja na danaco-nexus (ADR-0032): bez Stalwarta, milteru i Caddy, usługi na 127.0.0.1, serwer poczty hosta `danaco-poczta` |
| `compose.host-staging.yaml` | przedsionek na danaco-nexus: własny Stalwart bez portów poczty |

## Stos deweloperski na hoście produkcyjnym

Host danaco-nexus jest produkcyjny dla innych usług, ale stos deweloperski wolno na nim uruchomić, bo słucha wyłącznie na
127.0.0.1 (tabela portów w `CLAUDE.md`). Po pracy należy go zatrzymać: `serwer/scripts/dev-stack.sh down`, a kontenery
`nexus-mail-postgres` (127.0.0.1:15432) i `nexus-mail-valkey` (127.0.0.1:16379) przez
`docker compose -f compose/compose.yaml -f compose/compose.dev.yaml down`. Sprawdzenie, czy nic nie zostało:
`docker ps --filter name=nexus-mail` (poza kontenerami etapów `nexus-mail-przedsionek` i `nexus-mail-produkcja`).

## Monitoring

Pełny stos Compose ma Prometheusa, Grafanę, Lokiego i alerty (`compose.observability.yaml`). Etapy na danaco-nexus
monitoruje host: sondy i alarmy serwera poczty (`nexus/deploy/poczta`, `danaco-poczta-sondy`), widok monitoringu w portalu
administratora oraz `scenariusz_poczty.py` w teście dymnym wydania.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `Makefile` | sekrety, obrazy, kontrole statyczne | zespół (git) | tak |
| `compose/` | modele Compose, Caddy, monitoring, TLS i klucze deweloperskie | zespół (git) | tak |
| `deploy/` | stos etapów na danaco-nexus i haki wydań | zespół (git) | tak |
| `scripts/` | konserwacja, klucze deweloperskie, test dymny | zespół (git) | tak |
| `perf/` | generatory obciążenia i procedura pomiarów | zespół (git) | tak |
| `dokumentacja/` | opis katalogu dokumentacji infrastruktury | zespół (git) | tak |
| `CHANGELOG.md`, `LICENSE` | historia zmian i licencja | zespół (git) | tak |

## Obrazy przypięte do skrótu

Każdy `FROM` w `Dockerfile` składników i każdy `image:` w plikach Compose ma skrót `@sha256:…` (ADR-0092). Aktualizacja: pobrać nowy obraz, odczytać jego skrót
(`docker buildx imagetools inspect <obraz>:<tag>`), zmienić wiersz w jednym commicie z powodem zmiany; bramka wydania budując obrazy sprawdza, że skróty są dostępne.

## Sprzątanie

Zmiany wyłącznie commitem w tym repozytorium; zbędny plik usuwa się z wpisem w tym wykazie. Plików roboczych, zrzutów i wyników
uruchomień tu się nie zostawia.
