<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           packages/nexus-mail-jmap-client/src/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# Kod klienta JMAP

## Cel

Kod pakietu `@nexus-mail/jmap-client`: rdzeń protokołu (sesja, wywołania, wsady, błędy) oraz interfejsy poszczególnych obszarów poczty, kalendarza, kontaktów i notatek.

## Kto korzysta

Programiści i agenci Nexus Mail. Wejściem pakietu jest `index.ts`; pozostałe pliki importują się wyłącznie przez niego.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `index.ts` | eksporty pakietu | zespół (git) | tak |
| `client.ts` | `JmapClient`: sesja, wywołania z odwołaniami do wyników, wsady (`Batch`), nagłówek `Authorization` z tokenem Bearer | zespół (git) | tak |
| `types.ts` | typy rdzenia (RFC 8620) i poczty (RFC 8621), lista zdolności serwera | zespół (git) | tak |
| `errors.ts` | błąd całego żądania, błąd metody, błąd sieci | zespół (git) | tak |
| `mail.ts` | `MailApi`: foldery, listy, wiadomości, zmiany, wysyłka (`HOLDFOR`, `HOLDUNTIL`), potwierdzenie odczytu | zespół (git) | tak |
| `draft.ts` | szkic wiadomości: adresy, załączniki, obrazy w treści (`cid:`), budowa struktury treści | zespół (git) | tak |
| `upload.ts` | przesył załączników fragmentami z rejestrem wznawiania, z pliku przeglądarki albo z bajtów w pamięci (`bytesSource`) | zespół (git) | tak |
| `calendars.ts` | `CalendarApi`: kalendarze, wydarzenia, zadania, reguły powtarzania, zaproszenia, prawa do kalendarza | zespół (git) | tak |
| `contacts.ts` | `ContactsApi`: książki adresowe i karty kontaktów (RFC 9610) | zespół (git) | tak |
| `notes.ts` | `NotesApi`: notatki jako wiadomości HTML folderu `Notes` | zespół (git) | tak |
| `note-format.ts` | metadane notatki w słowach kluczowych i znacznikach treści (etykiety, przypięcie, powiązania) | zespół (git) | tak |
| `folder-documents.ts` | wiadomość jako dokument przechowywany (temat to nazwa, treść to zawartość) | zespół (git) | tak |
| `settings.ts` | `SettingsApi` (ustawienia konta, kategorie), `TemplatesApi` (szablony) | zespół (git) | tak |
| `principals.ts` | `PrincipalsApi`: osoby, grupy, sale, dostępność (RFC 9670) | zespół (git) | tak |
| `sharing.ts` | `SharingApi`: delegowanie dostępu do skrzynki | zespół (git) | tak |
| `app-passwords.ts` | `AppPasswordsApi`: hasła aplikacji (obiekty zarządzania Stalwarta) | zespół (git) | tak |
| `push.ts` | parser strumienia zdarzeń serwera i subskrypcja zmian | zespół (git) | tak |
| `web-push.ts` | `WebPushApi`: zapis punktu końcowego powiadomień przeglądarki | zespół (git) | tak |
| `*.test.ts` | testy jednostkowe obok kodu | zespół (git) | tak |
| `test-support/` | pomocnicze atrapy testów: `drafts.ts` (szkice), `server.ts` (atrapa serwera przesyłu) | zespół (git) | tak |

## Sprzątanie

Test usuwa się razem z kodem, który sprawdza. Zbędny plik usuwa się poleceniem `git rm` razem z wpisem w wykazie. Plików roboczych i kopii tu się nie zostawia.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
