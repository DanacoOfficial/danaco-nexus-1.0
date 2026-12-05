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
# tools/nexus/agent-config — konfiguracja Claude Code CLI agenta Nexusa

Wszystko, co wiąże agenta Nexusa, trafia do CLI mechanizmami CLI: flagami runnera
(`services/nexus-api/nexus/agent/runner.py`, `build_command`), plikiem `--settings`, hookami, plikami
instrukcji i zmiennymi procesu. Ten katalog jest częścią wydania (`wersje/<znacznik>/tools/nexus/agent-config`)
— cofnięcie wydania cofa też konfigurację CLI. Instalacja sesji roboczych właściciela
(`<katalog usług Code CLI>`, `~/.claude` kont) nie ma tu nic do rzeczy i odwrotnie.

## Cel

Konfiguracja Claude Code CLI agenta Nexusa: pliki ustawień, zmienne procesu, hooki i kontrola zgodności z wtyczką konfiguracji; wszystko trafia do wydania razem z kodem.

## Kto korzysta

Zespół Nexusa i runner agenta (`services/nexus-api/nexus/agent/runner.py`); administrator przy zmianie konfiguracji CLI.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `generate.sh` | generator wtyczki `claude-code-konfiguracja` → `naloz.py` → walidator (z `claude doctor`) → `check.py` | zespół (git) | tak |
| `database/` | surowe wyjście generatora: `nexus-<profil>.settings.json`, `.flags.txt`, `.variables.txt` | zespół (git) | tak |
| `overlays/<profil>.json` | odstępstwa Nexusa od generatora, każde z uzasadnieniem (`uzasadnienia`); dowiązania do `<konfiguracja Code CLI hosta>` (GitHub `DanacoGroup/danaco-code-cli-config`) | zespół (git) | tak |
| `naloz.py` | nakłada odstępstwa: wynik `nexus-<profil>.settings.json` i `nexus-<profil>.variables.txt` | zespół (git) | tak |
| `nexus-chat.settings.json` | `--settings` rozmowy, Research i Stron (`dontAsk`) | zespół (git) | tak |
| `nexus-code.settings.json` | `--settings` sesji Kod (`acceptEdits`, hook zgody Bash) | zespół (git) | tak |
| `nexus-<profil>.variables.txt` | zmienne procesu CLI (bez sekretów); wartości `<…>` ustawia runner | zespół (git) | tak |
| `hooks/consent_bash.py` | hook `PreToolUse` sesji Kod: zgoda na polecenie Bash albo odmowa z powodem | zespół (git) | tak |
| `check.py`, `check/` | lista kontrolna wtyczki (28 pozycji pod nazwami, profil `usluga`) na prawdziwym poleceniu i środowisku runnera | zespół (git) | tak |

## Co dostaje agent przed pierwszą wiadomością

Runner w katalogu zadania (`<praca>/work/cli-<przebieg>/`, widocznym w piaskownicy) zapisuje:

| Plik przebiegu | Flaga | Treść |
|---|---|---|
| `instrukcja.txt` | `--system-prompt-file` + `--system-prompt-snapshot off` | nad `__SYSTEM_PROMPT_DYNAMIC_BOUNDARY__`: rdzeń instrukcji, zasady serwera z instrukcją właściciela, biblioteki materiałów (bez wykazu programów); pod znacznikiem: część zależna od konta |
| `tryb.txt` | `--append-system-prompt-file` | fragment trybu (`agent/modes/<tryb>.md`) |
| `podagent.txt` | `--append-subagent-system-prompt-file` | zasady serwera z instrukcją właściciela, biblioteki materiałów |
| `<katalog hooków>/dziedziny-podagenta.json` | hook `SubagentStart` w `ustawienia.json` | drzewo dziedzin programów jako dodatkowy kontekst podagenta (agent główny dostaje je w instrukcji serwera MCP `nexus`) |
| `agenci.json` | `--agents` | podagent `pomocnik` |
| `ustawienia.json` | `--settings` | `nexus-<profil>.settings.json` ze ścieżką tego katalogu w hookach |

Źródła treści: zasady serwera z instrukcją właściciela — `nexus.md w katalogu zasad serwera`
(`DANACO_NEXUS_1_CLAUDE_RULES_SERVER`; składa go środowisko z sekcji `nexus` pliku
`serwer.md` i `CLAUDE-nexus.md` z katalogu `DANACO_NEXUS_1_RULES_DIR`, który edytuje właściciel —
opis: `OPIS.md` w tym katalogu), dziedziny programów z katalogu `DANACO_NEXUS_1_PROGRAMS_DIR` (przy każdym
przebiegu; wykaz programów dziedziny daje narzędzie `server_programs`, opis programu `program_instrukcja`). Instrukcja powstaje przy każdym żądaniu, więc zmiana któregoś pliku dociera do trwających
rozmów od następnej tury, bez wydania. Dziennik procesu roboczego zapisuje przy każdym przebiegu
skróty SHA-256 i rozmiary części (`Instrukcja przebiegu (…): rdzen=…, zasady=…, katalog=…, stala=…`).
Podagenci dostają zasady flagą `--append-subagent-system-prompt-file` (deterministycznie, bez hooka
i bez montowania katalogu zasad w piaskownicy) — wariant dopuszczony w
dokumencie zasad serwera, rozdz. 7, pkt 2.

## Zmiana konfiguracji

1. Zmieniasz nakładkę (`overlays/<profil>.json`) albo parametry generatora w `generate.sh`.
2. `tools/nexus/agent-config/generate.sh` (`CLAUDE_BIN=<binarka usług>` dokłada `claude doctor`) — wynik musi
   przejść walidator i listę kontrolną 28/28 (`check/`).
3. `services/nexus-api/tests/test_configuration_cli.py` sprawdza, że runner podaje wszystkie flagi i pliki.
4. Wydanie: staging, próby, production.

## Sprzątanie

Dokument aktualizuje się razem ze zmianą w katalogu; nieaktualny fragment poprawia się albo usuwa w tym samym commicie. Plików roboczych i kopii tu się nie zostawia.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
