<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-one/0030-new-tab-page.md -->
<!-- Responsibility:   Documents 0030-new-tab-page.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus One — Strona nowej karty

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
| **Tytuł** | Strona nowej karty |
| **Klasa dokumentu** | Specyfikacja docelowa |
| **Status decyzji** | Przyjęta (2026-09-30); układ ustala [Strona startowa z rozmową z Nexus i pasek narzędzi Nexus](0042-start-page-and-toolbar-design.md) |
| **Odbiorcy** | deweloper · projektant |
| **Przeznaczenie** | Ustala, że nowa karta jest własną stroną WebUI Nexus zamiast strony upstream zależnej od usług Google. |
| **Zakres** | warianty strony nowej karty, decyzja, skutki dla łatek i testów |
| **Poza zakresem** | układ strony — [Strona startowa z rozmową z Nexus i pasek narzędzi Nexus](0042-start-page-and-toolbar-design.md); wygląd — [Wzorzec wizualny stron WebUI](0053-webui-visual-pattern.md) |
| **Dokument nadrzędny** | [Rejestr decyzji](decisions.md) |
| **Dokumenty powiązane** | [Interfejs przeglądarki: rama w Views, strony w WebUI](0002-browser-ui-views-and-webui-lit.md) · [Brak kluczy Google API i usług Google](0010-no-google-services.md) · [Budowa stron WebUI i panel boczny](0026-webui-build-and-side-panel.md) · [Strona startowa z rozmową z Nexus i pasek narzędzi Nexus](0042-start-page-and-toolbar-design.md) |
| **Źródła normatywne** | `przegladarka/webui/src/pages/newtab/` · `przegladarka/patches/045-pages.patch` · `przegladarka/browser/ui/webui/nexus_panel_ui.cc` |
| **Zasada nadrzędna** | Adres `chrome://newtab` otwiera stronę Nexus; strona nowej karty upstream nie jest używana. |

---

## Spis treści

1. [Kontekst](#1-kontekst)
2. [Rozważane opcje](#2-rozważane-opcje)
3. [Decyzja](#3-decyzja)
4. [Konsekwencje](#4-konsekwencje)

---

## 1. Kontekst

Strona upstream `chrome://new-tab-page` korzysta z usług Google (moduły, doodle, pasek Google, szablony tła), a przy
wyszukiwarce innej niż Google Chromium i tak pokazuje stronę nowej karty z domyślnego silnika. Wymagania obejmują widoki
nowej karty i strony domowej spójne z systemem projektowym.

---

## 2. Rozważane opcje

| Opcja | Ocena |
|---|---|
| Strona upstream z wyłączonymi modułami | odrzucona: wymaga łatek w wielu miejscach i zostaje zależna od kodu Google |
| Nadpisanie przez rozszerzenie (`chrome_url_overrides`) | odrzucona: widoczne jako rozszerzenie, słabsza integracja |
| Własna strona WebUI `chrome://nexus-newtab` (Lit i system projektowy) mapowana na `chrome://newtab` | wybrana |

---

## 3. Decyzja

Wybrano własną stronę. Strona w `webui/src/pages/newtab` zawiera pole wyszukiwania (domyślny silnik, zapytanie wysyłane jak
z paska adresu), skróty (najczęściej odwiedzane z `TopSites`), przestrzenie robocze, ostatnie kolekcje i wejście do asystenta.
Dane przechodzą przez ten sam mostek (`NexusBridgeHandler`) rozszerzony o `topSites` i `search`. Strona domowa to nowa karta
(`homepage_is_newtabpage`).

---

## 4. Konsekwencje

- Łatka `045-pages.patch` zmienia adres nowej karty dla zwykłych profili (`search::GetNewTabPageURL`) na `chrome://nexus-newtab/`.
- Testy: Vitest z axe dla strony oraz test przeglądarkowy sprawdzający, że nowa karta otwiera stronę Nexus.

---

*Koniec dokumentu. Strona nowej karty — Specyfikacja docelowa, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
