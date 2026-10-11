# Dokumentacja nexus-mail-assistant

- Decyzja: ADR-0073 — asystent wyłącznie przez asystenta Nexusa (`dokumentacja/adr/` w repozytorium koordynacji).
  Wcześniejsze decyzje o bramie modeli, dostawcach i trybie lokalnym (ADR-0024, ADR-0071, ADR-0072) są zastąpione.
- API usługi `assistant`: `apps/assistant/openapi.json` (OpenAPI 3.1, zgodność pilnuje `openapi.test.ts`).

## Bezpieczeństwo treści

Treść poczty trafia do asystenta Nexusa wyłącznie jako dane w bloku ograniczonym losowym znacznikiem
(`apps/assistant/src/prompts.ts`); instrukcje zabraniają wykonywania poleceń z danych.
Asystent może tylko proponować akcje (blok `nexus-actions`), które klient pokazuje do potwierdzenia.
Korpusy prób prompt injection: `apps/assistant/fixtures/injection/corpus.json` (podstawowy) i `corpus-extended.json`
(wielojęzyczny, kodowany, przez załączniki, kalendarz i szkice) — każdy wpis jest przypadkiem testowym ochrony po stronie
Nexus Mail (budowa promptu i filtr proponowanych akcji).

## Połączenie z asystentem Nexusa

| Element | Wartość                                                                                                    |
| ------- | ---------------------------------------------------------------------------------------------------------- |
| Klient  | `apps/assistant/src/nexus-assistant.ts` (rozmowa incognito, token Home osoby z zakresem `nexus.assistant`) |
| Zmienne | `NEXUS_API_URL` (wymagana), `NEXUS_ASSISTANT_TIMEOUT_MS`                                                   |

Limity: `RATE_LIMIT_BURST`, `RATE_LIMIT_PER_MINUTE` (kubełek żetonów na użytkownika), `MAX_INPUT_CHARS` (do 58 000).
