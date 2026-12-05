<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           apps/nexus-mail-mobile/.maestro/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# Scenariusze Maestro aplikacji mobilnej

## Cel

Scenariusze Maestro uruchamiane na emulatorze Androida lub urządzeniu. `launch.yaml` działa bez konta, pozostałe wymagają konta testowego stosu deweloperskiego: `maestro test -e DANACO_NEXUS_1_E2E_EMAIL=… -e DANACO_NEXUS_1_E2E_PASSWORD=… .maestro/`. Urządzenie daje strefa środowisk `android` (polecenie `android-emulator`); strefa przekazuje porty stosu e2e 13002, 13200, 12080 i 13003 do kontenera emulatora, a `adb reverse tcp:<port> tcp:<port>` dla tych czterech portów daje aplikacji te same adresy `http://127.0.0.1:<port>` co desktopowi (APK budowana z `EXPO_PUBLIC_NEXUS_*` na te adresy; konto z `tests/e2e/native-account.mjs`).

Pełny przebieg jednym poleceniem (w `aplikacja`, przy działającym `tests/e2e/stack.sh up` i po `node tests/e2e/native-account.mjs`): `DANACO_NEXUS_1_E2E_ADB_PORT=<port serwera adb sesji emulatora, na przykład 15037> apps/nexus-mail-mobile/scripts/maestro-stack.sh [argumenty maestro test]` (bez argumentów: `.maestro/`; z opcjami, np. `--test-output-dir <katalog>`, katalog `.maestro/` podaje się na końcu). Skrypt czyta konto z `.run/e2e/native.env`, ustawia `adb reverse` czterech portów, proxy `socat` z `127.0.0.1:5037` (Maestro łączy się tylko z tym portem) i pętlę w urządzeniu (powłoka roota), która przy włączonym trybie samolotowym odrzuca w `iptables` (łańcuch `nexus_offline`) połączenia z portami stosu: sam tryb samolotowy nie odcina ruchu `adb reverse`. Po przebiegu usuwa regułę, pętlę i proxy.

## Kto korzysta

Programiści i agenci Nexus Mail oraz kontrola wydań Nexus Mail. Opis całości testów: [dokumentacja/testy-e2e.md](../../../docs/architecture/nexus-mail/tests-e2e.md).

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `launch.yaml` | uruchomienie aplikacji (bez konta) | zespół (git) | tak |
| `logowanie.yaml`, `subflows/login.yaml` | logowanie PKCE przez przeglądarkę; podscenariusz logowania używany przez pozostałe | zespół (git) | tak |
| `registration.yaml` | rejestracja z aplikacji: „Utwórz konto Nexus” → strona rejestracji Home w przeglądarce (nazwa adresu, hasło, zgoda) → powrót do aplikacji → zalogowanie na nowe konto → skrzynka; wymaga `DANACO_NEXUS_1_E2E_PASSWORD`; zaczyna od czystej przeglądarki (`clearState: com.android.chrome`) | zespół (git) | tak |
| `list-and-reader.yaml` | lista wiadomości i czytnik | zespół (git) | tak |
| `dispatch.yaml` | wysyłka z cofnięciem | zespół (git) | tak |
| `search-and-selection.yaml` | wyszukiwanie i zaznaczanie wielu wiadomości | zespół (git) | tak |
| `folders-and-dispatch.yaml` | zarządzanie folderami, pomoc składni wyszukiwania, wysyłka o wybranej godzinie | zespół (git) | tak |
| `settings.yaml` | ustawienia i motywy | zespół (git) | tak |
| `offline.yaml` | praca bez połączenia | zespół (git) | tak |
| `settings-accounts.yaml` | ustawienia konta Wysyłanie i Kalendarz, zgłoszenie phishingu z czytnika | zespół (git) | tak |
| `mail-phone.yaml` | okno wiadomości z opcjami, źródło wiadomości w czytniku, pasek braku połączenia w modułach | zespół (git) | tak |
| `modules.yaml`, `calendar-and-tasks.yaml`, `contacts-and-notes.yaml` | zakładki i pełne moduły: widoki kalendarza i zadań, karta kontaktu, grupy, import i eksport, notatki z folderami, etykietami i przypięciem | zespół (git) | tak |
| `assistant.yaml`, `assistant-tasks.yaml` | asystent Nexus: zadania wiadomości, skrzynki, kalendarza i zmiany tekstu; propozycje wymagają stuknięcia | zespół (git) | tak |
| `new-features.yaml` | reguły, odpowiedź automatyczna, kategorie, odkładanie, zakładka „Wszystkie skrzynki” | zespół (git) | tak |
| `encryption.yaml` | szyfrowanie na telefonie: klucz OpenPGP w ustawieniach, potwierdzenie kopii, wiadomość zaszyfrowana do siebie, odszyfrowanie na urządzeniu | zespół (git) | tak |
| `latency.yaml`, `scripts/second-client-change.js`, `scripts/change-latency.js` | pomiar „zmiana w drugim kliencie < 2 s”: wiadomość utworzona przez JMAP tokenami konta (`DANACO_NEXUS_1_E2E_TOKENS`, odświeżenie w Home) ma się pojawić na liście telefonu; wynik `latency-ms` w dzienniku Maestro, przekroczenie 2000 ms kończy przepływ błędem | zespół (git) | tak |

## Sprzątanie

Scenariusz usuwa się razem z funkcją, którą sprawdza. Wyniki uruchomień nie trafiają do repozytorium.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
