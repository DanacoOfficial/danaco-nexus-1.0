# Skrypt startowy PostgreSQL

## Cel

Skrypt tworzący bazy `control` i `admin` przy pierwszym starcie PostgreSQL w stosie Compose.

## Kto korzysta

Plik `compose.yaml` (usługa `postgres`) i zespół Nexus Mail.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `init.sql` | utworzenie baz `control` i `admin` | zespół (git) | tak |

## Sprzątanie

Zmiany wyłącznie commitem w tym repozytorium; zbędny plik usuwa się `git rm` i wpisem w tym wykazie. Plików roboczych, kopii i wyników uruchomień tu się nie zostawia.
