# Plan fazy F12 — Asystent (Copilot)

Źródło wymagań: `docs/zlecenie.md` (F12). Decyzje: ADR-0012 (nazwa), ADR-0024 (brama, uwierzytelnianie,
prompt injection, prywatność).

## Repozytorium `nexus-mail-copilot`

Układ jak `nexus-mail-server`: pnpm workspace (`packages/*`, `apps/*`), vitest z progiem 95% (swc dla
dekoratorów NestJS), ESLint i Prettier z konfiguracji monorepo.

1. `packages/model-gateway` — adaptery (OpenAI/OpenRouter, Anthropic, Gemini, Ollama), parsery SSE
   i NDJSON, brama z przełączaniem i limitami. Testy kontraktowe na zapisanych strumieniach.
2. `packages/model-gateway` — `prompts`: budowa rozmowy z treścią poczty jako danymi, schemat akcji,
   korpus prompt injection (`fixtures/injection/*.txt`) z testem, że żadna próba nie trafia do roli systemowej
   i że akcje z odpowiedzi modelu zawsze wymagają potwierdzenia.
3. `apps/assistant` — NestJS: `POST /v1/assistant/{task}` (streszczenie wątku, szkic odpowiedzi,
   wydarzenie z wiadomości, polecenie ogólne), SSE, JWKS, RFC 9457, limity, konfiguracja zod.
4. Webmail — trasa BFF i panel „Copilot” (jawne wywołanie, podgląd akcji z potwierdzeniem), E2E.

## Stan (2026-09-30)

- `nexus-mail-copilot`: brama modeli z czterema protokołami (OpenAI/OpenRouter, Anthropic, Gemini, Ollama),
  przełączanie przed pierwszym fragmentem, limit per użytkownik, prompty z treścią jako danymi, schemat akcji
  z potwierdzeniem, korpus 8 prób prompt injection; usługa `assistant` (NestJS, SSE, JWKS z wymogiem zakresu
  `assistant`, RFC 9457, tryb lokalny); 71 testów, 100% linii, ~98% gałęzi; streaming na żywej Ollamie
  (`qwen2.5:0.5b`) i przełączenie z niedostępnego dostawcy — testy integracyjne 2/2.
- Webmail: trasa BFF `POST /api/assistant/{task}` (token dla `urn:nexus:assistant` z refresh tokena sesji;
  zasób i zakres `assistant` żądane przy logowaniu tylko gdy `ASSISTANT_URL` jest ustawiony), panel „Copilot”
  w czytniku (streszczenie, szkic odpowiedzi → edytor, wydarzenie → kalendarz po potwierdzeniu, pytanie),
  ostrzeżenie o adresach spoza rozmowy.
- Stos E2E uruchamia asystenta (13003) na Ollamie; scenariusz `tests/e2e/assistant.spec.ts`.

## Bramka

Kontrakty adapterów, streaming na żywej Ollamie (`qwen2.5:0.5b` w kontenerze `nexus-mail-ollama`),
korpus prompt injection, E2E panelu.
