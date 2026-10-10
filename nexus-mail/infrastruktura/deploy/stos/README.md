# Nexus Mail na danaco-nexus: stos etapu i wydania

Jeden stos Docker Compose na etap; wydania wspólnymi skryptami `repozytorium/wydania` z konfiguracją
`nexus-mail.conf` i hakami `../wydania/aplikacja.sh` (ADR-0032).

| Etap | Adres | Serwer poczty | Nakładka |
|---|---|---|---|
| produkcja | `https://poczta.danaco-nexus.pl` (webmail), `/ustawienia`, `/admin` | Stalwart hosta `danaco-poczta` (API `127.0.0.1:8080`) | `compose.host-mail.yaml` |
| przedsionek | `https://test-poczta.danaco-nexus.pl` (hasło przedsionka) | własny Stalwart stosu, bez portów poczty | `compose.host-staging.yaml` |

Obie nakładki idą z `compose.host.yaml` (sekrety z `SECRETS_DIR`, dane w `DATA_DIR`, obrazy wersji). Porty
na 127.0.0.1: produkcja 8910–8916, przedsionek 8900–8907 (`<etap>.env`).

## Wersja

Obrazy `nexus-mail/<usługa>:<znacznik>` (control-plane, admin-api, web, account-center, admin, stalwart-init)
oraz `nexus-mail/wersje/<znacznik>` z plikami Compose, ustawieniami etapów, `obrazy.env` i `obrazy.id`.
Jednostka `danaco-nexus-mail@<etap>` uruchamia `stack.sh` z wersji, na którą wskazuje etap.

```bash
W=/danaco-nexus/danaco-projects/danaco-nexus-1.0/repositories/danaco-nexus-1.0/wydania
$W/zbuduj.sh nexus-mail                        # bramka (lint, typy, testy) i obrazy; ostatni wiersz: znacznik
sudo $W/wypchnij.sh nexus-mail przedsionek     # test dymny przedsionka, potem E2E
sudo $W/wypchnij.sh nexus-mail produkcja
sudo $W/cofnij.sh nexus-mail 1
```

## Instalacja etapu

| Co | Gdzie |
|---|---|
| jednostka | `danaco-nexus-mail@.service` z tego katalogu w `/etc/systemd/system`, włączona `danaco-nexus-mail@<etap>` |
| sekrety | `/danaco-nexus/danaco-config/secrets/danaco-nexus-1.0/nexus-mail/<production|staging>/` (`root:root 0700`; pliki 0644, bo Compose montuje je do kontenerów z kontem bez uprawnień — chroni je katalog): nazwy z `compose.host.yaml`; adresy baz `postgres://nexus:<hasło>@127.0.0.1:<PORT_POSTGRES>/control` i `/admin` (produkcja; przedsionek: `@postgres:5432`); `home_app_key` — klucz aplikacji `nexus-mail` w Nexus Home etapu; `platform-owners.env` (`PLATFORM_OWNERS=<sub konta Home>`) |
| klucz API Stalwarta (produkcja) | `/danaco-nexus/danaco-config/secrets/danaco-nexus-1.0/nexus-mail/production/stalwart/stalwart_api_key` — klucz konta `administrator@danaco-nexus.pl` serwera `danaco-poczta` |
| przedsionek: TLS i DKIM serwera stosu | `/danaco-nexus/danaco-config/secrets/danaco-nexus-1.0/nexus-mail/staging/tls/{mail.crt,mail.key,ca.crt}`, `dkim/<domena>/{rsa.key,ed25519.key}` |
| dane | `/danaco-nexus/danaco-projects/danaco-nexus-1.0/environments/<production|staging>/nexus-mail/data/{postgres,valkey}` (przedsionek także `stalwart`, `stalwart-credentials`) |
| Nexus Home etapu | `NEXUS_HOME_KLUCZE_APLIKACJI` z `nexus-mail`, `NEXUS_HOME_OIDC_ADRESY_KLIENTOW` dla `nexus-mail-web` (`https://<host>/auth/callback`), `nexus-mail-account-center` (`…/ustawienia/auth/callback`), `nexus-mail-admin` (`…/admin/auth/callback`); wylogowanie: `https://<host>/`, `…/ustawienia/`, `…/admin/` |
| brama | `repozytorium/platforma/caddy` (`poczta.`, `test-poczta.`) |
| domeny poczty w płaszczyźnie sterowania | po pierwszym starcie etapu każda domena z `MAIL_DOMAINS` raz: `POST http://127.0.0.1:<PORT_CONTROL_PLANE>/v1/domains` z `{"name": "<domena>"}` i tokenem `control_plane_service_token`; domenę, którą serwer poczty już ma z planu, płaszczyzna przejmuje bez własnych kluczy DKIM. Bez tego zakładanie skrzynek kończy się 404 `domain-not-found` |

Serwer poczty hosta (produkcja): katalog tokenów poczty jako domyślny katalog `danaco-poczta`, konta systemowe
na hasłach aplikacji — `nexus/kod/deploy/poczta` i ADR-0032.
