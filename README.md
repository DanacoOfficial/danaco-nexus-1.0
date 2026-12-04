<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<p align="center">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/assets/banner-dark.png">
  <img src=".github/assets/banner.png" alt="Danaco Nexus 1.0" width="100%">
</picture>
</p>

> **About.** Danaco Nexus 1.0: main repository of the project — Nexus, Nexus One, Nexus Mail, Nexus Home and the platform. Part of [Danaco Official](https://github.com/DanacoOfficial), owned by Danaco Holding Group sp. z o.o. The documentation below is written in Polish.

# Danaco Nexus 1.0

Repozytorium główne Nexus 1.0 w układzie monorepo (GitHub `DanacoOfficial/danaco-nexus-1.0`). Nexus (`nexus/`), Nexus Home
(`nexus-home/`), Nexus Mail (`nexus-mail/`) i Nexus One (`nexus-one/`) są katalogami tego repozytorium i edytuje się je
bezpośrednio tutaj. Historia dawnych repozytoriów wewnętrznych Nexus Home, Nexus Mail i Nexus One jest włączona do
historii ich katalogów (`git log -- nexus-home`). Opis platformy i układu katalogów projektu: `dokumentacja/README.md`.

| Katalog | Co |
|---|---|
| `nexus-home/` | Nexus Home: strona marki, plany i płatności; program kont (konta, logowanie OIDC, sesje) jako osobny element wydania `nexus-accounts` na koncie `danaco-nexus-auth` (w przygotowaniu) |
| `nexus/` | aplikacja Nexus; strona produktu pod `nexus.` jest częścią aplikacji |
| `nexus-one/` | Nexus One: przeglądarka, Sync, serwer aktualizacji, system projektowy, infrastruktura (chmura i asystent są w Nexusie) |
| `nexus-mail/` | Nexus Mail: aplikacja, administracja, asystent, infrastruktura, serwer poczty |
| `platforma/` | wspólna platforma: domeny (DNS), Caddy, jednostki systemd, kontrole serwera |
| `umowy/` | umowy między aplikacjami: konta, Sync, rodziny i firmy, Nexus z Nexus One, asystent Nexusa dla Nexus Mail, skrzynki poczty |
| `testy-e2e/` | testy end-to-end całego Nexus 1.0 (`wydania/e2e.sh staging\|production`) |
| `dokumentacja/` | opis platformy: aplikacje, adresy, konta, repozytoria, układ katalogów, wydania (spis dokumentacji wszystkich repozytoriów: `docs/README.md` w katalogu projektu) |
| `wydania/` | skrypty wydań aplikacji |
| `tools/` | narzędzia repozytorium: `git-hooks/` |

## Pliki w katalogu głównym

| Plik | Rola |
|---|---|
| `README.md` | opis repozytorium głównego |
| `.gitignore` | reguły pomijania (wzorzec template-monorepo) |
| `.gitleaksignore` | wyjątki gitleaks (placeholder tokeny w historii) |
| `ruff.toml` | wspólna konfiguracja lintera Pythona (ruff) dla skryptów repozytorium |
| `.quality-check.toml` | konfiguracja kontroli jakości repozytorium głównego (`danaco-quality-check`, język: python); z kontroli wyłączone są `nexus/*`, `nexus-one/*`, `nexus-mail/*` i `nexus-home/*` — te katalogi mają własne kontrole przed wydaniem |
| `LICENSE` | informacja o prawach autorskich (© Danaco Holding Group Sp. z o.o., wszelkie prawa zastrzeżone) |
