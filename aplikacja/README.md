# nexus-mail

Monorepo klientów Nexus Mail (pnpm workspaces, TypeScript strict).

| Katalog                                                                                             | Zawartość                                                                                                     | Stan                             |
| --------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- | -------------------------------- |
| `packages/brand`                                                                                    | Logo Nexus Mail wyprowadzone ze znaku Danaco Nexus (ADR-0013), generator ikon platform, BIMI                  | gotowe                           |
| `packages/design-system`                                                                            | Tokeny W3C (DTCG) → CSS / TS / React Native, motywy Light, Dark, AMOLED, Midnight, test kontrastu WCAG 2.2 AA | tokeny gotowe; komponenty w toku |
| `packages/jmap-client`, `packages/domain`, `packages/sync`, `packages/i18n`, `packages/api-clients` | wspólna logika klientów                                                                                       | planowane (F7)                   |
| `apps/web`, `apps/desktop`, `apps/mobile`, `apps/account-center`                                    | webmail (Next.js), desktop (Tauri 2), mobile (Expo), Account Center                                           | planowane (F6, F7, F11)          |

## Polecenia

```bash
. ../env.sh
pnpm install
pnpm build                     # tokeny i pozostałe pakiety
pnpm lint && pnpm typecheck
pnpm test:cov                  # próg 95% linii i gałęzi
python3 packages/brand/scripts/build-logos.py   # SVG logo z plików źródłowych
python3 packages/brand/scripts/build-assets.py  # ikony platform (wymaga rsvg-convert)
```
