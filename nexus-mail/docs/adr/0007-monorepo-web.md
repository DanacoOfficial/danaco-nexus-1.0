# ADR-0007. Webmail i portale: Next.js w monorepo pnpm

| | |
|---|---|
| **Status** | przyjęta |
| **Data** | 2026-09-29 |

## Rozważone warianty

| Kryterium | Next.js (App Router) + pnpm workspaces | Vite SPA + pnpm | Nx |
|---|---|---|---|
| CSP z nonce, nagłówki bezpieczeństwa | middleware per żądanie | statyczne, nonce niemożliwy | zależnie od aplikacji |
| Account Center (SSR, SEO rejestracji) | tak | nie | — |
| Export do desktop/mobile | `output: export` dla Tauri | tak | — |
| Złożoność narzędzi | średnia | niska | wysoka (własny DSL) |

## Decyzja

Next.js dla `apps/web`, `apps/account-center` i `nexus-mail-admin/apps/web`; pnpm workspaces
bez dodatkowego orkiestratora (`pnpm -r`). Tailwind CSS 4 z tokenami z `packages/design-system`.
Aplikacja desktop osadza statyczny eksport `apps/web` (`next build` z `output: 'export'` w profilu
desktop) — jeden kod interfejsu.

## Konsekwencje

Widoki webmaila nie używają funkcji serwerowych Next.js (Server Actions) — całość danych idzie przez
JMAP z przeglądarki, dzięki czemu eksport statyczny dla Tauri działa bez zmian.
