<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/architecture/nexus-one/design-system/components.md -->
<!-- Responsibility:   Documents components.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus One — Komponenty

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

|                         |                                                                                                                                                  |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Tytuł**               | Komponenty                                                                                                                                       |
| **Klasa dokumentu**     | Specyfikacja docelowa                                                                                                                            |
| **Odbiorcy**            | deweloper WebUI i portali · projektant interfejsu                                                                                                |
| **Przeznaczenie**       | Zbiera katalog komponentów systemu projektowego Nexus One z interfejsem wspólnym dla implementacji Lit i React oraz wzorcami ARIA.               |
| **Zakres**              | katalog komponentów, właściwości, zdarzenia, wzorce ARIA                                                                                         |
| **Poza zakresem**       | wygląd stanów i ruch — [Ruch](motion.md); wymagania dostępności — [Dostępność](accessibility.md)                                                 |
| **Dokument nadrzędny**  | [System projektowy Nexus One — dokumentacja](README.md)                                                                                          |
| **Dokumenty powiązane** | [Zasady projektowe](principles.md) · [Dostępność](accessibility.md) · [Testy](testing.md)                                                        |
| **Źródła normatywne**   | `system-projektowy/packages/lit/src/components/` · `system-projektowy/packages/react/src/` · `system-projektowy/packages/styles/src/components/` |
| **Zasada nadrzędna**    | Każdy komponent istnieje w dwóch implementacjach o tym samym interfejsie wizualnym.                                                              |

---

## Spis treści

1. [Katalog](#1-katalog)
2. [Zdarzenia](#2-zdarzenia)

---

## 1. Katalog

Każdy komponent istnieje w dwóch implementacjach: `<nx-*>` z `@nexus/lit` (WebUI) i komponent z `@nexus/react` (portale).

| Komponent          | Lit                                                            | React        | Wzorzec ARIA / semantyka                                                            |
| ------------------ | -------------------------------------------------------------- | ------------ | ----------------------------------------------------------------------------------- |
| Przycisk           | `nx-button` (`variant`, `size`, `loading`, `disabled`, `type`) | `Button`     | `button`, `aria-busy` przy ładowaniu; uczestniczy w formularzu (`ElementInternals`) |
| Przycisk ikonowy   | `nx-icon-button` (`label`, `pressed`)                          | `IconButton` | `aria-label`, `aria-pressed` dla przełączników                                      |
| Pole tekstowe      | `nx-text-field` (`label`, `hint`, `error`, `multiline`)        | `TextField`  | `label for`, `aria-describedby`, `aria-invalid`, błąd `role=alert`                  |
| Lista wyboru       | `nx-select` (`options`)                                        | `Select`     | natywny `select`                                                                    |
| Pole wyboru        | `nx-checkbox` (`checked`, `indeterminate`)                     | `Checkbox`   | natywny `checkbox`                                                                  |
| Przełącznik        | `nx-switch`                                                    | `Switch`     | `role=switch`, `aria-checked`                                                       |
| Dialog             | `nx-dialog` (`open`, `heading`, `close-label`)                 | `Dialog`     | natywny `dialog` z `showModal()` (pułapka fokusu, Escape, `inert`)                  |
| Menu               | `nx-menu` (`items`, `label`)                                   | `Menu`       | WAI-ARIA Menu: `menu` i `menuitem`, fokus wędrujący, strzałki, Home i End, Escape   |
| Zakładki           | `nx-tabs` (`tabs`, `selected`, `panel-id-prefix`)              | `Tabs`       | WAI-ARIA Tabs, automatyczna aktywacja strzałkami                                    |
| Podpowiedź         | `nx-tooltip` (`text`)                                          | `Tooltip`    | `role=tooltip`, `aria-description` na wyzwalaczu, opóźnienie 500 ms, Escape         |
| Toast              | `nx-toast` (`tone`, `message`, `duration`)                     | `Toast`      | `status`, dla `danger` — `alert`                                                    |
| Karta              | `nx-card` (`heading`, `interactive`)                           | `Card`       | `section`                                                                           |
| Znacznik           | `nx-badge` (`tone`)                                            | `Badge`      | tekst                                                                               |
| Awatar             | `nx-avatar` (`name`, `src`, `size`)                            | `Avatar`     | `role=img` z `aria-label`, inicjały przy błędzie obrazu                             |
| Alert              | `nx-alert` (`tone`, `heading`)                                 | `Alert`      | `status` albo `alert`, ikona tonu                                                   |
| Pusty stan         | `nx-empty-state` (`heading`, `description`)                    | `EmptyState` | nagłówek `h2`                                                                       |
| Wskaźnik ładowania | `nx-spinner` (`label`)                                         | `Spinner`    | `progressbar` z etykietą                                                            |
| Postęp             | `nx-progress` (`value`, `max`, `indeterminate`)                | `Progress`   | `progressbar`, `aria-valuenow`                                                      |

---

## 2. Zdarzenia

Zdarzenia Lit: `nx-input`, `nx-change`, `nx-close`, `nx-select`, `nx-dismiss` (bąbelkujące, `composed`). Odpowiedniki React: `onValueChange`, `onCheckedChange`, `onChange`, `onClose`, `onSelect`, `onDismiss`.

---

_Koniec dokumentu. Komponenty — Specyfikacja docelowa, wersja 1.0, 2026-10-12._

---

_Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski_
_© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz._
_Warunki korzystania: [Licencja produktu](../../../../LICENSE). Kontakt: support@danaco-group.pl_

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
