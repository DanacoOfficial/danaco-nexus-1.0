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

Repozytorium główne Nexus 1.0 (GitHub `DanacoGroup/danaco-nexus-1.0`). Nexus Home, Nexus Mail i Nexus One mają na serwerze
własne repozytoria wewnętrzne w `internal-repositories/<komponent>/` (katalog ignorowany, własna historia); ich gałąź `main`
trafia do katalogów `nexus-home/`, `nexus-mail/`, `nexus-one/` przez `tools/sync-wewnetrzne` (jednokierunkowo,
opis i decyzja układu: `tools/sync-wewnetrzne/README.md`). Tych katalogów nie edytuje się tutaj — hak `pre-commit`
odrzuca takie commity, a wydanie z rewizji niezgodnej z repozytorium wewnętrznym jest wstrzymane. Nexus (`nexus/`)
zostaje w tym repozytorium bez repozytorium wewnętrznego i jest edytowany bezpośrednio tutaj (dawne repozytorium
`repositories/nexus` włączono do `nexus/`). Opis platformy i układu katalogów projektu: `dokumentacja/README.md`.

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
| `tools/` | narzędzia repozytorium: `sync-wewnetrzne` (eksport repozytoriów wewnętrznych do katalogów komponentów), `git-hooks/` |
| `internal-repositories/` | repozytoria wewnętrzne komponentów (tylko na serwerze, poza git tego repozytorium) |

## Pliki w katalogu głównym

| Plik | Rola |
|---|---|
| `README.md` | opis repozytorium głównego |
| `.gitignore` | reguły pomijania (wzorzec template-monorepo, `/internal-repositories/`) |
| `.gitleaksignore` | wyjątki gitleaks (placeholder tokeny w historii) |
| `ruff.toml` | wspólna konfiguracja lintera Pythona (ruff) dla skryptów repozytorium |
| `.quality-check.toml` | konfiguracja kontroli jakości repozytorium głównego (`danaco-quality-check`, język: python); z kontroli wyłączone są `nexus/*`, `nexus-one/*`, `nexus-mail/*` i `nexus-home/*` — te katalogi sprawdzają własne repozytoria przed wydaniem |
| `LICENSE` | informacja o prawach autorskich (© Danaco Holding Group Sp. z o.o., wszelkie prawa zastrzeżone) |
