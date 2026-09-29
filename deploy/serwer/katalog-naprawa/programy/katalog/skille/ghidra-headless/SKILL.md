---
name: ghidra-headless
description: >
  Ghidra uruchamiana bez okna (analyzeHeadless/ghidra-headless) do analizy binarek bez dostępu
  do kodu źródłowego: wykrywanie funkcji, dekompilacja do czytelnego pseudo-C, uruchamianie
  własnych i wbudowanych skryptów analitycznych (Java, GhidraScript), eksport wyników do plików
  tekstowych/JSON. Sięgaj po ten skill, gdy zadanie brzmi „co robi ta zamknięta biblioteka .so",
  „dlaczego binarka bez źródeł się wywala", „zdekompiluj mi tę funkcję", „wypisz listę funkcji z
  pliku wykonywalnego", „przeanalizuj firmware/plik ELF/PE bez symboli" — czyli inżynieria
  odwrotna kodu natywnego (C/C++/Rust/Go skompilowanego), różna od dekompilacji Javy/Androida
  (do tego `apktool`/`jadx`, skill `dekompilacja-android`).
license: >
  Apache License 2.0 (National Security Agency / Ghidra open source project) — potwierdzone
  plikiem LICENSE w katalogu instalacji; wolna, komercyjna bez ograniczeń.
---

# ghidra-headless — analiza i dekompilacja binarek bez okna

## 1. Do czego służy i kiedy sięgać

Ghidra to pakiet do inżynierii odwrotnej (disasembler + dekompiler + framework skryptowy)
rozwijany przez amerykańską agencję NSA i wydany jako open source. `ghidra-headless` to jej tryb
**bez interfejsu graficznego** (`support/analyzeHeadless`), który na serwerze bez ekranu robi to
samo, co pełna Ghidra w oknie: importuje plik binarny, rozpoznaje format (ELF, PE, Mach-O, surowe
DEX, firmware), uruchamia automatyczną analizę (rozpoznanie funkcji, typów, odwołań,
demontaż stringów) i pozwala uruchomić dowolny skrypt Javy (`GhidraScript`) na przeanalizowanym
programie — do wypisania listy funkcji, wyeksportowania dekompilacji, zmiany nazw, wyszukania
wzorca kodu itd.

**Mocne strony:**
- Rozpoznaje dziesiątki formatów i architektur (x86/x86-64, ARM/AArch64, MIPS, RISC-V, DEX, Java
  class, firmware routerów) bez ręcznego wskazywania szczegółów — sam dobiera loader i parę
  procesor/kompilator (widoczne w logu jako `Using Language/Compiler: x86:LE:64:default:gcc`).
- Dekompiler Ghidry generuje czytelny pseudo-C nawet z binarki **bez żadnych symboli** — gorzej
  nazwane zmienne/funkcje (`FUN_00101100`), ale logika (pętle, warunki, wywołania) jest
  odczytywalna.
- Gdy binarka ma dołączone DWARF (typowe dla `gcc -g`), Ghidra **automatycznie** odczytuje
  oryginalne nazwy funkcji, zmiennych i typów — potwierdzone testem (sekcja 6, przepis 1).
- Framework skryptowy (setki gotowych skryptów w `ghidra_scripts/`, plus własne skrypty Javy
  kompilowane w locie) pozwala zautomatyzować dowolną analizę bez klikania w GUI.
- `-process` na już zaimportowanym projekcie pozwala uruchamiać kolejne skrypty **bez ponownego
  wykonywania kosztownej automatycznej analizy** (przepis 5) — kluczowe przy iteracyjnej pracy.

**Kiedy NIE używać i czym zastąpić:**
- Plik to APK/DEX/JAR i chodzi o czytelny kod **Javy** (nie pseudo-C) → `jadx` (skill
  `dekompilacja-android`) daje dużo czytelniejszy wynik dla bytecode’u JVM/Dalvik, bo odtwarza
  prawdziwą strukturę języka Java, nie pseudo-C.
- Chodzi tylko o rozpakowanie zasobów/manifestu APK do ponownego złożenia → `apktool` (ten sam
  skill co jadx) — Ghidra nie rozumie formatu APK jako całości (manifestu, zasobów), tylko
  pojedyncze pliki `.dex`/`.so` w środku.
- Wystarczy lista symboli/sekcji bez dekompilacji → szybciej i prościej `nm`, `objdump -d`,
  `readelf -a` (narzędzia binutils, jeśli dostępne) albo `jdeps`/`javap` dla bytecode’u Javy —
  Ghidra ma sens, gdy potrzebna jest **dekompilacja** (odtworzenie logiki wysokopoziomowej), nie
  tylko surowa lista.
- Analiza interaktywna z podglądem grafu wywołań, ręcznym retypowaniem struktur, debugowaniem na
  żywo → to domena pełnej Ghidry w oknie, poza zasięgiem piaskownicy bez ekranu (patrz sekcja 3).
- Duplikacja kodu / lint / statyczna analiza kodu **źródłowego** (nie binarnego) → `semgrep`,
  `eslint`, `staticcheck` i inne narzędzia z kategorii „Kod" w rejestrze serwera — zupełnie inna
  klasa zadania.

## 2. Uruchamianie na serwerze Nexusa

Polecenie `ghidra-headless` jest w `PATH` (`/danaco/programy/bin/ghidra-headless`) i wywołuje
wprost `support/analyzeHeadless` zainstalowanej Ghidry z dołączonym JDK 21:

```
ghidra-headless -help 2>&1 | head -3
# openjdk version "21.0.12.1" 2026-08-18 LTS
# OpenJDK Runtime Environment Temurin-21.0.12.1+1 (build 21.0.12.1+1-LTS)
# OpenJDK 64-Bit Server VM Temurin-21.0.12.1+1 (build 21.0.12.1+1-LTS, mixed mode)
```

Wersja zainstalowana (potwierdzona `Ghidra/application.properties`): **12.1.4 PUBLIC**, katalog
instalacji `/danaco/programy/kod/ghidra/program/ghidra_12.1.4_PUBLIC`. Skrypty wbudowane leżą w
podkatalogach `Ghidra/Features/*/ghidra_scripts/`, `Ghidra/Processors/*/ghidra_scripts/` —
dziesiątki gotowych narzędzi (m.in. `Ghidra/Features/Base/ghidra_scripts/`). JDK używane przez
Ghidrę to dedykowane `/danaco/programy/kod/java/jdk-21` (nie systemowe `java`), ustawiane
automatycznie przez wrapper — nie trzeba go wskazywać ręcznie.

Program nie potrzebuje żadnych modeli AI ani danych z sieci — cała analiza jest lokalna
(rozpoznawanie procesora/kompilatora, biblioteki wzorców FunctionID itd. są wbudowane w
instalację). Jedyny zewnętrzny zasób to opcjonalne bazy danych BSim (wyszukiwanie podobieństw
funkcji między binarkami) — poza zakresem tego skilla, nieużywane w przepisach poniżej.

**Format wywołania** (patrz też `-help`):
```
ghidra-headless <katalog_projektu> <nazwa_projektu>[/<folder>] \
  [-import <plik>|<katalog> | -process [<plik_projektu>]] \
  [-scriptPath "<ścieżka1>;<ścieżka2>"] [-postScript <Skrypt.java> [argumenty...]] \
  [-deleteProject] [-readOnly] [-overwrite] [-noanalysis] [-max-cpu N] \
  [-analysisTimeoutPerFile SEKUNDY]
```
`<katalog_projektu>` **musi być ścieżką bez elementu `..`** — Ghidra odrzuca nazwy zaczynające się
od kropki na dowolnym poziomie ścieżki projektu (`Path element starting with '.' is not
permitted`, potwierdzone testem). Używaj ścieżki bezwzględnej albo czysto zstępującej względnej
(`./moj_projekt` działa, `../moj_projekt` **nie działa**).

## 3. Warunki pracy agenta

Dokładny tekst z instrukcji Nexusa (`_zrodla/srodowisko-pracy-agenta.txt`, sekcja „Środowisko
pracy"):

> run_program uruchamia program w piaskownicy. Widzi: katalog roboczy zadania (bieżący katalog,
> do zapisu; znika po zadaniu, a nowe pliki wracają jako wyniki), /danaco/programy z programami,
> modelami i materiałami, /usr i /etc — te trzy tylko do odczytu — oraz własny /tmp. Z parametrem
> `strona` dochodzi szkic strony w `strona/`, z `projekt` projekt modułu Kod w `projekt/` (tylko do
> odczytu). Nie widzi plików innych kont, danych i usług Nexusa (baza, chmura, poczta), kodu
> serwera ani kluczy — nie szukasz ich.
> Sieć tylko przez pośrednika: adresy publiczne na portach 80 i 443 (pakiety, dane, API). Sieci
> prywatne, usługi i adresy serwera oraz inne porty dostają odmowę. Przeglądarce podajesz
> `--proxy-server=http://127.0.0.1:3128`.
> Liczy tylko procesor (wątków: {rdzenie}), bez karty graficznej: w programach z modelami
> wybierasz CPU (`--device cpu`), a liczbę wątków ustawiasz według tej liczby. Ciężkie modele
> serwer uruchamia po jednym, reszta czeka w kolejce; pamięć serwera jest wspólna, więc duże dane
> dzielisz na części.
> Limity run_program: czas `limit_s` domyślnie 600 s, najwyżej 3600 s; wyników najwyżej 40 plików
> (więcej — `jako_zip`) i razem 1,5 GB; `pliki_tekstowe` razem do 200 000 znaków; z wyjścia
> programu wraca ostatnie 6000 znaków — długie dzienniki zapisuj do pliku.
> Modele AI leżą w {modele} (według dziedzin: obraz, wideo, lektor, muzyka…) i programy biorą je
> z dysku, bez pobierania. Materiały do projektów (kroje, ikony, szablony, grafika, dźwięki, 3D)
> leżą w {zasoby}.
> Ekranu serwera w piaskownicy nie ma: program z oknem uruchamiasz przez `xvfb-run -a`, który daje
> mu własny ekran na czas wywołania.
> Kosza też nie ma: `rm` kasuje od razu, ale tylko w katalogu roboczym. Pliki użytkownika
> dostajesz jako kopie, więc oryginałów w rozmowie i w chmurze nie zmienisz ani nie usuniesz.

(`{rdzenie}` = liczba wątków CPU faktycznie dostępnych zadaniu; `{modele}` = `/danaco/programy/modele`;
`{zasoby}` = `/danaco/programy/zasoby` — oba katalogi są na ns341156; dla `ghidra-headless` żadne z nich
nie są potrzebne, analiza jest
samowystarczalna.)

**Co to znaczy konkretnie dla Ghidry — trzy rzeczy sprawdzone testem, nie z dokumentacji:**

1. **Ghidra domyślnie pisze poza katalog roboczy zadania — trzeba to przekierować.** Bez żadnej
   konfiguracji Ghidra zapisuje ustawienia i logi w katalogu domowym konta systemowego
   (`$HOME/.config/ghidra/ghidra_12.1.4_PUBLIC/...`, ustalanym przez JVM z bazy `passwd`, **nie**
   ze zmiennej środowiskowej `HOME` — potwierdzone testem: nadpisanie `HOME=` w powłoce nie
   zmieniło ścieżki `user.home` widzianej przez JVM) oraz cache plikowy w
   `/var/tmp/<uzytkownik>-ghidra`. W piaskownicy agenta katalog domowy konta może nie być
   zapisywalny (widoczny jest tylko katalog roboczy zadania, `/usr`, `/etc` i własny `/tmp`) — bez
   przekierowania Ghidra może się wysypać na starcie. **Rozwiązanie potwierdzone testem:** Ghidra
   honoruje standardowe zmienne `XDG_CONFIG_HOME` i `XDG_CACHE_HOME` (mechanizm opisany wprost w
   `support/launch.properties`) — ustaw obie na podkatalogi katalogu roboczego **przed** każdym
   wywołaniem:
   ```
   export XDG_CONFIG_HOME="$PWD/.ghidra-config"
   export XDG_CACHE_HOME="$PWD/.ghidra-cache"
   mkdir -p "$XDG_CONFIG_HOME" "$XDG_CACHE_HOME"
   ```
   Test potwierdzający: po ustawieniu obu zmiennych plik `application.log` w prawdziwym katalogu
   domowym konta miał dokładnie ten sam znacznik czasu sprzed testu — Ghidra rzeczywiście niczego
   tam nie zapisała, cała aktywność trafiła do `$XDG_CONFIG_HOME`/`$XDG_CACHE_HOME`. Skrypt
   `scripts/analizuj.sh` dołączony do tego skilla robi to automatycznie.
2. **Wyjście Ghidry regularnie przekracza limit 6000 znaków `run_program`.** Sam log automatycznej
   analizy jednego małego pliku to kilkaset linii (rozpoznanie loadera, lista przeanalizowanych
   analizatorów z czasami, ostrzeżenia dekompilatora) — zawsze przekierowuj `stdout`/`stderr` do
   pliku (`> log.txt 2>&1`) i czytaj z pliku selektywnie (`grep`, `tail`), nigdy nie polegaj na
   tym, co wróci bezpośrednio z wywołania.
3. **Brak GPU jest tu bez znaczenia** — Ghidra (dekompilator, analizator wzorców) działa
   wyłącznie na CPU niezależnie od platformy; jedyny limit praktyczny to czas (`limit_s`) i pamięć
   wspólna serwera. Domyślny limit sterty Ghidry w trybie headless to **2 GiB na proces**
   (`MAXMEM_DEFAULT=2G` w `support/analyzeHeadless`, zmniejszony celowo względem trybu z oknem,
   żeby dało się odpalić kilka instancji równolegle) — dla plików rzędu megabajtów to zapas z
   dużym marginesem; dla bardzo dużych binarek (setki MB, np. firmware) rozważ podniesienie przez
   `GHIDRA_MAXMEM`/`GHIDRA_HEADLESS_MAXMEM` w środowisku wywołania, pamiętając o wspólnej pamięci
   serwera.

Dla realnych (nietrywialnych) binarek czas analizy jest trudny do przewidzenia z góry — traktuj
`ghidra-headless` jako proces potencjalnie długotrwały i zawsze opakuj go w `timeout` (np.
`timeout 900 ghidra-headless ...`), dodatkowo z `-analysisTimeoutPerFile` jako wewnętrznym
zabezpieczeniem na poziomie pojedynczego pliku (przepis 15). **Uwaga o przepisach poniżej:**
`flock`/`nice`/`ionice` widoczne w przepisie 1 to konwencja przyjęta przy TESTOWANIU tego skilla
na współdzielonym serwerze ns341156 (gdzie równolegle pracuje kilkunastu autorów) — agent Nexusa
działa we własnej, odizolowanej piaskownicy zadania i nie potrzebuje międzyprocesowej blokady;
sam `timeout` (i tak już otoczony twardym limitem `limit_s` samego `run_program`) wystarcza jako
zabezpieczenie w produkcyjnym użyciu.

## 4. Przegląd opcji istotnych w praktyce

| Opcja | Działanie |
|---|---|
| `-import <plik lub katalog>` | Importuje nowy plik (albo wszystkie pliki katalogu) do projektu i uruchamia analizę. |
| `-process [<nazwa>]` | Otwiera **już istniejący** plik w projekcie zamiast importować od nowa — bez ponownej analizy, jeśli dodasz `-noanalysis` (przepis 5). Bez argumentu przetwarza wszystkie pliki projektu. |
| `-scriptPath "<ścieżka>"` | Dodatkowe katalogi ze skryptami (obok wbudowanych `ghidra_scripts/`); wiele ścieżek oddziela się średnikiem. |
| `-postScript <Nazwa.java> [argumenty]` | Uruchamia skrypt **po** automatycznej analizie; argumenty trafiają do `getScriptArgs()` w skrypcie (przepisy 1–3, 9). Można podać wielokrotnie — skrypty wykonają się w podanej kolejności. |
| `-preScript` | Jak wyżej, ale **przed** automatyczną analizą (np. do wymuszenia własnych ustawień analizatorów) — nieużywane w przepisach poniżej, ale dostępne analogicznie. |
| `-deleteProject` | Usuwa cały projekt (katalog `.rep` + plik `.gpr`) po zakończeniu — kluczowe w piaskownicy, żeby nie zostawiać śmieci po jednorazowej analizie. |
| `-overwrite` | Pozwala ponownie zaimportować plik, który już istnieje w projekcie pod tą samą ścieżką (bez tego — patrz pułapka w przepisie 6). |
| `-readOnly` | Analizuje, ale **nie zapisuje** zmian do projektu — dobre przy jednorazowym spojrzeniu na plik, którego nie chcesz trzymać w projekcie na dysku. |
| `-noanalysis` | Pomija automatyczną analizę (przy `-import`: import „na surowo", bez rozpoznawania funkcji; przy `-process`: pomija ponowną analizę już przeanalizowanego programu — patrz przepis 5). |
| `-max-cpu <N>` | Ogranicza liczbę wątków używanych przez analizatory równoległe — przydatne na współdzielonym serwerze, żeby nie zająć wszystkich rdzeni. |
| `-analysisTimeoutPerFile <s>` | Twardy limit czasu analizy **pojedynczego pliku** — przy imporcie katalogu z wieloma plikami chroni przed utknięciem na jednym trudnym binarium. |
| `-processor <ID języka>` | Wymusza konkretny procesor/wariant (np. dla surowego firmware bez nagłówka, którego loader nie rozpozna sam). |
| `-loader <nazwa>` | Wymusza konkretny loader (format pliku) zamiast automatycznego rozpoznania. |
| `-log <plik>` | Ścieżka do pliku dziennika Ghidry (niezależnie od przekierowania `stdout`/`stderr` powłoki). |

## 5. Skrypty analizy — jak je pisać i uruchamiać

Skrypt to zwykła klasa Javy dziedzicząca po `ghidra.app.script.GhidraScript`, kompilowana w locie
przy starcie (nie trzeba nic budować ręcznie). W metodzie `run()` dostępne są m.in.:
- `currentProgram` — analizowany program (`Listing`, `FunctionManager`, `SymbolTable`...),
- `monitor` — wskaźnik postępu/anulowania (przekazywany dalej do długich operacji),
- `getScriptArgs()` — tablica argumentów podanych po nazwie skryptu w `-postScript`,
- `println(String)` — log widoczny w wyjściu `ghidra-headless`,
- funkcje `askXxx(...)` (np. `askFile`) — w GUI pokazują okno dialogowe, **w trybie headless
  konsumują kolejny argument skryptu z listy `-postScript`** zamiast pytać interaktywnie
  (potwierdzone testem, przepis 9) — dzięki temu gotowe skrypty pisane pierwotnie pod GUI często
  działają headless bez zmian, o ile poda się im argumenty w tej samej kolejności, w jakiej
  wywołują kolejne `askXxx`.

Dwa własne skrypty dołączone w `scripts/` tego skilla (gotowe do skopiowania i użycia wprost przez
`-scriptPath`):
- **`EksportDekompilacji.java`** — iteruje po wszystkich funkcjach programu, uruchamia
  `DecompInterface` i zapisuje pseudo-C każdej funkcji do pliku tekstowego (pierwszy argument
  skryptu = ścieżka pliku wyjściowego). Użyty w przepisach 1, 5, 10.
- **`ListaFunkcji.java`** — zapisuje płaską listę funkcji (nazwa, adres, rozmiar w bajtach, liczba
  parametrów) w formacie TSV, łatwym do dalszego przetwarzania `awk`/`cut`/`grep` bez parsowania
  JSON. Użyty w przepisach 3, 11.
- **`analizuj.sh`** — gotowy skrypt powłoki spinający całość (przekierowanie `XDG_*`, wywołanie
  `ghidra-headless` z `EksportDekompilacji.java`, sprawdzenie logu pod kątem `ERROR REPORT`,
  czytelny komunikat sukces/porażka). Użycie: `scripts/analizuj.sh <plik> <katalog_roboczy>
  [plik_wyjściowy.txt]`.

Ghidra ma też dziesiątki **wbudowanych** skryptów w `Ghidra/Features/*/ghidra_scripts/` — nie
trzeba podawać `-scriptPath` dla nich, wystarczy nazwa pliku w `-postScript` (przepisy 2, 9).

## 6. Przepisy krok po kroku (przetestowane na ns341156)

Materiał testowy: `prosty.c` (funkcje `silnia` — silnia rekurencyjnie, `suma_kwadratow`, `przywitaj`
z `printf`, `main`), skompilowany dwoma sposobami — `gcc -O0 -g` (z symbolami DWARF, 17 880 B) i
`gcc -O2 -s` (bez symboli, zoptymalizowany, 14 464 B) — oraz `libprosta.c` (`mnoz_i_dodaj`,
`czy_pierwsza`) jako biblioteka `.so` (`gcc -O2 -fPIC -shared`, 15 152 B), typowy odpowiednik
„zamkniętej biblioteki" z rejestru programu. Wszystkie polecenia poniżej zakładają, że
`XDG_CONFIG_HOME`/`XDG_CACHE_HOME` są już ustawione zgodnie z sekcją 3.

**1. Import + pełna analiza + własny skrypt eksportu dekompilacji wszystkich funkcji**
```
flock /sciezka/ciezki-proces.lock nice -n 19 ionice -c3 timeout 900 \
  ghidra-headless ./projekty test1 \
  -import ./src/prosty \
  -scriptPath ./scripts \
  -postScript EksportDekompilacji.java ./wyniki/dekompilacja-prosty.txt \
  -deleteProject \
  > ./wyniki/log-test1.txt 2>&1
```
**Wynik próby:** automatyczna analiza (27 analizatorów) zajęła **2 sekundy** (`Total Time 2 secs`
w logu); z DWARF Ghidra sama odtworzyła oryginalne nazwy — plik wyjściowy zawiera m.in.:
```c
long silnia(int n)
{
  long lVar1;
  if (n < 2) { lVar1 = 1; }
  else { lVar1 = silnia(n + -1); lVar1 = lVar1 * n; }
  return lVar1;
}
```
20 funkcji łącznie, potwierdzone dokładną listą nagłówków: 14 w głównej sekcji kodu (`_init`,
`_start`, `frame_dummy`, `deregister_tm_clones`, `register_tm_clones`,
`__do_global_dtors_aux`, trzy funkcje własne `silnia`/`suma_kwadratow`/`przywitaj`, `main`,
`_fini`, plus trzy cienkie wpisy PLT `FUN_00101020`/`__cxa_finalize`/`printf`) i 6 w bloku
`EXTERNAL` (`__libc_start_main`, `_ITM_deregisterTMCloneTable`, `printf`, `__gmon_start__`,
`_ITM_registerTMCloneTable`, `__cxa_finalize` — odpowiedniki symboli zewnętrznych, każdy z ciałem
1-bajtowym). Rzeczywisty czas
obliczeń Ghidry to tu ok. 1,2 s startu JVM + 2 s analizy + < 1 s dekompilacji skryptem — całość
zamyka się w kilka sekund `user` czasu CPU. **Uwaga o czasie ściany:** podczas testowania tego
skilla na współdzielonym ns341156 (gdzie równolegle pracowało kilkunastu autorów) `flock` czekający
na zwolnienie blokady przez inny ciężki proces potrafił wydłużyć czas rzeczywisty (`real`)
wielokrotnie względem czasu obliczeń — to kolejkowanie, nie wolna analiza. **W piaskownicy agenta
Nexusa `flock`/`nice`/`ionice` z polecenia powyżej są zbędne** (to nasza konwencja testowa, nie
mechanizm produkcyjny — patrz sekcja 3): wystarczy sam `timeout 900 ghidra-headless ...`.

**2. Wbudowany skrypt `CountSymbolsScript.java` (bez własnego `-scriptPath`)**
```
ghidra-headless ./projekty test2 -import ./src/prosty \
  -postScript CountSymbolsScript.java \
  -deleteProject > ./wyniki/log-test2.txt 2>&1
```
**Wynik próby:** kod wyjścia 0, log zawiera **30 linii** `CountSymbolsScript.java> <nazwa>`
wypisanych przez `println` w skrypcie — więcej niż 20 funkcji z przepisu 1, bo skrypt iteruje po
**całej tabeli symboli**, nie tylko funkcjach: obok `silnia`/`main`/`przywitaj` widać też symbole
dynamiczne sekcji ELF bez odpowiednika w kodzie (`__DT_GNU_HASH`, `__DT_SYMTAB`, `__DT_STRTAB`,
`__DT_RELA`, `__DT_JMPREL`, `_IO_stdin_used`...). Najprostszy możliwy przykład użycia gotowego,
wbudowanego skryptu bez pisania własnego kodu — ale pamiętaj, że „symbol" w Ghidrze to szersze
pojęcie niż „funkcja".

**3. Własny skrypt `ListaFunkcji.java` — eksport TSV**
```
ghidra-headless ./projekty test3 -import ./src/prosty \
  -scriptPath ./scripts -postScript ListaFunkcji.java ./wyniki/funkcje-prosty.tsv \
  -deleteProject > ./wyniki/log-test3.txt 2>&1
```
**Wynik próby:** plik TSV z nagłówkiem `nazwa adres rozmiar_bajtow liczba_parametrow` i 20
wierszami, np. `silnia	00101149	58	1`. Format płaski, gotowy do `awk -F'\t'` bez parsowania JSON —
przydatne, gdy agent chce dalej filtrować/sortować listę funkcji narzędziami tekstowymi serwera.

**4. Projekt trwały (bez `-deleteProject`) — przygotowanie pod pracę iteracyjną**
```
ghidra-headless ./projekty trwaly -import ./src/prosty > ./wyniki/log-test4.txt 2>&1
```
**Wynik próby:** katalog `projekty/trwaly.rep` (ok. 1,7 MB dla tego małego pliku) zostaje na
dysku — świadomie, żeby przepis 5 mógł otworzyć ten sam, już przeanalizowany program bez
powtarzania importu. W piaskownicy pamiętaj o wyczyszczeniu takich trwałych projektów na koniec
zadania (`rm -rf`), jeśli nie mają wrócić jako wynik.

**5. `-process` zamiast `-import` — ponowne uruchomienie skryptu bez powtarzania analizy**
```
ghidra-headless ./projekty trwaly -process prosty \
  -scriptPath ./scripts -postScript EksportDekompilacji.java ./wyniki/dekompilacja-ponowna.txt \
  -noanalysis > ./wyniki/log-test5.txt 2>&1
```
**Wynik próby:** log **nie zawiera** sekcji „AutoAnalysisManager" (analiza nie uruchomiła się
ponownie) — od razu `REPORT: Processing project file` → wykonanie skryptu → `Save succeeded for
processed file`. To właściwy wzorzec dla pracy iteracyjnej: zaimportuj i przeanalizuj **raz**
(przepis 4), potem odpalaj dowolną liczbę różnych skryptów przez `-process ... -noanalysis` —
każde uruchomienie oszczędza te 2+ sekundy (albo znacznie więcej dla dużych binarek) automatycznej
analizy.

**6. Pułapka: duplikat importu bez `-overwrite` — błąd, który NIE ustawia kodu wyjścia**
```
ghidra-headless ./projekty trwaly -import ./src/prosty > ./wyniki/log-test6.txt 2>&1
echo "kod wyjścia: $?"
```
**Wynik próby:** `kod wyjścia: 0`, ale log zawiera `ERROR REPORT: Found conflicting program file
in project: /prosty` i `ERROR REPORT: Import failed for file: ...`. **To jest najważniejsza
pułapka tego narzędzia**: `ghidra-headless` kończy proces kodem 0, nawet gdy import
pojedynczego pliku w środku się nie powiódł — błędy per-plik trafiają tylko do logu jako linie
`ERROR REPORT`, nie wpływają na kod wyjścia całego procesu (kod wyjścia ≠ 0 zdarza się tylko przy
błędach **krytycznych**, uniemożliwiających start, np. przepis 13). **Wzorzec bezpiecznej
weryfikacji w skrypcie agenta:**
```bash
ghidra-headless ... > log.txt 2>&1
if [ $? -ne 0 ] || grep -q "ERROR REPORT" log.txt; then
  echo "analiza nie powiodła się" >&2; exit 1
fi
```
Skrypt `scripts/analizuj.sh` robi to automatycznie.

**7. `-overwrite` — naprawa duplikatu z przepisu 6**
```
ghidra-headless ./projekty trwaly -import ./src/prosty -overwrite > ./wyniki/log-test7.txt 2>&1
```
**Wynik próby:** `REPORT: Import succeeded` — ponowna analiza (2 s) i zapis nadpisujący poprzednią
wersję pliku w projekcie.

**8. `-noanalysis` przy pierwszym imporcie — szybki import „na surowo"**
```
ghidra-headless ./projekty szybki -import ./src/prosty -noanalysis -deleteProject \
  > ./wyniki/log-test8.txt 2>&1
```
**Wynik próby:** import bez sekcji analizy w logu — plik trafia do projektu z rozpoznanym
formatem/architekturą, ale bez wykrytych funkcji/typów. Użyteczne, gdy chcesz tylko potwierdzić,
że Ghidra w ogóle rozpoznaje format pliku (loader, procesor), zanim zainwestujesz czas w pełną
analizę dużego binarium.

**9. Wbudowany `ExportFunctionInfoScript.java` — `askFile` w trybie headless konsumuje argument**
```
ghidra-headless ./projekty askfile -import ./src/prosty \
  -postScript ExportFunctionInfoScript.java ./wyniki/funkcje.json \
  -deleteProject > ./wyniki/log-test9.txt 2>&1
```
**Wynik próby:** skrypt (pisany pierwotnie pod GUI, wywołuje `askFile("Please Select Output
File", "Choose")`) w trybie headless **nie pyta interaktywnie**, tylko zużywa argument
`./wyniki/funkcje.json` podany po nazwie skryptu — potwierdzony, poprawny plik JSON:
```json
[{"name":"_init","entry":"00101000"},{"name":"FUN_00101020","entry":"00101020"}, ...
 {"name":"silnia","entry":"00101149"},{"name":"main","entry":"001011e6"}, ...]
```
Dzięki temu mechanizmowi wiele gotowych skryptów Ghidry pisanych z myślą o GUI da się uruchomić
headless bez żadnej modyfikacji kodu.

**10. Binarka bez symboli (`-O2 -s`) — jakość dekompilacji i wpływ optymalizacji**
```
ghidra-headless ./projekty stripped -import ./src/prosty-strip \
  -scriptPath ./scripts -postScript EksportDekompilacji.java ./wyniki/dekompilacja-stripped.txt \
  -deleteProject > ./wyniki/log-test10.txt 2>&1
```
**Wynik próby potwierdzony dwoma faktami:** (a) bez DWARF funkcje dostają nazwy generyczne
`FUN_00101100` zamiast `silnia`/`suma_kwadratow`/`przywitaj`; (b) **funkcji użytkownika jest
mniej** (11 zamiast 20) — `gcc -O2` wbudował (inline) `silnia`, `suma_kwadratow` i `przywitaj`
bezpośrednio w ciało `main`, więc w binarce **fizycznie nie ma już oddzielnych funkcji** do
zdekompilowania. To ogólna prawda o inżynierii odwrotnej zoptymalizowanych binarek: brak symboli
psuje tylko **nazewnictwo**, ale agresywna optymalizacja (inlining, łączenie bloków) psuje samą
**strukturę** — dekompilacja pokaże wtedy jedną dużą funkcję zamiast kilku małych, niezależnie od
narzędzia.

**11. Biblioteka dzielona `.so` — typowy przypadek „zamkniętej biblioteki"**
```
ghidra-headless ./projekty biblioteka -import ./src/libprosta.so \
  -scriptPath ./scripts -postScript ListaFunkcji.java ./wyniki/funkcje-lib.tsv \
  -analysisTimeoutPerFile 120 -deleteProject > ./wyniki/log-test11.txt 2>&1
```
**Wynik próby:** poprawnie rozpoznane obie funkcje eksportowane (`mnoz_i_dodaj`,
`czy_pierwsza`) obok standardowych funkcji startowych ELF (`_init`, `frame_dummy`,
`__do_global_dtors_aux`...) i wpisów PLT. Dokładnie ten scenariusz z rejestru programu
(„awaria w zamkniętej bibliotece" / „co robi ta binarka bez źródeł") — biblioteka `.so` importuje
się i analizuje identycznie jak plik wykonywalny, różni się tylko brakiem `main`.

**12. Import całego katalogu naraz — obsługa plików, które nie są rozpoznawalnymi binarkami**
```
ghidra-headless ./projekty katalog -import ./src -deleteProject > ./wyniki/log-test12.txt 2>&1
grep "REPORT" ./wyniki/log-test12.txt
```
**Wynik próby:** katalog `src/` zawierał pliki `.c` (źródła) obok skompilowanych `prosty`,
`prosty-strip`, `libprosta.so`. Log pokazuje **osobny wpis REPORT dla każdego pliku**: trzy
binarki dostały `Analysis succeeded`/`Import succeeded`, a oba pliki `.c` dostały `ERROR REPORT:
Import failed` (żaden loader nie rozpoznaje tekstu C jako formatu wykonywalnego). Import katalogu
nie przerywa się na pierwszym niepasującym pliku — kontynuuje z resztą i **znowu** kod wyjścia
całości pozostaje 0 mimo częściowych błędów (patrz przepis 6) — zawsze przeglądaj log pod kątem
`ERROR REPORT` osobno dla każdego oczekiwanego pliku wejściowego.

**13. Nieprawidłowy/nieistniejący skrypt — błąd faktycznie krytyczny (kontrast z przepisem 6)**
```
ghidra-headless ./projekty blad -import ./src/prosty \
  -postScript NieIstniejacySkrypt.java -deleteProject > ./wyniki/log-test13.txt 2>&1
echo "kod wyjścia: $?"
```
**Wynik próby:** `kod wyjścia: 1`, log kończy się `ERROR Abort due to Headless analyzer error:
Invalid script: NieIstniejacySkrypt.java` i `java.lang.IllegalArgumentException`. W odróżnieniu od
przepisu 6 (błąd danych — plik już w projekcie) błąd **konfiguracji wywołania** (zła nazwa
skryptu) jest traktowany jako krytyczny i **faktycznie** kończy proces kodem ≠ 0 — Ghidra
weryfikuje istnienie/kompilowalność wszystkich podanych skryptów **przed** rozpoczęciem importu.

**14. `-max-cpu` i `-readOnly` razem — analiza „na podgląd" bez obciążania wszystkich rdzeni**
```
ghidra-headless ./projekty podglad -import ./src/prosty -max-cpu 2 -readOnly -deleteProject \
  > ./wyniki/log-test14.txt 2>&1
```
**Wynik próby:** `Total Time 2 secs` (ograniczenie do 2 wątków zamiast domyślnego, liczonego z
liczby rdzeni, nie wydłużyło zauważalnie analizy dla tak małego pliku), a log kończy się
jednoznacznym potwierdzeniem trybu podglądu: `REPORT: Discarded file import due to readOnly
option: /prosty` — plik został przeanalizowany, ale świadomie **nie zapisany** do projektu na
dysku. Kombinacja użyteczna na współdzielonym serwerze Nexusa, gdy zależy tylko na wyniku skryptu
(np. eksportowanym pliku), a nie na trzymaniu przeanalizowanego programu w projekcie.

**15. `-analysisTimeoutPerFile` jako zabezpieczenie przed utknięciem**
```
ghidra-headless ./projekty limit -import ./src/prosty -analysisTimeoutPerFile 60 -deleteProject \
  > ./wyniki/log-test15.txt 2>&1
```
**Wynik próby:** dla małego pliku limit 60 s nie ma znaczenia (analiza trwa 2 s), ale przy imporcie
katalogu z wieloma/większymi plikami (przepis 12) ten limit chroni przed sytuacją, w której jeden
trudny plik (dużo funkcji, agresywna obfuskacja) pochłania cały budżet czasu `run_program` kosztem
pozostałych plików w tej samej partii.

## 7. Jakość, wydajność, limity, pułapki — podsumowanie

- **Kod wyjścia procesu ≠ sukces analizy.** To najważniejsza, wielokrotnie potwierdzona testem
  zasada tego narzędzia (przepisy 6, 12 vs. 13) — zawsze przekierowuj log do pliku i sprawdzaj go
  pod kątem `ERROR REPORT`/`Abort due to Headless`, nie tylko `$?`.
- **Ustaw `XDG_CONFIG_HOME`/`XDG_CACHE_HOME` na podkatalogi katalogu roboczego** przed każdym
  wywołaniem (sekcja 3) — bez tego Ghidra próbuje pisać do katalogu domowego konta systemowego,
  który w piaskownicy zadania może nie być dostępny do zapisu.
- **Ścieżka projektu nie może zawierać elementu `..`** — używaj ścieżek bezwzględnych albo czysto
  zstępujących względnych.
- **Wydajność:** dla plików rzędu dziesiątek KB (typowe małe biblioteki, pojedyncze moduły)
  pełna analiza to 1–3 sekundy compute (potwierdzone wielokrotnie, `Total Time` w logu); narzut
  startu JVM to dodatkowe ok. 1 sekundy. Dla dużych binarek (kilkadziesiąt+ MB, dużo funkcji)
  czas rośnie nieliniowo — zawsze zakładaj `flock`/`timeout`/`-analysisTimeoutPerFile` dla
  materiału nieznanej wielkości, nigdy nie odpalaj bez limitu czasu na współdzielonym serwerze.
- **Praca iteracyjna = `-import` raz, potem `-process ... -noanalysis` wiele razy** (przepis 5) —
  unika powtarzania najdroższego etapu (automatycznej analizy) przy każdym kolejnym skrypcie.
- **Brak symboli psuje nazwy, agresywna optymalizacja psuje strukturę** (przepis 10) — komunikuj
  to klientowi wprost przy analizie binarek produkcyjnych/zoptymalizowanych: dekompilacja da
  logikę, nie zawsze da granice funkcji zgodne z oryginalnym kodem źródłowym.
- **`askXxx` w skryptach konsumuje argumenty pozycyjnie w trybie headless** (przepis 9) — kolejność
  argumentów po nazwie skryptu w `-postScript` musi odpowiadać kolejności wywołań `askXxx` w
  kodzie skryptu; przy więcej niż jednym wywołaniu `askXxx` w tym samym skrypcie zachowaj tę
  kolejność świadomie.
- **Import katalogu nie przerywa się na pierwszym błędzie** (przepis 12) — dobre do wsadowej
  analizy wielu plików na raz, ale wymaga sprawdzenia logu per plik, nie tylko ogólnego kodu
  wyjścia.
- **Ostrzeżenia `EXTERNAL block location`/`pcode error` przy dekompilacji wpisów PLT** (widoczne w
  każdym przepisie z pełną listą funkcji) są nieszkodliwym szumem — dotyczą technicznych wpisów
  łącznika (thunki do funkcji z bibliotek dzielonych, nierozpoznanych bez wskazania samych
  bibliotek), nie realnego kodu programu; nie traktuj ich jako błędu analizy.
- **Limit 2 GiB sterty w trybie headless** (sekcja 3) wystarcza z zapasem dla plików rzędu
  megabajtów; dla bardzo dużych binarek podnieś `GHIDRA_HEADLESS_MAXMEM` w środowisku wywołania.

## 8. Łączenie z innymi programami i weryfikacja wyniku

- **Przygotowanie materiału testowego lokalnie** (bez sieci): `gcc -O0 -g -o plik plik.c` (z
  symbolami, do porównań) albo `gcc -O2 -s -o plik plik.c` (bez symboli, realistyczny scenariusz
  „zamkniętej" binarki) — `gcc`/`cc`/`clang` są dostępne na serwerze.
- **Weryfikacja formatu przed analizą:** `file plik` (typ ELF/PE/Mach-O, bitowość, czy stripped) —
  szybka, tania kontrola przed uruchomieniem właściwej analizy Ghidrą.
- **Porównanie z wynikiem `jadx`/`apktool`:** jeśli plik okaże się DEX-em/APK-iem, a nie natywną
  binarką ELF/PE, przełącz się na skill `dekompilacja-android` — Ghidra co prawda potrafi
  importować `.dex`, ale `jadx` daje czytelniejszy wynik dla kodu Javy/Kotlina.
  Uwaga: import biblioteki dzielonej (jawa/rust/go po kompilacji natywnej) to jest właściwy,
  mocny obszar Ghidry, nie APK/DEX.
- **Weryfikacja wyniku skryptu:** licz linie `// ===` w eksporcie dekompilacji
  (`grep -c '^// ==='  plik.txt`) i porównaj z oczekiwaną liczbą funkcji z `nm -D
  plik.so 2>/dev/null | grep ' T '` albo z `ListaFunkcji.java` (TSV, przepis 3) — rozbieżność
  sygnalizuje, że import/analiza czegoś nie objęła (np. sekcja niestandardowa, obfuskacja).
- **Dalsza obróbka tekstowa wyniku:** `grep`, `awk`, `rg` na plikach TSV/pseudo-C wyjściowych —
  format płaski (TSV z przepisu 3) jest zaprojektowany specjalnie pod to.
- **Łańcuch pełnej diagnostyki „awaria w zamkniętej bibliotece":** `file biblioteka.so` (typ) →
  `scripts/analizuj.sh biblioteka.so ./robocze wynik.txt` (dekompilacja wszystkich funkcji) →
  `grep -B2 -A20 "nazwa_podejrzanej_funkcji" ./robocze/wynik.txt` (przegląd konkretnej funkcji) →
  w razie potrzeby powtórz z inną funkcją przez `-process ... -noanalysis` (przepis 5), bez
  ponownego importu.

## 9. Licencja

Ghidra: **Apache License 2.0**, projekt rządu USA (NSA) wydany jako open source (potwierdzone
plikiem `LICENSE` w katalogu instalacji: `/danaco/programy/kod/ghidra/program/ghidra_12.1.4_PUBLIC/LICENSE`)
— wolna, komercyjna bez ograniczeń, można używać, modyfikować i redystrybuować wyniki analizy bez
restrykcji licencyjnych. Brak modeli AI ani danych zewnętrznych z osobną licencją — cała
funkcjonalność (loadery, analizatory, dekompiler, biblioteka wzorców FunctionID) jest częścią tej
samej dystrybucji Apache 2.0.

## 10. Materiały uzupełniające

- `scripts/EksportDekompilacji.java` — gotowy skrypt eksportu dekompilacji wszystkich funkcji do
  pliku tekstowego (przepisy 1, 5, 10).
- `scripts/ListaFunkcji.java` — gotowy skrypt eksportu listy funkcji do TSV (przepisy 3, 11).
- `scripts/analizuj.sh` — gotowy skrypt powłoki spinający import + analizę + eksport +
  weryfikację logu w jednym poleceniu, bezpieczny w piaskownicy (przekierowanie `XDG_*`).
- `references/skrypty-ghidra-api.md` — ściągawka API `GhidraScript` (najczęściej potrzebne klasy
  i metody) oraz pełna tabela flag `analyzeHeadless` z `-help`.
- `proby/` — surowe fragmenty logów i wyników z przepisów powyżej (dowody przebiegu testów).
