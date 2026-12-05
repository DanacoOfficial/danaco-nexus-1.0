<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           apps/nexus-mail-mobile/src/app/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# Ekrany aplikacji mobilnej

## Cel

Trasy expo-router: każdy plik jest ekranem albo układem. Zakładki dolne to Poczta, Wszystkie skrzynki, Kalendarz, Zadania, Kontakty i Notatki.

## Kto korzysta

Programiści i agenci Nexus Mail.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `_layout.tsx` | układ główny: dostawcy usług, blokada, przyjmowanie udostępnień | zespół (git) | tak |
| `+native-intent.ts` | linki z zewnątrz stają się trasami: `mailto:` otwiera nową wiadomość | zespół (git) | tak |
| `index.tsx` | przekierowanie na zakładkę Poczta | zespół (git) | tak |
| `sign-in.tsx` | ekran logowania z logo poziomym 48 px (jasnym albo ciemnym według motywu): „Zaloguj się kontem Nexus” i „Utwórz konto Nexus” (rejestracja w Nexus Home, ADR-0108) | zespół (git) | tak |
| `(tabs)/` | zakładki: `mail.tsx`, `unified.tsx`, `calendar.tsx`, `tasks.tsx`, `contacts.tsx`, `notes.tsx` i układ `_layout.tsx` | zespół (git) | tak |
| `message/[id].tsx` | czytnik wiadomości: ostrzeżenie o podszywaniu, karta zaproszenia, zapis `.eml`, obrazy zdalne | zespół (git) | tak |
| `compose.tsx` | okno wiadomości: załączniki, szkice, cofnięcie wysyłki, wysyłka o wybranej godzinie, ochrona | zespół (git) | tak |
| `assistant.tsx` | asystent Nexus (ADR-0085) | zespół (git) | tak |
| `settings.tsx` | ustawienia: motyw, język, powiadomienia, blokada, dane offline | zespół (git) | tak |
| `settings-rules.tsx`, `settings-vacation.tsx`, `settings-categories.tsx`, `settings-accounts.tsx`, `settings-sharing.tsx`, `settings-encryption.tsx`, `settings-sending.tsx`, `settings-calendar.tsx` | podekrany ustawień: Reguły, Odpowiedź automatyczna, Kategorie, Konta zewnętrzne, Dostęp do skrzynki, Szyfrowanie, Wysyłanie, Kalendarz | zespół (git) | tak |

## Sprzątanie

Zbędny ekran usuwa się poleceniem `git rm` razem z wpisem w wykazie.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
