<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/runbooks/nexus/isolation-tools.md -->
<!-- Responsibility:   Documents isolation-tools.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# Izolacja narzędzi agenta

## Cel

Opis izolacji plikowej programów uruchamianych przez narzędzia agenta (`bwrap`): co jest domyślne, jak narzędzie
zachowuje się bez działającego `bwrap`, jak sprawdzić stan i co potwierdzić na stagingu przed production
(izolacja jest włączona domyślnie, a jej działanie potwierdza się na stagingu przed
production). Warstwy zabezpieczeń narzędzi w całości opisuje sekcja „Zabezpieczenia wykonania narzędzi”
[Architektury docelowej](../../architecture/nexus/architecture/architecture-target.md#11-zabezpieczenia-wykonania-narzędzi).

## Kto korzysta

Administrator serwera i zespół Nexusa przy wydaniu na staging.

## Zasada działania

1. Ustawienie `DANACO_NEXUS_1_TOOLS_ISOLATION` ma domyślnie wartość `wlaczona`. Każdy program zewnętrzny uruchamiany przez
   `ToolContext.run_command` (`services/nexus-api/nexus/tools/base.py`) idzie przez `prlimit` (limity zasobów) i przez `bwrap`.
2. W piaskownicy program widzi łańcuch narzędzi i `/usr` tylko do odczytu, katalog roboczy przebiegu do zapisu oraz
   istniejące pliki i katalogi z argumentów tylko do odczytu; sieci hosta nie widzi, dopóki `DANACO_NEXUS_1_TOOLS_NETWORK`
   nie ma wartości `1`.
3. Gdy `bwrap` nie działa (brak programu albo brak przestrzeni nazw użytkownika), narzędzie nie uruchamia programu
   i kończy się błędem: „Narzędzie nie zostało uruchomione: izolacja programów jest włączona, a piaskownica (bwrap)
   nie działa na tym serwerze”. Izolacja nie wyłącza się po cichu.
4. Wyłączenie izolacji jest świadomą zmianą ustawienia (`DANACO_NEXUS_1_TOOLS_ISOLATION=wylaczona`), a nie skutkiem awarii;
   kontrola `izolacja narzędzi` pokazuje ją wtedy jako ostrzeżenie.

## Kontrola w diagnostyce

Kontrola `izolacja narzędzi` (`services/nexus-api/nexus/checks/isolation_tools.py`) należy do kontroli ciężkich: uruchamia
`bwrap` z procesem próbnym, więc wykonuje ją zwykły `nexus-cli doctor`, a nie kontrola cykliczna z timera.

| Wynik | Znaczenie |
|---|---|
| poprawny | `bwrap` działa, programy narzędzi pracują w piaskownicy |
| błąd | izolacja włączona, a `bwrap` nie działa: narzędzia uruchamiające programy odmawiają pracy |
| ostrzeżenie | izolacja wyłączona ustawieniem |

## Potwierdzenie na stagingu przed production

Przed wydaniem na production trzeba na stagingu uruchomić każde narzędzie z poniższej listy z włączoną izolacją
i potwierdzić, że wynik jest poprawny. Lista wynika z wywołań `run_command` w kodzie; każdy program widzi tylko
pliki z argumentów, więc sprawdzenie wykrywa program, który potrzebuje czegoś spoza nich (bibliotek, modeli,
katalogu profilu, sieci).

| Narzędzie (moduł) | Program | Co potwierdzić |
|---|---|---|
| analiza plików (`tools/files.py`) | `ffprobe` | odczyt metadanych nagrania i obrazu |
| tekst dokumentu (`tools/files.py`) | `java` z Apache Tika (gdy brak usługi Tika) | wyciągnięcie tekstu z pliku PDF i dokumentu biurowego |
| konwersja dokumentów (`tools/common.py`, `libreoffice_convert`) | `soffice` | konwersja dokumentu biurowego do PDF; profil w katalogu roboczym |
| grafika wektorowa (`tools/office.py`, `tools/icons.py`) | `inkscape` | eksport SVG do PDF i PNG |
| obrazy (`tools/images.py`) | `magick`, `unpaper` | edycja obrazu, oczyszczanie skanu |
| powiększanie (`tools/images.py`) | Real-ESRGAN | powiększenie zdjęcia; modele widoczne w piaskownicy |
| usuwanie tła (`tools/images.py`) | `rembg` | wycięcie obiektu; model widoczny w piaskownicy |
| transkrypcja (`tools/speech.py`) | środowisko `faster-whisper` | transkrypcja nagrania; katalog modelu widoczny w piaskownicy |
| tłumaczenie dokumentów (`tools/translator.py`, `creative/translation.py`) | Claude Code CLI przez miejsce funkcji | silnik potrzebuje sieci i katalogu profilu; przy `DANACO_NEXUS_1_TOOLS_NETWORK=0` tłumaczenie może nie działać |
| programy serwera (`tools/programs.py`, `run_program`) | programy z katalogu programów serwera | wywołanie ma własną piaskownicę i nie jest owijane drugi raz; potwierdzić, że wynik jest taki jak przed zmianą domyślnej wartości |

Wynik z 15.11.2026 (staging, wydanie `nr-27`, `DANACO_NEXUS_1_TOOLS_ISOLATION=wlaczona`, sieć narzędzi wyłączona): proces
przejściowy `systemd-run` na koncie `danaco-nexus-agent` z plikami środowiska stagingu wywołał `ToolContext.run_command`
w katalogu roboczym przebiegu; kontrola `izolacja narzędzi` w `nexus-cli doctor` — „programy narzędzi działają
w piaskownicy bwrap (/usr/bin/bwrap)”.

| Program | Wynik 15.11.2026 |
|---|---|
| `ffmpeg`, `ffprobe` | przejście — nagranie 1 s wygenerowane, metadane odczytane (kod 0) |
| `magick`, `unpaper` | przejście — obraz PGM 8 bit utworzony i oczyszczony (kod 0) |
| `inkscape` | przejście — eksport SVG do PNG (kod 0) |
| `soffice` | przejście — konwersja dokumentu tekstowego do PDF z profilem w katalogu roboczym (kod 0) |
| `java` z Tika, Real-ESRGAN, `rembg`, `faster-whisper`, programy serwera | do potwierdzenia przy wydaniu na staging (wymagają plików wejściowych narzędzi i modeli) |
| tłumaczenie dokumentów przez Code CLI | do potwierdzenia po przywróceniu prawa wykonania programu Code CLI etapu dla konta usługi |

Wynik sprawdzenia (przejście albo przyczyna odmowy) zapisuje się w dzienniku wydania. Program, który w piaskownicy
nie działa, wymaga decyzji: dopuszczenia dodatkowych ścieżek albo sieci dla tego narzędzia w kodzie. Ogólne
wyłączenie izolacji na production nie jest rozwiązaniem tej listy.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `isolation-tools.md` | ten opis | zespół (git) | tak |

## Sprzątanie

Dokument aktualizuje się razem ze zmianami w `services/nexus-api/nexus/tools/base.py`, `services/nexus-api/nexus/agent/sandbox.py`
i w kontroli `services/nexus-api/nexus/checks/isolation_tools.py`. Po potwierdzeniu na stagingu lista programów zostaje
jako lista kontrolna przy kolejnych wydaniach.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
