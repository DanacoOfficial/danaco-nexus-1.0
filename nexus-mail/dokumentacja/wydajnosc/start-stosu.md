# Test „compose zdrowy” (bramka F15)

Stan pomiaru z 2026-09-30, host danaco-nexus (współdzielony), projekt izolowany `nexus-mail-smoke` bez publikowanych portów
(`compose.test.yaml`). Skrypt: `infrastruktura/scripts/smoke.sh`. Pomiar wykonano na stosie sprzed ADR-0031 (z usługą kont, którą usunięto); od 11.10.2026
produkcja nie ma kopii zapasowych (decyzja właściciela, ADR-0034), więc skrypt nie robi już zrzutu ani odtworzenia, a wiersze o odtworzeniu usunięto.
Nowego pomiaru nie wykonano (decyzja 8: testy nie są uruchamiane poza jednym przebiegiem końcowym).

| Etap | Wynik | Czas |
|---|---|---|
| Czysty stan, sekrety (`make secrets`), klucze deweloperskie | OK | 11 s |
| `up --wait` (stos z usługą kont: PostgreSQL, Valkey, clamd, `stalwart-init`, Stalwart, control-plane, admin-api, webmail, Account Center, portal) | 10 z 10 zdrowych | 40 s |

Obecny stos nie ma usługi kont (konta są w Nexus Home) i ma usługę `assistant`; czas startu do zdrowia trzeba zmierzyć ponownie w przebiegu końcowym.

Ograniczenie testu: bez brzegu (Caddy) nie ma publicznego wystawcy OIDC, więc plan nakładany jest bez katalogu OIDC; ścieżkę OIDC (logowanie, JMAP
z tokenem) pokrywa stos E2E (`dokumentacja/testy-e2e.md`).
