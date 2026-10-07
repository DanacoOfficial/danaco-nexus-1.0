# Danaco Nexus 1.0

Repozytorium główne Nexus 1.0. Aplikacje trafiają tu po wydaniu (`git subtree pull`), z pełną historią.
Katalogów aplikacji nie edytuje się w tym repozytorium; zmiany robi się w repozytorium aplikacji na serwerze.

| Katalog | Co |
|---|---|
| `nexus-home/` | Nexus Home: strona marki, konta, logowanie (OIDC), plany i płatności |
| `nexus/` | aplikacja Nexus; strona produktu pod `nexus.` jest częścią aplikacji |
| `nexus-one/` | Nexus One: przeglądarka, Sync, chmura, asystent, system projektowy, infrastruktura |
| `nexus-mail/` | Nexus Mail: aplikacja, administracja, asystent, infrastruktura, serwer poczty |
| `platforma/` | wspólna platforma: domeny (DNS), Caddy, jednostki systemd, kontrole serwera |
| `umowy/` | umowy między aplikacjami: konta, Sync, poczta |
| `testy-e2e/` | testy end-to-end całego Nexus 1.0 |
| `dokumentacja/` | dokumentacja całego Nexus 1.0 |
| `wydania/` | skrypty wydań aplikacji |

## Pliki w katalogu głównym

| Plik | Rola |
|---|---|
| `README.md` | opis repozytorium głównego |
| `ruff.toml` | wspólna konfiguracja lintera Pythona (ruff) dla skryptów repozytorium |
