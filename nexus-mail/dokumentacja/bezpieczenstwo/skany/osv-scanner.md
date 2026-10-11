# osv-scanner — zależności (2026-09-30)

Polecenie: `osv-scanner scan source --lockfile <repo>/pnpm-lock.yaml` dla repozytoriów Node.

| Repozytorium | Podatności | Najwyższa waga |
|---|---|---|
| `nexus-mail-accounts`, `nexus-mail-copilot`, `nexus-mail-admin` | 0 | — |
| `nexus-mail` | `uuid` 7.0.3 — GHSA-w5hq-g745-h8pq (brak sprawdzenia granic bufora w v3/v5/v6 z podanym `buf`) | MODERATE |
| `nexus-mail-server` | `js-yaml` 5.3.0 — GHSA-r3ph-w7gj-g6xm (`maxTotalMergeKeys` nie ogranicza CPU dla pustych źródeł scalania) | MODERATE |

Nota (11.10.2026, ADR-0073): wykaz jest zapisem historycznym z dnia skanu. Repozytorium `nexus-mail-copilot` istniało wtedy; asystent
jest teraz katalogiem `asystent` w repozytorium Nexus Mail, a nazwa „Copilot” nie występuje w Nexus Mail.

Brak High/Critical. Ocena:

- `uuid` 7.0.3 to zależność przechodnia narzędzi Expo (`apps/mobile`, czas budowania); kod Nexus nie woła
  `v3/v5/v6` z buforem. Aktualizacja przez nadpisanie wersji w `pnpm-workspace.yaml` po wydaniu poprawki
  zgodnej z Expo.
- `js-yaml` 5.3.0 pochodzi z `@nestjs/swagger` 11.4.7 w płaszczyźnie sterowania (`pnpm why js-yaml`):
  służy do serializacji dokumentu OpenAPI (zapis YAML), a podatność dotyczy parsowania kluczy scalania
  (`<<`) w danych wejściowych. Płaszczyzna sterowania nie parsuje YAML od klientów, więc ścieżka ataku nie
  istnieje. Aktualizacja wraz z `@nestjs/swagger`, gdy wyda wersję z poprawionym `js-yaml`.
