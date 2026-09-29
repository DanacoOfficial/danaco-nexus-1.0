# Tokeny

## Warstwy

| Warstwa             | Pliki                                             | Przykład                                                  | Kto używa                               |
| ------------------- | ------------------------------------------------- | --------------------------------------------------------- | --------------------------------------- |
| Prymitywy           | `packages/tokens/tokens/primitives/*.json`        | `palette.violet.600`, `space.400`, `motion.duration.fast` | tylko tokeny semantyczne i dokumentacja |
| Semantyczne wspólne | `tokens/semantic/*.json`                          | `shadow.3`, `elevation.menu`                              | komponenty                              |
| Semantyczne motywu  | `tokens/themes/{light,dark,amoled,midnight}.json` | `color.bg.canvas`, `color.accent.default`                 | komponenty                              |

Format: W3C Design Tokens (`$value`, `$type`, `$description`), wymiary jako `{ "value": 8, "unit": "px" }`.
Test `every token declares a W3C $type` odrzuca token bez typu; test `all themes define exactly the same
semantic tokens` odrzuca motyw z brakującym tokenem.

## Wyjścia budowy (`pnpm -C packages/tokens build`)

| Plik                                     | Format                                                                                             | Konsument                                        |
| ---------------------------------------- | -------------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| `dist/css/tokens.css`                    | zmienne `--nx-*`; motywy przez `[data-nx-theme]`, `prefers-color-scheme`, `prefers-reduced-motion` | portale, WebUI, Storybook                        |
| `dist/tailwind/theme.css`                | `@theme inline` Tailwind 4, domyślna paleta Tailwind wyczyszczona                                  | portale React                                    |
| `dist/ts/tokens.js` + `.d.ts`            | wartości per motyw, `cssVar()`, `tokenValue()`, unie typów ścieżek                                 | kod TypeScript                                   |
| `dist/chromium/nexus_design_tokens.h`    | `SkColor` per motyw, stałe `k*Dip`, `k*Ms` (C++20)                                                 | mikser kolorów ramy (`//nexus/browser/ui/color`) |
| `dist/chromium/nexus_design_tokens.json` | kolory per motyw                                                                                   | testy kontrastu, narzędzia                       |

Nagłówek C++ jest kompilowany w teście (`clang++ -std=c++20 -Werror`) z asercjami `static_assert`.

## Dodawanie tokenu

1. Czy istniejąca rola wystarcza? Nowy token tylko dla nowej roli, nie dla nowego koloru.
2. Dodaj token do wszystkich czterech motywów (test równości zbiorów).
3. Jeśli to kolor tekstu lub obramowania — dopisz parę do `requiredPairs` w `src/contrast.ts`.
4. `pnpm test` — kontrast, kompilacja C++, brak nierozwiązanych referencji.
