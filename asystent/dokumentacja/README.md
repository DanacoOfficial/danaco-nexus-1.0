# Dokumentacja nexus-mail-copilot

- Decyzja i architektura bramy modeli: ADR-0024 (`dokumentacja/adr/0024-brama-modeli-asystenta.md` w repozytorium koordynacji).
- API usługi `assistant`: `apps/assistant/openapi.json` (OpenAPI 3.1, zgodność pilnuje `openapi.test.ts`).

## Bezpieczeństwo treści

Treść poczty trafia do modelu wyłącznie jako dane w bloku ograniczonym losowym znacznikiem
(`packages/model-gateway/src/prompts.ts`); instrukcje systemowe zabraniają wykonywania poleceń z danych.
Model może tylko proponować akcje (blok `nexus-actions`), które klient pokazuje do potwierdzenia.
Korpus prób prompt injection: `fixtures/injection/corpus.json` — każdy wpis jest przypadkiem testowym.

## Dostawcy

| Dostawca          | Adapter                           | Zmienne                                       |
| ----------------- | --------------------------------- | --------------------------------------------- |
| Ollama (lokalnie) | `adapters/ollama.ts`              | `OLLAMA_URL`, `OLLAMA_MODEL`                  |
| OpenAI            | `adapters/openai.ts`              | `OPENAI_API_KEY_FILE`, `OPENAI_MODEL`         |
| OpenRouter        | `adapters/openai.ts` (API zgodne) | `OPENROUTER_API_KEY_FILE`, `OPENROUTER_MODEL` |
| Anthropic         | `adapters/anthropic.ts`           | `ANTHROPIC_API_KEY_FILE`, `ANTHROPIC_MODEL`   |
| Google Gemini     | `adapters/gemini.ts`              | `GEMINI_API_KEY_FILE`, `GEMINI_MODEL`         |

Kolejność z `ASSISTANT_PROVIDERS` (np. `ollama,anthropic`); przełączenie na następnego tylko przed
pierwszym fragmentem odpowiedzi. `ASSISTANT_LOCAL_ONLY=true` dopuszcza wyłącznie Ollamę (poczta nie
opuszcza infrastruktury). Limity: `RATE_LIMIT_BURST`, `RATE_LIMIT_PER_MINUTE` (kubełek żetonów na
użytkownika), `MAX_INPUT_CHARS`, `MAX_OUTPUT_TOKENS`.
