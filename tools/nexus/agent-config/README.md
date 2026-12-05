<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           tools/nexus/agent-config/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# tools/nexus/agent-config — konfiguracja Code CLI agenta Nexusa

Katalog zawiera pliki, którymi runner agenta (`services/nexus-api/nexus/agent/runner.py`, funkcja `build_command`) konfiguruje proces Code CLI: plik `--settings` profilu, zmienne procesu i hook zgody na polecenia Bash. Krok `deploy/steps/build-nexus` kopiuje katalog do wydania (`tools/nexus/agent-config` w katalogu wydania). Wykonanie rollback wydania przywraca więc również konfigurację CLI.

## Cel

Konfiguracja Code CLI agenta Nexusa dla dwóch profili: `chat` (rozmowa, Research, Strony) i `code` (sesja Kod).

## Kto korzysta

Runner agenta usługi `services/nexus-api`, kontrola `services/nexus-api/nexus/checks/configuration_cli.py` i test `services/nexus-api/tests/test_configuration_cli.py`; administrator przy zmianie konfiguracji CLI.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `nexus-chat.settings.json` | plik `--settings` profilu `chat`, tryb uprawnień `dontAsk` | zespół (git) | tak |
| `nexus-code.settings.json` | plik `--settings` profilu `code`, tryb uprawnień `acceptEdits` i hook zgody Bash | zespół (git) | tak |
| `nexus-chat.variables.txt`, `nexus-code.variables.txt` | zmienne procesu CLI bez sekretów, jedna `NAZWA=wartość` w wierszu; wartości `<…>` ustawia runner | zespół (git) | tak |
| `hooks/consent_bash.py` | hook `PreToolUse` profilu `code`: zgoda na polecenie Bash albo odmowa z powodem | zespół (git) | tak |

## Pliki przebiegu

Runner zapisuje w katalogu przebiegu (`<katalog zadania>/work/cli-<przebieg>/`, widocznym w piaskownicy):

| Plik przebiegu | Flaga | Treść |
|---|---|---|
| `instrukcja.txt` | `--system-prompt-file` i `--system-prompt-snapshot off` | nad znacznikiem `__SYSTEM_PROMPT_DYNAMIC_BOUNDARY__`: rdzeń instrukcji, zasady serwera z instrukcją właściciela, biblioteki materiałów; pod znacznikiem: część zależna od konta |
| `tryb.txt` | `--append-system-prompt-file` | fragment trybu (`services/nexus-api/nexus/agent/modes/<tryb>.md`) |
| `podagent.txt` | `--append-subagent-system-prompt-file` | zasady serwera z instrukcją właściciela, biblioteki materiałów |
| `<katalog hooków>/dziedziny-podagenta.json` | hook `SubagentStart` w `ustawienia.json` | drzewo dziedzin programów jako kontekst podagenta |
| `agenci.json` | `--agents` | definicja podagenta `pomocnik` |
| `ustawienia.json` | `--settings` | `nexus-<profil>.settings.json` ze ścieżką katalogu wydania w poleceniach hooków |

Zasady serwera z instrukcją właściciela wskazuje zmienna `DANACO_NEXUS_1_CLAUDE_RULES_SERVER`, katalog reguł właściciela zmienna `DANACO_NEXUS_1_RULES_DIR`, a katalog dziedzin programów zmienna `DANACO_NEXUS_1_PROGRAMS_DIR`. Runner składa instrukcję przy każdym żądaniu: zmiana tych plików obowiązuje od następnej tury rozmowy bez nowego wydania. Dziennik procesu roboczego zapisuje przy każdym przebiegu skróty SHA-256 i rozmiary części instrukcji.

## Zmiana konfiguracji

1. Zmiana pliku `nexus-<profil>.settings.json` albo `nexus-<profil>.variables.txt` w tym katalogu.
2. Test: `cd services/nexus-api && .venv/bin/python -m pytest tests/test_configuration_cli.py tests/test_agents.py` — kod 0 oznacza, że runner podaje wszystkie flagi i pliki.
3. Wydanie: staging, próby, production.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
