<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
# Nexus Mail — zasady obszaru roboczego

Pełne zlecenie właściciela: `dokumentacja/zlecenie.md` (źródło wymagań i Definicji Ukończenia).

Obszar roboczy: `/danaco-nexus/danaco-projects/danaco-nexus-1.0/repositories/danaco-nexus-1.0/internal-repositories/nexus-mail` (repozytorium wewnętrzne; katalog `nexus-mail/` monorepo to jego eksport) z pięcioma
składnikami w podkatalogach (jedno repozytorium). Po wznowieniu pracy najpierw czytaj ten plik.

## Składniki

| Katalog | Zawartość | Technologia |
|---|---|---|
| `aplikacja/` | monorepo klientów: `apps/web`, `apps/desktop`, `apps/mobile`, `apps/account-center`, `apps/admin` (interfejs portalu administratora, ADR-0025); `packages/jmap-client`, `packages/domain`, `packages/sync`, `packages/design-system`, `packages/brand`, `packages/bff`; teksty i18n w `src/i18n` każdej aplikacji | pnpm workspaces, TypeScript strict, Next.js, Tauri 2, Expo |
| `serwer/` | konfiguracja Stalwarta 0.16.24 (plan NDJSON, Sieve, antyspam), płaszczyzna sterowania `control-plane` (także wystawca tokenów serwera poczty, ADR-0031) | NestJS |
| `asystent/` | asystent (`assistant`): cienkie proxy do asystenta Nexusa (token Home), prompty, filtr akcji, korpusy prompt injection (ADR-0073) | NestJS |
| `administracja/` | API portalu administratora (`apps/admin-api`) i macierz ról (`packages/rbac`) | NestJS, PostgreSQL |
| `infrastruktura/` | Docker Compose, stos etapów na danaco-nexus (`deploy/stos`), haki wydań i kontrola lokalna (`deploy/wydania`), Caddy, monitoring, skrypty konserwacyjne; bez Helm, Terraform i kopii zapasowych (ADR-0034) | Docker Compose, bash |

Konta są wyłącznie w Nexus Home (ADR-0031, umowa `repozytorium/umowy/konta`): aplikacje logują klientami OIDC
Home, tożsamością jest `sub` konta Home, token serwera poczty wydaje płaszczyzna sterowania.

Repozytorium główne `repositories/danaco-nexus-1.0` trzyma kopię drzewa `main` w podkatalogu `nexus-mail`. Aktualizuje ją wyłącznie
`tools/sync-wewnetrzne/sync-wewnetrzne eksportuj nexus-mail` (jednokierunkowo); nie edytuje się jej ręcznie i nie robi tam commitów. Wydania: `repozytorium/wydania`
z konfiguracją `nexus-mail.conf` i hakami `infrastruktura/deploy/wydania/aplikacja.sh`.

Pliki koordynacji w katalogu głównym: `CLAUDE.md`, `DECYZJE.md`,
`dokumentacja/` (badania, architektura, ADR, bezpieczeństwo, wydajność).

## Zasady stałe

1. Host `danaco-nexus` jest produkcyjny. **Nie dotykać**: `/danaco-nexus/danaco-services/*`, `/danaco-nexus/danaco-mail/server`,
   jednostek `danaco-*`, Caddy, PostgreSQL 5433, Valkey Nexusa, portów 25/465/587/993/80/443.
   Stos deweloperski słucha wyłącznie na `127.0.0.1`, na portach z tabeli niżej.
2. Przed każdą budową: `. /etc/profile.d/51-danaco-cache.sh` (dom jest zamknięty do zapisu).
3. Długie operacje: `nohup <polecenie> > logs/<nazwa>.log 2>&1 &` w katalogu obszaru roboczego.
4. Docker: konto `danaco-official` należy do grupy `docker`.
   Dane Dockera na `/danaco-nexus/danaco-cache/docker` i `/danaco-nexus/danaco-cache/containerd`; porty publikowane domyślnie na 127.0.0.1.
5. Commity: Conventional Commits, stopka
   `Co-Authored-By: Danaco Agent in Danaco Code CLI [danaco-agent-5-0] <support@danaco-group.pl>`.
6. Identyfikatory w kodzie po angielsku; dokumentacja po polsku. Asystent AI w kodzie: `assistant`
   (w interfejsie asystent nazywa się „Nexus” — ADR-0012, ADR-0073).
7. Bez `TODO`/`FIXME`, bez atrap w kodzie produkcyjnym; test doubles tylko w testach.
8. Pokrycie ≥ 95% linii i gałęzi kodu własnego, egzekwowane w konfiguracji testów i w kontroli lokalnej wydania (nie ma CI, ADR-0038).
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
| PostgreSQL projektu (kontener `nexus-mail-postgres`) | 15432 |
| Valkey projektu (kontener `nexus-mail-valkey`) | 16379 |
| clamd (TCP) | 13310 |
| nexus-mail-server control-plane API | 13002 |
| nexus-mail-assistant API | 13003 |
| nexus-mail-admin API | 13004 |
| webmail (Next.js) | 13100 |
| account-center (Next.js) | 13101 |
| admin (Next.js) | 13102 |

## Polecenia

Maszyna od zera: `dokumentacja/instalacja-od-zera.md`. Uzupełniane per repozytorium wraz z postępem (sekcja „Polecenia” w README każdego repozytorium
jest źródłem; tu skrót).

| Repozytorium | Instalacja | Testy | Budowa |
|---|---|---|---|
| wszystkie Node (najpierw `. env.sh`) | `pnpm install` | `pnpm test` (z pokryciem: `pnpm test:cov`) | `pnpm build` |
| `serwer` | `pnpm install` | `pnpm test:cov`; stos: `scripts/dev-stack.sh up`, potem `pnpm test:integration` | `pnpm build` |
| `aplikacja` (klienci) | `pnpm install` | `pnpm test:cov` | `pnpm build`; logo i ikony: `python3 packages/brand/scripts/build-logos.py`, `build-assets.py` |
| `aplikacja` E2E | `pnpm install` | stos serwera `up`, potem `NEXUS_HOME_KOD=<checkout nexus-home> tests/e2e/stack.sh up` (Home 13200, serwer Caddy `poczta.localhost:13110`, webmail 13100), `pnpm test:e2e`, na końcu `tests/e2e/stack.sh down`; `stack.sh up` uruchamia płaszczyznę sterowania (wystawcę tokenów poczty) przed ponownym nałożeniem planu i ustawia katalog OIDC jako domyślny w Stalwarcie (wtedy Basic administratora nie działa — `dev-stack.sh up` i testy integracyjne serwera dopiero po `stack.sh down`; plan dev ma katalog OIDC dla `example.edu`, więc przeładowanie ustawień Stalwarta wymaga odpowiadającej płaszczyzny sterowania na 13002, inaczej `control-plane.test.ts` i `oidc-directory.test.ts` kończą się timeoutem) | — |
| `infrastruktura` | — | `make check`; pełna kontrola: `deploy/wydania/aplikacja.sh` | `docker compose up -d` |
