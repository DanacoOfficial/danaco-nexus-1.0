<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-mail/0085-assistant-in-clients-native.md -->
<!-- Responsibility:   Documents 0085-assistant-in-clients-native.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# ADR-0085: Asystent w klientach natywnych — wspólna sesja, wspólny gospodarz zadań

- Status: przyjęta
- Data: 2026-10-11
- Dotyczy: `aplikacja/packages/client-core`, `aplikacja/apps/desktop`, `aplikacja/apps/mobile`
- Powiązane: ADR-0073 (asystent wyłącznie przez asystenta Nexusa), ADR-0024, ADR-0072 (zadania asystenta), decyzja planu 18

## Kontekst

Webmail obsługuje pełną listę zadań asystenta (pytania do skrzynki, ton, tłumaczenie, szybkie odpowiedzi, klasyfikacja,
zadania i przypomnienia, plan tygodnia, wolny termin, przełożenie, pomoc w redaktorze). Desktop i mobile miały cztery
zadania, a propozycja wydarzenia w desktopie nie miała przycisku wykonania. Logika siedziała w komponentach webmaila.

## Decyzja

1. `client-core` ma wszystko, co nie jest widokiem: `AssistantRequest` i pełny `AssistantTask`, `runAssistantRequest`,
   `askForText` (pomoc w redaktorze), materiał do zadań (`mailboxMaterial`, `unreadMaterial`, `calendarMaterial`),
   `createAssistantHost` (odczyt materiału i skutki potwierdzonych propozycji), `AssistantSession` (stan jednego zadania:
   tekst, propozycje, wykonane, błąd) i `actionCard` (opis propozycji i jedyny przycisk, który ją wykonuje).
2. Każda propozycja jest wykonywana dopiero po potwierdzeniu tej jednej propozycji; zadanie nigdy nie zmienia danych samo.
   Sesja nie zapisuje rozmowy.
3. Jedyną drogą do modelu jest usługa asystenta Nexusa z tokenem Home (`/v1/assistant/{zadanie}`). Klienci natywni
   nie mają innego proxy, trybu lokalnego ani wyboru modelu (ADR-0073).
4. Desktop i mobile mają własne widoki na tej samej sesji: panel boczny i ekran. Pomoc w redaktorze (pomóż napisać,
   popraw, skróć) pokazuje wynik i wstawia go dopiero na prośbę.
5. Kody odmów usługi (`too-large`, `credits-exhausted`, `plan-required` …) mapuje `describeError` na teksty katalogu klienta.

## Skutki

- Dodanie zadania w webmailu i w aplikacjach natywnych sprowadza się do jednego wpisu w `AssistantTask` i jednej karty.
- Web ma dziś własną kopię `assistant.ts`; jej przejście na `client-core` jest osobnym krokiem (nie zmienia zachowania).
- Zadania wymagają, by usługa `asystent/` wystawiała wszystkie zadania listy; zależność oznaczona dla zakresu serwera.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
