<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           tools/nexus-home/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# tools/nexus-home — narzędzia administracyjne Nexus Home

## Cel

Narzędzia administratora Nexus Home: polecenia `nexus-home-cli` i `nexus-accounts-cli` wydania wskazanego przez etap,
skrypt roli i bazy PostgreSQL, generator dokumentów prawnych, produkty Stripe i wykaz pobrań Nexus One na stronie.
Wydania elementów `home` i `accounts` prowadzi `danaco-release` według `deploy/release.conf` (opis w `deploy/README.md`);
pliki środowiska etapu (`nexus-home.env`, `secrets.env`) zakłada administrator środowiska według `.env.example`,
repozytorium ich nie zakłada. Czynności administratora opisuje `docs/architecture/nexus-home/runbook.md`.

## Kto korzysta

Administrator (kroki administracyjne przez `sudo`), skrypt budowy `deploy/steps/build-home` (kopiuje `tools/nexus-home`
do wydania) i skrypt aktywacji `deploy/steps/activate-home` (migracja schematu przez `nexus-home-cli`).

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `documents/` | treść dokumentów platformy i generator stron prawnych | zespół (git) | tak |
| `postgres/` | rola aplikacji i baza etapu (`role-and-database.sql`) | zespół (git) | tak |
| `accounts-starter.json.pattern` | wzór listy kont startowych (adres i plan, bez haseł) | zespół (git) | tak |
| `nexus-home-cli.sh` | `nexus-home-cli` wersji z konfiguracją etapu, na koncie usług | zespół (git) | tak |
| `nexus-accounts-cli.sh` | `nexus-accounts-cli` wersji programu kont z konfiguracją etapu `nexus-accounts/<etap>`, na koncie `danaco-nexus-auth` | zespół (git) | tak |
| `index-nexus-one.py` | sprawdza i kopiuje wykaz pobrań Nexus One (`wydania.json`) do `apps/nexus-home-web/download/nexus-one.json` | zespół (git) | tak |
| `stripe-create-products.py` | produkty i ceny brutto planów w Stripe, funkcją wspólną z poleceniem `subskrypcje-brutto` ([Plany i płatności](../../docs/architecture/nexus-home/payments/plans-and-payments.md)) | zespół (git) | tak |

## Sprzątanie

Katalog nie zbiera plików roboczych. Wydania poza retencją usuwa `sudo danaco-release prune home` (samoczynnie także po
`build` i `promote`). Zbędny plik usuwa się poleceniem `git rm` razem z wpisem w wykazie.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
