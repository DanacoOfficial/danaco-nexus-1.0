# @nexus-mail/design-system

Tokeny w formacie W3C Design Tokens (DTCG), komponenty web (React) i React Native oraz katalog Storybook. Księga systemu:
`dokumentacja/system-projektowy/` w korzeniu repozytorium Nexus Mail.

## Zawartość

| Ścieżka                           | Rola                                                                                                                              |
| --------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `tokens/primitives.tokens.json`   | paleta, typografia, odstępy, promienie, rozmiary kontrolek, warstwy, ruch                                                         |
| `tokens/themes/*.tokens.json`     | role semantyczne czterech motywów: `light`, `dark`, `amoled`, `midnight`; każdy motyw definiuje ten sam zestaw (test to sprawdza) |
| `scripts/build-tokens.mjs`        | Style Dictionary: `dist/css/tokens.css`, `dist/ts/tokens.js`, `dist/native/tokens.js`                                             |
| `src/themes.ts`                   | wymagania kontrastu WCAG 2.2 AA, egzekwowane przez `src/themes.test.ts`                                                           |
| `src/web`                         | komponenty web; każdy ma plik `.css` z przedrostkiem klas `nm-<komponent>-`, `styles.css` je zbiera                               |
| `src/native`                      | komponenty React Native; motyw przez `ThemeProvider` i `createNativeTheme`                                                        |
| `src/test-support/theme-grid.tsx` | pokazuje komponent w czterech motywach (stories i testy wizualne)                                                                 |
| `visual/`                         | testy wizualne Storybooka: każda story w czterech motywach                                                                        |

Eksporty: `./web` (kod), `./web.css` (style), `./tokens.css`, `./tokens`, `./native` (tokeny dla React Native), `./native-ui` (komponenty React Native).

## Polecenia

```bash
pnpm --filter @nexus-mail/design-system build              # tokeny, komponenty web i React Native
pnpm --filter @nexus-mail/design-system typecheck
pnpm test:cov                                              # testy jednostkowe z korzenia monorepo
pnpm --filter @nexus-mail/design-system storybook          # http://127.0.0.1:13106
pnpm --filter @nexus-mail/design-system build-storybook    # storybook-static/ (wymagane przez testy wizualne)
pnpm --filter @nexus-mail/design-system test:visual        # porównanie z obrazami wzorcowymi w visual/__screenshots__
```

Pierwszy przebieg testów wizualnych: `pnpm --filter @nexus-mail/design-system test:visual --update-snapshots` tworzy obrazy wzorcowe, które po obejrzeniu trafiają do repozytorium.

## Storybook

Stories leżą obok komponentów (`src/**/*.stories.tsx`). Przełącznik motywu na pasku narzędzi ustawia `data-theme`; każdy komponent ma też story `AllThemes`
z czterema motywami obok siebie. Interakcje (klawiatura, otwieranie i zamykanie okien, wybór kontaktu) są funkcjami `play` na stories.
Podgląd wczytuje `dist/css/tokens.css`, więc najpierw `build`.

## Komponenty React Native

Test jednostkowy nie uruchamia React Native: `src/native/test-support/react-native-stub.tsx` podstawia elementy DOM za komponenty biblioteki
(`vi.mock('react-native', …)`). Komponenty nie animują się; fokus i kolejność czytania zapewnia platforma, a cele dotyku mają co najmniej 44 pt.

## Logo

`Logo` przyjmuje znak jako parametr (`LogoMark` z `logo-mark.json`, który generuje `@nexus-mail/brand`), więc wybór znaku nie zmienia komponentów.
