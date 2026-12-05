<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           tools/nexus/mail/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# Generator korespondencji

## Cel

Generator szablonów wiadomości e-mail portalu i wysyłka próbna.

## Kto korzysta

Zespół Nexusa; wynik trafia do `services/nexus-api/nexus/portal/mail_templates`.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `build.py` | Buduje szablony korespondencji stałej do pakietu ``services/nexus-api/nexus/portal/mail_templates`` | zespół (git) | tak |
| `system.py` | System oprawy e-mail Danaco Nexus: tokeny barw, typografia, komponenty i szkielet wiadomości | zespół (git) | tak |
| `content.py` | Treści korespondencji stałej Danaco Nexus: każda wiadomość z metadanymi, blokami i danymi przykładowymi | zespół (git) | tak |
| `dispatch_sample.py` | Próba korespondencji stałej: każda wiadomość z przykładowymi zmiennymi — kontrola treści i wysyłka testowa | zespół (git) | tak |

## Sprzątanie

Zmiany wyłącznie commitem w tym repozytorium; zbędny plik usuwa się `git rm` i wpisem w tym wykazie. Plików roboczych, kopii i wyników uruchomień tu się nie zostawia.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
