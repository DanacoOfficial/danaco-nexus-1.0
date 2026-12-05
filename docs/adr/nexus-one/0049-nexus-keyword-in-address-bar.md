<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-one/0049-nexus-keyword-in-address-bar.md -->
<!-- Responsibility:   Documents 0049-nexus-keyword-in-address-bar.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus One — „@nexus” w pasku adresu zamiast „@gemini”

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
| **Tytuł** | „@nexus” w pasku adresu zamiast „@gemini” |
| **Klasa dokumentu** | Specyfikacja docelowa |
| **Status decyzji** | Przyjęta (2026-10-01) |
| **Odbiorcy** | deweloper · projektant |
| **Przeznaczenie** | Ustala, że słowo kluczowe pakietu startowego „@gemini” zastępuje „@nexus”, a pasek adresu proponuje zadanie pytania Nexusowi. |
| **Zakres** | słowo kluczowe `@nexus`, zachowanie nowej karty z parametrem `ask`, wersja danych pakietu startowego, wiersz „Zapytaj Nexus” w podpowiedziach, tekst podpowiedzi w pustym pasku |
| **Poza zakresem** | ochrona wyszukiwarki domyślnej — [Brak kluczy Google API i usług Google](0010-no-google-services.md); strona nowej karty — [Strona nowej karty](0030-new-tab-page.md) |
| **Dokument nadrzędny** | [Rejestr decyzji](decisions.md) |
| **Dokumenty powiązane** | [Strona startowa z rozmową z Nexus i pasek narzędzi Nexus](0042-start-page-and-toolbar-design.md) · [Brak kluczy Google API i usług Google](0010-no-google-services.md) · [Strona nowej karty](0030-new-tab-page.md) |
| **Źródła normatywne** | `przegladarka/patches/170-nexus-keyword.patch` · `przegladarka/patches/190-omnibox-ask.patch` · `przegladarka/browser/ui/nexus_browsertest.cc` |
| **Zasada nadrzędna** | Tekst bez słowa `@nexus` szuka w domyślnej wyszukiwarce (DuckDuckGo); pytanie do Nexusa jest zawsze wyborem użytkownika. |

---

## Spis treści

1. [Kontekst](#1-kontekst)
2. [Decyzja](#2-decyzja)
3. [Konsekwencje](#3-konsekwencje)

---

## 1. Kontekst

Makieta okna ([Strona startowa z rozmową z Nexus i pasek narzędzi Nexus](0042-start-page-and-toolbar-design.md)) ma w pasku adresu
napis „Zapytaj Nexus albo wpisz adres”. Chromium ma pakiet startowy słów kluczowych (`@bookmarks`, `@history`, `@tabs`, `@gemini`)
z gotowym interfejsem „Zapytaj <nazwa>”. Wpis `@gemini` otwierał usługę Google, czego Nexus One nie chce
([Brak kluczy Google API i usług Google](0010-no-google-services.md)).

---

## 2. Decyzja

| Element | Rozstrzygnięcie |
|---|---|
| Słowo kluczowe | wpis `@gemini` pakietu startowego staje się `@nexus` (łatka `170-nexus-keyword.patch`): nazwa „Nexus”, adres `chrome://nexus-newtab/?ask={searchTerms}`; pasek adresu pokazuje „@nexus – Zapytaj Nexus”, a po wyborze „Zapytaj Nexus” przed polem |
| Nowa karta | strona z parametrem `ask` od razu zadaje pytanie asystentowi Nexusa (ta sama rozmowa co w polu nowej karty) i usuwa parametr z adresu, żeby odświeżenie nie pytało ponownie |
| Wersja danych | wersja danych pakietu startowego 14, więc istniejące profile dostają `@nexus` zamiast zapisanego `@gemini` |
| Wyszukiwarka domyślna | zostaje DuckDuckGo: tekst bez `@nexus` szuka w sieci |
| Pusty pasek | tekst „Zapytaj Nexus, szukaj w <wyszukiwarka> albo wpisz adres” (`IDS_NEXUS_OMNIBOX_PLACEHOLDER`, `omnibox_placeholder_util.cc`), bo klawisz Enter nadal szuka w domyślnej wyszukiwarce (łatka `190-omnibox-ask.patch`) |
| Podpowiedź „Zapytaj Nexus” | do każdego wpisanego pytania (nie adresu, nie `@…`, nie pola wyszukiwania nowej karty upstream) `FeaturedSearchProvider` dodaje wiersz „<pytanie> – Zapytaj Nexus” (typ wyszukiwania ze słowem kluczowym `@nexus`, opis z `IDS_AUTOCOMPLETE_ASK_DESCRIPTION`) z trafnością 450, czyli pod domyślnym wyszukiwaniem i historią, nigdy jako domyślny; bez nowego typu dostawcy podpowiedzi |

---

## 3. Konsekwencje

- Pytanie do Nexusa z paska adresu nie wymaga nowego dostawcy podpowiedzi; łatka dotyka trzech plików.
- Ikona wpisu to upstreamowa ikona „iskry” Gemini; podmiana na znak Nexusa pozostaje do zrobienia.
- W Chromium 156 enum typu dopasowania nazywa się `omnibox::AutocompleteMatchType::kSearchOtherEngine`
  ([Przejście na Chromium 156](0073-chromium-156.md)).

---

*Koniec dokumentu. „@nexus” w pasku adresu zamiast „@gemini” — Specyfikacja docelowa, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
