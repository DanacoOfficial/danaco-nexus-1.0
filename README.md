# Danaco Nexus 1.0

Repozytorium główne Nexus 1.0. Aplikacje trafiają tu po wydaniu (`git subtree pull`), z pełną historią.
Katalogów aplikacji nie edytuje się w tym repozytorium; zmiany robi się w repozytorium aplikacji na serwerze.

| Katalog | Co |
|---|---|
| `nexus-home/` | Nexus Home: strona marki, konta, logowanie (OIDC), plany i płatności |
| `nexus/` | aplikacja Nexus; strona produktu pod `nexus.` jest częścią aplikacji |
| `nexus-one/` | Nexus One: przeglądarka, Sync, serwer aktualizacji, system projektowy, infrastruktura (chmura i asystent są w Nexusie, usługi `chmura/` i `asystent/` zostały wycofane z repozytorium aplikacji; kopia w tym repozytorium zniknie przy kolejnym `subtree pull`) |
| `nexus-mail/` | Nexus Mail: aplikacja, administracja, asystent, infrastruktura, serwer poczty |
| `platforma/` | wspólna platforma: domeny (DNS), Caddy, jednostki systemd, kontrole serwera |
| `umowy/` | umowy między aplikacjami: konta, Sync, rodziny i firmy, Nexus z Nexus One, asystent Nexusa dla Nexus Mail, skrzynki poczty |
| `testy-e2e/` | testy end-to-end całego Nexus 1.0 |
| `dokumentacja/` | opis platformy: aplikacje, adresy, konta, repozytoria, układ katalogów, wydania (spis dokumentacji wszystkich repozytoriów: `docs/README.md` w katalogu projektu) |
| `wydania/` | skrypty wydań aplikacji |

## Pliki w katalogu głównym

| Plik | Rola |
|---|---|
| `README.md` | opis repozytorium głównego |
| `ruff.toml` | wspólna konfiguracja lintera Pythona (ruff) dla skryptów repozytorium |
