# Pakiet katalogu programów serwera

Kopie plików z `/danaco/programy`, które zmieniono w naprawie katalogu (29.09 i 30.09.2026), oraz skrypty do ich
sprawdzenia, wgrania i odświeżenia. Katalog `programy/` odpowiada 1:1 ścieżkom pod `/danaco/programy`
(np. `programy/katalog/skille/tar/SKILL.md` → `/danaco/programy/katalog/skille/tar/SKILL.md`).

## Kierunek prawdy – serwer

`/danaco/programy` nie jest repozytorium git i to serwer jest źródłem prawdy. Pakiet z PR #31 (29.09, ok. 06:00)
zakładał, że nie ma `INDEKS.md`, a źródło kosza przepadło; tego samego dnia serwer poszedł inną drogą
(rejestr rozbity na pliki działowe, `katalog/INDEKS.md` odtworzony, źródło kosza w `/danaco/uslugi/kosz-fuse`),
więc dawne pliki pakietu (polecenie `programy`, `uzupelnienie.json`, README, 17 skilli) wycofano; zostają
w historii gita (commit 732208d). Obecny pakiet to kopie plików serwera zebrane z dziennika zmian.

## Skrypty

| Skrypt | Do czego |
|---|---|
| `wgraj.sh --sucho` | tabela: plik, suma pakietu, suma z `bazy.sha256`, suma na dysku, status (`zgodny`, `do-podmiany`, `serwer-nowszy`, `brak-na-serwerze`, `dowiazanie`) |
| `sudo bash wgraj.sh` | podmienia pliki, które na dysku są takie, jak w `bazy.sha256`; stara wersja jest w `<korzeń>/cache/wgraj-kopie/<data>` tylko do sprawdzenia wgrania: zgodna suma po zapisie kasuje ją od razu, niezgodna suma albo przerwanie przywraca plik z kopii (kod 1); plik zmieniony na serwerze po zebraniu pakietu zostaje i jest wypisany jako „serwer-nowszy” |
| `sudo bash wgraj.sh --przywroc` | dodatkowo zakłada pliki, których na dysku brakuje (odtworzenie po usunięciu, np. `danaco_zasoby.py`); plik wykonywalny w pakiecie (nakładka `bin/`) dostaje `0775`, pozostałe `0664` |
| `wgraj.sh --usun --sucho` | wykaz z `USUNIETE.tsv`: dla każdego polecenia `do-usuniecia`, `bez-zmian` (już usunięte) albo `brak-pliku-rejestru`; nic nie zapisuje |
| `sudo bash wgraj.sh --usun` | usuwa z rejestru (`<korzeń>/programy/katalog/rejestr/*.json`) wpisy z `USUNIETE.tsv`; osobny tryb, plików pakietu nie podmienia; idempotentny |
| `sudo bash zmiany-poza-plikami-r3.sh` | prawa blokady Fluttera (root:programy-zapis 0664 + ACL kont grupy) i nakładki `bin/flutter`, `bin/dart` w miejscu dowiązań; idempotentny |
| `sudo bash zmiany-poza-plikami-r4.sh` | prawa zapisu Fluttera do sprawdzenia wersji: `.git` i `bin/cache` dla grupy `programy-zapis` i ACL kont grupy; idempotentny |
| `sudo bash zmiany-poza-plikami-r5.sh` | osobne JDK 21 i LanguageTool 6.6 agenta w `/danaco/programy` (pobranie z kontrolą SHA-256 w miejsce dowiązań do `/danaco/uslugi`) i wspólna pamięć Bazela `/danaco/cache/bazelisk`; idempotentny |
| `sudo bash zmiany-poza-plikami-r6.sh` | osobne kopie PostgreSQL, Qdranta, Valkeya, FrankenPHP i Caddy agenta w `/danaco/programy/serwery` (kopiowane z instalacji usług po sprawdzeniu sum z `serwery-sumy.sha256`, w miejsce dowiązań do `/danaco/uslugi`) i nakładki `bin/` zamiast dowiązań; idempotentny |
| `zbierz.sh DZIENNIK.tsv` | odświeża pakiet ze stanu serwera według dziennika zmian (kolumny: czas, wykonawca, plik_serwera, dzialanie, kopia, uzasadnienie) i przelicza `bazy.sha256` |
| `sprawdz_bin.py`, `sprawdz_readme.py` | ścieżki w nakładkach `bin/` i README programów, których nie ma na dysku (ta sama reguła co test skilli) |
| `sprawdz_zasoby.py` | czy `danaco_zasoby.py` widzi zasoby serwera (test bramki wymaga ponad 1000) |

Zapisane pliki dopisują się do dziennika (`--dziennik PLIK`, domyślnie `<korzeń>/cache/wgraj-katalog-<data>.tsv`;
kolumna `kopia` ma „-”, bo kopia zapasowa nie zostaje po wgraniu). Zapis idzie w miejscu, więc plik zachowuje właściciela,
prawa i ACL. Zmienna `DANACO_KORZEN` (domyślnie `/danaco`)
pozwala próbować skryptów na kopii.

`programy/danaco/narzedzia/danaco_zasoby.py` to jedyna kopia pliku poza serwerem (usunięto go 29.09, kosz go już
nie ma); `zbierz.sh` zbiera go zawsze.

## Usunięcia z rejestru (`--usun`)

`wgraj.sh` bez `--usun` odtwarza tylko pliki. Wpisy rejestru, które usunięto z powodu programów nie do naprawienia,
wymienia `USUNIETE.tsv` (kolumny: `polecenie`, `plik_rejestru`, `powod`); tryb `--usun` powtarza te usunięcia na czystym
albo odtworzonym z pakietu serwerze. Tryb jest idempotentny: wpis, którego już nie ma, jest wypisany jako „bez zmian”.
Przed zmianą plik rejestru trafia do `<korzeń>/cache/wgraj-kopie/<data>/programy/katalog/rejestr/` tylko na czas
sprawdzenia zapisu (skrypt czyta plik z powrotem; zgodny odczyt kasuje kopię, błąd przywraca plik, a gdy i to się nie uda,
kopia zostaje, a skrypt podaje jej ścieżkę); zapis idzie w miejscu (właściciel, prawa i ACL pliku bez zmian), pod blokadą `/run/lock/danaco-katalog.lock` (zmienna `DANACO_BLOKADA`
wskazuje inną, np. w próbach), a każde usunięcie zapisuje się w dzienniku (`--dziennik`, wiersz `plik#polecenie`).
Plik o nietypowym formacie zapisu (inny niż `json.dumps(indent=2)`) skrypt zostawia i zgłasza błąd.
Po usunięciu przebuduj indeksy (`indeks-skilli.py`, `zbuduj_indeks.py`). Kolejność na czystym serwerze:
`sudo bash wgraj.sh --przywroc`, potem `sudo bash wgraj.sh --usun`, potem zmiany poza plikami.

## Zmiany poza plikami

Skrypty `zmiany-poza-plikami-*.sh` zapisują to, co nie jest plikiem pakietu. Nie są wywoływane z `--usun`:
pobierają pliki z sieci, instalują pakiety środowisk i wymagają roota, więc uruchamia się je świadomie,
osobnym poleceniem, gdy potrzeba powtórzyć zmianę na czystym serwerze:

- `sudo bash zmiany-poza-plikami-w4.sh` – jar PlantUML, pakiety środowisk, cel rustup, pamięć Hugging Face (część
  kroków ponawia pobrania, dlatego nie jest częścią `--usun`); na końcu wywołuje skrypty r3 i r4.
- `sudo bash zmiany-poza-plikami-r3.sh` – blokada Fluttera i nakładki `bin/flutter`, `bin/dart`.
- `sudo bash zmiany-poza-plikami-r4.sh` – prawa Fluttera do sprawdzenia wersji (`.git`, `bin/cache`).
- `sudo bash zmiany-poza-plikami-r5.sh` – JDK 21 i LanguageTool agenta, pamięć Bazela (opis niżej).
- `sudo bash zmiany-poza-plikami-r6.sh` – PostgreSQL, Qdrant, Valkey, FrankenPHP i Caddy agenta oraz ich nakładki `bin/`
  (opis niżej).

Cel będący na serwerze dowiązaniem (`bin/flutter`, `bin/dart` przed skryptem r3) `wgraj.sh` pomija ze statusem
`dowiazanie`: zapis w miejscu poszedłby przez dowiązanie i nadpisał plik programu w SDK. Dowiązanie na nakładkę
zamienia skrypt r3 (kopia dowiązania i jego cel w `<korzeń>/cache/wgraj-kopie/<data>-r3/bin/` istnieje do sprawdzenia zamiany i po sukcesie jest kasowana).

### Nakładki Fluttera (`bin/flutter`, `bin/dart`)

Flutter i Dart zakładają `~/.dart-tool`; zamknięty katalog domowy konta (root:<konto> 0750) tego nie przyjmuje i SDK
kończyło się kodem 255 (konto admin i każde konto z domem w `/danaco/uzytkownik`). Nakładka przenosi `HOME` do
`/danaco/cache/konta/<konto>/flutter-dom` tylko wtedy, gdy `~/.dart-tool` nie istnieje i nie da się go założyć;
tam trafia też `~/.pub-cache` (o ile `PUB_CACHE` nie jest ustawione). Zapisywalny HOME (piaskownica agenta,
konto usługi) zostaje bez zmian.

### Blokada Fluttera (`kod/flutter/bin/cache/lockfile`)

Skrypt `flutter` otwiera ten pusty plik do zapisu przy każdym uruchomieniu. W4 nadała mu `o+rw`, bo proces bez grupy
`programy-zapis` (np. sesja agenta uruchomiona przed dopisaniem konta do grupy – ma ją także sesja tego konta admin) nie
mógłby go otworzyć. Prawa `0664` same by to zepsuły, więc stan docelowy to `root:programy-zapis 0664` jak
sąsiedzi (`engine.stamp`), a zapis dla takiego procesu dają wpisy ACL `user:<konto>:rw` członków grupy (`admin`,
`danaco-nexus`, `agent`) – ten sam mechanizm, co w plikach rejestru. Obcy użytkownik (`other`) ma tylko odczyt.
Nowe konto dopisane do grupy: uruchom `zmiany-poza-plikami-r3.sh` ponownie. Stan przed i po:
`audyt/04-audyt-2026-09-29/wykonanie/runda-3/g1/w6/lockfile-przed.txt`, `lockfile-po.txt`.

### Sprawdzenie wersji Fluttera (`.git`, `bin/cache`)

`flutter --version` raz na kilka dni wykonuje `git fetch --tags` w kopii SDK i zapisuje
`bin/cache/flutter_version_check.stamp`. Kopia SDK należała do `root:root`, więc konto spoza roota dostawało
„nie można otworzyć .git/FETCH_HEAD” (kod 255 polecenia `fetch`), a sesja uruchomiona przed dopisaniem konta do grupy
nie mogła zapisać stempla. Skrypt r4 nadaje `.git` (bez `config` i `hooks`) grupę `programy-zapis`, prawa `g+rw`
(katalogi `2775`) i `core.sharedRepository=group`, a kontom grupy (`admin`, `danaco-nexus`, `agent`) wpisy ACL
na `.git` i w `bin/cache` (na katalogach także domyślne). Nowe konto w grupie: uruchom skrypt ponownie. Próba: stempel
z datą sprzed miesiąca, potem `sudo su - admin -c 'flutter --version'` i to samo jako `danaco-nexus` – kod 0 bez komunikatu
o `fetch`, a `lastKnownRemoteVersion` w stemplu się odświeża.

## Indeks skilli – dwa generatory, dwa zadania

- `deploy/serwer/indeks-skilli.py` buduje `katalog/skille/indeks.json` (polecenie rejestru → skill) z `lista.tsv`,
  uwag `stan-*.tsv` i rejestru. Przebudowa pod blokadą wspólną dla wykonawców:
  `sudo flock /run/lock/danaco-katalog.lock python3 deploy/serwer/indeks-skilli.py --rejestr /danaco/programy/katalog/rejestr`;
  sprawdzenie bez zapisu: to samo z `--sprawdz` (kod 0 = aktualny). Zapis zachowuje prawa i ACL istniejącego pliku.
- `katalog/zbuduj_indeks.py` (na serwerze, poza pakietem) buduje z rejestru `katalog/INDEKS.md`, `sciezki.sh` i blok
  PATH w `~/.profile`. Nie jest duplikatem generatora skilli: pracuje na innym wejściu i innym wyniku, dlatego
  zostają oba.

`indeks.json` i `INDEKS.md` są plikami generowanymi – `zbierz.sh` ich nie kopiuje.

## Próby programów rejestru (runda 2, W4)

`test_proby_programow_z_rejestru` przechodzi dla wszystkich wpisów. Pakiet zawiera poprawione wpisy rejestru
(`katalog/rejestr/*.json`: próby, statusy, opisy), nakładki `bin/` (`plantuml`, `carla`, `rdfgraphisomorphism`,
`python-lektor-chatterbox`, `gpac` (dom w katalogu tymczasowym, gdy `~` jest zamknięty) oraz `rake`, `irb`, `bundle`, `gem`, `ruby` z gemami Rubiego w `GEM_PATH`) i skille
programów (nowe: `plantuml`, `kokoro`, `carla`, `rdfgraphisomorphism`, `audiocpp-model-perf`; uzupełnione:
`ruby`, `mkvtoolnix`). `USUNIETE.tsv` wymienia 11 wpisów rejestru usuniętych, bo programów nie da się sensownie
naprawić (powtarza je `wgraj.sh --usun`). Czego nie da się przenieść jako plik (jar PlantUML, pakiety środowisk, pamięć
Hugging Face, cel rustup), zapisuje `zmiany-poza-plikami-w4.sh`, a prawa blokady Fluttera `zmiany-poza-plikami-r3.sh`.

## Komponenty agenta poza /danaco/uslugi (runda 4)

Piaskownica `run_program` nie montuje `/danaco/uslugi`, więc narzędzie agenta wskazujące tam dowiązaniem nie działało
w niej, a Nexus ukrywał je jako usługę. Zasada: komponent roboczy agenta ma osobną instalację w `/danaco/programy`,
usługa zostaje w `/danaco/uslugi`.

- JDK 21 (Temurin 21.0.12.1+1) w `kod/java/jdk-21`, wersja i SHA-256 w `kod/java/WERSJA`; 27 nakładek JDK w `bin/`
  (`JAVA_HOME=/danaco/programy/kod/java/jdk-21`), wpisy JDK w `rejestr/kod.json` i `web.json` (jwebserver), skill `jdk-21`.
- LanguageTool 6.6 w `serwery/languagetool` (pliki identyczne z instalacją usługi), wersja i SHA-256 w
  `serwery/languagetool/WERSJA`; usługa `danaco-nexus-languagetool` działa dalej z `/danaco/uslugi`.
- Bazel: nakładki `bin/bazel` i `bin/bazelisk` ustawiają `BAZELISK_HOME=/danaco/cache/bazelisk`. W piaskownicy (bez
  sieci, `/danaco/cache` tylko do odczytu) działają wyłącznie wersje pobrane wcześniej (9.2.0); nową wersję pobiera
  konto serwera (`USE_BAZEL_VERSION=<wersja> bazel --version`), po czym `zmiany-poza-plikami-r5.sh` wyrównuje prawa.
- Maven systemowy w piaskownicy czyta `/etc/maven` (wpis `maven` w `ETC_DOZWOLONE`, `backend/nexus/agent/piaskownica.py`).

## Serwery agenta poza /danaco/uslugi (tor zaległości Nexus One)

Do 01.10.2026 `serwery/postgresql`, `qdrant`, `valkey`, `frankenphp` i `caddy` były dowiązaniami do instalacji usług
Nexusa w `/danaco/uslugi`, a polecenia `bin/psql`, `bin/pg_dump`, `bin/qdrant`, `bin/valkey-*`, `bin/frankenphp` i `bin/caddy`
dowiązaniami do nich – ten sam błąd co dawniej JDK: piaskownica `run_program` nie montuje `/danaco/uslugi`, więc dowiązania
w niej nie działały, a Nexus ukrywał te programy jako usługi. Teraz narzędzia agenta mają osobne instalacje w `/danaco/programy`,
a usługi (`danaco-nexus-postgres`, `-qdrant`, `-valkey`, `-chmura` i `danaco-caddy`) zostają w `/danaco/uslugi` bez zmian.

- `serwery/<składnik>` to katalog `root:root` 0755 z tymi samymi plikami co instalacja usługi (PostgreSQL 18.6, Qdrant 1.19.1,
  Valkey 9.1.2, FrankenPHP 1.12.7, Caddy 2.11.4 z `caddy-limit`); wersje i sumy w `WERSJA`, sumy plików, z których skrypt
  kopiuje, w `serwery-sumy.sha256`. Instalacje usług są kompilacjami własnymi albo rozpakowanym pakietem `deb`, więc
  zamiast pobierać z sieci skrypt kopiuje je lokalnie; źródło o innej sumie (inna wersja) zatrzymuje skrypt, a pełne
  porównanie źródło–kopia (suma każdego pliku, cel każdego dowiązania) poprzedza zamianę dowiązania.
- Nakładki `bin/` (36 narzędzi PostgreSQL, `qdrant`, `valkey-server`, `valkey-cli`, `valkey-benchmark`, `frankenphp`, `caddy`)
  to skrypty `#!/bin/sh` z `exec` na plik w `serwery/<składnik>`; nakładki PostgreSQL ustawiają `LD_LIBRARY_PATH` biblioteki libpq.
  `nakladka.sh` i `srodowisko.sh` instalacji usługi nie są kopiowane.
- `bin/claude` zostaje dowiązaniem do `/danaco/uslugi/claude` (zasada właściciela: nie instaluje się innych kopii Claude Code).
- Skrypt nie zostawia kopii zapasowych: kopia powstaje obok pod nazwą `.<składnik>.nowy`, a stare dowiązanie znika po udanej zamianie.
  Kolejność na serwerze, na którym dowiązania jeszcze są: `sudo bash zmiany-poza-plikami-r6.sh`, potem `sudo bash wgraj.sh --sucho`
  (wszystko „zgodny”). Wcześniejsze `wgraj.sh --przywroc` nie nadpisze opisów w usługach: ich suma na dysku różni się od sumy z bazy,
  więc plik dostaje status „serwer-nowszy”.
- Próba: pole `proba` 42 poleceń w odtworzonej piaskownicy `run_program` (42/42) oraz próby funkcjonalne (initdb, start i psql,
  pg_dump; Valkey ping i set/get; Qdrant healthz i kolekcja; Caddy validate i serwer; FrankenPHP php-cli) – 5/5, bez sieci,
  w piaskownicy `/danaco/uslugi` nie istnieje.
