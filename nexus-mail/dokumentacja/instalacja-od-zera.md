# Instalacja od zera

Kroki dla czystej maszyny deweloperskiej (Linux x86_64). Repozytorium `nexus-mail` ma katalogi `aplikacja/`, `serwer/`,
`administracja/`, `asystent/` i `infrastruktura/`; polecenia wydawane są w katalogu danej części.

## Wymagania

| Narzędzie | Wersja | Do czego |
|---|---|---|
| Node.js | ≥ 24 | wszystkie części TypeScript |
| pnpm | 12.4.2 (`corepack enable`) | instalacja i skrypty |
| Docker Engine + Compose v2 | aktualne | stos deweloperski, Testcontainers, wdrożenie Compose |
| GNU make, shellcheck | aktualne | `infrastruktura` (`make check`) |
| Python 3 | aktualne | skrypt scenariusza poczty (`scenariusz_poczty.py`) |
| Nexus Home z `.venv` zaplecza | wydanie z repozytorium `nexus-home` | stos E2E i logowanie (`NEXUS_HOME_KOD`) |
| Rust (stable) + zależności Tauri 2 | tylko desktop | `aplikacja/apps/desktop` |
| JDK 21, Android SDK | tylko mobile | `aplikacja/apps/mobile` |

## Kolejność

```bash
cd serwer && pnpm install --frozen-lockfile && pnpm build && pnpm test:cov
scripts/dev-stack.sh up          # Stalwart, DNS i odbiornik poczty na 127.0.0.1
pnpm test:integration
```

To samo (`pnpm install --frozen-lockfile`, `pnpm build`, `pnpm test:cov`) w `asystent`, `administracja` i `aplikacja`. Konta użytkowników
istnieją wyłącznie w Nexus Home; żadna część nie ma własnego rejestru kont.

```bash
cd infrastruktura && make check                    # walidacja Compose, skrypty, reguły alertów
make images && make secrets
cp compose/.env.example compose/.env               # domena i adresy
docker compose -f compose/compose.yaml up -d --wait
```

Pełna bramka lokalna wydania (testy z progiem pokrycia, `make check`, testy integracyjne, dym Compose): `infrastruktura/deploy/wydania/aplikacja.sh`
wywoływany przez `zbuduj.sh nexus-mail`. E2E klientów: `dokumentacja/testy-e2e.md`. Wdrożenie produkcyjne i DNS: `dokumentacja/deployment.md`.
