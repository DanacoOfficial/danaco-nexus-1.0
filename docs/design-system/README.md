# Nexus Mail Design System

Źródło: `nexus-mail/packages/design-system` (ADR-0009), marka: `nexus-mail/packages/brand` (ADR-0013).

## Warstwy

| Warstwa | Plik | Zawartość |
|---|---|---|
| Prymitywy | `tokens/primitives.tokens.json` (W3C DTCG) | paleta z gradientem marki Danaco Nexus, typografia, odstępy, promienie, czasy i krzywe ruchu |
| Role semantyczne | `tokens/themes/{light,dark,amoled,midnight}.tokens.json` | tła `bg.{canvas, surface, raised, subtle, selected, hover}`, tekst `text.{primary, secondary, tertiary, accent, danger, success, warning}`, akcent `accent.{fill, …}`, obramowania `border.{default, strong, focus}` — ten sam zestaw w każdym motywie |
| Wyjścia | `scripts/build-tokens.mjs` (Style Dictionary) | `dist/css/tokens.css` (zmienne `--nm-*`, motyw przez `data-theme`), `dist/ts/tokens.js` (web), `dist/native/tokens.js` (React Native — liczby zamiast jednostek) |
| Komponenty web | `src/web` | lista wiadomości (wirtualizowana, z awatarami i formatowaniem dat), style bazowe `web.css` |

Klasy Tailwind aplikacji (`bg-canvas`, `text-muted`, `border-line`, `text-accent`, `text-danger`, …)
wskazują na zmienne `--nm-*`, więc zmiana motywu nie wymaga przebudowy.

## Motywy

| Motyw | Zastosowanie |
|---|---|
| Light | domyślny w dzień |
| Dark | ciemny z szarościami, `prefers-color-scheme: dark` |
| AMOLED | czysta czerń tła — oszczędność energii na ekranach OLED |
| Midnight | granatowy, zgodny z kolorystyką Danaco Nexus |

## Zasady jakości (egzekwowane testami)

- **Kontrast WCAG 2.2 AA** (`src/themes.test.ts`): każda rola tekstu na każdym tle ≥ 4,5:1;
  obramowania, fokus i wypełnienie akcentu ≥ 3:1 — we wszystkich czterech motywach.
- **Kompletność**: każdy motyw definiuje wszystkie role (`src/tokens.test.ts`).
- **Ruch**: animacje wyłącznie `transform` i `opacity`; `prefers-reduced-motion` zeruje czasy.
- **Fokus**: widoczny pierścień `--nm-focus` na każdym elemencie interaktywnym.

## Marka

`packages/brand/scripts/build-logos.py` generuje logo (pełne, sygnet, monochrom, jasne i ciemne SVG)
z plików źródłowych; `build-assets.py` — favicon, ICO, ICNS, PNG, Android adaptive, iOS AppIcon,
splash, ikony sklepów i BIMI (SVG Tiny PS).

## Storybook

Katalog komponentów pakietu `@nexus-mail/design-system` (Storybook 10, `@storybook/react-vite`):
`MessageList` (pusta, kilka wiadomości, 10 000 wiadomości z wirtualizacją, nieprzeczytane i oznaczone),
`Avatar` (warianty) i strona tokenów (kolory, paleta, typografia, odstępy każdego motywu). Przełącznik
motywu na pasku narzędzi ustawia atrybut `data-theme` elementu głównego — tak jak aplikacje.

```bash
. env.sh && cd nexus-mail
pnpm --filter @nexus-mail/design-system build              # tokens.css, wymagany przez podgląd
pnpm --filter @nexus-mail/design-system storybook          # http://127.0.0.1:13106
pnpm --filter @nexus-mail/design-system build-storybook    # wynik: packages/design-system/storybook-static
```

## Stan

Tokeny, motywy, kontrast i lista wiadomości są gotowe i używane przez webmail, Account Center, portal
i aplikację mobilną (`dist/native`). Katalog komponentów: Storybook (wyżej). Testy wizualne — `PROGRESS.md`, F3.
