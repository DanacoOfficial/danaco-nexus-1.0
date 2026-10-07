# Nexus Mail na danaco-nexus: stos etapu i wydania

Jeden stos Docker Compose na etap; wydania wspólnymi skryptami `repozytorium/wydania` z konfiguracją
`nexus-mail.conf` i hakami `../wydania/aplikacja.sh` (ADR-0032).

| Etap | Adres | Serwer poczty | Nakładka |
|---|---|---|---|
| produkcja | `https://poczta.danaco-nexus.pl` (webmail), `/ustawienia`, `/admin` | Stalwart hosta `danaco-poczta` (API `127.0.0.1:8080`) | `compose.host-mail.yaml` |
| przedsionek | `https://test-poczta.danaco-nexus.pl` (hasło przedsionka) | własny Stalwart stosu, bez portów poczty | `compose.host-staging.yaml` |

Obie nakładki idą z `compose.host.yaml` (sekrety z `SECRETS_DIR`, dane w `DATA_DIR`, obrazy wersji). Porty
na 127.0.0.1: produkcja 8960–8966, przedsionek 8970–8977 (`<etap>.env`).

## Wersja

Obrazy `nexus-mail/<usługa>:<znacznik>` (control-plane, admin-api, web, account-center, admin, stalwart-init)
oraz `nexus-mail/wersje/<znacznik>` z plikami Compose, ustawieniami etapów, `obrazy.env` i `obrazy.id`.
Jednostka `nexus-mail@<etap>` uruchamia `stack.sh` z wersji, na którą wskazuje etap.

```bash
W=/danaco-projects/danaco-nexus-1.0/repozytorium/wydania
$W/zbuduj.sh nexus-mail                        # bramka (lint, typy, testy) i obrazy; ostatni wiersz: znacznik
sudo $W/wypchnij.sh nexus-mail przedsionek     # test dymny przedsionka, potem E2E
sudo $W/wypchnij.sh nexus-mail produkcja
sudo $W/cofnij.sh nexus-mail 1
```

## Instalacja etapu

| Co | Gdzie |
|---|---|
| jednostka | `nexus-mail@.service` z tego katalogu w `/etc/systemd/system`, włączona `nexus-mail@<etap>` |
| sekrety | `/etc/danaco/nexus-mail/<etap>/` (`root:root 0700`; pliki 0644, bo Compose montuje je do kontenerów z kontem bez uprawnień — chroni je katalog): nazwy z `compose.host.yaml`; adresy baz `postgres://nexus:<hasło>@127.0.0.1:<PORT_POSTGRES>/control` i `/admin` (produkcja; przedsionek: `@postgres:5432`); `home_app_key` — klucz aplikacji `nexus-mail` w Nexus Home etapu; `platform-owners.env` (`PLATFORM_OWNERS=<sub konta Home>`) |
| klucz API Stalwarta (produkcja) | `/etc/danaco/nexus-mail/produkcja/stalwart/stalwart_api_key` — klucz konta `administrator@danaco-nexus.pl` serwera `danaco-poczta` |
| przedsionek: TLS i DKIM serwera stosu | `/etc/danaco/nexus-mail/przedsionek/tls/{mail.crt,mail.key,ca.crt}`, `dkim/<domena>/{rsa.key,ed25519.key}` |
| dane | `/danaco-projects/danaco-nexus-1.0/nexus-mail/<etap>/{postgres,valkey}` (przedsionek także `stalwart`, `stalwart-credentials`) |
| Nexus Home etapu | `NEXUS_HOME_KLUCZE_APLIKACJI` z `nexus-mail`, `NEXUS_HOME_OIDC_ADRESY_KLIENTOW` dla `nexus-mail-web` (`https://<host>/auth/callback`), `nexus-mail-account-center` (`…/ustawienia/auth/callback`), `nexus-mail-admin` (`…/admin/auth/callback`); wylogowanie: `https://<host>/`, `…/ustawienia/`, `…/admin/` |
| brama | `repozytorium/platforma/caddy` (`poczta.`, `test-poczta.`) |

Serwer poczty hosta (produkcja): katalog tokenów poczty jako domyślny katalog `danaco-poczta`, konta systemowe
na hasłach aplikacji — `nexus/kod/deploy/poczta` i ADR-0032.
