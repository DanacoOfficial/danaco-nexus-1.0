<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           packages/nexus-mail-design-system/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus Mail — Pakiet design-system (`@nexus-mail/design-system`)

| | |
|---|---|
| **Produkt** | Nexus Mail |
| **Rodzaj** | Poczta elektroniczna w ekosystemie Danaco Nexus |
| **Opis** | Nexus Mail jest systemem poczty elektronicznej z kalendarzem, kontaktami i notatkami, obsługiwanym przez klienta web, aplikację desktopową i mobilną oraz panele konta i administratora, zintegrowanym z kontem Nexus Home i asystentem Nexus. |
| **Producent** | Danaco Holding Group Sp. z o.o. |
| **Twórca** | Danaco Holding Group Sp. z o.o. (Dariusz Naharnowicz) |
| **Wersja** | v0.1.0 |
| **Status** | Deweloperski |
| **Data** | 2026-10-12 |

**Informacje szczegółowe dokumentu:**

| | |
|---|---|
| **Tytuł** | Pakiet design-system (`@nexus-mail/design-system`) |
| **Klasa dokumentu** | Stan wdrożenia |
| **Odbiorcy** | deweloper komponentów web i React Native, deweloper aplikacji korzystających z komponentów, projektant interfejsu |
| **Przeznaczenie** | Opisuje zawartość pakietu design-system, jego eksporty i polecenia, aby deweloper zbudował tokeny, uruchomił Storybook i testy. |
| **Zakres** | tokeny, komponenty web i React Native, katalog Storybook, testy wizualne, polecenia, wykaz plików, sprzątanie |
| **Poza zakresem** | reguły systemu (kolor, typografia, komponenty, wzorce, dostępność) w [Księdze systemu projektowego](../../docs/architecture/nexus-mail/design-system/README.md), znak ([Pakiet brand](../nexus-mail-brand/README.md)), teksty ([Pakiet i18n](../nexus-mail-i18n/README.md)) |
| **Dokument nadrzędny** | Pakiety klienckie |
| **Dokumenty powiązane** | [Księga systemu projektowego](../../docs/architecture/nexus-mail/design-system/README.md) · [Katalog komponentów](../../docs/architecture/nexus-mail/design-system/components.md) · [Pakiet i18n](../nexus-mail-i18n/README.md) · [Pakiet brand](../nexus-mail-brand/README.md) |
| **Źródła normatywne** | `aplikacja/packages/nexus-mail-design-system/tokens/` · `aplikacja/packages/nexus-mail-design-system/src/` · `aplikacja/packages/nexus-mail-design-system/package.json` |
| **Zasada nadrzędna** | Gdy opis w tym dokumencie i kod pakietu różnią się, rozstrzyga kod pakietu. |

## Spis treści

1. [Cel](#1-cel)
2. [Kto korzysta](#2-kto-korzysta)
3. [Wykaz](#3-wykaz)
4. [Polecenia](#4-polecenia)
5. [Storybook](#5-storybook)
6. [Komponenty React Native](#6-komponenty-react-native)
7. [Logo](#7-logo)
8. [Sprzątanie](#8-sprzątanie)
9. [Kryteria odbioru](#9-kryteria-odbioru)

---

## 1. Cel

Tokeny w formacie W3C Design Tokens (DTCG), komponenty web (React) i React Native oraz katalog
Storybook. Księga systemu:
[Księga systemu projektowego](../../docs/architecture/nexus-mail/design-system/README.md) w korzeniu
repozytorium Nexus Mail.

Eksporty pakietu:

| Eksport | Zawartość |
|---|---|
| `./web` | kod komponentów web |
| `./web.css` | style komponentów web |
| `./tokens.css` | zmienne CSS tokenów |
| `./tokens` | tokeny dla TypeScript |
| `./native` | tokeny dla React Native |
| `./native-ui` | komponenty React Native |

---

## 2. Kto korzysta

Zespół Nexus Mail (programiści i agenci) oraz kontrola wydań Nexus Mail; pakiet jest zależnością
aplikacji web, desktop i mobile.

---

## 3. Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `tokens/primitives.tokens.json` | paleta, typografia, odstępy, promienie, rozmiary kontrolek, warstwy, ruch | zespół (git) | tak |
| `tokens/themes/*.tokens.json` | role semantyczne czterech motywów: `light`, `dark`, `amoled`, `midnight`; każdy motyw definiuje ten sam zestaw (test to sprawdza) | zespół (git) | tak |
| `scripts/build-tokens.mjs` | Style Dictionary: `dist/css/tokens.css`, `dist/ts/tokens.js`, `dist/native/tokens.js` | zespół (git) | tak |
| `src/themes.ts` | wymagania kontrastu WCAG 2.2 AA, egzekwowane przez `src/themes.test.ts` | zespół (git) | tak |
| `src/web` | komponenty web; każdy ma plik `.css` z przedrostkiem klas `nm-<komponent>-`, `styles.css` je zbiera | zespół (git) | tak |
| `src/native` | komponenty React Native; motyw przez `ThemeProvider` i `createNativeTheme` | zespół (git) | tak |
| `src/test-support/theme-grid.tsx` | pokazuje komponent w czterech motywach (stories i testy wizualne) | zespół (git) | tak |
| `visual/` | testy wizualne Storybooka: każda story w czterech motywach | zespół (git) | tak |
| `.storybook/` | konfiguracja Storybooka | zespół (git) | tak |
| `dist/` | wyjścia budowy tokenów i komponentów | `pnpm build` | nie (poza git) |
| `storybook-static/` | zbudowany Storybook | `pnpm build-storybook` | nie (poza git) |

---

## 4. Polecenia

```bash
pnpm --filter @nexus-mail/design-system build              # tokeny, komponenty web i React Native
pnpm --filter @nexus-mail/design-system typecheck
pnpm test:cov                                              # testy jednostkowe z korzenia monorepo
pnpm --filter @nexus-mail/design-system storybook          # http://127.0.0.1:13106
pnpm --filter @nexus-mail/design-system build-storybook    # storybook-static/ (wymagane przez testy wizualne)
pnpm --filter @nexus-mail/design-system test:visual        # porównanie z obrazami wzorcowymi w visual/__screenshots__
```

Pierwszy przebieg testów wizualnych:
`pnpm --filter @nexus-mail/design-system test:visual --update-snapshots` tworzy obrazy wzorcowe,
które po obejrzeniu trafiają do repozytorium.

---

## 5. Storybook

Stories leżą obok komponentów (`src/**/*.stories.tsx`). Przełącznik motywu na pasku narzędzi ustawia
`data-theme`; każdy komponent ma też story `AllThemes` z czterema motywami obok siebie. Interakcje
(klawiatura, otwieranie i zamykanie okien, wybór kontaktu) są funkcjami `play` na stories. Podgląd
wczytuje `dist/css/tokens.css`, więc najpierw należy wykonać `build`.

---

## 6. Komponenty React Native

Test jednostkowy nie uruchamia React Native: `src/native/test-support/react-native-stub.tsx`
podstawia elementy DOM za komponenty biblioteki (`vi.mock('react-native', …)`). Komponenty nie
animują się; fokus i kolejność czytania zapewnia platforma, a cele dotyku mają co najmniej 44 pt.

---

## 7. Logo

`Logo` przyjmuje znak jako parametr (`LogoMark` z `logo-mark.json`, który generuje
`@nexus-mail/brand`), więc wybór znaku nie zmienia komponentów.

---

## 8. Sprzątanie

Zmiany wyłącznie commitem w tym repozytorium; zbędny plik usuwa się `git rm` i wpisem w tym
wykazie. `dist/` i `storybook-static/` są generowane i nie wchodzą do repozytorium. Plików
roboczych, kopii i wyników uruchomień tu się nie zostawia.

---

## 9. Kryteria odbioru

| Warunek | Sposób sprawdzenia |
|---|---|
| Tokeny i komponenty się budują | `pnpm --filter @nexus-mail/design-system build` |
| Typy są poprawne | `pnpm --filter @nexus-mail/design-system typecheck` |
| Testy jednostkowe przechodzą, w tym kontrast i kompletność motywów | `pnpm test:cov` w korzeniu `aplikacja` |
| Storybook się buduje | `pnpm --filter @nexus-mail/design-system build-storybook` |
| Testy wizualne przechodzą po zbudowaniu Storybooka | `pnpm --filter @nexus-mail/design-system test:visual` |

---

*Koniec dokumentu. Pakiet design-system — Stan wdrożenia, wersja 0.1.0, 2026-10-12.*

---
*Nexus Mail — Poczta elektroniczna w ekosystemie Danaco Nexus · v0.1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone.*
*Warunki korzystania: [Licencja produktu](../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
