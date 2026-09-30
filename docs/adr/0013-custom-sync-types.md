---
status: superseded by ADR-0027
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

Wariant 2. `EntitySpecifics` dostaje pola `nexus_collection = 500000001` i `nexus_workspace = 500000002`.
Upstream przydziela numery pól pseudolosowo z zakresu ~2 000–1 700 000 (najwyższy w 154.0.8037.57:
1 670 544, `components/sync/protocol/entity_specifics.proto`); zakres ≥ 500 000 000 (limit protobuf:
536 870 911) jest odległy od przydziałów upstreamu. Test kontraktowy w `nexus-account` porównuje przy każdej
aktualizacji Chromium numery pól z nowym `entity_specifics.proto` i przerywa build przy kolizji.
Serwer traktuje specyfikę jako nieprzezroczysty blob z identyfikatorem typu (`data_type` = numer pola),
więc dodanie typu nie wymaga zmian serwera.

## Konsekwencje

- Dobre: offline, konflikty i szyfrowanie jak dla typów natywnych.
- Złe: łatka proto musi być przenoszona przy każdej aktualizacji Chromium (mała, jeden plik + rejestracja typu).
