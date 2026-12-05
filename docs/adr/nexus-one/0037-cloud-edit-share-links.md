<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-one/0037-cloud-edit-share-links.md -->
<!-- Responsibility:   Documents 0037-cloud-edit-share-links.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus One — Edycja pliku przez link udostępnienia (zastąpiona)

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
| **Tytuł** | Edycja pliku przez link udostępnienia (zastąpiona) |
| **Klasa dokumentu** | Specyfikacja docelowa |
| **Status decyzji** | Zastąpiona przez [Nexus One jako część pakietu połączonych aplikacji Nexus](0043-connected-nexus-suite.md) (2026-10-01): funkcję zachowano, realizuje ją chmura Nexusa |
| **Odbiorcy** | deweloper · architekt |
| **Przeznaczenie** | Zachowuje pierwotny projekt prawa edycji w linku udostępnienia pliku i opisuje, jak funkcję realizuje chmura Nexusa. |
| **Zakres** | pierwotne uprawnienie `edit`, zasady limitów, stan obecny w chmurze Nexusa |
| **Poza zakresem** | obsługa plików w przeglądarce — [Domknięcie luk z decyzji właściciela](0047-closing-owner-gaps.md) |
| **Dokument nadrzędny** | [Rejestr decyzji](decisions.md) |
| **Dokumenty powiązane** | [Nexus One jako część pakietu połączonych aplikacji Nexus](0043-connected-nexus-suite.md) · [Domknięcie luk z decyzji właściciela](0047-closing-owner-gaps.md) · [Zapis pobranych plików do Nexus Cloud](0032-save-downloads-to-cloud.md) |
| **Źródła normatywne** | kontrakt udostępnień w repozytorium Nexus (`/api/cloud/udostepnienia`) · historia gałęzi repozytorium (usługa plików Nexus One usunięta) |
| **Zasada nadrzędna** | Udostępnianie plików osobom z zewnątrz, także z prawem edycji, obsługuje chmura Nexusa; przeglądarka korzysta z jej API. |

---

## Spis treści

1. [Kontekst](#1-kontekst)
2. [Pierwotna decyzja](#2-pierwotna-decyzja)
3. [Stan obecny](#3-stan-obecny)

---

## 1. Kontekst

Wymaganie udostępniania linkiem z prawem edycji obejmowało uprawnienia podglądu, pobierania i edycji. Usługa plików Nexus One
miała tylko podgląd i pobieranie, a anonimowy odbiorca nie ma tokenu z planem; limity (rozmiar pliku, liczba wersji, przydział)
wynikają z planu właściciela.

---

## 2. Pierwotna decyzja

| Element | Zasada |
|---|---|
| Uprawnienie | nowe uprawnienie `edit`, tylko dla pliku (folder kończył się kodem 422 `not_a_file`) |
| Plan | link zapamiętywał plan właściciela z chwili utworzenia, a podmiana liczyła się do przydziału właściciela |
| Wysyłka | `PUT /v1/public/shares/{token}/files/{fileId}/content` tworzył nową wersję tym samym torem co wysyłka tus (szyfrowanie, skan, limit wersji); link z hasłem wymagał nagłówka `X-Share-Grant`; limit 30 żądań na 5 minut |
| Interfejs | opcja „Wyświetlać, pobierać i podmieniać” i przycisk „Wyślij nową wersję” |

---

## 3. Stan obecny

Właściciel potwierdził (2026-10-01), że udostępnianie plików z chmury osobom z zewnątrz, „tak jak ma to OneDrive”, jest
konieczne. Implementacja w usłudze plików Nexus One odpadła razem z usługą; funkcję realizują udostępnienia chmury Nexusa
(`/api/cloud/udostepnienia`, linki publiczne). Link może być tylko do odczytu albo z wgrywaniem (dla folderów), z hasłem,
datą wygaśnięcia i etykietą; prawo edycji pojedynczego pliku przez link (nowa wersja pliku z historią wersji) jest
do dodania po stronie Nexusa. Przeglądarka udostępnia pliki z panelu Cloud i z listy pobranych przez to samo API.

---

*Koniec dokumentu. Edycja pliku przez link udostępnienia (zastąpiona) — Specyfikacja docelowa, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
