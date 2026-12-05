<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           tests/e2e/nexus-home/tests/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# tests

## Cel

Scenariusze Playwright ścieżek konta Nexus Home: konto, drugi składnik, plany, strona główna, poczta, rodzina i organizacja.

## Kto korzysta

Zespół Nexus Home (uruchomienie `e2e/run.sh`) i kontrola wydań Nexus Home.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `account.spec.mjs` | rejestracja, logowanie, panel, wylogowanie, powrót do aplikacji | zespół (git) | tak |
| `second-factor.spec.mjs` | włączenie drugiego składnika, logowanie z kodem, kody zapasowe | zespół (git) | tak |
| `plans.spec.mjs` | strona planu i płatności | zespół (git) | tak |
| `page.spec.mjs` | strona główna: cennik, karty produktów, formularz kontaktowy | zespół (git) | tak |
| `mail.spec.mjs` | odzyskanie hasła, potwierdzenie adresu i usunięcie konta odsyłaczami z poczty | zespół (git) | tak |
| `family-company.spec.mjs` | sekcje Rodzina, Organizacja i Synchronizacja panelu | zespół (git) | tak |
| `help.mjs` | dane i funkcje pomocnicze scenariuszy | zespół (git) | tak |

## Sprzątanie

Scenariusz usuwa się razem z kodem, który sprawdza. Wyniki uruchomień (raporty, zrzuty, ślady) nie trafiają do repozytorium.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
