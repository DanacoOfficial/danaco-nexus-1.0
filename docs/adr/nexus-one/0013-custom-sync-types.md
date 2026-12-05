<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-one/0013-custom-sync-types.md -->
<!-- Responsibility:   Documents 0013-custom-sync-types.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus One — Własne typy synchronizacji (zastąpione)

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
| **Tytuł** | Własne typy synchronizacji (zastąpione) |
| **Klasa dokumentu** | Specyfikacja docelowa |
| **Status decyzji** | Zastąpiona przez [Synchronizacja kolekcji przez typ PREFERENCES Chromium Sync](0027-collections-sync-via-preferences.md) |
| **Odbiorcy** | deweloper |
| **Przeznaczenie** | Zachowuje pierwotny projekt własnych typów Sync dla kolekcji i przestrzeni roboczych i wskazuje decyzję, która go zastąpiła. |
| **Zakres** | pierwotne warianty synchronizacji kolekcji i przestrzeni roboczych, numeracja pól `EntitySpecifics` |
| **Poza zakresem** | obowiązujący sposób synchronizacji — [Synchronizacja kolekcji przez typ PREFERENCES Chromium Sync](0027-collections-sync-via-preferences.md) |
| **Dokument nadrzędny** | [Rejestr decyzji](decisions.md) |
| **Dokumenty powiązane** | [Synchronizacja kolekcji przez typ PREFERENCES Chromium Sync](0027-collections-sync-via-preferences.md) · [Serwer protokołu Chromium Sync](0005-sync-protocol-server.md) |
| **Źródła normatywne** | `sync/apps/api/src/sync/data-types.ts` · `przegladarka/patches/070-sync-prefs.patch` |
| **Zasada nadrzędna** | Kolekcje i przestrzenie robocze synchronizują się jako preferencje `nexus.collections` i `nexus.workspaces`; własne typy 500000001 i 500000002 nie są używane. |

---

## Spis treści

1. [Kontekst i problem](#1-kontekst-i-problem)
2. [Pierwotne warianty](#2-pierwotne-warianty)
3. [Pierwotna decyzja](#3-pierwotna-decyzja)
4. [Co zastąpiło decyzję](#4-co-zastąpiło-decyzję)

---

## 1. Kontekst i problem

Kolekcje (zapisane strony i notatki) i przestrzenie robocze (grupy kart z projektami) nie mają odpowiedników
w typach Chromium Sync. Zakładki (`BOOKMARKS`) i grupy kart (`SAVED_TAB_GROUP`) są najbliższe, ale mają inną semantykę.

---

## 2. Pierwotne warianty

| Wariant | Ocena |
|---|---|
| Istniejące typy (kolekcje jako folder zakładek) | odrzucony: inna semantyka |
| Nowe pola `EntitySpecifics` i nowe `DataType` w łatce proto z własnymi procesorami typów | wybrany pierwotnie |
| Osobne API REST Nexus poza silnikiem Sync | odrzucony |

---

## 3. Pierwotna decyzja

`EntitySpecifics` miał dostać pola `nexus_collection = 500000001` i `nexus_workspace = 500000002`. Upstream
przydziela numery pól z zakresu od około 2 000 do 1 700 000, a zakres od 500 000 000 (limit protobuf: 536 870 911)
jest odległy od przydziałów upstreamu. Serwer miał traktować specyfikę jako nieprzezroczysty blob z identyfikatorem
typu, więc dodanie typu nie wymagałoby zmian serwera.

---

## 4. Co zastąpiło decyzję

Własne typy wymagały łatki proto przenoszonej przy każdej wersji Chromium. Zastąpiło je użycie typu `PREFERENCES`
([Synchronizacja kolekcji przez typ PREFERENCES Chromium Sync](0027-collections-sync-via-preferences.md)); stałe typów
w `sync/apps/api/src/sync/data-types.ts` pozostają w kodzie nieużywane.

---

*Koniec dokumentu. Własne typy synchronizacji (zastąpione) — Specyfikacja docelowa, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
