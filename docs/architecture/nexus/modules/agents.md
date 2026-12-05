<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/architecture/nexus/modules/agents.md -->
<!-- Responsibility:   Documents agents.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# Moduł agenci: wiele sesji, podagenci, tryby rozmów, moduł Kod

Zakres: proces roboczy wykonujący kilka zadań naraz, orkiestracja
podagentów Claude Code widoczna w czacie, tryby rozmów (`chat`, `research`, `code`,
`strona`), powiadomienie o zakończeniu zadania, moduł **Kod** (projekty i sesje
programistyczne) oraz moduł **Agenci** (podgląd wszystkich sesji).

## Spis treści

1. [Wiele sesji równolegle](#wiele-sesji-równolegle)
2. [Podagenci](#podagenci)
3. [Tryby rozmów](#tryby-rozmów)
4. [Moduł Kod](#moduł-kod)
5. [Moduł Agenci](#moduł-agenci)
6. [Ustawienia](#ustawienia)
7. [Bezpieczeństwo i ryzyko](#bezpieczeństwo-i-ryzyko)
8. [Testy](#testy)

## Wiele sesji równolegle

| Element | Działanie |
|---|---|
| `worker_concurrency` | domyślnie **24** zadania naraz w jednym procesie roboczym; na serwerze wartość ustawia `nexus.env` według liczby kont Claude w puli etapu |
| Kolejność w rozmowie | bez zmian: kolejne wiadomości jednej rozmowy czekają na zakończenie poprzedniej |
| Anulowanie | bez zmian: `POST /api/runs/{id}/cancel` kończy całą grupę procesów CLI (z serwerem MCP i podagentami) |
| Zatrzymanie procesu | po `SIGTERM` bieżące zadania mają `worker_stop_grace_s` (90 s) na zakończenie, potem są przerywane ze statusem „przerwane (restart procesu roboczego)” – mieści się w `TimeoutStopSec=120` |
| Odzyskiwanie | co 60 s (nie tylko przy starcie) zadania bez sygnału życia od 3 min są oznaczane jako przerwane – nie blokują już rozmowy |
| SQLite | kolejka działa też na SQLite (testy, rozwój) – bez `FOR UPDATE SKIP LOCKED` |

Każde zadanie to osobny proces `claude -p` z własnym serwerem MCP. Każde równoległe
zadanie to osobna sesja konta Claude, a każda może uruchomić podagentów – limit
5-godzinny i tygodniowy konta wyczerpuje się szybciej. Ograniczenia ryzyka:

- runner zapisuje stan limitów ze zdarzeń `rate_limit_event` CLI (ustawienie
  `claude.limity` w tabeli `settings`) i przy wykorzystaniu ≥ 90% dodaje w czacie
  ostrzeżenie; moduł Agenci pokazuje paski wykorzystania,
- instrukcja systemowa każe zlecać podagentom tylko zadania dzielące się na niezależne
  części i ogranicza ich liczbę naraz (`agenci_max_podagentow`),
- `DANACO_NEXUS_1_CLAUDE_SUBAGENT_MODEL=claude-sonnet-5` przenosi pracę podagentów na tańszy model,
- `DANACO_NEXUS_1_WORKER_CONCURRENCY` można w każdej chwili zmniejszyć (restart procesu roboczego).

## Podagenci

Claude Code CLI 2.1.270 (sprawdzone na serwerze):

- `--tools "ToolSearch,Agent,WebSearch,WebFetch"` ogranicza **wbudowane** narzędzia całej
  sesji – podagenci dziedziczą ten zestaw (próba: podagent `general-purpose` nie miał
  dostępu do Bash), a MCP ogranicza `--strict-mcp-config` do serwera Nexusa,
- `--agents` definiuje podagenta `pomocnik` z jawną listą narzędzi (narzędzia Nexusa,
  ToolSearch, sieć; w trybie `code` także narzędzia programistyczne) – bez narzędzia Agent,
  więc nie zleca pracy dalej,
- `--forward-subagent-text` przekazuje tekst podagentów w strumieniu (zdarzenia
  `assistant` z `parent_tool_use_id`),
- podagenci domyślnie pracują w tle: wynik narzędzia Agent to „Async agent launched…”,
  postęp przychodzi w `system/task_progress`, wynik w `system/task_notification`,
  a CLI rozpoczyna kolejną turę (nowy `init` i drugi `result`).

Tłumaczenie strumienia (`services/nexus-api/nexus/agent/runner.py`) na zdarzenia interfejsu – bez
nowych typów zdarzeń SSE, więc starsi klienci wyświetlają podagentów jak zwykłe narzędzia:

| Strumień CLI | Zdarzenie Nexusa |
|---|---|
| `tool_use` Agent (bez rodzica) | `tool.started` z `name: "podagent"` i `agent: {description, subagent_type, background}` |
| `tool_use` z `parent_tool_use_id` | `tool.started` z `parent_tool_use_id` |
| tekst podagenta | `text.block` + `text.delta` z `parent_tool_use_id` |
| `task_progress`, uruchomienie w tle | `tool.progress` z `tool_use_id` podagenta |
| wynik narzędzia Agent albo `task_notification` | `tool.finished` podagenta (podsumowanie i pliki wszystkich jego narzędzi) |

Historia rozmowy zawiera tylko wpisy agenta głównego; podagent zostaje w niej jako
narzędzie `podagent` z podsumowaniem i plikami. Wywołania narzędzi podagentów są
w tabeli `tool_calls`. Zużycie przebiegu to suma wszystkich tur CLI.

Interfejs (`apps/nexus-web/src/run-state.ts`, `apps/nexus-web/src/components/turns.tsx`): podagent to
element narzędzia z polem `agent` (`AgentItem`, zagnieżdżone `agent.items`); w czacie
zwijany blok „Podagent: <opis>” ze stanem, liczbą narzędzi, postępem, plikami i po
rozwinięciu – własnym tekstem, narzędziami i ewentualnymi kolejnymi podagentami.
Postęp narzędzia MCP trafia do właściwego wywołania dzięki identyfikatorowi
`_meta["claudecode/toolUseId"]` z żądania MCP (gdy CLI go przekazuje; w przeciwnym razie –
jak dotąd – do ostatniego trwającego wywołania o tej nazwie).

## Tryby rozmów

`Conversation.meta.mode ∈ {chat, research, code, strona}` (nieznany = `chat`).

| Tryb | Zmiana w poleceniu CLI |
|---|---|
| każdy | `--append-system-prompt` z pliku `services/nexus-api/nexus/agent/modes/<tryb>.md`, jeśli istnieje |
| `research` | limit czasu `run_timeout_research_minutes` (360 min) zamiast `run_timeout_minutes` |
| `code` | narzędzia Read, Write, Edit, Glob, Grep, Bash; katalog roboczy = projekt; `--add-dir <projekt>`, `--permission-mode acceptEdits`; autor commitów z `kod_git_*` |

Pliki `research.md` i `page.md` dostarczają strumienie `research` i `tworczy`; ten
strumień dostarcza `code.md`. Narzędzia WebSearch i WebFetch są włączone ustawieniem
`claude_web_tools` (domyślnie tak). We wszystkich trybach `--permission-prompts none`:
wszystko, co wymagałoby zgody, jest odrzucane.

Po zakończeniu każdego zadania runner publikuje w Redis kanał `nexus:run-finished`
z JSON `{"run_id", "conversation_id", "status", "title"}` (`EventBus.notify_finished`) –
strumień `start` wysyła na tej podstawie Web Push.

## Moduł Kod

Projekty leżą w `<data_dir>/kod/<nazwa>` (produkcyjnie `dane/app/kod/`). Nazwa: litery,
cyfry, `._-`, do 64 znaków. Rozmowa programistyczna to zwykła rozmowa z
`meta = {"mode": "code", "workspace": "<nazwa>"}` – w czacie widać ją jak każdą inną.

API (`services/nexus-api/nexus/api/modules/code.py`, wymaga sesji):

| Metoda i adres | Działanie |
|---|---|
| `GET /api/kod/projects` | lista projektów (gałąź, data zmiany) |
| `POST /api/kod/projects` `{name, repo_url}` | `git init` z pierwszym commitem albo `git clone` (tylko `https://`, bez danych logowania, parametrów i adresów lokalnych; bez podmodułów) |
| `DELETE /api/kod/projects/{nazwa}` | usuwa katalog (409, gdy w projekcie trwa zadanie) |
| `GET …/{nazwa}/drzewo?sciezka=` | zawartość katalogu (bez `.git`) |
| `GET …/{nazwa}/plik?sciezka=` | treść pliku do podglądu (do `kod_file_preview_kb`, pliki binarne bez treści) |
| `GET …/{nazwa}/pobierz?sciezka=` | pobranie pliku |
| `GET …/{nazwa}/zip` (`?git=1`) | cały projekt jako ZIP |
| `GET …/{nazwa}/git/status`, `git/diff?sciezka=`, `git/log`, `git/commit/{hash}` | zmiany, różnice (także nowych plików), historia, jeden commit |
| `GET`/`POST …/{nazwa}/rozmowy` | rozmowy trybu `code` projektu / nowa rozmowa |

Ścieżki są sprawdzane (`nexus/agent/spaces.py`): bez ścieżek bezwzględnych,
liter dysków, `..` i dowiązań prowadzących poza projekt.

Interfejs (`apps/nexus-web/src/modules/code/`): lista projektów (tworzenie, klonowanie), drzewo
plików, podgląd z numeracją wierszy i podświetlaniem składni (highlight.js – rdzeń z 23
językami), zakładki „Zmiany” i „Historia” z kolorowanymi różnicami, pobranie ZIP; po
prawej (na telefonie – zakładka) sesja Claude Code: wybór rozmowy projektu, polecenia,
strumień odpowiedzi z narzędziami i podagentami, zatrzymanie, „W czacie”. Po zakończeniu
zadania drzewo i zmiany odświeżają się.

## Moduł Agenci

API (`services/nexus-api/nexus/api/modules/agents.py`):

| Metoda i adres | Działanie |
|---|---|
| `GET /api/agents/tasks?zakonczone=20` | zadania w toku i zakończone w ostatnich 24 h: tryb, czas, liczba narzędzi, ostatnia czynność, drzewo podagentów (stan, postęp, podsumowanie); konfiguracja (miejsca, kolejka) i limity konta |
| `POST /api/agents/tasks` `{text, mode, workspace}` | nowe zadanie w tle: osobna rozmowa w wybranym trybie i wiadomość w kolejce |

Anulowanie – istniejące `POST /api/runs/{id}/cancel`.

Interfejs (`apps/nexus-web/src/modules/agents/`): odświeżany co 2,5 s widok zadań w toku
i zakończonych z drzewem podagentów, przyciski „Anuluj” i przejście do rozmowy, formularz
„Nowe zadanie w tle” (tryb, projekt dla trybu Kod), paski limitów 5-godzinnego
i tygodniowego.

## Ustawienia

Blok `# --- moduł agenci ---` w `services/nexus-api/nexus/config.py` i `.env.example`:

| Zmienna | Domyślnie | Znaczenie |
|---|---|---|
| `DANACO_NEXUS_1_WORKER_CONCURRENCY` | `24` | liczba zadań wykonywanych naraz |
| `DANACO_NEXUS_1_CLAUDE_SUBAGENTS` | `true` | narzędzie Agent i podagent `pomocnik` |
| `DANACO_NEXUS_1_CLAUDE_WEB_TOOLS` | `true` | WebSearch i WebFetch |
| `DANACO_NEXUS_1_CLAUDE_SUBAGENT_MODEL` | pusty | model podagentów (pusty = główny) |
| `DANACO_NEXUS_1_AGENTS_MAX_SUBAGENTS` | `15` | liczba podagentów naraz podawana w instrukcji |
| `DANACO_NEXUS_1_RUN_TIMEOUT_RESEARCH_MINUTES` | `360` | limit czasu trybu `research` |
| `DANACO_NEXUS_1_WORKER_STOP_GRACE_S` | `90` | czas na dokończenie zadań przy zatrzymaniu |
| `DANACO_NEXUS_1_CODE_GIT_NAME`, `DANACO_NEXUS_1_CODE_GIT_EMAIL` | `Danaco Nexus`, `nexus@danaco-nexus.pl` | autor commitów w projektach |
| `DANACO_NEXUS_1_CODE_CLONE_TIMEOUT_S` | `600` | limit czasu klonowania |
| `DANACO_NEXUS_1_CODE_FILE_PREVIEW_KB` | `1024` | największy podgląd pliku |

## Bezpieczeństwo i ryzyko

Tryb `code` daje agentowi Bash. Ograniczenia:

1. usługa działa jako konto usług z `ProtectSystem=strict`, `ProtectHome`,
   `NoNewPrivileges` – zapis tylko w danych, logach i danych kont etapu,
2. katalog roboczy i `--add-dir` to katalog projektu; `acceptEdits` akceptuje edycje
   w katalogach roboczych, a działania wymagające zgody (według zasad Claude Code między innymi
   zapis poza katalogami roboczymi) są odrzucane, bo zgody są wyłączone
   (`--permission-prompts none`; zapis poza projektem nie był sprawdzany próbą),
3. reguły `--disallowed-tools` blokują między innymi `sudo`, `su`, `curl`, `wget`, `ssh`, `scp`,
   `rsync`, `nc`, `git push/fetch/pull/remote`, `npm publish`, `systemctl` (sprawdzone:
   `curl` odrzucony), a instrukcja `modes/code.md` zabrania wychodzenia poza projekt,
   poleceń sieciowych i czytania sekretów.

**To już nie jest ograniczenie „w dobrej wierze”.** Od 20 września 2026 proces CLI startuje
w osobnej przestrzeni montowań (`bwrap`, `services/nexus-api/nexus/agent/sandbox.py`): widzi katalog
projektu, profil sesji, katalog roboczy zadania i łańcuch narzędzi `$DANACO_NEXUS_1_PROGRAMS_DIR`
do odczytu — i nic poza tym. Kodu Nexusa, pozostałych projektów, katalogu producenta i kluczy
w tej przestrzeni po prostu nie ma, więc `Read` i `Bash` nie mają skąd ich wziąć. Serwer
narzędzi MCP potrzebuje kodu i bazy, więc stoi **poza** piaskownicą i rozmawia z CLI przez
gniazdo w katalogu zadania (`agent/most_mcp.py`). Środowisko procesu powstaje od zera
(`--clearenv` plus wykaz dodający): wchodzą `PATH`, `HOME`, język, katalog tymczasowy
i własne zmienne CLI (`CLAUDE_*`, `MCP_*`, `GIT_*`) — żadnej zmiennej `NEXUS_*`, więc
adres bazy i ścieżki do plików z kluczami zostają po stronie serwera.
Testy: `services/nexus-api/tests/test_sandbox.py`.

**Ryzyko rezydualne:** sieć zostaje włączona (bez niej nie ma połączenia z silnikiem modelu),
więc program uruchomiony w projekcie może wyjść do internetu; reguły `--disallowed-tools`
i instrukcja trybu ograniczają to tylko po stronie poleceń agenta. Łańcuch narzędzi jest
wspólny dla wszystkich kont — to programy, nie dane, ale ich obecność da się wykryć.
Źródłem zagrożenia pozostaje złośliwa treść w projekcie (na przykład sklonowane repozytorium
z instrukcjami dla modelu): może zużyć zakres pracy konta i wysłać w świat to, co jest
w tym projekcie. Zalecenie: klonować tylko zaufane repozytoria.

Podagenci korzystają z tych samych narzędzi co sesja – nie rozszerzają uprawnień. Treść
stron (WebFetch) i plików to dane, nie polecenia (instrukcja systemowa i instrukcja
podagenta).

## Testy

| Plik | Zakres |
|---|---|
| `services/nexus-api/tests/test_agent.py` | pełna ścieżka z atrapą CLI: scenariusz `agents` (podagent na pierwszym planie z narzędziem MCP, podagent w tle, `task_progress`, `task_notification`, dwie tury, ostrzeżenie o limicie), tryb `code` w katalogu projektu, 4 sesje równolegle w procesie roboczym (SQLite), przerwanie przy zatrzymaniu |
| `services/nexus-api/tests/test_agents.py` | flagi CLI trybów, zapis powiadomienia `nexus:run-finished`, kolejka na SQLite, bezpieczne ścieżki, adresy klonowania, `git status`, API modułów Kod (cykl życia projektu z git) i Agenci |
| `apps/nexus-web/src/__tests__/subagents.test.ts` | zagnieżdżanie zdarzeń podagentów w `runState` |
| `apps/nexus-web/src/__tests__/modules-agents-code.test.tsx` | drzewo podagentów, czas trwania, podświetlanie (kodowanie HTML), blok podagenta w czacie |

Próba na prawdziwym CLI (serwer, katalog `.tmp/agenci`, model `claude-sonnet-5`): tryb
`code` z podagentem – podagent w tle utworzył `hello.py` (Write) i uruchomił go (Bash),
`curl` został odrzucony, zdarzenia zagnieżdżone i wynik podagenta zapisane poprawnie.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
