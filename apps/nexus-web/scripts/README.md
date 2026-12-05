<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           apps/nexus-web/scripts/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# Skrypty budowy warstwy klienckiej

## Cel

Skrypty uruchamiane przy budowie warstwy klienckiej: prerender, porównanie ze wzorcem strony, przygotowanie zasobów.

## Kto korzysta

`npm run build`, kontrola wydań i zespół Nexusa.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `install-axe.mjs` | Kopiuje axe-core do katalogu publicznego jako zasób statyczny podawany ramce podglądu WWW | zespół (git) | tak |
| `tools.py` | Wypisuje katalog narzędzi agenta do `apps/nexus-web/src/data/tools.ts` | zespół (git) | tak |
| `prerender-lib.ts` | Czyste funkcje prerenderu (bez odwołań do systemu plików i sieci): składanie dokumentu, | zespół (git) | tak |
| `prerender.ts` | Prerender stron witryny i portalu | zespół (git) | tak |
| `scene-hero.py` | Wycina scenę hero strony produktu z filmu „Nexus w pracy” | zespół (git) | tak |
| `width.mjs` | Szuka poziomego przelewu na telefonie: strony, które da się przewinąć w bok | zespół (git) | tak |
| `pattern-pages.mjs` | porównanie strony głównej zbudowanej wersji ze zrzutami wzorcowymi `design/mockups/nexus-home-page-reference` | zespół (git) | tak |
| `zasoby.py` | Przenosi gotowe pakiety marki do katalogu publicznego aplikacji | zespół (git) | tak |

## Sprzątanie

Zmiany wyłącznie commitem w tym repozytorium; zbędny plik usuwa się `git rm` i wpisem w tym wykazie. Plików roboczych, kopii i wyników uruchomień tu się nie zostawia.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
