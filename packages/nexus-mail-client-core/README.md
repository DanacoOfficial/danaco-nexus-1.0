<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           packages/nexus-mail-client-core/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# @nexus-mail/client-core

## Cel

Logika wspólna aplikacji natywnych Nexus Mail: desktopu (`apps/nexus-mail-desktop`) i aplikacji mobilnej (`apps/nexus-mail-mobile`). Obejmuje logowanie kontem Nexus (w tym wejście do rejestracji konta Nexus Home), konto i token serwera poczty, folder i listę wiadomości, redaktor, kalendarz, zadania, kontakty, notatki, asystenta Nexus, powiadomienia, pracę bez połączenia oraz szyfrowanie wiadomości. Pakiet nie zależy od DOM ani od React Native; haki Reacta są w osobnym wejściu `@nexus-mail/client-core/react`.

## Kto korzysta

- aplikacje `apps/nexus-mail-desktop` i `apps/nexus-mail-mobile`; część modułów (teksty, błędy) czyta także `apps/nexus-mail-web`;
- programiści i agenci Nexus Mail.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `package.json` | nazwa `@nexus-mail/client-core`, wejścia `.` i `./react` | zespół (git) | tak |
| `tsconfig.json`, `tsconfig.build.json` | sprawdzanie typów i budowa do `dist/` | zespół (git) | tak |
| `src/` | kod pakietu; opis w [src/README.md](src/README.md) | zespół (git) | tak |
| `dist/` | wynik budowy | `tsc` | nie, nie wchodzi do gita |

## Moduły

| Moduł | Rola |
|---|---|
| `config` | adresy serwerów i tożsamość klienta OIDC (`nexus-mail-desktop`, `nexus-mail-mobile`); poza pętlą zwrotną stosu deweloperskiego wymagany jest HTTPS |
| `oidc`, `native-auth` | logowanie klienta publicznego: kod z PKCE (S256) i `nonce`, odświeżanie, unieważnienie tokenu; `NativeAuth.begin({ register: true })` otwiera rejestrację konta Nexus Home (ADR-0108) |
| `session`, `mail-token` | tokeny Home w magazynie systemu (jedno odnowienie naraz także między oknami), token serwera poczty tylko w pamięci (ADR-0031); `NoMailboxError`, gdy konto nie ma jeszcze skrzynki |
| `account` | `MailAccount`: jeden klient JMAP z tokenem Bearer i interfejsy modułów otwierane przy pierwszym użyciu |
| `folders`, `pager`, `search-help` | drzewo folderów, filtr listy z wyszukiwarki, stronicowanie wątków, pomoc składni wyszukiwania |
| `actions`, `message-tools`, `categories` | zmiany wiadomości (przeczytana, gwiazdka, archiwum, kosz, spam, przeniesienie), przypięcie, termin, odłożenie, kategorie |
| `message-view`, `eml-import`, `remote-images`, `server-proxy` | model otwartej wiadomości, załączniki, obrazy osadzone, zapis i odczyt `.eml`, obrazy i kalendarze z adresu przez proxy serwera (ADR-0077, ADR-0086) |
| `composer`, `compose-seed`, `compose-session` | pola redaktora, odpowiedź, przekazanie, `mailto:`, szkice, autozapis, wysyłka z oknem cofnięcia |
| `user-preferences` | preferencje zapisane na koncie w klientach natywnych: czas na cofnięcie, potwierdzenia odczytu, zgłoszenie phishingu, strefa kalendarza (ADR-0121) |
| `message-source` | źródło wiadomości do okna „Pokaż źródło” (desktop, telefon): początek do 200 000 bajtów i uwaga o pliku `.eml` |
| `uploads`, `local-blobs` | kolejka przesyłu załączników z postępem, ponowieniem i rejestrem fragmentów (w przeglądarce w pamięci przeglądarki, na telefonie w pamięci okna); pliki szyfrowanej wiadomości trzymane na urządzeniu aż do wysłania (ADR-0096) |
| `calendar`, `calendar-save`, `ics`, `invitations`, `reminders`, `event-editor`, `task-editor`, `contact-editor`, `modules` | wydarzenia (zakresy, formularz, zaproszenia), plik `.ics`, zadania, kontakty, przypomnienia (ADR-0087) |
| `note-markdown`, `plain-notes` | notatka pisana znacznikami zapisywana jako HTML formatu notatek (telefon) oraz notatki tekstowe |
| `automation` | reguły, odpowiedź automatyczna i ich zapis jako skrypt Sieve `nexus-rules` |
| `external-accounts`, `unified-inbox` | konta u innych dostawców i wspólna lista wszystkich skrzynek |
| `assistant`, `assistant-session`, `assistant-host`, `assistant-material` | zadania asystenta Nexus (strumień zdarzeń, ADR-0073), stan jednego zadania, materiał i skutki potwierdzonych propozycji (ADR-0085) |
| `push`, `push-stream` | rejestracja urządzenia w brokerze powiadomień i subskrypcja JMAP bez treści |
| `errors`, `messages`, `messages-*` | komunikaty błędów dla ludzi oraz teksty aplikacji natywnych (rozszerzenie katalogu `@nexus-mail/i18n`) |
| `crypto/` | szyfrowanie wiadomości OpenPGP i S/MIME, klucze, klucze rozmówców, kopia klucza (ADR-0096 do 0099) |
| `offline/` | kopia lokalna poczty, kolejka wychodząca, odczyt bez serwera |
| `collab/` | kontrolery kalendarza, kontaktów i notatek na kopii lokalnej |
| `react/use-message-list` | lista wiadomości z doczytywaniem i natychmiastowym pokazaniem zmian |

## Zależności od serwera niepotwierdzone uruchomieniem

Pakiet używa funkcji serwera, których nie sprawdzono na działającym Stalwarcie. Do czasu uruchomienia na serwerze są oznaczone jako „niepotwierdzone uruchomieniem”.

| Funkcja | Gdzie w kodzie |
|---|---|
| przesył fragmentami `Blob/upload` | `packages/nexus-mail-jmap-client/src/upload.ts` (`uploadFile`) |
| potwierdzenie odczytu `MDN/send` | `packages/nexus-mail-jmap-client/src/mail.ts` (`MailApi`) |
| dostępność osób i sal `Principal/getAvailability` | `packages/nexus-mail-jmap-client/src/principals.ts` (`PrincipalsApi`) |
| udostępnianie kalendarzy `shareWith` | `packages/nexus-mail-jmap-client/src/calendars.ts` (`CalendarApi`) |
| zaproszenia `sendSchedulingMessages` | `packages/nexus-mail-jmap-client/src/calendars.ts` (`CalendarApi`) |
| zmiany wydarzeń `CalendarEvent/changes` | `packages/nexus-mail-jmap-client/src/calendars.ts` (`CalendarApi`) |
| folder `Notes` | `packages/nexus-mail-jmap-client/src/notes.ts` (`NotesApi`) |
| powiadomienia `PushSubscription/set` | `packages/nexus-mail-jmap-client/src/web-push.ts` (`WebPushApi`) |

## Polecenia

```bash
pnpm --filter @nexus-mail/client-core build
pnpm --filter @nexus-mail/client-core typecheck
```

Testy (`src/**/*.test.ts*`) uruchamia polecenie `pnpm test` z korzenia monorepo.

## Sprzątanie

Zmiany wyłącznie commitem w tym repozytorium. Zbędny plik usuwa się poleceniem `git rm` razem z wpisem w wykazie. Katalog `dist/` odtwarza się budową.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
