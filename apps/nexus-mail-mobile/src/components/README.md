<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           apps/nexus-mail-mobile/src/components/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# Komponenty aplikacji mobilnej

## Cel

Komponenty ekranów aplikacji mobilnej, zbudowane na `@nexus-mail/design-system/native`.

## Kto korzysta

Ekrany z `../app`; programiści i agenci Nexus Mail.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `screen.tsx` | rama ekranu | zespół (git) | tak |
| `states.tsx` | stany ekranów: ładowanie, pusty, błąd, pasek braku połączenia | zespół (git) | tak |
| `reminder-sync.tsx` | utrzymuje zaplanowane w systemie przypomnienia wydarzeń i zadań, gdy powiadomienia są włączone | zespół (git) | tak |
| `connection-notice.tsx` | pasek braku połączenia na ekranie modułu (ADR-0120) | zespół (git) | tak |
| `message-tools.tsx`, `selection-labels.ts` | pasek narzędzi wiadomości (przypnij, odłóż, termin, kategorie) i etykiety zaznaczenia | zespół (git) | tak |
| `folder-manager.tsx` | zakładanie, przenoszenie, subskrypcja i usuwanie folderów | zespół (git) | tak |
| `invitation-card.tsx` | karta zaproszenia w czytniku | zespół (git) | tak |
| `compose-assistant.tsx` | pomoc asystenta w oknie wiadomości | zespół (git) | tak |
| `compose-protection.tsx`, `protected-banner.tsx`, `passphrase-prompt.tsx` | wybór szyfrowania i podpisu, pasek informacji o wiadomości chronionej, pytanie o hasło klucza (ADR-0096) | zespół (git) | tak |
| `event-editor.tsx`, `task-editor.tsx`, `calendars-manager.tsx` | formularze wydarzenia i zadania, zarządzanie kalendarzami | zespół (git) | tak |
| `date-time-field.tsx`, `repeat-field.tsx`, `reminders-field.tsx` | pola formularzy: data i godzina, powtarzanie, przypomnienia | zespół (git) | tak |
| `*.test.tsx`, `*.test.ts` | testy obok kodu | zespół (git) | tak |

## Sprzątanie

Test usuwa się razem z kodem, który sprawdza. Zbędny plik usuwa się poleceniem `git rm` razem z wpisem w wykazie.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
