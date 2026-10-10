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
kontrakt Nexusa rozdz. 6). Klucze (CUP 2, OpenPGP) i sekrety etapów: `/danaco-nexus/danaco-config/secrets/danaco-nexus-1.0/nexus-one/`.

## Pierwotny samodzielny stos

Dotyczy stosu z `compose/compose.yaml` (lokalnie i na pojedynczym hoście) oraz jego odpowiednika w
Kubernetes (Helm). Nazwy usług jak w compose.

## Uruchomienie lokalne
> Od ADR-0051 portal Account i logowanie hasłem w Account nie istnieją (konta w Nexus Home); poniższy stos
> lokalny (`compose/`, E2E F14) wymaga przeróbki na logowanie kontem Home albo wycofania (Cloud i Copilot
> są wycofane, ADR-0043). Stos etapów: `deploy/stos/README.md`.

```bash
compose/gen-dev-env.sh            # sekrety deweloperskie do compose/.env (poza repozytorium)
docker compose -f compose/compose.yaml up -d
docker compose -f compose/compose.yaml ps
```
Portale (Account `/`, Cloud `/cloud/`, asystent `/assistant/`) i ich API są pod jednym originem
`http://localhost:8443` (usługa `portal`, `compose/portal-gateway.conf`); przedtem `pnpm build` w
`nexus-account`, `nexus-cloud`, `nexus-copilot`. Test całego stosu: `pnpm -C e2e install && pnpm -C e2e test`
(`stack.spec.ts` — portale; `browser.spec.ts` — przeglądarka Nexus One z `NEXUS_BROWSER`, domyślnie
`chromium/src/out/linux-x64-testing/chrome`, skierowana na stos przełącznikami ADR-0034). `pnpm test` biegnie pod `xvfb-run`: panele boczne
istnieją tylko w przeglądarce z oknem, otwiera je prawdziwy skrót klawiszowy (`xdotool`), a test
steruje nimi przez ich cel CDP (`e2e/side-panel.ts`).
Account jest publikowany pod `http://localhost:47300` (wystawca tokenów i adres powrotu logowania
przeglądarki); portal pod `http://localhost:8443` przyjmuje też `/oauth2/authorize`.
Obrazy `nexus-*-api:dev` budują usługi migracji (`account-migrate`, `cloud-migrate`,
`assistant-migrate`); API i Sync używają tego samego obrazu, więc po zmianie kodu:
`docker compose build account-migrate && docker compose up -d --force-recreate account-migrate account-api account-sync`
(`docker compose build account-api` nic nie buduje). Na hoście z katalogiem domowym tylko do
odczytu budowanie wymaga `DOCKER_CONFIG` wskazującego zapisywalny katalog.
Każdy przebieg E2E rejestruje nowe konto, a Account pozwala na 10 rejestracji na godzinę z jednego
adresu (`429`, „Too many requests”). Przy wielu przebiegach na lokalnym stosie licznik można
wyzerować: `docker compose exec valkey valkey-cli DEL rl:register:<ip bramy>` (adres z
`valkey-cli --scan --pattern 'rl:register:*'`).

Migracje (`account-migrate`, `cloud-migrate`, `assistant-migrate`) kończą się przed startem API.
Kontrola zdrowia: `GET /health/live` i `/health/ready` na każdym API, `GET /healthz` na serwerze
aktualizacji.

## Typowe zdarzenia

| Objaw | Sprawdzenie | Działanie |
|---|---|---|
| API zwraca 503 na `/health/ready` | `docker compose logs <usługa>`; stan `postgres`, `valkey` | przywrócić zależność; API wraca samo |
| Przeglądarki nie synchronizują | logi `sync-api` (błędy `NOT_MY_BIRTHDAY`, 401) | 401: sprawdzić klucze podpisu tokenów (`signing_keys`), zegar hosta |
| Przesyłanie do Cloud wisi na skanowaniu | `clamav` zdrowy, kolejka skanów w logach `cloud-api` | restart `clamav` (aktualizacja sygnatur trwa kilka minut) |
| Asystent: `provider_error` | logi `assistant-api`, dostępność Ollama/dostawców | klucze dostawców (BLOCKERS B-02), `ASSISTANT_SERVER_MODELS` |
| Klienci nie dostają aktualizacji | `update-server` `/healthz`, katalog `RELEASES_FILE` | sprawdzić wpis wydania i wersję klucza CUP (`CUP_KEYS`) |
| Filtr rodzinny nie działa u dziecka | `GET /v1/me/family/children` rodzica; prefy w Sync dziecka | konto dziecka z hasłem Sync → 409 `sync_passphrase_set` (ADR-0033) |

## Kopie zapasowe
- PostgreSQL: `pg_dump` każdej bazy (`account`, `cloud`, `assistant`) co najmniej raz dziennie,
  przechowywanie poza hostem; test odtworzenia raz w miesiącu.
- MinIO (pliki Cloud): replikacja zasobnika do drugiej lokalizacji.
- Sekrety (`compose/.env`, klucze CUP, klucz szyfrowania kluczy): magazyn sekretów, nigdy w repozytorium.

## Rotacja kluczy
- Klucze podpisu tokenów Account: rotowane automatycznie (`signing_keys.activates_at/retires_at`).
- Klucz CUP: nowa wersja w `CUP_KEYS` na serwerze, potem wydanie przeglądarki z nową wersją klucza;
  stara wersja zostaje, dopóki klienci ją używają.

## Proxy brzegowe
`nginx/nexus.conf` (TLS 1.3, HSTS); walidacja `scripts/check-nginx.sh`.
