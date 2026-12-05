<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           packages/nexus-mail-sync/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# @nexus-mail/sync

## Cel

Kopia lokalna skrzynki i kolejka zmian bez połączenia. Pakiet uzgadnia kopię z serwerem poczty (JMAP), zapisuje zmiany wykonane bez sieci i wysyła je po powrocie połączenia. Magazyn kopii jest wymienny: webmail i desktop używają IndexedDB, aplikacja mobilna SQLite, testy pamięci (`MemoryStore`).

## Kto korzysta

- `apps/nexus-mail-web`, `apps/nexus-mail-desktop`, `apps/nexus-mail-mobile` oraz pakiet `client-core` (moduły `offline` i `collab`);
- programiści i agenci Nexus Mail.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `package.json` | nazwa `@nexus-mail/sync`, zależność od `@nexus-mail/jmap-client` | zespół (git) | tak |
| `tsconfig.json`, `tsconfig.build.json` | sprawdzanie typów i budowa do `dist/` | zespół (git) | tak |
| `src/` | kod pakietu; opis w [src/README.md](src/README.md) | zespół (git) | tak |
| `dist/` | wynik budowy | `tsc` | nie, nie wchodzi do gita |

## Zasady działania

- Odczyt idzie z kopii; zmiany stosuje się najpierw w kopii, a do serwera trafiają przez kolejkę.
- Zmiana odrzucona przez serwer wraca do aplikacji z powodem (`Rejection`, `CollectionRejection`), a nie znika po cichu.
- Kopia zaszyfrowanych wiadomości jest zapieczętowana kluczem urządzenia, który leży w magazynie kluczy systemu, a nie obok danych (`EncryptedStore`, ADR-0099).
- Wylogowanie usuwa kopię z urządzenia.

## Polecenia

```bash
pnpm --filter @nexus-mail/sync build
pnpm --filter @nexus-mail/sync typecheck
```

## Sprzątanie

Zmiany wyłącznie commitem w tym repozytorium. Zbędny plik usuwa się poleceniem `git rm` razem z wpisem w wykazie. Katalog `dist/` odtwarza się budową.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
