# Instalacja od zera

Kroki dla czystej maszyny deweloperskiej (Linux x86_64). Każde polecenie zweryfikowano na świeżych
klonach repozytoriów (`logs/probe/czysta.sh`, wynik w sekcji „Weryfikacja”).

## Wymagania

| Narzędzie | Wersja | Do czego |
|---|---|---|
| Node.js | ≥ 24 | wszystkie repozytoria TypeScript |
| pnpm | 12.4.2 (`corepack enable`) | instalacja i skrypty |
| Docker Engine + Compose v2 | aktualne | stos deweloperski, Testcontainers, wdrożenie Compose |
| GNU make, shellcheck | aktualne | `nexus-mail-infra` (`make check`) |
| Rust (stable) + zależności Tauri 2 | tylko desktop | `apps/desktop` |
| JDK 21, Android SDK | tylko mobile | `apps/mobile` (Gradle, Expo) |

## Kolejność

```bash
git clone <adres>/nexus-mail-server && cd nexus-mail-server
pnpm install --frozen-lockfile && pnpm build && pnpm test:cov
scripts/dev-stack.sh up          # Stalwart, PostgreSQL, Valkey na 127.0.0.1
pnpm test:integration
```

To samo (`pnpm install --frozen-lockfile`, `pnpm build`, `pnpm test:cov`) dla `nexus-mail-copilot`,
`nexus-mail-admin` i `nexus-mail`. `nexus-mail-accounts` potrzebuje PostgreSQL i Valkey — bez zmiennych
`TEST_DATABASE_URL`/`TEST_VALKEY_URL` uruchamia je sam przez Testcontainers (wymaga dostępu do Dockera).

```bash
cd nexus-mail-infra && make check                  # walidacja Compose, skrypty, reguły alertów
make images && make secrets
cp compose/.env.example compose/.env               # domena i adresy
docker compose -f compose/compose.yaml up -d --wait
```

E2E klientów: `dokumentacja/testy-e2e.md`. Wdrożenie produkcyjne i DNS: `dokumentacja/deployment.md`.

## Weryfikacja

Przebieg 2026-09-30 na świeżych klonach (`git clone`, `pnpm install --frozen-lockfile`, `pnpm build`,
`pnpm test:cov`; logi w `.run/czysta/`):

| Repozytorium | Instalacja | Budowa | Testy z progiem pokrycia |
|---|---|---|---|
| `nexus-mail-server` | ✓ | ✓ | ✓ |
| `nexus-mail-copilot` | ✓ | ✓ | ✓ |
| `nexus-mail-admin` | ✓ | ✓ | ✓ |
| `nexus-mail-accounts` (kontenery projektu) | ✓ | ✓ | ✓ |
| `nexus-mail` (w tym desktop Tauri od zera, release) | ✓ | ✓ | ✓ (98,71% linii, 95,28% gałęzi) |
| `nexus-mail-infra` (`make check`) | — | — | ✓ (wymaga dostępu do Dockera: grupa `docker` lub `sg docker`) |
