<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           packages/nexus-mail-client-core/src/offline/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# Praca bez połączenia

## Cel

Kopia lokalna poczty w aplikacjach natywnych: odczyt listy i wiadomości z kopii, kolejka zmian i kolejka wychodząca wiadomości, odtworzenie konta z ostatniej sesji, gdy serwer nie odpowiada. Kopię przechowuje pakiet `@nexus-mail/sync`; ten katalog łączy ją z logiką klientów.

## Kto korzysta

Aplikacje desktop (`apps/nexus-mail-desktop/src/data`) i mobile (`apps/nexus-mail-mobile/src/data`); programiści i agenci Nexus Mail.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `index.ts` | eksporty katalogu | zespół (git) | tak |
| `mail-repository.ts` | `MailRepository`: lista i wiadomości z kopii, a przy połączeniu z serwera; magazyn treści wiadomości | zespół (git) | tak |
| `offline-backend.ts` | `offlineBackend`: zastępuje serwer przy starcie bez połączenia; każde żądanie kończy się jak brak sieci, więc odpowiada kopia, a zmiany czekają w kolejce | zespół (git) | tak |
| `local-filter.ts` | `matchesFilter`: filtr listy (wyszukiwarka) stosowany do kopii | zespół (git) | tak |
| `outbox.ts` | `MessageOutbox`: wiadomość napisana bez połączenia czeka z powodem odrzucenia, „Wyślij ponownie” i „Odrzuć” | zespół (git) | tak |
| `account-data.ts` | tożsamości i kategorie zapamiętane w magazynie klucz–wartość | zespół (git) | tak |
| `*.test.ts` | testy jednostkowe obok kodu | zespół (git) | tak |

## Sprzątanie

Test usuwa się razem z kodem, który sprawdza. Zbędny plik usuwa się poleceniem `git rm` razem z wpisem w wykazie.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
