<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           tools/nexus-home/postgres/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# postgres

## Cel

Skrypt roli i bazy Nexus Home w klastrze PostgreSQL Nexusa (`danaco-nexus-postgres`). Rola bez uprawnień administracyjnych jest właścicielem bazy; tabele zakłada sama aplikacja.

## Kto korzysta

Administrator środowiska przy zakładaniu etapu: skrypt uruchamia rola administracyjna klastra (repozytorium nie zawiera instalatora etapu; wydania prowadzi `danaco-release`, opis w `deploy/README.md`).

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `role-and-database.sql` | rola, baza i uprawnienia etapu; idempotentny, zmienne `psql`: `rola`, `baza`, `limit` | zespół (git) | tak |

## Sprzątanie

Katalog nie zbiera plików roboczych. Zmiany wyłącznie commitem; zbędny plik usuwa się poleceniem `git rm` razem z wpisem w wykazie.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
