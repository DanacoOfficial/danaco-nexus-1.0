# Runbook usług Nexus

## Produkcja i przedsionek na danaco-nexus (od 2026-10-01, ADR-0046)
Wydania jak w całym Nexus 1.0 (`repozytorium/wydania`, konfiguracja `nexus-one.conf`); opis wersji i etapów:
`deploy/stos/README.md`.

| Zadanie | Polecenie |
|---|---|
| nowa wersja (bramka, obrazy) | `repozytorium/wydania/zbuduj.sh nexus-one` |
| przedsionek, potem produkcja | `sudo repozytorium/wydania/wypchnij.sh nexus-one przedsionek`, po teście `… produkcja` |
| cofnięcie produkcji | `sudo repozytorium/wydania/cofnij.sh nexus-one [N]` |
| co gdzie stoi | `repozytorium/wydania/wersje.sh nexus-one` |
| stan stosów | `systemctl status nexus-one@produkcja nexus-one@przedsionek` |
| logi usługi | `docker logs nexus-one-<etap>-<usługa>-1` (`account-api`, `account-sync`, `update-server`) |
| zdrowie z zewnątrz | `curl https://api.danaco-nexus.pl/nexus-one2/update/healthz` (200) |
| lista zagrożeń | `systemctl list-timers 'nexus-one-zagrozenia@*'` (03:20 codziennie), ręcznie `sudo systemctl start nexus-one-zagrozenia@<etap>` |
| pakiety Linux | `deploy/publish-packages.sh` (apt + dnf w `dist/repo`) |
| przeładowanie katalogu wydań | `docker kill -s HUP nexus-one-<etap>-update-server-1` |
| test na żywo | `python3 e2e/nexus-staging-smoke.py` (przedsionek; test dymny wersji robi to sam) |

Usunięcie konta czyści dane Sync (`POST /wewnetrzne/konta/<sub>/usun` z sekretem,
kontrakt Nexusa rozdz. 6). Klucze (CUP 2, OpenPGP) i sekrety etapów: `/etc/danaco/secrets/danaco-nexus-1.0/nexus-one/`.

## Kontrola zdrowia
`GET /health/live` i `/health/ready` na API i Sync, `GET /healthz` na serwerze aktualizacji.
Migracje schematu kończą się przed startem API (usługa jednorazowa stosu). Dawny lokalny stos
(`compose/`, portale, E2E F14) usunięto 11.10.2026; testy na żywo opisuje `e2e/README.md`.

## Typowe zdarzenia

| Objaw | Sprawdzenie | Działanie |
|---|---|---|
| API zwraca 503 na `/health/ready` | `docker logs nexus-one-<etap>-<usługa>-1`; stan `postgres`, `valkey` | przywrócić zależność; API wraca samo |
| Przeglądarki nie synchronizują | logi `account-sync` (błędy `NOT_MY_BIRTHDAY`, 401) | 401: sprawdzić klucze podpisu tokenów Home, zegar hosta |
| Klienci nie dostają aktualizacji | `update-server` `/healthz`, katalog `RELEASES_FILE` | sprawdzić wpis wydania i wersję klucza CUP (`CUP_KEYS`) |
| Filtr rodzinny nie działa u dziecka | odpowiedź `GET /api/nexus-one/zasady-profilu` dla konta dziecka (Nexus, ADR-0059); plik `Nexus Profile Policy.json` w profilu | filtr to zasady Chromium `URLBlocklist`/`URLAllowlist`; stare API `/v1/me/family/*` w Sync odpowiada 410 |

## Brak kopii zapasowych
Nexus One nie wprowadza własnych kopii zapasowych, testów odtwarzania ani celów RPO i RTO (decyzja właściciela,
pozycja 10 rejestru). Kopia profilu użytkownika w panelu Cloud to funkcja produktu, nie kopia operacyjna (ADR-0055).
Sekrety (klucze CUP, klucz szyfrowania kluczy): magazyn sekretów, nigdy w repozytorium.

## Rotacja kluczy
- Klucze podpisu tokenów: prowadzi Nexus Home (ADR-0051).
- Klucz CUP: nowa wersja w `CUP_KEYS` na serwerze, potem wydanie przeglądarki z nową wersją klucza;
  stara wersja zostaje, dopóki klienci ją używają.

## Proxy brzegowe
TLS i nagłówki zapewnia Caddy Nexusa (ADR-0040); Nexus One nie ma własnego proxy.
