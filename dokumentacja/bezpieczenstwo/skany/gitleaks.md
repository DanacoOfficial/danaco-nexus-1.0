# gitleaks — historia wszystkich repozytoriów (2026-09-30)

Polecenie: `gitleaks git --redact` w każdym repozytorium (pełna historia). Raporty JSON: `logs/security/`
(poza repozytorium, wartości zredagowane).

| Repozytorium | Znaleziska | Ocena |
|---|---|---|
| koordynacja, `nexus-mail-copilot`, `nexus-mail-admin`, `nexus-mail-infra` | 0 | — |
| `nexus-mail` | 15 × `generic-api-key` | klucze z lokalnych buildów Next.js (`.next/`: `previewModeEncryptionKey`, klucze akcji serwera) |
| `nexus-mail-server` | 1 × `generic-api-key` | wartość w teście `packages/dns-zone/src/dns-zone.test.ts` (przykładowy klucz DKIM w teście) |
| `nexus-mail-accounts` | 8 × `generic-api-key` | hasła i sekrety kont testowych w `test/` (dane testów integracyjnych) |

Nota (11.10.2026, ADR-0073): wykaz jest zapisem historycznym z dnia skanu. Repozytorium `nexus-mail-copilot` istniało wtedy; asystent
jest teraz katalogiem `asystent` w repozytorium Nexus Mail, a nazwa „Copilot” nie występuje w Nexus Mail.

## Ocena i działania

- **Buildy `.next` w historii `nexus-mail`** — katalog trafił do repozytorium przez brak wpisu w `.gitignore`;
  usunięty ze śledzenia 2026-09-30 (`chore: stop tracking the Next.js build output`). Klucze są losowane przy
  każdym `next build` i należą do lokalnych buildów deweloperskich, które nigdy nie obsługiwały ruchu
  produkcyjnego. Wdrożenia produkcyjne budują od zera, a klucz akcji serwera przekazują zmienną
  `NEXT_SERVER_ACTIONS_ENCRYPTION_KEY` z magazynu sekretów (F15). Historia nie jest przepisywana:
  repozytoria nie są jeszcze publikowane, a przed pierwszą publikacją ścieżka `.next/` zostanie usunięta
  z historii (`git filter-repo --path-glob '*/.next/*' --invert-paths`) — zapisane w BLOCKERS jako krok
  publikacji.
- **Testy** — wartości są stałymi testów (nie działają nigdzie poza testem); odciski wpisane do
  `.gitleaksignore` w każdym repozytorium, żeby kolejne skany bramki lokalnej zgłaszały tylko nowe znaleziska.

Wynik: brak prawdziwych sekretów w historii; brak znalezisk High/Critical do poprawy w kodzie.
