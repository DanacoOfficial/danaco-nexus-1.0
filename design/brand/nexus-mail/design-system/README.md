<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           design/brand/nexus-mail/design-system/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus Mail — Księga systemu projektowego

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
| **Tytuł** | Księga systemu projektowego |
| **Klasa dokumentu** | Nawigacja |
| **Odbiorcy** | deweloper aplikacji web i React Native, projektant interfejsu, osoba utrzymująca pakiety `design-system`, `brand` i `i18n` |
| **Przeznaczenie** | Porządkuje dokumenty systemu projektowego i podaje stan jego warstw, na podstawie którego deweloper wybiera właściwy dokument szczegółowy. |
| **Zakres** | spis dokumentów systemu projektowego, warstwy systemu, zasady jakości, motywy, polecenia budowy, stan prac względem zlecenia |
| **Poza zakresem** | wartości tokenów i komponentów (dokumenty szczegółowe z rozdziału „Spis dokumentów”), kod pakietów (`aplikacja/packages/`), architektura aplikacji (`docs/architecture/nexus/architektura/`) |
| **Dokument nadrzędny** | [Dokumentacja Nexus Mail](../README.md) |
| **Dokumenty powiązane** | [Kierunki znaku](mark-directions.md) · [Księga znaku](brand-book.md) · [Kolor, typografia i układ](color-typography-layout.md) · [Katalog komponentów](components.md) · [Wzorce](patterns.md) · [Ikonografia](iconography.md) · [Dostępność](accessibility.md) · [Pakiet design-system](../../../../packages/nexus-mail-design-system/README.md) · [Pakiet brand](../../../../packages/nexus-mail-brand/README.md) · [Pakiet i18n](../../../../packages/nexus-mail-i18n/README.md) |
| **Źródła normatywne** | `packages/nexus-mail-design-system/` · `packages/nexus-mail-brand/` · `packages/nexus-mail-i18n/` · Zlecenie Nexus Mail |
| **Zasada nadrzędna** | Gdy ten dokument i kod pakietu różnią się, rozstrzyga kod pakietu, a dokument podlega poprawce. |

## Spis treści

1. [Przeznaczenie i stan](#1-przeznaczenie-i-stan)
2. [Spis dokumentów](#2-spis-dokumentów)
3. [Warstwy](#3-warstwy)
4. [Zasady jakości](#4-zasady-jakości)
5. [Motywy](#5-motywy)
6. [Polecenia](#6-polecenia)
7. [Stan prac względem zlecenia](#7-stan-prac-względem-zlecenia)
8. [Kryteria odbioru](#8-kryteria-odbioru)

---

## 1. Przeznaczenie i stan

Księga opisuje system projektowy Nexus Mail: tokeny, motywy, komponenty web i React Native, katalog
Storybook i pakiet tekstów. Źródła kodu: `packages/nexus-mail-design-system`
([decyzja: system projektowy jako rozszerzenie tokenów Danaco Nexus](../../../../docs/adr/nexus-mail/0009-design-system.md) ·
[decyzja: budowa tokenów](../../../../docs/adr/nexus-mail/0014-tokens.md)), `packages/nexus-mail-brand` (znak) i
`packages/nexus-mail-i18n` (teksty).

Stan na 2026-10-12: tokeny, motywy, komponenty web i React Native, Storybook i pakiet tekstów mają
oznaczenie [DZIAŁA]. Znak jest zatwierdzony: właściciel wybrał 12.10.2026 kierunek „Wysyłka”
w palecie „Głębia”. Jego zasady opisuje [Księga znaku](brand-book.md), a historię wyboru
[Kierunki znaku](mark-directions.md). Akcent interfejsu wynika z gradientu Głębia.

---

## 2. Spis dokumentów

| Dokument | Treść |
|---|---|
| [Kierunki znaku](mark-directions.md) | historia wyboru znaku: pięć kierunków, pomiary, test rodziny |
| [Księga znaku](brand-book.md) | zatwierdzony znak: idea, rodzina Nexus, konstrukcja, pole ochronne, rozmiary, wersje, barwy, zakazy, zastosowania |
| [Kolor, typografia i układ](color-typography-layout.md) | tokeny, role semantyczne, motywy, typografia, odstępy, siatka, ruch |
| [Katalog komponentów](components.md) | komponenty web i React Native: przeznaczenie, klawiatura, ARIA, stany |
| [Wzorce](patterns.md) | wzorce złożone: formularze, listy, stany puste i ładowania, okna, powiadomienia, układ responsywny |
| [Ikonografia](iconography.md) | ikony aplikacji i ikony interfejsu |
| [Dostępność](accessibility.md) | wymagania WCAG 2.2 AA, sposób ich spełnienia, pomiary |

---

## 3. Warstwy

| Warstwa | Miejsce | Zawartość |
|---|---|---|
| Prymitywy | `tokens/primitives.tokens.json` (W3C DTCG) | paleta, typografia, odstępy, promienie, rozmiary kontrolek, warstwy, ruch |
| Role semantyczne | `tokens/themes/{light,dark,amoled,midnight}.tokens.json` | tła, tekst, akcent, obramowania, tła stanów i zasłona okien; ten sam zestaw w każdym motywie |
| Wyjścia | `scripts/build-tokens.mjs` | `dist/css/tokens.css` (zmienne `--nm-*`), `dist/ts/tokens.js`, `dist/native/tokens.js` |
| Komponenty web | `src/web` | 30 modułów komponentów; każdy ma własny plik stylu i przedrostek klas `nm-<komponent>-` (`ThemeSwitcher` składa się z `Select`, a wspólne klasy `nm-sr-only` i `nm-enter` mają osobne pliki) |
| Komponenty React Native | `src/native` | komponenty na tokenach `dist/native`, motyw przez `ThemeProvider` |
| Katalog | `.storybook`, `src/**/*.stories.tsx` | stories każdego komponentu i widok „AllThemes” w czterech motywach |
| Teksty | `packages/i18n` | klucze, liczebniki, formatowanie; etykiety komponentów (`componentLabels`) |

Miejsca w tabeli są względne wobec `packages/nexus-mail-design-system`, z wyjątkiem wiersza „Teksty”.

---

## 4. Zasady jakości

Zasady są egzekwowane testami lub regułami budowy; kolumna „Egzekwowanie” wskazuje, czym.

| Zasada | Wymóg | Egzekwowanie |
|---|---|---|
| Kontrast WCAG 2.2 AA | każda rola tekstu na każdym tle 4,5:1; obramowania, fokus i akcent 3:1; tekst na tłach stanów (`bg.<stan>Subtle`) we wszystkich czterech motywach | `src/themes.test.ts` |
| Kompletność motywów | każdy motyw definiuje te same role | `src/themes.test.ts` |
| Ruch | tylko `transform` i `opacity`; `prefers-reduced-motion` zeruje czasy z tokenów, a ruch ciągły (obracanie, pulsowanie, kursor) wyłącza reguła `@media`; komponenty React Native nie animują | reguły stylów |
| Fokus | widoczny pierścień 2 px w kolorze `border.focus` na każdym elemencie interaktywnym | reguły stylów i testy komponentów |
| Cele dotyku | co najmniej 24 px w web (WCAG 2.5.8), 44 px w React Native | reguły stylów |
| Standard interfejsu | jeden komponent, jeden plik stylu, przedrostek klas, kolory i odstępy wyłącznie ze zmiennych, bez `!important` | przegląd kodu |
| Testy | jednostkowe (`*.test.tsx`), stories z interakcjami, testy wizualne `packages/design-system/visual` (4 motywy na każdą story) | `pnpm test`, `test:visual` |

Testy z tej księgi zostały napisane i nie uruchomione; zakres wykonania opisują
[Testy end-to-end](../../../../docs/architecture/nexus-mail/tests-e2e.md) i raport zadania.

---

## 5. Motywy

| Motyw | Zastosowanie |
|---|---|
| Light | domyślny w dzień |
| Dark | ciemny z szarościami, `prefers-color-scheme: dark` |
| AMOLED | czysta czerń tła, oszczędność energii na ekranach OLED |
| Midnight | granatowy, zgodny z kolorystyką Danaco Nexus |

Motyw ustawia się atrybutem `data-theme` na elemencie głównym; w React Native przez `ThemeProvider`
z wynikiem `createNativeTheme(nazwa, themes[nazwa])`.

---

## 6. Polecenia

```bash
. env.sh && cd nexus-mail/aplikacja
pnpm --filter @nexus-mail/design-system build              # tokeny, komponenty web i React Native
pnpm --filter @nexus-mail/design-system storybook          # http://127.0.0.1:13106
pnpm --filter @nexus-mail/design-system build-storybook    # storybook-static/
pnpm --filter @nexus-mail/design-system test:visual        # po build-storybook
pnpm --filter @nexus-mail/brand build                      # zasoby znaku (rsvg-convert)
```

---

## 7. Stan prac względem zlecenia

Zakres zlecenia: Zlecenie Nexus Mail, część o marce i systemie projektowym.

| Wymaganie | Oznaczenie | Uwagi |
|---|---|---|
| tokeny, 4 motywy, kontrast, ruch | [DZIAŁA] | |
| komponenty web i React Native | [DZIAŁA] | w tym `ConfirmAction`, `Tabs` pionowe i natywna `MessageList`; wdrożenie w aplikacjach należy do zespołów aplikacji; Account Center i panel administratora używają `ConfirmAction`, `Tabs`, `Logo`, `ThemeSwitcher` i `DnsRecords` |
| Storybook w czterech motywach | [DZIAŁA CZĘŚCIOWO] | historia każdego komponentu web, build sprawdzony, testy interakcji nie uruchomione |
| testy wizualne | [DZIAŁA CZĘŚCIOWO] | napisane, nie uruchomione, brak obrazów wzorcowych |
| znak: kierunki, makiety, zasoby | [DZIAŁA] | znak zatwierdzony 12.10.2026; komplet zasobów w `packages/nexus-mail-brand/assets/dispatch-depth`; wdrożony w Account Center i panelu administratora, pozostałe aplikacje czekają na wdrożenie |
| księga znaku | [DZIAŁA] | [Księga znaku](brand-book.md) i plansze w `docs/architecture/nexus/marka/ksiega-znaku/` |

---

## 8. Kryteria odbioru

| Warunek | Sposób sprawdzenia |
|---|---|
| Każdy dokument z rozdziału „Spis dokumentów” istnieje w katalogu i jest wymieniony w polu „Dokumenty powiązane” | `ls docs/architecture/nexus/system-projektowy` i porównanie z metryką |
| Liczba komponentów web w rozdziale „Warstwy” zgadza się z kodem | liczba plików `*.tsx` bez testów i stories w `packages/nexus-mail-design-system/src/web` |
| Polecenia z rozdziału „Polecenia” kończą się powodzeniem | uruchomienie poleceń w `aplikacja` |
| Kontrast i kompletność motywów są potwierdzone | `pnpm test` w korzeniu `aplikacja` |

---

*Koniec dokumentu. Księga systemu projektowego — Nawigacja, wersja 0.1.0, 2026-10-12.*

---
*Nexus Mail — Poczta elektroniczna w ekosystemie Danaco Nexus · v0.1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone.*
*Warunki korzystania: [Licencja produktu](../../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
