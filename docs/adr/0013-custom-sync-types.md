---
status: accepted
date: 2026-09-29
decision-makers: Nexus One Engineering
---

# ADR-0013. Własne typy synchronizacji: kolekcje i workspace'y

## Kontekst i problem

Kolekcje (zapisane strony, notatki) i workspace'y (grupy kart z projektami) nie mają odpowiedników w typach
Chromium Sync. Zakładki (`BOOKMARKS`) i grupy kart (`SAVED_TAB_GROUP`) są najbliższe, ale mają inną semantykę.

## Rozważane warianty

1. Przechowywanie w istniejących typach (np. kolekcje jako folder zakładek).
2. Nowe pola `EntitySpecifics` i nowe `DataType` w łatce proto + własne procesory typów
   (`ClientTagBasedDataTypeProcessor`).
3. Synchronizacja przez osobne REST API Nexus, poza silnikiem Sync.

## Decyzja

Wariant 2. `EntitySpecifics` dostaje pola `nexus_collection = 800001` i `nexus_workspace = 800002`
(zakres ≥ 800000 nieużywany przez upstream; numeracja pól upstreamu ma obecnie wartości < 1 000 000,
lecz pola upstreamu są przydzielane sekwencyjnie w okolicach 1xxxxx–9xxxxx — kolizję wykrywa test kontraktowy
porównujący `sync.proto` upstreamu przy aktualizacji wersji). Serwer traktuje nieznane typy jako
nieprzezroczyste bloby z identyfikatorem typu (`data_type_id`), więc nie wymaga zmian przy dodaniu typu.

## Konsekwencje

- Dobre: offline, konflikty i szyfrowanie jak dla typów natywnych.
- Złe: łatka proto musi być przenoszona przy każdej aktualizacji Chromium (mała, jeden plik + rejestracja typu).
