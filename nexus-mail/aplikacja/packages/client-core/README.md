# @nexus-mail/client-core

Logika wspólna aplikacji natywnych Nexus Mail: desktop (`apps/desktop`) i mobile (`apps/mobile`). Pakiet nie zależy od DOM ani od
React Native; haki Reacta są w osobnym wejściu `@nexus-mail/client-core/react`.

## Zawartość

| Moduł                        | Rola                                                                                                                     |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `config`                     | adresy serwerów i tożsamość klienta OIDC (`nexus-mail-desktop`, `nexus-mail-mobile`), HTTPS poza pętlą zwrotną stosu dev |
| `oidc`, `native-auth`        | logowanie klienta publicznego: kod z PKCE (S256) i `nonce`, odświeżanie, unieważnienie; stan logowania aplikacji         |
| `session`, `mail-token`      | tokeny Home w magazynie systemu (jedna odnowa naraz także między oknami), token serwera poczty w pamięci (ADR-0031)      |
| `account`                    | `MailAccount`: jeden klient JMAP z tokenem Bearer i interfejsy modułów otwierane przy pierwszym użyciu                   |
| `folders`, `pager`           | drzewo folderów, filtr listy z wyszukiwarki, stronicowanie wątków                                                        |
| `actions`                    | zmiany wiadomości (przeczytane, gwiazdka, archiwum, kosz, spam, przeniesienie) i ich lokalne zastosowanie                |
| `message-view`               | model otwartej wiadomości, załączniki, obrazy osadzone, nazwy plików                                                     |
| `composer`                   | pola redaktora, odpowiedź, przekazanie, `mailto:`, szkice, wysyłka z oknem cofnięcia                                     |
| `calendar`, `ics`, `modules` | wydarzenia (zakresy, formularz, zaproszenia), plik `.ics`, zadania i kontakty                                            |
| `assistant`                  | zadania asystenta (strumień zdarzeń, ADR-0024) z tokenem Home                                                            |
| `assistant-session`, `assistant-host`, `assistant-material` | stan jednego zadania asystenta, odczyt materiału i skutki potwierdzonych propozycji (ADR-0085)     |
| `event-editor`, `task-editor`, `contact-editor`, `reminders`, `calendar-save`, `invitations` | wspólna logika formularzy kalendarza, zadań i kontaktów (ADR-0087)            |
| `note-markdown`              | notatka pisana znacznikami zapisywana jako HTML formatu notatek (telefon)                                                |
| `uploads`                    | kolejka przesyłu załączników z postępem, ponowieniem i rejestrem fragmentów                                              |
| `server-proxy`, `remote-images` | obrazy zdalne i kalendarze z adresu przez pośrednika serwera (ADR-0077, ADR-0086)                                     |
| `push`                       | rejestracja urządzenia w bramce powiadomień i subskrypcja JMAP bez treści                                                |
| `errors`, `messages`         | komunikaty błędów dla ludzi oraz teksty aplikacji natywnych (rozszerzenie katalogu `@nexus-mail/i18n`)                   |
| `react/use-message-list`     | lista wiadomości z doczytywaniem i natychmiastowym pokazaniem zmian                                                      |

## Zależności od serwera niepotwierdzone uruchomieniem

Pakiet używa funkcji serwera, których nie sprawdzono na działającym Stalwarcie (potwierdzi je jedyne uruchomienie testów
całego procesu); do tego czasu są „niepotwierdzone uruchomieniem”:

| Funkcja | Gdzie w kodzie |
| --- | --- |
| przesył fragmentami `Blob/upload` | `packages/jmap-client/src/upload.ts:125` |
| potwierdzenie odczytu `MDN/send` | `packages/jmap-client/src/mail.ts:207` |
| dostępność osób i sal `Principal/getAvailability` | `packages/jmap-client/src/principals.ts:89` |
| udostępnianie kalendarzy `shareWith` | `packages/jmap-client/src/calendars.ts:247` |
| zaproszenia `sendSchedulingMessages` | `packages/jmap-client/src/calendars.ts:345` |
| zmiany wydarzeń `CalendarEvent/changes` | `packages/jmap-client/src/calendars.ts:297` |
| folder `Notes` | `packages/jmap-client/src/notes.ts:63` |
| powiadomienia `PushSubscription/set` | `packages/jmap-client/src/web-push.ts:33` |

## Polecenia

```bash
pnpm --filter @nexus-mail/client-core build
pnpm --filter @nexus-mail/client-core typecheck
```

Testy (`src/**/*.test.ts*`) uruchamia `pnpm test` z korzenia monorepo.
