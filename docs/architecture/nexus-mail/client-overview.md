<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/architecture/nexus-mail/client-overview.md -->
<!-- Responsibility:   Documents client-overview.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# nexus-mail — aplikacje klienckie

## Cel

Monorepo klientów Nexus Mail (pnpm workspaces, TypeScript w trybie ścisłym): webmail, aplikacja desktopowa, aplikacja mobilna, Account Center, portal administratora oraz pakiety wspólne. Konto użytkownika powstaje w Nexus Home; adres konta `…@nexus.mail.pl` jest jednocześnie skrzynką. Z aplikacji prowadzi do rejestracji w Home przycisk „Utwórz konto Nexus”; aplikacje nie zakładają skrzynek i nie pokazują limitów wysyłania, odbioru ani miejsca (ADR-0108 i ADR-0109). Znak Nexus Mail („Wysyłka” w palecie „Głębia”) pochodzi z zatwierdzonego zestawu `packages/brand/assets/dispatch-depth/`.

## Kto korzysta

- zespół Nexus Mail (programiści i agenci) oraz kontrola wydań Nexus Mail;
- osoby używające Nexus Mail jako odbiorcy gotowych aplikacji (webmail, desktop, telefon).

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `packages/` | pakiety wspólne; opis w packages/README.md | zespół (git) | tak |
| `packages/brand` | znak Nexus Mail: pięć kierunków do wyboru przez właściciela, generator zasobów dla wskazanego kierunku (ikony platform, BIMI, stopka) | zespół (git) | tak |
| `packages/design-system` | tokeny W3C (DTCG) prowadzi do CSS, TS i React Native, motywy jasny, ciemny, AMOLED i północ, test kontrastu WCAG 2.2 AA, komponenty web i React Native, Storybook | zespół (git) | tak |
| `packages/i18n` | teksty pl i en, odmiana przez liczebnik, formatowanie dat i liczb, etykiety komponentów | zespół (git) | tak |
| `packages/jmap-client` | klient JMAP: poczta, kalendarze, kontakty, notatki, powiadomienia | zespół (git) | tak |
| `packages/domain` | model domenowy: adresy, odpowiedzi, wyszukiwanie z operatorami, reguły Sieve, HTML wiadomości, kalendarz, adres rejestracji Home | zespół (git) | tak |
| `packages/sync` | kopia lokalna i kolejka zmian bez połączenia | zespół (git) | tak |
| `packages/client-core` | logika wspólna desktopu i aplikacji mobilnej | zespół (git) | tak |
| `packages/bff` | wspólny serwer aplikacji Next.js: logowanie kontem Nexus Home (OIDC z PKCE), token serwera poczty z płaszczyzny sterowania, sesje AES-256-GCM w Valkey, ochrona CSRF | zespół (git) | tak |
| `apps/` | aplikacje; opis w apps/README.md | zespół (git) | tak |
| `apps/web` | webmail (Next.js, port 13100) z asystentem Nexus | zespół (git) | tak |
| `apps/account-center` | Account Center (13101): widok skrzynki, aliasy, grupy, domeny własne; nie zakłada skrzynek; bezpieczeństwo konta w panelu Nexus Home | zespół (git) | tak |
| `apps/admin` | portal administratora (13102) nad `admin-api` | zespół (git) | tak |
| `apps/desktop` | aplikacja desktopowa (Tauri 2) | zespół (git) | tak |
| `apps/mobile` | aplikacja mobilna (Expo) | zespół (git) | tak |
| `tests/` | Playwright: E2E na żywym stosie, pomiary wydajności; test integracyjny; opis w [tests/README.md](../../../tests/nexus-mail-client/README.md) | zespół (git) | tak |
| `docs/architecture/nexus/` | odsyłacze do dokumentacji; opis w docs/architecture/nexus/README.md | zespół (git) | tak |
| `package.json`, `pnpm-workspace.yaml`, `pnpm-lock.yaml` | polecenia i zależności monorepo | zespół (git) | tak |
| `tsconfig.base.json`, `tsconfig.json` | ustawienia TypeScript | zespół (git) | tak |
| `eslint.config.mjs`, `.prettierrc.json`, `.prettierignore`, `.editorconfig` | reguły kodu i formatowania | zespół (git) | tak |
| `vitest.config.ts` | testy jednostkowe i integracyjny | zespół (git) | tak |
| `playwright.config.ts`, `playwright.perf.config.ts` | testy E2E i pomiary wydajności | zespół (git) | tak |
| `Dockerfile`, `.dockerignore` | obraz kontenera aplikacji web, Account Center i portalu | zespół (git) | tak |
| `release-please-config.json`, `.release-please-manifest.json`, `CHANGELOG.md` | wersje i dziennik zmian | zespół (git) | tak |
| `.gitignore`, `.gitleaksignore` | wyłączenia z gita i ze skanu sekretów | zespół (git) | tak |
| `LICENSE` | warunki korzystania | zespół (git) | tak |
| `node_modules/`, `.run/` | zależności i wyniki uruchomień | `pnpm`, `stack.sh` | nie, nie wchodzą do gita |

Funkcje, których działania nie potwierdzono na działającym serwerze (przesył fragmentami `Blob/upload`, potwierdzenie odczytu `MDN/send`, `Principal/*`, `CalendarEvent/changes`, folder `Notes`, `PushSubscription`), są w README klientów oznaczone jako „niepotwierdzone uruchomieniem”. Zestawienie z miejscami w kodzie jest w [packages/client-core/README.md](../../../packages/nexus-mail-client-core/README.md).

## Polecenia

```bash
. ../env.sh
pnpm install
pnpm build                     # pakiety i aplikacje
pnpm -r --filter './packages/*' run build   # typecheck aplikacji czyta typy z dist pakietów: na świeżym drzewie najpierw ta budowa
pnpm lint && pnpm typecheck && pnpm format:check
pnpm test:cov                  # próg 95% linii i gałęzi
python3 packages/brand/scripts/build-logos.py   # SVG logo aktywnego kierunku (--direction ID dla innego)
python3 packages/brand/scripts/build-assets.py  # komplet zasobów do packages/brand/dist/<kierunek> (wymaga rsvg-convert)
```

Scenariusze E2E i pomiary (stos serwera uruchomiony: `../../../tools/nexus-mail-server/dev-stack.sh up`; wykaz scenariuszy: [tests/e2e/README.md](../../../tests/nexus-mail-client/e2e/README.md)):

```bash
tests/e2e/stack.sh up          # Nexus Home, płaszczyzna sterowania, asystent, admin-api, aplikacje
pnpm test:e2e                  # scenariusze w tests/e2e, w tym rejestracja w Home i scenariusz końcowy final.spec.ts
pnpm test:perf                 # skrzynka 10 000 wiadomości (tests/perf)
tests/e2e/stack.sh down
```

E2E logowania kontem Nexus Home bez serwera poczty (lokalny Home z checkoutu `nexus-home` z `.venv`, usługi na bazach w pamięci, dubler JMAP, dane w `$TMPDIR` usuwane po przebiegu; usługi i aplikacje budowane przed każdym przebiegiem):

```bash
DANACO_NEXUS_1_HOME_CODE=<katalog nexus-home> tests/e2e/login-home/run.sh
```

Obrazy kontenerów aplikacji web: `docker build --build-arg APP=web|account-center|admin .` (opis wdrożenia: `docs/architecture/nexus/deployment.md` w repozytorium koordynacji). Wydania przechodzą przez lokalną kontrolę skryptów wydań (ADR-0038); nie ma GitHub Actions.

## Sprzątanie

Zmiany wyłącznie commitem w tym repozytorium. Zbędny plik usuwa się poleceniem `git rm` razem z wpisem w wykazie. Plików roboczych, kopii i wyników uruchomień (`.run/`, raporty Playwright, `dist/`, `.next/`) tu się nie zostawia.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
