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
