<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-one/0047-closing-owner-gaps.md -->
<!-- Responsibility:   Documents 0047-closing-owner-gaps.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus One — Domknięcie luk z decyzji właściciela: edycja plików, kalendarz, apt, Google Safe Browsing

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
| **Tytuł** | Domknięcie luk z decyzji właściciela: edycja plików, kalendarz, apt, Google Safe Browsing |
| **Klasa dokumentu** | Specyfikacja docelowa |
| **Status decyzji** | Przyjęta (2026-10-01) |
| **Odbiorcy** | deweloper · wydawca przeglądarki |
| **Przeznaczenie** | Ustala cztery funkcje domykające luki wskazane przez właściciela: edycję plików w chmurze, kalendarz na nowej karcie, repozytoria pakietów i przełącznik Google Safe Browsing. |
| **Zakres** | edycja plików tekstowych w panelu plików, karta kalendarza, repozytorium apt i dnf, Google Safe Browsing jako wybór użytkownika |
| **Poza zakresem** | ochrona z otwartych list — [Ochrona przed niebezpiecznymi stronami z otwartych list zagrożeń](0044-protection-open-threat-lists.md); klucz Google — Blokady |
| **Dokument nadrzędny** | [Rejestr decyzji](decisions.md) |
| **Dokumenty powiązane** | [Nexus One jako część pakietu połączonych aplikacji Nexus](0043-connected-nexus-suite.md) · [Ochrona przed niebezpiecznymi stronami z otwartych list zagrożeń](0044-protection-open-threat-lists.md) · [Brak kluczy Google API i usług Google](0010-no-google-services.md) · Blokady |
| **Źródła normatywne** | `przegladarka/webui/src/pages/cloud/` · `infrastruktura/deploy/publish-packages.sh` · `przegladarka/build/linux/nexus-one.spec.in` · `przegladarka/scripts/package.sh` |
| **Zasada nadrzędna** | Przełącznik Google Safe Browsing jest nieaktywny w budowie bez klucza Google API; klucz jest decyzją właściciela. |

---

## Spis treści

1. [Kontekst](#1-kontekst)
2. [Decyzja](#2-decyzja)
3. [Konsekwencje](#3-konsekwencje)

---

## 1. Kontekst

Właściciel zapytał (2026-10-01), czy wszystkie wybrane i dopisane funkcje są wdrożone. Luki niezależne od sprzętu (Mac) i od decyzji
poza projektem: edycja plików bezpośrednio w chmurze Nexusa (w przeglądarce tylko pobieranie), repozytorium apt podpisane kluczem
OpenPGP (klucz był, repozytorium nie) i Google Safe Browsing jako wybór użytkownika. Nexus udostępnił w drugim etapie kontraktu
kalendarz (`GET /api/nexus-one/kalendarz/nastepne`, zakres `nexus.calendar`).

---

## 2. Decyzja

| Funkcja | Rozstrzygnięcie |
|---|---|
| Edycja plików | pliki tekstowe (rozszerzenia tekstowe albo `text/*`, do 2 MB) mają w panelu przycisk „Edytuj”: treść w edytorze panelu, zapis `PUT /api/cloud/plik` z `If-Match` równym SHA-256 wczytanej treści; gdy plik zmienił się w Nexusie, zapis niczego nie nadpisuje, panel to pokazuje i daje „Wczytaj nowszą wersję” albo „Zapisz mimo to” (poprzednia treść zostaje w wersjach pliku); pozostałe pliki: pobranie albo „Otwórz w Nexusie” (`/m/cloud`) |
| Kalendarz na nowej karcie | karta „Dziś w kalendarzu” z maksymalnie trzema wydarzeniami do końca dnia; kliknięcie otwiera moduł kalendarza Nexusa; bez planu, zakresu albo kalendarza karty nie ma; przeglądarka prosi o zakres `nexus.calendar` |
| Repozytorium apt | `infrastruktura/deploy/publish-packages.sh` buduje repozytorium z pakietów `.deb` i podpisuje `InRelease` oraz `Release.gpg` kluczem pakietów; serwer aktualizacji podaje je pod `<adres aktualizacji>/repo/`; od decyzji z 12.10.2026 serwer Caddy odpowiada na nie 404 do wydania Linuksa ([Repozytorium apt i dnf niedostępne publicznie do wydania Linuksa](0078-package-repository-not-public.md)) |
| Repozytorium dnf | `scripts/package.sh` buduje też `.rpm` (`build/linux/nexus-one.spec.in`, to samo drzewo co `.deb`); `publish-packages.sh` podpisuje pakiety (`rpmsign`), indeksuje je `createrepo_c` w kontenerze Fedory i podpisuje `repomd.xml`; plik `nexus-one.repo` dla dnf |
| Google Safe Browsing | przełącznik w ustawieniach ochrony obok otwartych list, który włącza ochronę Safe Browsing Chromium (`safebrowsing.enabled`); działa tylko w budowie z kluczem Google API (`google_api_key`, który [Brak kluczy Google API i usług Google](0010-no-google-services.md) zostawia pustym); bez klucza przełącznik jest nieaktywny z wyjaśnieniem; klucz to decyzja właściciela (Blokady) |

---

## 3. Konsekwencje

- Edycja jest ograniczona do plików tekstowych do 2 MB; inne pliki edytuje się w Nexusie.
- Format AppImage nie jest dostarczany ([Brak formatu AppImage](0052-no-appimage.md)).

---

*Koniec dokumentu. Domknięcie luk z decyzji właściciela: edycja plików, kalendarz, apt, Google Safe Browsing — Specyfikacja docelowa, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
