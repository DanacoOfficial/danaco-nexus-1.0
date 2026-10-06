# Nexus Mail — panel administratora

Decyzje: ADR-0025 w repozytorium koordynacji (role portalu, RBAC przed wykonaniem, klient usługowy, audyt).

| Katalog          | Zawartość                                                                                                                                                                                             |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `packages/rbac`  | macierz ról (`owner`, `admin`, `helpdesk`, `auditor`) × operacji portalu, granica organizacji, nadawanie ról bez eskalacji                                                                            |
| `apps/admin-api` | API portalu (NestJS, 127.0.0.1:13004): tokeny Nexus Accounts dla `urn:nexus:admin` (zakres `portal`), role i audyt w PostgreSQL, operacje w płaszczyźnie sterowania i Accounts poświadczeniami usługi |

## Zasady

- Każda operacja ma przypisaną operację z macierzy; organizacja celu pochodzi z danych celu (np. organizacja
  użytkownika w Accounts), nie ze ścieżki żądania.
- Odmowa zapada przed wywołaniem płaszczyzny sterowania lub Accounts i trafia do audytu razem z powodem.
- Rolę nadaje tylko `owner` (`admins.manage`), nigdy powyżej własnej i nigdy sobie; odebranie roli podlega
  tym samym zasadom.

## Konfiguracja `admin-api`

| Zmienna                                      | Znaczenie                                               |
| -------------------------------------------- | ------------------------------------------------------- |
| `DATABASE_URL`                               | PostgreSQL (role portalu, audyt)                        |
| `ACCOUNTS_ISSUER`, `ACCOUNTS_URL`            | wydawca OIDC i adres API Nexus Accounts                 |
| `ADMIN_AUDIENCE`                             | odbiorca tokenów portalu (domyślnie `nexus-mail-admin`) |
| `CONTROL_PLANE_URL`, `CONTROL_PLANE_TOKEN`   | płaszczyzna sterowania i jeden z jej `SERVICE_TOKENS`   |
| `SERVICE_CLIENT_ID`, `SERVICE_CLIENT_SECRET` | klient `client_credentials` z zakresem `accounts:admin` |

## Polecenia

Na `danaco-nexus` najpierw `. env.sh` z katalogu obszaru roboczego.

```bash
pnpm install
pnpm test:cov              # testy jednostkowe z progiem 95% (RBAC: każda para rola/operacja)
pnpm lint && pnpm typecheck
pnpm build
```
