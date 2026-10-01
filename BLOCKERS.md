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

## B-04. Produkcyjny klucz CUP serwera aktualizacji — decyzja 30.09: klucz generuje agent na `danaco-nexus` (ADR-0040)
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

## B-06. Wspólny magazyn pnpm tylko do odczytu dla konta admin
- `/danaco/programy/zasoby/pnpm/store` (nakładka `/danaco/programy/bin/pnpm`, `umask 002`) ma być
  zapisywalny dla grupy `danaco-projekty`, ale katalogi `store/v11/files/*` należą do `root:root`
  z prawami 0755, a konto admin nie jest w grupie `danaco-projekty` — `pnpm install` nie zapisze
  nowych pakietów (1.10: `Failed to write cafs: Permission denied`).
- Obejście w tym obszarze: `PNPM_CONFIG_STORE_DIR=/danaco/cache/konta/admin/pnpm-store`.
- Jedyny krok (właściciel serwera): `chgrp -R danaco-projekty` + `chmod -R g+w` magazynu
  i dopisanie konta admin do grupy — albo zgoda na wykonanie tego przez agenta.

## B-07. Konto testowe Nexusa na przedsionku
- Logowanie OIDC, rozmowy i pliki są sprawdzone testami na lokalnym wystawcy; sprawdzenie na żywo
  na `test.danaco-nexus.pl` wymaga konta z aktywnym planem płatnym. Prośba wysłana do sesji
  Danaco Nexus 1.10 (także: chmura przedsionka odpowiadała 502, rozmowy incognito po stronie Nexusa).

## B-08. Serwer Sync obszaru nexus-one2 na danaco-nexus
- Kontrakt Nexusa przewiduje Sync Nexus One pod `…/nexus-one/sync/*` (produkcja 127.0.0.1:8960,
  przedsionek 8970) — porty uzgodnione z obszarem `/danaco/nexus-one1`. Ten obszar buduje
  równolegle (decyzja właściciela 1.10) i nie zajmuje tych portów; przedsionek odpowiada dziś 502.
- Gotowe: serwer Sync i wymiana tokenu Nexusa w `nexus-account` (testy), klient po stronie
  przeglądarki do dopięcia po wdrożeniu.
- Jedyny krok (właściciel): przydział portów/ścieżki dla usług nexus-one2 na `danaco-nexus`
  (np. `…/nexus-one2/sync/*`) albo decyzja, że do pierwszego wydania obie przeglądarki dzielą jeden
  serwer Sync.
