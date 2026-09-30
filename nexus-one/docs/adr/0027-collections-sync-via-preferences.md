# ADR-0027: Synchronizacja kolekcji przez typ PREFERENCES Chromium Sync

- Status: zaakceptowana
- Data: 2026-09-30
- Powiązane: ADR-0013 (własne typy Sync — dla kolekcji i Workspaces zastąpiona tą decyzją; numery
  `NEXUS_COLLECTIONS`/`NEXUS_WORKSPACES` w serwerze zostają zarezerwowane), ADR-0021 (hasło E2E),
  ADR-0026 (sidebar)

## Kontekst

Kolekcje (panel boczny Nexus) są przechowywane w prefie profilu `nexus.collections` (lista słowników,
`nexus/browser/collections/collections_store.cc`). Muszą synchronizować się między urządzeniami.
Serwer `nexus-sync` obsługuje typy Chromium, w tym `PREFERENCES`.

## Rozważone opcje

1. **Własny typ danych Sync (`NEXUS_COLLECTIONS`)** — nowy proto, bridge, zmiany w serwerze; duża łatka na
   `components/sync`, trudna w utrzymaniu przy aktualizacjach Chromium co 4 tygodnie.
2. **Pref syncable w `PREFERENCES`** — wpis w allowliście `chrome_syncable_prefs_database.cc`, flaga
   `SYNCABLE_PREF` przy rejestracji; zero zmian po stronie serwera.
3. **Synchronizacja przez Nexus Cloud** — osobny kanał, osobne uwierzytelnianie i konflikty.

## Decyzja

Opcja 2. Identyfikator `kNexusCollections = 190000` (zakres 190000+ zarezerwowany dla Nexus, poza
przestrzenią upstream). `PrefSensitivity::kSensitiveRequiresHistory` — kolekcje zawierają adresy stron,
więc synchronizują się tylko przy włączonej synchronizacji historii. `MergeBehavior::kNone` (ostatni zapis
wygrywa), bo lista nie jest słownikiem scalanym.

Ten sam mechanizm obejmuje Workspaces: pref `nexus.workspaces` (`kNexusWorkspaces = 190001`, lista
`{id, name, updatedAt, tabs: [{url, title, pinned}]}`, `nexus/browser/workspaces/workspaces_store.cc`).
Karty odczytane z synchronizacji są ponownie walidowane (tylko http(s)) przed otwarciem w oknie.

## Konsekwencje

- Łatka `070-sync-prefs.patch` (jeden plik upstream).
- Konflikt równoczesnej edycji na dwóch urządzeniach rozstrzyga ostatni zapis; przy limicie kolekcji
  (CollectionsStore) rozmiar prefu mieści się w limicie encji Sync.
- Przejście na słownik scalany (`kMergeableDict`, klucz = id kolekcji) możliwe bez zmiany serwera, jeżeli
  scalanie per kolekcja okaże się potrzebne.
