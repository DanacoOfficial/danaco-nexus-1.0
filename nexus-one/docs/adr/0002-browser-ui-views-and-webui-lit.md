---
status: accepted
date: 2026-09-29
decision-makers: Nexus One Engineering
---

# ADR-0002. Interfejs przeglądarki: rama natywna w Views, strony wewnętrzne jako WebUI (Lit + Mojo)

## Kontekst i problem

Przeglądarka ma dwie warstwy interfejsu: ramę (pasek kart, omnibox, sidebar, menu) oraz strony wewnętrzne
(New Tab, Settings, History, Bookmarks, Downloads, Passwords, Collections, Workspaces, asystent AI, Cloud).
Trzeba wybrać technologię każdej warstwy, tak by była zgodna z mechanizmami Chromium i używała tokenów
Nexus Design System.

## Czynniki decyzji

- wydajność ramy (wejście klawiatury, rysowanie, zimny start),
- dostępność (UIA/AX-tree, czytniki ekranu) bez dodatkowej pracy,
- zgodność z mechanizmami bezpieczeństwa WebUI (CSP, Trusted Types, izolacja `chrome://`),
- możliwość testowania stron wewnętrznych w Playwright/WebUI tests,
- jeden zestaw tokenów dla ramy (C++) i stron (CSS).

## Rozważane warianty

1. Rama w Views (C++), strony w WebUI (TypeScript, Lit, Mojo) — konwencja Chromium.
2. Rama i strony w WebUI (rama jako WebUI, jak dawny „Chrome Refresh WebUI tab strip”).
3. Strony w React osadzonym w WebUI.

## Decyzja

Wariant 1. Rama korzysta z `views::View` i `ui::ColorProvider` z mikserem kolorów Nexus
(`nexus/browser/ui/color/nexus_color_mixer.cc`) zasilanym tokenami generowanymi przez Style Dictionary do
nagłówka C++. Strony wewnętrzne: TypeScript + Lit (to samo co `ui/webui/resources/cr_elements`), komunikacja
z procesem przeglądarki przez interfejsy Mojo (`*.mojom`) generujące wiązania TypeScript. Schemat
`nexus://` jest aliasem `chrome://` (ADR-0011).

## Konsekwencje

- Dobre: rama ma natywną wydajność i dostępność Views; WebUI dziedziczy CSP i Trusted Types z Chromium.
- Dobre: komponenty Lit z Nexus Design System są używane bezpośrednio w WebUI.
- Złe: dwie technologie (C++ i TS) w jednym produkcie; łagodzone wspólnymi tokenami.

## Porównanie

| Kryterium | Views + WebUI Lit | Wszystko WebUI | React w WebUI |
|---|---|---|---|
| Opóźnienie ramy | najniższe | wyższe (renderer dla ramy) | — |
| Zgodność z upstreamem | pełna | niska (Google porzucił WebUI tab strip na desktopie) | niska (brak React w `ui/webui`) |
| Rozmiar zasobów | mały (Lit ≈ 6 kB) | mały | React ≈ 45 kB na stronę |
| Testy | WebUI browser tests + Playwright | jw. | jw. |
