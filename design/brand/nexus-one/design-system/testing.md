<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           design/brand/nexus-one/design-system/testing.md -->
<!-- Responsibility:   Documents testing.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus One — Testy systemu projektowego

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

**Informacje szczegółowe dokumentu:**

|                         |                                                                                                                          |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| **Tytuł**               | Testy systemu projektowego                                                                                               |
| **Klasa dokumentu**     | Stan wdrożenia                                                                                                           |
| **Odbiorcy**            | deweloper systemu projektowego · autor wydań                                                                             |
| **Przeznaczenie**       | Opisuje rodzaje testów systemu projektowego Nexus One, ich polecenia, środowiska i zasadę aktualizacji obrazów bazowych. |
| **Zakres**              | testy jednostkowe, komponentowe, wizualne, pokrycie, aktualizacja obrazów bazowych                                       |
| **Poza zakresem**       | testy przeglądarki i usług — [Stan weryfikacji](../../../../docs/architecture/nexus-one/validation/gates.md)                                       |
| **Dokument nadrzędny**  | [System projektowy Nexus One — dokumentacja](README.md)                                                                  |
| **Dokumenty powiązane** | [Komponenty](components.md) · [Dostępność](accessibility.md) · [Zasady projektowe](principles.md)                        |
| **Źródła normatywne**   | `system-projektowy/vitest.config.ts` · `system-projektowy/playwright.config.ts` · `system-projektowy/tests/visual/`      |
| **Zasada nadrzędna**    | Obie implementacje komponentów przechodzą te same testy wizualne z jednym obrazem bazowym na motyw.                      |

---

## Spis treści

1. [Rodzaje testów](#1-rodzaje-testów)
2. [Aktualizacja obrazów bazowych](#2-aktualizacja-obrazów-bazowych)

---

## 1. Rodzaje testów

| Rodzaj       | Polecenie                                          | Środowisko                                  | Zakres                                                                                                |
| ------------ | -------------------------------------------------- | ------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| Jednostkowe  | `pnpm test` (projekty `tokens`, `styles`, `brand`) | Node                                        | kontrast, renderery tokenów, kompilacja nagłówka C++, lint ruchu, spójność tokenów, generator assetów |
| Komponentowe | `pnpm test` (projekty `lit`, `react`)              | Chromium (Vitest browser mode i Playwright) | zachowanie, ARIA, klawiatura, formularze                                                              |
| Wizualne     | `pnpm test:visual`                                 | Chromium (Playwright)                       | 10 sekcji × 4 motywy × 2 implementacje, wspólna baza obrazów                                          |
| Pokrycie     | `pnpm test`                                        | v8                                          | próg 95% linii, gałęzi, funkcji i instrukcji (`vitest.config.ts`)                                     |

---

## 2. Aktualizacja obrazów bazowych

Po zamierzonej zmianie wyglądu: `pnpm test:visual --project=lit --update-snapshots`, a następnie `pnpm test:visual --project=react` (React musi przejść bez aktualizacji, bo to dowód zgodności implementacji).
Obrazy są generowane z dołączonym fontem Inter (fixture), więc nie zależą od fontów systemu.

---

_Koniec dokumentu. Testy systemu projektowego — Stan wdrożenia, wersja 1.0, 2026-10-12._

---

_Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski_
_© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz._
_Warunki korzystania: [Licencja produktu](../../../../LICENSE). Kontakt: support@danaco-group.pl_

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
