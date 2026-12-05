<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-one/0026-webui-build-and-side-panel.md -->
<!-- Responsibility:   Documents 0026-webui-build-and-side-panel.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus One — Budowa stron WebUI i panel boczny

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
| **Tytuł** | Budowa stron WebUI i panel boczny |
| **Klasa dokumentu** | Specyfikacja docelowa |
| **Status decyzji** | Przyjęta w części (2026-09-29): budowa Vite i GRIT, mostek wiadomości i panel boczny obowiązują; tryb lokalny asystenta i adaptery modeli wypadły ([Nexus One jako część pakietu połączonych aplikacji Nexus](0043-connected-nexus-suite.md)) |
| **Odbiorcy** | deweloper |
| **Przeznaczenie** | Ustala sposób budowy stron WebUI Nexus (Lit, Vite, GRIT), kanał komunikacji z przeglądarką i użycie panelu bocznego upstream. |
| **Zakres** | porównanie wariantów budowy, układ projektu `webui`, kontrolery C++, mostek wiadomości, zasady CSP, moduły panelu bocznego |
| **Poza zakresem** | wygląd stron — [Wzorzec wizualny stron WebUI](0053-webui-visual-pattern.md); dostęp stron do sieci — [Dostęp paneli WebUI Nexus do sieci](0035-webui-network-access.md) |
| **Dokument nadrzędny** | [Rejestr decyzji](decisions.md) |
| **Dokumenty powiązane** | [Interfejs przeglądarki: rama w Views, strony w WebUI](0002-browser-ui-views-and-webui-lit.md) · [Schemat nexus://](0011-nexus-url-scheme.md) · [Dostęp paneli WebUI Nexus do sieci](0035-webui-network-access.md) · [Wzorzec wizualny stron WebUI](0053-webui-visual-pattern.md) |
| **Źródła normatywne** | `przegladarka/webui/` · `przegladarka/browser/ui/webui/nexus_panel_ui.cc` · `przegladarka/browser/ui/webui/nexus_bridge_handler.cc` · `przegladarka/scripts/build.sh` |
| **Zasada nadrzędna** | Strony WebUI komunikują się z przeglądarką wyłącznie wiadomościami JSON obsługiwanymi na stronach `chrome://nexus-*` z jawnie dozwolonym JavaScriptem. |

---

## Spis treści

1. [Kontekst i problem](#1-kontekst-i-problem)
2. [Rozważane warianty](#2-rozważane-warianty)
3. [Decyzja](#3-decyzja)
4. [Konsekwencje](#4-konsekwencje)

---

## 1. Kontekst i problem

Przeglądarka potrzebuje własnych stron wewnętrznych (asystent, pliki w chmurze, kolekcje, notatki, historia, nowa karta,
ustawienia, powitanie, ostrzeżenie ochrony, godziny dostępu) oraz panelu bocznego z modułami. Strony mają używać
komponentów systemu projektowego (`@nexus/lit`, tokeny). Chromium buduje swoje WebUI szablonem `build_webui`
(`tsc` i `rollup` z `//third_party/lit`), który nie zna pakietów spoza drzewa.

---

## 2. Rozważane warianty

| Kryterium | A. `build_webui` upstream | B. Vite w `przegladarka/webui`, wynik pakowany przez GRIT | C. Strony jako portal w `WebView` |
|---|---|---|---|
| Komponenty systemu projektowego | kopiowanie do drzewa przy każdej zmianie | import pakietów wprost | import pakietów wprost |
| Kanał do przeglądarki | Mojo | `WebUIMessageHandler` | brak |
| Działanie bez sieci i CSP stron wewnętrznych | tak | tak | nie |
| Testy komponentów (Vitest, Playwright, axe) | ograniczone | pełne | pełne |
| Zależność budowy od `pnpm` | nie | tak (krok przed `ninja`) | nie |

---

## 3. Decyzja

Wybrano wariant „Vite w `przegladarka/webui`, wynik pakowany przez GRIT”.

1. `przegladarka/webui` jest projektem pnpm: strony Lit leżą w `src/pages/<strona>/`, Vite buduje każdą do
   `dist/<strona>/`, a wtyczka budowy zapisuje `dist/nexus_webui_resources.grd` z listą plików. `scripts/build.sh`
   uruchamia `pnpm -C webui build` przed `ninja`; cel GN `//nexus/webui` pakuje wynik przez `grit` do
   `nexus_webui_resources.pak`, dołączanego do `resources.pak`.
2. Każda strona ma kontroler C++ (`WebUIConfig` i `WebUIController`) w `//nexus/browser/ui/webui/` z hostem bez kolizji
   z upstreamem ([Schemat nexus://](0011-nexus-url-scheme.md)). Strony panelu bocznego używają `TopChromeWebUIConfig`
   i sufiksu `.top-chrome`, jak panele upstream.
3. Komunikacja z przeglądarką odbywa się przez `WebUIMessageHandler` (`chrome.send` z odpowiedzią przez
   `ResolveJavascriptCallback`, typowany po stronie TypeScript w `webui/src/browser-bridge.ts`): treść aktywnej karty na
   jawne żądanie, tokeny dostępu konta Nexus, zapis notatki do kolekcji. Mojo odrzucono: wiązania TypeScript powstają w drzewie
   wyjściowym GN po budowie Vite, co odwróciłoby kolejność kroków, a interfejs jest mały i asynchroniczny. Wszystkie
   wiadomości wymagają `IsJavascriptAllowed()` i działają tylko na stronach `chrome://nexus-*`.
4. CSP stron: `script-src 'self'`, `connect-src` tylko adresy usług Nexus z `nexus_services.gni`, a strony z zakresem
   motywu (ostrzeżenie ochrony, godziny dostępu) dostają `connect-src 'self'`.
5. Panel boczny używa frameworku upstream (`SidePanelRegistry`, `SidePanelEntry`, `SidePanelWebUIViewT`) z modułami
   Asystent, Cloud, Kolekcje, Notatki i Historia; Zakładki to panel upstream. Historia jest własnym modułem, bo panel
   upstream „by date” jest w przypiętej wersji niedokończony i wywraca przeglądarkę po włączeniu. Szerokość, przypinanie
   do paska narzędzi i stan na profil daje framework upstream. Skrót `Ctrl+Shift+.` przełącza panel boczny.
6. Strony są top-chrome WebUI z włączonym `chrome.send` i zgłaszają gotowość wiadomością `showUI` po pierwszym
   renderze; panel pokazuje się dopiero wtedy. Pliki strony są serwowane także pod ścieżką `<strona>/…`, bo zbudowany
   HTML odwołuje się do nich jako `../<strona>/…`.

---

## 4. Konsekwencje

- Jeden stos kliencki (Lit, system projektowy, Vitest, axe) obsługuje WebUI i komponenty.
- Panele boczne dziedziczą zachowanie upstream: zmianę szerokości, przypinanie i animacje.
- Budowa przeglądarki wymaga `pnpm install` w `webui/`; skrypt `scripts/build.sh` wykonuje budowę stron przed `ninja`.

---

*Koniec dokumentu. Budowa stron WebUI i panel boczny — Specyfikacja docelowa, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
