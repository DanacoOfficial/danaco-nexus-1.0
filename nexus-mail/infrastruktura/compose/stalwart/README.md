# Konfiguracja startowa Stalwarta

## Cel

Plik konfiguracji, z którym startuje Stalwart w stosie Compose; reszta ustawień pochodzi z planu nakładanego przez `stalwart-init` ([generator planu](../../../serwer/packages/stalwart-plan/README.md)).

## Kto korzysta

Plik `compose.yaml` (usługi `stalwart-init` i `stalwart`) i zespół Nexus Mail.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `config.json` | konfiguracja startowa serwera poczty | zespół (git) | tak |

## Sprzątanie

Zmiany wyłącznie commitem w tym repozytorium; zbędny plik usuwa się `git rm` i wpisem w tym wykazie. Plików roboczych, kopii i wyników uruchomień tu się nie zostawia.
