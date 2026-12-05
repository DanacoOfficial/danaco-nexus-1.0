<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           design/mockups/README.md -->
<!-- Responsibility:   Opisuje wykaz makiet Danaco Nexus 1.0. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.1.0 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Makiety Danaco Nexus 1.0

| Pole | Wartość |
|---|---|
| Ścieżka dokumentu | `design/mockups/README.md` |
| Klasa dokumentu | Wykaz |
| Wersja | 1.1 |
| Data | 2026-12-05 |
| Status | Obowiązujący |
| Odbiorcy | projektanci i autorzy materiałów marki Danaco Nexus 1.0 |

## Spis treści

1. Wykaz katalogów
2. Makiety zastosowań znaku

## 1. Wykaz katalogów

**Makieta** — obraz albo strona pokazująca wygląd materiału przed jego wykonaniem.
**Ujęcie** — kadr kamery sceny: `full` (opcja `--ujecie calosc`) pokazuje cały przedmiot, `detail` (opcja `--ujecie detal`) pokazuje zbliżenie znaku.

| Ścieżka | Zawartość | Źródło plików |
|---|---|---|
| `design/mockups/brand-applications/` | obrazy PNG i JPEG makiet zastosowań znaku | render poleceniem `tools/brand-mockups/mockup` |
| `design/mockups/danaco-group-nexus-subpage/` | statyczna strona HTML podstrony Danaco Nexus serwisu www.danaco-group.pl | plik `index.html` z katalogami zasobów podglądu i obrazów |
| `design/mockups/nexus-home-page-reference/` | zrzuty wzorcowe strony głównej produktu Nexus |
| `design/mockups/nexus-one-screens/` | zrzuty ekranów przeglądarki Nexus One | polecenie `zrob` skryptu `apps/nexus-web/scripts/pattern-pages.mjs` |

## 2. Makiety zastosowań znaku

Nazwa pliku ma postać `<scena>-<ujęcie>.png`, a człon `<scena>` jest nazwą katalogu sceny w `tools/brand-mockups/scenes/<grupa>/`. Człon `-pN` oznacza wariant palety sceny. Pliki
`overview-full.jpg` i `overview-detail.jpg` w katalogu `brand-applications/` zestawiają wszystkie sceny
w ujęciu `full` i `detail`.

| Grupa | Katalog | Sceny |
|---|---|---|
| materiały biurowe | `design/mockups/brand-applications/stationery/` | `business-card`, `envelope-dl`, `folder`, `letterhead`, `notepad`, `stamp` |
| opakowania | `design/mockups/brand-applications/packaging/` | `bag`, `bottle`, `box`, `cup` |
| gadżety | `design/mockups/brand-applications/merchandise/` | `badge`, `devices`, `sticker`, `t-shirt` |
| oznakowanie | `design/mockups/brand-applications/signage/` | `billboard`, `city-light`, `poster`, `reception`, `sign` |

Ponowny render sceny zapisuje plik w katalogu grupy. Katalog roboczy: korzeń repozytorium danaco-nexus-1.0.

```sh
tools/brand-mockups/mockup business-card --logo design/brand/nexus/logo/svg/logo-horizontal-on-light.svg --ujecie calosc -o design/mockups/brand-applications/stationery/business-card-full.png
```

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
