<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-one/0003-no-electron.md -->
<!-- Responsibility:   Documents 0003-no-electron.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus One — Brak Electrona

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
| **Tytuł** | Brak Electrona |
| **Klasa dokumentu** | Specyfikacja docelowa |
| **Status decyzji** | Przyjęta (2026-09-29) |
| **Odbiorcy** | deweloper · architekt |
| **Przeznaczenie** | Rozstrzyga, że żaden komponent Nexus One nie używa Electrona, i wskazuje odpowiedniki w drzewie Chromium. |
| **Zakres** | analiza funkcji przeglądarki pod kątem potrzeby Electrona |
| **Poza zakresem** | wybór technologii interfejsu — [Interfejs przeglądarki: rama w Views, strony w WebUI](0002-browser-ui-views-and-webui-lit.md) |
| **Dokument nadrzędny** | [Rejestr decyzji](decisions.md) |
| **Dokumenty powiązane** | [Interfejs przeglądarki: rama w Views, strony w WebUI](0002-browser-ui-views-and-webui-lit.md) · [Nexus Updater](0007-updater.md) |
| **Źródła normatywne** | `przegladarka/browser/` · `przegladarka/patches/` · drzewo Chromium (`chrome/browser/ui/views/side_panel/`, `chrome/updater/`, `chrome/installer/`) |
| **Zasada nadrzędna** | Każda funkcja jest realizowana w drzewie Chromium albo jako usługa serwerowa; drugiego silnika Chromium w produkcie nie ma. |

---

## Spis treści

1. [Kontekst i problem](#1-kontekst-i-problem)
2. [Analiza funkcji](#2-analiza-funkcji)
3. [Decyzja](#3-decyzja)
4. [Konsekwencje](#4-konsekwencje)

---

## 1. Kontekst i problem

Zlecenie dopuszczało Electron wyłącznie wtedy, gdy któraś funkcja go wymaga (okno ustawień, aktualizator,
narzędzia pomocnicze). Trzeba ustalić, czy taka funkcja istnieje.

---

## 2. Analiza funkcji

| Funkcja | Realizacja w Chromium | Electron potrzebny |
|---|---|---|
| Strony wewnętrzne (ustawienia, historia, asystent, pliki w chmurze) | WebUI (`content/public/browser/web_ui_controller.h`) | nie |
| Panel boczny z modułami | `SidePanelRegistry` i `SidePanelEntry` (`chrome/browser/ui/views/side_panel/`) | nie |
| Aktualizator | `//chrome/updater` (Omaha 4) | nie |
| Instalator Windows | `mini_installer` i `setup.exe` (`chrome/installer/`) | nie |
| Pakiety Linux | `chrome/installer/linux` (deb i rpm) | nie |
| Integracja z systemem (powiadomienia, schowek, protokoły) | `chrome/browser/notifications`, `ui/base/clipboard`, `shell_integration` | nie |
| Aplikacje pomocnicze (zgłaszanie awarii) | `third_party/crashpad` | nie |

---

## 3. Decyzja

Electron nie jest używany w żadnym komponencie. Każda funkcja jest realizowana w drzewie Chromium albo jako
usługa serwerowa.

---

## 4. Konsekwencje

- Produkt ma jedną kopię silnika Chromium; Electron dodałby drugą, około 150 MB, z osobnym cyklem łatek.
- Brak Node.js w procesie z dostępem do systemu zmniejsza powierzchnię ataku.
- Żadna potrzebna funkcja nie traci realizacji: każda ma odpowiednik w Chromium.

---

*Koniec dokumentu. Brak Electrona — Specyfikacja docelowa, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
