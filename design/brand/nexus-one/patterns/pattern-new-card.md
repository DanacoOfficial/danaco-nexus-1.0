<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           design/brand/nexus-one/patterns/pattern-new-card.md -->
<!-- Responsibility:   Documents pattern-new-card.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus One — Wzorzec wizualny stron: nowa karta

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
| **Tytuł** | Wzorzec wizualny stron: nowa karta |
| **Klasa dokumentu** | Specyfikacja docelowa |
| **Odbiorcy** | projektant · deweloper stron WebUI · kontrola wyglądu |
| **Przeznaczenie** | Ustala jeden opis wyglądu stron WebUI wyprowadzony z nowej karty, którą właściciel uznał za wzorzec, oraz zasady zrzutów kontrolnych. |
| **Zakres** | elementy wzorca (tło, znak, karta, rytm, typografia, akcje, stany, ruch, fokus), motywy, czego unikać, zrzuty |
| **Poza zakresem** | decyzja o wzorcu — [Wzorzec wizualny stron WebUI, motywy na stronach i strona ostrzeżenia ochrony](../../../../docs/adr/nexus-one/0053-webui-visual-pattern.md); tokeny i komponenty systemu projektowego — [Dokumentacja systemu projektowego](../design-system/guide.md) |
| **Dokument nadrzędny** | [Projekt wizualny Nexus One](README.md) |
| **Dokumenty powiązane** | [Wzorzec wizualny stron WebUI, motywy na stronach i strona ostrzeżenia ochrony](../../../../docs/adr/nexus-one/0053-webui-visual-pattern.md) · [Strona startowa z rozmową z Nexus i pasek narzędzi Nexus](../../../../docs/adr/nexus-one/0042-start-page-and-toolbar-design.md) · [Dokumentacja systemu projektowego](../design-system/guide.md) |
| **Źródła normatywne** | `apps/nexus-one-browser/webui/src/page.css` · `apps/nexus-one-browser/webui/src/brand.css` · `apps/nexus-one-browser/webui/src/ui/` · `apps/nexus-one-browser/webui/src/theme.ts` |
| **Zasada nadrzędna** | Kolory tekstu, obrysu, statusu i powierzchni pochodzą wyłącznie z tokenów; stała jest tylko paleta marki „Laguna”. |

---

## Spis treści

1. [Cel i obowiązywanie](#1-cel-i-obowiązywanie)
2. [Elementy wzorca](#2-elementy-wzorca)
3. [Motywy](#3-motywy)
4. [Czego unikać](#4-czego-unikać)
5. [Zrzuty](#5-zrzuty)

---

## 1. Cel i obowiązywanie

Wzorzec obowiązuje od 2026-10-11 ([Wzorzec wizualny stron WebUI, motywy na stronach i strona ostrzeżenia ochrony](../../../../docs/adr/nexus-one/0053-webui-visual-pattern.md)). Zastępuje makiety z katalogu `propozycje-2026-10-01/`, których
nie ma w repozytorium. Jeden opis wyglądu stron WebUI wyprowadzono z nowej karty (`chrome://nexus-newtab`), którą właściciel uznał za wzorzec
([Strona startowa z rozmową z Nexus i pasek narzędzi Nexus](../../../../docs/adr/nexus-one/0042-start-page-and-toolbar-design.md)). Każda strona poza nową kartą (ustawienia, powitanie, historia, notatki, kolekcje, asystent, pliki,
ostrzeżenie ochrony, godziny dostępu) jest zbudowana według tego opisu.

---

## 2. Elementy wzorca

| Element | Zasada | Gdzie w kodzie |
|---|---|---|
| Tło | trzy rozmyte plamy w kolorach „Laguna” (morski, indygo, fiolet), wyłączane przy `prefers-reduced-motion`; ciemne motywy mają je słabsze | `page.css` (`.ambient`) |
| Znak | „Satelita” na gradiencie „Laguna” z krążącym satelitą; obok napis `nexus one` (`nexus` średnią wagą w kolorze przygaszonym, `one` pogrubione) | `brand-mark.ts`, `ui/page-head.ts` |
| Karta | szkło: powierzchnia motywu w 72% przezroczystości, obrys 10% koloru tekstu, rozmycie tła 18 px, promień 18 px, cień z tokenów | `brand.css` (`--nexus-glass*`), `ui/surface.css` |
| Rytm | odstępy 4, 8, 12, 16, 24 px z tokenów; kolumna do 62 rem (ustawienia), 40 rem (powitanie), 34 rem (ostrzeżenie i godziny dostępu); panele boczne w pełnej szerokości | `pages/*/…css` |
| Typografia | krój systemowy z tokenów; tytuł strony 28 px i waga 700, tytuł karty 15 px i waga 600, tekst 14 px, podpis 13 px w kolorze przygaszonym | tokeny `--nx-font-*` |
| Akcja główna | jeden przycisk w kolorze akcentu (`--nx-color-accent-default`, tekst `--nx-color-fg-on-accent`); gradient Laguna zostaje na znaku i tle, nie na przyciskach z tekstem (kontrast) | `nx-button variant="primary"` |
| Wybór jednej wartości | grupa przycisków radiowych pod kapsułą (`segmented`) albo karty z miniaturą (`appearance`, `welcome-kind`) | `ui/segmented.css`, `pages/collections/appearance.css`, `pages/welcome/welcome.css` |
| Stan | kapsuła ze znacznikiem i słowem w kolorach statusu (`pill`) | `ui/pill.css` |
| Lista w panelu | wiersze z kafelkiem (litera strony albo ikona), tytułem, podpisem i działaniami; podświetlenie szkłem po wskazaniu kursorem i fokusie | `ui/pane.css` |
| Stan pusty | kafelek z ikoną w kolorze akcentu i jedno zdanie; bez ilustracji | `ui/pane.css` (`pane-empty`) |
| Ruch | wejście strony 0,6–0,7 s (`translateY` 12–14 px, krzywa `--nexus-ease-rise`); satelita 14 s; przy `prefers-reduced-motion` bez ruchu | `*.css` |
| Fokus | obrys 2 px w `--nx-color-border-focus`, odstęp 2 px | wszędzie |

---

## 3. Motywy

Strony pokazują cztery motywy systemu projektowego: jasny, ciemny, AMOLED i Północ (Midnight). Jasny i ciemny wynikają ze schematu systemu (`prefers-color-scheme`); odmiana ciemna jest wyborem w ustawieniach
(`getDarkVariant`) i trafia na stronę jako `data-nx-theme` (`theme.ts`). Do 2026-10-11 strony znały tylko jasny i zwykły ciemny, więc AMOLED i Północ działały w ramie okna, a nie na stronach.

Kolory tekstu, obrysu, statusu i powierzchni pochodzą wyłącznie z tokenów. Wyjątkiem jest paleta marki „Laguna” (`brand.css`: `--nexus-laguna-*`), stała w każdym motywie.

---

## 4. Czego unikać

- gradientów na przyciskach i kartach (kontrast tekstu, przypadkowy kolor);
- emoji i ikon w kafelkach zamiast rysunku liniowego z `ui/icons.ts`;
- kart o jednakowej wadze w siatce „ikona, tytuł, zdanie”: strona ma jeden element główny (pole rozmowy, plan, decyzja);
- obrysów w kolorze powierzchni (w AMOLED znikają): obrys szkła liczy się od koloru tekstu.

---

## 5. Zrzuty

`screenshots/<strona>-<motyw>-<język>.png`: strony `newtab`, `welcome`, `settings`, `history`, `notes`, `collections`, `assistant`, `cloud`, `protection-warning`; motywy `light`, `dark`, `amoled`,
`midnight`; języki `pl`, `en`. Zrzuty powstają z serwera podglądu (`apps/nexus-one-browser/webui/preview`) z danymi pokazowymi i usługami podstawionymi w `fetch`. Nie są zrzutami zbudowanej przeglądarki: układ okna
(ramę, pasek modułów) pokazuje dopiero przebieg w Chromium. Strona godzin dostępu (`access-blocked`) nie ma jeszcze zrzutów.

Zrzuty odtwarza się po każdej zmianie wyglądu strony; stare nie zostają obok nowych.

---

*Koniec dokumentu. Wzorzec wizualny stron: nowa karta — Specyfikacja docelowa, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
