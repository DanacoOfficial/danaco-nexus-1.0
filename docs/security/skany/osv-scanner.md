# osv-scanner — zależności (2026-09-30)

Polecenie: `osv-scanner scan source --lockfile <repo>/pnpm-lock.yaml` dla repozytoriów Node.

| Repozytorium | Podatności | Najwyższa waga |
|---|---|---|
| `nexus-mail-accounts`, `nexus-mail-copilot`, `nexus-mail-admin` | 0 | — |
| `nexus-mail` | `uuid` 7.0.3 — GHSA-w5hq-g745-h8pq (brak sprawdzenia granic bufora w v3/v5/v6 z podanym `buf`) | MODERATE |
| `nexus-mail-server` | `js-yaml` 5.3.0 — GHSA-r3ph-w7gj-g6xm (`maxTotalMergeKeys` nie ogranicza CPU dla pustych źródeł scalania) | MODERATE |

Brak High/Critical. Ocena:

- `uuid` 7.0.3 to zależność przechodnia narzędzi Expo (`apps/mobile`, czas budowania); kod Nexus nie woła
  `v3/v5/v6` z buforem. Aktualizacja przez nadpisanie wersji w `pnpm-workspace.yaml` po wydaniu poprawki
  zgodnej z Expo.
- `js-yaml` jest używany w narzędziach serwera do plików konfiguracyjnych repozytorium (dane zaufane, nie
  z sieci); ryzyko DoS nie dotyczy danych wejściowych od użytkowników. Aktualizacja przy najbliższej wersji
  z poprawką.
