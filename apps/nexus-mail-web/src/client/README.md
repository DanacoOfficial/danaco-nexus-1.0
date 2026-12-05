<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           apps/nexus-mail-web/src/client/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# Logika przeglądarki

## Cel

Stan i działania webmaila po stronie przeglądarki: kontrolery poczty i ustawień, kopia lokalna i kolejka wychodząca, połączenie z serwerem poczty, powiadomienia, trasa w adresie strony. Kontrolery korzystają z pakietów `@nexus-mail/jmap-client`, `@nexus-mail/sync` i `@nexus-mail/client-core`, a komponenty z `../components` czytają ich stan.

## Kto korzysta

Komponenty webmaila; programiści i agenci Nexus Mail.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `connection.ts` | `connect`: sesja JMAP przez serwer aplikacji, kopia lokalna, subskrypcja zmian, usunięcie kopii | zespół (git) | tak |
| `account-sessions.ts` | po jednej żywej sesji na otwartą skrzynkę, żeby przełączanie kont nie łączyło się od nowa | zespół (git) | tak |
| `last-session.ts` | pamięć kont ostatniej sesji, żeby otworzyć kopię lokalną bez serwera | zespół (git) | tak |
| `identity-cache.ts` | zapamiętane tożsamości nadawcy do pisania bez połączenia | zespół (git) | tak |
| `mail-state.ts` | stan poczty: foldery, lista, zmiany odrzucone przez serwer | zespół (git) | tak |
| `mail-controller.ts` | `MailController`: działania na wiadomościach i folderach, w tym zbiorcze (`BULK_LIMIT`) | zespół (git) | tak |
| `message-reader.ts` | pełna wiadomość, także z kopii lokalnej, gdy serwer jest nieosiągalny | zespół (git) | tak |
| `composer.ts`, `compose-seed.ts` | okno wiadomości: stan, odpowiedź, przekazanie, szkic, wysyłka z oknem cofnięcia | zespół (git) | tak |
| `queued-message.ts` | wiadomość napisana bez połączenia, czekająca w kolejce wychodzącej | zespół (git) | tak |
| `uploads.ts` | przesył załączników (kolejka wspólna z klientami natywnymi, ADR-0087) | zespół (git) | tak |
| `settings-controller.ts` | `SettingsController`: ustawienia, kategorie, tożsamości, szablony | zespół (git) | tak |
| `collaboration.ts` | kalendarz, zadania, kontakty i notatki, kalendarze z adresu przez serwer aplikacji | zespół (git) | tak |
| `invitations.ts` | zaproszenie w wiadomości (część `text/calendar` albo plik `.ics`) i odpowiedź | zespół (git) | tak |
| `external-accounts.ts` | konta u innych dostawców przez trasy serwera aplikacji (bez tokenów w stronie) | zespół (git) | tak |
| `assistant.ts` | zadania asystenta Nexus | zespół (git) | tak |
| `crypto.ts` | szyfrowanie wiadomości w przeglądarce (klucze, hasło klucza, kopia klucza; ADR-0096 do 0099) | zespół (git) | tak |
| `brand-footer.ts` | `insertBrandFooter`: wstawienie stopki Nexus Mail (znak 52 px z `public/brand/email` i podpis) do edytora podpisu lub szablonu | zespół (git) | tak |
| `notifications.ts` | powiadomienia przeglądarki (Web Push, klucz VAPID) | zespół (git) | tak |
| `desktop-notifications.ts` | most do powiadomień okna desktopowego (Tauri) | zespół (git) | tak |
| `service-worker.ts` | rejestracja `public/sw.js` (powłoka aplikacji do startu bez sieci) | zespół (git) | tak |
| `route.ts`, `use-route.ts` | trasa w adresie strony (`#/mail/list`, `#/calendar/…`, `#/settings/…`) i hak odczytu | zespół (git) | tak |
| `use-narrow.ts` | hak wąskiego ekranu, na którym kolumny stają się kolejnymi widokami | zespół (git) | tak |
| `test-support/` | atrapy dla testów: `fake-mail.ts` (poczta), `replicas.ts` (kopie lokalne) | zespół (git) | tak |
| `*.test.ts` | testy jednostkowe obok kodu | zespół (git) | tak |

## Sprzątanie

Test usuwa się razem z kodem, który sprawdza. Zbędny plik usuwa się poleceniem `git rm` razem z wpisem w wykazie.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
