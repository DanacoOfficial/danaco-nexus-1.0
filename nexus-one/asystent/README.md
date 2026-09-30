# Nexus Copilot (moduł `assistant`)

Asystent AI ekosystemu Nexus One: brama modeli z adapterami dostawców, strumieniowane odpowiedzi,
zadania na treści stron i dokumentach, historia rozmów i własne klucze użytkowników. Nazwa
marketingowa występuje wyłącznie w zasobach tekstowych; kod, pakiety i schemat bazy używają
identyfikatora `assistant` (ADR-0009).

| Katalog                       | Zawartość                                                                                                                                    |
| ----------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `packages/assistant-adapters` | adaptery OpenAI, Anthropic, Gemini, Ollama, OpenRouter i fallback — tylko `fetch` + Web Streams, wspólne z WebUI przeglądarki (tryb lokalny) |
| `apps/api`                    | NestJS/Fastify: `/v1/assistant/*`, PostgreSQL (schemat `assistant`), Valkey (limity, kolejka, cache modeli)                                  |
| `apps/portal`                 | portal React pod `https://my.<domena>/assistant/`, API pod `/assistant-api` (ADR-0023)                                                       |

Decyzje: ADR-0025 (brama, fallback, SSE, klucze), ADR-0022 (service-kit), ADR-0023 (portal).
Format strumienia: [docs/streaming.md](docs/streaming.md).

## Polecenia

`@nexus/service-kit` pochodzi z sąsiedniego `../nexus-account` jako zależność `file:` — pnpm
kopiuje go przy instalacji, więc najpierw `pnpm install && pnpm build` w `nexus-account` (także
`../nexus-design-system`: `pnpm install && pnpm build`), dopiero potem instalacja tutaj; po zmianie
service-kit — `pnpm install --force`.

```bash
pnpm install
pnpm test          # unit, integracja (PostgreSQL, Valkey, Ollama w kontenerach), portal w Chromium; próg 95%
pnpm test:int      # tylko integracja
pnpm lint && pnpm typecheck
pnpm openapi       # regeneracja apps/api/openapi.json
pnpm -C apps/portal api-types
```

Testy integracyjne uruchamiają `ollama/ollama:0.12.3` i pobierają model `qwen2.5:0.5b` do wolumenu
`nexus-ollama-models` (jednorazowo na host).

## Konfiguracja (zmienne środowiskowe)

| Zmienna                                                                                                        | Opis                                                                        |
| -------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| `DATABASE_URL`, `VALKEY_URL`                                                                                   | PostgreSQL i Valkey                                                         |
| `ACCOUNT_ISSUER`, `ACCOUNT_JWKS_URL`                                                                           | weryfikacja tokenów Nexus Account (`aud=assistant`)                         |
| `NEXUS_KEK`, `NEXUS_KEK_PREVIOUS`                                                                              | klucz szyfrujący klucze użytkowników (rotacja)                              |
| `ASSISTANT_SERVER_MODELS`                                                                                      | modele hostowane w kolejności fallbacku, np. `openai:gpt-5,ollama:qwen3:8b` |
| `OLLAMA_URL`, `OPENAI_API_KEY`, `OPENAI_BASE_URL`, `ANTHROPIC_API_KEY`, `GEMINI_API_KEY`, `OPENROUTER_API_KEY` | dostawcy serwerowi; model jest dostępny tylko przy skonfigurowanym dostawcy |
| `ASSISTANT_TIMEOUT_MS`, `ASSISTANT_MAX_OUTPUT_TOKENS`                                                          | limit czasu próby i długości odpowiedzi                                     |
| `ASSISTANT_MAX_CONCURRENT`, `ASSISTANT_MAX_CONCURRENT_PER_ACCOUNT`, `ASSISTANT_QUEUE_WAIT_MS`                  | współbieżność i kolejka                                                     |
| `PORTAL_ORIGIN`, `CORS_ORIGINS`                                                                                | origin portalu                                                              |

Nagrania odpowiedzi dostawców do testów kontraktowych: `scripts/record-fixtures.sh`
(opis w `packages/assistant-adapters/test/fixtures/README.md`).
