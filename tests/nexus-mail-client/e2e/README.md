<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           tests/nexus-mail-client/e2e/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# Scenariusze end-to-end (Playwright)

## Cel

Scenariusze Playwright na żywym stosie: Nexus Home, serwer poczty (Stalwart), płaszczyzna sterowania, asystent, admin-api i aplikacje. Stos uruchamia `stack.sh`. Opis stosu, zmiennych i scenariuszy: [docs/architecture/nexus/testy-e2e.md](../../../docs/architecture/nexus-mail/tests-e2e.md).

## Kto korzysta

Programiści i agenci Nexus Mail oraz kontrola wydań Nexus Mail (ADR-0038, decyzja 47: bez GitHub Actions).

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `stack.sh` | uruchomienie i zatrzymanie stosu (`up`, `down`); zapisuje `.run/e2e/e2e.env`; ustawia domenę kont Home (`E2E_ACCOUNT_DOMAIN`), osobne tokeny Home do trasy skrzynki i zdarzeń, konto właściciela platformy, klientów `nexus-mail-desktop` i `nexus-mail-mobile` w Home; łączy się z PostgreSQL projektu własną rolą `nexus_e2e` (hasło w `.run/e2e/secrets/postgres`; rola administratora kontenera: `E2E_POSTGRES_USER`, domyślnie `nexus`); bazy `nexus_e2e_control` i `nexus_e2e_admin` zakłada od nowa przy starcie bez danych Home (pierwszy start, po `down`, nowe drzewo robocze), bo skrzynki płaszczyzny sterowania niosą identyfikatory Stalwarta, który je utworzył; przejmuje port płaszczyzny sterowania od zastępczego wystawcy `dev-stack.sh` | zespół (git) | tak |
| `native-account.mjs` | konto scenariuszy aplikacji natywnych na działającym stosie: rejestracja w Home, logowanie klienta (`nexus-mail-desktop` domyślnie; PKCE z powrotem na `pl.danaco-core.nexus-mail://callback`), jedna wiadomość w Odebranych; zapisuje `.run/e2e/native.env` (0600: `DANACO_NEXUS_1_E2E_EMAIL`, `DANACO_NEXUS_1_E2E_PASSWORD`, `DANACO_NEXUS_1_E2E_TOKENS`, `DANACO_NEXUS_1_E2E_HOME_URL`, `DANACO_NEXUS_1_E2E_ACCOUNT_DOMAIN`) | zespół (git) | tak |
| `accounts.ts` | `createUser`: konto przez rejestrację Home z polem `nazwa` (adres jest loginem i skrzynką); `signInAtHome`: formularz logowania Home; `signInToMail`: logowanie do webmaila jak gość — strona startowa, odnośnik „Zaloguj się kontem Nexus”, formularz Home, skrzynka | zespół (git) | tak |
| `nexus-assistant-double.mjs` | atrapa API asystenta Nexusa (prawdziwe działa tylko na produkcji) | zespół (git) | tak |
| `registration-home.spec.ts` | rejestracja w Nexus Home z webmaila prowadzi do logowanie prowadzi do wysyłka i odbiór (kontrola fazy Account Center) | zespół (git) | tak |
| `webmail.spec.ts` | logowanie, wysyłka do siebie, czytnik, wyszukiwanie, cofnięcie, wylogowanie | zespół (git) | tak |
| `attachments.spec.ts`, `threads.spec.ts`, `latency.spec.ts` | załączniki, wątki odpowiedzi, opóźnienie dostarczenia | zespół (git) | tak |
| `calendar.spec.ts`, `contacts.spec.ts`, `notes.spec.ts`, `invitations.spec.ts` | kalendarz i zadania, kontakty, notatki, zaproszenia | zespół (git) | tak |
| `rules.spec.ts`, `app-passwords.spec.ts`, `shared-mailbox.spec.ts`, `encryption.spec.ts`, `assistant.spec.ts` | reguły Sieve, hasła aplikacji, skrzynka udostępniona, szyfrowanie, asystent | zespół (git) | tak |
| `admin.spec.ts` | portal administratora: role i audyt | zespół (git) | tak |
| `final.spec.ts` | scenariusz końcowy fazy dokumentacji i walidacji końcowej od rejestracji do portalu administratora | zespół (git) | tak |
| `login-home/` | osobny stos i scenariusz logowania kontem Home bez serwera poczty: `uruchom.sh`, `services.mjs` (usługi na bazach w pamięci, dubler JMAP), `playwright.config.ts`, `login.spec.ts` | zespół (git) | tak |

## Sprzątanie

Scenariusz usuwa się razem z funkcją, którą sprawdza. Wyniki uruchomień (`.run/e2e/report`, `.run/e2e/results`) nie trafiają do repozytorium.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
