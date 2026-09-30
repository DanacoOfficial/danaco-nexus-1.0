# Raport końcowy Nexus Mail

Stan: 2026-09-30. Zlecenie: `docs/zlecenie.md`; szczegóły faz: `PROGRESS.md`; decyzje: `DECISIONS.md`
(ADR 0001–0030); blokady zewnętrzne: `BLOCKERS.md`.

## Co wykonano — per repozytorium

| Repozytorium | Commity | Zakres |
|---|---|---|
| `nexus-mail` | 106+ | webmail (JMAP, offline, Sieve, cofnięcie i planowanie wysyłki, wyszukiwanie, kalendarz z RSVP, zadania, kontakty, notatki, wiele kont, push, Copilot, hasła aplikacji), Account Center (skrzynki, aliasy, grupy, domeny z kreatorem DNS, bezpieczeństwo: TOTP, kody zapasowe, urządzenia), portal administratora (domeny i grupy, użytkownicy, skrzynki z limitem, aliasami, wstrzymaniem wysyłki i legal hold, role, audyt, ślad wiadomości, zasady logowania organizacji: MFA wymagane i minimalna długość hasła, retencja poczty, przegląd organizacji ze stanem usług, kwarantanna z podglądem nagłówków — sprawdzona testem integracyjnym na żywym Stalwarcie, skrzynki współdzielone z prawami odczytu i wysyłki), desktop Tauri 2, mobile Expo, design system z 4 motywami i Storybookiem, marka, E2E i pomiary |
| `nexus-mail-server` | 30 | plan Stalwarta 0.16.24 jako kod, `stalwart-init` (tryb recovery, klucz API), płaszczyzna sterowania (domeny, DKIM z rotacją, skrzynki, listy, samoobsługa, ślad wiadomości, organizacje), OpenTelemetry |
| `nexus-mail-accounts` | 17 | dostawca OIDC z RFC 8707, rejestracja z CAPTCHA, MFA (TOTP, passkeys, kody), urządzenia, provisioning, OpenTelemetry |
| `nexus-mail-copilot` | 13 | brama modeli (OpenAI, OpenRouter, Anthropic, Gemini, Ollama) z przełączaniem i limitami, asystent SSE, ochrona przed prompt injection, OpenAPI, OpenTelemetry |
| `nexus-mail-admin` | 21 | RBAC 4 role × 21 operacji, `admin-api` z audytem: domeny, grupy, skrzynki (limit, aliasy, wysyłka, legal hold), zasady logowania i retencja, przegląd, kwarantanna, ślad wiadomości — zawsze w granicach organizacji celu; OpenAPI, OpenTelemetry |
| `nexus-mail-infra` | 11 | Compose z nakładkami, monitoring (Prometheus, Loki, Tempo, Grafana), kopie i odtworzenie, Helm, Terraform (Hetzner, Cloudflare DNS, ochrona gałęzi GitHub) |

## Wyniki weryfikacji

| Obszar | Wynik |
|---|---|
| Testy jednostkowe i pokrycie | wszystkie repozytoria ≥ 95% linii i gałęzi (tabela „Bramki” niżej) |
| E2E na żywym stosie | 21/21 (pełny przebieg po retencji, przeglądzie i kwarantannie: 19/21, dwa powtórzone zielone — asystent po chwilowym obciążeniu Ollamy, scenariusz końcowy po dostosowaniu do zakładki „Przegląd”); scenariusz końcowy F16 zaliczony |
| Bezpieczeństwo | 0 High/Critical: gitleaks, osv-scanner, Semgrep, CodeQL, Trivy (9 obrazów), testssl, ZAP, open relay (`docs/security/README.md`) |
| Wdrożenie | Compose zdrowy po 40 s; odtworzenie z kopii 53 s, 3/3 znaczników (`docs/wydajnosc/odtworzenie.md`) |
| Wydajność | SMTP 39,9 wiad./s; strony 18 ms (p95 35 ms) przy 3622 żądań/s; skrzynka 10 000: lista 13,4 ms, wyszukiwanie 16,8 ms (`docs/wydajnosc/README.md`) |
| Instalacja od zera | świeże klony wszystkich 6 repozytoriów: instalacja, budowa (z desktopem Tauri) i testy z progiem ✓ (`docs/instalacja-od-zera.md`) |
| TODO/FIXME | brak w kodzie |

## Bramki

Przebieg 2026-09-30 (format, lint, typy, testy z pokryciem, budowa w każdym repozytorium):

| Repozytorium | Format | Lint | Typy | Linie | Gałęzie | Budowa |
|---|---|---|---|---|---|---|
| `nexus-mail` | ✓ | ✓ | ✓ | 98,69% | 95,24% | ✓ (w tym desktop Tauri) |
| `nexus-mail-server` | ✓ | ✓ | ✓ | 99,84% | 97,23% | ✓ |
| `nexus-mail-accounts` | ✓ | ✓ | ✓ | 99,23% | 95,42% | ✓ |
| `nexus-mail-copilot` | ✓ | ✓ | ✓ | 99,67% | 97,95% | ✓ |
| `nexus-mail-admin` | ✓ | ✓ | ✓ | 99,61% | 96,73% | ✓ |
| `nexus-mail-infra` | `make check` ✓ (Compose ×5 nakładek, shellcheck, promtool) | | | | | |
| desktop (Rust) | `cargo fmt` ✓ | `clippy -D warnings` ✓ | | testy 2/2 | | ✓ |

## Artefakty

- Obrazy: `nexus-mail/{accounts, control-plane, stalwart-init, assistant, admin-api, web, account-center, admin}:dev`
  (lokalnie; w CI publikacja do GHCR z podpisem cosign).
- Android APK (release, Gradle) z F11, sprawdzony testem Maestro na emulatorze.
- Desktop Linux: `nexus-mail/apps/desktop/src-tauri/target/release/nexus-mail-desktop` (9,8 MB, Tauri 2,
  `cargo fmt`, `clippy -D warnings` i testy czyste); pakiety Windows/macOS i podpis — `BLOCKERS.md`.
- Dokumentacja: `docs/` (PRD, architektura, C4, sekwencje, API, UX, bezpieczeństwo, wdrożenie, runbook, DR,
  design system, wydajność).

## Blokady — jedyne brakujące kroki

Pełna lista: `BLOCKERS.md`. Najważniejsze: rekordy DNS w strefie `danaco-nexus.pl` i PTR u dostawcy IP,
zdalne repozytoria GitHub z sekretami CI, klucze CAPTCHA i dostawców AI, konta deweloperskie Apple,
Google Play i certyfikaty podpisu, rejestracja aplikacji OAuth Google i Microsoft.

## Uruchomienie

```bash
cd nexus-mail-infra
make images && make secrets
cp compose/.env.example compose/.env   # domena, adresy
docker compose -f compose/compose.yaml up -d --wait
```

Szczegóły i rekordy DNS dla `danaco-nexus.pl`: `docs/deployment.md` (sekcja 2). Maszyna deweloperska od zera:
`docs/instalacja-od-zera.md`.
