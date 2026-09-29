---
status: superseded by ADR-0020
date: 2026-09-29
decision-makers: Nexus One Engineering
---

# ADR-0017. Znak Nexus One: kierunek „Ciągła N” (złożona wstęga)

## Kontekst i problem

Zlecenie wymaga czterech kierunków logo i wyboru jednego według kryteriów: rozpoznawalność w 16 px,
czytelność w monochromie, unikalność względem Edge, Chrome, Brave, Arc i Opera, skalowalność.
Źródła: `nexus-design-system/packages/brand/src/logo/directions/`, makiety:
`nexus-design-system/docs/design-system/mockups/*.png` (ikona 128/64/32/16 px na jasnym i ciemnym tle,
wersja monochromatyczna, karta przeglądarki).

## Kierunki

| # | Nazwa | Opis | Uzasadnienie koncepcji |
|---|---|---|---|
| 1 | Ciągła N | litera N z jednej linii; przekątna przechodzi „pod” pionami jak złożona wstęga | „One” — jedna nieprzerwana linia łącząca wszystko; „Nexus” — punkt połączenia |
| 2 | Orbita | pierścień z węzłem na orbicie i punktem centralnym | globalna sieć, ruch wokół centrum |
| 3 | Zbieżność | trzy węzły połączone z centralnym punktem | urządzenia zbiegające się w jednym koncie |
| 4 | Pryzmat One | sześciokąt z cyfrą 1 | produkt „One”, stabilność bryły |

## Ocena (1–5, wyższa lepsza)

| Kryterium (waga) | 1 Ciągła N | 2 Orbita | 3 Zbieżność | 4 Pryzmat One |
|---|---|---|---|---|
| Rozpoznawalność 16 px (0,35) | 5 — trzy grube kreski, czytelne N | 4 — pierścień czytelny, węzeł ginie | 2 — węzły zlewają się w plamę | 3 — cyfra 1 czytelna, obrys sześciokąta cienki |
| Monochrom (0,25) | 5 — przerwa zamiast przezroczystości zachowuje zagięcie | 5 | 4 | 5 |
| Unikalność (0,25) | 5 — żadna z przeglądarek nie używa monogramu | 2 — okrąg z otworem kojarzy się z Operą | 3 — schematy „węzłów” typowe dla sieci/kryptowalut | 2 — sześciokąty z cyfrą typowe dla marek krypto |
| Skalowalność (0,15) | 5 — geometria bez detali < 30 px | 4 | 3 | 4 |
| **Wynik ważony** | **5,00** | **3,75** | **2,90** | **3,40** |

## Decyzja

Wybrano kierunek 1 „Ciągła N”. Pliki: `app-icon.svg` (kafel z gradientem violet 500 → blue 500),
`app-icon-dark.svg` (kafel ciemny, znak w gradiencie), `symbol.svg` (monochrom, `currentColor`, przerwa
w miejscu zagięcia), `wordmark.svg` (Manrope 700 zamieniony na krzywe), `lockup.svg` (ikona 1,5× wysokości
wersalików + znak słowny). Wszystkie pozostałe assety są generowane skryptem `pnpm -C packages/brand build`.

## Konsekwencje

- Dobre: czytelność od favicon 16 px po plakat; w monochromie znak zachowuje charakter (tłoczenia, faks, ikony systemowe).
- Dobre: gradient violet → blue odróżnia się od turkusowo-zielonego Edge, wielobarwnego Chrome, pomarańczowego Brave
  i czerwonej Opery.
- Złe: monogram jest zależny od nazwy — zmiana nazwy produktu wymaga nowego znaku (ryzyko niskie).
