# Raport wydajności Nexus Mail

Wszystkie pomiary: host danaco-nexus (współdzielony z usługami produkcyjnymi — wyniki są dolnym
oszacowaniem), ≥ 10 powtórzeń, mediana i p95. Szczegóły i surowe dane w dokumentach poszczególnych pomiarów.

| Obszar | Wynik (mediana) | p95 | Dokument |
|---|---|---|---|
| Przyjęcie poczty SMTP (MX, pełne filtry, 10 sesji) | 39,9 wiad./s; 210 ms na wiadomość | 523 ms | `smtp.md` |
| Doręczenie do otwartej skrzynki przez push JMAP | 0,3–0,45 s (próg testu 2 s) | — | `tests/e2e/latency.spec.ts` |
| Strony logowania webmaila, Account Center, portalu (20 VU) | 18,0 ms; 3622 żądań/s, 0 błędów | 34,9 ms | `web.md` |
| Discovery i JWKS OIDC | 0,29 ms | 0,95 ms | `web.md` |
| Start stosu Compose do zdrowia (10 usług) | 40 s | — | `odtworzenie.md` |
| Odtworzenie z kopii do zdrowia | 53 s (RTO 30 min z zapasem) | — | `odtworzenie.md` |
| Skrzynka 10 000 wiadomości: lista / wątki / wyszukiwanie | 13,4 / 13,8 / 16,8 ms | 22,0 / 17,1 / 26,5 ms | `skrzynka.md` |

## Metoda

- SMTP: `nexus-mail-infra/perf/smtp-load.mjs` — sesje jak serwer nadawcy, opóźnienie od `MAIL FROM` do
  `250` po `DATA`.
- HTTP: k6 (`nexus-mail-infra/perf/web.k6.js`, `run-web.sh`), progi w scenariuszu.
- Skrzynka: Playwright (`nexus-mail/tests/perf/mailbox.perf.ts`) — zapytania JMAP przez BFF webmaila, tak jak
  wykonuje je zalogowana przeglądarka.

## Poza zakresem pomiaru na tym hoście

RAM aplikacji desktop i zimny start aplikacji mobilnej wymagają urządzeń docelowych (Windows/macOS
i fizyczny telefon); emulator Androida na współdzielonym serwerze nie daje miarodajnego czasu startu.
