# @nexus-mail/sync

## Cel

Kopia lokalna skrzynki i kolejka zmian bez połączenia. Pakiet uzgadnia kopię z serwerem poczty (JMAP), zapisuje zmiany wykonane bez sieci i wysyła je po powrocie połączenia. Magazyn kopii jest wymienny: webmail i desktop używają IndexedDB, aplikacja mobilna SQLite, testy pamięci (`MemoryStore`).

## Kto korzysta

- `apps/web`, `apps/desktop`, `apps/mobile` oraz pakiet `client-core` (moduły `offline` i `collab`);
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
