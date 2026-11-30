<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
# deploy/claude — konfiguracja Claude Code CLI agenta Nexusa

Wszystko, co wiąże agenta Nexusa, trafia do CLI mechanizmami CLI: flagami runnera
(`backend/nexus/agent/runner.py`, `build_command`), plikiem `--settings`, hookami, plikami
instrukcji i zmiennymi procesu. Ten katalog jest częścią wydania (`wersje/<znacznik>/deploy/claude`)
— cofnięcie wydania cofa też konfigurację CLI. Instalacja sesji roboczych właściciela
(`/danaco-nexus/danaco-services/claude-code`, `~/.claude` kont) nie ma tu nic do rzeczy i odwrotnie.

## Cel

Konfiguracja Claude Code CLI agenta Nexusa: pliki ustawień, zmienne procesu, hooki i kontrola zgodności z wtyczką konfiguracji; wszystko trafia do wydania razem z kodem.

## Kto korzysta

Zespół Nexusa i runner agenta (`backend/nexus/agent/runner.py`); administrator przy zmianie konfiguracji CLI.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `generuj.sh` | generator wtyczki `claude-code-konfiguracja` → `naloz.py` → walidator (z `claude doctor`) → `kontrola.py` | zespół (git) | tak |
| `baza/` | surowe wyjście generatora: `nexus-<profil>.settings.json`, `.flagi.txt`, `.zmienne.txt` | zespół (git) | tak |
| `nakladki/<profil>.json` | odstępstwa Nexusa od generatora, każde z uzasadnieniem (`uzasadnienia`); dowiązania do `/danaco-nexus/danaco-config/danaco-code-cli-config/templates/<profil>.json` (GitHub `DanacoGroup/danaco-code-cli-config`) | zespół (git) | tak |
| `naloz.py` | nakłada odstępstwa: wynik `nexus-<profil>.settings.json` i `nexus-<profil>.zmienne.txt` | zespół (git) | tak |
| `nexus-czat.settings.json` | `--settings` rozmowy, Research i Stron (`dontAsk`) | zespół (git) | tak |
| `nexus-kod.settings.json` | `--settings` sesji Kod (`acceptEdits`, hook zgody Bash) | zespół (git) | tak |
| `nexus-<profil>.zmienne.txt` | zmienne procesu CLI (bez sekretów); wartości `<…>` ustawia runner | zespół (git) | tak |
| `hooki/zgoda_bash.py` | hook `PreToolUse` sesji Kod: zgoda na polecenie Bash albo odmowa z powodem | zespół (git) | tak |
| `kontrola.py`, `kontrola/` | lista kontrolna wtyczki (28 pozycji pod nazwami, profil `usluga`) na prawdziwym poleceniu i środowisku runnera | zespół (git) | tak |

## Co dostaje agent przed pierwszą wiadomością

Runner w katalogu zadania (`<praca>/work/cli-<przebieg>/`, widocznym w piaskownicy) zapisuje:

| Plik przebiegu | Flaga | Treść |
|---|---|---|
| `instrukcja.txt` | `--system-prompt-file` + `--system-prompt-snapshot off` | nad `__SYSTEM_PROMPT_DYNAMIC_BOUNDARY__`: rdzeń instrukcji, zasady serwera z instrukcją właściciela, biblioteki materiałów (bez wykazu programów); pod znacznikiem: część zależna od konta |
| `tryb.txt` | `--append-system-prompt-file` | fragment trybu (`agent/tryby/<tryb>.md`) |
| `podagent.txt` | `--append-subagent-system-prompt-file` | zasady serwera z instrukcją właściciela, biblioteki materiałów |
| `<katalog hooków>/dziedziny-podagenta.json` | hook `SubagentStart` w `ustawienia.json` | drzewo dziedzin programów jako dodatkowy kontekst podagenta (agent główny dostaje je w instrukcji serwera MCP `nexus`) |
| `agenci.json` | `--agents` | podagent `pomocnik` |
| `ustawienia.json` | `--settings` | `nexus-<profil>.settings.json` ze ścieżką tego katalogu w hookach |

Źródła treści: zasady serwera z instrukcją właściciela — `/etc/danaco/zasady/nexus.md`
(`NEXUS_CLAUDE_ZASADY_SERWERA`; składa go `danaco-zasady.service` z sekcji `nexus` pliku
`/etc/danaco/zasady/serwer.md` i z `/etc/danaco/zasady/CLAUDE-nexus.md`, który edytuje właściciel —
opis: `/etc/danaco/zasady/OPIS.md`), dziedziny programów z katalogu `/danaco-nexus/danaco-programs` (przy każdym
przebiegu; wykaz programów dziedziny daje narzędzie `server_programs`, opis programu `program_instrukcja`). Instrukcja powstaje przy każdym żądaniu, więc zmiana któregoś pliku dociera do trwających
rozmów od następnej tury, bez wydania. Dziennik procesu roboczego zapisuje przy każdym przebiegu
skróty SHA-256 i rozmiary części (`Instrukcja przebiegu (…): rdzen=…, zasady=…, katalog=…, stala=…`).
Podagenci dostają zasady flagą `--append-subagent-system-prompt-file` (deterministycznie, bez hooka
i bez montowania `/etc/danaco/zasady` w piaskownicy) — wariant dopuszczony w
`/danaco-nexus/danaco-cloud/admin/zasady-i-sesje.md`, rozdz. 7, pkt 2.

## Zmiana konfiguracji

1. Zmieniasz nakładkę (`nakladki/<profil>.json`) albo parametry generatora w `generuj.sh`.
2. `deploy/claude/generuj.sh` (`CLAUDE_BIN=<binarka usług>` dokłada `claude doctor`) — wynik musi
   przejść walidator i listę kontrolną 28/28 (`kontrola/`).
3. `backend/tests/test_konfiguracja_cli.py` sprawdza, że runner podaje wszystkie flagi i pliki.
4. Wydanie: staging, próby, production.

## Sprzątanie

Dokument aktualizuje się razem ze zmianą w katalogu; nieaktualny fragment poprawia się albo usuwa w tym samym commicie. Plików roboczych i kopii tu się nie zostawia.
