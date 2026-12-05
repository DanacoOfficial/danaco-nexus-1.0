<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
# Wdrożenie Nexus Mail

## Cel

Stos usług na serwerze i haki wydań Nexus Mail.

## Kto korzysta

Skrypty wydań i administrator.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `stos/` | Nexus Mail na danaco-nexus: stos etapu i wydania | zespół (git) | tak |
| `wydania/` | haki wydań: `aplikacja.sh` (lokalna kontrola wydań, budowa obrazów, [ADR-0038](../../../docs/adr/nexus-mail/0038-kontrola-lokalna-zamiast-ci.md)) i `scenariusz_poczty.py` (dym production: porty, przekaźnik, klienci Home, obieg z kontem próbnym) | zespół (git) | tak |

## Sprzątanie

Zmiany wyłącznie commitem w tym repozytorium; zbędny plik usuwa się `git rm` i wpisem w tym wykazie. Plików roboczych, kopii i wyników uruchomień tu się nie zostawia.
