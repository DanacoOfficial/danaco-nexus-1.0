<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
# tests

## Cel

Scenariusze Playwright ścieżek konta Nexus Home: konto, drugi składnik, plany, strona główna, poczta, rodzina i organizacja.

## Kto korzysta

Zespół Nexus Home (uruchomienie `e2e/uruchom.sh`) i kontrola wydań Nexus Home.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `konto.spec.mjs` | rejestracja, logowanie, panel, wylogowanie, powrót do aplikacji | zespół (git) | tak |
| `drugi-skladnik.spec.mjs` | włączenie drugiego składnika, logowanie z kodem, kody zapasowe | zespół (git) | tak |
| `plany.spec.mjs` | strona planu i płatności | zespół (git) | tak |
| `strona.spec.mjs` | strona główna: cennik, karty produktów, formularz kontaktowy | zespół (git) | tak |
| `poczta.spec.mjs` | odzyskanie hasła, potwierdzenie adresu i usunięcie konta odsyłaczami z poczty | zespół (git) | tak |
| `rodzina-firma.spec.mjs` | sekcje Rodzina, Organizacja i Synchronizacja panelu | zespół (git) | tak |
| `pomoc.mjs` | dane i funkcje pomocnicze scenariuszy | zespół (git) | tak |

## Sprzątanie

Scenariusz usuwa się razem z kodem, który sprawdza. Wyniki uruchomień (raporty, zrzuty, ślady) nie trafiają do repozytorium.
