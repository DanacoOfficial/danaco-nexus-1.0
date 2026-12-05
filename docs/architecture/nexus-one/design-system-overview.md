<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           design/brand/nexus-one/design-system-overview.md -->
<!-- Responsibility:   Documents design-system-overview.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# system-projektowy — System projektowy Nexus One

|               |                                                                                                                                                                                                    |
| ------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Produkt**   | Nexus One                                                                                                                                                                                          |
| **Rodzaj**    | Przeglądarka internetowa z asystentem Nexus                                                                                                                                                        |
| **Opis**      | Nexus One jest przeglądarką opartą na Chromium (nakładka łatek i własny kod) z kontem Nexus Home, asystentem Nexus, plikami w chmurze Nexus, synchronizacją danych i własnym systemem projektowym. |
| **Producent** | Danaco Holding Group Sp. z o.o.                                                                                                                                                                    |
| **Twórca**    | Danaco Holding Group Sp. z o.o. (Dariusz Naharnowicz)                                                                                                                                              |
| **Wersja**    | 1.0                                                                                                                                                                                                |
| **Status**    | Deweloperski                                                                                                                                                                                       |
| **Data**      | 2026-10-12                                                                                                                                                                                         |

## Cel

Tokeny, motywy, ruch, komponenty (Lit i React) oraz zasoby marki Nexus One. Jedna definicja wyglądu jest wspólna dla ramy przeglądarki (nagłówek C++ z tokenami), stron WebUI (komponenty Lit) i portali (komponenty React).

## Kto korzysta

Projektanci interfejsu, dewelopersi WebUI przeglądarki i portali oraz autorzy wydań (zasoby marki). Dokumentacja: [System projektowy Nexus One — dokumentacja](../../../design/brand/nexus-one/design-system/guide.md).

## Wykaz

| Plik/katalog                                                                                                                                 | Rola                                                                                            | Kto tworzy | Trwały |
| -------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- | ---------- | ------ |
| `README.md`                                                                                                                                  | ten wykaz, wymagania i polecenia                                                                | człowiek   | tak    |
| `packages/`                                                                                                                                  | pakiety `@nexus/tokens`, `@nexus/styles`, `@nexus/lit`, `@nexus/react`, `@nexus/brand`          | człowiek   | tak    |
| `docs/`                                                                                                                                      | dokumentacja systemu projektowego                                                               | człowiek   | tak    |
| `stories/`                                                                                                                                   | opisy Storybooka: wprowadzenie, podstawy, komponenty                                            | człowiek   | tak    |
| `.storybook/`                                                                                                                                | konfiguracja Storybooka                                                                         | człowiek   | tak    |
| `tests/`                                                                                                                                     | testy wizualne zgodności Lit i React oraz dostępności                                           | człowiek   | tak    |
| `test-setup/`                                                                                                                                | przygotowanie testów: świeża budowa tokenów                                                     | człowiek   | tak    |
| `types/`                                                                                                                                     | deklaracje typów zasobów                                                                        | człowiek   | tak    |
| `.github/`                                                                                                                                   | właściciele kodu, szablony zgłoszeń i zmian, konfiguracja Dependabot                            | człowiek   | tak    |
| `package.json`, `pnpm-workspace.yaml`, `pnpm-lock.yaml`                                                                                      | obszar roboczy pnpm i polityki łańcucha dostaw                                                  | pnpm       | tak    |
| `tsconfig.base.json`, `tsconfig.json`, `eslint.config.js`, `vitest.config.ts`, `playwright.config.ts`, `.prettierrc.json`, `.prettierignore` | wspólna konfiguracja narzędzi                                                                   | człowiek   | tak    |
| `release-please-config.json`, `.release-please-manifest.json`, `CHANGELOG.md`                                                                | konfiguracja release-please (nieużywana bez GitHub Actions) i dziennik zmian prowadzony ręcznie | człowiek   | tak    |
| `CODEOWNERS`                                                                                                                                 | właściciele katalogów kodu                                                                      | człowiek   | tak    |
| `LICENSE`                                                                                                                                    | licencja produktu                                                                               | człowiek   | tak    |
| `.gitignore`                                                                                                                                 | wyłączenia z gita                                                                               | człowiek   | tak    |

## 1. Pakiety

| Pakiet          | Przeznaczenie                                                                                                           |
| --------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `@nexus/tokens` | tokeny W3C zamieniane na zmienne CSS, motyw Tailwind 4, TypeScript i nagłówek C++ dla Chromium; kontrola kontrastu WCAG |
| `@nexus/styles` | CSS komponentów i ruchu wspólny dla obu implementacji; kontrola ruchu                                                   |
| `@nexus/lit`    | komponenty `<nx-*>` dla WebUI Chromium                                                                                  |
| `@nexus/react`  | komponenty React dla portali                                                                                            |
| `@nexus/brand`  | źródła znaku (cztery kierunki, wybrany znak) i generator zasobów                                                        |

## 2. Wymagania

Node.js 24 lub nowszy, pnpm 12, `rsvg-convert` (librsvg), ImageMagick 7 (`magick`), `clang++` (test kompilacji nagłówka) i Chromium dla Playwright (`pnpm exec playwright install chromium`).

## 3. Polecenia

```bash
pnpm install
pnpm build              # tokeny, style, Lit, React, zasoby marki
pnpm lint && pnpm typecheck
pnpm test               # testy jednostkowe i komponentowe w przeglądarce, próg pokrycia 95%
pnpm test:visual        # zgodność wizualna (Lit i React) oraz axe, 4 motywy
pnpm storybook          # http://localhost:6006
```

## Sprzątanie

`node_modules/`, `dist/` pakietów, raporty Playwright i pokrycia są poza repozytorium (`.gitignore`); usuwa się je przez kosz. Obrazy bazowe w `tests/visual/__snapshots__` aktualizuje się tylko po zamierzonej zmianie wyglądu
([Testy](../../../design/brand/nexus-one/design-system/testing.md)).

---

_Koniec dokumentu. system-projektowy — System projektowy Nexus One — Nawigacja, wersja 1.0, 2026-10-12._

---

_Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski_
_© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz._
_Warunki korzystania: [Licencja produktu](../../../LICENSE). Kontakt: support@danaco-group.pl_

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
