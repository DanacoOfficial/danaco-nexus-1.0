<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
# Haki wydań

## Cel

Haki, którymi wspólne skrypty wydań platformy (`build.sh`, `promote.sh`) wydają Nexus Mail: lokalna kontrola wydań i dym production.
Wydania wykonuje wyłącznie lokalna kontrola, bez GitHub Actions ([ADR-0038](../../../../docs/adr/nexus-mail/0038-kontrola-lokalna-zamiast-ci.md)).

## Kto korzysta

Skrypty wydań platformy i administrator hosta.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `aplikacja.sh` | kontrola lokalna: lint, typy, testy z pokryciem, `make check`, testy integracyjne, dym Compose, skany za przełącznikiem, budowa obrazów | zespół (git) | tak |
| `scenariusz_poczty.py` | dym production: porty, przekaźnik, klienci Home, obieg z kontem próbnym | zespół (git) | tak |
| `osv-scanner.toml` | konfiguracja skanera zależności osv-scanner | zespół (git) | tak |
| `.gitleaksignore` | odciski znalezisk gitleaks uznanych za dane testowe | zespół (git) | tak |
| `.trivyignore` | wyjątki skanera obrazów trivy | zespół (git) | tak |

## Sprzątanie

Zmiany wyłącznie commitem w tym repozytorium; zbędny plik usuwa się `git rm` i wpisem w tym wykazie. Plików roboczych, kopii i wyników uruchomień tu się nie zostawia.
