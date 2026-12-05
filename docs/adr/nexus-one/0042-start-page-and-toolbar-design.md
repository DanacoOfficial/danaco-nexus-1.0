<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-one/0042-start-page-and-toolbar-design.md -->
<!-- Responsibility:   Documents 0042-start-page-and-toolbar-design.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus One — Strona startowa z rozmową z Nexus i pasek narzędzi Nexus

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
| **Tytuł** | Strona startowa z rozmową z Nexus i pasek narzędzi Nexus |
| **Klasa dokumentu** | Specyfikacja docelowa |
| **Status decyzji** | Przyjęta (2026-10-01): układ, znak, pasek modułów |
| **Odbiorcy** | deweloper · projektant |
| **Przeznaczenie** | Ustala układ nowej karty z rozmową z Nexus, pasek narzędzi i pasek modułów oraz znak Nexus One („Satelita” na gradiencie „Laguna”). |
| **Zakres** | nowa karta, dostęp do sieci nowej karty, pasek narzędzi, budowa WebUI, decyzje właściciela o znaku, pasku modułów i ustawieniach |
| **Poza zakresem** | wzorzec wizualny wszystkich stron — [Wzorzec wizualny stron WebUI](0053-webui-visual-pattern.md) |
| **Dokument nadrzędny** | [Rejestr decyzji](decisions.md) |
| **Dokumenty powiązane** | [Strona nowej karty](0030-new-tab-page.md) · [Dostęp paneli WebUI Nexus do sieci](0035-webui-network-access.md) · [Wzorzec wizualny stron WebUI](0053-webui-visual-pattern.md) · [Znak Nexus One w rodzinie Danaco Nexus](0020-logo-danaco-nexus-family.md) · [Wzorzec nowej karty](../../../design/brand/nexus-one/patterns/pattern-new-card.md) |
| **Źródła normatywne** | `przegladarka/webui/src/pages/newtab/` · `przegladarka/patches/100-pinned-nexus-actions.patch` · `przegladarka/patches/110-no-api-keys-infobar.patch` · `przegladarka/patches/140-module-rail.patch` |
| **Zasada nadrzędna** | Znak i paleta Nexus One („Satelita”, „Laguna”) są decyzją właściciela; gradient Aurora należy wyłącznie do znaku Nexusa. |

---

## Spis treści

1. [Kontekst](#1-kontekst)
2. [Decyzja](#2-decyzja)
3. [Decyzje właściciela z 2026-10-01](#3-decyzje-właściciela-z-2026-10-01)
4. [Konsekwencje](#4-konsekwencje)

---

## 1. Kontekst

Właściciel ocenił stronę nowej karty jako nieakceptowalną (brak animacji, brak centralnego miejsca z logo i rozmową z Nexusem,
brak kafelków), a okno jako „gołe”, bo przyciski Nexus nie były przypięte. Makieta całego okna w trybie ciemnym z panelem
asystenta została uznana przez właściciela za bliską wersji idealnej. Oryginałów makiet nie ma w repozytorium; obowiązującym
wzorcem wizualnym jest zaimplementowana nowa karta ([Wzorzec nowej karty](../../../design/brand/nexus-one/patterns/pattern-new-card.md),
[Wzorzec wizualny stron WebUI](0053-webui-visual-pattern.md)).

---

## 2. Decyzja

| Element | Rozstrzygnięcie |
|---|---|
| Nowa karta | `chrome://nexus-newtab` ([Strona nowej karty](0030-new-tab-page.md)): animowane tło w kolorach gradientu (wyłączane przy `prefers-reduced-motion`), znak z krążącym satelitą i napis „nexus one”, powitanie zależne od pory dnia, jedno pole z trybami „Zapytaj Nexus” i „Szukaj w sieci”, rozmowa z asystentem wyświetlana w tym polu (strumień SSE, ta sama usługa co panel), podpowiedzi, kafelki najczęściej odwiedzanych stron, karty kolekcji i przestrzeni roboczych |
| Dostęp do sieci | nowa karta jest na liście stron z dostępem do sieci ([Dostęp paneli WebUI Nexus do sieci](0035-webui-network-access.md)); `connect-src` bez zmian, a CORS API asystenta przyjmuje `chrome://nexus-newtab` |
| Pasek narzędzi | Asystent, Cloud i Kolekcje przypięte domyślnie (łatka `100-pinned-nexus-actions.patch`, `prefs::kPinnedActions`); pasek „Google API keys are missing” usunięty (łatka `110-no-api-keys-infobar.patch`) |
| Budowa WebUI | komponenty systemu projektowego rejestruje `startPage`; budowa przerywa się, gdy paczka zawiera więcej niż jedną kopię Lit (dwie polityki Trusted Types `lit-html` dają pustą stronę) |

---

## 3. Decyzje właściciela z 2026-10-01

Wybrana wersja makiety: tryb ciemny z otwartym panelem asystenta, razem ze znakiem i paskiem modułów.

- **Znak:** kierunek „Satelita” na gradiencie „Laguna” zastępuje „Okno” ([Znak Nexus One w rodzinie Danaco Nexus](0020-logo-danaco-nexus-family.md));
  zasoby marki (ikony aplikacji, favicony, ikony Chromium, sklepy) generuje się z geometrii w pakiecie `brand`.
- **Pasek modułów** (Asystent, Cloud, Kolekcje, Notatki, Historia, ustawienia) przy krawędzi okna, jak w makiecie: zmiana ramy
  przeglądarki w Views (łatka `140-module-rail.patch`).
- **Ustawienia użytkownika:** strona paska modułów i panelu asystenta (prawa albo lewa, ta sama preferencja co strona panelu bocznego
  Chromium `prefs::kSidePanelHorizontalAlignment`); zwijanie rozmowy na nowej karcie i w panelu asystenta; pasek modułów można ukryć.
- Tryb „Szukaj w plikach” w polu nowej karty i karta „Ostatnie w Cloud” działają po wyborze chmury Nexusa
  ([Jedno konto z Danaco Nexus i usługi w domenie danaco-nexus.pl](0041-single-account-with-danaco-nexus.md)).

---

## 4. Konsekwencje

- Kontrola widoków WebUI wymaga sprawdzenia wyglądu na zbudowanych zasobach w prawdziwej przeglądarce (zrzut ekranu), a nie tylko
  testów DOM ([Stan weryfikacji](../../architecture/nexus-one/validation/gates.md)).

---

*Koniec dokumentu. Strona startowa z rozmową z Nexus i pasek narzędzi Nexus — Specyfikacja docelowa, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
