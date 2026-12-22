# Nexus Mail — Ikonografia

## Spis treści

1. [Podział ikon](#1-podział-ikon)
2. [Ikona aplikacji](#2-ikona-aplikacji)
3. [Ikony interfejsu](#3-ikony-interfejsu)

---

## 1. Podział ikon

Ikonografia ma dwie części o odrębnych zasadach: ikona aplikacji (znak na podkładzie platformy)
i ikony interfejsu.

---

## 2. Ikona aplikacji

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

Rozmiary według systemu ikon Nexusa:

| Zastosowanie | Rozmiar | Obrys |
|---|---|---|
| znaczniki i metadane | 14 px | skaluje się wektorowo |
| w tekście i plakietkach | 16 px | 1,5 px |
| w przyciskach i paskach | 20 px | 1,67 px |
| samodzielnie | 24 px | 2 px |
| w stanach pustych | 32 px | 2 px |

---


*Koniec dokumentu. Ikonografia — Specyfikacja docelowa, wersja 0.1.0, 2026-10-12.*

---
*Nexus Mail — Poczta elektroniczna w ekosystemie Danaco Nexus · v0.1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone.*
