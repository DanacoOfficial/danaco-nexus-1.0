# Blokady zewnętrzne

Każda pozycja: co jest gotowe, czego brakuje, jedyny brakujący krok.

## B-01. Środowisko kontenerowe na hoście (docker) — ROZWIĄZANE 2026-09-29
- Docker 29.1.3 + Compose 2.40 zainstalowany na hoście o 12:22 UTC (data-root `/danaco/cache/docker`,
  konto `admin` w grupie `docker`). Sesje uruchomione wcześniej używają `/usr/bin/sg docker -c "<polecenie>"`.
- Testy integracyjne: Testcontainers (ADR-0016 zaktualizowany).

## B-02. Klucze dostawców AI (OpenAI, Anthropic, Google Gemini, OpenRouter)
- Gotowe: adaptery wszystkich pięciu dostawców (`nexus-copilot/packages/assistant-adapters`), brama
  z fallbackiem, klucze serwerowe przez zmienne (`OPENAI_API_KEY`, `ANTHROPIC_API_KEY`,
  `GEMINI_API_KEY`, `OPENROUTER_API_KEY`) i własne klucze użytkowników; testy integracyjne na
  prawdziwej Ollamie (`qwen2.5:0.5b`).
- Brakuje: kluczy. Strumienie OpenAI/Anthropic/Gemini/OpenRouter w testach kontraktowych są
  zbudowane z publicznej dokumentacji dostawców, nie nagrane (ADR-0025) — działanie na żywo tych
  czterech dostawców nie zostało zweryfikowane.
- Jedyny krok: ustawić klucze i uruchomić `nexus-copilot/scripts/record-fixtures.sh`, potem
  `pnpm test` — testy mają przejść bez zmian w adapterach.

## B-03. Identyfikatory klientów OAuth/SSO dostawców tożsamości
- Gotowe: przepływy OIDC (Google, Microsoft, Apple, GitHub, OIDC organizacji) i SAML 2.0 w
  `nexus-account`, konfiguracja przez zmienne środowiskowe, testy na lokalnym dostawcy OIDC.
- Brakuje: zarejestrowanych aplikacji u dostawców (client id/secret, adresy przekierowań w domenie
  produkcyjnej).
- Jedyny krok: rejestracja aplikacji i ustawienie zmiennych `OIDC_*` w sekretach wdrożenia.

## B-04. Produkcyjny klucz CUP serwera aktualizacji — klucz wersji 2 wygenerowany 1.10 (ADR-0046); zostaje przypięcie w `release.gni` przy wdrożeniu produkcyjnym
- Gotowe: serwer `nexus-infra/update-server` podpisuje odpowiedzi Omaha 4 (CUP, ECDSA P-256, wiele
  wersji kluczy przez `CUP_KEYS`); łatka `080-updater.patch` weryfikuje odpowiedzi
  `update.nexus-one.app` kluczem z `nexus_cup_public_key`/`nexus_cup_key_version`, inne serwery
  (Chrome Web Store) kluczem upstream. Lokalnie działa klucz deweloperski
  (`nexus-infra/update-server/dev-keys`, poza repozytorium).
- Brakuje: klucza produkcyjnego wygenerowanego i przechowywanego w magazynie sekretów produkcji
  (HSM/Vault) — nie może powstać w środowisku deweloperskim.
- Jedyny krok: wygenerować parę P-256 w magazynie sekretów, wpisać SPKI (base64) i wersję do
  `args.gn` wydań (`nexus_cup_public_key`, `nexus_cup_key_version`), przekazać klucz prywatny
  serwerowi przez `CUP_KEYS`.

## B-05. Podpis i notaryzacja macOS, podpis Authenticode Windows
- Gotowe: konfiguracje GN `mac-*`/`win-*` (`build/args`), tożsamość updatera
  (`chrome/updater/branding.gni`).
- Brakuje: Apple Developer ID (Team ID, certyfikaty, konto notaryzacji) i certyfikatu EV
  Authenticode; `mac_team_identifier` updatera ma wartość upstream `PLACEHOLDER` do czasu ich
  otrzymania.
- Jedyny krok: ustawić sekrety CI podpisu (pipeline podpisu — F12) i Team ID w `branding.gni`.

## B-06. Wspólny magazyn pnpm — ROZWIĄZANE 1.10
- `/danaco/programy/zasoby/pnpm` i `/danaco/cache/pnpm-zasoby`: grupa `programy-zapis`
  (admin, danaco-nexus, agent), `g+rwX`, setgid na katalogach; komentarz nakładki `pnpm`
  poprawiony (wspominał nieistniejącą grupę `danaco-projekty`). Sesje sprzed zmiany nadal mają
  starą listę grup — do ich końca `PNPM_CONFIG_STORE_DIR` konta.

## B-07. Konto testowe Nexusa na przedsionku — ROZWIĄZANE 1.10
- Dane: `/etc/danaco/nexus-one/przedsionek-konto-testowe.env` (konto z planem Pro + konto Basic
  Auth przedsionka). Nadal po stronie Nexusa: chmura przedsionka (502, bez Nextcloud) i rozmowy
  incognito (`POST /api/conversations {"incognito": true}` — po wdrożeniu kontraktu).

## B-08. Serwer Sync obszaru nexus-one2 — ROZWIĄZANE 1.10 (ADR-0046)
- Usługi pod `test.danaco-nexus.pl/nexus-one2/{konto,sync,update}/*` (porty 8980–8982,
  trasy dodane przez Danaco Nexus). Produkcja — po wdrożeniu OIDC Nexus One na `danaco-nexus.pl`.

## B-09. macOS
- Chromium nie da się zbudować dla macOS na Linuksie, a licencja Apple SDK wiąże go ze sprzętem
  Apple. Jedyny krok: komputer Mac (albo runner macOS w CI) z Xcode; konfiguracje `mac-*.gn` są
  gotowe, podpis i notaryzacja — B-05.

## B-10. Android
- Budowa z Linuksa jest możliwa (`target_os = ["android"]`, ok. 40 GB źródeł i ok. 100 GB budowy),
  ale wersja „rdzeń + usługi” (ADR-0040) to osobny interfejs Androida: asystent, Cloud, Sync,
  ochrona i logowanie Nexusa w Java/Kotlin zamiast WebUI paska bocznego — prace na tygodnie,
  po wyborze przeglądarki przez właściciela (budowy równoległe, pamięć „Równoległe budowy”).
