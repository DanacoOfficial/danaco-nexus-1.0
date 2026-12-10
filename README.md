<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
<p align="center">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/assets/banner-dark.png">
  <img src=".github/assets/banner.png" alt="Danaco Nexus 1.0" width="100%">
</picture>
</p>

> **About.** Danaco Nexus 1.0: main repository of the project — Nexus, Nexus One, Nexus Mail, Nexus Home and the platform. Part of [Danaco Official](https://github.com/DanacoOfficial), owned by Danaco Holding Group sp. z o.o. The documentation below is written in Polish.

# Danaco Nexus 1.0

Monorepo wieloskładnikowe produktu Danaco Nexus 1.0: Nexus (asystent pracy z agentem AI), Nexus Home (konta, plany,
płatności), Nexus Mail (poczta) i Nexus One (przeglądarka z synchronizacją). Repozytorium nie zawiera ścieżek żadnego
serwera: buduje się, testuje i uruchamia na dowolnej maszynie, a konfigurację zależną od środowiska dostarczają
zmienne środowiska opisane w `.env.example`.

## Układ repozytorium

| Katalog | Zawartość |
|---|---|
| `apps/` | aplikacje użytkownika: `nexus-web`, `nexus-desktop`, `nexus-android`, `nexus-extension`, `nexus-home-web`, `nexus-mail-{web,admin,account-center,desktop,mobile}`, `nexus-one-browser`, `nexus-one-design-system-storybook` |
| `services/` | usługi: `nexus-api` (API i proces roboczy Nexusa), `nexus-home` (Nexus Home i program kont), `nexus-mail-{admin-api,assistant,control-plane}`, `nexus-one-sync`, `nexus-one-update-server` |
| `packages/` | kod współdzielony przez co najmniej dwa składniki: `nexus-design-tokens`, `nexus-mail-*`, `nexus-one-design-system-*`, `nexus-one-service-kit` |
| `contracts/` | umowy między aplikacjami: `schemas/*.openapi.yaml` i opisy (`accounts`, `assistant`, `mailboxes`, `nexus-one`, `family-organization`, `sync`) |
| `tests/` | testy przekrojowe: `contract/` (zgodność z umowami), `e2e/` (end-to-end), testy klientów i serwera Nexus Mail |
| `docs/` | `architecture/` (opisy składników), `adr/` (decyzje), `runbooks/`, `changelog/` (historia składników), `release-notes/` |
| `design/` | `brand/` (znak i identyfikacja), `mockups/` (makiety i podstrona produktu) |
| `deploy/` | przepis wydań `release.conf` i skrypty kroków `steps/build-<element>`, `steps/activate-<element>` (opis: `deploy/README.md`) |
| `tools/` | narzędzia deweloperskie i generatory: `run-tests.sh`, `secret-scan.sh`, `workspace-config/`, `nexus/` (konfiguracja CLI agenta, SEO, kontrola wydań klientów), `nexus-home/`, `nexus-mail-stack/`, `nexus-mail-server/`, `nexus-one-stack/` |

## Wymagania
- Python 3.13 i `uv`; Node.js 24 z `corepack` (pnpm 12.4.2) i `npm`;
- `shellcheck`, `gitleaks`, `ruff` (kontrole);
- PostgreSQL 18 dla testów z bazą (zmienne `DANACO_NEXUS_1_TEST_POSTGRES_URL`, `DANACO_NEXUS_1_HOME_TEST_POSTGRES_URL`; bez nich testy z bazą są pomijane);
- zależne od składnika: JDK 21 i Android SDK (`apps/nexus-android`, `apps/nexus-mail-mobile`), Rust (`apps/nexus-mail-desktop`), źródła Chromium (`apps/nexus-one-browser`).

## Szybki start
```sh
git config core.hooksPath .githooks     # hooki pre-commit i pre-push
cp .env.example .env                    # uzupełnij zmienne zasobów hosta potrzebne składnikowi
pnpm install --frozen-lockfile          # składniki Nexus Mail i Nexus One (obszar pnpm)
bash tools/run-tests.sh fast            # analiza statyczna, sekrety, standard projektu, wartości środowiska, odnośniki dokumentacji
bash tools/run-tests.sh full            # dodatkowo testy wszystkich składników
```
Polecenia budowy i testów pojedynczego składnika opisuje jego `README.md` (`apps/<nazwa>`, `services/<nazwa>`,
`packages/<nazwa>`).

## Środowisko deweloperskie
Środowisko nie zależy od maszyny: narzędzia instaluje system lub menedżery (`uv`, `corepack`), a pamięci podręczne
w katalogach użytkownika (`UV_CACHE_DIR`, `PNPM_CONFIG_STORE_DIR`, `PLAYWRIGHT_BROWSERS_PATH`) ustawia się według
potrzeb. Funkcje wymagające zasobów hosta (katalog programów agenta, piaskownica, brokerzy Code CLI) są wyłączone,
dopóki odpowiednie zmienne z `.env.example` nie wskazują katalogów.

## Współpraca
Zasady pracy: `CONTRIBUTING.md`. Zgłaszanie podatności: `SECURITY.md`. Historia zmian: `CHANGELOG.md`.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
