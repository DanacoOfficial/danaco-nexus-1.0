<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
# Kontrole wydań

## Cel

Kontrole repozytorium uruchamiane w kontroli wydań.

## Kto korzysta

`deploy/wydania/aplikacja.sh`, `deploy/wydania/testy-klientow.sh`.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `dryf-node-modules.mjs` | Czy zainstalowane node_modules odpowiadają blokadzie package-lock.json (dryf zależności) | zespół (git) | tak |
| `komentarze-historia.prog` | próg dopuszczalnej liczby komentarzy z historią zmian | zespół (git) | tak |
| `komentarze-historia.py` | Komentarze z narracją historii i datami w kodzie klientów — zapadka w kontroli wydań | zespół (git) | tak |

## Sprzątanie

Zmiany wyłącznie commitem w tym repozytorium; zbędny plik usuwa się `git rm` i wpisem w tym wykazie. Plików roboczych, kopii i wyników uruchomień tu się nie zostawia.
