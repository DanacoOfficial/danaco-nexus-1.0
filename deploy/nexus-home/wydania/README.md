<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
# wydania

## Cel

Haki budowy wydania Nexus Home dla wspólnych skryptów `repozytorium/wydania` (kontrola, skład artefaktu, parametry etapu). Opis wdrożenia: `deploy/wdrozenie.md`.

## Kto korzysta

Skrypty `build.sh nexus-home` i `build.sh nexus-accounts`, `promote.sh`, `rollback.sh` i `smoke-test.sh` repozytorium głównego.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `aplikacja.sh` | funkcje haków: kontrola, budowa, skład artefaktu, staging; plik tylko definiuje funkcje | zespół (git) | tak |
| `nexus-accounts.sh` | haki elementu `nexus-accounts` (program kont): funkcje `aplikacja.sh` z własną kontrolą etapu, migracją bazy `nexus_accounts` i testem dymnym | zespół (git) | tak |

## Sprzątanie

Katalog nie zbiera plików roboczych. Wersje wydań sprząta `prune.sh nexus-home --wykonaj` z repozytorium głównego.
