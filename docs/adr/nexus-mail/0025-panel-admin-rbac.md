<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-mail/0025-panel-admin-rbac.md -->
<!-- Responsibility:   Documents 0025-panel-admin-rbac.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# ADR-0025: Panel administratora — role portalu i wykonywanie operacji

- Status: przyjęta; konta, organizacje i właściciele platformy według ADR-0031
- Data: 2026-09-30
- Faza: panel administratora

## Kontekst

Panel ma obsłużyć administratorów organizacji o różnym zakresie (właściciel, administrator, helpdesk,
audytor), a kontrola fazy panelu administratora wymaga testu braku eskalacji uprawnień. Nexus Accounts zna tylko platformową rolę
`admin`, która daje zakresy `accounts:admin` i `mail:admin` bez podziału na organizacje. Płaszczyzna
sterowania i API administracyjne Accounts nie wiedzą nic o rolach portalu.

## Decyzja

1. **Role portalu w `admin-api`** — tabela `portal_roles (subject, organization_id, role)` w bazie
   `admin-api`; `organization_id = NULL` oznacza operatora platformy. Użytkownik z rolą `admin` w Accounts
   jest przy pierwszym logowaniu właścicielem platformy (`owner`, bez organizacji), żeby dało się zacząć.
2. **Decyzja przed wykonaniem** — każda trasa `admin-api` ma przypisaną operację z macierzy
   `@nexus-mail/rbac` i ustala organizację celu (z danych celu, nie z parametru klienta). `authorize`
   zwraca odmowę, zanim cokolwiek trafi do płaszczyzny sterowania lub Accounts.
3. **Wykonanie poświadczeniami usługi** — `admin-api` woła płaszczyznę sterowania i Accounts tokenem
   klienta usługowego `nexus-admin-service` (`client_credentials`, zakresy `mail:admin` i `accounts:admin`).
   Przeglądarka nigdy nie dostaje tych tokenów; portal ma własną sesję BFF (ADR-0021) z klientem `nexus-admin`.
4. **Nadawanie ról** — tylko `authorizeGrant`: z `admins.manage`, nie powyżej własnej roli, nigdy sobie.
5. **Podział repozytoriów** — `nexus-mail-admin` zawiera `packages/rbac` i `apps/admin-api`; interfejs portalu
   to `aplikacja/apps/admin` (Next.js, 13102) w monorepo klientów, bo korzysta z `@nexus-mail/bff`,
   design systemu, i18n i komponentów Account Center (kreator DNS) przez `workspace:*`. Jego BFF trzyma
   sesję (klient `nexus-admin`, zasób `urn:nexus:admin`) i woła `admin-api` tokenem z sesji.
6. **Audyt** — każda operacja portalu (dozwolona i odmówiona) trafia do audytu z aktorem, rolą, operacją,
   organizacją celu i wynikiem, bez danych osobowych celu poza identyfikatorem.

## Konsekwencje

- Test eskalacji obejmuje macierz (każda para rola/operacja), granicę organizacji i nadawanie ról, a E2E
  sprawdza odmowę na żywym API.
- Usługowy klient z szerokimi zakresami jest krytyczny — sekret tylko w zmiennej środowiskowej `admin-api`,
  rotowany; płaszczyzna sterowania i Accounts logują jego użycie.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
