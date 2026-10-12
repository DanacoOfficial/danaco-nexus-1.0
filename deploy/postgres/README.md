# postgres

## Cel

Skrypt roli i bazy Nexus Home w klastrze PostgreSQL Nexusa (`danaco-nexus-postgres`). Rola bez uprawnień administracyjnych jest właścicielem bazy; tabele zakłada sama aplikacja.

## Kto korzysta

`deploy/zainstaluj-etap.sh` (wywołuje skrypt rolą administracyjną klastra przy instalacji etapu).

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `rola-i-baza.sql` | rola, baza i uprawnienia etapu; idempotentny, zmienne `psql`: `rola`, `baza`, `limit` | zespół (git) | tak |

## Sprzątanie

Katalog nie zbiera plików roboczych. Zmiany wyłącznie commitem; zbędny plik usuwa się poleceniem `git rm` razem z wpisem w wykazie.
