# Dostępność

| Wymaganie                                                        | Realizacja                                                                                            | Weryfikacja                                        |
| ---------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- | -------------------------------------------------- |
| Kontrast tekstu ≥ 4,5:1, elementów UI ≥ 3:1 (WCAG 1.4.3, 1.4.11) | role kolorów + `requiredPairs`                                                                        | `packages/tokens/test/contrast.test.ts` (4 motywy) |
| Widoczny fokus (2.4.7, 2.4.11)                                   | `outline` 2 px `border.focus` + offset 2 px, także w shadow DOM                                       | test wizualny, przegląd                            |
| Obsługa klawiatury (2.1.1)                                       | wzorce WAI-ARIA dla menu, zakładek, dialogu                                                           | testy przeglądarkowe Lit i React                   |
| Nazwy dostępne (4.1.2)                                           | `label` obowiązkowy dla pól i przycisków ikonowych                                                    | testy komponentów                                  |
| Informacja nie tylko kolorem (1.4.1)                             | ikona tonu w alertach, tekst w znacznikach                                                            | przegląd                                           |
| Ograniczenie ruchu (2.3.3)                                       | `prefers-reduced-motion`                                                                              | test wyjścia CSS                                   |
| Zmiana rozmiaru tekstu do 200% (1.4.4)                           | jednostki `px` w tokenach skalują się z zoomem przeglądarki; brak stałych wysokości kontenerów tekstu | przegląd                                           |
| Storybook                                                        | addon a11y (axe) z `test: 'error'`                                                                    | `build-storybook` + test-runner                    |
