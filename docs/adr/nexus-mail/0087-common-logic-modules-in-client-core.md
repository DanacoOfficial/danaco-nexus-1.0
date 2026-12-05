<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-mail/0087-common-logic-modules-in-client-core.md -->
<!-- Responsibility:   Documents 0087-common-logic-modules-in-client-core.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# ADR-0087: Wspólna logika modułów (kalendarz, zadania, kontakty, notatki) w client-core; webmail zależy od client-core

- Status: przyjęta
- Data: 2026-10-11
- Dotyczy: `aplikacja/packages/client-core`, `aplikacja/apps/web`, `aplikacja/apps/desktop`, `aplikacja/apps/mobile`
- Powiązane: ADR-0060 (notatki jako wiadomości HTML), ADR-0062 (replika kolekcji), decyzje planu 2 i 14

## Kontekst

Kontrolery kalendarza, kontaktów i notatek, skrzynka zbiorcza, konta zewnętrzne i obserwowalny stan istniały w dwóch
kopiach (`apps/web/src/client/*` i `packages/client-core/src/*`) różniących się jednym wierszem. Formularze zdarzenia,
zadania i kontaktu były tylko w webmailu, więc desktop i mobile nie miały pełnych modułów.

## Decyzja

1. Webmail zależy od `@nexus-mail/client-core` (`apps/web/package.json`, `transpilePackages`). Kopie kontrolerów,
   skrzynki zbiorczej i stanu obserwowalnego oraz ich identyczne testy zostały usunięte z webmaila (przez kosz).
2. Logika formularzy jest we wspólnym pakiecie: `event-editor`, `task-editor`, `contact-editor`, `reminders`,
   `calendar-save`, `invitations`. Aplikacje natywne mają własne widoki (React dla desktopu, React Native dla mobile)
   nad tą samą logiką.
3. `ExternalAccountsApi` ma tryb sesji ciasteczkowej (`token = null` i dodatkowe nagłówki), którego używa BFF webmaila;
   osobna klasa webmaila zniknęła.
4. Notatki w aplikacji mobilnej: telefon nie ma edytora HTML, więc notatka jest pisana jako tekst ze znacznikami
   (`**pogrubienie**`, `*kursywa*`, `# nagłówek`, `- lista`, `1. lista`, `> cytat`, `[tekst](https://adres)`) i zapisywana
   jako HTML tego samego formatu (`noteHtmlFromMarks`). HTML zmienia się tylko wtedy, gdy zmienił się tekst, więc
   formatowanie zrobione w webmailu lub desktopie przeżywa zapis, który dotknął tytułu lub etykiet. Edytor WYSIWYG
   w widoku WWW na telefonie jest możliwy później bez zmiany formatu.

## Skutki

- Błąd w kontrolerze poprawia się w jednym miejscu dla trzech klientów.
- Webmail ładuje całe `client-core` (pakiet bez zależności od Reacta poza podścieżką `./react`).
- Pozostaje w webmailu `test-support` (tylko testy) oraz `assistant.ts` (patrz ADR-0085).

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
