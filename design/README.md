<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           design/README.md -->
<!-- Responsibility:   Opisuje katalog materiałów projektowych Danaco Nexus 1.0. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.1.0 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Materiały projektowe Danaco Nexus 1.0

| Pole | Wartość |
|---|---|
| Ścieżka dokumentu | `design/README.md` |
| Klasa dokumentu | Wykaz |
| Wersja | 1.1 |
| Data | 2026-12-05 |
| Status | Obowiązujący |
| Odbiorcy | projektanci, autorzy aplikacji i pakietów Danaco Nexus 1.0 |

## Spis treści

1. Wykaz katalogów
2. Systemy projektowe produktów

## 1. Wykaz katalogów

**Makieta** — obraz albo strona pokazująca wygląd materiału przed jego wykonaniem; makieta nie jest kodem produktu.

| Ścieżka | Zawartość |
|---|---|
| `design/brand/nexus/` | znak, paleta, kroje, ruch, zestaw komponentów i materiały strony produktu Nexus |
| `design/brand/nexus-one/` | system projektowy i wzorce ekranów przeglądarki Nexus One |
| `design/brand/nexus-mail/` | księga znaku, kierunki identyfikacji, portfolio i system projektowy Nexus Mail |
| `design/mockups/brand-applications/` | wyrenderowane makiety zastosowań znaku: opakowania, materiały biurowe, gadżety, oznakowanie |
| `design/mockups/danaco-group-nexus-subpage/` | makieta podstrony Danaco Nexus w serwisie www.danaco-group.pl |
| `design/mockups/nexus-home-page-reference/` | zrzuty wzorcowe strony głównej produktu Nexus, wejście kontroli wyglądu |
| `design/mockups/nexus-one-screens/` | zrzuty ekranów przeglądarki Nexus One w czterech motywach i dwóch językach |

Skrypty renderujące makiety zastosowań znaku leżą w `tools/brand-mockups/`.

## 2. Systemy projektowe produktów

| Produkt | Źródło projektowe | Pakiet kodu |
|---|---|---|
| Nexus | `design/brand/nexus/design-system/` | `packages/nexus-design-tokens/` |
| Nexus One | `design/brand/nexus-one/design-system/` | `packages/nexus-one-design-system-*/` |
| Nexus Mail | `design/brand/nexus-mail/design-system/` | `packages/nexus-mail-design-system/`, `packages/nexus-mail-brand/` |
| Nexus Home | style aplikacji `apps/nexus-home-web/css/` | brak osobnego pakietu |

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
