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
| **Poza zakresem** | wartości tokenów i komponentów (dokumenty szczegółowe z rozdz. 2), kod pakietów (`aplikacja/packages/`), architektura aplikacji (`dokumentacja/architektura/`) |
| **Dokument nadrzędny** | [Dokumentacja Nexus Mail](../README.md) |
| **Dokumenty powiązane** | [Kierunki znaku](znak-kierunki.md) · [Zasady użycia znaku](znak-zasady-uzycia.md) · [Kolor, typografia i układ](kolor-typografia-uklad.md) · [Katalog komponentów](komponenty.md) · [Wzorce](wzorce.md) · [Ikonografia](ikonografia.md) · [Dostępność](dostepnosc.md) · [Pakiet design-system](../../aplikacja/packages/design-system/README.md) · [Pakiet brand](../../aplikacja/packages/brand/README.md) · [Pakiet i18n](../../aplikacja/packages/i18n/README.md) |
| **Źródła normatywne** | `aplikacja/packages/design-system/` · `aplikacja/packages/brand/` · `aplikacja/packages/i18n/` · [Zlecenie Nexus Mail](../zlecenie.md) |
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
Storybook i pakiet tekstów. Źródła kodu: `aplikacja/packages/design-system`
([decyzja: system projektowy jako rozszerzenie tokenów Danaco Nexus](../adr/0009-design-system.md) ·
[decyzja: budowa tokenów](../adr/0014-tokeny.md)), `aplikacja/packages/brand` (znak) i
`aplikacja/packages/i18n` (teksty).

Stan na 2026-10-11: tokeny, motywy, komponenty web i React Native, Storybook i pakiet tekstów mają
oznaczenie [DZIAŁA]. Znak ma oznaczenie [DO DECYZJI OPERATORA]: właściciel go nie wybrał
([Kierunki znaku](znak-kierunki.md)), więc [Zasady użycia znaku](znak-zasady-uzycia.md) są roboczym
szkieletem do zatwierdzenia po jego decyzji.

---

## 2. Spis dokumentów

| Dokument | Treść |
|---|---|
| [Kierunki znaku](znak-kierunki.md) | pięć kierunków znaku do wyboru, pomiary, test rodziny |
| [Zasady użycia znaku](znak-zasady-uzycia.md) | pole ochronne, rozmiary minimalne, tła, zakazy, zastosowania (do zatwierdzenia po wyborze znaku) |
| [Kolor, typografia i układ](kolor-typografia-uklad.md) | tokeny, role semantyczne, motywy, typografia, odstępy, siatka, ruch |
| [Katalog komponentów](komponenty.md) | komponenty web i React Native: przeznaczenie, klawiatura, ARIA, stany |
| [Wzorce](wzorce.md) | wzorce złożone: formularze, listy, stany puste i ładowania, okna, powiadomienia, układ responsywny |
| [Ikonografia](ikonografia.md) | ikony aplikacji i ikony interfejsu |
| [Dostępność](dostepnosc.md) | wymagania WCAG 2.2 AA, sposób ich spełnienia, pomiary |

---

## 3. Warstwy

| Warstwa | Miejsce | Zawartość |
|---|---|---|
| Prymitywy | `tokens/primitives.tokens.json` (W3C DTCG) | paleta, typografia, odstępy, promienie, rozmiary kontrolek, warstwy, ruch |
| Role semantyczne | `tokens/themes/{light,dark,amoled,midnight}.tokens.json` | tła, tekst, akcent, obramowania, tła stanów i zasłona okien; ten sam zestaw w każdym motywie |
| Wyjścia | `scripts/build-tokens.mjs` | `dist/css/tokens.css` (zmienne `--nm-*`), `dist/ts/tokens.js`, `dist/native/tokens.js` |
| Komponenty web | `src/web` | 24 komponenty; każdy ma własny plik stylu i przedrostek klas `nm-<komponent>-` (`ThemeSwitcher` składa się z `Select`, a wspólne klasy `nm-sr-only` i `nm-enter` mają osobne pliki) |
| Komponenty React Native | `src/native` | komponenty na tokenach `dist/native`, motyw przez `ThemeProvider` |
| Katalog | `.storybook`, `src/**/*.stories.tsx` | stories każdego komponentu i widok „AllThemes” w czterech motywach |
| Teksty | `packages/i18n` | klucze, liczebniki, formatowanie; etykiety komponentów (`componentLabels`) |

Miejsca w tabeli są względne wobec `aplikacja/packages/design-system`, z wyjątkiem wiersza „Teksty”.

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
[Testy end-to-end](../testy-e2e.md) i raport zadania.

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

Zakres zlecenia: [Zlecenie Nexus Mail](../zlecenie.md), część o marce i systemie projektowym.

| Wymaganie | Oznaczenie | Uwagi |
|---|---|---|
| tokeny, 4 motywy, kontrast, ruch | [DZIAŁA] | |
| komponenty web i React Native | [DZIAŁA] | w tym `ConfirmAction`, `Tabs` pionowe i natywna `MessageList`; wdrożenie w aplikacjach należy do zespołów aplikacji; Account Center i panel administratora używają `ConfirmAction`, `Tabs`, `Logo`, `ThemeSwitcher` i `DnsRecords` |
| Storybook w czterech motywach | [DZIAŁA CZĘŚCIOWO] | historia każdego komponentu web, build sprawdzony, testy interakcji nie uruchomione |
| testy wizualne | [DZIAŁA CZĘŚCIOWO] | napisane, nie uruchomione, brak obrazów wzorcowych |
| znak: kierunki, makiety, zasoby | [DO DECYZJI OPERATORA] | kierunki gotowe do wyboru; zasoby generowane po decyzji |
| księga znaku | [DO DECYZJI OPERATORA] | szkielet zasad; pełna po wyborze znaku |

---

## 8. Kryteria odbioru

| Warunek | Sposób sprawdzenia |
|---|---|
| Każdy dokument z rozdz. 2 istnieje w katalogu i jest wymieniony w polu „Dokumenty powiązane” | `ls dokumentacja/system-projektowy` i porównanie z metryką |
| Liczba komponentów web w rozdz. 3 zgadza się z kodem | liczba plików `*.tsx` bez testów i stories w `aplikacja/packages/design-system/src/web` |
| Polecenia z rozdz. 6 kończą się powodzeniem | uruchomienie poleceń w `aplikacja` |
| Kontrast i kompletność motywów są potwierdzone | `pnpm test` w korzeniu `aplikacja` |

---

*Koniec dokumentu. Księga systemu projektowego — Nawigacja, wersja 0.1.0, 2026-10-12.*

---
*Nexus Mail — Poczta elektroniczna w ekosystemie Danaco Nexus · v0.1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone.*
*Warunki korzystania: [Licencja produktu](../../aplikacja/LICENSE). Kontakt: support@danaco-group.pl*
