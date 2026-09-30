---
name: claude
description: Klient Claude Code w wierszu poleceń — pozwala programowo uruchomić kolejną instancję Claude (sesję agentową z narzędziami, albo ograniczoną "tylko odpowiedź") z poziomu skryptu, bez interfejsu interaktywnego. Sięgaj po ten skill, gdy zadanie wymaga wywołania Claude jako podprocesu (np. druga opinia, sesja pomocnicza o ograniczonych uprawnieniach, przetworzenie dużej partii danych jednym promptem na wejście) — NIE gdy zadanie samo w sobie JEST już sesją Claude Code (to prowadziłoby do zbędnego zagnieżdżenia). WAŻNE, sprawdzone na tym serwerze: konto usługowe, pod którym działają zadania `run_program`, NIE MA skonfigurowanego uwierzytelnienia dla tego binarnego pliku (`claude auth status` → `loggedIn: false`) — zanim ten skill stanie się użyteczny w praktyce, trzeba dostarczyć `ANTHROPIC_API_KEY`/`apiKeyHelper` do środowiska zadania.
---

# claude — Claude Code jako podproces wywoływany z linii poleceń

## 1. Do czego służy i kiedy sięgać

`claude` to ten sam klient Claude Code, którym posługuje się agent Nexusa (albo bardzo bliski
mu wariant) — ale wywoływalny jako zwykły program z wiersza poleceń, z trybem `-p`/`--print`
kończącym się po jednej odpowiedzi (zamiast otwierać interaktywną sesję). To pozwala jednemu
zadaniu agenta **programowo uruchomić kolejną, niezależną instancję Claude** — z własnym
zestawem narzędzi, własnymi ograniczeniami uprawnień, własnym budżetem kosztowym — i odebrać
wynik strukturalnie (JSON).

**Zastosowania praktyczne w architekturze wieloagentowej Danaco (patrz
`orkiestracja-agentow`):**
- **Druga, niezależna opinia** — wywołanie `claude -p` z osobnym kontekstem jako "kontroler"
  sprawdzający pracę głównej sesji (zgodnie z zasadą Danaco "weryfikator nie słabszy" — ten sam
  model co wykonawca, czysty kontekst).
- **Sesja o zawężonych uprawnieniach** — `--restricted`/`--tools`/`--disallowedTools` pozwalają
  odpalić pod-agenta, który fizycznie nie ma dostępu do narzędzi wykonujących kod/polecenia,
  nawet jeśli główna sesja by je miała.
- **Przetwarzanie wsadowe** — pojedyncze wywołania `-p` z różnymi promptami dla wielu podobnych,
  niezależnych mikro-zadań (bez utrzymywania stanu między nimi, `--no-session-persistence`).

**Kiedy NIE używać / czym zastąpić:**
- Główna pętla pracy agenta Nexusa **już jest** sesją Claude Code — nie ma sensu, żeby ta sama
  sesja wywoływała samą siebie rekurencyjnie przez ten CLI zamiast po prostu kontynuować własne
  rozumowanie/wywołania narzędzi.
- Do zadań w tle w obrębie TEJ SAMEJ rozmowy — mechanizmy natywne środowiska (subagenci,
  `spawn_task`) są zwykle właściwsze niż ręczne odpalanie osobnego procesu `claude`.

## 2. Uruchamianie na serwerze Nexusa

### 2.1. Wersja

```
$ claude --version
2.1.270 (Claude Code)
```

Polecenie `claude` w `PATH` przez `/danaco/programy/bin` (fizycznie
`/danaco/programy/kod/node/lib/node_modules/@anthropic-ai/claude-code/bin/claude.exe`, uruchamiane
przez Node.js).

### 2.2. **BLOKER sprawdzony na tym serwerze: brak uwierzytelnienia dla konta usługowego**

```
$ claude auth status
{
  "loggedIn": false,
  "authMethod": "none",
  "apiProvider": "firstParty",
  "configDirectory": "/danaco/uzytkownik/admin/.claude"
}
```
```
$ claude -p "Odpowiedz jednym słowem: ile to 2+2?" --output-format json --tools "" --max-budget-usd 0.05
{"is_error":true,"result":"Not logged in · Please run /login", ...}
```
Sprawdzone empirycznie: uruchomienie `claude -p` z konta `admin` (pod którym działają zadania
`run_program` na tym serwerze) kończy się natychmiastowym błędem logowania — brak
`ANTHROPIC_API_KEY`, brak zapisanego tokenu OAuth, brak skonfigurowanego `apiKeyHelper`. **Ten
skill opisuje SKŁADNIĘ narzędzia na podstawie dokumentacji `--help`, ale sekwencje `claude -p`
NIE zostały zweryfikowane end-to-end z rzeczywistą odpowiedzią modelu w tej sesji testowej** —
tylko struktura błędu (co samo w sobie potwierdza poprawny format wyjścia `--output-format
json`, patrz sekcja 2.3). Zanim ten skill będzie operacyjnie użyteczny, administrator Nexusa
musi dostarczyć poświadczenia do środowiska zadania — np. `ANTHROPIC_API_KEY` w zmiennych
środowiskowych przekazywanych przez `run_program`, albo `apiKeyHelper` w pliku ustawień
wskazanym przez `--settings`.

### 2.3. Struktura odpowiedzi JSON (zweryfikowana na przykładzie błędu)

Nawet dla nieudanego wywołania, `--output-format json` zwraca w pełni ustrukturyzowany
dokument z polami: `session_id`, `total_cost_usd`, `usage` (`input_tokens`,
`output_tokens`, `cache_read_input_tokens`…), `is_error`, `result` (treść
odpowiedzi/komunikat błędu), `num_turns`, `subagent_stats` (statystyki ewentualnych
subagentów odpalonych przez tę sesję), `permission_denials`. To potwierdza, że format wyjścia
jest stabilny i gotowy do parsowania przez agenta nadrzędnego, niezależnie od tego, czy
wywołanie się powiodło.

### 2.4. Wywołanie przez `run_program`

- `polecenie`: `"claude"`
- `argumenty`: np. `["-p", "treść promptu", "--output-format", "json", "--restricted", "--max-budget-usd", "0.20", "--no-session-persistence"]`
- Wymaga **jawnie dostarczonych poświadczeń** (patrz 2.2) — bez tego każde wywołanie zawiedzie
  natychmiast, niezależnie od poprawności reszty argumentów
- `limit_s`: zależnie od złożoności zadania podrzędnej sesji — pod-sesja Claude Code z
  narzędziami może działać wiele minut, ustaw hojnie, ale zawsze też `--max-budget-usd` jako
  niezależny, twardy limit kosztowy

## 3. Przegląd opcji istotnych w praktyce

| Flaga | Znaczenie |
|---|---|
| `-p, --print` | tryb bez interfejsu interaktywnego — jedna odpowiedź i wyjście, wymagane do użycia programowego |
| `--output-format text\|json\|stream-json` | `json` do parsowania programowego (patrz 2.3); `stream-json` do odbierania zdarzeń na bieżąco |
| `--restricted` | usuwa narzędzia wykonujące kod/polecenia (Bash, REPL) i `WebFetch`, ogranicza narzędzia plikowe do katalogów roboczych, ignoruje ustawienia użytkownika/projektu — silna izolacja pod-sesji |
| `--tools lista` / `--allowedTools` / `--disallowedTools` | precyzyjna kontrola, które narzędzia wbudowane są dostępne (`""` = brak, `"default"` = wszystkie) |
| `--permission-mode` | `manual`/`acceptEdits`/`bypassPermissions`/`plan`/`dontAsk`/`auto` — jak sesja podrzędna ma reagować na prośby o zgodę |
| `--permission-prompts none` | z `-p`: wszystko, co wymagałoby pytania o zgodę, jest automatycznie odrzucane (bezpieczne dla w pełni automatycznych wywołań bez człowieka do zapytania) |
| `--max-budget-usd KWOTA` | twardy limit wydatków na to wywołanie — **zawsze ustawiaj** dla wywołań inicjowanych programowo bez nadzoru |
| `--model ALIAS` | wybór modelu (`sonnet`, `opus`, pełna nazwa) dla pod-sesji, niezależnie od modelu sesji nadrzędnej |
| `--system-prompt`/`--append-system-prompt` | zastąp/rozszerz systemowy prompt pod-sesji |
| `--mcp-config`/`--strict-mcp-config` | podaj tylko wybrane serwery MCP dla pod-sesji, niezależnie od tego, co ma skonfigurowane konto |
| `--no-session-persistence` | sesja nie jest zapisywana na dysk — dla jednorazowych, bezstanowych wywołań wsadowych |
| `--json-schema` | wymuś, żeby finalna odpowiedź pasowała do podanego schematu JSON — przydatne, gdy wynik ma zasilić kolejny krok potoku bez swobodnej prozy |
| `--agents '{"nazwa": {...}}'` | zdefiniuj niestandardowych subagentów dla tej jednej sesji |
| `--bg, --background` | uruchom sesję w tle i zwróć identyfikator od razu — do długich zadań, gdzie nie czekasz synchronicznie na wynik |
| `claude agents` | zarządzanie sesjami odpalonymi w tle (lista, dołączenie, zatrzymanie) |
| `claude doctor` | diagnostyka instalacji — bezpieczne, nie wymaga zalogowania, nie kosztuje (przepis 1) |
| `claude auth status` | sprawdzenie stanu logowania — też bezpieczne, bez kosztu (przepis 2) |
| `claude mcp list` | lista skonfigurowanych serwerów MCP i ich stan połączenia — bez kosztu API |

## 4. Przepisy

Przepisy niżej pochodzą z etapu przed przeprowadzką serwera (ścieżki i przykłady zaktualizowane 28.09.2026); w tej weryfikacji ponownie sprawdzono tylko, że polecenie się uruchamia (`--version`), nie każdy przepis od nowa,
`claude 2.1.270`, konto `admin`.

### Przepis 1 — `claude doctor` (diagnostyka instalacji, bez kosztu)

```
claude doctor
```
Wynik: `No installation issues found.` + informacje o wersji, ścieżce instalacji, kanale
aktualizacji, stanie Remote Control. Bezpieczny pierwszy krok przy diagnozowaniu problemu z
samym narzędziem (nie z konkretnym promptem) — nie wymaga zalogowania, nie zużywa budżetu API.

### Przepis 2 — `claude auth status` (stan logowania)

```
claude auth status
```
Wynik: dokument JSON `{"loggedIn": false, "authMethod": "none", ...}` — patrz sekcja 2.2, to
kluczowa diagnostyka przed jakąkolwiek próbą `-p`.

### Przepis 3 — `claude mcp list` (serwery MCP konta, bez kosztu) — realna usterka wykryta

```
claude mcp list
```
Wynik na koncie `admin`:
```
playwright: /danaco/programy/bin/playwright-mcp  - ✘ Failed to connect
  — ENOENT: no such file or directory
```
Serwer MCP `playwright-mcp` skonfigurowany dla tego konta wskazuje na plik, który **fizycznie
nie istnieje** na dysku (`ls -la` potwierdza brak) — mimo że rejestr programów (`programy`) opisuje go jako
dostępne narzędzie. Zgłoszone osobno do naprawy infrastruktury; dla tego skilla wniosek
praktyczny: **zawsze sprawdzaj `claude mcp list` przed poleganiem na konkretnym serwerze MCP** w
wywołaniu pod-sesji — sama obecność wpisu w konfiguracji nie gwarantuje, że narzędzie faktycznie
działa.

### Przepis 4 — `claude plugin list` (zainstalowane wtyczki, bez kosztu)

```
claude plugin list
```
Wynik: konto `admin` ma zainstalowane wtyczki Danaco (`danaco-plugin@danaco` w wersji 3.0.0,
`danaco-praca@danaco` w wersji 4.6.0, obie w zakresie `user`, status `enabled`) — przydatne do
sprawdzenia, jakie umiejętności/polecenia są dostępne dla sesji na tym koncie bez zaglądania do
plików konfiguracyjnych ręcznie.

### Przepis 5 — próba `-p` z pełną izolacją (dokumentuje format błędu i strukturę JSON)

```
claude -p "Odpowiedz jednym słowem: ile to 2+2?" --output-format json --tools "" \
  --max-budget-usd 0.05 --no-session-persistence
```
Wynik: `is_error: true`, `result: "Not logged in · Please run /login"`, `total_cost_usd: 0`
(potwierdzenie, że nieudane logowanie nie generuje kosztu) — patrz sekcja 2.3 dla pełnej analizy
struktury. To jedyny w pełni "wykonany" test `-p` w tej sesji (celowo z zerowym budżetem i bez
narzędzi, żeby nawet w razie nieoczekiwanego powodzenia autoryzacji koszt/ryzyko było
zminimalizowane) — **nie testowano tutaj pomyślnego przebiegu z rzeczywistą odpowiedzią modelu**,
z powodu braku poświadczeń na tym koncie (sekcja 2.2). Przy pierwszym realnym użyciu po
skonfigurowaniu poświadczeń warto powtórzyć ten test i zaktualizować skill o rzeczywisty,
pomyślny przebieg.

## 5. Jakość, wydajność, limity i typowe błędy

- **Brak poświadczeń na koncie usługowym = twardy bloker** — bez tego wszystkie przepisy
  wymagające faktycznej odpowiedzi modelu zawiodą natychmiast, niezależnie od poprawności
  pozostałych flag. To NIE jest błąd użycia narzędzia, tylko brakująca konfiguracja środowiska.
- **`--restricted` a `--tools`** — `--restricted` to gotowy, szeroki profil bezpieczeństwa
  (usuwa całe kategorie narzędzi + ignoruje ustawienia konta); `--tools`/`--allowedTools` dają
  drobniejszą kontrolę nad pojedynczymi narzędziami — dla pod-agentów Danaco z dostępem tylko do
  jednej domeny (np. tylko odczyt plików, bez wykonywania poleceń) `--restricted` jest
  prostszym, bezpieczniejszym punktem startowym niż ręczne wymienianie dozwolonych narzędzi.
  Manifestacja "haseł-blokad" pluginu `danaco-praca` opisana w innym kontekście (tryb `pracuj`)
  jest odrębnym mechanizmem od `--restricted` — nie mylić jednego z drugim.
- **Zawsze `--max-budget-usd`** przy wywołaniach bez nadzoru człowieka — jedyny twardy hamulec
  kosztowy niezależny od tego, jak długo/ile narzędzi zużyje pod-sesja.
- **Konfiguracja MCP może być nieaktualna** (patrz przepis 3) — zweryfikuj `claude mcp list`
  zamiast zakładać, że wszystko wymienione w dokumentacji faktycznie działa na danym koncie.

## 6. Łączenie z innymi programami i weryfikacja wyniku

- **Wzorzec "druga opinia":** główna sesja Nexusa kończy pracę → `claude -p "przejrzyj to pod
  kątem X" --output-format json --restricted --max-budget-usd N` z osobnym, czystym kontekstem
  → agent nadrzędny parsuje `result`/`is_error` z JSON, nie polega na tekście swobodnym.
- **Weryfikacja wyniku:** zawsze sprawdzaj pole `is_error` i `subtype` w JSON, nie tylko
  obecność tekstu w `result` — nieudane logowanie/przekroczony budżet/odrzucone uprawnienia
  wszystkie dają `is_error: true` z różną treścią `result`, więc parsowanie samego tekstu bez
  sprawdzenia flagi błędu może błędnie potraktować komunikat o awarii jako właściwą odpowiedź.
- **Koszt:** `total_cost_usd` w każdej odpowiedzi JSON — sumuj po serii wywołań wsadowych, żeby
  śledzić rzeczywisty koszt automatyzacji opartej o zagnieżdżone wywołania `claude -p`.

## 7. Licencja

Claude Code jest oprogramowaniem własnościowym Anthropic (dystrybuowanym na zasadach licencji
Anthropic Consumer/Commercial Terms, nie open source) — użycie w Danaco podlega warunkom umowy
z Anthropic dla tego konta/organizacji, nie ogólnej licencji open source. Koszt samych wywołań
modelu (tokeny) jest rozliczany osobno od licencji na samo narzędzie CLI, zgodnie z planem/kontem
API skonfigurowanym dla Danaco.
