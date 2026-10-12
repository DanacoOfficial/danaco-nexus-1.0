# Pulpit lejka

## Cel

Tworzenie pulpitu „Lejek sprzedażowy” w Metabase. Skrypt jest historyczny: czyta widoki zestawień, których po
przeniesieniu kont i płatności do Nexus Home nie ma w bazie Nexusa (opis: `deploy/lejek/README.md`).

## Kto korzysta

Nikt na bieżąco; plik zostaje do decyzji o odbudowie albo porzuceniu zestawień lejka.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `metabase_pulpit.py` | Pulpit lejka w Metabase (plan lejka S27): pytania SQL na widokach bez kont testowych | zespół (git) | tak |

## Sprzątanie

Zmiany wyłącznie commitem w tym repozytorium; zbędny plik usuwa się `git rm` i wpisem w tym wykazie. Plików roboczych, kopii i wyników uruchomień tu się nie zostawia.
