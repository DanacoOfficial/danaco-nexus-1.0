<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           design/mockups/nexus-home-page-reference/README.md -->
<!-- Responsibility:   Opisuje zrzuty wzorcowe strony głównej produktu Nexus. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.2.0 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Zrzuty wzorcowe strony głównej Nexus

| Pole | Wartość |
|---|---|
| Ścieżka dokumentu | `design/mockups/nexus-home-page-reference/README.md` |
| Klasa dokumentu | Specyfikacja |
| Wersja | 1.2 |
| Data | 2026-12-10 |
| Status | Obowiązujący |
| Odbiorcy | autorzy aplikacji `nexus-web`, koordynator wydań Nexus |

## Spis treści

1. Przeznaczenie
2. Parametry
3. Zachowanie
4. Pliki i formaty
5. Polecenia
6. Kryteria odbioru

## 1. Przeznaczenie

Katalog przechowuje zaakceptowany wygląd strony głównej produktu Nexus (`https://nexus.danaco-nexus.pl`).
Skrypt `apps/nexus-web/scripts/pattern-pages.mjs`
porównuje z tymi zrzutami stronę zbudowanej wersji aplikacji `nexus-web`.

**Zrzut wzorcowy** — obraz PNG strony głównej w zaakceptowanym wyglądzie, podzielony na części o wysokości 4000 px.
**Próg różnicy** — największy dopuszczalny udział pikseli różnych w części zrzutu.

Wyłączenia: pozostałe strony produktu i portal nie mają zrzutów wzorcowych.

## 2. Parametry

| Nazwa | Typ | Wartość domyślna | Zakres lub format | Skutek zmiany |
|---|---|---|---|---|
| `--dist` | ścieżka | `dist` | katalog zbudowanej aplikacji | źródło porównywanej strony |
| `--wzorzec` | ścieżka | `design/mockups/nexus-home-page-reference` | katalog | katalog zrzutów wzorcowych |
| `--wynik` | ścieżka | `$TMPDIR/wzorzec-strony` | katalog | miejsce zrzutów bieżących i map różnic |
| `WZORZEC_PROG` | liczba | `0.002` | 0–1 | próg różnicy |
| `PRERENDER_BAZA` | adres URL | `http://127.0.0.1:8930` | `http://host:port` | instancja obsługująca żądania `/api/*` |

`$TMPDIR` — katalog plików tymczasowych konta; bez zmiennej skrypt przyjmuje `/tmp`.

## 3. Zachowanie

| Warunek | Skutek |
|---|---|
| udział różnych pikseli w każdej części ≤ `WZORZEC_PROG` i liczba części równa | kod wyjścia 0 |
| udział różnych pikseli w dowolnej części > `WZORZEC_PROG` albo inna liczba części | kod wyjścia 1, mapa różnic w katalogu `--wynik` |
| tryb inny niż `porownaj` i `zrob` | kod wyjścia 2, komunikat użycia |

Zrzut powstaje przy szerokości 1440 px (wysokość okna 900 px) i 390 px (wysokość okna 844 px), z ograniczonym
ruchem (`prefers-reduced-motion`), wyłączonymi animacjami CSS, filmami zatrzymanymi na pierwszej klatce,
językiem `pl-PL` i strefą czasu `Europe/Warsaw`.

## 4. Pliki i formaty

| Ścieżka | Konto:grupa | Tryb | Format | Rola |
|---|---|---|---|---|
| `design/mockups/nexus-home-page-reference/page-home-1440-NN.png` | repozytorium git | 0644 | PNG, szerokość 1440 px, wysokość do 4000 px | część NN (od `00`) zrzutu przy 1440 px |
| `design/mockups/nexus-home-page-reference/page-home-390-NN.png` | repozytorium git | 0644 | PNG, szerokość 390 px, wysokość do 4000 px | część NN (od `00`) zrzutu przy 390 px |

Stan katalogu: 7 części przy 1440 px (`00`–`06`) i 9 części przy 390 px (`00`–`08`). Wzorzec z 2026-12-10
obejmuje przyciski „Otwórz Nexusa” i „Pobierz” w pierwszym ekranie oraz karuzele kart przy 390 px.

## 5. Polecenia

Katalog roboczy: korzeń repozytorium danaco-nexus-1.0.

| Polecenie | Kody wyjścia | Skutek |
|---|---|---|
| `node apps/nexus-web/scripts/pattern-pages.mjs porownaj --dist apps/nexus-web/dist` | 0, 1, 2 | porównanie zbudowanej strony ze zrzutami wzorcowymi |
| `node apps/nexus-web/scripts/pattern-pages.mjs zrob --dist apps/nexus-web/dist` | 0, 1, 2 | zapis nowych zrzutów wzorcowych w katalogu `--wzorzec`; kod 1 i lista plików, gdy katalog zawiera części o numerach większych niż liczba nowych części |

Polecenie `zrob` jest wykonywane wyłącznie po odbiorze nowego wyglądu strony przez Danaco Official. Rewizja
z nowymi zrzutami zawiera w treści wiersz zgody na zmianę strony produktu (`Zgoda-wlasciciela: strona-produktu`, nazwy-ok). Pliki części wskazanych
przez kod 1 usuwa się z katalogu przed rewizją.

## 6. Kryteria odbioru

| Kryterium | Polecenie kontrolne | Wynik oczekiwany |
|---|---|---|
| komplet części | `ls design/mockups/nexus-home-page-reference/*.png \| wc -l` | `16` |
| zgodność bieżącej wersji | `node apps/nexus-web/scripts/pattern-pages.mjs porownaj --dist apps/nexus-web/dist; echo $?` w korzeniu repozytorium | `0` |

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
