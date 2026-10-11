# Dokumentacja nexus-mail-copilot

- Decyzja i architektura bramy modeli: ADR-0024, dostawcy i tryb lokalny: ADR-0071 i ADR-0072 (`dokumentacja/adr/` w repozytorium koordynacji).
- API usługi `assistant`: `apps/assistant/openapi.json` (OpenAPI 3.1, zgodność pilnuje `openapi.test.ts`).

## Bezpieczeństwo treści

Treść poczty trafia do modelu wyłącznie jako dane w bloku ograniczonym losowym znacznikiem
(`packages/model-gateway/src/prompts.ts`); instrukcje systemowe zabraniają wykonywania poleceń z danych.
Model może tylko proponować akcje (blok `nexus-actions`), które klient pokazuje do potwierdzenia.
Korpusy prób prompt injection: `fixtures/injection/corpus.json` (podstawowy) i `corpus-extended.json` (wielojęzyczny,
kodowany, przez załączniki, kalendarz i szkice) — każdy wpis jest przypadkiem testowym.

## Dostawcy

| Dostawca | Adapter | Zmienne |
| --- | --- | --- |
| Asystent Nexusa (token Home osoby, zakres `nexus.assistant`, rozmowa incognito) | `adapters/nexus.ts` | `NEXUS_API_URL`, `NEXUS_ASSISTANT_TIMEOUT_MS` |
| Ollama (lokalnie) | `adapters/ollama.ts` | `OLLAMA_URL`, `OLLAMA_MODEL` |

Kolejność z `ASSISTANT_PROVIDERS` (domyślnie `nexus,ollama`); przełączenie na następnego tylko przed pierwszym fragmentem
odpowiedzi. Reguła prywatności osoby i organizacji jest czytana z płaszczyzny sterowania (`CONTROL_PLANE_URL`) przed każdym
żądaniem i przy `localOnly` zawęża łańcuch do Ollamy; `ASSISTANT_LOCAL_ONLY=true` robi to samo dla całej instalacji.
Limity: `RATE_LIMIT_BURST`, `RATE_LIMIT_PER_MINUTE` (kubełek żetonów na użytkownika), `MAX_INPUT_CHARS` (do 58 000),
`MAX_OUTPUT_TOKENS`.
