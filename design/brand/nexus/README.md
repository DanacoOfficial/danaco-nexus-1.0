<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           design/brand/nexus/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# Marka Nexusa

## Cel

Źródła marki Danaco Nexus: logo, system projektowy, ruch, zestaw UI, grafiki strony, materiały promocyjne
i prezentacje.

## Kto korzysta

Zespół Nexusa, projektanci, skrypty zasobów frontendu (`frontend/scripts/assets.py`).

## Wykaz

W git są tylko lekkie źródła (kod, kroje, znak w SVG, dokumenty); rendery, nagrania, plansze i pliki robocze
leżą w `marka/` drzewa głównego na serwerze (zasady w `.gitignore`, kontrola:
`backend/tests/test_brand_in_repository.py`).

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `design-system/` | system projektowy i zasady wdrożenia | zespół (git) | tak |
| `landing/` | ekran ładowania, tła i kroje (git); specyfikacja strony produktu `LANDING_PAGE_SPEC.md`, rendery i makiety tylko w drzewie głównym na serwerze | zespół (git) | tak |
| `logo/` | logo w SVG i ikony PWA (git); `LOGO_CONCEPTS.md`, `ICON_GUIDELINES.md`, plansze i pliki źródłowe tylko w drzewie głównym na serwerze | zespół (git) | tak |
| `motion/` | zasady ruchu i stany animacji | zespół (git) | tak |
| `ui-kit/` | biblioteka komponentów i manifest ikon | zespół (git) | tak |
| `promocja/` | kampania: opis odtworzenia renderu `kampania/README.md`, filmy, grafiki i zasoby robocze; tylko drzewo główne na serwerze, poza gitem | zespół | tak |
| `branding/` | księga marki, etapy kierunku znaku, ilustracje i próbki; tylko drzewo główne na serwerze (ponad 1 GB), poza gitem | zespół | tak |
| `prezentacja/` | prezentacje produktu; tylko drzewo główne na serwerze, poza gitem | zespół | tak |
| `product/` | zrzuty i materiały produktowe; tylko drzewo główne na serwerze, poza gitem | zespół | tak |
| `design-tokens` | dowiązanie do `../../../packages/nexus-design-tokens` (tokeny i generator `tokens.css`); dowiązanie w git, żeby odsyłacze systemu projektowego działały w każdym klonie | zespół (git) | tak |

## Sprzątanie

Zmiany wyłącznie commitem w tym repozytorium; zbędny plik usuwa się `git rm` i wpisem w tym wykazie. Plików roboczych, kopii i wyników uruchomień tu się nie zostawia.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
