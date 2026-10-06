# Nexus Mail — zasady obszaru roboczego

Pełne zlecenie właściciela: `docs/zlecenie.md` (źródło wymagań i Definicji Ukończenia).

Obszar roboczy: `/danaco-projects/danaco-nexus-1.0/nexus-mail/kod` (repozytorium git koordynacji) z sześcioma
składnikami w podkatalogach (jedno repozytorium). Po wznowieniu pracy najpierw czytaj ten plik
i `PROGRESS.md`.

## Składniki

| Katalog | Zawartość | Technologia |
|---|---|---|
| `aplikacja/` | monorepo klientów: `apps/web`, `apps/desktop`, `apps/mobile`, `apps/account-center`, `apps/admin` (interfejs portalu administratora, ADR-0025); `packages/jmap-client`, `packages/domain`, `packages/sync`, `packages/design-system`, `packages/brand`, `packages/bff`; teksty i18n w `src/i18n` każdej aplikacji | pnpm workspaces, TypeScript strict, Next.js, Tauri 2, Expo |
| `serwer/` | konfiguracja Stalwarta 0.16.24 (plan NDJSON, Sieve, antyspam), płaszczyzna sterowania `control-plane` | NestJS |
| `konta/` | dostawca OIDC, konta, MFA, passkeys, urządzenia, provisioning | NestJS, PostgreSQL, Valkey |
| `asystent/` | brama modeli, adaptery dostawców, asystent (`assistant`) | NestJS |
| `administracja/` | API portalu administratora (`apps/admin-api`) i macierz ról (`packages/rbac`) | NestJS, PostgreSQL |
| `infrastruktura/` | Docker Compose, Helm, Terraform, Caddy/Nginx, DNS, monitoring, kopie, DR | |

Pliki koordynacji w katalogu głównym: `CLAUDE.md`, `PROGRESS.md`, `BLOCKERS.md`, `DECISIONS.md`,
`docs/` (badania, architektura, ADR, bezpieczeństwo, wydajność).

## Zasady stałe

1. Host `danaco-nexus` jest produkcyjny. **Nie dotykać**: `/danaco/uslugi/*`, `/danaco/poczta`,
   jednostek `danaco-*`, Caddy, PostgreSQL 5433, Valkey Nexusa, portów 25/465/587/993/80/443.
   Stos deweloperski słucha wyłącznie na `127.0.0.1`, na portach z tabeli niżej.
2. Przed każdą budową: `. /etc/profile.d/51-danaco-cache.sh` (dom jest zamknięty do zapisu).
3. Długie operacje: `nohup <polecenie> > logs/<nazwa>.log 2>&1 &` w katalogu obszaru roboczego.
4. Docker: `/usr/bin/sg docker -c '…'` albo `sudo docker …` (bieżąca sesja nie ma jeszcze grupy `docker`).
   Dane Dockera na `/danaco/cache/docker` i `/danaco/cache/containerd`; porty publikowane domyślnie na 127.0.0.1.
5. Commity: Conventional Commits, autor `Danaco <support@danaco-core.pl>`, stopka
   `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
6. Identyfikatory w kodzie po angielsku; dokumentacja po polsku. Asystent AI w kodzie: `assistant`
   (nazwa marketingowa „Copilot” tylko w tekstach UI i dokumentach — ADR-0012).
7. Bez `TODO`/`FIXME`, bez atrap w kodzie produkcyjnym; test doubles tylko w testach.
8. Pokrycie ≥ 95% linii i gałęzi kodu własnego, egzekwowane w konfiguracji testów i w CI.
9. Błędy API: RFC 9457 Problem Details; logi JSON bez treści wiadomości i danych osobowych.
10. Konfiguracja przez zmienne środowiskowe walidowane schematem (zod) przy starcie.

## Porty stosu deweloperskiego (127.0.0.1)

| Usługa | Port |
|---|---|
| Stalwart SMTP (MX) | 12525 |
| Stalwart submission STARTTLS / implicit TLS | 12587 / 12465 |
| Stalwart IMAP / IMAPS | 12143 / 12993 |
| Stalwart POP3 / POP3S | 12110 / 12995 |
| Stalwart ManageSieve | 14190 |
| Stalwart HTTPS (JMAP, CalDAV, CardDAV, WebDAV) | 12443 |
| Stalwart HTTP (zarządzanie, JMAP bez TLS dla testów) | 12080 |
| PostgreSQL projektu (kontener `nexus-mail-postgres`, baza `accounts`) | 15432 |
| Valkey projektu (kontener `nexus-mail-valkey`) | 16379 |
| clamd (TCP) | 13310 |
| nexus-mail-accounts API | 13001 |
| nexus-mail-server control-plane API | 13002 |
| nexus-mail-copilot API | 13003 |
| nexus-mail-admin API | 13004 |
| webmail (Next.js) | 13100 |
| account-center (Next.js) | 13101 |
| admin (Next.js) | 13102 |
| Ollama | 11434 |

## Polecenia

Maszyna od zera: `docs/instalacja-od-zera.md`. Uzupełniane per repozytorium wraz z postępem (sekcja „Polecenia” w README każdego repozytorium
jest źródłem; tu skrót).

| Repozytorium | Instalacja | Testy | Budowa |
|---|---|---|---|
| wszystkie Node (najpierw `. env.sh`) | `pnpm install` | `pnpm test` (z pokryciem: `pnpm test:cov`) | `pnpm build` |
| `serwer` | `pnpm install` | `pnpm test:cov`; stos: `scripts/dev-stack.sh up`, potem `pnpm test:integration` | `pnpm build` |
| `konta` | `pnpm install` | `TEST_DATABASE_URL=$(cat .run/test-database-url) TEST_VALKEY_URL=redis://127.0.0.1:16379 pnpm test:cov` (kontenery `nexus-mail-postgres`, `nexus-mail-valkey`; bez zmiennych — Testcontainers przez `/usr/bin/sg docker`) | `pnpm build` |
| `aplikacja` (klienci) | `pnpm install` | `pnpm test:cov` | `pnpm build`; logo i ikony: `python3 packages/brand/scripts/build-logos.py`, `build-assets.py` |
| `aplikacja` E2E | `pnpm install` | stos serwera `up`, potem `tests/e2e/stack.sh up` (Accounts 13001, webmail 13100), `pnpm test:e2e`; `stack.sh up` ponownie stosuje plan i ustawia katalog OIDC jako domyślny w Stalwarcie (wtedy Basic administratora nie działa — `dev-stack.sh up` i testy integracyjne serwera dopiero po `tests/e2e/stack.sh down`; plan dev ma katalog OIDC dla `example.edu`, więc przeładowanie ustawień Stalwarta wymaga działającego Accounts na 13001 — uruchom je osobno, inaczej `control-plane.test.ts` i `oidc-directory.test.ts` kończą się timeoutem) | — |
| `infrastruktura` | — | `make check` | `docker compose up -d` |
