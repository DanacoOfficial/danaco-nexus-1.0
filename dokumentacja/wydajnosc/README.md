# Raport wydajności Nexus Mail

Wszystkie pomiary pochodzą z 30.09.2026 i z etapu przed ADR-0031 (usługa kont była częścią stosu); od decyzji 8 nowych pomiarów nie
wykonuje się poza jednym przebiegiem końcowym. Host danaco-nexus (współdzielony z usługami produkcyjnymi — wyniki są dolnym
oszacowaniem), ≥ 10 powtórzeń, mediana i p95. Szczegóły i surowe dane w dokumentach poszczególnych pomiarów.

| Obszar | Wynik (mediana) | p95 | Dokument |
|---|---|---|---|
| Przyjęcie poczty SMTP (MX, pełne filtry, 10 sesji) | 39,9 wiad./s; 210 ms na wiadomość | 523 ms | `smtp.md` |
| Doręczenie do otwartej skrzynki przez push JMAP | 0,3–0,45 s (próg testu 2 s) | — | `tests/e2e/latency.spec.ts` |
| Strony logowania webmaila, Account Center, portalu (20 VU) | 18,0 ms; 3622 żądań/s, 0 błędów | 34,9 ms | `web.md` |
| Discovery i JWKS OIDC | 0,29 ms | 0,95 ms | `web.md` |
| Start stosu Compose do zdrowia (10 usług, stan z 30.09 sprzed ADR-0031) | 40 s | — | `start-stosu.md` |
| Skrzynka 10 000 wiadomości: lista / wątki / wyszukiwanie | 13,4 / 13,8 / 16,8 ms | 22,0 / 17,1 / 26,5 ms | `skrzynka.md` |

## Metoda

- SMTP: `infrastruktura/perf/smtp-load.mjs` — sesje jak serwer nadawcy, opóźnienie od `MAIL FROM` do
  `250` po `DATA`.
- HTTP: k6 (`infrastruktura/perf/web.k6.js`, `run-web.sh`), progi w scenariuszu.
- Skrzynka: Playwright (`aplikacja/tests/perf/mailbox.perf.ts`) — zapytania JMAP przez BFF webmaila, tak jak
  wykonuje je zalogowana przeglądarka.

## Procedura pomiaru

Każdy pomiar: stos w stanie opisanym w dokumencie pomiaru (liczba skrzynek, wiadomości, obciążenie hosta zapisane przed startem), co najmniej 10
powtórzeń, raport mediany i p95 oraz liczby błędów; wynik z mniejszą liczbą powtórzeń nie trafia do tabeli. Procedura i polecenia:
`infrastruktura/perf/README.md`. Nie wykonano jeszcze pomiarów nowych elementów serwera: zbierania raportów DMARC i TLS-RPT, kolejki,
eksportu skrzynki ani dokumentów domen klientów; pierwszy pomiar każdego z nich wymaga stosu z wypełnionymi danymi.

## Poza zakresem pomiaru na tym hoście

RAM aplikacji desktop i zimny start aplikacji mobilnej wymagają urządzeń docelowych (Windows/macOS
i fizyczny telefon); emulator Androida na współdzielonym serwerze nie daje miarodajnego czasu startu.
