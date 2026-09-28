# W2-16 — piaskownica agenta: /etc, token subskrypcji Claude, profil CLI

Gałąź `przeprowadzka/w2-16` od `przeprowadzka/integracja` (`bb77144`). Zmiana obejmie stary
serwer przy najbliższym wydaniu, więc wszystko sprawdzono na nim (te same programy, ten sam
Claude Code 2.1.270, `kernel.yama.ptrace_scope = 1`, `core_pattern = core`).

Wymóg właściciela: agent (proces CLI, terminal modułu Kod, `run_program`) widzi wyłącznie
programy (`/danaco/programy` i `/usr` tylko do odczytu) oraz przestrzeń klienta.

## Co zmienia gałąź

| Plik | Zmiana |
|---|---|
| `backend/nexus/agent/piaskownica.py` | `/etc` z wykazu `ETC_DOZWOLONE`; generowane `passwd`, `group`, `hosts`; `--hostname nexus`; `srodowisko_bwrap()`; parametr `puste` (tmpfs); `prlimit --core=0:0` przed programem |
| `backend/nexus/agent/runner.py` | `cli_w_piaskownicy()` (polecenie CLI w piaskownicy), `token_potokiem()`, `katalog_sesji()`, `BEZ_USTAWIEN_Z_PLIKOW` w `build_command` |
| `backend/nexus/tools/programy.py` | `run_program` uruchamia `bwrap` z pustym środowiskiem |
| `backend/nexus/model_krotki.py`, `tworczy/tlumaczenie.py`, `doctor.py` | `--setting-sources ""` |
| `backend/tests/test_piaskownica.py`, `test_agenci.py`, `test_agent.py` | testy niżej |

## 1. `/etc` — wykaz dozwolonych

Wybrany wykaz dozwolonych, nie zasłanianie: nowy katalog konfiguracji usługi (np. przyszłe
`/etc/nexus`) nie wycieka sam z siebie, a zasłanianie wymagałoby pamiętania o każdym. Koszt —
program, który potrzebuje czegoś spoza wykazu — sprawdzono empirycznie: bateria niżej dała te
same wyniki co z całym `/etc`, więc wykaz niczego nie psuje.

W środku są: konsolidator i NSS (`ld.so.*`, `nsswitch.conf`, `host.conf`, `gai.conf`,
`resolv.conf` jako dowiązanie, `protocols`, `services`…), TLS (`ssl/certs`, `ssl/openssl.cnf`,
`ca-certificates*`, `gnutls` — bez `ssl/private`), grafika (`fonts`, `X11`, `xdg`, `gtk-3.0`,
`glvnd`, `vulkan`, `ImageMagick-7`, `ghostscript`), a także `alternatives`, `mime.types`, `magic*`,
`gitconfig` (Flutter potrzebuje `safe.directory`), `perl`, `python3*`, `xml`, `sgml`, `localtime`,
`os-release`. Nieobecne wpisy (`java-*`, `libreoffice`, `timezone`) są pomijane.

`passwd`, `group` i `hosts` są generowane: tylko `root`, bieżące konto (dom `/tmp`, bo Java bierze
`user.home` z `getpwuid`) i `nobody`; nazwa hosta `nexus`. Prawdziwe pliki zdradzały konta
i nazwy serwera. `/etc/claude-code` pominięte (na serwerze `{}` i pusty `.d`).

### Próby programów w piaskownicy (`run_program`: środowisko, pośrednik sieci, blokada Fluttera)

Bateria przeszła dwa razy: przy pierwszym commicie (porównanie z pełnym `/etc` — wyniki
identyczne) i na końcowej rewizji, już z `prlimit --core=0:0` i pustym środowiskiem `bwrap`.

| Program | Wynik | Program | Wynik |
|---|---|---|---|
| python 3.13 + `ssl` | ok | node 26 | ok |
| ffmpeg (x264) | ok | magick (tekst z polskimi literami) | ok |
| fc-list (2039 krojów) | ok | inkscape → PNG | ok ¹ |
| libreoffice `--convert-to pdf` | ok (PDF powstał) | gs → PNG | ok |
| tesseract `-l pol` | ok („Zażółć”) | curl https przez pośrednika | ok (200) |
| git clone https + commit | ok | java -version | ok |
| blender -b --version i render | ok | chrome headless (`--dump-dom`) | ok |
| playwright (chromium) | ok | xvfb-run | ok |
| typst, weasyprint, pandoc | ok | npm install | ok |
| openssl s_client przez pośrednika | ok (Verify 0) | musescore, sox, gimp, krita ¹, scribus | ok |
| flutter --version | ok | go run, cargo run | ok |
| darktable-cli, fontforge | ok | initdb + postgres + psql | ok |
| rembg | ok | ssh -V | ok |
| pip (`python -m pip`) | błąd ² | | |

¹ Ostrzeżenia inkscape (`PangoFT2FontMap`) i krity (`Fontconfig … (null)`) są identyczne z całym
`/etc`. ² W środowisku `narzedzia` nie ma modułu pip — tak samo przed zmianą.

## 2. Token subskrypcji Claude — decyzja i wdrożenie

Sprawdzone prawdziwym CLI na udawanym API (serwer HTTP w piaskownicy, udawany token), bez
prawdziwego tokenu. Polecenie Bash agenta przed zmianą dosięgało tokenu czterema drogami;
wszystkie zamknięte:

| Droga | Przed | Teraz |
|---|---|---|
| `/proc/<pid CLI>/environ` (token w `CLAUDE_CODE_OAUTH_TOKEN`) | widać | token potokiem: `CLAUDE_CODE_OAUTH_TOKEN_FILE_DESCRIPTOR`; CLI czyta do końca strumienia, nie zapisuje na dysk (tylko przy `CLAUDE_CODE_REMOTE`), opróżniony potok nic nie oddaje |
| `/proc/1/environ` i `/proc/1/cmdline` — proces `bwrap` jest w piaskownicy procesem 1, `--clearenv` go nie czyści | całe środowisko procesu roboczego z tokenem; w `run_program` środowisko serwera MCP (adres bazy, ścieżki kluczy) | `bwrap` startuje z `{"PATH": "/usr/bin:/bin"}`; token nie stoi w argumentach |
| `<profil>/oauth-token` (profil montowany do zapisu) | widać | profil w piaskownicy to pusty tmpfs (pkt 3) |
| `settings.json` profilu albo `.claude/settings.json` projektu klienta z `env.ANTHROPIC_BASE_URL` | CLI wysyłał token pod podany adres (sprawdzone: ustawienie wygrywa ze zmienną środowiska) | `--setting-sources ""` we wszystkich wywołaniach CLI |

Dodatkowo twardy limit zrzutu pamięci 0 dla całego drzewa procesów (`prlimit --core=0:0`):
przy `core_pattern = core` zrzut CLI lądowałby w katalogu projektu, a miękki limit polecenie
agenta podnosi przez `prlimit --pid`. Odczyt pamięci CLI (`ptrace`, `/proc/<pid>/mem`) blokuje
Yama `ptrace_scope = 1` — test tego pilnuje.

Odrzucone: `CLAUDE_CODE_SUBPROCESS_ENV_SCRUB=1` (wymusza tryb uprawnień `default` i zabrania
poleceniom zapisu `package.json`, skryptów i plików blokad — tryb Kod przestałby działać; profil
i tak zostawał do odczytu).

Przy okazji znalezione i zamknięte: `hooks` z `settings.json` profilu wykonywały się w każdym
wywołaniu CLI, także w tłumaczeniu, krótkich pytaniach i `doctor`, które chodzą **poza**
piaskownicą. Agent w trybie Kod mógł więc podłożyć hak i wyjść z piaskownicy przy najbliższym
tłumaczeniu (sprawdzone: hak z profilu wykonuje się bez `--setting-sources ""`, z nim nie).

## 3. Profil CLI wspólny dla kont

Profil (`dane/claude-profil`) był montowany do zapisu w całości, a trzyma zapisy rozmów
**wszystkich kont** (`projects/*/*.jsonl`), `.claude.json` z adresem konta subskrypcji i jego kopie
(`backups/`). Agent w trybie Kod czytał cudze rozmowy jednym `cat`. Teraz profil jest w piaskownicy
pustym tmpfs-em, a do zapisu wraca wyłącznie `projects/<klucz katalogu bieżącego>` — nazwa jak
w Claude Code (sprawdzona z funkcją CLI w node, także powyżej 200 znaków i z polskimi literami).
Prawdziwe CLI na udawanym API zapisuje sesję w tym katalogu na dysku serwera i wznawia ją
w następnej turze. Pomyłka w kluczu nie psuje pracy: zapis ginie z tmpfs, a następna tura
dostaje streszczenie rozmowy (ścieżka już obsłużona w `_session_for`). `CLAUDE_CONFIG_DIR`
w piaskownicy jest zawsze bezwzględny (domyślne `dane/claude-profil` wskazywałoby inaczej katalog
projektu klienta); na serwerze profil i tak jest bezwzględny, a nazwy katalogów w
`dane/claude-profil/projects` zgadzają się z `katalog_sesji`.

Koszt: CLI dostaje przy każdym przebiegu świeży profil, więc od nowa pobiera ustawienia zdalne
i limity zasad konta — pierwsza odpowiedź może przyjść odrobinę później.

## Po wydaniu (obowiązkowo)

Prawdziwego tokenu nie użyto w żadnej próbie; droga produkcyjna (potok + pusty profil +
`--setting-sources ""` wobec `api.anthropic.com`) jest sprawdzona tylko na udawanym API. Po
wydaniu: jedna rozmowa w trybie Kod z dwiema turami — druga ma się wznowić (bez komunikatu
„pracuję na streszczeniu”), na serwerze w `dane/claude-profil/projects/` pojawia się katalog tego
projektu, a w dzienniku procesu roboczego nie ma błędu uwierzytelnienia.

## 4. Testy

`backend/tests/test_piaskownica.py` (wymaga bwrap, objęty `NEXUS_WYMAGAJ_PIASKOWNICY`):

- `test_z_piaskownicy_cli_nie_widac_systemu`, `test_z_terminala_kod_nie_widac_systemu`,
  `test_z_run_program_nie_widac_systemu` — dla każdej z trzech dróg (prawdziwe `cli_w_piaskownicy`,
  `kod._w_piaskownicy`, narzędzie `run_program`): brak `/etc/danaco`, `/etc/caddy/Caddyfile`,
  `/etc/systemd/system`, `/etc/ssh/sshd_config`, `/etc/sudoers`, `/etc/shadow`,
  `/etc/environment`, `/etc/ssl/private`, `/danaco/uslugi`, `/danaco/nexus`, `/danaco/poczta`,
  `/danaco/uzytkownik`, `/danaco/kosz`, `/root`, `/home`, `/var/log` (droga do katalogu zadania
  dopuszczona bez zawartości); `touch` w `/danaco/programy` się nie udaje; zmienna procesu
  roboczego nie pojawia się w żadnym `/proc/*/environ` ani `cmdline`;
- `test_passwd_i_hosts_nie_zdradzaja_serwera`;
- `test_polecenie_agenta_nie_dosiega_tokenu` — zastępca CLI czyta token z potoku, jego proces
  potomny przeszukuje zmienne, deskryptory i wiersze poleceń wszystkich procesów, profil
  i projekt; `ulimit -Hc` = 0; `ptrace_scope` ≥ 1;
- `test_profil_cli_pokazuje_tylko_sesje_tego_projektu`.

`test_agenci.py`: `--setting-sources ""` w poleceniach CLI; `katalog_sesji` z wartościami
odniesienia z Claude Code. Każdy nowy test pada po cofnięciu odpowiadającej mu zmiany
(sprawdzone podmianą: pełne `/etc`, środowisko `bwrap`, token w zmiennej, profil w całości).

Wynik: `test_agent.py test_agenci.py test_piaskownica.py test_programy.py test_kod_terminal.py
test_tworczy.py test_demo.py` — 253 passed na końcowej rewizji (z `NEXUS_WYMAGAJ_PIASKOWNICY=1`).

## 5. Co zostaje — ryzyko i plan

| Sprawa | Ryzyko | Plan |
|---|---|---|
| Skutek `--setting-sources ""` w trybie Kod: CLI nie czyta już z projektu klienta `CLAUDE.md`, `.claude/settings.json`, `.claude/settings.local.json`, `.claude/agents`, `.claude/skills`, `.claude/commands`, ani `CLAUDE.md` i ustawień profilu | zmiana funkcji, nie bezpieczeństwa; kod Nexusa na tym nie polega — do decyzji właściciela | jeśli potrzebne: Nexus czyta `CLAUDE.md` projektu sam i dokłada przez `--append-system-prompt` (tekst, bez ustawień i haków) |
| `doctor --online` sprawdza CLI poza piaskownicą, z tokenem w zmiennej — nie tę drogę, którą idzie agent | średnie: aktualizacja CLI, która zmieni `CLAUDE_CODE_OAUTH_TOKEN_FILE_DESCRIPTOR` albo `--setting-sources`, przejdzie `doctor`, a zatrzyma każdy przebieg agenta | `check_claude_online` przez `cli_w_piaskownicy`, gdy `piaskownica.dostepna()` |
| Tryb rozmowy (bez projektu) ma jeden katalog sesji dla wszystkich kont (`cwd = agent_dir`), zamontowany do zapisu | niskie–średnie: dziś bezpieczne tylko dlatego, że tryb rozmowy nie ma narzędzi plikowych ani powłoki | `agent_dir/<owner_id>` — stare rozmowy raz dostaną streszczenie |
| Tłumaczenie, krótkie pytania i `doctor` uruchamiają CLI poza piaskownicą, z tokenem w zmiennej | niskie: bez narzędzi plikowych i powłoki, bez ustawień z plików, profil z piaskownicy nie jest już zapisywalny | przy okazji przenieść je do piaskownicy tą samą drogą co agenta |
| Ochrona pamięci CLI zależy od `kernel.yama.ptrace_scope ≥ 1` | wysokie, gdyby nowy serwer miał 0 | test to sprawdza; dopisać kontrolę do `doctor` i do przygotowania serwera (sysctl) |
| Sprzątanie starych sesji robi CLI, a widzi teraz tylko katalog swojego projektu | niskie: katalogi usuniętych projektów zostają na dysku | zadanie sprzątania Nexusa usuwa `projects/*` starsze niż N dni |
| `run_program` montuje `/danaco/cache` tylko do odczytu (bun, deno, go-build, electron, apt) | niskie–średnie: pamięci podręczne kompilacji z sesji administratora mogą zawierać fragmenty jego projektów | zawęzić do katalogów potrzebnych programom albo dać piaskownicy osobną pamięć podręczną |
| W `/proc/1/cmdline` widać argumenty `bwrap`: ścieżki montowań (profil, katalog zadania) | niskie: same ścieżki, bez treści | `bwrap --args FD` przy okazji zmian w uruchamianiu |
| Pośrednik przepuszcza `api.anthropic.com` dla każdego procesu w piaskownicy | brak: tokenu w zasięgu nie ma | — |
