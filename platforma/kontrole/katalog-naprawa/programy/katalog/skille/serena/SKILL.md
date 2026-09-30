---
name: serena
description: Serena 1.7.0 – serwer MCP analizy semantycznej kodu, który daje agentowi narzędzia oparte na serwerach języka (LSP): wyszukiwanie symboli, odwołania i implementacje, przegląd symboli pliku, zmiana nazwy symbolu w całym projekcie, edycje na poziomie symboli oraz pamięć projektu. Polecenia serena i serena-agent (to samo CLI pod dwiema nazwami) uruchamiają serwer i zarządzają projektami, a serena-hooks dostarcza polecenia do hooków sesji agenta (przypomnienia o użyciu narzędzi symbolicznych). Sięgaj po ten skill przy pracy w dużym repozytorium przez symbole zamiast plików, przy podłączaniu serwera MCP do sesji agenta i przy konfiguracji projektu.
license: Serena – licencja MIT. Serwery języka (LSP) uruchamiane przez Serenę mają własne licencje.
---

# serena – serwer MCP analizy semantycznej kodu

## 1. Do czego służy i kiedy sięgać

Serena łączy się z serwerami języka (LSP) i wystawia agentowi narzędzia pracujące na symbolach: `find_symbol`, `find_referencing_symbols`, `find_implementations`, `find_declaration`, `get_symbols_overview`, `rename_symbol`, `insert_before_symbol`, `insert_after_symbol`, `get_diagnostics_for_file`, a obok nich pracę na plikach (`read_file`, `list_dir`, `find_file`, `create_text_file`) i pamięć projektu (`list_memories`, `read_memory`, `edit_memory`). Pełną listę wypisuje `serena tools list`. Ma sens w dużym repozytorium, gdzie odczyt całych plików i `grep` zużywają za dużo kontekstu; w małym projekcie wystarczą `rg` i zwykły odczyt. Do samego wyszukiwania po indeksie tekstowym służy `zoekt`, do wzorców składniowych `ast-grep`.

Trzy polecenia w `/danaco/programy/bin/` (środowisko `/danaco/programy/kod/serena/srodowisko`):

| Polecenie | Znaczenie |
|---|---|
| `serena` | główne CLI: serwer MCP, projekty, konfiguracja, konteksty, tryby, pamięci, narzędzia |
| `serena-agent` | to samo CLI pod drugą nazwą (`serena-agent --version` → `Serena 1.7.0`) |
| `serena-hooks` | osobny punkt wejścia z poleceniami do hooków sesji agenta |

Nakładki ustawiają `SERENA_HOME` na `/danaco/cache/konta/<konto>/serena`, więc konfiguracja i dane nie trafiają do katalogu domowego konta (domyślnie byłby to `~/.serena`).

## 2. Polecenia serena

| Polecenie | Zastosowanie |
|---|---|
| `serena start-mcp-server --project ŚCIEŻKA` | start serwera MCP dla projektu; `--transport` (`stdio`, `sse` albo `streamable-http`; domyślnie `stdio`), `--host 127.0.0.1`, `--port 8000`, `--context`, `--mode`, `--add-mode`, `--language-backend` |
| `serena project create`, `index`, `index-file`, `health-check`, `is_ignored_path` | konfiguracja projektu, indeks symboli w pamięci podręcznej LSP, kontrola stanu |
| `serena tools list` | lista narzędzi z opisami (próba: kilkadziesiąt pozycji) |
| `serena config`, `context`, `mode`, `prompts`, `memories` | zarządzanie konfiguracją, kontekstami, trybami i pamięciami |
| `serena print-system-prompt` | instrukcja systemowa dla projektu |
| `serena init`, `setup` | utworzenie konfiguracji globalnej i konfiguracja pod wybranego klienta (zapisują pliki – uruchamia się je świadomie) |

Serwer podłączany jako MCP przez `stdio` dostaje polecenie `serena start-mcp-server --project /ścieżka/projektu`. Transporty sieciowe nasłuchują domyślnie tylko na `127.0.0.1`; wystawienie na inny adres wymaga zgody właściciela serwera. Panel WWW (`--enable-web-dashboard`) i okno logów można wyłączyć.

## 3. Polecenia serena-hooks

`serena-hooks` ma cztery podpolecenia przeznaczone do wpięcia w hooki sesji agenta kodu:

| Podpolecenie | Kiedy | Działanie |
|---|---|---|
| `activate` | początek sesji | przypomina o aktywowaniu projektu i przeczytaniu instrukcji Sereny |
| `remind` | przed wywołaniem narzędzia | przypomina o narzędziach symbolicznych zamiast nadużywania `read_file` i `grep` |
| `auto-approve` | przed wywołaniem narzędzia | zatwierdza wywołania narzędzi Sereny w trybie zezwalającym klienta |
| `cleanup` | koniec sesji | usuwa dane hooków bieżącej sesji |

Każde ma opcję `--client` wskazującą aplikację kliencką (lista wartości w `serena-hooks activate --help`, wartość domyślna wystarcza dla podstawowego klienta). Same polecenia nie zmieniają kodu – wypisują komunikat dla hooka; konfiguracja hooków w ustawieniach klienta jest osobnym krokiem.

## 4. Próby na serwerze

`serena --version` i `serena-agent --version` → `Serena 1.7.0`; `serena --help`, `serena start-mcp-server --help`, `serena project --help`, `serena tools list` i `serena-hooks --help` pokazują opisane wyżej polecenia i opcje; `serena start-mcp-server` nie był uruchamiany na serwerze (proces nasłuchujący).

## 5. Pułapki

- Pierwsze użycie projektu uruchamia serwery języka i indeksuje symbole – w dużym repozytorium trwa to długo i zajmuje pamięć; `serena project index` robi to z góry.
- Serwer działa na plikach projektu z uprawnieniami wywołującego; narzędzia edycyjne (`rename_symbol`, `insert_*`, `create_text_file`) zmieniają pliki, więc praca powinna odbywać się w repozytorium git z czystym drzewem.
- `execute_shell_command` wykonuje polecenia powłoki – w sesjach z ograniczonymi uprawnieniami wyłącza się je trybem lub kontekstem.
- Konfiguracji nie zapisuje się w katalogu domowym; przy błędzie `Permission denied` przy `~/.serena` należy sprawdzić, czy użyto nakładki z `/danaco/programy/bin/`, a nie binarki ze środowiska.
