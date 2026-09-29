# Ruch

## Czasy i krzywe

| Token                        | Wartość                           | Zastosowanie                                  |
| ---------------------------- | --------------------------------- | --------------------------------------------- |
| `motion.duration.instant`    | 0 ms                              | zmiany bez animacji                           |
| `motion.duration.fast`       | 120 ms                            | hover, press, checkbox, menu                  |
| `motion.duration.moderate`   | 200 ms                            | przełącznik, zakładki, dialog, toast, wyjścia |
| `motion.duration.slow`       | 300 ms                            | panel boczny, przejście widoku                |
| `motion.duration.deliberate` | 450 ms                            | pierwsze uruchomienie, ilustracje             |
| `motion.easing.standard`     | `cubic-bezier(0.2, 0, 0, 1)`      | ruch wewnątrz ekranu                          |
| `motion.easing.decelerate`   | `cubic-bezier(0.05, 0.7, 0.1, 1)` | wejścia                                       |
| `motion.easing.accelerate`   | `cubic-bezier(0.3, 0, 0.8, 0.15)` | wyjścia poza ekran                            |
| `motion.easing.exit`         | `cubic-bezier(0.4, 0, 1, 1)`      | znikanie                                      |

## Choreografia

1. **Wejście**: `opacity 0 → 1` + przesunięcie `motion.distance.md` (8 px) lub skala `motion.scale.enter` (0,96) w kierunku docelowej pozycji; krzywa `decelerate`.
2. **Wyjście**: tylko `opacity`, 2/3 czasu wejścia, krzywa `exit` — element „ustępuje”, nie „odjeżdża”.
3. **Kontener przed treścią**: panel wjeżdża (`slow`), jego lista pojawia się z opóźnieniem `motion.stagger` (30 ms) na element (`.nx-stagger`, `--nx-index`).
4. **Źródło ruchu**: menu skaluje się od punktu zakotwiczenia (`--nx-menu-origin`), sidebar wjeżdża od krawędzi, po której leży.
5. **Jedna animacja naraz** w danym obszarze; hover nie animuje się w trakcie wejścia.

| Animacja          | Klasa / miejsce                                                                         | Właściwości                  |
| ----------------- | --------------------------------------------------------------------------------------- | ---------------------------- |
| Przejście widoków | `.nx-view-enter`, `.nx-view-exit`, `::view-transition-*`                                | opacity + translateY         |
| Hover             | warstwa stanu `::before`, `.nx-hover-lift`, karta interaktywna                          | opacity, scale, translateY   |
| Otwieranie paneli | `.nx-panel[data-side][data-state]`                                                      | opacity + translateX         |
| Sidebar           | ten sam mechanizm `.nx-panel` (WebUI) i animacja `views::` z tymi samymi czasami (rama) | transform                    |
| Menu kontekstowe  | `.nx-menu` (`nx-menu-in`)                                                               | opacity + scale              |
| Dialog            | `nx-dialog-in`, `::backdrop`                                                            | opacity + translateY + scale |
| Toast             | `nx-toast-in`                                                                           | opacity + translateY         |

## Reguła transform/opacity

Animowane mogą być tylko `transform` i `opacity` (kompozytor, bez layoutu i malowania). Kolor, cień i
rozmiar zmieniają się natychmiast albo przez nakładkę z animowaną przezroczystością (cień karty
interaktywnej: `::after` z `elevation.raised`, `opacity 0 → 1`). Wskaźnik zakładek ma szerokość 1 px
i jest skalowany (`scaleX`) — zmiana szerokości też jest transformacją. Egzekwuje to test
`animate only transform and opacity`.

## Ograniczenie ruchu

`@media (prefers-reduced-motion: reduce)`: `motion.distance.*` = 0, `motion.scale.*` = 1, stagger = 0,
`slow`/`deliberate` skrócone do `moderate`. Zanikanie zostaje (nie wywołuje objawów przedsionkowych).
Spinner zamienia obrót na pulsowanie przezroczystości.
