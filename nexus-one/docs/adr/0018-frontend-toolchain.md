---
status: accepted
date: 2026-09-29
decision-makers: Nexus One Engineering
---

# ADR-0018. Narzędzia frontendowe: TypeScript 6.0, Vitest 5 w trybie przeglądarkowym, pnpm

## Kontekst i problem

Stan ekosystemu na 2026-09-29: TypeScript 7.0 (kompilator natywny) jest wydany, ale `typescript-eslint` 8.71
obsługuje `typescript <6.1`. Testy komponentów web (Shadow DOM, `<dialog>`, `ElementInternals`, fokus)
w emulatorach DOM (happy-dom) dają fałszywe wyniki — sprawdzone: `attachInternals()` w happy-dom 20.14 nie
wiąże elementu z formularzem.

## Decyzja

| Obszar | Wybór | Uzasadnienie |
|---|---|---|
| Kompilator | TypeScript 6.0.x, `strict`, `exactOptionalPropertyTypes`, `noUncheckedIndexedAccess` | zgodność z typescript-eslint; migracja do 7.x po wsparciu linterów |
| Testy jednostkowe | Vitest 5 | natywne ESM, projekty, pokrycie v8 |
| Testy komponentów | Vitest browser mode + Playwright (Chromium) | prawdziwy silnik Blink, ten sam co w przeglądarce Nexus |
| Testy wizualne | Playwright Test (`toHaveScreenshot`) | porównanie pikseli, tolerancja `maxDiffPixelRatio` |
| Menedżer pakietów | pnpm 12, workspace | ścisłe zależności, szybka instalacja |
| Rozwiązywanie źródeł w monorepo | warunek eksportu `nexus-source` (TS `customConditions`, Vite `resolve.conditions`) | testy i typecheck na źródłach bez wcześniejszego budowania pakietów |

## Konsekwencje

- Dobre: testy komponentów odzwierciedlają zachowanie w Chromium.
- Złe: testy komponentów wymagają przeglądarki (CI instaluje Chromium przez `playwright install --with-deps chromium`).
