# Kolor

## Paleta

Rampy generowane w OKLCH (`packages/tokens/scripts/generate-palette.mjs`): 11 stopni (50–950) o stałej
jasności percepcyjnej L = 0,975 … 0,22 dla każdej rodziny, chroma zwężana na krańcach, by pozostać w sRGB.
Dzięki temu ten sam stopień w różnych rodzinach ma podobny kontrast z tłem.

| Rodzina                    | Odcień (OKLCH h)        | Rola                                       |
| -------------------------- | ----------------------- | ------------------------------------------ |
| violet                     | 283°                    | akcent marki                               |
| neutral                    | 275°, chroma 0,014      | powierzchnie i tekst (lekko chłodne)       |
| midnight                   | 262°, chroma 0,07       | neutralne motywu Midnight                  |
| red / amber / green / blue | 25° / 68° / 152° / 255° | statusy: danger / warning / success / info |
| teal                       | 195°                    | ilustracje, wykresy                        |

## Role semantyczne

| Grupa       | Tokeny                                                                                              |
| ----------- | --------------------------------------------------------------------------------------------------- |
| Tła         | `bg.canvas`, `bg.surface`, `bg.surface-raised`, `bg.surface-sunken`, `bg.inverse`                   |
| Tekst       | `fg.default`, `fg.muted`, `fg.subtle`, `fg.disabled`, `fg.inverse`, `fg.on-accent`                  |
| Obramowania | `border.default` (dekoracyjne), `border.strong` (granice kontrolek ≥ 3:1), `border.focus`           |
| Akcent      | `accent.default`, `accent.hover`, `accent.active`, `accent.fg`, `accent.subtle`, `accent.on-subtle` |
| Statusy     | `status.{danger,warning,success,info}.{fg,bg,border,solid,on-solid}`                                |
| Inne        | `shadow.key`, `shadow.ambient`, `scrim`                                                             |

## Motywy

| Motyw    | Tło okna       | Charakter                                | Kiedy                                        |
| -------- | -------------- | ---------------------------------------- | -------------------------------------------- |
| Light    | `neutral.50`   | domyślny jasny                           | dzień, praca biurowa                         |
| Dark     | `neutral.950`  | ciemny grafit                            | domyślny ciemny, zgodny z systemem           |
| AMOLED   | `#000000`      | czarny, powierzchnie odróżniane konturem | ekrany OLED, oszczędność energii             |
| Midnight | `midnight.950` | granatowy                                | długa praca wieczorem, niższy kontrast bieli |

## Kontrast

Wszystkie pary z `requiredPairs` (ponad 50 par na motyw) są sprawdzane testem dla każdego motywu:
tekst ≥ 4,5:1 (WCAG 1.4.3), granice kontrolek i fokus ≥ 3:1 (WCAG 1.4.11). Tabela par z wynikami jest
w Storybooku: _Foundations/Tokens_. `fg.disabled` jest zwolniony z wymogu (WCAG 1.4.3, wyjątek „inactive”).
