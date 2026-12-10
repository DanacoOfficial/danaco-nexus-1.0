<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           design/brand/nexus-mail/design-system/iconography.md -->
<!-- Responsibility:   Documents iconography.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus Mail — Ikonografia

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
| **Tytuł** | Ikonografia |
| **Klasa dokumentu** | Specyfikacja docelowa |
| **Odbiorcy** | deweloper aplikacji web, desktop i mobile, projektant interfejsu, osoba budująca zasoby znaku |
| **Przeznaczenie** | Rozstrzyga zasady ikony aplikacji i ikon interfejsu, na podstawie których powstają zasoby znaku i ikony w komponentach. |
| **Zakres** | ikona aplikacji na platformach (iOS, Android, Windows i Linux, macOS, web, sklepy, poczta), ikony interfejsu: rysunek, rozmiary, dostępność, źródło zestawu |
| **Poza zakresem** | wybór i rysunek znaku ([Kierunki znaku](mark-directions.md)), wykaz plików zasobów i ich ścieżki (`packages/nexus-mail-brand/documentation/assets.md`), reguły użycia znaku ([Księga znaku](brand-book.md)) |
| **Dokument nadrzędny** | [Księga systemu projektowego](README.md) |
| **Dokumenty powiązane** | [Księga znaku](brand-book.md) · [Dostępność](accessibility.md) · [Katalog komponentów](components.md) · [Kierunki znaku](mark-directions.md) |
| **Źródła normatywne** | `packages/nexus-mail-brand/scripts/build-assets.py` · `packages/nexus-design-tokens/icons.json` (system ikon Nexusa) · `repository/nexus/brand/ui-kit/icons` |
| **Zasada nadrzędna** | Ikona spoza zestawu ikon Nexusa powstaje według zasad z rozdziału „Ikony interfejsu”. |

## Spis treści

1. [Podział ikon](#1-podział-ikon)
2. [Ikona aplikacji](#2-ikona-aplikacji)
3. [Ikony interfejsu](#3-ikony-interfejsu)
4. [Kryteria odbioru](#4-kryteria-odbioru)

---

## 1. Podział ikon

Ikonografia ma dwie części o odrębnych zasadach: ikona aplikacji (znak na podkładzie platformy)
i ikony interfejsu.

---

## 2. Ikona aplikacji

Generator `packages/brand/scripts/build-assets.py` tworzy komplet dla wybranego kierunku znaku.
Reguły:

| Platforma | Zasada |
|---|---|
| iOS | pełny kwadrat bez przezroczystości i bez własnej maski; zestaw rozmiarów iPhone i iPad, wariant ciemny (tło `#0D0F17`) i jednobarwny (tinted) |
| Android | adaptacyjna: osobne warstwy tła, pierwszego planu i jednobarwna; znak mieści się w kole 66 dp ze 108 dp; ikona powiadomień to biała sylweta 24 dp |
| Windows i Linux | ICO 16 do 256 px i PNG dla Tauri, w tym `Square*Logo.png` i `StoreLogo.png` |
| macOS | ICNS 16 do 1024 px |
| Web | `favicon.svg` z odmianą ciemną, ICO 16, 32, 48, ikony PWA 192 i 512, maskowalna 512 z marginesem 20%, `apple-touch-icon` 180, `safari-pinned-tab.svg` |
| Sklepy | ikona 1024 (App Store) i 512 (Google Play), grafika funkcji 1024 × 500 |
| Poczta | `bimi.svg` w profilu SVG Tiny PS, PNG do stopki 52 px w skalach 1, 2 i 3 |

Rysunek 16 px jest osobny, gdy kierunek znaku go definiuje (`glyphSmall`); inaczej skalowany jest
ten sam rysunek.

---

## 3. Ikony interfejsu

| Zasada | Wymóg |
|---|---|
| Biblioteka | aplikacje nie dołączają biblioteki ikon: ikona jest elementem `ReactNode` przekazywanym do komponentu (`Button icon`, `IconButton`, `EmptyState icon`) |
| Rysunek | siatka 24 px, obrys 2 px, zakończenia i łączenia zaokrąglone, kolor `currentColor`, więc ikona dziedziczy kolor roli tekstu |
| Znaczenie | ikona sama nie niesie znaczenia: ma nazwę dostępną (`IconButton label`) albo stoi obok tekstu i jest ukryta dla technologii asystujących (`aria-hidden`) |
| Stany | ikony stanów łączą kształt z kolorem roli (`text.danger`, `text.success`, `text.warning`), bo kolor sam nie wystarcza |
| Źródło zestawu | zestaw ikon interfejsu Nexus (`repository/nexus/brand/ui-kit/icons`) jest wspólnym źródłem; ikona spoza niego wymaga rysunku według zasad z tej tabeli |
| Cel dotyku | co najmniej 24 px w web i 44 px w React Native |

Rozmiary według systemu ikon Nexusa (`packages/nexus-design-tokens/icons.json`):

| Zastosowanie | Rozmiar | Obrys |
|---|---|---|
| znaczniki i metadane | 14 px | skaluje się wektorowo |
| w tekście i plakietkach | 16 px | 1,5 px |
| w przyciskach i paskach | 20 px | 1,67 px |
| samodzielnie | 24 px | 2 px |
| w stanach pustych | 32 px | 2 px |

---

## 4. Kryteria odbioru

| Warunek | Sposób sprawdzenia |
|---|---|
| Generator tworzy komplet z rozdziału „Ikona aplikacji” dla wskazanego kierunku | `pnpm --filter @nexus-mail/brand build` i porównanie `dist/<kierunek>/` z tabelą |
| Ikona interfejsu ma nazwę dostępną albo `aria-hidden` | przegląd komponentów z `icon` w `packages/nexus-mail-design-system/src/web` |
| Ikony mają rozmiary i obrys z rozdziału „Ikony interfejsu” | przegląd rysunków względem `packages/nexus-design-tokens/icons.json` |

---

*Koniec dokumentu. Ikonografia — Specyfikacja docelowa, wersja 0.1.0, 2026-10-12.*

---
*Nexus Mail — Poczta elektroniczna w ekosystemie Danaco Nexus · v0.1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone.*
*Warunki korzystania: [Licencja produktu](../../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
