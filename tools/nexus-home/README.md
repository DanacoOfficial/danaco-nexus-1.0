<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           tools/nexus-home/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# deploy

## Cel

Wdrożenie Nexus Home: instalacja etapów (staging i production) na serwerze, wydania wspólnymi skryptami repozytorium głównego, polecenie administratora `nexus-home-cli`, generator dokumentów prawnych i skrypt produktów Stripe. Opis konfiguracji, układu na serwerze i czynności: `wdrozenie.md`.

## Kto korzysta

Koordynator wdrożenia i administrator (konto `danaco-official`, kroki administracyjne przez `sudo`), wspólne skrypty wydań (haki z `wydania/aplikacja.sh`) oraz jednostki systemd etapów.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `wdrozenie.md` | układ na serwerze, konfiguracja etapu, administracja kontami, poczta, raport marży, baza, wydania | zespół (git) | tak |
| `documents/` | treść dokumentów platformy i generator stron prawnych | zespół (git) | tak |
| `postgres/` | rola aplikacji i baza etapu | zespół (git) | tak |
| `wydania/` | haki wydań wspólnych skryptów | zespół (git) | tak |
| `accounts-starter.json.pattern` | wzór listy kont startowych (adres i plan, bez haseł) | zespół (git) | tak |
| `nexus-home-cli.sh` | `nexus-home-cli` wersji z konfiguracją etapu, na koncie usług | zespół (git) | tak |
| `nexus-accounts-cli.sh` | `nexus-accounts-cli` wersji programu kont z konfiguracją etapu `nexus-accounts/<etap>`, na koncie `danaco-nexus-auth` | zespół (git) | tak |
| `program-kont.md` | wdrożenie programu kont: układ na serwerze, konfiguracja i sekrety etapu, kroki staging → produkcja, kryteria odbioru | zespół (git) | tak |
| `index-nexus-one.py` | sprawdza i kopiuje wykaz pobrań Nexus One (`wydania.json`) do `strona/download/nexus-one.json` | zespół (git) | tak |
| `stripe-create-products.py` | produkty i ceny brutto planów w Stripe, funkcją wspólną z poleceniem `subskrypcje-brutto` ([Plany i płatności](../../docs/architecture/nexus-home/payments/plans-and-payments.md)) | zespół (git) | tak |
| `install-stage.sh` | instalacja etapu: katalogi, `nexus-home.env`, `secrets.env`, rola i baza PostgreSQL, schemat | zespół (git) | tak |
| `test-postgres.sh` | stały klaster PostgreSQL testów (kontener `nexus-home-test-postgres`, `127.0.0.1:15433`, rola `nexus_home_test` z `CREATEDB`, bez superużytkownika przez TCP): `zaloz`, `stan`, `adres` (wartość `NEXUS_HOME_TEST_POSTGRES_URL`); kontrola wydań (`wydania/aplikacja.sh`) uruchamia na nim warianty PostgreSQL testów i bez niego kończy się błędem | zespół (git) | tak |

## Sprzątanie

Katalog nie zbiera plików roboczych. Wersje wydań sprząta `$W/sprzataj.sh nexus-home --wykonaj` (`W` — katalog `wydania/` repozytorium głównego). Zbędny plik usuwa się poleceniem `git rm` razem z wpisem w wykazie.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
