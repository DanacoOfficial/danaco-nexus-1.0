<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-one/0002-browser-ui-views-and-webui-lit.md -->
<!-- Responsibility:   Documents 0002-browser-ui-views-and-webui-lit.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus One — Interfejs przeglądarki: rama w Views, strony w WebUI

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
| **Tytuł** | Interfejs przeglądarki: rama w Views, strony w WebUI |
| **Klasa dokumentu** | Specyfikacja docelowa |
| **Status decyzji** | Przyjęta (2026-09-29) |
| **Odbiorcy** | deweloper · projektant |
| **Przeznaczenie** | Ustala technologię każdej warstwy interfejsu przeglądarki: rama natywna w Views, strony wewnętrzne w WebUI z Lit i Mojo. |
| **Zakres** | wybór technologii ramy i stron wewnętrznych, sposób użycia tokenów systemu projektowego w obu warstwach |
| **Poza zakresem** | budowa i pakowanie stron WebUI — [Budowa stron WebUI i panel boczny](0026-webui-build-and-side-panel.md); wygląd stron — [Wzorzec wizualny stron WebUI](0053-webui-visual-pattern.md) |
| **Dokument nadrzędny** | [Rejestr decyzji](decisions.md) |
| **Dokumenty powiązane** | [Schemat nexus://](0011-nexus-url-scheme.md) · [Budowa stron WebUI i panel boczny](0026-webui-build-and-side-panel.md) · [Wzorzec wizualny stron WebUI](0053-webui-visual-pattern.md) |
| **Źródła normatywne** | `przegladarka/browser/ui/color/nexus_color_mixer.cc` · `przegladarka/webui/src/` · `system-projektowy/packages/lit/` |
| **Zasada nadrzędna** | Rama jest natywna (Views), strony wewnętrzne są WebUI; oba poziomy czerpią kolory z jednego zestawu tokenów. |

---

## Spis treści

1. [Kontekst i problem](#1-kontekst-i-problem)
2. [Rozważane warianty](#2-rozważane-warianty)
3. [Decyzja](#3-decyzja)
4. [Porównanie](#4-porównanie)
5. [Konsekwencje](#5-konsekwencje)

---

## 1. Kontekst i problem

Przeglądarka ma dwie warstwy interfejsu: ramę (pasek kart, pasek adresu, panel boczny, menu) oraz strony
wewnętrzne (nowa karta, ustawienia, historia, zakładki, pobrania, hasła, kolekcje, przestrzenie robocze,
asystent, pliki w chmurze). Trzeba wybrać technologię każdej warstwy zgodną z mechanizmami Chromium
i używającą tokenów systemu projektowego Nexus.

Czynniki decyzji:

- wydajność ramy (wejście z klawiatury, rysowanie, zimny start),
- dostępność (UIA, drzewo dostępności, czytniki ekranu) bez dodatkowej pracy,
- zgodność z zabezpieczeniami WebUI (CSP, Trusted Types, izolacja `chrome://`),
- możliwość testowania stron wewnętrznych testami WebUI i Playwright,
- jeden zestaw tokenów dla ramy (C++) i stron (CSS).

---

## 2. Rozważane warianty

| Wariant | Opis |
|---|---|
| Views i WebUI | rama w Views (C++), strony w WebUI (TypeScript, Lit, Mojo) — konwencja Chromium |
| Wszystko w WebUI | rama także jako WebUI, jak dawny pasek kart WebUI w Chrome |
| React w WebUI | strony w React osadzonym w WebUI |

---

## 3. Decyzja

Wybrano Views i WebUI. Rama korzysta z `views::View` i `ui::ColorProvider` z mikserem kolorów Nexus
(`przegladarka/browser/ui/color/nexus_color_mixer.cc`) zasilanym tokenami generowanymi przez Style Dictionary
do nagłówka C++. Strony wewnętrzne używają TypeScript i Lit (ten sam mechanizm co `ui/webui/resources/cr_elements`),
a z procesem przeglądarki komunikują się przez interfejsy Mojo (`*.mojom`) generujące wiązania TypeScript.
Schemat `nexus://` jest aliasem `chrome://` ([Schemat nexus://](0011-nexus-url-scheme.md)).

---

## 4. Porównanie

| Kryterium | Views i WebUI Lit | Wszystko w WebUI | React w WebUI |
|---|---|---|---|
| Opóźnienie ramy | najniższe | wyższe (proces renderera dla ramy) | — |
| Zgodność z upstreamem | pełna | niska (Google porzucił pasek kart WebUI na komputerach) | niska (brak React w `ui/webui`) |
| Rozmiar zasobów | mały (Lit około 6 kB) | mały | React około 45 kB na stronę |
| Testy | testy przeglądarkowe WebUI i Playwright | jak w pierwszej kolumnie | jak w pierwszej kolumnie |

---

## 5. Konsekwencje

- Rama ma natywną wydajność i dostępność Views, a WebUI dziedziczy CSP i Trusted Types z Chromium.
- Komponenty Lit z systemu projektowego są używane bezpośrednio w WebUI.
- Dwie technologie (C++ i TypeScript) żyją w jednym produkcie; wspólne tokeny łagodzą rozbieżność.

---

*Koniec dokumentu. Interfejs przeglądarki: rama w Views, strony w WebUI — Specyfikacja docelowa, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
