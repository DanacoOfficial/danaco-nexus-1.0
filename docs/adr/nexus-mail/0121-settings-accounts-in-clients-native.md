<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-mail/0121-settings-accounts-in-clients-native.md -->
<!-- Responsibility:   Documents 0121-settings-accounts-in-clients-native.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# ADR-0121: Ustawienia konta działają tak samo w desktopie i telefonie jak w webmailu

- Status: przyjęta
- Data: 2026-10-12
- Dotyczy: `aplikacja/packages/client-core` (`user-preferences.ts`, `composer.ts`, `compose-session.ts`, `offline/account-data.ts`), `aplikacja/apps/desktop` (`sending-panel/`, `calendar-preferences/`, okno wiadomości, czytnik, kalendarz, zadania), `aplikacja/apps/mobile` (`settings-sending.tsx`, `settings-calendar.tsx`, okno wiadomości, czytnik, kalendarz, zadania)
- Powiązane: ADR-0087 (wspólna logika modułów), ADR-0120 (parytet telefonu)

## Kontekst

Webmail zapisuje preferencje osoby w koncie (`SettingsApi`), „żeby każdy klient pokazywał to samo”: czas na cofnięcie wysłania,
politykę potwierdzeń odczytu, adres do zgłaszania phishingu, strefę kalendarza, pierwszy dzień tygodnia i przypomnienie nowego
wydarzenia. Desktop i telefon czytały z konta tylko kategorie, tożsamość domyślną i subskrypcje kalendarzy: cofnięcie trwało na
stałe 10 s, każde potwierdzenie odczytu wymagało pytania, zgłoszenie phishingu tylko przenosiło wiadomość do spamu (i tylko z paska
ostrzeżenia), kalendarz używał strefy urządzenia i poniedziałku, a nowe wydarzenie nie miało przypomnienia.

## Decyzja

1. Preferencje czyta `loadUserSettings` (z kopią w pamięci aplikacji na pracę bez połączenia, jak kategorie i tożsamości); zapisuje
   `SettingsApi.update`, ten sam dokument, który zapisuje webmail.
2. Czas na cofnięcie: `Composer` przyjmuje `undoSeconds`; przy 0 wiadomość wychodzi od razu, okno wiadomości desktopu zamyka się
   po wysłaniu, a telefon pokazuje „Wiadomość wysłana.” zamiast przycisku „Cofnij”.
3. Potwierdzenia odczytu: `receiptAction` rozstrzyga „pytaj”, „zawsze”, „nigdy”; przy „zawsze” czytnik odpowiada sam, a gdy się nie
   uda, wraca do pytania.
4. Zgłoszenie phishingu: „Zgłoś jako phishing” jest w menu każdej wiadomości (nie tylko w ostrzeżeniu); wiadomość trafia do spamu,
   a przy ustawionym adresie otwiera się nowa wiadomość z oryginałem jako załącznikiem `.eml` (`phishingReport`).
5. Kalendarz: strefa (`calendarZone`), pierwszy dzień tygodnia i przypomnienie nowego wydarzenia z konta w widokach kalendarza,
   zadań, karcie zaproszenia i asystencie.
6. Nadawca, od którego zaczyna się nowa wiadomość (`defaultIdentityId`), obowiązuje także na telefonie (desktop miał go wcześniej).
7. Zadanie i wydarzenie z wiadomości (`createTaskFromMessage`, `createEventFromMessage`, wcześniej tylko w webmailu) są w czytniku desktopu i telefonu; kod przeniesiono do `client-core`.
8. Przypomnienia wydarzeń i zadań (`ReminderScheduler`, wcześniej tylko w webmailu) działają także na desktopie (powiadomienie systemowe) i na telefonie (powiadomienia planowane w systemie na tydzień naprzód, do 50); kod przeniesiono do `client-core`.
9. Kalendarze: nazwa i kolor kalendarza oraz subskrypcje kalendarzy z internetu (adres iCal; zapisane w koncie, odczyt przez serwer) są w oknie kalendarzy desktopu i telefonu (`subscribeFeed`, `unsubscribeFeed` w `client-core`).
10. Listy zadań: kalendarze oznaczone w koncie jako listy zadań (`taskLists`) są listami w module Zadania (filtr listy, „Nowa lista”) i nie pokazują się w kalendarzu — jak w webmailu (`taskListCalendars`, `eventCalendars`, `createTaskList` w `client-core`).
11. Ustawienia: desktop ma działy „Wysyłanie” i „Kalendarz”, telefon podekrany o tych samych nazwach. Wygląd i układ okna
   oraz skróty klawiszowe desktopu pozostają ustawieniami urządzenia: desktop i telefon mają własny układ.
   Widok rozmów (jeden wiersz na wątek) obowiązuje także na desktopie i telefonie (przełącznik jest w ustawieniach webmaila); wyszukiwanie zawsze pokazuje same wiadomości, jak w webmailu.
12. Wylogowanie zapomina także te dane w pamięci aplikacji (`forgetRememberedData`); wcześniej desktop zostawiał tożsamości i
   kategorie.

## Skutki

- Powiadomienie o przypomnieniu zawiera tytuł wydarzenia lub zadania (dane osoby, nie treść poczty); na Androidzie kanał przypomnień ukrywa treść na zablokowanym ekranie.
- `MessageView` ma pole `size` (rozmiar całej wiadomości), potrzebne do załącznika zgłoszenia.
- Zmiana ustawienia wymaga połączenia z serwerem; bez niego aplikacja pokazuje „Nie udało się zapisać ustawienia.” i działa na ostatnich zapamiętanych wartościach.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
