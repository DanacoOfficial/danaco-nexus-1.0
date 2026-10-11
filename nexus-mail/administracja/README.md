# Nexus Mail — panel administratora

Decyzje: ADR-0025 w repozytorium koordynacji (role portalu, RBAC przed wykonaniem, klient usługowy, audyt).

| Katalog          | Zawartość                                                                                                                                                                                                                                                   |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `packages/rbac`  | macierz ról (`owner`, `admin`, `helpdesk`, `auditor`) × operacji portalu, granica organizacji, nadawanie ról bez eskalacji                                                                                                                                  |
| `apps/admin-api` | API portalu (NestJS, 127.0.0.1:13004): tokeny Nexus Home klienta `nexus-mail-admin` (odbiorca `nexus-mail`, zakres `nexus.mail`), role i audyt w PostgreSQL, operacje w płaszczyźnie sterowania tokenem usługi, profile kont z Nexus Home kluczem aplikacji |

## Operacje i trasy

Macierz ma 23 operacje: `users.read`, `users.lock`, `domains.read`, `domains.write`, `mailboxes.read`, `mailboxes.write`, `aliases.write`,
`groups.write`, `shared.write`, `quotas.write`, `quarantine.read`, `quarantine.release`, `quarantine.write`, `policies.read`, `policies.write`,
`legal-hold.write`, `trace.read`, `audit.read`, `monitoring.read`, `admins.manage`, `queue.read`, `queue.write`, `reports.read`
(dokładna lista i role: `packages/rbac/src/rbac.ts`). Operacje `users.write` i `users.reset-mfa` usunięto: konta i MFA należą do Nexus Home.

Trasy portalu poza organizacjami i użytkownikami: domeny (`dns`, `verify`, rotacja DKIM, usunięcie), raporty DMARC i TLS-RPT domeny, tworzenie i usuwanie
skrzynek, `GET /v1/platform/monitoring`, `/platform/audit`, `/platform/queue` (z `DELETE /platform/queue/{id}`) i `/platform/admins` (role platformy).
Kontrakt: `apps/admin-api/openapi.json`.

## Zasady

- Każda operacja ma przypisaną operację z macierzy; organizacja celu pochodzi z danych celu (np. organizacja
  domeny skrzynki), nie ze ścieżki żądania.
- Odmowa zapada przed wywołaniem płaszczyzny sterowania i trafia do audytu razem z powodem.
- Konta to konta Nexus Home: ich zasady logowania (MFA, hasło) i blokada należą do Home, portal pokazuje
  ich stan (`active`, `disabled`, `deleted`) i wstrzymuje wysyłkę ze skrzynek. Użytkownicy organizacji
  to właściciele skrzynek w jej domenach (ADR-0031).
- Organizacje prowadzi płaszczyzna sterowania; zakłada je właściciel platformy (`POST /v1/organizations`).
- Rolę nadaje tylko `owner` (`admins.manage`), nigdy powyżej własnej i nigdy sobie; odebranie roli podlega
  tym samym zasadom.

## Konfiguracja `admin-api`

| Zmienna                                    | Znaczenie                                                                |
| ------------------------------------------ | ------------------------------------------------------------------------ |
| `DATABASE_URL`                             | PostgreSQL (role portalu, audyt)                                         |
| `HOME_ISSUER`                              | wystawca Nexus Home (JWKS tokenów portalu)                               |
| `HOME_AUDIENCE`, `HOME_CLIENTS`            | `nexus-mail` i klienci portalu (`nexus-mail-admin`)                      |
| `HOME_APP_KEY`                             | klucz aplikacji Nexus Mail w Home (`nxa_…`)                              |
| `PLATFORM_OWNERS`                          | `sub` kont Home, które przy logowaniu dostają rolę właściciela platformy |
| `CONTROL_PLANE_URL`, `CONTROL_PLANE_TOKEN` | płaszczyzna sterowania i jeden z jej `SERVICE_TOKENS`                    |

## Polecenia

Na `danaco-nexus` najpierw `. env.sh` z katalogu obszaru roboczego.

```bash
pnpm install
pnpm test:cov              # testy jednostkowe z progiem 95% (RBAC: każda para rola/operacja)
pnpm lint && pnpm typecheck
pnpm build
```
