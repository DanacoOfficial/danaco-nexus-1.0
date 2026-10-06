# Testy

| Rodzaj       | Polecenie                                          | Środowisko                                  | Zakres                                                                                                |
| ------------ | -------------------------------------------------- | ------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| Jednostkowe  | `pnpm test` (projekty `tokens`, `styles`, `brand`) | Node                                        | kontrast, renderery tokenów, kompilacja nagłówka C++, lint ruchu, spójność tokenów, generator assetów |
| Komponentowe | `pnpm test` (projekty `lit`, `react`)              | Chromium (Vitest browser mode + Playwright) | zachowanie, ARIA, klawiatura, formularze                                                              |
| Wizualne     | `pnpm test:visual`                                 | Chromium (Playwright)                       | 10 sekcji × 4 motywy × 2 implementacje, wspólna baza obrazów                                          |
| Pokrycie     | `pnpm test`                                        | v8                                          | próg 95% linii, gałęzi, funkcji i instrukcji (`vitest.config.ts`)                                     |

Aktualizacja obrazów bazowych po zamierzonej zmianie wyglądu:
`pnpm test:visual --project=lit --update-snapshots`, a następnie `pnpm test:visual --project=react`
(React musi przejść bez aktualizacji — to dowód zgodności implementacji).
Obrazy są generowane z dołączonym fontem Inter (fixture), więc nie zależą od fontów systemu.
