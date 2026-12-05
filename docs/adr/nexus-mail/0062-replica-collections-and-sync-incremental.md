<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-mail/0062-replica-collections-and-sync-incremental.md -->
<!-- Responsibility:   Documents 0062-replica-collections-and-sync-incremental.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# ADR-0062. Replika kolekcji i synchronizacja przyrostowa modułów

| | |
|---|---|
| **Status** | przyjęta |
| **Data** | 2026-10-11 |

## Kontekst

ADR-0052 opisuje replikę poczty. Kalendarz, zadania, kontakty i notatki potrzebują tego samego: pracy
bez sieci, kolejki zmian i pobierania tylko tego, co się zmieniło.

## Rozważone warianty

| Kryterium | Jedna ogólna replika kolekcji z adapterami | Osobna replika dla każdego modułu | Brak repliki, odczyt na żywo |
|---|---|---|---|
| Spójność reguł konfliktu | jedna | cztery kopie | nie dotyczy |
| Praca offline | tak | tak | nie |
| Koszt utrzymania | adapter na typ | cztery implementacje | najmniejszy |

## Decyzja

- `CollectionReplica<T>` w `packages/sync` pobiera zmiany od zapisanego stanu (`*/changes`), a przy braku
  stanu lub błędzie wymagającym pełnej synchronizacji pobiera całość.
- Konflikt: wygrywa kopia serwera, niepotwierdzone zmiany lokalne są nakładane ponownie; zmiana obiektu
  usuniętego na serwerze jest odrzucana.
- Zmiany idą w jednej partii; odmowa serwera po pięciu próbach usuwa zmianę i przywraca kopię serwera.
- Adaptery zapisu dla zdarzeń, kart i notatek oraz adaptery tylko do odczytu dla list kalendarzy,
  książek adresowych, folderów notatek i katalogu osób.
- Serie powtarzane są rozwijane po stronie klienta; wyjątki są częścią obiektu serii.

## Konsekwencje

- Zachowanie `CalendarEvent/changes` i `ContactCard/changes` w Stalwarcie 0.16.24 nie zostało
  potwierdzone uruchomieniem.
- Dane w IndexedDB są nieszyfrowane, tak jak replika poczty (ADR-0052).

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
