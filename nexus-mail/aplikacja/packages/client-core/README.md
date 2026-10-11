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
| `push`                       | rejestracja urządzenia w bramce powiadomień i subskrypcja JMAP bez treści                                                |
| `errors`, `messages`         | komunikaty błędów dla ludzi oraz teksty aplikacji natywnych (rozszerzenie katalogu `@nexus-mail/i18n`)                   |
| `react/use-message-list`     | lista wiadomości z doczytywaniem i natychmiastowym pokazaniem zmian                                                      |

## Polecenia

```bash
pnpm --filter @nexus-mail/client-core build
pnpm --filter @nexus-mail/client-core typecheck
```

Testy (`src/**/*.test.ts*`) uruchamia `pnpm test` z korzenia monorepo.
