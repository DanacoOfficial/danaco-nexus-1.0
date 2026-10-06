# Komponenty

Każdy komponent istnieje w dwóch implementacjach o tym samym API wizualnym:
`<nx-*>` z `@nexus/lit` (WebUI) i komponent z `@nexus/react` (portale).

| Komponent          | Lit                                                            | React        | Wzorzec ARIA / semantyka                                                            |
| ------------------ | -------------------------------------------------------------- | ------------ | ----------------------------------------------------------------------------------- |
| Przycisk           | `nx-button` (`variant`, `size`, `loading`, `disabled`, `type`) | `Button`     | `button`, `aria-busy` przy ładowaniu; uczestniczy w formularzu (`ElementInternals`) |
| Przycisk ikonowy   | `nx-icon-button` (`label`, `pressed`)                          | `IconButton` | `aria-label`, `aria-pressed` dla przełączników                                      |
| Pole tekstowe      | `nx-text-field` (`label`, `hint`, `error`, `multiline`)        | `TextField`  | `label for`, `aria-describedby`, `aria-invalid`, błąd `role=alert`                  |
| Lista wyboru       | `nx-select` (`options`)                                        | `Select`     | natywny `select`                                                                    |
| Pole wyboru        | `nx-checkbox` (`checked`, `indeterminate`)                     | `Checkbox`   | natywny `checkbox`                                                                  |
| Przełącznik        | `nx-switch`                                                    | `Switch`     | `role=switch`, `aria-checked`                                                       |
| Dialog             | `nx-dialog` (`open`, `heading`, `close-label`)                 | `Dialog`     | natywny `dialog` + `showModal()` (pułapka fokusu, Escape, `inert`)                  |
| Menu               | `nx-menu` (`items`, `label`)                                   | `Menu`       | WAI-ARIA Menu: `menu`/`menuitem`, fokus wędrujący, strzałki, Home/End, Escape       |
| Zakładki           | `nx-tabs` (`tabs`, `selected`, `panel-id-prefix`)              | `Tabs`       | WAI-ARIA Tabs, automatyczna aktywacja strzałkami                                    |
| Podpowiedź         | `nx-tooltip` (`text`)                                          | `Tooltip`    | `role=tooltip`, `aria-description` na wyzwalaczu, opóźnienie 500 ms, Escape         |
| Toast              | `nx-toast` (`tone`, `message`, `duration`)                     | `Toast`      | `status`, dla `danger` — `alert`                                                    |
| Karta              | `nx-card` (`heading`, `interactive`)                           | `Card`       | `section`                                                                           |
| Znacznik           | `nx-badge` (`tone`)                                            | `Badge`      | tekst                                                                               |
| Awatar             | `nx-avatar` (`name`, `src`, `size`)                            | `Avatar`     | `role=img` + `aria-label`, inicjały przy błędzie obrazu                             |
| Alert              | `nx-alert` (`tone`, `heading`)                                 | `Alert`      | `status` / `alert`, ikona tonu                                                      |
| Pusty stan         | `nx-empty-state` (`heading`, `description`)                    | `EmptyState` | nagłówek `h2`                                                                       |
| Wskaźnik ładowania | `nx-spinner` (`label`)                                         | `Spinner`    | `progressbar` z etykietą                                                            |
| Postęp             | `nx-progress` (`value`, `max`, `indeterminate`)                | `Progress`   | `progressbar`, `aria-valuenow`                                                      |

Zdarzenia Lit: `nx-input`, `nx-change`, `nx-close`, `nx-select`, `nx-dismiss` (bąbelkujące, `composed`).
Odpowiedniki React: `onValueChange`, `onCheckedChange`, `onChange`, `onClose`, `onSelect`, `onDismiss`.
