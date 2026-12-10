<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           tools/nexus/check/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# Kontrole wydań

## Cel

Kontrole repozytorium uruchamiane w kontroli lokalnej (`tools/run-tests.sh`).

## Kto korzysta

Testy `services/nexus-api/tests/test_comments_history.py` (krok `api` kontroli `tools/run-tests.sh`) i `tools/nexus/release-checks/tests-clients.sh` (`drift-node-modules.mjs`).

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `drift-node-modules.mjs` | Czy zainstalowane node_modules odpowiadają blokadzie package-lock.json (dryf zależności) | zespół (git) | tak |
| `comments-history.threshold` | próg dopuszczalnej liczby komentarzy z historią zmian | zespół (git) | tak |
| `comments-history.py` | Komentarze z narracją historii i datami w kodzie klientów — zapadka w kontroli wydań | zespół (git) | tak |

## Sprzątanie

Zmiany wyłącznie commitem w tym repozytorium; zbędny plik usuwa się `git rm` i wpisem w tym wykazie. Plików roboczych, kopii i wyników uruchomień tu się nie zostawia.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
