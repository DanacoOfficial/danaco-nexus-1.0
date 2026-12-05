<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-one/0018-frontend-toolchain.md -->
<!-- Responsibility:   Documents 0018-frontend-toolchain.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus One — Narzędzia warstwy klienckiej: TypeScript, Vitest, pnpm

| | |
|---|---|
| **Produkt** | Nexus One |
| **Rodzaj** | Przeglądarka internetowa z asystentem Nexus |
| **Opis** | Nexus One jest przeglądarką opartą na Chromium (nakładka łatek i własny kod) z kontem Nexus Home, asystentem Nexus, plikami w chmurze Nexus, synchronizacją danych i własnym systemem projektowym. |
| **Producent** | Danaco Holding Group Sp. z o.o. |
| **Twórca** | Danaco Holding Group Sp. z o.o. (Dariusz Naharnowicz) |
| **Wersja** | 1.0 |
| **Status** | Deweloperski |
| **Data** | 2026-10-12 |

**Informacje szczegółowe dokumentu:**

| | |
|---|---|
| **Tytuł** | Narzędzia warstwy klienckiej: TypeScript, Vitest, pnpm |
| **Klasa dokumentu** | Specyfikacja docelowa |
| **Status decyzji** | Przyjęta (2026-09-29) |
| **Odbiorcy** | deweloper |
| **Przeznaczenie** | Ustala kompilator, narzędzia testowe i menedżer pakietów dla kodu TypeScript w repozytorium. |
| **Zakres** | wersja kompilatora, testy jednostkowe, testy komponentów, testy wizualne, menedżer pakietów, rozwiązywanie źródeł w repozytorium |
| **Poza zakresem** | polityki łańcucha dostaw pnpm — [Polityki łańcucha dostaw pnpm](0036-pnpm-supply-chain-policies.md) |
| **Dokument nadrzędny** | [Rejestr decyzji](decisions.md) |
| **Dokumenty powiązane** | [Polityki łańcucha dostaw pnpm](0036-pnpm-supply-chain-policies.md) · [Budowa stron WebUI i panel boczny](0026-webui-build-and-side-panel.md) |
| **Źródła normatywne** | `sync/package.json` · `przegladarka/webui/package.json` · `system-projektowy/package.json` |
| **Zasada nadrzędna** | Testy komponentów działają w prawdziwym silniku Blink, a nie w emulatorze DOM. |

---

## Spis treści

1. [Kontekst i problem](#1-kontekst-i-problem)
2. [Decyzja](#2-decyzja)
3. [Konsekwencje](#3-konsekwencje)

---

## 1. Kontekst i problem

Stan ekosystemu z 2026-09-29: TypeScript 7.0 (kompilator natywny) jest wydany, ale `typescript-eslint` 8.71 obsługuje
tylko wersje `typescript` poniżej 6.1. Testy komponentów webowych (Shadow DOM, `<dialog>`, `ElementInternals`, fokus)
w emulatorach DOM dają fałszywe wyniki: `attachInternals()` w happy-dom 20.14 nie wiąże elementu z formularzem.

---

## 2. Decyzja

| Obszar | Wybór | Uzasadnienie |
|---|---|---|
| Kompilator | TypeScript 6.0.x w trybie `strict` z `exactOptionalPropertyTypes` i `noUncheckedIndexedAccess` | zgodność z `typescript-eslint`; migracja do wersji 7 po wsparciu narzędzi |
| Testy jednostkowe | Vitest 5 | natywne ESM, projekty, pokrycie `v8` |
| Testy komponentów | Vitest w trybie przeglądarkowym z Playwright (Chromium) | prawdziwy silnik Blink, ten sam co w przeglądarce Nexus |
| Testy wizualne | Playwright Test (`toHaveScreenshot`) | porównanie pikseli z tolerancją `maxDiffPixelRatio` |
| Menedżer pakietów | pnpm 12 z obszarem roboczym | ścisłe zależności, szybka instalacja |
| Rozwiązywanie źródeł | warunek eksportu `nexus-source` (TypeScript `customConditions`, Vite `resolve.conditions`) | testy i sprawdzanie typów na źródłach bez wcześniejszej budowy pakietów |

---

## 3. Konsekwencje

- Testy komponentów odzwierciedlają zachowanie w Chromium.
- Testy komponentów wymagają przeglądarki: kontrola wydań i środowisko lokalne instalują Chromium przez `playwright install --with-deps chromium`.

---

*Koniec dokumentu. Narzędzia warstwy klienckiej: TypeScript, Vitest, pnpm — Specyfikacja docelowa, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
