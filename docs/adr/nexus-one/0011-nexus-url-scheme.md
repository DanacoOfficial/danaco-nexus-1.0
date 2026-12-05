<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-one/0011-nexus-url-scheme.md -->
<!-- Responsibility:   Documents 0011-nexus-url-scheme.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus One — Schemat nexus:// dla stron wewnętrznych

| | |
|---|---|
| **Produkt** | Nexus One |
| **Rodzaj** | Przeglądarka internetowa z asystentem Nexus |
| **Opis** | Nexus One jest przeglądarką opartą na Chromium (nakładka łatek i własny kod) z kontem Nexus Home, asystentem Nexus, plikami w chmurze Nexus, synchronizacją danych i własnym systemem projektowym. |
| **Producent** | Danaco Holding Group Sp. z o.o. |
| **Twórca** | Danaco Holding Group Sp. z o.o. (Dariusz Naharnowicz) |
| **Wersja** | 1.0 |
| **Status** | Deweloperski |
| **Data** | 2026-10-12 |

**Informacje szczegółowe dokumentu:**

| | |
|---|---|
| **Tytuł** | Schemat nexus:// dla stron wewnętrznych |
| **Klasa dokumentu** | Specyfikacja docelowa |
| **Status decyzji** | Przyjęta (2026-09-29) |
| **Odbiorcy** | deweloper · projektant |
| **Przeznaczenie** | Ustala, że strony wewnętrzne pozostają pod schematem `chrome://`, a użytkownik widzi i wpisuje `nexus://`. |
| **Zakres** | wybór aliasu zamiast zmiany stałej schematu, miejsca przepisywania adresów, lista hostów stron Nexus |
| **Poza zakresem** | technologia stron — [Interfejs przeglądarki: rama w Views, strony w WebUI](0002-browser-ui-views-and-webui-lit.md) |
| **Dokument nadrzędny** | [Rejestr decyzji](decisions.md) |
| **Dokumenty powiązane** | [Interfejs przeglądarki: rama w Views, strony w WebUI](0002-browser-ui-views-and-webui-lit.md) · [Budowa stron WebUI i panel boczny](0026-webui-build-and-side-panel.md) |
| **Źródła normatywne** | `przegladarka/patches/020-url-scheme.patch` · `przegladarka/browser/ui/webui/nexus_panel_ui.h` · `przegladarka/browser/url_scheme_unittest.cc` |
| **Zasada nadrzędna** | Semantyka bezpieczeństwa stron wewnętrznych nie zmienia się; `nexus://` jest wyłącznie postacią wyświetlaną i wpisywaną. |

---

## Spis treści

1. [Kontekst i problem](#1-kontekst-i-problem)
2. [Rozważane warianty](#2-rozważane-warianty)
3. [Decyzja](#3-decyzja)
4. [Konsekwencje](#4-konsekwencje)

---

## 1. Kontekst i problem

Strony wewnętrzne Chromium używają schematu `chrome://` (`content::kChromeUIScheme`). Użytkownik ma widzieć
adresy `nexus://`. Zmiana stałej schematu łamie setki porównań w kodzie, testy upstreamu i rozszerzenia oczekujące `chrome://`.

---

## 2. Rozważane warianty

| Wariant | Opis |
|---|---|
| Zmiana stałej | `content::kChromeUIScheme` zmieniona na `nexus` |
| Alias wyświetlania | wewnętrznie `chrome://`, w pasku adresu i w wejściu użytkownika `nexus://` (wzorzec Brave `brave://` i Edge `edge://`) |

---

## 3. Decyzja

Wybrano alias wyświetlania (łatka `020-url-scheme.patch`):

- `URLFixerUpper` i `AutocompleteInput` przepisują wejście `nexus://X` na `chrome://X` (`components/url_formatter/url_fixer.cc`),
- model paska adresu wyświetla `chrome://` jako `nexus://` (`components/omnibox/browser/location_bar_model_impl.cc`),
- schemat `nexus` jest rejestrowany tak samo jak `chrome`,
- własne strony Nexus używają hostów bez kolizji z upstreamem.

Hosty stron Nexus:

| Host | Rola |
|---|---|
| `nexus-newtab` | nowa karta |
| `nexus-welcome` | strona powitalna |
| `nexus-settings` | ustawienia Nexus |
| `protection-warning` | ostrzeżenie ochrony |
| `access-blocked` | strona godzin dostępu dziecka |
| `nexus-assistant.top-chrome`, `nexus-cloud.top-chrome`, `nexus-collections.top-chrome`, `nexus-notes.top-chrome`, `nexus-history.top-chrome` | panele boczne |

---

## 4. Konsekwencje

- Semantyka bezpieczeństwa stron wewnętrznych nie zmienia się, a testy upstreamu i rozszerzenia działają bez poprawek.
- Rozszerzenia widzą `chrome://` w `tabs.Tab.url`, identycznie jak w Edge i Brave.

---

*Koniec dokumentu. Schemat nexus:// dla stron wewnętrznych — Specyfikacja docelowa, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
