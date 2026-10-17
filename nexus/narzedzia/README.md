# Narzędzia Nexusa

## Cel

Narzędzia zespołu uruchamiane ręcznie albo w kontroli wydań: kontrole repozytorium, generator poczty, historyczny pulpit lejka, pomiar koszyka, schemat zdarzeń SSE.

## Kto korzysta

Zespół Nexusa i kontrola wydań.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `kontrola/` | kontrole wydań: dryf node_modules, komentarze z historią | zespół (git) | tak |
| `lejek/` | pulpit lejka w Metabase (historyczny: czyta widoki, których nie ma w bazie Nexusa; patrz `deploy/lejek/README.md`) | zespół (git) | tak |
| `poczta/` | generator szablonów korespondencji i wysyłka próbna | zespół (git) | tak |
| `pomiar/` | pomiar kosztu koszyka zadań wzorcowych | zespół (git) | tak |
| `zdarzenia-sse/` | schemat zdarzeń SSE i generator typów dla serwera, WWW i Androida | zespół (git) | tak |

## Sprzątanie

Zmiany wyłącznie commitem w tym repozytorium; zbędny plik usuwa się `git rm` i wpisem w tym wykazie. Plików roboczych, kopii i wyników uruchomień tu się nie zostawia.
