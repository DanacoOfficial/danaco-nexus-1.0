# Nexus Mail — panel administratora

Decyzje: ADR-0025 w repozytorium koordynacji (role portalu, RBAC przed wykonaniem, klient usługowy, audyt).

| Katalog          | Zawartość                                                                                                                                                                                                                                                   |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `packages/rbac`  | macierz ról (`owner`, `admin`, `helpdesk`, `auditor`) × operacji portalu, granica organizacji, nadawanie ról bez eskalacji                                                                                                                                  |
| `apps/admin-api` | API portalu (NestJS, 127.0.0.1:13004): tokeny Nexus Home klienta `nexus-mail-admin` (odbiorca `nexus-mail`, zakres `nexus.mail`), role i audyt w PostgreSQL, operacje w płaszczyźnie sterowania tokenem usługi, profile kont z Nexus Home kluczem aplikacji |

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
