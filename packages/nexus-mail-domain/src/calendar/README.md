<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           packages/nexus-mail-domain/src/calendar/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# Kalendarz w modelu domenowym

## Cel

Czyste funkcje kalendarza i zadań: czas lokalny i strefy, powtarzanie wydarzeń, układ widoków, wolne terminy, zaproszenia iTIP, plik iCalendar i strony rezerwacji.

## Kto korzysta

Pakiety `client-core`, `sync` i aplikacje klienckie; programiści i agenci Nexus Mail.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `index.ts` | eksporty katalogu | zespół (git) | tak |
| `availability.ts` | okresy zajętości i wolne terminy w godzinach pracy | zespół (git) | tak |
| `booking.ts` | strona rezerwacji: godziny, czas trwania, terminy do wyboru, wydarzenie gościa | zespół (git) | tak |
| `ics.ts` | odczyt i zapis iCalendar (wydarzenia i zadania z wyjątkami) | zespół (git) | tak |
| `itip.ts` | zaproszenia i odpowiedzi (iTIP), propozycja innego terminu | zespół (git) | tak |
| `layout.ts` | widoki dnia, tygodnia, miesiąca i agendy, rozmieszczenie wystąpień | zespół (git) | tak |
| `local.ts` | czas lokalny bez strefy (zapis JSCalendar) i działania na nim | zespół (git) | tak |
| `omit.ts` | kopia obiektu bez wskazanych kluczy | zespół (git) | tak |
| `patch.ts` | zmiana JMAP między dwoma stanami obiektu | zespół (git) | tak |
| `recurrence.ts` | rozwijanie serii, wyjątki, podział serii | zespół (git) | tak |
| `reminders.ts` | przypomnienia w zadanym okresie | zespół (git) | tak |
| `rrule.ts` | reguła powtarzania RRULE i gotowe wzorce | zespół (git) | tak |
| `tasks.ts` | zadania: priorytety, widoki, podzadania | zespół (git) | tak |
| `zone.ts` | strefy czasowe IANA, przesunięcia, czas letni | zespół (git) | tak |
| `*.test.ts` | testy jednostkowe obok kodu | zespół (git) | tak |

## Sprzątanie

Test usuwa się razem z kodem, który sprawdza. Zbędny plik usuwa się poleceniem `git rm` razem z wpisem w wykazie.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
