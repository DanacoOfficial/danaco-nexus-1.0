# Blokady zewnętrzne

Każda pozycja: co jest gotowe, czego brakuje, jedyny brakujący krok.

## B-01. Środowisko kontenerowe na hoście (docker) — ROZWIĄZANE 2026-09-29
- Docker 29.1.3 + Compose 2.40 zainstalowany na hoście o 12:22 UTC (data-root `/danaco/cache/docker`,
  konto `admin` w grupie `docker`). Sesje uruchomione wcześniej używają `/usr/bin/sg docker -c "<polecenie>"`.
- Testy integracyjne: Testcontainers (ADR-0016 zaktualizowany).
