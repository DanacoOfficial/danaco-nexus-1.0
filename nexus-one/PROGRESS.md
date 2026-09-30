# Postęp

Ostatnia aktualizacja: 2026-09-30.

| Faza | Stan | Bramka | Uwagi |
|---|---|---|---|
| F0 Środowisko | ukończona | `docs/research/environment.md` | Chromium 154.0.8037.57 przypięty |
| F1 Research Chromium | ukończona | `python3 tools/check-chromium-paths.py` — 119/119 ścieżek istnieje w drzewie 154.0.8037.57 | 10 dokumentów w `docs/research/` |
| F2 Architektura | ukończona | `python3 tools/check-mermaid.py docs/architecture/*.md` (18/18) | PRD, C4, sekwencje, model danych, kontrakty, ADR 0001–0018 |
| F3 Design System | ukończona (nexus-design-system `5df6929`) | `pnpm test` 122/122, pokrycie 99,0%/96,9%; `pnpm test:visual` 160/160 (parytet Lit=React, axe) | 4 motywy, ruch, 18 komponentów; logotyp przeprojektowany w rodzinie Danaco Nexus (ADR-0020, kierunek „Brama”, geometria w `packages/brand/src/draw.ts`) + 119 assetów; nakładka `nexus-one-browser` `47c64df` |
| F4 Account | ukończona (nexus-account `48e2a1c`) | `pnpm test` 205/205 (unit, integracja Testcontainers, portal w Chromium), pokrycie 98,8% linii / 96,1% gałęzi; `pnpm test:e2e` 2/2 (rejestracja → e-mail → logowanie → TOTP → logowanie z MFA, axe bez serious/critical); `apps/api/openapi.json` generowany i sprawdzany testem kontraktu | API + portal React; poprawka bezpieczeństwa: asercja passkey w MFA związana z kontem wyzwania |
| F5 Sync | serwer ukończony (nexus-account `62282ce`); test z dwiema przeglądarkami → F8 | `pnpm test` 216/216, pokrycie gałęzi 95,5%; `sync.test.ts`: dwa klienty protokołu synchronizują zakładki i hasła, baza zawiera wyłącznie szyfrogram haseł | ADR-0021; `docs/sync.md`; punkt wejścia `sync-main.ts` |
| F6 Cloud | API i portal ukończone (nexus-cloud `54e416a`); E2E portalu Cloud → F14 | `pnpm test` 51/51 (unit, integracja z PostgreSQL/Valkey/MinIO/ClamAV, portal w Chromium), pokrycie 98,2% linii / 95,2% gałęzi; `openapi.json` sprawdzany testem kontraktu | ADR-0023, ADR-0024; `docs/uploads.md` |
| F7 Copilot | API, adaptery i portal ukończone (nexus-copilot `4febb83`); E2E portalu → F14; sidebar przeglądarki → F9 | `pnpm test` 98/98 (adaptery na nagraniach, integracja z PostgreSQL/Valkey/prawdziwą Ollamą `qwen2.5:0.5b`, portal w Chromium), pokrycie 98,0% linii / 95,3% gałęzi; `openapi.json` ze schematem `text/event-stream` sprawdzany testem | ADR-0025; `docs/streaming.md`; BLOCKERS B-02 (klucze AI — strumienie 4 dostawców z dokumentacji, nie nagrane) |
| F8 Rdzeń przeglądarki | w toku (nexus-one-browser) | zrobione: branding „Nexus One” + podmiana nazwy w tekstach, `nexus://` (omnibox, wiersz poleceń, wyświetlanie), wbudowana konfiguracja Gaia/Sync na Nexus, domyślne ustawienia bez usług Google (GCM, Safe Browsing, tłumaczenie, DuckDuckGo) — test dymny `pnpm -C webui smoke` zaliczony; `nexus_unittests` (URL, Gaia, kolekcje, most WebUI, logowanie PKCE, mikser kolorów); WebUI sidebaru (Lit, 25 testów, axe); w budowie: sidebar (4 moduły, `Ctrl+Shift+.`), logowanie kontem Nexus, motywy z tokenów DS + pref wariantu ciemnego (wybór w panelu Kolekcji, sekcja „Motyw ciemny”) (`nexus.theme.dark_variant`, most `get/setDarkVariant`), synchronizacja kolekcji przez PREFERENCES (ADR-0027), Workspaces (`nexus.workspaces`, zapis kart okna, otwarcie w nowym oknie, sekcja w panelu Kolekcji, sync jak kolekcje), `browser_tests`/`interactive_ui_tests` `Nexus*` | ADR-0026; klient updatera: `chrome/updater/branding.gni` (łatka 080) — tożsamość Nexus One Updater, nowe appid, `update_check_url`/crash/log na `update.nexus-one.app` (serwer Omaha w F11 musi obsłużyć `/service/update2/json`, `/cr/report`, `/log/` i podpisywać CUP; łatka `components/update_client/request_sender.cc` podmieni klucze CUP Google na klucz Nexus — `docs/research/update-server-notes.md`); serwer `nexus-infra/update-server` (Omaha 4 + CUP, intake crash/log, Dockerfile) — 21 testów, 100% linii; obraz uruchomiony: `/healthz` ok; Trivy/Semgrep/gitleaks bez znalezisk (npm z obrazu bazowego usunięty); Dockerfile Account/Cloud/Copilot (kontekst = obszar roboczy, `/.dockerignore`), `nexus-infra/compose/compose.yaml` (Postgres z bazą na usługę, Valkey, MinIO, ClamAV, Ollama, Mailpit, migracje jednorazowe, API, Sync, serwer aktualizacji; sekrety dev z `gen-dev-env.sh`) — obrazy Account/Cloud/Copilot zbudowane; cały stos `docker compose` działa: migracje Account/Cloud/Assistant przechodzą, Account API, Sync, Cloud API, Assistant API — `/health/live` 200, serwer aktualizacji `/healthz` 200; `nexus_unittests` 48/48; `browser_tests Nexus*` (pierwszy przebieg): 3/9 — panele WebUI nie wysyłały `showUI`, poprawione, ponowny przebieg w `logs/nexus-browser-tests.log`, odpowiedź z `X-Cup-Server-Proof` (`logs/update-server-smoke.log`); łatka CUP klienta: klucz Nexus dla hosta serwera aktualizacji, upstream dla CWS; profile (ADR-0028): `nexus.profile.kind`, filtr rodzinny `FamilyNavigationThrottle` (łatka 090) + test przeglądarkowy; zostaje: polityki/SSO profilu biznesowego, panel rodzica w Account, budowa i test updatera, MV3+CWS, pakowanie; passkeys: serwer Sync przyjmuje `WEBAUTHN_CREDENTIAL` (895275) tylko zaszyfrowane (typ wrażliwy, test jednostkowy) — test end-to-end passkeys z przeglądarką w F14 |
| F9 WebUI | do zrobienia | | |
| F10 Bezpieczeństwo | do zrobienia | | |
| F11 Wydajność | do zrobienia | | |
| F12 CI/CD | do zrobienia | | |
| F13 Dokumentacja | do zrobienia | | |
| F14 Walidacja | do zrobienia | | obowiązkowo: E2E portalu Cloud + E2E portalu asystenta (odsunięte z F6/F7) |

## Bramki pozostałych faz (ze zlecenia, streszczenie)
- F8: Linux x64 zbudowany i uruchomiony; zaliczone `browser_tests`/`interactive_ui_tests` dla kodu Nexus; pozostałe platformy — joby CI albo wpis w BLOCKERS. Zakres: branding, `nexus://`, UA Chromium, „O programie”; profile prywatne/biznesowe (polityki, SSO)/rodzinne (ochrona rodzicielska, filtrowanie); sidebar (Copilot, Zakładki, Historia, Kolekcje, Notatki, Cloud; szerokość, przypinanie, skróty); Workspaces z synchronizacją; MV3 + CWS per profil; hasła z sync i passkeys; klient Nexus Updater; `args.gn` Win x64/ARM64, Linux x64, macOS x64/arm64 z `is_official_build=true`. Z F5: endpoint sync na Nexus i logowanie kontem Nexus w UI przeglądarki. Z F6: panel Cloud w sidebarze, zapis pobrań do Cloud, backup profilu. Z F7: podsumowanie strony (ekstrakcja w przeglądarce, Mojo do panelu), notatki do Kolekcji.
- F9: 15 widoków WebUI (Start, New Tab, Home, Settings, Profile, Accounts, Copilot, Cloud, Downloads, Passwords, History, Bookmarks, Collections, Extensions, Workspaces); motywy, klawiatura, ARIA, stany pusty/ładowanie/błąd, pl+en przez GRIT; testy UI + axe bez serious/critical.
- F10: STRIDE, CSP nonce, nagłówki, TLS 1.3, SAST (CodeQL, Semgrep), SCA (osv-scanner, npm audit), Trivy, gitleaks, ZAP; ASVS 5.0 L2; zero High/Critical.
- F11: zimny start < 2 s, nowa karta < 300 ms, RAM vs Edge; ≥10 powtórzeń, mediana i p95; bez Edge na hoście → skrypt + BLOCKERS.
- F12: Actions dla repo, self-hosted runnery (`nexus-infra/docs/ci-runners.md`), branch protection jako kod, release-please, pipeline wydań; `actionlint` + lokalny przebieg backendu (`act`).
- F13: PRD, TAD, Security Architecture, API docs, UX, Deployment, Runbook, instrukcje budowy; każda instrukcja wykonana od zera.
- F14: `docker compose up`, testy wszystkich repo, build Linux, E2E rejestracja → MFA → sync → upload Cloud → zapytanie do Copilota z panelu przeglądarki; E2E portali Cloud i asystenta; sprzątanie artefaktów.

## Procesy w tle
- brak. `logs/build-linux-x64-testing.log` — budowa `linux-x64-testing chrome` zakończona sukcesem (przed zmianą ikon; nowe ikony wejdą przy przyrostowej budowie F8).

## Uwagi środowiskowe
- Zawsze `. tools/dev-env.sh` przed pnpm/Playwright (własny magazyn pnpm, przeglądarki Playwright).
- Chromium: `. nexus-one-browser/scripts/env.sh` (cache depot_tools, BOTO_CONFIG, bez GOROOT).

## Następny krok
F8 Rdzeń przeglądarki (`nexus-one-browser`): branding i `nexus://` (ADR-0011), usługi Nexus zamiast Google (Gaia → Account ADR-0019, Sync URL), sidebar, workspaces, motywy; łatki w `patches/`, kod w `nexus/`; budowa `linux-x64-testing` w tle.
Luka do uzupełnienia: CL-04 „edycja” przez link udostępnienia (Cloud ma podgląd/pobieranie).
Polecenie właściciela „nowy logotyp spójny z Danaco Nexus” — wykonane (ADR-0020); nie powtarzać.
F4 Nexus Account (NestJS) równolegle z kompilacją Chromium; F1 dokumenty research z weryfikacją ścieżek `rg` w drzewie.
