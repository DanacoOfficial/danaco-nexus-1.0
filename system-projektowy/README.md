# Nexus Design System

Tokens, themes, motion, components (Lit + React) and brand assets for **Nexus One**.

| Package         | Purpose                                                                                                            |
| --------------- | ------------------------------------------------------------------------------------------------------------------ |
| `@nexus/tokens` | W3C design tokens → CSS custom properties, Tailwind 4 theme, TypeScript, Chromium C++ header; WCAG contrast checks |
| `@nexus/styles` | Component and motion CSS shared by both implementations; motion lint                                               |
| `@nexus/lit`    | `<nx-*>` web components for Chromium WebUI                                                                         |
| `@nexus/react`  | React components for the web portals                                                                               |
| `@nexus/brand`  | Logo sources (4 directions, selected mark) and the asset generator                                                 |

## Requirements

Node.js ≥ 24, pnpm 12, `rsvg-convert` (librsvg), ImageMagick 7 (`magick`), `clang++` (header compile test),
Chromium for Playwright (`pnpm exec playwright install chromium`).

## Commands

```bash
pnpm install
pnpm build              # tokens, styles, lit, react, brand assets
pnpm lint && pnpm typecheck
pnpm test               # unit + browser component tests, coverage threshold 95%
pnpm test:visual        # visual parity (Lit vs React) and axe, 4 themes
pnpm storybook          # http://localhost:6006
```

Documentation: [docs/design-system](docs/design-system/README.md).
