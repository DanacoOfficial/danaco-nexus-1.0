<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           apps/nexus-mail-web/src/components/calendar/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# Kalendarz w webmailu

## Cel

Widoki kalendarza (dzień, tydzień, miesiąc, agenda), formularz wydarzenia z uczestnikami, powtarzaniem, strefą i przypomnieniami oraz asystent planowania. Adres widoku ma postać `#/calendar/<widok>/<data>`.

## Kto korzysta

Powłoka `../mail-app.tsx`; programiści i agenci Nexus Mail.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `calendar-page.tsx` | strona kalendarza: wybór widoku i zakresu dat | zespół (git) | tak |
| `calendar-rail.tsx`, `calendar-manager.tsx` | lista kalendarzy z widocznością oraz zarządzanie nimi i udostępnianiem | zespół (git) | tak |
| `time-grid.tsx`, `month-grid.tsx`, `agenda-list.tsx` | siatki dnia i tygodnia, miesiąca oraz lista agendy | zespół (git) | tak |
| `event-dialog.tsx`, `event-form.ts` | okno wydarzenia i logika jego formularza | zespół (git) | tak |
| `participants-field.tsx`, `recurrence-editor.tsx`, `reminders-field.tsx` | pola formularza: uczestnicy, powtarzanie, przypomnienia | zespół (git) | tak |
| `series-scope-dialog.tsx` | pytanie o zakres zmiany serii (to wystąpienie, kolejne, wszystkie) | zespół (git) | tak |
| `scheduling-assistant.tsx` | wolne okna uczestników | zespół (git) | tak |
| `format.ts`, `use-now.ts` | tytuł zakresu i bieżąca chwila | zespół (git) | tak |
| `*.test.tsx`, `*.test.ts` | testy obok kodu | zespół (git) | tak |

## Sprzątanie

Test usuwa się razem z kodem, który sprawdza. Zbędny plik usuwa się poleceniem `git rm` razem z wpisem w wykazie.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
