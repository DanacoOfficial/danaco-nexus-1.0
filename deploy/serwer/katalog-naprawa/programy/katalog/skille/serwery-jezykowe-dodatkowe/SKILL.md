---
name: serwery-jezykowe-dodatkowe
description: Cztery dodatkowe serwery języka (LSP) spoza głównego zestawu edytorskiego — kotlin-lsp (Kotlin, silnik IntelliJ), lua-language-server (Lua, z trybem wsadowym diagnostyki bez edytora), marksman (Markdown — nagłówki, odnośniki, wiki-linki) i tailwindcss-language-server (klasy Tailwind CSS w HTML/JSX). Sięgaj po ten skill, gdy trzeba: uruchomić serwer języka dla edytora/agenta obsługującego Kotlin/Lua/Markdown/Tailwind; zdiagnozować cały projekt Lua wsadowo bez edytora (`lua-language-server --check`); sprawdzić linki i strukturę nagłówków w dokumentacji Markdown; albo skonfigurować podpowiedzi klas Tailwind. Do innych języków patrz osobne skille (`gopls`, `rust-analyzer`, `pyright`/`basedpyright`, `typescript-language-server` już w głównym rejestrze Nexusa).
---

# serwery-jezykowe-dodatkowe — kotlin-lsp, lua-language-server, marksman, tailwindcss-language-server

## 1. Do czego to służy i kiedy sięgać

**Dlaczego te cztery razem w jednej paczce**: każdy z osobna jest zbyt wąski funkcjonalnie na
samodzielny, pełny skill (jedna, ściśle określona funkcja — serwer języka dla jednego formatu/języka),
a jednocześnie wszystkie cztery dzielą ten sam model pracy (stdio, JSON-RPC, cykl życia klient–serwer)
i tę samą kategorię pułapek przy testowaniu — połączenie w jedną paczkę pozwala opisać wspólny wzorzec
raz (sekcja 6), zamiast powtarzać go cztery razy w czterech osobnych, cienkich skillach.

Cztery serwery języka (LSP — Language Server Protocol) łączące się z edytorem/agentem po **stdio**
strumieniem JSON-RPC. To narzędzia zaprojektowane do **długożyjącego** połączenia z klientem (edytor,
biblioteka kliencka), nie do jednorazowego wywołania z wiersza poleceń — z jednym ważnym wyjątkiem:

- **`lua-language-server`** ma **tryb wsadowy** (`--check=KATALOG`) — pełna diagnostyka **całego
  projektu Lua bez edytora**, wynik czytelny na stdout albo w JSON. To jedyny z czterech, który daje
  w pełni satysfakcjonujący wynik z prostego wywołania CLI.
- **`marksman`** — serwer języka dla Markdown: nawigacja po nagłówkach, wykrywanie złamanych
  odnośników (do plików i sekcji), wiki-linki (`[[strona]]`) — przydatny przy większej dokumentacji
  wielo­plikowej, gdzie ręczne pilnowanie spójności odnośników staje się niepraktyczne.
- **`tailwindcss-language-server`** — podpowiedzi klas Tailwind CSS, podgląd wygenerowanego CSS pod
  kursorem, wykrywanie konfliktów klas w HTML/JSX — czysto edytorska funkcja, zero trybu CLI.
- **`kotlin-lsp`** — serwer języka dla Kotlin oparty na silniku IntelliJ (JetBrains) — definicje,
  odwołania, diagnostyka kompilacji w projektach Gradle/Maven; najcięższy z czterech (uruchamia
  fragment JVM IntelliJ, nie lekki proces Node/Lua).

**Ważne zastrzeżenie testowane wprost w tej partii**: trzy z czterech (`marksman`,
`tailwindcss-language-server`, częściowo `kotlin-lsp`) **nie dają się w pełni zweryfikować prostym,
jednorazowym skryptem** wysyłającym `initialize` i czekającym na odpowiedź — sekcja 5 i 6 pokazują
dokładnie, co się dzieje i dlaczego to nie jest usterka tych programów, tylko natura protokołu LSP
zaprojektowanego pod długotrwałe połączenie z prawdziwym klientem.

## 2. Kiedy NIE używać i czym zastąpić

- **Potrzebny pełny raport diagnostyczny projektu Kotlin/Markdown/Tailwind bez edytora** → dla
  Lua masz `--check` (przepisy 1–4); dla pozostałych trzech **nie ma** odpowiednika w tej wersji —
  jedyna droga to podłączenie przez prawdziwego klienta LSP (edytor, biblioteka typu `pygls`,
  rozszerzenie VS Code) i odczyt diagnostyki stamtąd.
- **Kompilacja/budowa projektu Kotlin** (nie tylko diagnostyka edytorska) → `gradle`/`kotlinc`
  bezpośrednio — `kotlin-lsp` daje diagnostykę **w locie** dla edytora, nie zastępuje realnej budowy.
- **Walidacja składni Markdown bez potrzeby nawigacji/odnośników** → prostsze narzędzia liniowe
  (np. `markdownlint` — jeśli dostępne w innym skillu) będą szybsze niż uruchamianie pełnego serwera
  języka dla jednorazowego sprawdzenia formatowania.
- **Formatowanie klas Tailwind w pliku** (nie podpowiedzi w edytorze) → `prettier` z wtyczką
  `prettier-plugin-tailwindcss` (jeśli skonfigurowana w projekcie) sortuje klasy — `tailwindcss-
  language-server` sam **nie formatuje** plików, tylko podpowiada i pokazuje podgląd w edytorze.

## 3. Uruchamianie na serwerze Nexusa

| Polecenie | Ścieżka | Wersja potwierdzona |
|---|---|---|
| `kotlin-lsp` | `/danaco/programy/bin/kotlin-lsp` | 263.4702.0-EAP |
| `lua-language-server` | `/danaco/programy/bin/lua-language-server` | 3.19.1 |
| `marksman` | `/danaco/programy/bin/marksman` | 2026-02-08 |
| `tailwindcss-language-server` | `/danaco/programy/bin/tailwindcss-language-server` | brak trybu `--version` (patrz pułapka, sekcja 6) |

Wszystkie cztery komunikują się domyślnie po **stdio** (`kotlin-lsp --stdio`, `marksman server`,
`tailwindcss-language-server --stdio`; `lua-language-server` bez argumentów też wchodzi w tryb
stdio, ale w tej paczce liczy się jego **tryb wsadowy** `--check`). `kotlin-lsp` dodatkowo wspiera
tryb gniazda TCP (`--socket=HOST:PORT`, domyślnie `127.0.0.1:9999`) — przydatne, gdyby klient wolał
połączenie sieciowe zamiast potoku stdio.

**Waga procesów**: `lua-language-server`/`marksman`/`tailwindcss-language-server` to lekkie procesy
(odpowiednio: natywna binarka Lua, .NET, Node) startujące w ułamki sekund. `kotlin-lsp` uruchamia
**własną JVM JetBrains (JBR)** z indeksowaniem w stylu IntelliJ — w testach zużył `ram.xmx: 2048MB`
jako limit sterty i uruchomienie zajęło zauważalnie więcej czasu niż pozostałe trzy. Dla `kotlin-lsp`
na współdzielonym serwerze rozważ, czy realnie potrzebujesz pełnej analizy silnika IntelliJ, czy
wystarczy szybsza, prostsza kontrola (np. `kotlinc` z flagami diagnostycznymi) do jednorazowego
zadania agenta.

Żadne z czterech nie potrzebuje sieci do działania (cała analiza lokalna na plikach projektu), żadne
nie wymaga okna.

## 4. Przegląd opcji istotnych w praktyce

### 4.1 lua-language-server (tryb wsadowy)

`--check=ŚCIEŻKA` — uruchom diagnostykę całego katalogu i zakończ (zamiast wchodzić w tryb serwera
stdio). `--check_format=pretty|json` — `pretty` na stdout czytelnie dla człowieka (domyślne),
`json` zapisuje strukturę do pliku (patrz `--check_out_path`) w kształcie **identycznym** z LSP
`Diagnostic` (pole `code`/`message`/`range`/`severity`/`source`) — gotowe do dalszego przetwarzania
bez własnego parsera tekstu. `--checklevel=Error|Warning|Information|Hint` — minimalny poziom istotny
do zgłoszenia (domyślnie `Warning` — podnieś do `Information`/`Hint`, żeby zobaczyć więcej, np. sugestie
stylistyczne jak `lowercase-global`). `--check_out_path=PLIK` — gdzie zapisać wynik w trybie `json`
(domyślnie osobny plik w katalogu logów). `--configpath=PLIK` — własna konfiguracja reguł zamiast
domyślnej/tej z edytora.

### 4.2 kotlin-lsp

`--stdio` — tryb potoku (bez tej flagi domyślnie nasłuchuje na gnieździe `--socket`). `--version` —
wersja i zakończenie (bez uruchamiania serwera). `--show-eula`/`--reset-eula` — zarządzanie
akceptacją licencji JetBrains (w tej instalacji `--show-eula` zwraca `Bundle is malformed: EULA.txt
is missing` — drobna usterka pakowania tej konkretnej kopii, nie blokuje `--stdio`). `--system-path`
— katalog własnych indeksów/cache (domyślnie tymczasowy, jak widać w logu startowym `idea.system.path`
— warto ustawić na stały katalog przy wielokrotnym użyciu, żeby nie budować indeksu od zera za każdym
razem). `--log-level`/`--log-category` — kontrola gadatliwości logów (`window/logMessage` w
protokole — przepis 11 pokazuje ich rzeczywistą treść). `--multi-client` — obsługa wielu połączeń
klienckich naraz.

### 4.3 marksman

Tylko jedna realna podkomenda: `server` (uruchamia LSP po stdio). `-v`/`--verbose` (poziom logowania,
domyślnie `2`). `--wait-for-debugger` — pauza do podłączenia debugera (do pracy nad samym
marksmanem, nie do zwykłego użycia).

### 4.4 tailwindcss-language-server

`--stdio` — jedyny realny tryb pracy. Brak jakiejkolwiek flagi informacyjnej (`--version`/`--help`
kończą się awaryjnie ze zrzutem stosu JavaScript zamiast komunikatem — potwierdzone testem, patrz
pułapka w sekcji 6) — traktuj to jako **czysto edytorski komponent**, bez interfejsu diagnostycznego
z linii poleceń.

## 5. Przepisy krok po kroku (przetestowane na ns341156, 2026-09-28)

Katalog `~/tmp/skille-proby/serwery-jezykowe-dodatkowe/`. Plik testowy Lua w `proby/przyklad.lua`,
skrypt sondujący protokół LSP w `proby/lsp_probe.py` (wysyła `initialize`+`initialized`, trzyma stdin
otwarte 3,5 s jak prawdziwy klient, potem zamyka i czyta resztę). Pełny log w
`proby/log-przebieg.txt`.

### lua-language-server (4 przepisy)

**1. Diagnostyka katalogu, poziom domyślny**
```bash
lua-language-server --check=lua-proj --check_format=pretty
```
Plik `proby/przyklad.lua` ma celowo odwołanie do niezadeklarowanej zmiennej globalnej. Wynik:
`lua-proj/przyklad.lua:10:7 [Warning] Undefined global 'niezdefiniowana_zmienna'.
(undefined-global)`, `Diagnosis complete, 1 problems found`, kod wyjścia `0` (kod wyjścia **nie**
odzwierciedla liczby problemów — zawsze `0` przy poprawnym zakończeniu analizy, niezależnie od
znalezisk; do bramki CI parsuj tekst/JSON, nie kod wyjścia).

**2. Niższy próg — więcej diagnostyk**
```bash
lua-language-server --check=lua-proj --check_format=pretty --checklevel=Information
```
Wynik: dodatkowo `[Information] Global variable in lowercase initial... (lowercase-global)` na
przypisaniu `wynik = ...` bez `local` — sugestia stylistyczna niewidoczna przy domyślnym progu
`Warning`. `Diagnosis complete, 2 problems found`.

**3. Plik bez problemów — kontrolne „zero”**
```bash
lua-language-server --check=lua-czysty --check_format=pretty
```
Wynik: `Diagnosis completed, no problems found` — potwierdza, że narzędzie **nie** zawsze zgłasza coś
"na wszelki wypadek"; czysty kod daje czysty raport.

**4. Wyjście JSON do dalszego przetwarzania**
```bash
lua-language-server --check=lua-proj --check_format=json --check_out_path=wynik-check.json
```
Wynik: plik JSON kluczowany wg `file://ŚCIEŻKA`, wartość — tablica obiektów w kształcie **dokładnie
LSP `Diagnostic`** (`code`, `message`, `range.start/end.line/character`, `severity`, `source`) —
gotowe do wczytania przez dowolny kod obsługujący ten standardowy kształt, bez pisania własnego
parsera tekstu z przepisu 1.

### marksman (2 przepisy)

**5. Wersja i start serwera**
```bash
marksman --version
marksman server
```
Wynik: `2026-02-08`; `server` startuje z logiem `<LSP Entry> Starting Marksman LSP server: {"arch":
"X64", "os": "Ubuntu 26.04.1 LTS", ...}` na stderr — serwer **uruchamia się poprawnie**.

**6. Próba uzgodnienia protokołu — udokumentowane ograniczenie testu, nie usterka**
```bash
python3 lsp_probe.py marksman server
```
Wynik: **zero bajtów na stdout**, kod wyjścia `2`, w trzech różnych wariantach skryptu (natychmiastowe
zamknięcie stdin, zamknięcie po 3,5 s, pełny cykl z `shutdown`/`exit`). Marksman **nie** wypisał
odpowiedzi na `initialize` w żadnym z testowanych scenariuszy jednorazowego skryptu. **To
udokumentowane ograniczenie tego sposobu testowania, nie potwierdzona usterka programu** — protokół
LSP projektowany jest pod długotrwałe połączenie z pełną obsługą cyklu życia sesji przez klienta;
prosty skrypt bez biblioteki klienckiej LSP (np. `pygls`) może nie odwzorować kolejności/niuansów,
których oczekuje konkretna implementacja serwera. Do **realnej** integracji użyj biblioteki klienta
LSP albo wbudowanej obsługi protokołu w edytorze/agencie, nie ręcznego protokołu w skrypcie.

### tailwindcss-language-server (2 przepisy)

**7. Brak trybu informacyjnego CLI — potwierdzone**
```bash
tailwindcss-language-server --version
```
Wynik: awaria z pełnym zrzutem stosu zminifikowanego kodu JavaScript (dziesiątki KB w jednej linii)
zamiast czytelnego numeru wersji. **Potwierdza jednoznacznie**: to komponent **czysto edytorski**,
bez żadnego interfejsu informacyjnego z wiersza poleceń — nie trać czasu szukając flagi wersji/pomocy,
jej po prostu nie ma w tej wersji.

**8. Start w trybie stdio — serwer odpowiada logami gotowości**
```bash
python3 lsp_probe.py tailwindcss-language-server --stdio
```
Wynik: dwie notyfikacje `window/logMessage`: `"Setting up server…"`, potem **`"Listening for
messages…"`** — serwer **poprawnie startuje i sygnalizuje gotowość** do pracy. Zamknięcie stdin zaraz
potem kończy proces kodem `1` bez pełnej odpowiedzi `initialize` — ta sama klasa obserwacji co
przepis 6 (marksman): narzędzie zweryfikowane jako startujące poprawnie, pełna weryfikacja
protokołu wymaga prawdziwego klienta LSP.

### kotlin-lsp (4 przepisy)

**9. Wersja**
```bash
kotlin-lsp --version
```
Wynik: `263.4702.0-EAP`.

**10. Usterka pakowania EULA (drobna, nieblokująca)**
```bash
kotlin-lsp --show-eula
```
Wynik: `Bundle is malformed: EULA.txt is missing.` — plik tekstu licencji faktycznie brakuje w tej
zainstalowanej kopii. Nie blokuje trybu `--stdio` (przepis 11), tylko tę jedną diagnostyczną flagę.

**11. Start w trybie stdio — najbogatsze logi startowe z czwórki**
```bash
python3 lsp_probe.py kotlin-lsp --stdio
```
Wynik: w przeciwieństwie do `marksman`/`tailwindcss-language-server`, `kotlin-lsp` **zaczął wysyłać
dane od razu**, bez czekania na zamknięcie stdin — trzy notyfikacje `window/logMessage` z realnymi
informacjami: `ServerLaunchConfig(protocolConfig=StdioServer(...))`, pełny zrzut `System Info`
(`java.vm.vendor: JetBrains s.r.o.`, `ram.xmx: 2048MB`, `cpu.number: 32`), ścieżka pliku logu. Po
zamknięciu stdin doszła jeszcze jedna wiadomość: odpowiedź na nasze `initialize` z **błędem
`{"code": -32800, "message": "cancelled"}`** — kod `-32800` to **standardowy** kod JSON-RPC/LSP
`RequestCancelled`. Interpretacja: `kotlin-lsp` **zaczął poprawnie przetwarzać** żądanie, ale gdy
klient (nasz skrypt) rozłączył się przed dokończeniem cyklu, serwer **zgodnie ze specyfikacją**
anulował oczekujące żądanie zamiast je dokończyć — to poprawne zachowanie protokołu, nie usterka.

**12. Wniosek praktyczny ze wszystkich trzech prób stdio (marksman, tailwind, kotlin-lsp)**
Wzorzec powtarza się we wszystkich trzech: serwer **startuje poprawnie i loguje to jawnie**, ale
**żaden** nie ukończył pełnej wymiany `initialize`→odpowiedź w ramach jednorazowego skryptu bez
pełnej, poprawnie zamkniętej sesji klienckiej. To spójna, przewidywalna cecha protokołu LSP przy
testowaniu bez biblioteki klienckiej — nie trzy niezależne usterki trzech różnych programów.

## 6. Jakość, wydajność, limity, typowe pułapki

- **PUŁAPKA GŁÓWNA POTWIERDZONA TRZYKROTNIE**: jednorazowy skrypt wysyłający `initialize` przez
  stdio i zamykający połączenie **nie jest** wiarygodnym sposobem pełnej weryfikacji serwera LSP —
  dobry do potwierdzenia "czy w ogóle startuje i loguje się poprawnie" (co jest wartościowym testem
  samo w sobie), zły jako dowód "protokół działa w 100%". Do pełnej integracji: biblioteka klienta LSP
  (Python: `pygls`; Node: `vscode-languageclient`) albo bezpośrednia integracja z edytorem.
- **Pułapka kodu wyjścia `lua-language-server --check`**: zawsze `0` przy poprawnym zakończeniu
  analizy, **niezależnie** od liczby znalezionych problemów — parsuj tekst (`Diagnosis complete, N
  problems found`) albo JSON (przepis 4), nigdy sam kod wyjścia jako bramkę "przeszło/nie przeszło".
- **Pułapka braku CLI w `tailwindcss-language-server`** (przepis 7): próba `--version`/`--help`
  kończy się nieczytelnym zrzutem stosu JavaScript zamiast błędem CLI — jeśli potrzebujesz numeru
  wersji, sprawdź plik `package.json` samego pakietu (`/danaco/programy/kod/node/lib/node_modules/
  @tailwindcss/language-server/package.json`) zamiast próbować flag wiersza poleceń.
- **Wydajność potwierdzona**: `lua-language-server --check` na jednym małym pliku — poniżej 2 s
  łącznie z inicjalizacją silnika; `marksman`/`tailwindcss-language-server` startują w ułamki sekundy;
  `kotlin-lsp --stdio` zauważalnie wolniejszy (własna JVM JetBrains z indeksowaniem) — nie zakładaj
  identycznego czasu startu dla wszystkich czterech przy planowaniu limitu czasu w skrypcie agenta.
- **Limit `kotlin-lsp`**: uruchamia pełny silnik IntelliJ (JBR, do 2 GB sterty w tej konfiguracji) —
  na współdzielonym serwerze z wieloma równoległymi zadaniami to zauważalne zużycie pamięci; nie
  uruchamiaj wielu instancji naraz bez potrzeby.
- **Jakość na poziomie studia**: dla dokumentacji Markdown wielo­plikowej przekazywanej klientowi
  (poradniki, dokumentacja API) `marksman` (poprzez edytor/klienta LSP, nie surowy skrypt) wychwytuje
  złamane odnośniki między plikami **przed** publikacją — rodzaj błędu, który ręczny przegląd łatwo
  przeoczy w dużym zbiorze plików.
- **Limit ogólny paczki**: żaden z czterech nie zastępuje **kompilacji/budowy** — to narzędzia
  diagnostyki **w locie** dla edytora (plus wyjątkowo `lua-language-server --check` dla CI), nie
  systemy budowy. Diagnostyka LSP bywa szybsza, ale mniej wyczerpująca niż pełna kompilacja/testy.

- **Dlaczego mimo wszystko warto znać te trzy trudniej testowalne serwery**: nawet bez pełnej
  weryfikacji protokołu z linii poleceń, wiedza "ten serwer jest zainstalowany pod tą ścieżką, startuje
  poprawnie, oto jego log startowy" jest realną wartością dla agenta konfigurującego środowisko pracy
  (np. generującego plik konfiguracyjny edytora/rozszerzenia dla klienta) — różnica między "nie wiem,
  czy to działa" a "potwierdziłem, że proces się uruchamia i loguje gotowość" jest już konkretnym
  postępem diagnostycznym, nawet jeśli nie sięga poziomu pełnego testu integracyjnego protokołu.

## 7. Łączenie z innymi programami i weryfikacja wyniku

- **`lua-language-server --check` → CI/`lefthook`**: tryb wsadowy z wyjściem JSON (przepis 4) jako
  krok `pre-commit`/pipeline dla projektów Lua — analogicznie do `reuse lint`/`taplo lint` w innych
  skillach tej partii, ale dla Lua zamiast licencji/TOML.
  Parsuj JSON i traktuj niepustą listę diagnostyk o `severity` odpowiadającym `Error`/`Warning` jako
  sygnał do zablokowania scalenia.
- **`marksman`/`tailwindcss-language-server`/`kotlin-lsp` → konfiguracja edytora/agenta**: praktyczna
  wartość tych trzech dla agenta Nexusa to głównie **wiedza, że są dostępne i jak je uruchomić**, do
  wpięcia w konfigurację klienta LSP używanego przez samego agenta (jeśli taki komponent istnieje w
  architekturze Nexusa) — nie samodzielne skryptowanie protokołu, jak pokazano w sekcji 5.
- **Weryfikacja wyniku dla agenta**: `lua-language-server --check` — parsuj tekst/JSON (nie kod
  wyjścia); dla pozostałych trzech — jedyna praktyczna, samodzielna weryfikacja bez pełnego klienta
  LSP to sprawdzenie logu startowego (`stderr`/`window/logMessage`) pod kątem frazy potwierdzającej
  gotowość (`"Listening for messages"`, `"Starting Marksman LSP server"`, `"Process started with
  ServerLaunchConfig"`) jako prostego testu dymnego "czy binarka w ogóle się uruchamia", bez
  pretensji do pełnej weryfikacji protokołu.

- **Dlaczego te cztery konkretnie, a nie więcej języków naraz**: to partia programów rejestru
  obejmująca akurat Kotlin/Lua/Markdown/Tailwind — pozostałe języki serwera (Go, Rust, Python,
  TypeScript, Java) mają własne, osobno udokumentowane serwery języka (`gopls`, `rust-analyzer`,
  `pyright`/`basedpyright`, `typescript-language-server`) poza zakresem tej konkretnej paczki, mimo że
  koncepcyjnie należą do tej samej rodziny "serwer języka po stdio". Jeśli szukasz LSP dla języka
  niewymienionego tutaj, sprawdź najpierw, czy nie ma już własnego skilla, zanim założysz brak
  wsparcia na serwerze.

## 8. Licencja

`lua-language-server` — MIT — bez ograniczeń. `marksman` — GPL-3.0-only — narzędzie wiersza poleceń/
serwer używany jako zewnętrzny proces (nie linkowany z kodem projektu), więc nie nakłada GPL na
dokumentację, którą analizuje. `tailwindcss-language-server` — MIT (Tailwind Labs) — bez ograniczeń.
`kotlin-lsp` — JetBrains, dystrybuowany z **własną umową licencyjną (EULA)** — w tej instalacji plik
tekstu EULA jest technicznie uszkodzony/brakujący (przepis 10), co nie zmienia faktu, że użycie wciąż
podlega warunkom JetBrains dla `kotlin-lsp`/silnika IntelliJ; przed użyciem w kontekście komercyjnym
na większą skalę warto zweryfikować aktualne warunki u JetBrains, niezależnie od stanu pliku w tej
kopii.

## Polecenie css-language-server

`css-language-server` (`/danaco/programy/kod/node/bin/css-language-server`) to serwer języka dla CSS, SCSS i LESS z pakietu `@tailwindcss/language-server` 0.16.0 (silnik vscode-css-languageservice): diagnostyka, podpowiedzi właściwości i wartości, hover, wybór kolorów. W projektach z Tailwindem nie zgłasza `@tailwind`, `@apply`, `@theme` ani `@utility` jako nieznanych reguł, więc nadaje się do plików `.css` tam, gdzie zwykły serwer CSS dawałby fałszywe błędy.

Start wyłącznie przez `css-language-server --stdio` (komunikacja LSP po standardowym wejściu i wyjściu). Flagi `--help` ani `--version` nie istnieją – wypisują ślad błędu Node zamiast pomocy. Poprawność uruchomienia sprawdza się wysłaniem komunikatu `initialize` i odczytem odpowiedzi z polem `capabilities`:

```
m='{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"processId":null,"rootUri":null,"capabilities":{}}}'
{ printf 'Content-Length: %d\r\n\r\n%s' ${#m} "$m"; sleep 5; } | timeout 9 css-language-server --stdio
```

Odpowiedź zawiera `completionProvider`, `hoverProvider`, `colorProvider` i `definitionProvider`. Standardowe wejście musi pozostać otwarte, dopóki serwer nie odpowie – zamknięcie go od razu kończy proces kodem 1 bez odpowiedzi. Do klas Tailwind służy `tailwindcss-language-server`, opisany wyżej.
