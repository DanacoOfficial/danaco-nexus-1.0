# Serwer Caddy stosu

## Cel

Konfiguracja Caddy (TLS i nagłówki) w pełnym stosie Compose: webmail, Account Center, portal administratora, Stalwart (JMAP i DAV), asystent oraz tylko wybrane trasy płaszczyzny sterowania; tras `/v1/service/*` i `/wewnetrzne/*` serwer Caddy nie wystawia.

## Kto korzysta

Plik `compose.yaml` (usługa `caddy`) i zespół Nexus Mail.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `Caddyfile` | trasy publiczne, certyfikaty i nagłówki bezpieczeństwa | zespół (git) | tak |

## Sprzątanie

Zmiany wyłącznie commitem w tym repozytorium; zbędny plik usuwa się `git rm` i wpisem w tym wykazie. Plików roboczych, kopii i wyników uruchomień tu się nie zostawia.
