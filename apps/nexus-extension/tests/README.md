<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           apps/nexus-extension/tests/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# Testy rozszerzenia

## Cel

Testy jednostkowe Vitest rozszerzenia.

## Kto korzysta

Zespół Nexusa (programiści i agenci) oraz kontrola wydań `tools/nexus/release-checks`.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `extractor.test.ts` | test wyciągania treści strony | zespół (git) | tak |
| `reviews.test.ts` | test zbierania opinii | zespół (git) | tak |
| `panel.test.ts` | test panelu | zespół (git) | tak |
| `toolbox.test.ts` | Przybornik zaznaczenia: pojawia się przy zaznaczeniu, wykonuje skrót, oddaje wynik | zespół (git) | tak |
| `insertion.test.ts` | test wstawiania tekstu | zespół (git) | tak |
| `scope.test.ts` | Zakres dostępu do stron: co dodatek wolno czytać i kiedy | zespół (git) | tak |

## Sprzątanie

Test usuwa się razem z kodem, który sprawdza. Wyniki uruchomień (pamięci podręczne, raporty, zrzuty) nie trafiają do repozytorium.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
