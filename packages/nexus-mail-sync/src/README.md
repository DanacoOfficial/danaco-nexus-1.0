<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           packages/nexus-mail-sync/src/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# Kod synchronizacji

## Cel

Kod pakietu `@nexus-mail/sync`: silnik poczty, kopia zbiorów (kalendarz, kontakty, notatki), kolejka wychodząca i magazyny kopii lokalnej.

## Kto korzysta

Programiści i agenci Nexus Mail. Wejściem pakietu jest `index.ts`.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `index.ts` | eksporty pakietu | zespół (git) | tak |
| `store.ts` | interfejs `Store` kopii lokalnej, typy danych (`DataType`), `MemoryStore` (wzorzec i atrapa testów) | zespół (git) | tak |
| `indexeddb.ts` | `IndexedDbStore`: magazyn w IndexedDB (webmail i desktop) | zespół (git) | tak |
| `encrypted-store.ts` | `EncryptedStore`: zapieczętowanie treści zapisywanych w kopii (ADR-0099) | zespół (git) | tak |
| `engine.ts` | `SyncEngine`: pobieranie zmian poczty, kolejka zmian, wysyłka po powrocie połączenia, odrzucenia | zespół (git) | tak |
| `collection.ts` | `CollectionReplica`: ta sama kopia i kolejka dla zbiorów kalendarza, kontaktów i notatek | zespół (git) | tak |
| `adapters.ts` | łączniki zbiorów z klientem JMAP (kalendarze, wydarzenia, książki adresowe, karty, foldery notatek, notatki, katalog osób) | zespół (git) | tak |
| `outbox.ts` | `Outbox`: jedna pozycja na okno wiadomości; ponowny zapis zastępuje pozycję, wysłanie zmienia szkic w wysyłkę | zespół (git) | tak |
| `patch.ts` | `applyPatch`, `mergePatches`: zmiany JMAP (RFC 8620 §5.3) stosowane do kopii | zespół (git) | tak |
| `replica.ts` | `readReplica`: odczyt stron listy z kopii dla folderu albo dla wszystkich wiadomości | zespół (git) | tak |
| `*.test.ts` | testy jednostkowe obok kodu | zespół (git) | tak |

## Sprzątanie

Test usuwa się razem z kodem, który sprawdza. Zbędny plik usuwa się poleceniem `git rm` razem z wpisem w wykazie.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
