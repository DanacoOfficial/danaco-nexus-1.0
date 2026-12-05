<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-one/0038-sidebar-module-access.md -->
<!-- Responsibility:   Documents 0038-sidebar-module-access.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus One — Dostęp do modułów panelu bocznego z menu i klawiatury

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
| **Tytuł** | Dostęp do modułów panelu bocznego z menu i klawiatury |
| **Klasa dokumentu** | Specyfikacja docelowa |
| **Status decyzji** | Przyjęta (2026-09-30) |
| **Odbiorcy** | deweloper · tester |
| **Przeznaczenie** | Ustala menu i skróty klawiszowe otwierające moduły panelu bocznego Nexus. |
| **Zakres** | podmenu w menu aplikacji, skróty `Alt+Shift+1…5`, domyślne przypięcie akcji, testy |
| **Poza zakresem** | budowa macOS — [Budowa, podpis i notaryzacja na macOS](0056-macos-build-and-signing.md); opis modułów — [Panel boczny](../../../apps/nexus-one-browser/docs/sidebar.md) |
| **Dokument nadrzędny** | [Rejestr decyzji](decisions.md) |
| **Dokumenty powiązane** | [Budowa stron WebUI i panel boczny](0026-webui-build-and-side-panel.md) · [Budowa, podpis i notaryzacja na macOS](0056-macos-build-and-signing.md) · [Panel boczny](../../../apps/nexus-one-browser/docs/sidebar.md) |
| **Źródła normatywne** | `przegladarka/patches/040-side-panel.patch` · `przegladarka/browser/ui/nexus_interactive_uitest.cc` · `przegladarka/docs/sidebar.md` |
| **Zasada nadrzędna** | Każdy moduł panelu bocznego ma pozycję w menu i skrót; pasek narzędzi pozostaje bez zmian względem upstreamu. |

---

## Spis treści

1. [Kontekst](#1-kontekst)
2. [Decyzja](#2-decyzja)
3. [Stan wykonania](#3-stan-wykonania)
4. [Konsekwencje](#4-konsekwencje)

---

## 1. Kontekst

Panel boczny ma pięć modułów: Asystent, Cloud, Kolekcje, Notatki i Historię. Skrót `Ctrl+Shift+.` otwiera tylko Asystenta,
a pozostałe moduły są osiągalne wyłącznie przez akcje przypięte do paska narzędzi (`kActionSidePanelShowNexus*`), które
użytkownik musi sam przypiąć. Brak pozycji w menu aplikacji i skrótów utrudnia odkrycie modułów i uniemożliwia test panelu
plików sterowany klawiaturą.

---

## 2. Decyzja

| Element | Zasada |
|---|---|
| Menu aplikacji | podmenu „Nexus One” z pięcioma modułami (polecenia `IDC_SHOW_NEXUS_*_SIDE_PANEL` z łatki `040-side-panel.patch`) i ustawieniami Nexus |
| Skróty | `Alt+Shift+1…5` (Asystent, Cloud, Kolekcje, Notatki, Historia) w `accelerator_table.cc`; kombinacje wolne w Chromium na Linuksie i Windows; na macOS `Cmd+Option+1…5` |
| Pasek narzędzi | akcje modułów nie są domyślnie przypięte poza wskazanymi w [Strona startowa z rozmową z Nexus i pasek narzędzi Nexus](0042-start-page-and-toolbar-design.md) |
| Testy | test przeglądarkowy: każdy skrót otwiera właściwy wpis panelu; test end-to-end otwiera panel asystenta skrótem |

---

## 3. Stan wykonania

- Windows i Linux: pięć wpisów `Alt+Shift+1…5` w tabeli skrótów łatki, test `ModuleShortcutsOpenModules` w
  `nexus_interactive_uitest.cc` napisany i nieuruchomiony.
- macOS: skróty `Cmd+Option+1…5` mają osobną tabelę (`global_keyboard_shortcuts_mac.mm`) i czekają na budowę na Macu
  (Blokady).

---

## 4. Konsekwencje

- Zmiana łatki wymaga przebudowy; wdrażana po zakończeniu budowy oficjalnej, żeby nie unieważniać trwającej kompilacji.
- Skróty są opisane w [Panel boczny](../../../apps/nexus-one-browser/docs/sidebar.md) i w [Doświadczenie użytkownika](../../architecture/nexus-one/architecture/ux.md).

---

*Koniec dokumentu. Dostęp do modułów panelu bocznego z menu i klawiatury — Specyfikacja docelowa, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
