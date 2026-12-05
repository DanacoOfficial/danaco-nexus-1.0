<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           apps/nexus-mail-desktop/e2e/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# Testy end-to-end aplikacji desktopowej

## Cel

Scenariusze WebdriverIO uruchamiane przez `tauri-driver` na zbudowanej aplikacji desktopowej. Wymagają maszyny z `WebKitWebDriver` i `tauri-driver` (bez ekranu pod `xvfb-run`) oraz stosu deweloperskiego; scenariusze poczty potrzebują tokenów w `DANACO_NEXUS_1_E2E_TOKENS`, bez nich są pomijane.

## Kto korzysta

Programiści i agenci Nexus Mail oraz kontrola wydań Nexus Mail. Uruchomienie: `pnpm run build:e2e`, potem `pnpm run test:e2e`. Opis całości testów: [dokumentacja/testy-e2e.md](../../../docs/architecture/nexus-mail/tests-e2e.md).

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `wdio.conf.ts` | konfiguracja WebdriverIO i `tauri-driver` | zespół (git) | tak |
| `tsconfig.json` | sprawdzanie typów scenariuszy | zespół (git) | tak |
| `specs/launch.e2e.ts` | okno, ekran logowania, motyw, język, jedna instancja przy `mailto:` | zespół (git) | tak |
| `specs/registration.e2e.ts` | rejestracja z aplikacji: „Utwórz konto Nexus” otwiera stronę rejestracji Home z powrotem do żądania logowania → rejestracja w Home → powrót na schemat aplikacji → zalogowanie na nowe konto; wymaga `DANACO_NEXUS_1_E2E_HOME_URL` i `DANACO_NEXUS_1_E2E_ACCOUNT_DOMAIN` (napisany, nieuruchomiony) | zespół (git) | tak |
| `specs/mailbox.e2e.ts` | skrzynka z kopii lokalnej, lista i czytnik | zespół (git) | tak |
| `specs/new-features.e2e.ts` | działy ustawień (reguły, odpowiedź automatyczna, kategorie, konta zewnętrzne), skrzynka zbiorcza, przypięcie i odkładanie | zespół (git) | tak |
| `specs/latency.e2e.ts` | zmiana z innego klienta: wiadomość zapisana przez JMAP z procesu testu (token Home z magazynu kluczy aplikacji wymieniony w `DANACO_NEXUS_1_E2E_CONTROL_PLANE_URL`, domyślnie `http://127.0.0.1:13002`; Stalwart `DANACO_NEXUS_1_E2E_STALWART_URL`, domyślnie `http://127.0.0.1:12080`) widoczna na otwartej liście w mniej niż 2 s; wypisuje `latency-ms` | zespół (git) | tak |
| `specs/mail-desktop.e2e.ts` | skróty klawiszowe i ich pomoc, tożsamości, szablony, ustawienia „Wysyłanie” i „Kalendarz”, kontakty, notatki, widoki kalendarza i zadań, zadania asystenta | zespół (git) | tak |

## Sprzątanie

Scenariusz usuwa się razem z funkcją, którą sprawdza. Wyniki uruchomień (raporty, zrzuty, dzienniki) nie trafiają do repozytorium.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
