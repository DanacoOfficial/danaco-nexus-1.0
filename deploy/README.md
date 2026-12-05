<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
# deploy — wdrożenie Danaco Nexus 1.0

## Cel
Opis, jak z commita tego repozytorium powstaje wydanie każdego elementu produktu i jakie pliki wdrożeniowe leżą
w repozytorium. Pliki zależne od konkretnego serwera (jednostki systemd, strony serwera HTTP, instalatory hosta)
nie należą do repozytorium; zasoby hosta wskazują zmienne środowiska z pliku `.env.example` w korzeniu.

## Przepis wydań
Plik `release.conf` to adapter wdrożenia na serwer Danaco: program `danaco-release` czyta z niego elementy,
ścieżki kopiowane do wydania, skrypty budowy, jednostki do restartu i adresy kontroli stanu. To jedyny plik
repozytorium z nazwami jednostek i grupą projektu serwera Danaco; reszta repozytorium jest niezależna od serwera.
Plik jest czytany, nie wykonywany (wiersze `KLUCZ=wartość`).

| Element | Zawartość wydania | Budowa |
|---|---|---|
| `nexus` | `services/nexus-api`, zbudowany `apps/nexus-web`, `contracts` | `deploy/steps/build-nexus` |
| `nexus-home` | `services/nexus-home`, `apps/nexus-home-web`, `contracts`, `deploy/nexus-home` | kopia ścieżek (`PATHS_nexus-home`) |
| `nexus-accounts` | `services/nexus-home` (pakiet `nexus_accounts`), `contracts` | kopia ścieżek |
| `nexus-mail` | stos Compose `deploy/nexus-mail` i źródła składników Nexus Mail | kopia ścieżek |
| `nexus-one` | stos `deploy/nexus-one`, `services/nexus-one-sync`, `services/nexus-one-update-server` | kopia ścieżek |

## Skrypty kroków
| Plik | Wywołanie | Rola |
|---|---|---|
| `deploy/steps/build-nexus` | `<skrypt> ŹRÓDŁO WYJŚCIE` | `npm ci` i budowa klienta webowego, skład wydania elementu `nexus` |

## Katalogi wdrożeniowe składników
| Katalog | Zawartość |
|---|---|
| `deploy/nexus/` | skrypty wydań aplikacji Nexus, budowa APK, SEO, wzorzec strony głównej |
| `deploy/nexus-home/` | polecenia administracyjne Nexus Home, dokumenty, role bazy |
| `deploy/nexus-mail/`, `deploy/nexus-mail-server/` | stos Compose, obrazy, konfiguracja Stalwart i skrypty wydań poczty |
| `deploy/nexus-one/` | stos serwera synchronizacji i aktualizacji, publikacja pakietów przeglądarki, monitoring |
| `deploy/server-release/` | skrypty wydań wersjonowanych z punktami przywracania (dotychczasowy system wydań hosta) |

## Zmienne środowiska
Zasoby hosta (katalog projektu, sekrety, programy, usługi, pamięć podręczna) wskazuje `.env.example` w korzeniu;
zmienne poszczególnych składników opisują ich pliki `.env.example` i `README.md`.
