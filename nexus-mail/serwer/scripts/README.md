# Skrypty serwera

## Cel

Skrypty środowiska deweloperskiego i testu E2E serwera.

## Kto korzysta

Zespół Nexus Mail (programiści i agenci) oraz bramka wydań Nexus Mail.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `dev-environment.mjs` | Writes the Stalwart plan environment and the DNS records of the local development stack | zespół (git) | tak |
| `dev-stack.sh` | Local Nexus Mail server stack for development and integration tests: Stalwart, an authoritative DNS | zespół (git) | tak |
| `e2e-stalwart.mjs` | Stalwart switches for the end-to-end stack of the clients (aplikacja/tests/e2e/stack.sh) | zespół (git) | tak |

## Sprzątanie

Zmiany wyłącznie commitem w tym repozytorium; zbędny plik usuwa się `git rm` i wpisem w tym wykazie. Plików roboczych, kopii i wyników uruchomień tu się nie zostawia.
