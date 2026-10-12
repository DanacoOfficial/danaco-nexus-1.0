# nexus-mail

Monorepo klientów Nexus Mail (pnpm workspaces, TypeScript strict).

| Katalog                   | Zawartość                                                                                                                                                         |
| ------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `packages/brand`          | znak Nexus Mail: pięć kierunków do wyboru przez właściciela, generator zasobów dla wskazanego kierunku (ikony platform, BIMI, stopka)                             |
| `packages/design-system`  | tokeny W3C (DTCG) → CSS / TS / React Native, motywy Light, Dark, AMOLED, Midnight, test kontrastu WCAG 2.2 AA, komponenty web i React Native, Storybook           |
| `packages/i18n`           | teksty pl i en, odmiana przez liczebnik, formatowanie dat i liczb, etykiety komponentów                                                                           |
| `packages/jmap-client`    | klient JMAP: poczta, kalendarze, kontakty, notatki, push (EventSource), Web Push                                                                                  |
| `packages/domain`         | model domenowy: adresy, odpowiedzi, wyszukiwanie z operatorami, reguły Sieve, HTML wiadomości                                                                     |
| `packages/sync`           | replika IndexedDB z kolejką zmian offline                                                                                                                         |
| `packages/bff`            | wspólny BFF aplikacji Next.js: logowanie kontem Nexus Home (OIDC z PKCE), token serwera poczty z płaszczyzny sterowania, sesje AES-256-GCM w Valkey, ochrona CSRF |
| `apps/web`                | webmail (Next.js, port 13100) z asystentem Nexus                                                                                                                  |
| `apps/account-center`     | Account Center (13101): skrzynki, aliasy, grupy, domeny; bezpieczeństwo konta w panelu Nexus Home                                                                 |
| `apps/admin`              | portal administratora (13102) nad `admin-api`                                                                                                                     |
| `apps/desktop`            | aplikacja desktop (Tauri 2)                                                                                                                                       |
| `apps/mobile`             | aplikacja mobilna (Expo)                                                                                                                                          |
| `tests/e2e`, `tests/perf` | Playwright: E2E na żywym stosie, pomiary wydajności                                                                                                               |

Funkcje, których działanie zależy od serwera i nie było sprawdzone na działającym serwerze (przesył fragmentami `Blob/upload`,
potwierdzenie odczytu `MDN/send`, `Principal/*`, `CalendarEvent/changes`, folder `Notes`, `PushSubscription`), są w
README klientów oznaczone jako „niepotwierdzone uruchomieniem”; zestawienie z miejscami w kodzie jest w
`packages/client-core/README.md`.

## Polecenia

```bash
. ../env.sh
pnpm install
pnpm build                     # pakiety i aplikacje
pnpm lint && pnpm typecheck && pnpm format:check
pnpm test:cov                  # próg 95% linii i gałęzi
python3 packages/brand/scripts/build-logos.py   # SVG logo aktywnego kierunku (--direction ID dla innego)
python3 packages/brand/scripts/build-assets.py  # komplet zasobów do packages/brand/dist/<kierunek> (wymaga rsvg-convert)
```

E2E i pomiary (stos serwera uruchomiony: `../serwer/scripts/dev-stack.sh up`):

```bash
tests/e2e/stack.sh up          # Nexus Home, płaszczyzna sterowania, asystent, admin-api, aplikacje (dowód: tests/e2e/stack.sh:1-6)
pnpm test:e2e                  # scenariusze w tests/e2e, w tym scenariusz końcowy final.spec.ts
pnpm test:perf                 # skrzynka 10 000 wiadomości (tests/perf)
tests/e2e/stack.sh down
```

E2E logowania kontem Nexus Home bez serwera poczty (lokalny Home z checkoutu `nexus-home` z `.venv`, usługi na bazach w pamięci,
dubler JMAP, dane w `$TMPDIR` usuwane po przebiegu; usługi i aplikacje budowane przed każdym przebiegiem):

```bash
NEXUS_HOME_KOD=<katalog nexus-home> tests/e2e/logowanie-home/uruchom.sh
```

Obrazy kontenerów aplikacji web: `docker build --build-arg APP=web|account-center|admin .`
(opis wdrożenia: `dokumentacja/deployment.md` w repozytorium koordynacji).
