# Dokumentacja nexus-mail-admin

- Decyzja: ADR-0025 (`dokumentacja/adr/0025-panel-administratora-rbac.md` w repozytorium koordynacji).
- API: `apps/admin-api/openapi.json` (OpenAPI 3.1, zgodność pilnuje `openapi.test.ts`).
- Interfejs portalu: `aplikacja/apps/admin` (BFF Next.js, port 13102).

## Model uprawnień (`packages/rbac`)

Cztery role w organizacji — `owner`, `admin`, `helpdesk`, `auditor` — i rola platformy (organizacja
`null`). Macierz 4 × 23 operacje jest w `packages/rbac/src/rbac.ts`; testy sprawdzają każdą parę.
Zasady, których pilnuje `admin-api`:

1. Organizację celu bierze się z danych celu (domena, domena skrzynki), nigdy z parametru żądania.
2. Nie można nadać roli wyższej niż własna ani zmienić własnej roli.
3. Każda operacja — dozwolona, odrzucona i nieudana — trafia do audytu (bez danych osobowych).
4. Operacje na płaszczyźnie sterowania wykonuje token usługi, po sprawdzeniu roli; o konta pyta się
   Nexus Home kluczem aplikacji (ADR-0031).
