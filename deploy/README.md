<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           deploy/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# deploy — przepis wydań Danaco Nexus 1.0

## Cel
Opis, jak z commita tego repozytorium powstaje wydanie każdego elementu produktu. Wydania prowadzi wspólny program
serwera `danaco-release`; każde wydanie jest niezmienne, etapy tylko wskazują wydanie, promocja na produkcję nie
przebudowuje kodu, a cofnięcie przestawia wskaźnik. Pliki zależne od konkretnego serwera (jednostki systemowe, strony
serwera HTTP, instalatory hosta) nie należą do repozytorium; zasoby hosta wskazują zmienne środowiska z pliku
`.env.example` w korzeniu.

## Elementy
Lista elementów jest w kluczu `ELEMENTS` pliku `release.conf`. Nazwy elementów mają postać `[a-z0-9]+` (wymaga ich `danaco-release`; są też nazwami katalogów `releases/<element>` i `environments/<etap>/<element>` oraz członami kluczy `PATHS_<element>`, `UNITS_<element>_<etap>`).

| Element | Zawartość wydania | Jak powstaje |
|---|---|---|
| `nexus` | `services/nexus-api` ze środowiskiem Pythona, zbudowany `apps/nexus-web`, `contracts`, `deploy/steps/activate-nexus`, `deploy/nexus-cli.sh` (źródło `tools/nexus/nexus-cli.sh`), `deploy/chmura/occ.sh` (źródło `tools/nexus/nextcloud/occ.sh`) | `deploy/steps/build-nexus`; przed restartem etapu migracja schematu bazy (`deploy/steps/activate-nexus`) |
| `home` | `services/nexus-home` z przenośnym `.venv`, `apps/nexus-home-web`, `contracts`, `tools/nexus-home`, `deploy/nexus-home-cli.sh`, `deploy/steps/activate-home` | `deploy/steps/build-home`; przed restartem etapu migracja schematu bazy (`deploy/steps/activate-home`) |
| `accounts` | jak `home` (pakiet `nexus_accounts` usługi `services/nexus-home`) | `deploy/steps/build-home` |
| `mail` | stos Compose: `deploy/stack.sh`, `deploy/secrets-permissions.sh`, `deploy/compose/`, `deploy/scripts/`, `deploy/images.env` i `deploy/images.id` (siedem obrazów `nexus-mail/<nazwa>:<znacznik>`) | `deploy/steps/build-mail` buduje obrazy z korzenia źródła |
| `one` | stos Compose: `deploy/stack.sh`, `deploy/compose.yaml`, `deploy/images.env` i `deploy/images.id` (obrazy `nexus-account-api` i `nexus-update-server`) | `deploy/steps/build-one` |

## Skrypty kroków
| Plik | Wywołanie | Rola |
|---|---|---|
| `deploy/steps/build-nexus` | `<skrypt> SOURCE OUTPUT` | `npm ci` i budowa klienta webowego, środowisko Pythona usługi (`uv sync --frozen --no-dev`), skład wydania elementu `nexus`; wymaga `UV_PYTHON_INSTALL_DIR` ze wspólnym katalogiem interpreterów i kończy się kodem 1, gdy interpreter `.venv` jest niedostępny dla konta usługi |
| `deploy/steps/build-home` | `<skrypt> SOURCE OUTPUT` (z `DANACO_ELEMENT`) | kopia usługi `services/nexus-home`, przenośne `.venv` (`uv venv --relocatable`, `uv sync --frozen --no-dev --no-editable`), przepisanie shebangów `.venv/bin`; wymaga `UV_PYTHON_INSTALL_DIR` ze wspólnym katalogiem interpreterów |
| `deploy/steps/activate-home` | `<skrypt> STAGE RELEASE_DIR` | migracja schematu bazy etapu home (`nexus-home-cli schemat --migruj`) przed restartem jednostek |
| `deploy/steps/build-one` | `<skrypt> SOURCE OUTPUT` | dwa obrazy Docker i stos Compose elementu one; stack.sh czyta `DANACO_NEXUS_1_PROJECT_DIR`, `DANACO_NEXUS_1_SECRETS_DIR` i `DANACO_NEXUS_1_STACK_SETTINGS_DIR` (jawne ustawienia etapu z konfiguracji serwera) |
| `deploy/steps/build-mail` | `<skrypt> SOURCE OUTPUT` | siedem obrazów Docker i stos Compose elementu mail; stack.sh czyta `DANACO_NEXUS_1_STACK_SETTINGS_DIR` |
| `deploy/steps/activate-nexus` | `<skrypt> STAGE RELEASE_DIR` | migracja schematu bazy etapu do rewizji kodu wydania, przed restartem jednostek; dane bazy z pliku `DANACO_NEXUS_1_STAGE_ENV_FILE` albo ze środowiska |

## Aktywacja elementu nexus (`deploy/steps/activate-nexus`)
`danaco-release` uruchamia `activate-nexus ETAP KATALOG_WYDANIA` jako root przed restartem jednostek etapu. Skrypt migruje schemat bazy etapu
(`nexus.cli schemat --migruj`). Środowisko bazy czyta tak jak jednostki etapu (`EnvironmentFile`), bez wykonywania treści plików
i tylko klucze `DANACO_NEXUS_1_*`; wartości nie są wypisywane.

| Zmienna | Znaczenie |
|---|---|
| `DANACO_NEXUS_1_SECRETS_DIR` | korzeń sekretów; skrypt czyta `<korzeń>/nexus/<etap>/nexus.env` i `<korzeń>/nexus/<etap>/<etap>.env` |
| `DANACO_NEXUS_1_STAGE_ENV_FILE` | jeden plik środowiska zamiast katalogu sekretów (gdy `DANACO_NEXUS_1_SECRETS_DIR` nie jest ustawiona) |
| `DANACO_NEXUS_1_SERVICE_USER` | konto usługi, na którym działa migracja, gdy skrypt ma uprawnienia roota; baza łączy się przez gniazdo unix z uwierzytelnieniem peer, więc root nie jest tam rozpoznawany |
| `DANACO_NEXUS_1_ACTIVATE_DRY` | `1`: tylko odczyt rewizji bazy (`schemat --stan`), bez zmian |

Wartości tych zmiennych pochodzą z konfiguracji serwera (środowisko procesu `danaco-release`), nie z repozytorium.

## Plik release.conf
`release.conf` to adapter wdrożenia na serwer Danaco: program `danaco-release` czyta z niego elementy, ścieżki
kopiowane do wydania, skrypty budowy i aktywacji, jednostki do restartu i adresy kontroli stanu. To jedyny plik
repozytorium z nazwami jednostek i grupą projektu serwera Danaco. Plik jest czytany, nie wykonywany (wiersze
`KLUCZ=wartość`).

| Klucz | Znaczenie |
|---|---|
| `PROJECT_GROUP` | grupa plików wydań |
| `ELEMENTS` | elementy projektu |
| `PATHS_<element>` | ścieżki commita kopiowane do wydania, gdy element nie ma skryptu budowy |
| `BUILD_<element>` | skrypt budowy |
| `ACTIVATE_<element>` | skrypt aktywacji przed restartem |
| `UNITS_<element>_<etap>` | jednostki do restartu na etapie |
| `HEALTH_<element>_<etap>` | adres kontroli stanu po restarcie |
| `READERS_<element>` | konta z odczytem wydania przez ACL; `home`: `caddy` (serwer HTTP podaje stronę `apps/nexus-home-web` wprost z wydania, bez tego odpowiada 403) |

## Zmienne środowiska
Zasoby hosta (katalog projektu, sekrety, programy, usługi, pamięć podręczna) wskazuje `.env.example` w korzeniu;
zmienne poszczególnych składników opisują ich pliki `.env.example` i `README.md`.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
