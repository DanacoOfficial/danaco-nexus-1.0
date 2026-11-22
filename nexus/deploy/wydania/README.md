<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
# Wydania: strefa robocza → staging → production

Do tej pory usługa serwowała wprost z katalogu repozytorium. Każdy zapis pliku był
natychmiast production, nie było czego oglądać przed wypuszczeniem i nie było do czego
wrócić, gdy coś się posypało. Wydania to zamykają.

Skrypty wydań są wspólne dla aplikacji Nexus 1.0 i leżą w repozytorium głównym:
`/danaco-nexus/danaco-projects/danaco-nexus-1.0/repositories/danaco-nexus-1.0/wydania` (konfiguracja Nexusa: `wydania/nexus.conf`,
opis układu, konfiguracji i haków: `wydania/README.md`). Ten katalog trzyma część właściwą Nexusowi:
haki wydań `aplikacja.sh` (kontrola, skład wersji, kontrole promocji, test dymny) i skrypty, które
wołają: `klienci.sh`, `testy-klientow.sh`, `kontrola-liczby-testow.py`, `zgodnosc-blokady.py`,
oraz `staging-setup.sh`, `dym-izolacji.py` i przykłady plików środowiska etapów.

## Cel

Część wydań właściwa Nexusowi: haki kontroli i składu wersji, kontrole promocji, test dymny, skrypty klientów oraz wzory plików środowiska etapów (strefa robocza, staging, production). Wspólne skrypty wydań aplikacji Nexus 1.0 leżą w repozytorium głównym.

## Kto korzysta

Administrator serwera i zespół Nexusa; haki woła orkiestrator wydań (zbuduj, wypchnij, cofnij).

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis, w tym tabela „Kroki budowy” sprawdzana testem `test_readme_opisuje_kroki_budowy` | zespół (git) | tak |
| `aplikacja.sh` | haki wydań: kontrola, skład wersji, kontrole promocji, test dymny | zespół (git) | tak |
| `klienci.sh` | klienci natywni w wydaniu: rozszerzenie, Nexus Desktop i aplikacja Android z wersją z wydania | zespół (git) | tak |
| `testy-klientow.sh` | testy pulpitu i rozszerzenia w kontroli | zespół (git) | tak |
| `kontrola-liczby-testow.py` | kontrola, że pytest wykonał wszystkie zebrane testy bez cichego odznaczania | zespół (git) | tak |
| `zgodnosc-blokady.py` | kontrola, że środowisko Pythona wersji ma dokładnie pakiety z blokady `backend/uv.lock` | zespół (git) | tak |
| `dym-izolacji.py` | test dymny izolacji kont na production i piaskownicy terminala modułu Kod | zespół (git) | tak |
| `staging-setup.sh` | stawia przedsionek na zasobach osobnych od produkcji | zespół (git) | tak |
| `production.env.example`, `staging.env.example` | wzory plików zmiennych etapów | zespół (git) | tak |

## Trzy etapy

| Etap | Co to jest | Gdzie widać | Skąd bierze kod |
|---|---|---|---|
| **Strefa robocza** | to repozytorium, tu się pracuje | nigdzie publicznie | `/danaco-nexus/danaco-projects/danaco-nexus-1.0/repositories/danaco-nexus-1.0/nexus` (ns341156) |
| **Przedsionek** | gotowe wydanie po kontroli, do obejrzenia i sprawdzenia | `https://test.danaco-nexus.pl` (hasło) | `aplikacja/przedsionek/wersja` → `aplikacja/wersje/<znacznik>` |
| **Produkcja** | to, co widzą użytkownicy | `https://app.danaco-nexus.pl` (strona produktu i portal: `https://nexus.danaco-nexus.pl`) | `aplikacja/produkcja/biezaca` → `aplikacja/wersje/<znacznik>` |

`aplikacja` to `/danaco-nexus/danaco-projects/danaco-nexus-1.0/nexus` (`KATALOG_APLIKACJI` w `wydania/nexus.conf`,
dla usług `NEXUS_APLIKACJA_DIR`; opis układu niżej).

Oba etapy publiczne czytają kod przez dowiązanie do niezmiennego katalogu wydania.
Zmiana pliku w repozytorium nie zmienia ani stagingu, ani production — trzeba zbudować
nowe wydanie i je wypchnąć. Przedsionek ma **własną bazę** (`nexus_przedsionek`) i
**własne dane** (`aplikacja/przedsionek/dane`), więc testowanie nie dotyka niczyich rozmów,
plików ani płatności.

## Polecenia

```bash
W=/danaco-nexus/danaco-projects/danaco-nexus-1.0/repositories/danaco-nexus-1.0/wydania

# 1. Zbuduj wersję z origin/main: czysta kopia (git fetch + git worktree + npm ci), kontrola, artefakt;
#    kopia znika po budowie. Kroki — „Kroki budowy” niżej. Ostatni wiersz: znacznik wersji.
NEXUS_KONTROLA_PELNA=1 NEXUS_PATH_USLUGI='…' $W/zbuduj.sh nexus

# 2. Wystaw ją w stagingu (test dymny) i zrób test end-to-end pod https://test.danaco-nexus.pl
sudo $W/wypchnij.sh nexus staging

# 3. Po udanym teście od razu na production (to, co stoi w stagingu; tylko commit z origin/main
#    i pełna kontrola, test dymny, przy porażce samo się cofa; potem tag i subtree do repozytorium
#    głównego — „Promocja” niżej).
sudo $W/wypchnij.sh nexus production

# W razie awarii: production na punkt przywracania przywracanie/N (domyślnie 1).
sudo $W/cofnij.sh nexus [N]

# Co gdzie stoi.
$W/wersje.sh nexus

# Ile miejsca zajmują stare wersje (sam podgląd; usuwa dopiero --wykonaj).
$W/sprzataj.sh nexus

# Kopia do budowy osobno (np. gałąź PR: --ref) i budowa w niej; po budowie --usun.
$W/kopia-budowy.sh nexus --ref <commit>
$W/zbuduj.sh nexus --kod <kopia>
$W/kopia-budowy.sh nexus --usun <kopia>

# Podgląd z niezatwierdzonego albo niewypchniętego stanu drzewa roboczego (wersja bez promocji).
$W/zbuduj.sh nexus --podglad --kod .
```

## Źródło wydania: origin/main

Od 28.09.2026 wydania powstają wyłącznie z commitów na `origin/main`.
Wcześniej production dwa razy jednego dnia stanęła na commicie z gałęzi, której nie było na
`origin/main`, a drzewo wspólne `/danaco-nexus/danaco-projects/danaco-nexus-1.0/repositories/danaco-nexus-1.0/nexus` bywa na innej gałęzi i z cudzymi
niezatwierdzonymi zmianami — budowa z niego dawała wydanie niezgodne z żadnym commitem.

`kopia-budowy.sh nexus` (wołany też przez `zbuduj.sh nexus` bez `--kod`) pobiera `origin`, zakłada
kopię roboczą (`git worktree`, odłączony HEAD, domyślnie `origin/main`; `--ref` wskazuje inny commit,
`--katalog` inne miejsce niż `.tmp/budowa-<skrót>`) i podpina w niej to, czego git nie przechowuje:
`.venv` drzewa głównego (`KOPIA_PODPIETE` w `nexus.conf`); `npm ci` w `frontend/` robi hak
`przygotuj_kopie_aplikacji`.
Lekkie źródła marki (`marka/`: kod ekranu ładowania i teł, kroje, znak, ikony PWA, kod ruchu,
dokumenty systemu projektowego) kopia ma z gita; media pakietów marki (nagrania, plakaty,
grafiki teł) `frontend/scripts/zasoby.py` bierze z `marka/` drzewa głównego — wskazuje je wspólny
katalog `.git` (albo `NEXUS_MARKA_MEDIA`). Brak źródła wymaganego przerywa budowę zawsze, brak
mediów — poza trybem `--media-opcjonalne` (`NEXUS_MEDIA_OPCJONALNE=1`, świeży klon bez pakietów
marki). Zależności interfejsu kopia dostaje własne, z `npm ci` (niżej, „Zależności interfejsu”).
`--usun <kopia>` usuwa wyłącznie kopię z odłączonym HEAD — nigdy drzewa głównego ani kopii
z gałęzią. Po budowie kopia waży ok. pół gigabajta (`zasoby.py` wstawia nagrania do
`frontend/public` dowiązaniami twardymi, a budowa kopiuje je do `dist`), więc `zbuduj.sh` usuwa ją
zaraz po budowie (także po błędzie).

Budowa z kopii dzieli z drzewem głównym blokadę kontroli i dane testów przyrostowych (`.logs/`
drzewa głównego): dwa przebiegi testów naraz się zakleszczają. Dziennik budowy leży w
`/danaco-nexus/danaco-services/logs/danaco-nexus-1.0/nexus/build/` (`DZIENNIKI_WYDAN` wskazuje inny katalog).

Każda wersja niesie `WYDANIE-ZRODLO`: commit, gałąź źródłową i jej stan z ostatniego `git fetch`
(`galaz-zrodlowa`, `galaz-zrodlowa-commit`), `na-galezi-zrodlowej=tak|nie|nieznane`, gałęzie zdalne z tym commitem, czy drzewo miało zmiany
(także pliki nieśledzone) i `podglad=tak|nie`, a obok `WYDANIE-ZMIANY` — `git status --porcelain`
z chwili kopiowania artefaktu (pusty plik, gdy drzewo czyste).

**Wydanie tylko ze stanu zatwierdzonego i wypchniętego**. `zbuduj.sh` odmawia, zanim
ruszy kontrola, gdy katalog nie jest korzeniem repozytorium git, gdy drzewo ma niezatwierdzone
zmiany albo pliki nieśledzone (nieśledzony moduł w `backend/nexus` trafiłby do wydania i sam
zarejestrował się w API) i gdy commitu nie ma na żadnej gałęzi zdalnej — wtedy trzeba go wypchnąć,
a jeśli już jest wypchnięty z innego miejsca, zrobić `git fetch origin`. Po budowie interfejsu
odmawia też, gdy kontrola zmieniła plik śledzony: wydanie nie odpowiadałoby commitowi. Budowa
spoza `origin/main` (inna gałąź zdalna) przechodzi z ostrzeżeniem — o tym, czy taka wersja może
trafić na production (tryb pilny), decyduje promocja (`wypchnij.sh`; decyzja właściciela).

`--podglad` buduje mimo to wersję do obejrzenia lokalnie: bez odmów, z ostrzeżeniem
i z `podglad=tak` w `WYDANIE-ZRODLO`; takiej wersji promocja nie przyjmuje.

Katalog narzędzi `frontend/src/dane/narzedzia.ts` odtwarza hak `prebuild` z rejestru narzędzi
w kodzie, więc zmiana opisu narzędzia bez `npm run narzedzia` i commita zatrzymuje budowę (a
wcześniej test `test_katalog_narzedzi_odtwarza_sie_z_kodu_bez_zmiany_liczby_programow`). Liczba
programów serwera zmienia się niezależnie od kodu, więc generator zostawia zapisaną i tylko
ostrzega, że katalog serwera ma inną; nową zapisuje `npm run narzedzia -- --odswiez-programy`
(potem commit).

Po wydaniu na production warto puścić test dymny izolacji kont: zakłada dwa tymczasowe
konta klientów (adresy `@example.com`), sprawdza, że drugie nie widzi rozmów, plików,
szkiców poczty, loginu chmury ani CalDAV pierwszego, i usuwa oba konta przez portal —
tą samą drogą co klient, więc sprawdza też usuwanie danych konta.

```bash
.venv/bin/python deploy/wydania/dym-izolacji.py
```

`zbuduj.sh` przerywa pracę, gdy kontrola nie przechodzi — wydanie z czerwonym testem
nie powstaje, więc nie da się go przez pomyłkę wypchnąć. Pełny dziennik budowy leży
w `/danaco-nexus/danaco-services/logs/danaco-nexus-1.0/nexus/build/wydanie-<znacznik>.log`.

### Kroki budowy (kolejność jak w `aplikacja.sh`)

Kroki Nexusa to haki `zbuduj_aplikacji` i `artefakt_aplikacji` z `deploy/wydania/aplikacja.sh`;
między nimi wspólny `zbuduj.sh` sprawdza, czy kontrola nie zmieniła pliku śledzonego, i porównuje
odcisk źródeł, a po nich zapisuje `WYDANIE-*`, `MANIFEST.sha256`, utwardza wersję i współdzieli
pliki z poprzednimi wersjami (opis w `repozytorium/wydania/README.md`).
Każdy krok zapisuje w dzienniku wydania nagłówek `--- <krok> ---`, a przerwanie mówi, na którym
stanęło (`przerwano na kroku: …`). Tabelę porównuje z `aplikacja.sh` test
`test_readme_opisuje_kroki_budowy` (`backend/tests/test_wydania.py`): krok dopisany do skryptu
bez wiersza tutaj — albo wiersz bez kroku — zatrzymuje testy. Kolumna „`--bez-kontroli`” mówi,
czy krok biegnie przy budowie awaryjnej bez testów.

| Krok | Co sprawdza albo robi | Przy błędzie | `--bez-kontroli` |
|---|---|---|---|
| `dryf zależności interfejsu` | `frontend/node_modules` zgodne z `package-lock.json` („Zależności interfejsu” niżej) | przerywa | biegnie |
| `sekrety` | `gitleaks detect` na całej historii | przerywa; bez `gitleaks` — pominięty z komunikatem | pominięty |
| `blokada zależności Pythona` | `uv lock --check`, `osv-scanner` na `backend/uv.lock`; różnica `.venv` kontroli i blokady — tylko ostrzeżenie | przerywa | pominięty |
| `ruff` | `ruff check backend` | przerywa | pominięty |
| `schemat zdarzeń SSE` | `narzedzia/zdarzenia-sse/generuj.py --sprawdz`: typy zdarzeń serwera, interfejsu WWW i Androida pochodzą z jednego schematu | przerywa przy rozjeździe | pominięty |
| `shellcheck` | `shellcheck -x` wszystkich śledzonych `*.sh` i skryptów serwera bez rozszerzenia `deploy/poczta/danaco-mail-cert` i `deploy/poczta/danaco-poczta-sondy` | przerywa; bez `shellcheck` albo poza gitem — pominięty z komunikatem | pominięty |
| `martwy kod (vulture)` | `vulture nexus vulture_wyjatki.py --min-confidence 80` w `backend/` (lista wyjątków frameworka) | przerywa; bez `vulture` — pominięty z komunikatem | pominięty |
| `testy interfejsu i klientów w tle` | start w tle: `tsc --noEmit` i `npm test`, potem testy pulpitu i rozszerzenia – równolegle z krokiem pytest; wyniki odbierają trzy kroki niżej | – | pominięty |
| `pytest` | testy warstwy serwerowej bez zawężeń ze środowiska, równolegle (pytest-xdist, procesów: rdzenie − 8), kontrola liczby testów („Krok pytest” niżej), limit `LIMIT_PYTEST_S` | przerywa | pominięty |
| `testy interfejsu` | wynik `tsc --noEmit` i `npm test` (vitest z hakiem `pretest`) z biegu w tle | przerywa | pominięty |
| `testy desktopu` | `testy-klientow.sh desktop` („Testy klientów” niżej) | przerywa | pominięty |
| `testy rozszerzenia` | `testy-klientow.sh extension` | przerywa | pominięty |
| `komentarze z historią` | zapadka: `narzedzia/kontrola/komentarze-historia.py` wobec progu z `komentarze-historia.prog` | przerywa | pominięty |
| `programy narzędzi` | programy wołane przez narzędzia agenta są na ścieżce usługi | przerywa | pominięty |
| `programy serwera dla agenta` | liczba dziedzin i programów agenta oraz rozmiar instrukcji systemowej | tylko informuje | pominięty |
| `budowa interfejsu` | `npm run build` | przerywa | biegnie |
| `prerender` | `vite build --ssr`, `npm run prerender`: `frontend/dist/prerender/<ścieżka>/index.html` dla każdego adresu mapy witryny (dane z instancji `PRERENDER_BAZA`, domyślnie 127.0.0.1:8930); tyle plików, ile adresów, 0 błędów; `NEXUS_WYDANIE_PRERENDER=0` (albo brak skryptu) pomija krok i usuwa stare `frontend/dist-ssr` i `frontend/dist/prerender` („Prerender i język witryny” niżej) | przerywa | biegnie |
| `język witryny (LanguageTool)` | `deploy/seo/languagetool_witryny.py` na `frontend/dist/prerender` (usługa 127.0.0.1:8010) | błędy językowe przerywają; usługa niedostępna – ostrzeżenie i zapis w `WYDANIE-JEZYK` (z `NEXUS_WYDANIE_LANGUAGETOOL=wymagany` przerywa); wynik decyduje o promocji na production | pominięty (zapis: `pominiety`) |
| `wygląd strony produktu (wzorzec)` | `frontend/scripts/wzorzec-strony.mjs porownaj`: strona główna z `frontend/dist` przy 1440 i 390 px wobec zrzutów `deploy/strona-wzorzec` (części po 4000 px, próg 0,2% pikseli) | przerywa, chyba że commit od wydania produkcyjnego ma wiersz `Zgoda-wlasciciela: strona-produktu`; brak skryptu albo wzorca — w pełnej kontroli przerywa, w częściowej pominięty z komunikatem | pominięty |
| `klienci natywni` | `klienci.sh`: rozszerzenie zawsze, pulpit i Android tylko z podpisem („Klienci natywni w wydaniu” niżej); potem sprawdzenie, czy kontrola nie zmieniła pliku śledzonego | przerywa; brak certyfikatu albo klucza — klient pominięty z powodem na ekranie | pominięty |
| `środowisko Pythona wersji (z blokady backend/uv.lock)` | `.venv` wersji z blokady z sumami skrótu | przerywa | biegnie |
| `zgodność środowiska wersji z blokadą` | `uv pip freeze` wersji równe eksportowi blokady | przerywa | biegnie |

#### Prerender i język witryny

**Pominięty prerender nie zostawia starych plików.** Bez `frontend/scripts/prerender.ts` albo z
`NEXUS_WYDANIE_PRERENDER=0` krok się nie wykonuje, ale `zbuduj.sh` usuwa wtedy `frontend/dist-ssr`
i `frontend/dist/prerender` z drzewa źródeł i mówi to w dzienniku:
`--- prerender: pominięte (NEXUS_WYDANIE_PRERENDER=0; usunięto stare dist-ssr i dist/prerender) ---`
(przy braku skryptu powód brzmi `brak frontend/scripts/prerender.ts`). Bez tego stary pakiet ssr
trafiałby do `zrodla/frontend/dist-ssr` wersji (kopiuje go krok „kopiowanie artefaktu”, gdy
katalog istnieje), a stare strony – do `frontend/dist/prerender`. Wersja zbudowana bez prerenderu
nie ma więc prerenderu po publikacji materiału portalu. Komunikaty pominięcia mają postać
`…: pominięte (…)`; test `test_readme_opisuje_kroki_budowy` nie liczy ich jako kroków.

**Wynik sprawdzenia języka jest zapisany w wersji.** `zbuduj.sh` zapisuje plik `WYDANIE-JEZYK`
(`wynik=…`, `powod=…`) tuż obok `WYDANIE-DATA`, **przed** liczeniem `MANIFEST.sha256` – manifest
obejmuje więc ten plik i późniejsza podmiana wyniku łamie sumy wersji (`sprawdz_manifest`
w `wypchnij.sh` i kontrola cykliczna integralności stają na niej przed sprawdzeniem języka).

- `wynik=sprawdzony` – LanguageTool zwrócił kod 0 (czysto);
- `wynik=niedostepny` – usługa LanguageTool nie odpowiedziała (kod 2), bez `NEXUS_WYDANIE_LANGUAGETOOL=wymagany`;
- `wynik=pominiety` – krok nie biegł: `--bez-kontroli`, brak `deploy/seo/languagetool_witryny.py`, brak
  skryptu prerenderu albo `NEXUS_WYDANIE_PRERENDER=0` (`powod=` mówi który).

Budowa nadal biegnie (ostrzeżenie `UWAGA: język witryny: …`), ale `wypchnij.sh production`
(układ ns341156) **odmawia** wersji, w której wynik jest inny niż `sprawdzony` – także wersji
zbudowanej z `--bez-kontroli` i wersji sprzed tej zmiany (bez pliku `WYDANIE-JEZYK`; wydanie
`a9e0ab6` i starsze są takie). Komunikat wskazuje naprawę: uruchomić usługę
`danaco-nexus-languagetool` i zbudować wydanie ponownie. `--pilne` odmowy nie omija.
`wypchnij.sh staging` tylko ostrzega. Jawne obejście na wyraźne polecenie właściciela:
`NEXUS_WYPCHNIJ_BEZ_JEZYKA=1 wypchnij.sh production …` (zapis w dzienniku promocji).

Krok „programy narzędzi” sprawdza ścieżką usługi (`NEXUS_PATH_USLUGI`, a bez niej `PATH` z `.env`),
czy każdy program wywoływany przez narzędzia agenta jest dostępny — testy tego nie łapią, bo przy
braku programu pomijają przypadek zamiast zgłosić błąd.

Kontrola sprawdza też, czy przez cały bieg pracowała na **tym samym kodzie**. Na starcie liczy
sumę kontrolną treści plików źródłowych, a przed skopiowaniem artefaktu powtarza pomiar;
różnica przerywa budowę. Bez tego wydanie potrafiło powstać z kodu, którego testy nie
widziały — kontrola czyta drzewo robocze w kilku momentach rozrzuconych na kilkanaście minut.
Przy pracy równoległej w repozytorium kontrola będzie się przez to przerywać; to zamierzone.

Krok „sekrety” to `gitleaks detect` na całej historii (115 commitów, 5,5 MB, ok. ćwierć
sekundy). Klucz wpisany do repozytorium „na chwilę” zostaje w historii na zawsze i zauważa
się go dopiero po wycieku. Zawężenia fałszywych trafień — hasła kont testowych i jedna stała
w skrypcie zasobów — stoją w `.gitleaks.toml` i dotyczą wyłącznie reguły ogólnej
`generic-api-key`; prawdziwy klucz w pliku testu nadal zatrzymuje kontrolę (sprawdzone
podstawionym tokenem GitHuba). Bez `gitleaks` na ścieżce krok mówi o pominięciu i idzie dalej —
kontrola ma działać także na maszynie bez kompletu narzędzi serwera.

Trzy pokrętła, gdy zajdzie potrzeba: `LIMIT_PYTEST_S` (domyślnie 900 s), `PYTEST_XDIST_N`
(liczba procesów testów, domyślnie liczba rdzeni minus 8, najmniej 4; `0` = przebieg sekwencyjny) i `KONTROLA_LOCK` (nazwa blokady –
pozwala puścić dwie budowy obok siebie, np. przy równoległej pracy).

### Krok pytest: liczba testów i czas

**Liczba testów.** Krok zeruje `PYTEST_ADDOPTS` (przebieg nie dziedziczy `-m`, `-k` ani `--deselect`
z powłoki), zbiera testy (`pytest --collect-only -q`, w dzienniku `testy zebrane: N`), uruchamia
pełny przebieg i porównuje wynik z zebranymi (`kontrola-liczby-testow.py`): zaliczone + niezaliczone
+ pominięte + `xfail`/`xpass` + błędy muszą być równe zebranym pomniejszonym o wykaz odznaczeń
`ODZNACZONE_TESTY` w `zbuduj.sh` (dziś jeden test: `test_openalex_real_network`, wymaga sieci).
Różnica przerywa kontrolę komunikatem `KONTROLA LICZBY TESTÓW: zebrane …, wykonane …`; zgodność
zapisuje wiersz `liczba testów zgodna: zebrane N, odznaczone jawnie K, wykonane M (zaliczone …,
pominięte …, niezaliczone …)` (także wtedy, gdy któryś test jest czerwony). Powód: przebieg z `-m "not serwer"` ustawionym w środowisku pomijał
13 testów katalogu programów serwera (`test_katalog_serwera.py`), a dziennik pokazywał same
zaliczone; kontrola sprawia, że zawężenie przebiegu jest widoczne i zatrzymuje wydanie.
Testy z `skipif` (brak programu, katalogu, bwrap) liczą się jako pominięte i są widoczne w wierszu
podsumowania; dopisanie testu do wykazu odznaczeń wymaga zmiany `zbuduj.sh`, czyli przeglądu.

**Tylko testy dotknięte zmianą.** Kontrola uruchamia pytest z `pytest-testmon`: baza powiązań test ↔ kod
(`.testmondata` przy blokadzie kontroli, `.logs/` repozytorium) przechodzi między budowami, a przebieg
obejmuje wyłącznie testy, których kod albo zależności się zmieniły (brak dotkniętych testów = krok
zielony). Testy interfejsu idą z `vitest --changed <commit wydania produkcyjnego>`. Pełny przebieg:
pierwsza budowa (bez bazy), `NEXUS_KONTROLA_PELNA=1` albo środowisko bez `pytest-testmon`; kontrola
liczby testów dotyczy przebiegu pełnego.

**Czas.** Cel właściciela (1.10.2026): testy, kontrola i wydanie w około minutę. Kontrola używa
`pytest-xdist` (extra `test` w `backend/pyproject.toml` i `uv.lock`) z liczbą procesów równą liczbie
rdzeni minus 8 (na serwerze 32 rdzenie → 24 procesy) i podziałem `--dist loadgroup`: testy dzielą się
pojedynczo między procesy, a pliki dzielące zasoby systemu (zakresy systemd terminala konta, gniazda
przeglądarki – wykaz `WSPOLNE_ZASOBY` w `backend/tests/conftest.py`) idą każdy w całości do jednego
procesu. Testy interfejsu, pulpitu i rozszerzenia biegną w tle obok pytest. Próby ponad tysiąca
programów z rejestru serwera (`test_proby_programow_z_rejestru`) sprawdzają stan `/danaco-nexus/danaco-programs`,
nie kod wydania – biegną tylko z `NEXUS_PROBY_PROGRAMOW=1`. Pomiar 1.10.2026 (serwer obciążony
budową Chromium, loadavg 50–66): `-n 24 --dist loadfile` bez prób 115 s; najdłuższe pliki 50–60 s
przy podziale wg plików, stąd `loadgroup`. Limit `LIMIT_PYTEST_S` zostaje 900 s.
Bez `pytest-xdist` w środowisku kontroli (`.venv` sprzed
`uv sync --extra test`) krok idzie sekwencyjnie i mówi o tym w dzienniku (`pytest: sekwencyjnie`);
wtedy zapas przy dużym obciążeniu jest mały. Środowisko kontroli przebudowuje się po scaleniu zmiany
blokady (`uv sync --frozen --extra test`); do tego czasu krok „blokada zależności Pythona” ostrzega,
że `.venv` różni się od `uv.lock`. Tryb PostgreSQL (`NEXUS_TEST_POSTGRES_URL`) nie jest
równoległy: testy kasują wspólną bazę, więc biegnie sekwencyjnie.

Wydanie zabiera ze sobą **źródła klientów** (`zrodla/`): `frontend/src`, `frontend/scripts`,
pliki konfiguracyjne budowy, `desktop/src`, `extension` i `android/scripts`. Do 21 września
artefakt miał `frontend/dist` bez map źródeł i nie dawało się z niego odtworzyć tego, z czego
powstał; repozytorium chroni wyłącznie git. Koszt jest
niewielki (`frontend/src` 2,4 MB, lekkie źródła marki z gita ok. 1,6 MB, reszta poniżej 0,4 MB),
a wydanie przestaje być ślepą kopią. Ze źródeł marki wydanie bierze tylko pliki śledzone przez gita
(`git ls-files marka`) — rendery i nagrania pakietów marki to materiały, a ich wynik jest już
w `frontend/dist`. Poza wydaniem zostają też pliki zmiennych
etapów: jednostki czytają je z `aplikacja/<etap>/konfiguracja/`, nie z wydania, a wydanie nie ma
nosić konfiguracji etapów (w repozytorium są tylko wzory `*.env.example`).

Nowe wydanie zajmuje kilkanaście megabajtów, nie 652 MB: gotowy interfejs kopiuje się
przez `rsync --link-dest` do poprzedniego wydania, więc nagrania (589 MB z 645 MB `dist`)
są współdzielone twardymi dowiązaniami zamiast kopiowane. Usunięcie starego wydania
zwalnia miejsce dopiero wtedy, gdy zniknie ostatnie dowiązanie — i o to chodzi.

## Zależności Pythona: blokada `backend/uv.lock`

Środowisko Pythona wersji (`.venv` w `wersje/<znacznik>`) powstaje z zatwierdzonej blokady:
`uv export --frozen` z sumami skrótu i `uv pip install --require-hashes`, a pakiet `nexus`
osobno z `--no-deps`. Do 29.09.2026 wersje brały się z `uv pip freeze` `.venv` repozytorium —
stanu spoza historii zmian, który każda sesja mogła zmienić. Po instalacji budowa porównuje
`uv pip freeze` wersji z eksportem blokady (`zgodnosc-blokady.py`, znaczniki platformy ocenione):
różnica przerywa budowę. Blokada jedzie w wersji (`backend/uv.lock`).

Kontrola sprawdza, czy blokada jest aktualna wobec `pyproject.toml` (`uv lock --check`) i czy
zablokowane wersje nie mają znanych podatności (`osv-scanner scan source -L backend/uv.lock`);
ostrzega też, gdy `.venv` repozytorium, w którym biegną testy, rozeszło się z blokadą.

Zmiana zależności: `cd backend && uv lock --upgrade-package <pakiet>` (albo zmiana w
`pyproject.toml` i `uv lock`) w osobnym commicie, potem wyrównanie `.venv` repozytorium, żeby
testy biegły na tych samych wersjach: `cd backend && UV_PROJECT_ENVIRONMENT=../.venv uv sync
--frozen --extra test --inexact` (`--inexact` nie usuwa narzędzi doinstalowanych obok). Testy
uruchamiane przez `uv run` nie mogą kasować `backend/uv.lock` — to plik śledzony.

## Zależności interfejsu: npm i `frontend/package-lock.json`

Interfejs ma jeden menedżer pakietów — npm (`"packageManager": "npm@11.19.1"` w
`frontend/package.json`) — i jedną blokadę, `package-lock.json`. Do 29.09.2026 obok leżał
`pnpm-lock.yaml`, którego budowa nie czytała, a `node_modules` drzewa wspólnego rozjeżdżały się
z `package-lock.json`: interfejs budował się z tego, co akurat było
zainstalowane. `pnpm-lock.yaml` jest usunięty i wpisany do `.gitignore`.

Przed kontrolą (także z `--bez-kontroli`) krok „dryf zależności interfejsu” uruchamia
`narzedzia/kontrola/dryf-node-modules.mjs frontend`. Skrypt porównuje `package-lock.json` z ukrytą
blokadą npm (`node_modules/.package-lock.json` — zapis tego, co naprawdę leży w `node_modules`).
Brakująca paczka, inna wersja albo suma integralności i paczka spoza blokady przerywają budowę
z listą różnic i poleceniem naprawy. Paczki opcjonalne innych platform (np.
`@esbuild/win32-x64`) nie są dryfem. W drzewie wspólnym kontrola nie robi `npm ci` sama — usunęłoby
to `node_modules` sesjom pracującym obok.

`kopia-budowy.sh` instaluje w kopii do budowy własne `node_modules` przez
`npm ci --prefer-offline` (paczki z pamięci podręcznej npm, sieć tylko po brakujące), więc
wydanie z `origin/main` nie zależy od stanu drzewa wspólnego. `--dowiaz-node-modules` wraca do
dowiązania `node_modules` drzewa głównego — szybciej, ale wtedy kontrola dryfu sprawdza
`node_modules` drzewa głównego.

Naprawa dryfu w drzewie wspólnym: `cd frontend && npm ci --no-audit --no-fund` przy wolnej
maszynie, nie w trakcie cudzej budowy, testów ani `/verify`. Zmiana zależności:
`npm install <paczka>@<wersja>` (zmienia `package.json` i `package-lock.json`) w osobnym
commicie. `extension/buduj.sh` robi `npm ci`, gdy brak `esbuild` albo kontrola dryfu zgłasza
rozjazd w `extension/`.

## Testy klientów: pulpit i rozszerzenie

Po testach interfejsu kontrola uruchamia `deploy/wydania/testy-klientow.sh` dla `desktop`
(krok „testy desktopu”: `npm test`, czyli `node --test` — m.in. klasyfikator PowerShell agenta
komputera i obsługa pobranych plików) i dla `extension` (krok „testy rozszerzenia”:
`npm run typecheck`, czyli `tsc --noEmit`, oraz `npm test`, czyli `vitest run`). Do 29.09.2026
kontrola ich nie uruchamiała: czerwony test klienta nie zatrzymywał wydania.

Po każdym przebiegu w dzienniku i na ekranie stoi podsumowanie, np.
`desktop: przypadków 115, zaliczonych 113, pominiętych 2, niezaliczonych 0`; pełne wyjście
testów trafia tylko do dziennika. Dwa pominięte to testy narzędzi plikowych oznaczone jako
wyłącznie dla Windows (`TYLKO_WINDOWS` w `desktop/test/tools.test.js`) — na Linuksie pomijane
z założenia. Krok zatrzymuje kontrolę, gdy testy nie przejdą albo nie wykonają ani jednego
przypadku (`node --test` bez pasującego pliku kończy się kodem 0 i „tests 0”).

Zależności — wybór z planu naprawy: katalog bez `node_modules` (kopia do budowy
z `kopia-budowy.sh`, świeże drzewo) dostaje `npm ci --prefer-offline` z
`ELECTRON_SKIP_BINARY_DOWNLOAD=1` — testy pulpitu to czysty Node, binarka Electrona jest im
niepotrzebna. Istniejących `node_modules` krok nie przeinstalowuje, bo w drzewie wspólnym
`npm ci` usunąłby je komuś, kto akurat buduje rozszerzenie albo pulpit; sprawdza tylko dryf jak
dla interfejsu i przy rozjeździe odmawia z poleceniem naprawy. npm 11.19 ostrzega przy `npm ci`,
że skrypty instalacyjne `electron-winstaller` i `esbuild` nie są objęte `allowScripts`; testy ich
nie potrzebują. Gdyby kolejna wersja npm zamieniła ostrzeżenie w błąd, trzeba je zatwierdzić
(`npm install-scripts approve <pakiet>`) w osobnym commicie.

Poza tym krokiem zostają testy e2e rozszerzenia (`extension/e2e/uruchom.sh`, prawdziwa przeglądarka)
i testy aplikacji na Androida. Te drugie uruchamia `deploy/android/buduj-apk.sh`
(`scripts/test-mostek.mjs` i `testReleaseUnitTest`), a woła go — **bez** `--bez-testow` — krok
„klienci natywni” (niżej), gdy jest klucz podpisu.

Ręcznie, poza kontrolą: `deploy/wydania/testy-klientow.sh desktop extension` (pełne wyjście na
standardowe wyjście, podsumowanie na standardowe wyjście błędów).

## Klienci natywni w wydaniu

Krok „klienci natywni” (`deploy/wydania/klienci.sh`) buduje po interfejsie klientów aplikacji —
z tego samego commita i z jedną wersją dla wszystkich — do `<wersja>/pobieranie`:

| Klient | Skrypt | Warunek | Plik w wersji |
|---|---|---|---|
| rozszerzenie przeglądarki | `extension/buduj.sh` | zawsze | `pobieranie/nexus-rozszerzenie.zip` |
| Nexus Desktop (Windows) | `desktop/buduj.sh`; podpis hakiem electron-builder `desktop/podpis-hak.js` → `desktop/podpisz.sh` (aplikacja, `elevate.exe`, deinstalator, instalator) | certyfikat Authenticode (opcjonalny): `NEXUS_PODPIS_PFX` i `NEXUS_PODPIS_HASLO_PLIK`, domyślnie `podpis-authenticode.pfx` i `.haslo` w katalogu sekretów production; bez niego instalator jest budowany bez podpisu | `pobieranie/nexus-desktop-setup.exe` |
| Android | `deploy/android/buduj-apk.sh` z testami; odcisk certyfikatu porównany z opublikowanym | klucz podpisu `KLUCZE`, domyślnie `android-keystore/` w katalogu sekretów production (jedyna lokalizacja) — decyzja właściciela | `pobieranie/nexus-android.apk` |

Katalog sekretów produkcji to `NEXUS_SEKRETY_PRODUKCJI` (hak wydań podaje `sekrety_etapu produkcja`, domyślnie
`/etc/danaco/secrets/danaco-nexus-1.0/nexus/production`). Bez klucza APK Android jest **pomijany**: na ekranie i w dzienniku stoi np.
`pominięty — Android: brak klucza podpisu APK …`, a kontrola idzie dalej; APK podpisane innym kluczem do wydania nie
trafia. Bez certyfikatu Authenticode instalator Windows jest budowany bez podpisu i trafia do wydania bez znacznika
`podpisany` (decyzja właściciela z 12.10.2026).
`NEXUS_PODPIS_PFX` albo `KLUCZE` wskazane wprost, ale nieczytelne, to błąd kontroli: konfiguracja
podpisu jest wtedy zepsuta, a nie nieobecna.

**Wersja** klientów to `1.0.<liczba commitów HEAD>` (`git rev-list --count`; versionCode Androida to
ta liczba, więc rośnie z każdym commitem na main), a opis `1.0.N+<skrót commita>` (`version_name`
rozszerzenia). Wpisuje się wyłącznie do kopii wyjściowych — manifest rozszerzenia w katalogu budowy
(`extension/buduj.mjs`), `-c.extraMetadata.version` electron-buildera, właściwości Gradle
`nexusVersionName` i `nexusVersionCode` — więc budowa nie zmienia plików śledzonych (kontrola czystości drzewa po
kroku). `buduj.mjs` przerywa budowę, gdy manifest daje dostęp do wszystkich stron w
`host_permissions` albo ma `content_scripts` (dostęp do stron tylko na żądanie,
`optional_host_permissions`).

`pobieranie/MANIFEST.json`: `commit`, `wersja`, `opis`, `pliki` (nazwa, rozmiar, sha256, a przy APK i podpisanym
instalatorze `podpisany: true`) i
`pominiete` (klient, powód). Katalog obejmuje `MANIFEST.sha256` wersji, więc paczkę zmienioną
po budowie wykrywa promocja i kontrola integralności.

**Publikacja w `/pobierz`** idzie razem z wersją. Przy `NEXUS_POBIERANIE_Z_WYDANIA=1` (konfiguracja
etapu) API serwuje **wyłącznie** pliki z `pobieranie/` wersji, na której stoi etap, a `GET /pobierz` podaje przy
nich `version`, `version_name`, `commit` i `sha256` z manifestu. Katalog `<dane>/pobieranie` nie jest wtedy
czytany: APK bez znacznika `podpisany` w manifeście (albo nieobecne w wersji) jest „jeszcze
niedostępne”, a plik o rozmiarze innym niż w manifeście nie jest serwowany wcale. Sum nie liczy się przy żądaniu —
zgodność plików z manifestem pilnuje `MANIFEST.sha256` wersji (promocja i kontrola integralności). Promocja i
cofnięcie zmieniają paczki jednym przełączeniem dowiązania, bez kopiowania i bez chwili, w której plik jest
podmieniony do połowy.

Włączenie (krok operatora, niewykonany): w stagingu `NEXUS_POBIERANIE_Z_WYDANIA=1` w `nexus.env` etapu →
restart usługi → `curl -s https://test.danaco-nexus.pl/pobierz` (rozszerzenie z wersją i commitem; pulpit i Android
`available: false`, dopóki nie ma certyfikatu i klucza) → pobranie i sprawdzenie paczek → ten sam przełącznik w
`produkcja.env`/`nexus.env` produkcji. Cofnięcie: `0` i restart (wraca dotychczasowa droga z `<dane>/pobieranie` i
`SUMY.json`). Przełącznik jest domyślnie wyłączony: nowa paczka rozszerzenia (1.0.N, dostęp do stron na żądanie)
zastąpi tę, którą klienci pobierają dziś (0.1.0) — decyzje właściciela o wersji i kanale rozszerzenia.

Stały identyfikator rozszerzenia (pole `key` albo identyfikator sklepu) czeka na decyzję właściciela (kanał
dystrybucji: ZIP z `/pobierz` czy Chrome Web Store).

Pamięć podręczną npm i Gradle `klienci.sh` trzyma w drzewie głównym (`NEXUS_PROJEKT`), nie w kopii
do budowy, która znika po wydaniu. `NEXUS_WYDANIE_KLIENCI=0` pomija krok; `--bez-kontroli` też — wersja
nie ma wtedy katalogu `pobieranie`, a `/pobierz` bierze pliki z `<dane>/pobieranie`.

## Przegląd i scalanie

GitHub służy wyłącznie jako zdalne repozytorium: bez GitHub Actions i innych automatyzacji
(decyzja właściciela z 06.10.2026; w repozytorium nie ma `.github/workflows`, a Actions są wyłączone
w ustawieniach repozytorium). Testy biegną wyłącznie na serwerze.

1. **Każda zmiana trafia na `main` przez PR.** PR scala się po przejściu lokalnej kontroli na serwerze
   (`zbuduj.sh nexus --ref <commit>` z `NEXUS_KONTROLA_PELNA=1` — kopia z gałęzi PR) i po przeglądzie:
   właściciel albo przegląd agentowy opisany w PR (kto przeglądał, co sprawdził, wynik).
2. **Promocja na production wymaga pełnej kontroli.** Wersja zapisuje rodzaj kontroli w `WYDANIE-ZRODLO`
   (`kontrola=pelna|czesciowa|pominieta`); `wypchnij.sh production` przyjmuje tylko `kontrola=pelna`
   (wyjątek: `--pilne`, zapisane w dzienniku promocji).
3. **Zabezpieczenia po stronie serwera.** Wydania powstają wyłącznie w kopii z `origin/main`
   (`kopia-budowy.sh`), budowa odmawia przy brudnym drzewie i niewypchniętym commicie,
   a promocja przyjmuje na production tylko commity z `origin/main`.

## Terminal: jednostki z XDG_RUNTIME_DIR i linger

Terminal modułu Kod zakłada zakres `systemd-run --user`, więc proces API (i stagingu) musi widzieć
menedżera sesji konta usług. Warunki, które serwer spełnia przed wydaniem z terminalem:

1. Linger konta usług jest włączony: `loginctl show-user danaco-nexus -p Linger` zwraca `Linger=yes`,
   a katalog `/run/user/<uid>` istnieje (włączenie: `sudo loginctl enable-linger danaco-nexus`).
2. Zainstalowane jednostki `danaco-nexus-api.service` i `danaco-nexus-staging.service` pochodzą
   z bieżących szablonów: `systemctl show -p Environment danaco-nexus-api.service
   danaco-nexus-staging.service` zawiera `XDG_RUNTIME_DIR=/run/user/<uid>`, a `systemctl show
   -p ProtectHome -p BindReadOnlyPaths` daje `tmpfs` i `-/run/user/<uid>`. UID konta pochodzi z pliku
   wartości serwera (`NEXUS_ETAP_B_UID`, `STAGING_ETAP_B_UID`), bo w jednostce systemowej `%U` to UID menedżera
   (0), nie konta z `User=`.
3. `ProtectHome=true` nie może wrócić: zakrywa `/run/user`, a `systemd-run --user` kończy się błędem
   „Operation not permitted”.
4. Po `daemon-reload` jednostki zaczynają działać przy najbliższym restarcie usługi (restart wykonuje
   orkiestrator w fazie wydania).
5. Próba po wydaniu: 12 poleceń terminala przez Caddy, bez kodu zamknięcia 1011.

Jednostki API i stagingu zawierają też zestaw utwardzenia (`CapabilityBoundingSet=`,
`PrivateDevices=`, `ProtectProc=invisible`, `SystemCallFilter`, limity pamięci) i zależności od Valkey.
Pliki jednostek w `/etc/systemd/system` wdraża `danaco-config-deploy` z repozytorium konfiguracji serwera
(render szablonów `platforma/jednostki/renderuj.py`); zgodność z szablonami sprawdza `renderuj.py --sprawdz`.
Powiadomienie o upadku jednostki wysyła `danaco-notify@` (`OnFailure=danaco-notify@%n.service`); dawna
jednostka `danaco-powiadom@` jest wycofana i nie istnieje na serwerze.

## Promocja: warunki, test dymny, cofnięcie, tagi

`wypchnij.sh nexus <etap>` po kolei — wspólne kroki z `repozytorium/wydania`, kroki Nexusa
z haków `aplikacja.sh` wersji:

1. **Podgląd nigdzie.** Wersja z `podglad=tak` (`zbuduj.sh --podglad`) nie trafia ani do stagingu,
   ani na production — bez wyjątków.
2. **Język witryny sprawdzony** (na production; na staging ostrzeżenie). `WYDANIE-JEZYK` musi mieć
   `wynik=sprawdzony`; `niedostepny`, `pominiety` i brak pliku to odmowa (kod 1), z poleceniem naprawy
   („Prerender i język witryny” w „Kroki budowy”). Obejście: `NEXUS_WYPCHNIJ_BEZ_JEZYKA=1`.
2a. **Jednostki procesów w systemie.** Hak `sprawdz_jednostki_procesow` pyta `systemctl cat` o jednostki, bez
   których wersja nie wykona swoich zadań: production `danaco-nexus-media`, `danaco-nexus-notify`,
   `danaco-nexus-cleanup` i `danaco-nexus-alerts.timer`, staging `danaco-nexus-media-staging`, `danaco-nexus-notify-staging` i `danaco-nexus-cleanup-staging`. Brak
   którejkolwiek to odmowa (kod 1) z listą braków; jednostki instaluje `nexus/deploy/instalacja.sh` (renderuje `platforma/jednostki/renderuj.py`),
   więc kod nie trafia na serwer przed usługami, które mają go wykonywać. Kontrola obejmuje też `--pilne`.
3. **Na production tylko `origin/main`.** Commit wersji (`WYDANIE-COMMIT`) musi być przodkiem
   `origin/main` (po `git fetch origin`; przez sudo git biegnie jako `SUDO_USER`, właściciel
   repozytorium). Wyjątek: `--pilne`, zapisane w dzienniku promocji z nazwą zlecającego. Czy tryb
   pilny w ogóle ma istnieć — decyzja właściciela.
4. **Bez czasu oczekiwania w stagingu.** Staging służy do testu end-to-end wydania (test dymny
   przy wystawieniu, krok 8). Po udanym teście wydanie od razu idzie na production — decyzja właściciela
   z 06.10.2026; samo czekanie, w którym nic nie jest sprawdzane, nie jest warunkiem promocji.
5. **Platforma.** Jednostki systemd (`platforma/jednostki`, `renderuj.py --sprawdz`)
   i serwer Caddy (`platforma/caddy/*.caddy` wobec `/etc/caddy/witryny`) porównywane
   z zainstalowanymi (`SPRAWDZ_PLATFORME=1` w `nexus.conf`); różnica to ostrzeżenie — platformę
   wdraża się osobno.
5a. **Migracja schematu** kodem nowej wersji (`deploy/nexus-cli.sh schemat --migruj`), przed indeksami
   i przed przełączeniem; procesy usług schematu nie zmieniają. Staging migruje w kontrolach etapu,
   production w kroku `przed_przelaczeniem_aplikacji`. Błąd — odmowa, etap zostaje bez zmian.
   `NEXUS_WYDANIE_MIGRACJA=0` pomija krok świadomie; wersja bez polecenia — krok pominięty.
6. **Indeksy schematu** kodem nowej wersji, zanim przyjmie ruch: `deploy/nexus-cli.sh schemat
   --indeksy` z `NEXUS_PRODUKCJA_WERSJA` wskazującym wersję. Błąd — odmowa, produkcja zostaje.
   Wersja bez tego polecenia — krok pominięty; `NEXUS_WYDANIE_INDEKSY=0` pomija go świadomie.
7. **Przełączenie i przeładowanie** (punkty przywracania, dowiązanie, restart obu jednostek).
8. **Test dymny** `wydania/dym.sh nexus <etap>` z hakiem `dym_aplikacji`: do 60 s (`DYM_LIMIT_S`) na obie aktywne jednostki
   `GET /api/health` 200 ze statusem `ok`, `GET /api/ready` 200 (PostgreSQL i Valkey odpowiadają), strona główna 200 z HTML, początek logowania kontem
   Nexus Home (`GET /api/auth/home/zaloguj` — 302 do `/oauth/authorize` Home z klientem `nexus-web`)
   i `GET /api/auth/me` bez sesji — 401 (bez zadań agenta, bez kredytów). Nexus nie ma własnych kont,
   więc test nie loguje się hasłem; etap bez `NEXUS_HOME_URL` nie przechodzi testu.
9. **Porażka testu dymnego na production:** automatyczne `cofnij.sh nexus 1`, ponowny test dymny,
   powiadomienie e-mail (sendmail → alias `root`, jak awarie usług), kod 1. W stagingu
   porażka kończy się kodem 1 bez cofania — zepsutą wersję trzeba móc obejrzeć.
10. **Tag** `wydanie-<znacznik>` na commicie wersji, wypchnięty do `origin`, po udanej promocji
   na production (bez commita w wersji — bez tagu).
11. **Repozytorium główne:** `git subtree pull --prefix=nexus <kod> <commit wersji>` w
   `repozytorium/` i push na GitHub (`DanacoGroup/danaco-nexus-1.0`). Repozytorium główne nie na czystym
   `main` albo nieudane scalenie — ostrzeżenie z poleceniem do powtórki, production zostaje.

Dzienniki promocji: `/danaco-nexus/danaco-services/logs/danaco-nexus-1.0/nexus/{staging,production}/promocje.log` —
każda odmowa, tryb pilny, wynik testu dymnego, cofnięcie, tag i subtree, z czasem i etapem.

## Integralność wersji: root, bez zapisu, manifest SHA-256

Każda wersja ma `MANIFEST.sha256` — sumę SHA-256 każdego pliku (także `WYDANIE-*`) w formacie
`sha256sum`, więc operator sprawdza wersję jednym poleceniem: `cd <wersja> && sha256sum -c
MANIFEST.sha256`. Sumę samego manifestu zapisuje dziennik budowy, a przy promocji dziennik
promocji — poza wersją. `zbuduj.sh` przed przemianowaniem `<znacznik>.tmp`
utwardza wersję przez sudo: właściciel root, `chmod -R a-w` (katalogi 555, pliki 444/555) — usługa
i konto budujące mogą ją tylko czytać (`WYDANIA_UTWARDZ=0` pomija, np. próba poza serwerem).
Kod bajtowy Pythona powstaje wcześniej (`compileall`), bo usługa nie zapisze go w wersji sama.
Proces uruchamiany z wersji poza usługą (np. `nexus.cli` z konta z prawem zapisu) ma
`PYTHONDONTWRITEBYTECODE=1` (decyzja D33), żeby nie nadpisać plików `__pycache__` wersji.

Skutki uboczne utwardzenia, obsłużone w skryptach:

* `rsync --link-dest` do wersji root: przy `fs.protected_hardlinks=1` konto danaco-official nie założy
  dowiązania do cudzego pliku, a rsync wtedy **po cichu kopiuje** (kod 0, pełna
  kopia) — nagrania zajęłyby setki MB w każdej wersji. Gdy poprzednia wersja nie należy do konta
  budującego, rsync biegnie przez `sudo -n`.
* `sprzataj.sh --wykonaj`: wersji bez prawa zapisu nie usunie zwykłe `rm` (a polecenia usuwania są
  dla konta danaco-official w sudoers wykluczone) — idzie przez `sudo -n /danaco-nexus/danaco-programs/bin/rm -rf` do kosza
  serwera (`WYDANIA_KOSZ_RM`).
* `wypchnij.sh`: przed przestawieniem stagingu i production `sha256sum -c` manifestu — wersja
  zmieniona po budowie to odmowa; wersja sprzed manifestu — ostrzeżenie.

Kontrola cykliczna `integralność wersji` (`backend/nexus/kontrole/integralnosc_wydania.py`, lekka,
w `doctor --cykliczny` z timera) przelicza pliki wersji production i stagingu wobec manifestu
najwyżej raz na godzinę (stan w `<dane>/kontrole/integralnosc-wydan.json`); rozbieżność to czerwony
wynik i powiadomienie. Wpisów manifestu w katalogach `__pycache__` kontrola nie sprawdza (D33): kod
bajtowy zapisany przy imporcie (inna suma) albo usunięty nie jest błędem, a o wykonywanym kodzie
rozstrzygają sprawdzane źródła `.py`. Pierwsza budowa i promocja z utwardzeniem — na stagingu, przy wolnej
maszynie (plan: wpływ na `--link-dest` sprawdzić doświadczalnie, zajętość `du -sh` nowej wersji
ma zostać rzędu kilkunastu MB).

**Cofnięcie utwardzenia.** Jednej wersji (np. do ręcznej naprawy):
`sudo chown -R <konto budujące>:<konto budujące> <wersje>/<znacznik> && sudo chmod -R u+w <wersje>/<znacznik>`
— manifest przestaje wtedy odpowiadać zawartości, więc taka wersja nie przejdzie `wypchnij.sh` ani kontroli
integralności, dopóki nie powstanie od nowa. Nowych budów: `WYDANIA_UTWARDZ=0` w środowisku `zbuduj.sh`.
Przy pierwszej budowie po wprowadzeniu manifestu `rsync --link-dest` dowiązuje pliki poprzedniej wersji, więc `chown`/`chmod`
nowej zmieniają te same i-węzły: pliki poprzedniej (także produkcyjnej) wersji też stają się root 444 —
nieszkodliwe (katalogi zostają konta budującego, `sprzataj.sh` usuwa je jak zwykle).

## Cofnięcie

**Co cofa, a czego nie.** `cofnij.sh` cofa wyłącznie kod production: przestawia dowiązanie
i restartuje `danaco-nexus-api` oraz `danaco-nexus-worker`; stagingu nie rusza. Nie cofa
konfiguracji (jednostki czytają pliki zmiennych z `konfiguracja/` etapu), bazy ani jej schematu,
danych, jednostek systemd ani materiałów portalu, które mieszkają w bazie. Zależności Pythona
cofa razem z kodem, bo każda wersja ma własne `.venv`.

Punkty cofnięcia opisuje rozdział niżej (`przywracanie/1…20` i `przywracanie/bazowa`).
Cofnięcie jest przestawieniem dowiązania i restartem usługi, więc trwa sekundy i nie
wymaga budowania. Dane i baza nie są cofane — wydanie zmienia wyłącznie kod.
Dlatego rewizje Alembic po początkowej są wyłącznie dodające (nowa tabela albo nowa kolumna z `DEFAULT`
lub bez `NOT NULL`), żeby wydanie, do którego wraca `cofnij.sh`, działało na nowszym schemacie; kod
akceptuje bazę nowszą od siebie. Zasadę sprawdza w kontroli `backend/tests/test_migracje_dodajace.py`.

## Układ aplikacji

Production i staging działają w układzie wspólnym dla aplikacji Nexus 1.0 (`repozytorium/wydania/README.md`).
Katalog aplikacji to `/danaco-nexus/danaco-projects/danaco-nexus-1.0/nexus` (`KATALOG_APLIKACJI` w `wydania/nexus.conf`);
usługi dostają go w `NEXUS_APLIKACJA_DIR` (tę samą wartość czyta `doctor`).

Znacznik wersji to data i godzina budowy (czas polski) oraz kolejny numer wydania, np.
`2026-10-06_1858_nr-12`; commit wersji jest w `WYDANIE-COMMIT` i `WYDANIE-ZRODLO`. Wersje sprzed
06.10.2026 mają znacznik `RRRRMMDD-GGMMSS-<commit>`; lista wersji porządkuje oba układy po dacie.

| Ścieżka | Co to jest |
|---|---|
| `kod/` | to repozytorium (strefa robocza) |
| `wersje/<znacznik>/` | niezmienna wersja: kod, zbudowany interfejs i własne `.venv` (`uv venv --relocatable`, pakiet `nexus` bez `-e`, zależności z blokady) |
| `przedsionek/wersja` | dowiązanie do wersji w przedsionku |
| `produkcja/biezaca` | dowiązanie do wersji na produkcji |
| `przywracanie/1…20` | dowiązania do 20 poprzednich wersji production (szybkie cofnięcie `cofnij.sh nexus N`) |
| `przywracanie/bazowa` | dowiązanie do starszej wersji wybranej przez właściciela; sprzątanie jej nie usuwa, wystawia ją `wypchnij.sh nexus production <znacznik>` |

Dowiązania przestawia się atomowo (nowe obok i `mv -T`). Promocja przesuwa dotychczasową
`biezaca` do `przywracanie/1`, starsze o jedno miejsce dalej, a dwudziesta pierwsza wypada.
`cofnij.sh nexus N` (domyślnie 1) ustawia `biezaca` na `przywracanie/N`; wycofana wersja i wersje
nowsze od celu wypadają z listy, więc kolejne `cofnij.sh nexus 1` cofa dalej, a nie do zepsutej.
Inną wersję z magazynu wystawia `wypchnij.sh nexus production <znacznik>`. Sprzątanie nie usuwa
wersji wskazanej przez żadne dowiązanie ani pięciu najnowszych. Kontrola wymaga parametru
`NEXUS_PATH_USLUGI` (`PATH` usług), bo konfiguracja usług nie leży w repozytorium.

## Sprzątanie

Nowe wersje są tanie (pliki wspólne z poprzednimi to twarde dowiązania), ale te zbudowane
wcześniej trzymają po 652 MB każda — `du -sh wersje` mówi, ile się nazbierało.

`sprzataj.sh nexus` tylko pokazuje, co poszłoby do usunięcia: zostawia pięć
najnowszych (`--ile N` zmienia liczbę) oraz wersje wskazane przez staging, production
i punkty przywracania, nawet gdy są starsze. Usuwa dopiero `--wykonaj`, a razem
z wersją kasuje jej dziennik budowy — po katalogu, którego nie ma, dziennik jest już tylko śladem.

## Hasło do stagingu

Caddy czyta je z `/etc/danaco/secrets/danaco-nexus-1.0/caddy/staging-password` (wiersz `<login> <hasz bcrypt>`;
hasz robi `caddy hash-password`), wstawiając plik dyrektywą `import` w witrynie
`test.danaco-nexus.pl` (`platforma/caddy/danaco-nexus-home.caddy`). Brak tego pliku nie wyłącza
samego stagingu, tylko **całą konfigurację Caddy**: `import` nieistniejącego pliku to
błąd wczytania konfiguracji, więc `caddy validate` i `reload` kończą się błędem, a przy starcie usługa nie
podnosi żadnej witryny, także `danaco-nexus.pl`. Plik musi więc istnieć, zanim witryna
trafi do konfiguracji Caddy. Hasło jest obowiązkowe celowo: staging nigdy nie ma stać
otworem.

## Usługi stagingu

Staging ma dwie jednostki, nie jedną:

| Jednostka | Rola |
|---|---|
| `danaco-nexus-staging.service` | API i pliki wydania (127.0.0.1:8950) |
| `danaco-nexus-worker-staging.service` | proces roboczy: wykonuje zlecenia agenta |
| `danaco-nexus-cloud-staging.service` | chmura testowa — osobny Nextcloud (127.0.0.1:8945, `deploy/chmura/README.md`) |

Kolejką zadań jest tabela `runs` w bazie, a staging ma własną bazę — bez własnego
procesu roboczego przyjmuje zlecenie kodem 202 i nigdy go nie wykonuje, bez śladu na
ekranie. Obie jednostki należą do `danaco-nexus.target`; stan sprawdza
`systemctl is-active danaco-nexus-worker-staging`.

## Staging i production: co osobne, co wspólne

Po biegu `deploy/wydania/staging-setup.sh` przedsionek ma własną bazę, dane, kolekcję,
bazę Valkey i profil Claude — w tych samych usługach co production. Chmurę testową — osobną instancję
Nextcloud — zakłada `deploy/chmura/staging.sh`:

| Zasób | Production | Staging |
|---|---|---|
| baza PostgreSQL (ten sam klaster) | `nexus` | `nexus_przedsionek` |
| katalog danych | `/danaco-nexus/danaco-projects/danaco-nexus-1.0/environments/production/nexus/data` | `/danaco-nexus/danaco-projects/danaco-nexus-1.0/environments/staging/nexus/data` |
| kolekcja Qdrant (ten sam Qdrant) | `nexus_documents` | `nexus_przedsionek` |
| baza Valkey (to samo gniazdo; 1 to Nextcloud) | 0 | 2 |
| profil Claude (token i sesje agenta) | `/danaco-nexus/danaco-projects/danaco-nexus-1.0/environments/production/nexus/data/claude-profil` | `/danaco-nexus/danaco-projects/danaco-nexus-1.0/environments/staging/nexus/data/claude-profil` |
| chmura (Nextcloud) | `cloud.danaco-nexus.pl`, 127.0.0.1:8940, baza `nextcloud` | `test.danaco-nexus.pl/chmura/`, 127.0.0.1:8945, baza `nextcloud_test` |

Wzór konfiguracji przedsionka bez sekretów to `staging.env.example`, a opcje skryptu
(ścieżki, konto; domyślnie układ ns341156) podaje `--help`:

```bash
deploy/wydania/staging-setup.sh --sprawdz   # co trzeba zrobić (kod 1); niczego nie zmienia
deploy/wydania/staging-setup.sh             # zakłada brakujące, dopisuje brakujące zmienne
```

Skrypt dopisuje tylko zmienne, których w konfiguracji stagingu brak, a istniejących nie
zmienia, więc drugi bieg niczego nie zmienia. Wartość wskazującą zasób production — zastaną
albo dopisywaną — zgłasza jako błąd, zanim cokolwiek zmieni. Profil Claude przełącza dopiero
wtedy, gdy leży w nim token (`oauth-token`, prawa 600, kładzie go koordynator): bez tokenu
staging zostaje przy profilu production, zamiast stracić agenta. Nowe wartości działają od
restartu obu jednostek stagingu naraz.

Kolekcję Qdrant zakłada aplikacja przy pierwszym indeksowaniu. Wpisy stagingu sprzed
przełączenia zostają w kolekcji production (oddziela je `owner_id`), a bazę wiedzy stagingu
odtwarza `python -m nexus.cli przeindeksuj-wiedze` w jego środowisku. Numer bazy Valkey rozdziela
klucze (np. listę podłączonych komputerów), ale nie kanały powiadomień, które w Valkey są wspólne
dla wszystkich baz. Ich nazwy niosą identyfikatory zadań, a każde środowisko szuka rozmowy we
własnej bazie, więc cudze powiadomienie najwyżej budzi zbędne odpytanie.

**Chmura stagingu jest osobna.** Staging pracuje na własnym Nextcloud
(`deploy/chmura/README.md`): kod, pliki kont, baza `nextcloud_test`, hasło aplikacji i sekret logowania
jednokrotnego należą do stagingu, a konta `nexus-<id>` zakłada `occ.sh` wydania stagingu
z parametrami tej instancji (`NEXUS_CHMURA_OCC`, `NEXUS_CHMURA_KONTO`, `_KATALOG`, `_PHP_INI`, `_TMP`
w `przedsionek.env`). Wszystkie te zmienne ustawia `deploy/chmura/staging.sh`; `staging-setup.sh`
zgłasza błąd, gdy przy ustawionym `NEXUS_CHMURA_URL` którejś brakuje albo wskazuje production — wtedy
staging zakładałby konta w chmurze production. Pusty `NEXUS_CHMURA_URL` wyłącza chmurę w stagingu.
Chmura testowa nie ma Valkey (baza 1 należy do chmury production) — to dane
próbne. Kontem właściciela stagingu chmura testowa pracuje na swoim koncie technicznym `admin`, nie na
plikach production.

## Materiały portalu

Wydanie wnosi kod, nie treść: blog, centrum wiedzy i dokumentacja mieszkają w bazie i
przeżywają wymianę wydania. Materiały przygotowane w repozytorium wczytuje osobne
polecenie — uruchamiane w środowisku, którego dotyczy:

```
deploy/nexus-cli.sh materialy-portalu --katalog dokumentacja/portal/tresci-startowe                 # production
deploy/nexus-cli.sh --przedsionek materialy-portalu --katalog dokumentacja/portal/tresci-startowe   # przedsionek
```

`nexus-cli.sh` uruchamia kod wersji, na której stoi etap (`produkcja/biezaca` albo
`przedsionek/wersja`), z konfiguracją `konfiguracja/nexus.env` i `konfiguracja/<etap>.env` etapu — nie kod drzewa
roboczego, bo polecenia zakładają schemat bazy. Gdy etap nie ma wersji, polecenie kończy się
błędem. Ścieżki w argumentach (`--katalog dokumentacja/...`) liczą się od korzenia repozytorium.

Domyślnie powstają szkice, `--opublikuj` publikuje od razu, a powtórne wczytanie nadpisuje
pozycję o tym samym adresie. Szczegóły: `dokumentacja/portal/tresci-startowe/README.md`.

**Poprawka w pliku sama nie dochodzi do klienta.** Wydanie jej nie wnosi, a portal czyta
bazę — dopóki nikt nie uruchomi polecenia powyżej, na stronie stoi poprzednia wersja
tekstu. Po każdej zmianie w `dokumentacja/portal/tresci-startowe` wczytaj materiały ponownie
w obu środowiskach. Uwaga: wczytanie nadpisuje pozycję o tym samym adresie, więc zabierze
też poprawki naniesione wcześniej w panelu portalu.
