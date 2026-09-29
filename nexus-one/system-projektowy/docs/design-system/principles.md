# Zasady projektowe

Nexus łączy cztery systemy: z **Fluent** bierze gęstość informacji i materiałowość powierzchni ramy okna,
z **Apple HIG** — hierarchię typografii i przewidywalność gestów, z **Material 3** — warstwy stanu i role
kolorów, z **Arc** — spokojną ramę, w której treść strony dominuje, oraz sidebar jako centrum nawigacji.
Każda zasada poniżej jest regułą sprawdzalną w przeglądzie lub teście.

## 1. Treść jest ważniejsza niż rama (Arc)

| Reguła                                           | Wartość                                                                                        | Sprawdzenie                     |
| ------------------------------------------------ | ---------------------------------------------------------------------------------------------- | ------------------------------- |
| Wysokość paska kart + paska narzędzi             | ≤ 84 dip (`size.tab-strip` 40 + `size.toolbar` 44)                                             | stałe w `nexus_design_tokens.h` |
| Kolory ramy                                      | wyłącznie `color.bg.*` i `color.fg.*`; akcent tylko dla aktywnego stanu (aktywna karta, fokus) | przegląd UI                     |
| Sidebar                                          | szerokość 280–560 dip, szyna ikon 48 dip; zapamiętana per profil                               | `size.sidebar-*`                |
| Liczba poziomów elewacji widocznych jednocześnie | ≤ 3 (np. powierzchnia, karta, menu)                                                            | przegląd UI                     |

## 2. Gęstość i czytelność (Fluent + HIG)

| Reguła                                                         | Wartość                                                                                         |
| -------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| Kontrolka domyślna                                             | 32 dip wysokości (`size.control-md`); 28 dip w listach gęstych; 40 dip w formularzach logowania |
| Minimalny obszar dotyku w portalach na urządzeniach dotykowych | 40 × 40 px (`size.control-lg`)                                                                  |
| Tekst podstawowy                                               | 14/20 px; nigdy mniej niż 12 px (`typography.caption`)                                          |
| Długość linii w tekstach ciągłych                              | 60–80 znaków (`max-width: 70ch`)                                                                |
| Hierarchia nagłówków na stronie                                | co najwyżej 3 poziomy: `headline` → `title` → `title-sm`                                        |

## 3. Role kolorów zamiast kolorów (Material 3)

- Komponent odwołuje się do roli (`color.accent.default`), nigdy do palety (`palette.violet.600`) —
  wymusza to test „brak surowych kolorów” w `@nexus/styles`.
- Akcent wyłącznie dla: akcji głównej (1 na widok), zaznaczenia, fokusu, postępu.
- Kolor statusu zawsze z ikoną lub tekstem (WCAG 1.4.1): `nx-alert` ma ikonę tonu, `nx-badge` ma etykietę.
- Stany interakcji (hover/pressed) jako warstwa stanu: `currentColor` z nieprzezroczystością
  `opacity.state-hover` 0,08 / `opacity.state-pressed` 0,12 — działa w każdym motywie bez nowych tokenów.

## 4. Materiał i głębia (Fluent)

| Poziom | Token              | Zastosowanie                               |
| ------ | ------------------ | ------------------------------------------ |
| 0      | `color.bg.canvas`  | tło okna i stron WebUI                     |
| 1      | `elevation.card`   | karty, kafelki New Tab                     |
| 2      | `elevation.raised` | kafelek pod kursorem, przyklejony nagłówek |
| 3      | `elevation.menu`   | menu, podpowiedzi, toast                   |
| 4      | `elevation.panel`  | sidebar wysunięty nad treść, arkusz        |
| 5      | `elevation.dialog` | okno modalne                               |

Cień składa się z dwóch warstw: rzucanej (`color.shadow.key`) i konturowej 1 px (`color.shadow.ambient`),
dzięki czemu powierzchnie są rozróżnialne także w motywie AMOLED, gdzie cień na czarnym tle jest niewidoczny.

## 5. Ruch wyjaśnia, nie dekoruje

Szczegóły: [motion.md](motion.md). Reguła twarda: animowane są tylko `transform` i `opacity`
(test `findMotionViolations`), a `prefers-reduced-motion` usuwa przesunięcia i skalowanie.

## 6. Jeden wygląd, dwie implementacje

Lit (WebUI przeglądarki) i React (portale) renderują te same elementy z tymi samymi klasami `nx-*`.
Testy wizualne porównują obie implementacje z jednym obrazem bazowym na motyw.

## 7. Lokalizacja od początku

- Teksty nigdy w kodzie komponentów: etykiety przychodzą z właściwości (`label`, `close-label`, `dismiss-label`).
- Układy znoszą wydłużenie tekstu o 40% (typowe dla polskiego względem angielskiego).
- Właściwości logiczne CSS (`inset-inline-end`, `margin-inline-start`) zamiast `left`/`right`.
