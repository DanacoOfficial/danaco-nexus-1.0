<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-one/0032-save-downloads-to-cloud.md -->
<!-- Responsibility:   Documents 0032-save-downloads-to-cloud.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus One — Zapis pobranych plików do Nexus Cloud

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
| **Tytuł** | Zapis pobranych plików do Nexus Cloud |
| **Klasa dokumentu** | Specyfikacja docelowa |
| **Status decyzji** | Przyjęta (2026-09-30); usługą plików jest od 2026-10-01 API plików Nexusa ([Jedno konto z Danaco Nexus i usługi w domenie danaco-nexus.pl](0041-single-account-with-danaco-nexus.md)) |
| **Odbiorcy** | deweloper |
| **Przeznaczenie** | Ustala sposób zapisu ukończonych pobrań i kopii ustawień profilu do plików Nexusa z panelu Cloud przeglądarki. |
| **Zakres** | wiadomości mostka listy i odczytu pobrań, sekcja „Ostatnio pobrane”, limit rozmiaru, kopia zapasowa ustawień profilu |
| **Poza zakresem** | warianty kopii profilu — [Kopia profilu: stan i warianty](0055-profile-backup-options.md) |
| **Dokument nadrzędny** | [Rejestr decyzji](decisions.md) |
| **Dokumenty powiązane** | [Budowa stron WebUI i panel boczny](0026-webui-build-and-side-panel.md) · [Kopia profilu: stan i warianty](0055-profile-backup-options.md) · [Jedno konto z Danaco Nexus i usługi w domenie danaco-nexus.pl](0041-single-account-with-danaco-nexus.md) |
| **Źródła normatywne** | `przegladarka/browser/ui/webui/nexus_bridge_handler.cc` · `przegladarka/webui/src/pages/cloud/` · `przegladarka/browser/ui/webui/nexus_bridge_handler_unittest.cc` |
| **Zasada nadrzędna** | Strona WebUI wskazuje pobranie identyfikatorem GUID, a nie ścieżką, więc nie może odczytać dowolnego pliku. |

---

## Spis treści

1. [Kontekst](#1-kontekst)
2. [Decyzja](#2-decyzja)
3. [Konsekwencje](#3-konsekwencje)

---

## 1. Kontekst

Przeglądarka ma zapisywać pobrania do plików Nexusa. Panel Cloud przesyła pliki z tokenem konta, a strona WebUI nie ma
dostępu do plików na dysku.

---

## 2. Decyzja

- Mostek dostaje `listDownloads` (ukończone pobrania profilu obecne na dysku, najnowsze pierwsze, najwyżej 20) i
  `readDownload(id)` (treść w base64, czytana w puli wątków z `MayBlock`).
- Panel Cloud pokazuje sekcję „Ostatnio pobrane” z przyciskiem „Zapisz w Cloud”; plik trafia do otwartego folderu tą samą
  ścieżką wysyłania co ręczne przesłanie.
- Limit 64 MB na plik przekazywany przez mostek (jedna wiadomość `chrome.send`); większe pliki użytkownik przesyła z okna
  wyboru pliku w panelu strumieniowo, bez tego limitu.
- Pobrania są wskazywane identyfikatorem GUID z `DownloadManager`; strona nie podaje ścieżki.
- Kopia zapasowa profilu: przycisk „Kopia zapasowa profilu” w panelu Cloud zapisuje w otwartym folderze plik
  `nexus-one-backup-<data>.json` (`format: nexus-one-profile-backup`, `version: 1`) z kolekcjami i notatkami, przestrzeniami
  roboczymi, wariantem motywu i rodzajem profilu. Zakładki, hasła, historię i ustawienia przeglądarki chroni Nexus Sync, więc
  kopia ich nie dubluje.

---

## 3. Konsekwencje

- Przywracanie z kopii (import pliku do profilu) nie istnieje; format ma pole `version` na potrzeby migracji
  ([Kopia profilu: stan i warianty](0055-profile-backup-options.md)).
- Zapis automatyczny każdego pobrania do plików Nexusa jest poza zakresem.
- Testy: jednostkowy mostka (`ListsAndReadsDownloads`) i WebUI (`saves a finished download`).

---

*Koniec dokumentu. Zapis pobranych plików do Nexus Cloud — Specyfikacja docelowa, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
