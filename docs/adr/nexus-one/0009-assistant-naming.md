<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-one/0009-assistant-naming.md -->
<!-- Responsibility:   Documents 0009-assistant-naming.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus One — Identyfikatory techniczne asystenta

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
| **Tytuł** | Identyfikatory techniczne asystenta |
| **Klasa dokumentu** | Specyfikacja docelowa |
| **Status decyzji** | Przyjęta w części (2026-09-29): identyfikator `assistant` obowiązuje; nazwa „Nexus Copilot” wypadła na rzecz asystenta Nexus ([Nexus One jako część pakietu połączonych aplikacji Nexus](0043-connected-nexus-suite.md)) |
| **Odbiorcy** | deweloper · osoba odpowiedzialna za markę |
| **Przeznaczenie** | Ustala, że kod, interfejsy i nazwy techniczne używają identyfikatora `assistant`, a nazwa marketingowa asystenta występuje tylko w zasobach tekstowych. |
| **Zakres** | ryzyko znakowe nazwy „Copilot”, zasada nazewnictwa technicznego, miejsce nazwy marketingowej |
| **Poza zakresem** | obecny model asystenta — [Nexus One jako część pakietu połączonych aplikacji Nexus](0043-connected-nexus-suite.md) |
| **Dokument nadrzędny** | [Rejestr decyzji](decisions.md) |
| **Dokumenty powiązane** | [Nexus One jako część pakietu połączonych aplikacji Nexus](0043-connected-nexus-suite.md) · [Asystent w przeglądarce](0054-assistant-models-documents-plan.md) |
| **Źródła normatywne** | `przegladarka/app/strings.json` · `przegladarka/browser/ui/webui/nexus_panel_ui.h` · `przegladarka/webui/src/pages/assistant/` |
| **Zasada nadrzędna** | Nazwa marketingowa asystenta żyje wyłącznie w zasobach tekstowych; zmiana nazwy to zmiana wartości w tłumaczeniach. |

---

## Spis treści

1. [Kontekst i problem](#1-kontekst-i-problem)
2. [Analiza ryzyka](#2-analiza-ryzyka)
3. [Decyzja](#3-decyzja)
4. [Konsekwencje](#4-konsekwencje)

---

## 1. Kontekst i problem

„Copilot” jest zarejestrowanym znakiem towarowym Microsoft (między innymi dla asystenta AI w Edge i Windows)
oraz GitHub. Nexus One konkuruje bezpośrednio z Microsoft Edge w tej samej klasie towarów, czyli oprogramowania
i usług AI.

---

## 2. Analiza ryzyka

| Czynnik | Ocena |
|---|---|
| Podobieństwo znaku | wysokie: „Copilot” byłby elementem dominującym nazwy |
| Podobieństwo towarów | identyczne (asystent AI w przeglądarce) |
| Renoma znaku | wysoka |
| Prawdopodobieństwo sprzeciwu przy rejestracji znaku „Nexus Copilot” | wysokie |
| Koszt zmiany nazwy po wydaniu | wysoki, jeśli nazwa jest w kodzie, adresach i interfejsach |

Ryzyko jest istotne.

---

## 3. Decyzja

- Kod, interfejsy, adresy wewnętrzne i nazwy pakietów używają nazwy technicznej `assistant`
  (`chrome://nexus-assistant.top-chrome`, panel boczny `NexusAssistant`).
- Nazwa marketingowa występuje wyłącznie w zasobach tekstowych (`przegladarka/app/strings.json`, z których powstają
  pliki GRIT i pliki WebUI).
- Późniejsza decyzja zastąpiła nazwę „Nexus Copilot” asystentem Nexus, wspólnym z aplikacją Nexus; zasada nazewnictwa
  technicznego pozostała.

---

## 4. Konsekwencje

- Zmiana nazwy nie wymaga refaktoryzacji ani migracji danych.
- Nazwy wewnętrzne i nazwa widoczna dla użytkownika mogą się różnić; różnicę opisuje ten dokument.

---

*Koniec dokumentu. Identyfikatory techniczne asystenta — Specyfikacja docelowa, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
