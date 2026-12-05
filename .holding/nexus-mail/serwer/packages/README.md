<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
# Pakiety serwera

## Cel

Pakiety serwera Nexus Mail.

## Kto korzysta

Zespół Nexus Mail (programiści i agenci) oraz kontrola wydań Nexus Mail.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `dns-zone/` | rekordy strefy DNS poczty | zespół (git) | tak |
| `mail-connectors/` | adaptery kont zewnętrznych (IMAP/SMTP, Gmail, Graph, EWS), autokonfiguracja, OAuth, szyfrowanie poświadczeń (ADR-0070) | zespół (git) | tak |
| `stalwart-client/` | klient API Stalwarta | zespół (git) | tak |
| `stalwart-plan/` | deklaratywny plan konfiguracji Stalwarta | zespół (git) | tak |

## Sprzątanie

Zmiany wyłącznie commitem w tym repozytorium; zbędny plik usuwa się `git rm` i wpisem w tym wykazie. Plików roboczych, kopii i wyników uruchomień tu się nie zostawia.
