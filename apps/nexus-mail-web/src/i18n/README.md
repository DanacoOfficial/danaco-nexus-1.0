<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           apps/nexus-mail-web/src/i18n/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# Teksty webmaila

## Cel

Teksty interfejsu webmaila w języku polskim (język podstawowy) i angielskim. Klucze obu języków są identyczne, więc brakujące tłumaczenie kończy się błędem sprawdzania typów. Wspólne części (odmiana przez liczebnik, formatowanie dat i liczb, etykiety komponentów) leżą w pakiecie `@nexus-mail/i18n`.

## Kto korzysta

Komponenty `../components` i strony `../app`; programiści i agenci Nexus Mail.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `messages.ts` | katalog tekstów, wybór języka z nagłówka `Accept-Language` (`localeFromLanguage`) | zespół (git) | tak |
| `messages-webmail.ts` | teksty ekranów poczty: foldery, kategorie, edytor, ustawienia, praca bez połączenia | zespół (git) | tak |
| `messages-accounts.ts` | teksty kont u innych dostawców, wspólnej listy skrzynek i zadań asystenta | zespół (git) | tak |
| `messages-collaboration.ts` | teksty kalendarza, zadań, kontaktów i notatek, karty zaproszenia i strony rezerwacji | zespół (git) | tak |
| `*.test.ts` | testy kompletności katalogów | zespół (git) | tak |

## Sprzątanie

Test usuwa się razem z kodem, który sprawdza. Tekstu usuniętej funkcji nie zostawia się w katalogu.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
