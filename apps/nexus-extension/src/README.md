<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           apps/nexus-extension/src/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# Kod rozszerzenia

## Cel

Kod rozszerzenia: skrypt tła, skrypty treści, panel, opcje i moduły wspólne.

## Kto korzysta

Zespół Nexusa (programiści i agenci) oraz kontrola wydań `tools/nexus/release-checks`.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `options/` | strona opcji rozszerzenia | zespół (git) | tak |
| `panel/` | panel boczny Nexusa | zespół (git) | tak |
| `content/` | skrypty treści wstrzykiwane w strony | zespół (git) | tak |
| `common/` | moduły wspólne: ustawienia, połączenie, komunikaty | zespół (git) | tak |
| `style.css` | style panelu i opcji | zespół (git) | tak |
| `tlo.ts` | Tło rozszerzenia (service worker): ikona na pasku, skróty, menu kontekstowe, zrzut karty | zespół (git) | tak |

## Sprzątanie

Zmiany wyłącznie commitem w tym repozytorium; zbędny plik usuwa się `git rm` i wpisem w tym wykazie. Plików roboczych, kopii i wyników uruchomień tu się nie zostawia.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
