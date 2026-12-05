<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/architecture/nexus-mail/overview.md -->
<!-- Responsibility:   Documents overview.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# Nexus Mail

## Cel

Poczta Nexus: aplikacje klienckie (web, desktop, mobile, centrum konta, panel administratora), serwer poczty
Stalwart z płaszczyzną sterowania, asystent, API administracji i infrastruktura etapów na serwerze produkcyjnym.
Zasady obszaru i składniki: `CLAUDE.md`; rejestr decyzji: `DECYZJE.md`; dokumentacja: `docs/architecture/nexus/`.

## Kto korzysta

Zespół Nexus Mail i sesje Code CLI (rozwój w tym repozytorium), skrypty wydań monorepo `danaco-nexus-1.0`
(`deploy/server-release/nexus-mail.conf`, haki `infrastruktura/tools/nexus/release-checks/aplikacja.sh`), administrator platformy (runbook).
Repozytorium wewnętrzne: drzewo `main` trafia do katalogu `nexus-mail/` monorepo przez `tools/sync-wewnetrzne`
(jednokierunkowo; katalogu w monorepo nie edytuje się ręcznie).

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | admin | tak |
| `CLAUDE.md` | zasady obszaru, składniki, porty, polecenia | admin | tak |
| `DECYZJE.md` | rejestr decyzji (ADR w `docs/architecture/nexus/adr/`) | admin | tak |
| `LICENSE` | licencja | admin | tak |
| `env.sh` | środowisko budowy (wspólne pamięci podręczne, magazyn pnpm) | admin | tak |
| `aplikacja/` | aplikacje klienckie i pakiety (pnpm). Zawartość zarządzana przez git. | admin | tak |
| `serwer/` | konfiguracja Stalwarta i płaszczyzna sterowania. Zawartość zarządzana przez git. | admin | tak |
| `asystent/` | usługa asystenta. Zawartość zarządzana przez git. | admin | tak |
| `administracja/` | API portalu administratora i macierz ról. Zawartość zarządzana przez git. | admin | tak |
| `infrastruktura/` | Docker Compose, stos etapów, haki wydań, Caddy, monitoring. Zawartość zarządzana przez git. | admin | tak |
| `docs/architecture/nexus/` | badania, architektura, ADR, bezpieczeństwo, wydajność. Zawartość zarządzana przez git. | admin | tak |
| `.gitignore`, `.gitleaksignore` | reguły pomijania (wzorzec template-monorepo) i wyjątki gitleaks (atrapy) | admin | tak |
| `logs/`, `.logs/`, `.run/`, `.tmp/` | dzienniki i pliki robocze; poza git | programy | nie |

## Sprzątanie

`logs/`, `.logs/` i `.tmp/` czyści się ręcznie przez `rm` (kosz) po zakończeniu pracy; reszta jest w git.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
