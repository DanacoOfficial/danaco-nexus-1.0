---
status: superseded by ADR-0043 (2026-10-11)
date: 2026-09-30
decision-makers: Nexus One Engineering
---

# ADR-0022. Wspólny `@nexus/service-kit` dla usług w osobnych repozytoriach

## Kontekst i problem

Nexus Account, Nexus Cloud i Nexus Copilot to osobne repozytoria (rozdz. 5 zlecenia), a wszystkie
potrzebują tej samej podstawy: walidacji konfiguracji, błędów RFC 9457, logów pino, OpenTelemetry,
weryfikacji tokenów JWT (JWKS Account), szyfrowania kopertowego, limitów, health i OpenAPI.
Pakiet `@nexus/service-kit` powstał w `sync/packages/service-kit`.

## Rozważane warianty

| Kryterium | A. Kopia w każdym repozytorium | B. Publikacja w rejestrze npm (GitHub Packages) | C. Zależność od źródła repozytorium obok (`link:`) + publikacja w wydaniach |
|---|---|---|---|
| Jedna implementacja bezpieczeństwa (JWT, szyfrowanie) | nie — rozjazd kopii | tak | tak |
| Zmiana przekrojowa w jednym PR | nie | nie — wydanie, potem aktualizacja | tak w obszarze roboczym; w CI checkout obu repozytoriów |
| Powtarzalność buildów wydań | tak | tak (wersja z semver) | tak — wydanie usługi przypina wersję pakietu z rejestru |
| Zależność od sieci/rejestru w pracy lokalnej | brak | tak | brak |

## Decyzja

Wariant C, ten sam wzorzec co dla Nexus Design System (`link:../system-projektowy/...`).

- W obszarze roboczym i CI pull requestów usługi zależą od
  `file:../../../sync/packages/service-kit` z `dependenciesMeta.injected: true`
  (warunek eksportu `nexus-source` — kod źródłowy, bez kroku budowania); CI wykonuje checkout
  `nexus-account` obok repozytorium usługi. Framework (`@nestjs/*`, `fastify`, `zod`,
  `reflect-metadata`, `rxjs`) jest zależnością typu peer: wstrzyknięta kopia rozwiązuje go
  z `node_modules` usługi, więc w procesie istnieje jedna kopia NestJS — dwie kopie łamią
  wstrzykiwanie zależności (np. `Reflector`) i kończą start aplikacji. Zależność `link:` nie
  spełnia tego warunku, bo rozwiązuje moduły z katalogu `nexus-account`.
- Pipeline wydań `nexus-account` publikuje `@nexus/service-kit` do GitHub Packages (semver,
  release-please); pipeline wydań Cloud i Copilot podmienia zależność na tę wersję (`pnpm pkg set`),
  więc obraz kontenera powstaje z opublikowanego pakietu, nie z gałęzi.
- Infrastruktura testowa (`@nexus/service-kit/testing`) dostarcza PostgreSQL i Valkey; kontenery
  specyficzne dla usługi (MinIO, ClamAV, Ollama) definiuje repozytorium usługi.

## Konsekwencje

- Dobre: jedna implementacja weryfikacji tokenów, szyfrowania i formatu błędów we wszystkich usługach.
- Dobre: zmiana przekrojowa (np. nowy claim tokenu) jest testowana na wszystkich usługach przed wydaniem.
- Złe: CI usług zależy od dostępności repozytorium `nexus-account` (checkout z tokenem o prawie odczytu).
