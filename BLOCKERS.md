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
  Auth przedsionka). Chmura przedsionka i rozmowy incognito działają od 1.10 po południu.

## B-08. Serwer Sync obszaru nexus-one2 — ROZWIĄZANE 1.10 (ADR-0046)
- Usługi pod `test.danaco-nexus.pl/nexus-one2/{konto,sync,update}/*` (porty 8980–8982) i na
  produkcji `api.danaco-nexus.pl/nexus-one2/*` (8990–8992), trasy dodane przez Danaco Nexus.

## B-09. macOS
- Chromium nie da się zbudować dla macOS na Linuksie, a licencja Apple SDK wiąże go ze sprzętem
  Apple. Jedyny krok: komputer Mac (albo runner macOS w CI) z Xcode; konfiguracje `mac-*.gn` są
  gotowe, podpis i notaryzacja — B-05.

## B-10. Android
- Budowa z Linuksa jest możliwa (`target_os = ["android"]`, ok. 40 GB źródeł i ok. 100 GB budowy),
  ale wersja „rdzeń + usługi” (ADR-0040) to osobny interfejs Androida: asystent, Cloud, Sync,
  ochrona i logowanie Nexusa w Java/Kotlin zamiast WebUI paska bocznego — prace na tygodnie,
  po wyborze przeglądarki przez właściciela (budowy równoległe, pamięć „Równoległe budowy”).

## B-11. Zasady profili firmowych i rodzinnych z Nexusa — częściowo zależne od Nexusa
- Kontrakt Nexusa (E2) ma `GET /api/nexus-one/zasady-profilu` (zakres `nexus.browser_policy`,
  `{kind, organization, policies}` jak `GET /v1/browser/profile-policy` w nexus-account), ale dziś
  każde konto dostaje profil zwykły z pustymi zasadami — organizacje i rodziny to etap E5 Nexusa.
- Po stronie przeglądarki: pobranie zasad po zalogowaniu i zastosowanie jako zasad obowiązkowych
  profilu (ADR-0048). Sprawdzenie na żywo zasad innych niż puste — po E5.

## B-12. Załączniki i dyktowanie w polu rozmowy (makieta nowej karty)
- Makieta ma przy polu rozmowy spinacz i mikrofon. Spinacz — ROZWIĄZANE 1.10: pliki z Cloud
  (i z komputera, wysłane najpierw do folderu Cloud „Nexus One”) idą do rozmowy przez
  `POST /api/cloud/do-rozmowy`, dostępne tokenem przeglądarki (`/api/cloud/*`).
- Dyktowanie: Web Speech API Chromium wysyła mowę do Google (wymaga klucza Google, ADR-0010
  zostawia go pustym). Potrzebna usługa rozpoznawania mowy po stronie Nexusa (np. Whisper)
  albo decyzja właściciela o kluczu Google.

## B-13. Logowanie Nexus One przerywa service worker aplikacji Nexus (przedsionek, od 1.10 ok. 11:19 UTC)
- Objaw: po wpisaniu hasła na `/zaloguj` przekierowanie na `/oauth/authorize` kończy się stroną
  „Błąd 404 — Tu nic nie ma” Nexusa; Nexus One nie dostaje kodu i nie loguje się
  (`logs/sync-two-browsers-{4,5}.log`, zrzut w `$TMPDIR/sync-first-browser.png`). Serwer odpowiada
  poprawnie (`curl` na `/oauth/authorize` daje 302), ale przeglądarka dostaje 200 z `index.html`:
  `sw.js` PWA Nexusa (zmieniony 1.10 11:19 UTC) ma `NavigationRoute(index.html)` z `denylist`
  bez `/oauth/` — po wizycie na `/zaloguj` service worker przejmuje nawigację do `/oauth/authorize`.
  Logowanie z Windows o 11:58 przeszło (service worker nie był jeszcze aktywny w tym profilu).
- Dotyczy każdego klienta OIDC Nexusa, który loguje w przeglądarce z aktywnym service workerem —
  także PRODUKCJI: `https://danaco-nexus.pl/sw.js` (wystawca wydań, `nexus_services.gni`) ma ten sam
  `denylist` bez `/oauth/` (sprawdzone 1.10 ok. 12:20 UTC). Kto otworzył Nexusa w profilu Nexus One,
  ten nie zaloguje przeglądarki do konta. Po stronie przeglądarki nie ma wąskiego obejścia (wyłączenie
  service workerów całego źródła Nexusa odebrałoby aplikacji Nexus powiadomienia i tryb offline).
- Potwierdzone 1.10 13:05: ta sama przeglądarka z wyłączonymi service workerami (Playwright
  `serviceWorkers: 'block'`) dostaje `302` z `/oauth/authorize` i loguje się poprawnie
  (`logs/sync-two-browsers-6.log`); test E2E Sync blokuje je do czasu poprawki.
- Jedyny krok (repozytorium Nexusa): dopisać do `denylist` `NavigationRoute` wzorce `/^\/oauth\//`
  i `/^\/\.well-known\//`, wdrożyć na przedsionek; potem `nexus-infra/e2e/sync-two-browsers.mjs`.
