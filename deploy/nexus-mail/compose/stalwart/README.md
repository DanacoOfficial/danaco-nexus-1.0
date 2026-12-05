<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
# Konfiguracja startowa Stalwarta

## Cel

Plik konfiguracji, z którym startuje Stalwart w stosie Compose; reszta ustawień pochodzi z planu nakładanego przez `stalwart-init` ([generator planu](../../../serwer/packages/nexus-mail-stalwart-plan/README.md)).

## Kto korzysta

Plik `compose.yaml` (usługi `stalwart-init` i `stalwart`) i zespół Nexus Mail.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `config.json` | konfiguracja startowa serwera poczty | zespół (git) | tak |

## Sprzątanie

Zmiany wyłącznie commitem w tym repozytorium; zbędny plik usuwa się `git rm` i wpisem w tym wykazie. Plików roboczych, kopii i wyników uruchomień tu się nie zostawia.
