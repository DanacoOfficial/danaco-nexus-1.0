<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           packages/nexus-mail-jmap-client/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# @nexus-mail/jmap-client

## Cel

Klient JMAP (RFC 8620 i 8621) wszystkich aplikacji klienckich Nexus Mail: webmaila, desktopu i aplikacji mobilnej. Pakiet nie zależy od przeglądarki ani od React Native; wymaga tylko funkcji `fetch`. Obejmuje pocztę, kalendarze, kontakty, notatki, delegowanie dostępu, hasła aplikacji, powiadomienia (strumień zdarzeń i Web Push) oraz przesył załączników fragmentami.

## Kto korzysta

- aplikacje `apps/nexus-mail-web`, `apps/nexus-mail-desktop` i `apps/nexus-mail-mobile` oraz pakiety `client-core`, `sync` i `bff`;
- programiści i agenci Nexus Mail, którzy zmieniają obsługę protokołu.

## Zakres

| Obszar | Wejście | Uwagi |
|---|---|---|
| poczta (foldery, listy, wiadomości, szkice, wysyłka, kategorie, słowa kluczowe) | `MailApi` | okno cofnięcia wysyłki to `HOLDFOR`, wysyłka o wybranej godzinie to `HOLDUNTIL`; wiadomość nieprzeczytana, przypięta i odłożona to słowa kluczowe |
| kalendarze i zadania | `CalendarApi` (`calendars.ts`) | JSCalendar; zakres powtarzania, goście, zaproszenia |
| kontakty | `ContactsApi` (`contacts.ts`) | RFC 9610 |
| notatki | `NotesApi` | wiadomość HTML w drzewie folderu `Notes`; format metadanych w `note-format.ts` |
| ustawienia i szablony | `SettingsApi`, `TemplatesApi` | dokumenty w folderach przechowujących (`FolderDocuments`) |
| osoby, grupy, sale | `PrincipalsApi` | wyszukiwanie i dostępność |
| delegowanie dostępu | `SharingApi` | poziom „odczyt” albo „odczyt i wysyłanie” |
| hasła aplikacji | `AppPasswordsApi` | obiekty zarządzania Stalwarta (`x:…`) |
| przesył załączników | `uploadFile` | fragmenty, rejestr wznawiania, `UploadTooLargeError` |
| powiadomienia | `subscribe` (strumień `text/event-stream`), `WebPushApi` | bez treści wiadomości |

Funkcje, których działania nie potwierdzono na działającym serwerze (`Blob/upload` fragmentami, `MDN/send`, `Principal/getAvailability`, `shareWith`, `sendSchedulingMessages`, `CalendarEvent/changes`, folder `Notes`, `PushSubscription/set`), są wskazane w [README pakietu `client-core`](../nexus-mail-client-core/README.md).

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `package.json` | nazwa `@nexus-mail/jmap-client`, wejście `dist/index.js` | zespół (git) | tak |
| `tsconfig.json`, `tsconfig.build.json` | sprawdzanie typów i budowa do `dist/` | zespół (git) | tak |
| `src/` | kod pakietu; opis w [src/README.md](src/README.md) | zespół (git) | tak |
| `dist/` | wynik budowy (`pnpm build`) | `tsc` | nie, nie wchodzi do gita |

## Polecenia

```bash
pnpm --filter @nexus-mail/jmap-client build
pnpm --filter @nexus-mail/jmap-client typecheck
```

Testy (`src/**/*.test.ts`) uruchamia polecenie `pnpm test` z korzenia monorepo.

## Sprzątanie

Zmiany wyłącznie commitem w tym repozytorium. Zbędny plik usuwa się poleceniem `git rm` razem z wpisem w wykazie. Katalog `dist/` odtwarza się budową i nie jest przechowywany.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
