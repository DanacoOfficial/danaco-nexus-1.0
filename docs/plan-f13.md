# Plan fazy F13 — Panel administratora

Źródło wymagań: `docs/zlecenie.md` (F13): użytkownicy, domeny (kreator DNS), skrzynki, aliasy, grupy,
współdzielone, limity, kwarantanna, polityki (MFA, hasła, retencja, legal hold), monitoring, message trace,
audyt, RBAC. Bramka: testy i E2E, test braku eskalacji uprawnień.

## Co już istnieje

- Płaszczyzna sterowania (`nexus-mail-server/apps/control-plane`, 13002): `v1/domains` (weryfikacja DNS,
  DKIM z rotacją), `v1/mailboxes`, aliasy, `v1/domains/:domain/lists`, `v1/audit`, message trace, legal hold,
  organizacje — z uwierzytelnieniem usług (`SERVICE_TOKENS`) i tokenami Accounts z zakresem `mail:admin`.
- Nexus Accounts (13001): `v1/admin` (użytkownicy, blokady, role), MFA wymuszane przez organizację,
  zasób `urn:nexus:accounts` z zakresem `accounts:admin`, zasób `urn:nexus:control-plane` z `mail:admin`.

## Architektura

Repozytorium `nexus-mail-admin`:

1. `apps/admin-api` (NestJS, 13004) — BFF portalu: sesja po stronie serwera jak w webmailu (ADR-0021),
   RBAC (`owner`, `admin`, `helpdesk`, `auditor`) nad operacjami płaszczyzny sterowania i Accounts.
   Każde żądanie przechodzi przez macierz uprawnień (rola × operacja × zakres organizacji); API nigdy nie
   przekazuje dalej operacji, której rola nie ma — test eskalacji sprawdza każdą parę rola/operacja.
2. `apps/admin-web` (Next.js, 13102) — widoki: pulpit (monitoring), użytkownicy, domeny z kreatorem DNS,
   skrzynki i aliasy, grupy, skrzynki współdzielone, polityki, kwarantanna, message trace, audyt.
3. E2E na stosie: administrator organizacji zakłada domenę, skrzynkę i alias; helpdesk nie może zmienić
   polityk; auditor tylko czyta audyt.

## Kolejność

1. Macierz RBAC jako kod (`packages/rbac`) z testem wszystkich par — fundament bramki.
2. `admin-api`: sesja OIDC (klient `nexus-admin`), pośrednik do płaszczyzny sterowania i Accounts z tokenami
   dla ich zasobów, audyt działań administratora.
3. `admin-web`: widoki w kolejności użytkownicy → domeny → skrzynki/aliasy → polityki → trace/audyt.
