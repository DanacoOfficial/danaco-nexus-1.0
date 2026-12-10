<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           tools/nexus-mail-stack/scripts/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# Skrypty infrastruktury

## Cel

Skrypty kluczy deweloperskich, konserwacji i testu dymnego.

## Kto korzysta

Zespół Nexus Mail (programiści i agenci) oraz kontrola wydań Nexus Mail.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `dev-keys.sh` | lokalny urząd certyfikacji, certyfikat serwera poczty i klucze DKIM dla instalacji deweloperskiej lub testowej | zespół (git) | tak |
| `maintenance.sh` | zadania okresowe płaszczyzny sterowania (`tools/nexus-mail-server/README.md`, „Zadania okresowe”): godzinowe, dobowe i pętla `loop` w Compose | zespół (git) | tak |
| `smoke.sh` | test dymny: stos Compose zdrowy na izolowanym projekcie (bez publikowanych portów) | zespół (git) | tak |

## Sprzątanie

Zmiany wyłącznie commitem w tym repozytorium; zbędny plik usuwa się `git rm` i wpisem w tym wykazie. Plików roboczych, kopii i wyników uruchomień tu się nie zostawia.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
