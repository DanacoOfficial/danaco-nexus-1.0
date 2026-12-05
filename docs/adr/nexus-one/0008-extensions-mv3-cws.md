<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-one/0008-extensions-mv3-cws.md -->
<!-- Responsibility:   Documents 0008-extensions-mv3-cws.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus One — Rozszerzenia Manifest V3 z Chrome Web Store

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
| **Tytuł** | Rozszerzenia Manifest V3 z Chrome Web Store |
| **Klasa dokumentu** | Specyfikacja docelowa |
| **Status decyzji** | Przyjęta (2026-09-29) |
| **Odbiorcy** | deweloper · administrator IT |
| **Przeznaczenie** | Ustala, że przeglądarka zachowuje pełną zgodność z rozszerzeniami Manifest V3 i instalację z Chrome Web Store. |
| **Zakres** | system rozszerzeń Chromium, adres aktualizacji rozszerzeń, instalacja ze sklepu, weryfikacja |
| **Poza zakresem** | pozostałe połączenia z usługami Google — [Brak kluczy Google API i usług Google](0010-no-google-services.md) |
| **Dokument nadrzędny** | [Rejestr decyzji](decisions.md) |
| **Dokumenty powiązane** | [Brak kluczy Google API i usług Google](0010-no-google-services.md) |
| **Źródła normatywne** | `przegladarka/browser/ui/nexus_browsertest.cc` (test instalacji rozszerzenia MV3) · drzewo Chromium (`extensions/`, `chrome/browser/extensions/`) |
| **Zasada nadrzędna** | Połączenie z Google przy rozszerzeniach jest dozwolone wyłącznie podczas instalacji i aktualizacji rozszerzenia. |

---

## Spis treści

1. [Kontekst i problem](#1-kontekst-i-problem)
2. [Decyzja](#2-decyzja)
3. [Konsekwencje](#3-konsekwencje)

---

## 1. Kontekst i problem

Użytkownicy oczekują rozszerzeń z Chrome Web Store. Chromium obsługuje Manifest V3 natywnie (`extensions/`,
`chrome/browser/extensions/`), a usuwanie usług Google ([Brak kluczy Google API i usług Google](0010-no-google-services.md))
nie może wyłączyć sklepu.

---

## 2. Decyzja

- System rozszerzeń Chromium pozostaje bez zmian funkcjonalnych.
- Adres aktualizacji rozszerzeń (`extension_urls::GetWebstoreUpdateUrl`, `https://clients2.google.com/service/update2/crx`)
  i strona sklepu zostają. To jedyna dozwolona komunikacja z Google, uruchamiana tylko przy instalacji i aktualizacji
  rozszerzenia.
- Instalacja z `chromewebstore.google.com` działa przez interfejs `webstorePrivate`, dozwolony dla domeny sklepu.
- Weryfikacja: test przeglądarkowy `RunsManifestV3ExtensionsFromWebStore` instaluje rozszerzenie i sprawdza działanie
  service workera Manifest V3.

---

## 3. Konsekwencje

- Zgodność z ekosystemem rozszerzeń jest pełna.
- Pobranie rozszerzenia kontaktuje serwer Google; fakt ten opisuje polityka prywatności.
- Przedsiębiorstwa wskazują własny serwer zasadami `ExtensionInstallSources` i `ExtensionSettings`.

---

*Koniec dokumentu. Rozszerzenia Manifest V3 z Chrome Web Store — Specyfikacja docelowa, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
