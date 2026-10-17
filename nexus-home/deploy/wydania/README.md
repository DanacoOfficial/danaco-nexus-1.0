# wydania

## Cel

Haki budowy wydania Nexus Home dla wspólnych skryptów `repozytorium/wydania` (kontrola, skład artefaktu, parametry etapu). Opis wdrożenia: `deploy/wdrozenie.md`.

## Kto korzysta

Skrypty `zbuduj.sh nexus-home`, `wypchnij.sh`, `cofnij.sh` i `dym.sh` repozytorium głównego.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `aplikacja.sh` | funkcje haków: kontrola, budowa, skład artefaktu, przedsionek; plik tylko definiuje funkcje | zespół (git) | tak |

## Sprzątanie

Katalog nie zbiera plików roboczych. Wersje wydań sprząta `sprzataj.sh nexus-home --wykonaj` z repozytorium głównego.
