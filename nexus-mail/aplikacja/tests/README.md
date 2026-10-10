# Testy aplikacji klienckich

## Cel

Testy end-to-end, integracyjne i wydajności aplikacji klienckich.

## Kto korzysta

Zespół Nexus Mail (programiści i agenci) oraz bramka wydań Nexus Mail.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `e2e/` | scenariusze Playwright | zespół (git) | tak |
| `integration/` | test integracyjny JMAP | zespół (git) | tak |
| `perf/` | test wydajności skrzynki | zespół (git) | tak |

## Sprzątanie

Test usuwa się razem z kodem, który sprawdza. Wyniki uruchomień (pamięci podręczne, raporty, zrzuty) nie trafiają do repozytorium.
