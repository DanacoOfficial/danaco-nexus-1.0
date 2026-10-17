# Testy aplikacji klienckich

## Cel

Testy end-to-end, integracyjne i wydajności aplikacji klienckich.

## Kto korzysta

Zespół Nexus Mail (programiści i agenci) oraz kontrola wydań Nexus Mail.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `e2e/` | scenariusze Playwright na żywym stosie; opis w [e2e/README.md](e2e/README.md) | zespół (git) | tak |
| `integration/` | test integracyjny JMAP (`jmap.test.ts`) | zespół (git) | tak |
| `perf/` | test wydajności skrzynki (`mailbox.perf.ts`) | zespół (git) | tak |
| `setup/` | `match-media.ts`: przygotowanie środowiska testów jednostkowych | zespół (git) | tak |

## Sprzątanie

Test usuwa się razem z kodem, który sprawdza. Wyniki uruchomień (pamięci podręczne, raporty, zrzuty) nie trafiają do repozytorium.
