<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-one/0027-collections-sync-via-preferences.md -->
<!-- Responsibility:   Documents 0027-collections-sync-via-preferences.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus One — Synchronizacja kolekcji przez typ PREFERENCES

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
| **Tytuł** | Synchronizacja kolekcji przez typ PREFERENCES |
| **Klasa dokumentu** | Specyfikacja docelowa |
| **Status decyzji** | Przyjęta (2026-09-30) |
| **Odbiorcy** | deweloper |
| **Przeznaczenie** | Ustala, że kolekcje i przestrzenie robocze synchronizują się jako preferencje profilu typu PREFERENCES, bez zmian serwera Sync. |
| **Zakres** | wybór mechanizmu, identyfikatory preferencji, czułość i zachowanie przy scalaniu |
| **Poza zakresem** | pierwotne własne typy Sync — [Własne typy synchronizacji](0013-custom-sync-types.md); szyfrowanie — [Szyfrowanie end-to-end w Sync](0021-sync-end-to-end-passphrase.md) |
| **Dokument nadrzędny** | [Rejestr decyzji](decisions.md) |
| **Dokumenty powiązane** | [Własne typy synchronizacji](0013-custom-sync-types.md) · [Szyfrowanie end-to-end w Sync](0021-sync-end-to-end-passphrase.md) · [Budowa stron WebUI i panel boczny](0026-webui-build-and-side-panel.md) |
| **Źródła normatywne** | `przegladarka/patches/070-sync-prefs.patch` · `przegladarka/browser/collections/collections_store.cc` · `przegladarka/browser/workspaces/workspaces_store.cc` |
| **Zasada nadrzędna** | Kolekcje i przestrzenie robocze są preferencjami `nexus.collections` i `nexus.workspaces`; konflikt rozstrzyga ostatni zapis. |

---

## Spis treści

1. [Kontekst](#1-kontekst)
2. [Rozważane opcje](#2-rozważane-opcje)
3. [Decyzja](#3-decyzja)
4. [Konsekwencje](#4-konsekwencje)

---

## 1. Kontekst

Kolekcje (panel boczny Nexus) są przechowywane w preferencji profilu `nexus.collections` (lista słowników,
`przegladarka/browser/collections/collections_store.cc`) i muszą synchronizować się między urządzeniami. Serwer Sync
obsługuje typy Chromium, w tym `PREFERENCES`.

---

## 2. Rozważane opcje

| Opcja | Ocena |
|---|---|
| Własny typ danych Sync | odrzucona: nowy proto, nowy mostek i zmiany serwera; duża łatka na `components/sync`, trudna w utrzymaniu przy aktualizacjach co cztery tygodnie |
| Preferencja synchronizowana w `PREFERENCES` | wybrana: wpis w liście dozwolonych `chrome_syncable_prefs_database.cc`, bez zmian po stronie serwera |
| Synchronizacja przez usługę plików | odrzucona: osobny kanał, osobne uwierzytelnianie i konflikty |

---

## 3. Decyzja

Wybrano preferencję synchronizowaną. Identyfikator `kNexusCollections = 190000` (zakres od 190000 zarezerwowany dla Nexus,
poza przestrzenią upstreamu). Czułość `PrefSensitivity::kSensitiveRequiresHistory`: kolekcje zawierają adresy stron, więc
synchronizują się tylko przy włączonej synchronizacji historii. `MergeBehavior::kNone`: ostatni zapis wygrywa, bo lista nie
jest słownikiem scalanym.

Ten sam mechanizm obejmuje przestrzenie robocze: preferencja `nexus.workspaces` (`kNexusWorkspaces = 190001`, lista
`{id, name, updatedAt, tabs: [{url, title, pinned}]}`, `przegladarka/browser/workspaces/workspaces_store.cc`). Karty
odczytane z synchronizacji są ponownie walidowane (tylko adresy http i https) przed otwarciem w oknie.

---

## 4. Konsekwencje

- Zmianę realizuje jedna łatka na jeden plik upstreamu (`070-sync-prefs.patch`); w kontekście Chromium 156 wpis wymaga
  piątego argumentu `WriteBehavior` ([Przejście na Chromium 156](0073-chromium-156.md)).
- Równoczesna edycja na dwóch urządzeniach: wygrywa ostatni zapis; rozmiar preferencji mieści się w limicie elementu Sync.
- Przejście na słownik scalany (`kMergeableDict`, klucz równy identyfikatorowi kolekcji) jest możliwe bez zmiany serwera, jeśli
  scalanie na kolekcję okaże się potrzebne.

---

*Koniec dokumentu. Synchronizacja kolekcji przez typ PREFERENCES — Specyfikacja docelowa, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
