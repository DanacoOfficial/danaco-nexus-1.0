<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/architecture/nexus-one/architecture/pages-webui.md -->
<!-- Responsibility:   Documents pages-webui.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus One — Widoki WebUI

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
| **Tytuł** | Widoki WebUI |
| **Klasa dokumentu** | Stan wdrożenia |
| **Odbiorcy** | deweloper · projektant · właściciel produktu |
| **Przeznaczenie** | Wymienia widoki WebUI przeglądarki, ich realizację (własna strona albo strona upstream z motywem) i stan. |
| **Zakres** | 17 widoków, zasada doboru strony własnej i upstream, wymagania wspólne |
| **Poza zakresem** | wygląd — [Wzorzec wizualny stron Nexus One: nowa karta](../../../../design/brand/nexus-one/patterns/pattern-new-card.md); zakres widoków i decyzja o stronach upstream — rozdz. 3 [Wymagań produktu](prd.md) |
| **Dokument nadrzędny** | [Dokumentacja Nexus One](../README.md) |
| **Dokumenty powiązane** | [Wymagania produktu](prd.md) · [Doświadczenie użytkownika](ux.md) · [Budowa stron WebUI i panel boczny](../../../adr/nexus-one/0026-webui-build-and-side-panel.md) · [Wzorzec wizualny stron WebUI, motywy na stronach i strona ostrzeżenia ochrony](../../../adr/nexus-one/0053-webui-visual-pattern.md) |
| **Źródła normatywne** | `apps/nexus-one-browser/webui/src/pages/` · `apps/nexus-one-browser/browser/ui/webui/nexus_panel_ui.h` · `apps/nexus-one-browser/patches/040-side-panel.patch` · `apps/nexus-one-browser/patches/045-pages.patch` |
| **Zasada nadrzędna** | Tam, gdzie Chromium ma dojrzałą stronę wewnętrzną, Nexus One ją zachowuje i zmienia motyw oraz teksty; własne strony powstają tylko dla funkcji Nexus. |

---

## Spis treści

1. [Zasada doboru](#1-zasada-doboru)
2. [Widoki](#2-widoki)
3. [Wymagania wspólne](#3-wymagania-wspólne)

---

## 1. Zasada doboru

Zasada ([Interfejs przeglądarki: rama w Views, strony w WebUI](../../../adr/nexus-one/0002-browser-ui-views-and-webui-lit.md), [Budowa stron WebUI i panel boczny](../../../adr/nexus-one/0026-webui-build-and-side-panel.md)): tam, gdzie Chromium ma dojrzałą stronę
wewnętrzną, Nexus One ją zachowuje (dostępność, testy, zasady) i zmienia motyw (mikser kolorów z tokenów systemu projektowego) oraz teksty; własne strony w Lit i systemie projektowym powstają tylko dla funkcji Nexus.

Właściciel rozstrzygnął (12.10.2026), że strony Chromium z motywem (pobrania, hasła, historia, zakładki, rozszerzenia) wystarczają jako widoki: własnych odpowiedników tych stron nie będzie. Wygląd tych stron w motywach
`amoled` i `midnight` wymaga zbudowanej przeglądarki i jest sprawdzany w [Stan weryfikacji](../validation/gates.md).

---

## 2. Widoki

| Widok | Realizacja | Stan |
|---|---|---|
| Start (pierwsze uruchomienie) | własna strona `chrome://nexus-welcome` (logowanie kontem Nexus, wybór rodzaju profilu, tylko z profilu osobistego) | kod i wygląd gotowe; otwierana przy pierwszym uruchomieniu (`startup_tab_provider.cc`, łatka `045-pages.patch`), gdy preferencje instalatora nie podają własnych kart |
| Nowa karta | własna strona `chrome://nexus-newtab` pod `chrome://newtab` (wyszukiwarka, skróty, przestrzenie robocze, kolekcje), [Strona nowej karty](../../../adr/nexus-one/0030-new-tab-page.md) | gotowe |
| Strona domowa | nowa karta (`homepage_is_newtabpage`) | gotowe |
| Ustawienia | upstream `chrome://settings` i strona `chrome://nexus-settings` (konto, rodzaj profilu, plan i kredyty, Sync, asystent, układ okna, motyw ciemny, ochrona, kopia zapasowa profilu, przeglądarka domyślna, język, wersja i aktualizacje, odnośnik do ustawień przeglądarki) | kod i wygląd gotowe (zrzuty z podglądu); wpis „Nexus settings” pod „Ustawieniami” w menu aplikacji (`IDC_SHOW_NEXUS_SETTINGS`, łatka `040`) |
| Profil | upstream wybór profilu i rodzaj profilu wybierany na stronie powitalnej, pokazywany w ustawieniach Nexus | gotowe |
| Konto | konto prowadzi Nexus Home (`/portal/konto`); w ustawieniach przycisk logowania i wylogowania | w przeglądarce logowanie i wylogowanie; zarządzanie kontem w Nexus Home |
| Asystent Nexus | panel boczny asystenta (rozmowy Nexusa; PDF i pliki jako załączniki; akcje do Nexusa) | kod i wygląd gotowe (zrzuty z podglądu) |
| Cloud | panel boczny na API plików Nexusa | kod i wygląd gotowe (zrzuty z podglądu) |
| Pobrania | upstream `chrome://downloads`; „Zapisz w Cloud” w panelu plików | upstream z motywem |
| Hasła | upstream Menedżer haseł (Sync Nexus, klucze dostępu) | upstream z motywem |
| Historia | upstream `chrome://history` i własny panel boczny | panel: kod i wygląd gotowe; strona upstream z motywem |
| Zakładki | upstream `chrome://bookmarks` i panel boczny Chromium | upstream z motywem |
| Kolekcje i notatki | panel boczny Kolekcje i Notatki | kod i wygląd gotowe (zrzuty z podglądu) |
| Rozszerzenia | upstream `chrome://extensions` (Manifest V3, sklep) | upstream z motywem |
| Przestrzenie robocze | sekcja w panelu Kolekcji i nowa karta | gotowe |
| Ostrzeżenie ochrony | własna strona `chrome://protection-warning` (`nexus://protection-warning`): wróć, przejdź mimo to, zgłoś błąd | kod i wygląd gotowe; niezbudowane |
| Godziny dostępu | własna strona `chrome://access-blocked` (`nexus://access-blocked`), pokazywana zamiast adresu poza godzinami dostępu dziecka | kod i testy napisane; bez zrzutów; niezbudowane |

---

## 3. Wymagania wspólne

Klawiatura, ARIA, stany pusty, ładowania i błędu, polski i angielski przez GRIT, testy interfejsu z axe bez naruszeń poważnych i krytycznych.

---

*Koniec dokumentu. Widoki WebUI — Stan wdrożenia, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
