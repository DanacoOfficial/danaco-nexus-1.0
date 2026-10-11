# Nexus Mail Design System: księga systemu

Źródła: `aplikacja/packages/design-system` (ADR-0009, ADR-0014), `aplikacja/packages/brand` (znak), `aplikacja/packages/i18n` (teksty).
Stan na 2026-10-11: tokeny, motywy, komponenty web i React Native, Storybook i pakiet tekstów są gotowe; **znak nie jest wybrany**
(`znak-kierunki.md`), więc zasady użycia znaku są roboczym szkieletem do zatwierdzenia po decyzji właściciela.

## Spis

| Dokument | Treść |
|---|---|
| `znak-kierunki.md` | pięć kierunków znaku do wyboru, pomiary, test rodziny |
| `znak-zasady-uzycia.md` | pole ochronne, rozmiary minimalne, tła, zakazy, zastosowania (do zatwierdzenia po wyborze znaku) |
| `kolor-typografia-uklad.md` | tokeny, role semantyczne, motywy, typografia, odstępy, siatka, ruch |
| `komponenty.md` | katalog komponentów web i React Native: przeznaczenie, klawiatura, ARIA, stany |
| `wzorce.md` | wzorce złożone: formularze, listy, stany puste i ładowania, okna, powiadomienia, układ responsywny |
| `ikonografia.md` | ikony aplikacji i ikony interfejsu |
| `dostepnosc.md` | wymagania WCAG 2.2 AA, sposób ich spełnienia, pomiary |

## Warstwy

| Warstwa | Miejsce | Zawartość |
|---|---|---|
| Prymitywy | `tokens/primitives.tokens.json` (W3C DTCG) | paleta, typografia, odstępy, promienie, rozmiary kontrolek, warstwy, ruch |
| Role semantyczne | `tokens/themes/{light,dark,amoled,midnight}.tokens.json` | tła, tekst, akcent, obramowania, tła stanów i zasłona okien; ten sam zestaw w każdym motywie |
| Wyjścia | `scripts/build-tokens.mjs` | `dist/css/tokens.css` (zmienne `--nm-*`), `dist/ts/tokens.js`, `dist/native/tokens.js` |
| Komponenty web | `src/web` | 24 komponenty; każdy ma własny plik stylu i przedrostek klas `nm-<komponent>-` (`ThemeSwitcher` składa się z `Select`, a wspólne klasy `nm-sr-only` i `nm-enter` mają osobne pliki) |
| Komponenty React Native | `src/native` | odpowiedniki na tokenach `dist/native`, motyw przez `ThemeProvider` |
| Katalog | `.storybook`, `src/**/*.stories.tsx` | stories każdego komponentu i widok „AllThemes” w czterech motywach |
| Teksty | `packages/i18n` | klucze, liczebniki, formatowanie; etykiety komponentów (`componentLabels`) |

## Zasady jakości (egzekwowane)

- **Kontrast WCAG 2.2 AA**: `src/themes.test.ts` sprawdza każdą rolę tekstu na każdym tle (4,5:1), obramowania, fokus i akcent (3:1)
  oraz tekst na tłach stanów (`bg.<stan>Subtle`) we wszystkich czterech motywach.
- **Kompletność motywów**: każdy motyw definiuje te same role (`src/themes.test.ts`).
- **Ruch**: tylko `transform` i `opacity`; `prefers-reduced-motion` zeruje czasy z tokenów, a ruch ciągły (obracanie, pulsowanie, kursor) jest wyłączany regułą `@media`. Komponenty React Native nie animują.
- **Fokus**: widoczny pierścień 2 px w kolorze `border.focus` na każdym elemencie interaktywnym.
- **Cele dotyku**: co najmniej 24 px w web (WCAG 2.5.8), 44 px w React Native.
- **Standard interfejsu**: jeden komponent, jeden plik stylu, przedrostek klas, kolory i odstępy wyłącznie ze zmiennych, bez `!important`.
- **Testy**: jednostkowe (`*.test.tsx`), katalog stories z interakcjami, testy wizualne `packages/design-system/visual` (4 motywy na każdą story).
  Zakres wykonania: patrz `dokumentacja/testy-e2e.md` i raport zadania; testy z tej księgi zostały napisane, nie uruchomione.

## Motywy

| Motyw | Zastosowanie |
|---|---|
| Light | domyślny w dzień |
| Dark | ciemny z szarościami, `prefers-color-scheme: dark` |
| AMOLED | czysta czerń tła, oszczędność energii na ekranach OLED |
| Midnight | granatowy, zgodny z kolorystyką Danaco Nexus |

Motyw ustawia się atrybutem `data-theme` na elemencie głównym; w React Native przez `ThemeProvider` z wynikiem `createNativeTheme(nazwa, themes[nazwa])`.

## Polecenia

```bash
. env.sh && cd nexus-mail/aplikacja
pnpm --filter @nexus-mail/design-system build              # tokeny, komponenty web i React Native
pnpm --filter @nexus-mail/design-system storybook          # http://127.0.0.1:13106
pnpm --filter @nexus-mail/design-system build-storybook    # storybook-static/
pnpm --filter @nexus-mail/design-system test:visual        # po build-storybook
pnpm --filter @nexus-mail/brand build                      # zasoby znaku (rsvg-convert)
```

## Stan prac względem zlecenia (F3)

| Wymaganie | Stan |
|---|---|
| tokeny, 4 motywy, kontrast, ruch | zrobione |
| komponenty web i React Native | zrobione (w tym `ConfirmAction`, `Tabs` pionowe i natywna `MessageList`); wdrożenie w aplikacjach należy do zespołów aplikacji; Account Center i panel używają `ConfirmAction`, `Tabs`, `Logo`, `ThemeSwitcher` i `DnsRecords` |
| Storybook w czterech motywach | zrobione: historia każdego komponentu web (build sprawdzony, testy interakcji nieuruchomione) |
| testy wizualne | napisane, nieuruchomione, brak obrazów wzorcowych |
| znak: kierunki, mockupy, zasoby | kierunki gotowe do wyboru; zasoby generowane po decyzji |
| księga znaku | szkielet zasad; pełna po wyborze znaku |
