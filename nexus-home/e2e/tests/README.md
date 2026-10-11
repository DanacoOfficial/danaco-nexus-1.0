# Scenariusze E2E Nexus Home

## Cel

Scenariusze Playwright: konto, plany i poczta.

## Kto korzysta

Zespół Nexus Home (programiści i agenci) oraz bramka wydań Nexus Home.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `konto.spec.mjs` | scenariusze konta | zespół (git) | tak |
| `plany.spec.mjs` | scenariusze planów | zespół (git) | tak |
| `strona.spec.mjs` | scenariusze strony głównej: cennik, karty produktów, formularz kontaktowy | zespół (git) | tak |
| `poczta.spec.mjs` | scenariusze poczty | zespół (git) | tak |
| `drugi-skladnik.spec.mjs` | scenariusze drugiego składnika: włączenie, logowanie z kodem, kody zapasowe | zespół (git) | tak |
| `rodzina-firma.spec.mjs` | scenariusze paneli rodziny, organizacji i danych Sync | zespół (git) | tak |
| `pomoc.mjs` | dane i funkcje pomocnicze scenariuszy | zespół (git) | tak |

## Sprzątanie

Test usuwa się razem z kodem, który sprawdza. Wyniki uruchomień (pamięci podręczne, raporty, zrzuty) nie trafiają do repozytorium.
