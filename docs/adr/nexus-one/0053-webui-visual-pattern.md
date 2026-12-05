<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-one/0053-webui-visual-pattern.md -->
<!-- Responsibility:   Documents 0053-webui-visual-pattern.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus One — Wzorzec wizualny stron WebUI, motywy na stronach i strona ostrzeżenia ochrony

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
| **Tytuł** | Wzorzec wizualny stron WebUI, motywy na stronach i strona ostrzeżenia ochrony |
| **Klasa dokumentu** | Specyfikacja docelowa |
| **Status decyzji** | Proponowana (akceptuje właściciel; zmiany w kodzie z 2026-10-11); wygląd sprawdzony na zrzutach z serwera podglądu, nie w zbudowanej przeglądarce |
| **Odbiorcy** | deweloper · projektant |
| **Przeznaczenie** | Ustala wzorzec wizualny stron WebUI wyprowadzony z nowej karty, dostarczanie odmian ciemnych na strony i stronę ostrzeżenia ochrony jako stronę WebUI. |
| **Zakres** | wzorzec wizualny, odmiany ciemne na stronach, wspólne części, kolory akcji, strona ostrzeżenia ochrony, dostęp strony ustawień do sieci, podgląd bez budowy Chromium |
| **Poza zakresem** | opis wzorca — [Wzorzec wizualny stron Nexus One: nowa karta](../../../design/brand/nexus-one/patterns/pattern-new-card.md); ochrona z list — [Ochrona przed niebezpiecznymi stronami z otwartych list zagrożeń](0044-protection-open-threat-lists.md) |
| **Dokument nadrzędny** | [Rejestr decyzji](decisions.md) |
| **Dokumenty powiązane** | [Strona startowa z rozmową z Nexus i pasek narzędzi Nexus](0042-start-page-and-toolbar-design.md) · [Dostęp paneli WebUI Nexus do sieci](0035-webui-network-access.md) · [Ochrona przed niebezpiecznymi stronami z otwartych list zagrożeń](0044-protection-open-threat-lists.md) · [Wzorzec wizualny stron Nexus One: nowa karta](../../../design/brand/nexus-one/patterns/pattern-new-card.md) |
| **Źródła normatywne** | `przegladarka/webui/src/ui/` · `przegladarka/webui/src/theme.ts` · `przegladarka/webui/src/brand.css` · `przegladarka/browser/ui/webui/nexus_panel_ui.cc` · `przegladarka/webui/preview/` |
| **Zasada nadrzędna** | Wzorcem wizualnym jest nowa karta; kolory pochodzą z tokenów, a stałe są tylko kolory marki. |

---

## Spis treści

1. [Kontekst](#1-kontekst)
2. [Decyzja](#2-decyzja)
3. [Konsekwencje](#3-konsekwencje)

---

## 1. Kontekst

Decyzja [Strona startowa z rozmową z Nexus i pasek narzędzi Nexus](0042-start-page-and-toolbar-design.md) opierała się na makiecie okna i
jej zrzutach, których nie ma w repozytorium ani na serwerze. Poza nową kartą strony `settings`, `welcome`, `history`, `notes`
i `collections` były listami w jednym arkuszu `page.css` bez projektu wizualnego. Motywy AMOLED i Północ docierały do ramy okna
(mikser kolorów), ale nie do stron, które znały tylko motyw jasny i `prefers-color-scheme: dark`. Strona ostrzeżenia ochrony była
wbudowanym kodem HTML z gradientem wpisanym na stałe.

---

## 2. Decyzja

| Numer | Obszar | Rozstrzygnięcie |
|---|---|---|
| 1 | Wzorzec | nowa karta; reguły opisuje [Wzorzec wizualny stron Nexus One: nowa karta](../../../design/brand/nexus-one/patterns/pattern-new-card.md); strony `settings` i `welcome` są kartami na tle „Laguna”; `history`, `notes`, `collections`, `assistant` i `cloud` to panele boczne z nagłówkiem ze znakiem i wierszami w szkle; paleta „Laguna” i znak „Satelita” nie zmieniają się |
| 2 | Odmiana ciemna | `theme.ts` ustawia `data-nx-theme` z preferencji odmiany ciemnej, gdy schemat systemu jest ciemny; wybór w ustawieniach przemalowuje stronę od razu |
| 3 | Wspólne części | w `webui/src/ui/`: karta (`surface`), wybór jednej wartości (`segmented`), kapsuła stanu (`pill`), rama i wiersze panelu (`pane`), nagłówek strony, ikony liniowe, plakietki plików; kolory wyłącznie z tokenów, stałe tylko kolory marki w `brand.css` |
| 4 | Akcje | tekst akcji w kolorze akcentu systemu projektowego, nie na gradiencie (biały tekst na jasnoniebieskim końcu gradientu nie spełnia kontrastu 4,5:1); dotyczy przycisku wysyłania w asystencie i na nowej karcie |
| 5 | Ostrzeżenie ochrony | strona WebUI `chrome://protection-warning/?url=<adres>` (wyświetlana jako `nexus://protection-warning`); blokada w głównej ramce przerywa nawigację i otwiera stronę w karcie, a ramki podrzędne są tylko blokowane; przyciski: „Wróć” (wstecz albo nowa karta), „Przejdź mimo to” (wyjątek dla hosta w danym profilu do zamknięcia profilu, okno incognito ma własny wyjątek: `NexusProtectionService::AllowHost`), „Zgłoś błąd” (`POST /protection/report` serwera aktualizacji z samą nazwą hosta; serwer zapisuje zgłoszenie w katalogu przyjęć `threats/`) |
| 6 | Strona ustawień | może łączyć się z usługami Nexus ([Dostęp paneli WebUI Nexus do sieci](0035-webui-network-access.md)), bo czyta plan konta (`/api/nexus-one/permissions`, przy starcie i co 15 minut); CSP `connect-src` nadal ogranicza ją do usług Nexus, a strony powitalna i ostrzeżenia nie mają sieci |
| 7 | Podgląd | `webui/preview` (Vite, mostek przeglądarki z danymi pokazowymi) służy do oglądania stron i zrzutów; nie zastępuje przebiegu w zbudowanej przeglądarce |

---

## 3. Konsekwencje

- Zrzuty wyglądu istnieją w czterech motywach i dwóch językach; zrzuty zbudowanych zasobów w prawdziwej przeglądarce pozostają do
  obejrzenia po budowie ([Stan weryfikacji](../../architecture/nexus-one/validation/gates.md)).
- Test przeglądarkowy `OnlyServicePagesMayUseTheNetwork` obejmuje `nexus-settings`; testy strony ostrzeżenia (strona, „Wróć”,
  „Przejdź mimo to”) zastąpiły trzy wcześniejsze testy `NexusProtectionBrowserTest`; obie zmiany są napisane i nieuruchomione.
- Klasy `panel*`, `item*`, `turn*` i `chat-input*` w `page.css` (asystent, pliki) nie mają przedrostka komponentu; przy najbliższej
  przebudowie interfejsu trzeba je przenieść, a nowe części mają przedrostki `surface`, `segmented`, `pill`, `pane`, `page-head`,
  `settings`, `welcome`, `appearance`, `protection-warning`, `assistant`.

---

*Koniec dokumentu. Wzorzec wizualny stron WebUI, motywy na stronach i strona ostrzeżenia ochrony — Specyfikacja docelowa, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
