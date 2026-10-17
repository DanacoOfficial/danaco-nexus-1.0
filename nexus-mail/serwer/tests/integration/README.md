# Testy integracyjne serwera

## Cel

Testy serwera poczty i płaszczyzny sterowania na działającym Stalwarcie (stos `serwer/scripts/dev-stack.sh`): doręczenie, DKIM, SPF i DMARC, antywirus, protokoły, katalog OIDC, kwarantanna, retencja, skrzynki współdzielone, kolejka.

## Kto korzysta

Zespół Nexus Mail (programiści i agenci) oraz kontrola wydań Nexus Mail (`pnpm test:integration`).

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `*.test.ts` | scenariusze: `control-plane`, `dav`, `delivery-failure`, `external-imap`, `mail-server`, `oidc-directory`, `quarantine`, `queue`, `retention`, `shared-mailbox`, `sieve-loop` | zespół (git) | tak |
| `support/` | wspólne funkcje testów | zespół (git) | tak |

## Sprzątanie

Test usuwa się razem z kodem, który sprawdza. Wyniki uruchomień (pamięci podręczne, raporty, zrzuty) nie trafiają do repozytorium.
