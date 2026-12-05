<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           CHANGELOG.md -->
<!-- Responsibility:   Documents CHANGELOG.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# Historia zmian

Format: [Keep a Changelog](https://keepachangelog.com/pl/1.1.0/), wersjonowanie: [Semantic Versioning](https://semver.org/lang/pl/). Szczegółowe dzienniki zmian składników leżą w `docs/changelog/`, a opisy wydań dla użytkowników w `docs/release-notes/`.

## [Niewydane]

### Zmienione
- Układ repozytorium wieloskładnikowego: `apps/`, `services/`, `packages/`, `contracts/`, `tests/`, `docs/`, `design/`, `deploy/`, `tools/`, `.github/`, `.githooks/`.
- Projekt globalny: konfiguracja hosta (katalogi projektu, sekretów, programów, usług, pamięci podręcznej) pochodzi wyłącznie ze zmiennych środowiska opisanych w `.env.example`; kod nie zawiera ścieżek, nazw hostów ani jednostek serwera.
- Jedno miejsce przepisu wydań: `deploy/release.conf` z krokami `deploy/steps/build-nexus` i `deploy/steps/activate-nexus`.
- Jeden obszar pnpm w korzeniu (`pnpm-workspace.yaml`, `pnpm-lock.yaml`) dla składników Nexus Mail i Nexus One.
- Nazwy plików i katalogów wyłącznie angielskie, według funkcji elementu.
- Kontrole jakości egzekwują haki git (`.githooks/pre-commit`, `.githooks/pre-push`) i program `danaco-release`.

### Dodane
- Kontrola standardu projektu (`tools/standard`, profil `wieloskladnikowy`, `.github/project-standard.json`) w hakach `pre-commit` i `pre-push`.
- Kontrola wartości zależnych od środowiska (`tests/environment`): zero ścieżek serwera, zapadka dla adresów z portem, adresów baz i domen własnych.

### Usunięte
- Pliki zależne od konkretnego serwera: jednostki systemd, strony serwera HTTP, instalatory hosta, skrypty dotychczasowego systemu wydań, pliki ze zmiennymi etapów.
- Dokumenty fazowe, plany wykonawcze i raporty jednorazowe.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
