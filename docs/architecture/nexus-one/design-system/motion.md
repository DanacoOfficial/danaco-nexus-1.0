<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/architecture/nexus-one/design-system/motion.md -->
<!-- Responsibility:   Documents motion.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus One — Ruch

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

|                         |                                                                                                                                                                                |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Tytuł**               | Ruch                                                                                                                                                                           |
| **Klasa dokumentu**     | Specyfikacja docelowa                                                                                                                                                          |
| **Odbiorcy**            | projektant interfejsu · deweloper WebUI i portali                                                                                                                              |
| **Przeznaczenie**       | Opisuje czasy, krzywe, choreografię i ograniczenie ruchu animacji w systemie projektowym Nexus One.                                                                            |
| **Zakres**              | czasy i krzywe, choreografia, reguła transform i opacity, ograniczenie ruchu                                                                                                   |
| **Poza zakresem**       | implementacja animacji ramy przeglądarki w C++ — dokumenty przeglądarki                                                                                                        |
| **Dokument nadrzędny**  | [System projektowy Nexus One — dokumentacja](README.md)                                                                                                                        |
| **Dokumenty powiązane** | [Zasady projektowe](principles.md) · [Tokeny](tokens.md) · [Dostępność](accessibility.md)                                                                                      |
| **Źródła normatywne**   | `system-projektowy/packages/tokens/tokens/primitives/motion.json` · `system-projektowy/packages/styles/src/motion.ts` · `system-projektowy/packages/styles/src/motion-lint.ts` |
| **Zasada nadrzędna**    | Animowane są tylko transform i opacity, a ograniczenie ruchu usuwa przesunięcia i skalowanie.                                                                                  |

---

## Spis treści

1. [Czasy i krzywe](#1-czasy-i-krzywe)
2. [Choreografia](#2-choreografia)
3. [Reguła transform i opacity](#3-reguła-transform-i-opacity)
4. [Ograniczenie ruchu](#4-ograniczenie-ruchu)

---

## 1. Czasy i krzywe

| Token                        | Wartość                           | Zastosowanie                                  |
| ---------------------------- | --------------------------------- | --------------------------------------------- |
| `motion.duration.instant`    | 0 ms                              | zmiany bez animacji                           |
| `motion.duration.fast`       | 120 ms                            | najechanie, naciśnięcie, pole wyboru, menu    |
| `motion.duration.moderate`   | 200 ms                            | przełącznik, zakładki, dialog, toast, wyjścia |
| `motion.duration.slow`       | 300 ms                            | panel boczny, przejście widoku                |
| `motion.duration.deliberate` | 450 ms                            | pierwsze uruchomienie, ilustracje             |
| `motion.easing.standard`     | `cubic-bezier(0.2, 0, 0, 1)`      | ruch wewnątrz ekranu                          |
| `motion.easing.decelerate`   | `cubic-bezier(0.05, 0.7, 0.1, 1)` | wejścia                                       |
| `motion.easing.accelerate`   | `cubic-bezier(0.3, 0, 0.8, 0.15)` | wyjścia poza ekran                            |
| `motion.easing.exit`         | `cubic-bezier(0.4, 0, 1, 1)`      | znikanie                                      |

---

## 2. Choreografia

1. **Wejście**: `opacity 0 → 1` oraz przesunięcie `motion.distance.md` (8 px) lub skala `motion.scale.enter` (0,96) w kierunku docelowej pozycji; krzywa `decelerate`.
2. **Wyjście**: tylko `opacity`, 2/3 czasu wejścia, krzywa `exit`; element ustępuje, nie odjeżdża.
3. **Kontener przed treścią**: panel wjeżdża (`slow`), jego lista pojawia się z opóźnieniem `motion.stagger` (30 ms) na element (`.nx-stagger`, `--nx-index`).
4. **Źródło ruchu**: menu skaluje się od punktu zakotwiczenia (`--nx-menu-origin`), pasek boczny wjeżdża od krawędzi, po której leży.
5. **Jedna animacja naraz** w danym obszarze; najechanie nie animuje się w trakcie wejścia.

| Animacja          | Klasa / miejsce                                                                         | Właściwości                  |
| ----------------- | --------------------------------------------------------------------------------------- | ---------------------------- |
| Przejście widoków | `.nx-view-enter`, `.nx-view-exit`, `::view-transition-*`                                | opacity + translateY         |
| Najechanie        | warstwa stanu `::before`, `.nx-hover-lift`, karta interaktywna                          | opacity, scale, translateY   |
| Otwieranie paneli | `.nx-panel[data-side][data-state]`                                                      | opacity + translateX         |
| Pasek boczny      | ten sam mechanizm `.nx-panel` (WebUI) i animacja `views::` z tymi samymi czasami (rama) | transform                    |
| Menu kontekstowe  | `.nx-menu` (`nx-menu-in`)                                                               | opacity + scale              |
| Dialog            | `nx-dialog-in`, `::backdrop`                                                            | opacity + translateY + scale |
| Toast             | `nx-toast-in`                                                                           | opacity + translateY         |

---

## 3. Reguła transform i opacity

Animowane mogą być tylko `transform` i `opacity` (kompozytor, bez układu i malowania). Kolor, cień i rozmiar zmieniają się natychmiast albo przez nakładkę z animowaną przezroczystością (cień karty interaktywnej:
`::after` z `elevation.raised`, `opacity 0 → 1`). Wskaźnik zakładek ma szerokość 1 px i jest skalowany (`scaleX`); zmiana szerokości też jest transformacją. Egzekwuje to test `animate only transform and opacity`.

---

## 4. Ograniczenie ruchu

`@media (prefers-reduced-motion: reduce)`: `motion.distance.*` = 0, `motion.scale.*` = 1, stagger = 0, `slow` i `deliberate` skrócone do `moderate`. Zanikanie zostaje (nie wywołuje objawów przedsionkowych).
Wskaźnik ładowania zamienia obrót na pulsowanie przezroczystości.

---

_Koniec dokumentu. Ruch — Specyfikacja docelowa, wersja 1.0, 2026-10-12._

---

_Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski_
_© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz._
_Warunki korzystania: [Licencja produktu](../../../../LICENSE). Kontakt: support@danaco-group.pl_

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
