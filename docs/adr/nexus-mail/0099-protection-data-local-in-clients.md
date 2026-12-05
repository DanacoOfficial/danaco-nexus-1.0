<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-mail/0099-protection-data-local-in-clients.md -->
<!-- Responsibility:   Documents 0099-protection-data-local-in-clients.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# ADR-0099: Ochrona danych lokalnych w klientach — kopia zapieczętowana at rest, polityka CSP i uprawnienia desktopu

- Status: przyjęta
- Data: 2026-10-12
- Dotyczy: `aplikacja/packages/sync/src/encrypted-store.ts`, `aplikacja/apps/desktop` (`data/replica.ts`, `src-tauri`), `aplikacja/apps/mobile` (`runtime/account-provider.tsx`, `data/body-cache.ts`)
- Powiązane: ADR-0006 (aplikacja mobilna), ADR-0062 (replika kolekcji), ADR-0097

## Kontekst

Lokalna kopia skrzynki (IndexedDB w desktopie, SQLite w telefonie) trzymała wiadomości i treści jawnie. Kopia profilu
komputera lub kopia zapasowa telefonu ujawniała pocztę. Jednocześnie desktop miał uprawnienia deweloperskie
(`http://127.0.0.1:*`) w pliku produkcyjnym, a ramka wiadomości (`srcdoc`) dziedziczy politykę strony i traciła style.

## Decyzja

1. **Kopia lokalna zapieczętowana.** `EncryptedStore` (pakiet `sync`) opakowuje dowolny `Store`: obiekty i operacje
   w kolejce (łącznie z treścią wiadomości czekających na wysłanie) są pieczętowane AES-GCM przed zapisem; jawne
   zostają tylko typ, identyfikator i znaczniki czasu kolejki. Klucz (`local-key`) jest losowy, 256 bitów, i leży w
   magazynie systemowym: pęk kluczy na desktopie, `expo-secure-store` (`AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY`) w telefonie.
   Pamięć podręczna treści w telefonie (`bodies`) jest pieczętowana tym samym kluczem.
2. **Wylogowanie usuwa kopię i klucz.** Po wylogowaniu klucz jest kasowany z magazynu systemowego, a trzymana w pamięci
   kopia klucza jest wymieniana, żeby kolejne logowanie nie użyło starego.
3. **Migracja.** Kopia sprzed zmiany jest czytelna (wiersze bez znacznika pieczęci są zwracane jak były) i pieczętowana
   jednorazowo przy pierwszym otwarciu; treści w pamięci podręcznej telefonu są wyrzucane, bo serwer odtworzy je
   przy czytaniu.
4. Przeglądarka nie jest objęta (decyzja zakresu klientów): jej kopia jest chroniona przez profil przeglądarki i
   wylogowanie (usuwa bazę).
5. **CSP desktopu**: polityka z `3169572` dostała `style-src-elem` dla elementów stylu ramki wiadomości
   (`srcdoc`), żeby wygląd wiadomości nie tracił stylów, bez zezwalania na style w atrybutach strony.
6. **Uprawnienia desktopu**: plik `capabilities/interface.json` (production) dopuszcza tylko
   `https://mail.danaco-nexus.pl/*` i `https://danaco-nexus.pl/*`; adresy pętli zwrotnej są w osobnym
   `interface-dev.json`, włączanym tylko przez `tauri.dev.conf.json` (skrypt `dev`).

## Skutki

- Koszt: pieczętowanie każdego zapisu i odczytu; wyszukiwanie lokalne działa na odszyfrowanych obiektach w pamięci.
- Utrata klucza z magazynu systemowego (reset profilu systemu) oznacza utratę kopii lokalnej, nie poczty: serwer
  odtworzy ją przy kolejnej synchronizacji.
- Dane w pamięci procesu w trakcie pracy są jawne; ochrona dotyczy spoczynku.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
