<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-one/0055-profile-backup-options.md -->
<!-- Responsibility:   Documents 0055-profile-backup-options.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus One — Kopia profilu: stan i warianty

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
| **Tytuł** | Kopia profilu: stan i warianty |
| **Klasa dokumentu** | Specyfikacja docelowa |
| **Status decyzji** | Przyjęta (decyzja właściciela z 12.10.2026): eksport szyfrowany hasłem użytkownika i import z przywracaniem ustawień, interfejs w ustawieniach |
| **Odbiorcy** | właściciel produktu · deweloper |
| **Przeznaczenie** | Opisuje stan kopii zapasowej profilu przeglądarki, rozważane warianty i przyjęte rozstrzygnięcie: kopia szyfrowana hasłem użytkownika z przywracaniem. |
| **Zakres** | stan sprzed decyzji, warianty (przywracanie, rezygnacja, szyfrowanie), decyzja właściciela, realizacja i ograniczenia |
| **Poza zakresem** | sam zapis kopii — [Zapis pobranych plików do Nexus Cloud](0032-save-downloads-to-cloud.md) |
| **Dokument nadrzędny** | [Rejestr decyzji](decisions.md) |
| **Dokumenty powiązane** | [Zapis pobranych plików do Nexus Cloud](0032-save-downloads-to-cloud.md) · [Synchronizacja kolekcji przez typ PREFERENCES](0027-collections-sync-via-preferences.md) · [Wymagania produktu](../../architecture/nexus-one/architecture/prd.md) |
| **Źródła normatywne** | `przegladarka/webui/src/profile-backup.ts` · `przegladarka/webui/src/pages/settings/backup-section.ts` · `przegladarka/browser/ui/webui/nexus_bridge_handler.cc` (`importWorkspace`) |
| **Zasada nadrzędna** | Kopia profilu jest plikiem szyfrowanym hasłem użytkownika, które nie opuszcza strony i którego Nexus nie odzyska; przywracanie dopisuje brakujące dane i niczego nie kasuje. |

---

## Spis treści

1. [Kontekst](#1-kontekst)
2. [Warianty](#2-warianty)
3. [Decyzja właściciela](#3-decyzja-właściciela)
4. [Realizacja i ograniczenia](#4-realizacja-i-ograniczenia)

## 1. Kontekst

Wymagania produktu obejmują kopie zapasowe danych profilu przeglądarki „szyfrowane kluczem klienta” i integrację kopii z panelem
plików ([Wymagania produktu](../../architecture/nexus-one/architecture/prd.md)). Przed decyzją ([Zapis pobranych plików do Nexus Cloud](0032-save-downloads-to-cloud.md))
przycisk „Kopia zapasowa profilu” w panelu plików zapisywał jeden plik `nexus-one-backup-<data>.json`
(`format: nexus-one-profile-backup`, `version: 1`) z kolekcjami, przestrzeniami roboczymi, odmianą motywu i rodzajem profilu.
Plik był jawnym tekstem w plikach konta (magazyn szyfruje kluczem serwera) i nie miał funkcji przywracania. Zakładki, hasła, karty
i ustawienia przenosi Sync; kolekcje i przestrzenie robocze są synchronizowane z kontem
([Synchronizacja kolekcji przez typ PREFERENCES](0027-collections-sync-via-preferences.md)).

---

## 2. Warianty

| Wariant | Zakres | Praca | Skutek |
|---|---|---|---|
| A. Przywracanie | do istniejącego pliku dodać import: kolekcje przez dotychczasowe żądania mostka, przestrzenie robocze przez nowe `importWorkspace`; wybór pliku z plików konta | mała lub średnia (WebUI, jedno żądanie mostka, testy) | kopia daje się odtworzyć; nadal jawny tekst |
| B. Rezygnacja z ręcznej kopii | usunąć przycisk; wymagania kopii wypadają, bo Sync przenosi te same dane | mała (usunięcie, wymagania) | brak ochrony przed usunięciem danych w Sync: skasowane kolekcje znikają na wszystkich urządzeniach |
| C. Kopia szyfrowana | WebCrypto: klucz z hasła (PBKDF2 albo Argon2 w WASM) i AES-GCM, nagłówek z solą i wersją, przywracanie, zakres jak w wariancie „Przywracanie” | średnia lub duża; zarządzanie hasłem i jego utratą | spełnia wymaganie szyfrowania; praca z zakresu bezpieczeństwa |

Haseł, zakładek i rozszerzeń nie da się wyciągnąć z WebUI (mostek ich nie udostępnia); pełna kopia profilu wymagałaby nowych punktów
mostka po stronie C++ albo spakowania katalogu profilu, czego ta decyzja nie obejmuje.

---

## 3. Decyzja właściciela

Właściciel wybrał (12.10.2026) wariant „Kopia szyfrowana” z przywracaniem z wariantu „Przywracanie”: eksport szyfrowany hasłem użytkownika, import z przywracaniem ustawień i interfejs w ustawieniach Nexus.
Wariant „Rezygnacja z ręcznej kopii” odpada.

| Obszar | Rozstrzygnięcie |
|---|---|
| Zakres kopii | kolekcje z notatkami, przestrzenie robocze, odmiana ciemnego motywu i rodzaj profilu; zakładki, hasła i historię przenosi Sync |
| Szyfr | AES-256-GCM z losowym wektorem początkowym; nagłówek pliku jest dodatkowymi danymi uwierzytelnianymi, więc zmiana soli lub liczby iteracji kończy się jak błędne hasło |
| Klucz | PBKDF2-HMAC-SHA256, 600 000 iteracji, losowa sól 16 bajtów, hasło znormalizowane NFKC; Argon2id nie jest dostępny w Web Crypto, a strona nie może pobierać kodu z sieci, więc wybrano PBKDF2 |
| Hasło | co najmniej 12 znaków, podawane dwa razy przy zapisie; nie opuszcza strony, nie jest nigdzie zapisywane, a Nexus nie odzyska zgubionego |
| Format | `format: nexus-one-profile-backup`, `version: 2`; pliki w wersji 1 (jawny tekst) nie są odczytywane |
| Przywracanie | kolekcja o tej samej nazwie dostaje tylko brakujące wpisy, przestrzeń robocza o tej samej nazwie jest zastępowana, wariant motywu jest ustawiany, rodzaj profilu zarządzanego pozostaje bez zmian; nic nie jest kasowane |
| Interfejs | karta „Kopia zapasowa profilu” w ustawieniach Nexus; przycisk w panelu plików zniknął, bo zapisywał jawny plik |

---

## 4. Realizacja i ograniczenia

- Moduł `profile-backup.ts` (szyfrowanie, odczyt i sprawdzenie formatu, zbieranie i przywracanie), sekcja `backup-section.ts`, nowy punkt mostka `importWorkspace` (przestrzeń robocza z kopii przechodzi tę samą walidację co zapisana: tylko strony http i https, limity liczby kart i długości).
- Z pliku przyjmowane są tylko liczby iteracji od 100 000 do 5 000 000 i dokładnie określone pola, więc spreparowany plik nie zatrzyma strony ani nie osłabi klucza.
- Testy napisane (`profile-backup.test.ts`, `backup-section.test.ts`, test mostka `ImportsWorkspaceFromBackup`) i nieuruchomione; sprawdzono tylko typy (`tsc`).
- Kopia nie jest synchronizowana ani wysyłana do Nexusa; plik użytkownik zapisuje tam, gdzie chce. Zapis kopii w plikach Nexusa nie jest częścią tej decyzji.

---

*Koniec dokumentu. Kopia profilu: stan i warianty — Specyfikacja docelowa, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
