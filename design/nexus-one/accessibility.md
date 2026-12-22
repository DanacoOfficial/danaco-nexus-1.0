# Nexus One — Dostępność

---

## Spis treści

1. [Wymagania i weryfikacja](#1-wymagania-i-weryfikacja)

---

## 1. Wymagania i weryfikacja

| Wymaganie                                                                                    | Realizacja                                                                                            | Weryfikacja                                        |
| -------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- | -------------------------------------------------- |
| Kontrast tekstu co najmniej 4,5:1, elementów interfejsu co najmniej 3:1 (WCAG 1.4.3, 1.4.11) | role kolorów i `requiredPairs`                                                                        | test kontrastu (4 motywy) |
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
