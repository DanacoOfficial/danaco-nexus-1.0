# wydania

## Cel

Haki budowy wydania Nexus Home dla wspólnych skryptów `repozytorium/wydania` (kontrola, skład artefaktu, parametry etapu). Opis wdrożenia: `deploy/wdrozenie.md`.

## Kto korzysta

Skrypty `zbuduj.sh nexus-home` i `zbuduj.sh nexus-accounts`, `wypchnij.sh`, `cofnij.sh` i `dym.sh` repozytorium głównego.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `aplikacja.sh` | funkcje haków: kontrola, budowa, skład artefaktu, staging; plik tylko definiuje funkcje | zespół (git) | tak |
| `nexus-accounts.sh` | haki elementu `nexus-accounts` (program kont): funkcje `aplikacja.sh` z własną kontrolą etapu, migracją bazy `nexus_accounts` i testem dymnym | zespół (git) | tak |

## Sprzątanie

Katalog nie zbiera plików roboczych. Wersje wydań sprząta `sprzataj.sh nexus-home --wykonaj` z repozytorium głównego.
