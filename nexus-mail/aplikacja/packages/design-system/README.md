# @nexus-mail/design-system

Tokeny Nexus Mail Design System w formacie W3C Design Tokens (DTCG).

- `tokens/primitives.tokens.json` — paleta (w tym gradient marki Danaco Nexus), typografia, odstępy,
  promienie, ruch (czasy i krzywe).
- `tokens/themes/*.tokens.json` — tokeny semantyczne czterech motywów: `light`, `dark`, `amoled`,
  `midnight`. Każdy motyw definiuje ten sam zestaw ról (test to sprawdza).
- `scripts/build-tokens.mjs` — Style Dictionary buduje `dist/css/tokens.css` (zmienne `--nm-*`,
  motyw przez atrybut `data-theme`, `prefers-reduced-motion` zeruje czasy animacji),
  `dist/ts/tokens.js` (web) i `dist/native/tokens.js` (React Native, liczby zamiast jednostek).
- `src/themes.ts` — wymagania kontrastu WCAG 2.2 AA: każda rola tekstu na każdym tle 4,5:1,
  obramowania, fokus i wypełnienie akcentu 3:1. Test `src/themes.test.ts` je egzekwuje.

## Polecenia

```bash
pnpm --filter @nexus-mail/design-system build
pnpm test:cov
```

## Storybook

Stories leżą obok komponentów (`src/**/*.stories.tsx`), konfiguracja w `.storybook/`. Przełącznik
motywu (pasek narzędzi) ustawia `data-theme` na elemencie głównym, jak aplikacje. Podgląd wczytuje
`dist/css/tokens.css`, więc najpierw `build`.

```bash
pnpm --filter @nexus-mail/design-system storybook        # dev: http://127.0.0.1:13106
pnpm --filter @nexus-mail/design-system build-storybook  # wynik: storybook-static/
```
