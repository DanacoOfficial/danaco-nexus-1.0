<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-mail/0120-parity-phone-with-webmail.md -->
<!-- Responsibility:   Documents 0120-parity-phone-with-webmail.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# ADR-0120: Parytet telefonu z webmailem — okno wiadomości, źródło i druk, przesył fragmentami, pasek połączenia

- Status: przyjęta
- Data: 2026-10-12
- Dotyczy: `aplikacja/apps/mobile` (`src/app/compose.tsx`, `src/app/message/[id].tsx`, `src/components/connection-notice.tsx`), `aplikacja/packages/client-core` (`message-source.ts`, `uploads.ts`), `aplikacja/packages/jmap-client` (`upload.ts`)
- Powiązane: ADR-0087 (wspólna logika modułów), ADR-0096 (szyfrowanie wiadomości), ADR-0073 (asystent)

## Kontekst

Przegląd stanu klientów wobec wymagań webmaila wykazał na telefonie braki w poczcie: okno wiadomości nie miało pól „odpowiedzi na”,
ważności i prośby o potwierdzenie odczytu ani szablonów, załączniki szły jednym żądaniem bez ponawiania fragmentów, czytnik
nie pokazywał źródła wiadomości ani nie drukował, a pasek „Brak połączenia” był tylko w skrzynce i w czytniku, nie w modułach
Kalendarz, Zadania, Kontakty, Notatki i „Wszystkie skrzynki”.

## Decyzja

1. Okno wiadomości na telefonie ma sekcję „Opcje wiadomości” (odpowiedzi na, ważność, potwierdzenie odczytu) i wybór szablonu
   z tymi samymi zmiennymi co webmail (`applyTemplateText`). Telefon pisze zwykły tekst z podpisem tożsamości; wiadomość
   w HTML powstaje w webmailu i na komputerze. Edytora HTML w telefonie nie dodano: wymagałby osadzonego widoku z własną obsługą
   klawiatury, zaznaczenia i wklejania, a bez uruchomienia na urządzeniu nie da się go sprawdzić.
2. Załączniki idą fragmentami z bajtów w pamięci (`uploadFile` przyjmuje `UploadSource`; `bytesSource` opakowuje bajty;
   fragment jest kopią swojej części, bo sieć telefonu mogłaby wysłać pamięć od początku, pomijając przesunięcie widoku), z ponawianiem fragmentu i rejestrem fragmentów w pamięci okna (`memoryLedger`). Przerwana sieć kosztuje jeden fragment.
3. Źródło wiadomości (`sourceText`, pierwsze 200 000 bajtów) jest wspólne dla desktopu i telefonu; telefon drukuje przez systemowe
   okno drukowania (`expo-print`) ten sam dokument, który pokazuje ramka (bez treści zdalnej).
4. Pasek braku połączenia (`ConnectionNotice`) jest na każdym ekranie modułu.

## Skutki

- Do `apps/mobile` dochodzi zależność `expo-print` (zgodna z wersją SDK).
- Przesył fragmentami wymaga rozszerzenia `Blob/upload`; bez niego telefon wysyła plik jednym żądaniem (`uploadFile` sprawdza to sam).
- Drukowanie i okno źródła nie były sprawdzone na urządzeniu (rejestr blokad).

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
