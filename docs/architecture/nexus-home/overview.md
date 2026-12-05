<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/architecture/nexus-home/overview.md -->
<!-- Responsibility:   Documents overview.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# Nexus Home

## Cel

Aplikacja domeny głównej `danaco-nexus.pl`: konta (adres `@nexus.mail.pl` jest loginem, skrzynką Nexus Mail i kontem Nexus One), logowanie jako dostawca OIDC dla aplikacji Nexus, Nexus One i Nexus Mail, plany i płatności oraz strona główna z dokumentami platformy.

## Kto korzysta

Zespół Nexus Home, administrator platformy (wdrożenie i runbook), wykonawcy innych aplikacji Nexus (integracja przez OIDC i trasy usługowe).

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `LICENSE` | warunki korzystania: © 2025–2026 Danaco Holding Group Sp. z o.o., wszelkie prawa zastrzeżone | zespół (git) | tak |
| `services/nexus-api/` | API kont, planów i płatności (Stripe), kredytów, poczta systemowa i dostawca OIDC (Python, FastAPI) | zespół (git) | tak |
| `strona/` | strona główna `danaco-nexus.pl`, logowanie, zakładanie konta, panel konta i dokumenty platformy | zespół (git) | tak |
| `e2e/` | testy przeglądarkowe stron konta (Playwright, Caddy, tymczasowa baza SQLite); uruchomienie `e2e/run.sh` | zespół (git) | tak |
| `docs/architecture/nexus/` | konta i sesje, OIDC, integracja aplikacji, drugi składnik, poczta, plany i płatności, runbook, decyzje (`docs/architecture/nexus/README.md`) | zespół (git) | tak |
| `deploy/` | wdrożenie etapów, haki wydań, generator dokumentów prawnych, wzór listy kont startowych (`deploy/README.md`) | zespół (git) | tak |

## Sprzątanie

Zmiany wyłącznie commitem; plików roboczych, kopii i wyników uruchomień w repozytorium się nie zostawia. Zbędny plik usuwa się poleceniem `git rm` razem z wpisem w wykazie właściwego `README.md`.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
