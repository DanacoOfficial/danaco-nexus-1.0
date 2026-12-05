<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           design/brand/nexus-one/design-system/accessibility.md -->
<!-- Responsibility:   Documents accessibility.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus One — Dostępność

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

|                         |                                                                                                                                                      |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Tytuł**               | Dostępność                                                                                                                                           |
| **Klasa dokumentu**     | Specyfikacja docelowa                                                                                                                                |
| **Odbiorcy**            | projektant interfejsu · deweloper WebUI i portali · recenzent dostępności                                                                            |
| **Przeznaczenie**       | Zbiera wymagania dostępności systemu projektowego Nexus One i sposób ich weryfikacji.                                                                |
| **Zakres**              | wymagania WCAG 2.2, realizacja, weryfikacja                                                                                                          |
| **Poza zakresem**       | audyt dostępności stron produktu — [Stan weryfikacji](../../../../docs/architecture/nexus-one/validation/gates.md)                                                             |
| **Dokument nadrzędny**  | [System projektowy Nexus One — dokumentacja](README.md)                                                                                              |
| **Dokumenty powiązane** | [Kolor](color.md) · [Komponenty](components.md) · [Testy](testing.md) · [Ruch](motion.md)                                                            |
| **Źródła normatywne**   | `system-projektowy/packages/tokens/test/contrast.test.ts` · `system-projektowy/tests/visual/accessibility.spec.ts` · `system-projektowy/.storybook/` |
| **Zasada nadrzędna**    | Każde wymaganie ma realizację w systemie i sposób weryfikacji w teście albo przeglądzie.                                                             |

---

## Spis treści

1. [Wymagania i weryfikacja](#1-wymagania-i-weryfikacja)

---

## 1. Wymagania i weryfikacja

| Wymaganie                                                                                    | Realizacja                                                                                            | Weryfikacja                                        |
| -------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- | -------------------------------------------------- |
| Kontrast tekstu co najmniej 4,5:1, elementów interfejsu co najmniej 3:1 (WCAG 1.4.3, 1.4.11) | role kolorów i `requiredPairs`                                                                        | `packages/tokens/test/contrast.test.ts` (4 motywy) |
| Widoczny fokus (2.4.7, 2.4.11)                                                               | `outline` 2 px `border.focus` z odsunięciem 2 px, także w shadow DOM                                  | test wizualny, przegląd                            |
| Obsługa klawiatury (2.1.1)                                                                   | wzorce WAI-ARIA dla menu, zakładek, dialogu                                                           | testy przeglądarkowe Lit i React                   |
| Nazwy dostępne (4.1.2)                                                                       | `label` obowiązkowy dla pól i przycisków ikonowych                                                    | testy komponentów                                  |
| Informacja nie tylko kolorem (1.4.1)                                                         | ikona tonu w alertach, tekst w znacznikach                                                            | przegląd                                           |
| Ograniczenie ruchu (2.3.3)                                                                   | `prefers-reduced-motion`                                                                              | test wyjścia CSS                                   |
| Zmiana rozmiaru tekstu do 200% (1.4.4)                                                       | jednostki `px` w tokenach skalują się z zoomem przeglądarki; brak stałych wysokości kontenerów tekstu | przegląd                                           |
| Storybook                                                                                    | dodatek a11y (axe) z `test: 'error'`                                                                  | `build-storybook` i test-runner                    |

---

_Koniec dokumentu. Dostępność — Specyfikacja docelowa, wersja 1.0, 2026-10-12._

---

_Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski_
_© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz._
_Warunki korzystania: [Licencja produktu](../../../../LICENSE). Kontakt: support@danaco-group.pl_

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
