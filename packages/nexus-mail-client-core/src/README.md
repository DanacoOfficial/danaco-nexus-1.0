<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           packages/nexus-mail-client-core/src/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# Kod wspólnej logiki klientów

## Cel

Kod pakietu `@nexus-mail/client-core`. Każdy moduł leży w jednym pliku `<nazwa>.ts`, a obok niego w pliku `<nazwa>.test.ts` jest jego test. Podkatalogi grupują większe obszary: szyfrowanie, kopię lokalną, kontrolery modułów i haki Reacta.

## Kto korzysta

Programiści i agenci Nexus Mail. Wejściem pakietu jest `index.ts`, wejściem haków Reacta `react/index.ts`.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `index.ts` | eksporty pakietu | zespół (git) | tak |
| `config.ts` | adresy serwerów, tożsamość klienta OIDC, zakresy Home | zespół (git) | tak |
| `oidc.ts`, `native-auth.ts` | protokół OIDC z PKCE; logowanie przez przeglądarkę systemową i wejście do rejestracji (`register`) | zespół (git) | tak |
| `session.ts`, `mail-token.ts` | tokeny Home, wymiana na token serwera poczty, `NoMailboxError` | zespół (git) | tak |
| `account.ts` | `MailAccount`: klient JMAP i interfejsy modułów | zespół (git) | tak |
| `folders.ts`, `pager.ts`, `search-help.ts` | foldery, stronicowanie i filtry listy, pomoc wyszukiwania | zespół (git) | tak |
| `actions.ts`, `message-tools.ts`, `categories.ts` | zmiany wiadomości, przypięcie, termin, odłożenie, kategorie | zespół (git) | tak |
| `message-view.ts`, `eml-import.ts`, `remote-images.ts`, `server-proxy.ts` | widok wiadomości, plik `.eml`, obrazy zdalne i proxy serwera | zespół (git) | tak |
| `composer.ts`, `compose-seed.ts`, `compose-session.ts` | redaktor wiadomości i jego sesja | zespół (git) | tak |
| `user-preferences.ts` | wybory ustawień konta (czas na cofnięcie, strefa), decyzja o potwierdzeniu odczytu, wiadomość ze zgłoszeniem phishingu | zespół (git) | tak |
| `task-lists.ts` | listy zadań: kalendarze oznaczone w koncie jako listy, kalendarze modułu kalendarza, nowa lista | zespół (git) | tak |
| `calendar-feeds.ts` | subskrypcje kalendarzy z internetu: nowa subskrypcja sprawdzona przez serwer i zapisana w koncie, usunięcie subskrypcji | zespół (git) | tak |
| `reminder-scheduler.ts` | pokazanie przypomnienia wydarzenia lub zadania w chwili terminu, także zapadłego, gdy aplikacja była zamknięta (webmail, desktop) | zespół (git) | tak |
| `message-items.ts` | zadanie, wydarzenie i propozycja asystenta utworzone z wiadomości (webmail, desktop, telefon) | zespół (git) | tak |
| `message-source.ts` | tekst źródła wiadomości dla okna źródła (desktop, telefon) | zespół (git) | tak |
| `uploads.ts`, `local-blobs.ts`, `bytes.ts` | przesył załączników, pliki lokalne szyfrowanej wiadomości, kodowanie base64 | zespół (git) | tak |
| `calendar.ts`, `calendar-save.ts`, `ics.ts`, `invitations.ts`, `reminders.ts` | kalendarz, zapis wydarzeń, terminy spotkań, plik `.ics`, zaproszenia, przypomnienia | zespół (git) | tak |
| `event-editor.ts`, `task-editor.ts`, `contact-editor.ts`, `modules.ts` | formularze wydarzeń, zadań i kontaktów | zespół (git) | tak |
| `note-markdown.ts`, `plain-notes.ts` | notatki: znaczniki na telefonie, edytor tekstowy | zespół (git) | tak |
| `automation.ts` | reguły i odpowiedź automatyczna jako skrypt Sieve | zespół (git) | tak |
| `external-accounts.ts`, `unified-inbox.ts` | konta zewnętrzne, wspólna lista wszystkich skrzynek | zespół (git) | tak |
| `assistant.ts`, `assistant-session.ts`, `assistant-host.ts`, `assistant-material.ts` | asystent Nexus | zespół (git) | tak |
| `push.ts`, `push-stream.ts` | rejestracja urządzenia i strumień zmian | zespół (git) | tak |
| `errors.ts` | błędy aplikacji i opis błędów dla człowieka (`describeError`) | zespół (git) | tak |
| `messages.ts`, `messages-crypto.ts`, `messages-features.ts`, `messages-modules.ts`, `messages-parity.ts` | teksty aplikacji natywnych (polski i angielski) | zespół (git) | tak |
| `crypto/` | szyfrowanie wiadomości; opis w [crypto/README.md](crypto/README.md) | zespół (git) | tak |
| `offline/` | kopia lokalna i kolejka wychodząca; opis w [offline/README.md](offline/README.md) | zespół (git) | tak |
| `collab/` | kontrolery kalendarza, kontaktów i notatek; opis w [collab/README.md](collab/README.md) | zespół (git) | tak |
| `react/` | haki Reacta; opis w [react/README.md](react/README.md) | zespół (git) | tak |
| `test-support/` | `fake-mail.ts`: atrapa poczty dla testów | zespół (git) | tak |
| `*.test.ts` | testy jednostkowe obok kodu | zespół (git) | tak |

## Sprzątanie

Test usuwa się razem z kodem, który sprawdza. Zbędny plik usuwa się poleceniem `git rm` razem z wpisem w wykazie.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
