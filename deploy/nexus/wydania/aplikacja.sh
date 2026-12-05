# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
# shellcheck shell=bash disable=SC2153
# Haki wydań aplikacji Nexus dla wspólnych skryptów repozytorium głównego
# (repozytorium/wydania, konfiguracja deploy/server-release/nexus.conf, opis haków w wydania/README.md).
#
# Plik tylko definiuje funkcje: wczytują go build.sh i build-copy.sh z drzewa budowy oraz
# promote.sh, rollback.sh i smoke-test.sh z wersji, na której działają. Zmienne i funkcje wspólnych
# skryptów: KORZEN_KODU (drzewo budowy), KATALOG_APLIKACJI, WERSJE, BIEZACA, KATALOG_BLOKAD,
# ZNACZNIK, DZIENNIK, BEZ_KONTROLI, TYMCZASOWE, SPRZATANIE, ETAP, powiedz, mow.
# Kroki budowy opisuje tabela „Kroki budowy” w deploy/wydania/README.md.

# Zależności interfejsu kopii do budowy dokładnie z blokady — budowa nie zależy od stanu drzewa
# wspólnego.
przygotuj_kopie_aplikacji() {
  (cd "$1/frontend" && npm ci --prefer-offline --no-audit --no-fund)
}

# Konfiguracja usług nie leży w repozytorium (konfiguracja/ etapów, prawa 600 dla danaco-nexus),
# więc PATH usług trzeba podać wprost — inaczej krok „programy narzędzi” sprawdziłby po cichu PATH
# powłoki, w której stoi kontrola.
sprawdz_parametry_aplikacji() {
  if [ "$BEZ_KONTROLI" != "--bez-kontroli" ] && [ -z "${NEXUS_PATH_USLUGI:-}" ]; then
    echo "Podaj NEXUS_PATH_USLUGI: PATH usług, którym kontrola sprawdza programy narzędzi." >&2
    exit 2
  fi
}

# Odcisk źródeł na starcie biegu.
#
# Kontrola liczy kilkanaście minut i czyta drzewo robocze **w kilku różnych momentach**:
# pytest na początku, testy interfejsu w środku, `npm run build` na końcu. Jeżeli w tym
# czasie zmienią się źródła, wydanie powstaje z innego kodu niż ten, który przeszedł testy.
# Liczymy sumę kontrolną **treści** plików źródłowych — razem z konfiguracją budowy
# interfejsu (`vite.config.ts` niesie cały manifest PWA i reguły service workera,
# `index.html` wpięcie ekranu ładowania, `package.json` haki `pretest`/`prebuild`).
# Pomijamy to, co kontrola sama wytwarza: `frontend/src/tokens.css` i
# `frontend/src/dane/narzedzia.ts` odtwarza hak `pretest`/`prebuild` przy każdym uruchomieniu.
odcisk_aplikacji() {
  # Blokada zależności też: z niej powstaje środowisko Pythona wersji. Testy i blokady klientów
  # też: kontrola je uruchamia (testy-klientow.sh). Tylko istniejące — brakująca ścieżka
  # w `find` kończy potok błędem.
  local zaleznosci=()
  for plik in backend/pyproject.toml backend/uv.lock \
    desktop/test desktop/package.json desktop/package-lock.json \
    extension/testy extension/package.json extension/package-lock.json extension/tsconfig.json \
    extension/manifest.json extension/buduj.mjs android/android/app/build.gradle android/android/app/src; do
    if [ -e "$plik" ]; then zaleznosci+=("$plik"); fi
  done
  # W android/android/app/src budowa APK (`npx cap sync android` w buduj-apk.sh) sama zapisuje
  # kopię interfejsu i konfigurację Capacitora — pliki spoza gita (android/android/.gitignore),
  # które odcisk liczyłby jako zmianę źródeł w trakcie kontroli.
  find backend/nexus backend/tests frontend/src frontend/scripts deploy desktop/src extension/src \
    frontend/vite.config.ts frontend/index.html frontend/package.json frontend/tsconfig.json \
    "${zaleznosci[@]}" -type f \
    ! -path 'frontend/src/tokens.css' \
    ! -path 'frontend/src/dane/narzedzia.ts' \
    ! -path 'android/android/app/src/main/assets/public/*' \
    ! -path 'android/android/app/src/main/assets/capacitor.config.json' \
    ! -path 'android/android/app/src/main/assets/capacitor.plugins.json' \
    ! -path 'android/android/app/src/main/res/xml/config.xml' \
    ! -name '*.pyc' \
    -print0 2>/dev/null | sort -z | xargs -0 cat 2>/dev/null | cksum
}

# Zatrzymanie testów klientów w tle przy przerwaniu budowy (pułapka EXIT build.sh, SPRZATANIE).
# Najpierw rodzic: gdyby zginęło samo dziecko, podpowłoka poszłaby do następnego polecenia
# i trzymałaby dalej blokadę kontroli; potomków zbieramy przed zabiciem rodzica.
zakoncz_drzewo() {
  local dziecko dzieci
  dzieci="$(pgrep -P "$1" 2>/dev/null || true)"
  kill "$1" 2>/dev/null || true
  for dziecko in $dzieci; do zakoncz_drzewo "$dziecko"; done
}
zakoncz_testy_klientow() {
  if [ -n "${PID_KLIENCI:-}" ] && kill -0 "$PID_KLIENCI" 2>/dev/null; then
    zakoncz_drzewo "$PID_KLIENCI"
    wait "$PID_KLIENCI" 2>/dev/null || true
  fi
}

# Kontrola i budowa: od kontroli zależności interfejsu po klientów natywnych. Rodzaj kontroli
# (RODZAJ_KONTROLI): na produkcję promote.sh przyjmuje tylko „pelna” — pełny przebieg wszystkich
# testów na serwerze (NEXUS_KONTROLA_PELNA=1), nie wybór testów zmienionych.
# shellcheck disable=SC2034
zbuduj_aplikacji() {
  PYTHON="$KORZEN_KODU/.venv/bin/python"
  UV="${UV:-${NEXUS_PROGRAMS_DIR:?ustaw NEXUS_PROGRAMS_DIR}/bin/uv}"
  # Pełny przebieg testów mieści się w kilku minutach (równolegle 3 min, sekwencyjnie 4–14 min zależnie
  # od obciążenia serwera); powyżej limitu to zakleszczenie albo przeciążenie.
  LIMIT_PYTEST_S="${LIMIT_PYTEST_S:-900}"
  PID_KLIENCI=""
  SPRZATANIE+=(zakoncz_testy_klientow)
  WYBOR_TESTOW=""

  powiedz "--- dryf zależności interfejsu ---"
  # Testy i budowa interfejsu biorą frontend/node_modules — mają to być wersje z package-lock.json.
  # Bez tego kroku interfejs budował się z tego, co akurat leżało w drzewie.
  # W drzewie wspólnym kontrola nie robi `npm ci` sama: usunęłoby node_modules pracującym obok
  # sesjom i kopiom /verify. Rozjazd przerywa budowę z poleceniem naprawy; kopia do budowy
  # (build-copy.sh) ma własne node_modules z `npm ci`.
  node "$KORZEN_KODU/narzedzia/kontrola/dryf-node-modules.mjs" frontend 2>&1 | tee -a "$DZIENNIK" >&2

  if [ "$BEZ_KONTROLI" != "--bez-kontroli" ]; then
    powiedz "--- sekrety ---"
    # Klucz wpisany „na chwilę” do repozytorium zostaje w historii na zawsze, a zauważa się
    # go dopiero po wycieku. Skan trwa ćwierć sekundy na całej historii (115 commitów,
    # 5,5 MB), więc nie ma powodu, żeby go tu nie było. Zawężenia fałszywych trafień —
    # hasła kont testowych — stoją w `.gitleaks.toml` i dotyczą wyłącznie reguły ogólnej;
    # prawdziwy klucz w pliku testu nadal zapala czerwone światło.
    if command -v gitleaks >/dev/null 2>&1; then
      # `gitleaks git` skanuje historię repozytorium; `detect` jest w gitleaks 8.30 ukryte i przestarzałe.
      # W monorepo historia obejmuje też scalone repozytoria pozostałych programów, a ich ocenione
      # fałszywe trafienia stoją w plikach `.gitleaksignore` w korzeniu i w katalogach programów.
      # gitleaks czyta sam tylko `.gitleaksignore` skanowanego katalogu, więc kontrola składa
      # wszystkie śledzone listy w jedną (same odciski, bez wartości sekretów).
      WYJATKI_SEKRETOW="$(mktemp)"
      TYMCZASOWE+=("$WYJATKI_SEKRETOW")
      if KORZEN_REPOZYTORIUM="$(git rev-parse --show-toplevel 2>/dev/null)"; then
        (cd "$KORZEN_REPOZYTORIUM" && git ls-files -z -- '.gitleaksignore' '*/.gitleaksignore' |
          xargs -0 -r cat) >"$WYJATKI_SEKRETOW"
      fi
      gitleaks git --no-banner --redact --gitleaks-ignore-path "$WYJATKI_SEKRETOW" >>"$DZIENNIK" 2>&1
    else
      powiedz "--- sekrety: pominięte (brak gitleaks) ---"
    fi
    powiedz "--- blokada zależności Pythona ---"
    # Wydanie instaluje zależności z backend/uv.lock (niżej). Blokada nieaktualna względem
    # pyproject.toml zatrzymuje kontrolę, a znane podatności w zablokowanych wersjach — też:
    # przypięta wersja nie aktualizuje się sama, więc bez tego kroku dziura zostałaby na stałe.
    # Aktualizacja zależności: `uv lock --upgrade-package <pakiet>` w osobnym commicie.
    (cd backend && "$UV" lock --check) >>"$DZIENNIK" 2>&1
    OSV="$(command -v osv-scanner || echo ${NEXUS_PROGRAMS_DIR:?ustaw NEXUS_PROGRAMS_DIR}/security/osv-scanner)"
    if [ -x "$OSV" ]; then
      # Blokady Pythona i npm (interfejs, pulpit, rozszerzenie, Android). Wyjątek dla podatności bez
      # wersji naprawionej stoi w osv-scanner.toml obok blokady, z terminem i powodem.
      OPCJE_OSV=()
      for blokada in backend/uv.lock frontend/package-lock.json desktop/package-lock.json \
        extension/package-lock.json android/package-lock.json; do
        if [ -f "$blokada" ]; then OPCJE_OSV+=(-L "$blokada"); fi
      done
      "$OSV" scan source "${OPCJE_OSV[@]}" >>"$DZIENNIK" 2>&1
    else
      powiedz "--- podatności zależności: pominięte (brak osv-scanner) ---"
    fi
    # Testy biegną w .venv repozytorium, a wydanie dostaje wersje z blokady. Gdy te zbiory
    # się rozeszły, przeszły testy innych wersji niż te, które trafią do wydania — mówimy o tym
    # wprost (bez przerywania: .venv repozytorium ma też narzędzia testów spoza zależności).
    POROWNANIE="$(mktemp -d)"
    TYMCZASOWE+=("$POROWNANIE")
    (cd backend && "$UV" export --frozen --all-extras --no-dev --no-emit-project --no-hashes) \
      >"$POROWNANIE/blokada" 2>>"$DZIENNIK"
    "$UV" pip freeze --python "$PYTHON" --exclude-editable >"$POROWNANIE/zamrozenie" 2>>"$DZIENNIK"
    if ! "$PYTHON" "$KORZEN_KODU/deploy/wydania/zgodnosc-blokady.py" "$POROWNANIE/blokada" \
      "$POROWNANIE/zamrozenie" >>"$DZIENNIK" 2>&1; then
      powiedz "UWAGA: .venv kontroli różni się od backend/uv.lock — testy biegną na innych wersjach niż wydanie (lista w dzienniku)"
    fi
    rm -rf "$POROWNANIE"
    powiedz "--- ruff ---"
    "$KORZEN_KODU/.venv/bin/ruff" check backend >>"$DZIENNIK" 2>&1
    powiedz "--- schemat zdarzeń SSE ---"
    # Typy zdarzeń serwera, interfejsu WWW i Androida pochodzą z jednego schematu; rozjazd zatrzymuje kontrolę.
    "$KORZEN_KODU/.venv/bin/python" -I narzedzia/zdarzenia-sse/generuj.py --sprawdz >>"$DZIENNIK" 2>&1
    powiedz "--- shellcheck ---"
    # Wszystkie śledzone *.sh i skrypty bez rozszerzenia instalowane jako polecenia serwera.
    # Kontrola wydania na serwerze jest jedynym sprawdzeniem przed wydaniem — GitHub nie uruchamia testów.
    SHELLCHECK="$(command -v shellcheck || echo ${NEXUS_PROGRAMS_DIR:?ustaw NEXUS_PROGRAMS_DIR}/code/narzedzia/shellcheck/shellcheck)"
    if [ -x "$SHELLCHECK" ] && git rev-parse --git-dir >/dev/null 2>&1; then
      git ls-files -z '*.sh' | xargs -0 -r -P 8 -n 40 "$SHELLCHECK" -x >>"$DZIENNIK" 2>&1
      "$SHELLCHECK" -x deploy/poczta/danaco-mail-cert deploy/poczta/danaco-poczta-sondy >>"$DZIENNIK" 2>&1
    else
      powiedz "--- shellcheck: pominięte (brak shellcheck albo drzewo poza gitem) ---"
    fi
    powiedz "--- martwy kod (vulture) ---"
    # Martwego kodu nie może przybywać. Nazwy, które woła tylko framework (trasy FastAPI,
    # narzędzia agenta, kolumny modeli, wywołania zwrotne HTMLParser), stoją w
    # backend/vulture_wyjatki.py; próg 80 zgłasza nieużywane importy, zmienne i kod nieosiągalny.
    # vulture nie jest zależnością projektu, tylko programem serwera — bez niego krok mówi
    # o pominięciu, jak skan sekretów. Kod 3 (znaleziony martwy kod) przerywa kontrolę.
    VULTURE="$(command -v vulture || echo ${NEXUS_PROGRAMS_DIR:?ustaw NEXUS_PROGRAMS_DIR}/bin/vulture)"
    if [ -x "$VULTURE" ]; then
      (cd backend && "$VULTURE" nexus vulture_wyjatki.py --min-confidence 80) >>"$DZIENNIK" 2>&1
    else
      powiedz "--- martwy kod: pominięte (brak vulture) ---"
    fi
    # Testy interfejsu i klientów nie zależą od pytest ani od siebie z pytest – idą obok niego
    # w tle (osobne dzienniki, dopisywane po zakończeniu), a kontrola czeka na oba wyniki.
    powiedz "--- testy interfejsu i klientów w tle ---"
    TMP_KLIENCI="$(mktemp -d)"
    TYMCZASOWE+=("$TMP_KLIENCI")
    # Vitest tylko dla plików zmienionych od commitu wydania produkcyjnego (--changed); bez tego
    # commitu w historii albo z NEXUS_KONTROLA_PELNA=1 – wszystkie testy interfejsu.
    OPCJE_VITEST=(--testTimeout=30000)
    BAZA_ZMIAN="$(head -n 1 "$BIEZACA/WYDANIE-COMMIT" 2>/dev/null || true)"
    if [ "${NEXUS_KONTROLA_PELNA:-0}" != 1 ] && [ -n "$BAZA_ZMIAN" ] && git cat-file -e "$BAZA_ZMIAN^{commit}" 2>/dev/null; then
      OPCJE_VITEST+=(--changed "$BAZA_ZMIAN")
      printf 'testy interfejsu: zmienione od %s (wydanie produkcyjne)\n' "${BAZA_ZMIAN:0:8}" | tee -a "$DZIENNIK" >&2
    fi
    (
      set +e
      # Limit pojedynczego testu wyższy niż domyślne 5 s: obok biegnie pytest na wszystkich rdzeniach.
      (cd frontend && npx tsc --noEmit && npm test -- "${OPCJE_VITEST[@]}") >"$TMP_KLIENCI/interfejs.log" 2>&1
      echo $? >"$TMP_KLIENCI/interfejs.kod"
      bash "$KORZEN_KODU/deploy/wydania/testy-klientow.sh" desktop >"$TMP_KLIENCI/desktop.log" 2>"$TMP_KLIENCI/desktop.err"
      echo $? >"$TMP_KLIENCI/desktop.kod"
      bash "$KORZEN_KODU/deploy/wydania/testy-klientow.sh" extension >"$TMP_KLIENCI/extension.log" 2>"$TMP_KLIENCI/extension.err"
      echo $? >"$TMP_KLIENCI/extension.kod"
    ) &
    PID_KLIENCI=$!
    powiedz "--- pytest ---"
    # Limit czasu i zrzut stosów: przy dwóch przebiegach naraz zdarza się zakleszczenie
    # w okolicy `test_agent.py::test_subagents_become_nested_events` (atrapa CLI uruchamia
    # prawdziwy serwer MCP jako proces wnuka). Bez limitu zakleszczony przebieg wisiałby godzinami
    # i trzymał blokadę kontroli; z limitem kończy się błędem i zostawia w dzienniku ślad, gdzie stanęła.
    # Własny katalog tymczasowy: domyślny `pytest-of-<konto>` dzielą wszystkie przebiegi konta,
    # a każdy kasuje w nim najstarsze katalogi `pytest-N` — także ten, na którym kontrola jeszcze
    # pracuje (kilka pytest naraz kończyło się `no such table: files` w test_limit_przestrzeni_konta).
    TMP_PYTEST="$(mktemp -d)"
    TYMCZASOWE+=("$TMP_PYTEST")
    # Przebieg nie zależy od środowiska powłoki: PYTEST_ADDOPTS z `-m "not serwer"` albo `--deselect`
    # zawęziłby kontrolę po cichu (dziennik pokazywałby same „passed”, choć część testów się nie
    # wykonała). Jedyne odznaczenia to wykaz niżej, a kontrola liczby testów porównuje zebrane
    # z wykonanymi.
    ODZNACZONE_TESTY=(tests/test_research.py::test_openalex_real_network)
    OPCJE_ODZNACZEN=()
    for odznaczony in "${ODZNACZONE_TESTY[@]}"; do OPCJE_ODZNACZEN+=(--deselect "$odznaczony"); done
    (cd backend && PYTEST_ADDOPTS="" "$PYTHON" -m pytest --collect-only -q -p no:cacheprovider) \
      >"$TMP_PYTEST/zebrane.txt" 2>&1 || {
      cat "$TMP_PYTEST/zebrane.txt" >>"$DZIENNIK"
      false
    }
    ZEBRANE_TESTY="$(sed -nE 's/^([0-9]+) tests? collected.*/\1/p' "$TMP_PYTEST/zebrane.txt" | tail -n 1)"
    if [ -z "$ZEBRANE_TESTY" ]; then
      tail -n 5 "$TMP_PYTEST/zebrane.txt" >>"$DZIENNIK"
      powiedz "BŁĄD: pytest --collect-only nie podał liczby zebranych testów"
      false
    fi
    printf 'testy zebrane: %s\n' "$ZEBRANE_TESTY" >>"$DZIENNIK"
    # Równolegle (pytest-xdist z extra `test` blokady), gdy środowisko kontroli go ma: pełny przebieg
    # sekwencyjny trwa 4 min na spokojnym serwerze, ale 14 min, gdy inne sesje obciążają procesory
    # (pomiary w deploy/wydania/README.md, „Czas kroku pytest”). `--dist loadgroup` dzieli testy
    # pojedynczo, a pliki dzielące zasoby systemu (WSPOLNE_ZASOBY w tests/conftest.py: zakresy systemd
    # terminala, gniazda przeglądarki) trzyma każdy w jednym procesie. Procesów
    # roboczych jest tyle, ile rdzeni minus 8 (zapas dla testów interfejsu w tle i usług serwera).
    # PYTEST_XDIST_N ustawia liczbę wprost, PYTEST_XDIST_N=0 wymusza przebieg sekwencyjny.
    ROWNOLEGLE=()
    RDZENIE="$(nproc 2>/dev/null || echo 4)"
    LICZBA_PROCESOW="${PYTEST_XDIST_N:-$((RDZENIE > 12 ? RDZENIE - 8 : 4))}"
    if [ "$LICZBA_PROCESOW" != 0 ] && PYTEST_ADDOPTS="" "$PYTHON" -c 'import xdist' 2>/dev/null; then
      ROWNOLEGLE=(-n "$LICZBA_PROCESOW" --dist loadgroup)
      printf 'pytest: równolegle, procesy %s (pytest-xdist, podział wg testów, pliki ze wspólnymi zasobami razem)\n' "$LICZBA_PROCESOW" | tee -a "$DZIENNIK" >&2
    else
      printf 'pytest: sekwencyjnie (PYTEST_XDIST_N=0 albo brak pytest-xdist w środowisku kontroli)\n' | tee -a "$DZIENNIK" >&2
    fi
    # Tylko testy dotknięte zmianą (pytest-testmon): baza powiązań test ↔ kod leży przy blokadzie
    # kontroli i przechodzi między budowami. Bez bazy, z NEXUS_KONTROLA_PELNA=1 albo bez pytest-testmon
    # w środowisku idzie pełny przebieg (i zapisuje bazę na następne razy).
    # testmon nie widzi zależności od plików innych niż Python (skrypty deploy/, szablony, JSON), więc
    # przebieg jest też pełny (--testmon-noselect: wszystkie testy, baza powiązań dalej aktualizowana), gdy
    # od wydania produkcyjnego zmieniło się deploy/ albo zależności backendu, gdy tego wydania nie ma
    # w historii, i gdy od ostatniego pełnego zielonego przebiegu minęło NEXUS_KONTROLA_PELNA_CO_H godzin (24).
    TRYB_TESTMON=()
    WYBOR_TESTOW=pelny
    POWOD_PELNEGO=""
    ZNACZNIK_PELNEGO="$KATALOG_BLOKAD/.pytest-ostatni-pelny"
    if [ "${NEXUS_KONTROLA_PELNA:-0}" != 1 ] && PYTEST_ADDOPTS="" "$PYTHON" -c 'import testmon' 2>/dev/null; then
      export TESTMON_DATAFILE="$KATALOG_BLOKAD/.testmondata"
      TRYB_TESTMON=(--testmon -o "cache_dir=$TMP_PYTEST/cache")
      if [ -z "$BAZA_ZMIAN" ] || ! git cat-file -e "$BAZA_ZMIAN^{commit}" 2>/dev/null; then
        POWOD_PELNEGO="brak commitu wydania produkcyjnego w historii"
      elif [ -n "$(git diff --name-only "$BAZA_ZMIAN" HEAD -- deploy backend/pyproject.toml backend/uv.lock)" ]; then
        POWOD_PELNEGO="zmiana w deploy/ albo zależnościach backendu od ${BAZA_ZMIAN:0:8}"
      elif [ ! -f "$ZNACZNIK_PELNEGO" ] ||
        [ -n "$(find "$ZNACZNIK_PELNEGO" -mmin +"$((${NEXUS_KONTROLA_PELNA_CO_H:-24} * 60))" 2>/dev/null)" ]; then
        POWOD_PELNEGO="ostatni pełny przebieg starszy niż ${NEXUS_KONTROLA_PELNA_CO_H:-24} h"
      fi
      if [ -n "$POWOD_PELNEGO" ]; then
        TRYB_TESTMON+=(--testmon-noselect)
      elif [ -f "$TESTMON_DATAFILE" ]; then
        WYBOR_TESTOW=zmienione
      fi
    else
      TRYB_TESTMON=(-p no:cacheprovider)
    fi
    printf 'pytest: testy %s (pytest-testmon: %s)%s\n' "$WYBOR_TESTOW" "${TESTMON_DATAFILE:-wyłączony}" \
      "${POWOD_PELNEGO:+; pełny przebieg: $POWOD_PELNEGO}" | tee -a "$DZIENNIK" >&2
    WYNIK_PYTESTA=0
    (cd backend && PYTEST_ADDOPTS="" timeout "$LIMIT_PYTEST_S" "$PYTHON" -m pytest -q "${TRYB_TESTMON[@]}" \
      -o faulthandler_timeout=600 --basetemp "$TMP_PYTEST/podstawa" "${ROWNOLEGLE[@]}" \
      "${OPCJE_ODZNACZEN[@]}") 2>&1 | tee "$TMP_PYTEST/wynik.txt" >>"$DZIENNIK" || WYNIK_PYTESTA="${PIPESTATUS[0]}"
    # pytest kończy się kodem 5, gdy zmiana nie dotyka żadnego testu – to wynik zielony.
    if [ "$WYBOR_TESTOW" = zmienione ] && [ "$WYNIK_PYTESTA" -eq 5 ]; then WYNIK_PYTESTA=0; fi
    # Liczby idą do dziennika także przy czerwonym teście; przerwany przebieg (limit czasu) nie ma
    # wiersza podsumowania, więc kontrola milczy o tym, czego nie ma. Przy wyborze testów zmienionych
    # liczba wykonanych jest z założenia mniejsza od zebranych – kontrola dotyczy przebiegu pełnego.
    KONTROLA_LICZBY=0
    if [ "$WYBOR_TESTOW" = zmienione ]; then
      tail -n 1 "$TMP_PYTEST/wynik.txt" | sed 's/^/pytest (testy dotknięte zmianą): /' | tee -a "$DZIENNIK" >&2
    elif [ "$WYNIK_PYTESTA" -ne 124 ]; then
      python3 "$KORZEN_KODU/deploy/wydania/kontrola-liczby-testow.py" "$ZEBRANE_TESTY" "${#ODZNACZONE_TESTY[@]}" \
        "$TMP_PYTEST/wynik.txt" 2>&1 | tee -a "$DZIENNIK" >&2 || KONTROLA_LICZBY=1
    fi
    if [ "$WYNIK_PYTESTA" -eq 0 ]; then WYNIK_PYTESTA="$KONTROLA_LICZBY"; fi
    if [ "$WYBOR_TESTOW" = pelny ] && [ "$WYNIK_PYTESTA" -eq 0 ]; then touch "$ZNACZNIK_PELNEGO"; fi
    rm -rf "$TMP_PYTEST"
    # Kod wyjścia to kod pytest (124 = limit czasu) albo 1 przy niezgodnej liczbie testów.
    (exit "$WYNIK_PYTESTA")
    wait "$PID_KLIENCI" || true
    sprawdz_czesc() {
      # Jak przed przeniesieniem w tło: pełne wyjście do dziennika, podsumowanie (stderr) też na ekran.
      cat "$TMP_KLIENCI/$1.log" >>"$DZIENNIK"
      if [ -f "$TMP_KLIENCI/$1.err" ]; then
        tee -a "$DZIENNIK" <"$TMP_KLIENCI/$1.err" >&2
      fi
      local kod
      kod="$(cat "$TMP_KLIENCI/$1.kod" 2>/dev/null || echo 1)"
      # Wynik przez return: porażka polecenia wewnątrz funkcji zakończyłaby skrypt bez pułapki ERR.
      [ "$kod" = 0 ] && return 0
      return 1
    }
    powiedz "--- testy interfejsu ---"
    sprawdz_czesc interfejs
    powiedz "--- testy desktopu ---"
    sprawdz_czesc desktop
    powiedz "--- testy rozszerzenia ---"
    sprawdz_czesc extension
    rm -rf "$TMP_KLIENCI"
    powiedz "--- komentarze z historią ---"
    # Zapadka: komentarzy z datą albo narracją „wcześniej…” w kodzie klientów nie może
    # przybywać — próg w narzedzia/kontrola/komentarze-historia.prog, docelowo 0. Sam Python
    # z biblioteki standardowej, więc interpreter z PATH wystarcza.
    python3 "$KORZEN_KODU/narzedzia/kontrola/komentarze-historia.py" 2>&1 | tee -a "$DZIENNIK" | tail -n 3 >&2
    powiedz "--- programy narzędzi ---"
    # Testy tego nie złapią: przy braku programu pomijają przypadek zamiast zgłosić błąd.
    # Tak zniknął cały skład dokumentów — `typst` leżał poza PATH usług, a `typeset_document`
    # odmawiał pracy dopiero przy użytkowniku. Sprawdzamy **ścieżką usługi**, bo to ona
    # obowiązuje po wdrożeniu, a nie ścieżka powłoki, w której stoi kontrola: z parametru
    # NEXUS_PATH_USLUGI (na ns341156 obowiązkowy), a bez niego z `.env` repozytorium.
    # Bez obu (świeże repozytorium przed instalacją) sprawdzamy ścieżką powłoki.
    SCIEZKA_USLUGI="${NEXUS_PATH_USLUGI:-}"
    if [ -z "$SCIEZKA_USLUGI" ] && [ -f "$KORZEN_KODU/.env" ]; then
      SCIEZKA_USLUGI="$(sed -n 's/^PATH=//p' "$KORZEN_KODU/.env" | tail -1 | tr -d '"')"
    fi
    (cd backend && PATH="${SCIEZKA_USLUGI:-$PATH}" "$PYTHON" -c "
import sys
from nexus.doctor import check_programy_narzedzi

wynik = check_programy_narzedzi()
print(wynik.detail)
sys.exit(0 if wynik.ok else 1)
  ") >>"$DZIENNIK" 2>&1
    powiedz "--- programy serwera dla agenta ---"
    # Agent pracuje na programach serwera (run_program); drzewo dziedzin dostaje w instrukcji
    # serwera narzędzi, a wykazu programów nie ma w instrukcji systemowej. Krok pokazuje, ile
    # dziedzin i programów agent zna i jak duża jest instrukcja: argument polecenia ma limit 128 KiB.
    (cd backend && "$PYTHON" -c "
from nexus.agent.prompt import system_prompt
from nexus.programy_serwera import dziedziny, liczba_programow

tekst = system_prompt(True, True, 4)
print(f'{len(dziedziny())} dziedzin, {liczba_programow()} programów, instrukcja {len(tekst.encode()) // 1024} KiB')
  ") 2>&1 | tee -a "$DZIENNIK" >&2 || true
  fi

  powiedz "--- budowa interfejsu ---"
  (cd frontend && npm run build) >>"$DZIENNIK" 2>&1

  # Wynik sprawdzenia języka witryny (R3-G1-w4): zapisuje go plik WYDANIE-JEZYK wersji (niżej), a
  # `promote.sh produkcja` odmawia wersji, w której język nie został sprawdzony. Stan początkowy to
  # „pominięty”: krok LanguageTool ustawia go na „sprawdzony” (kod 0) albo „niedostępny” (kod 2).
  JEZYK_STAN=pominiety
  JEZYK_POWOD="prerender nie biegł"

  # Prerender: każdy adres z mapy witryny dostaje `frontend/dist/prerender/<ścieżka>/index.html`
  # z wypełnionym #root, znacznikami głowy i danymi początkowymi; serwer podaje ten plik zamiast pustej
  # powłoki (`_strona_spa`), a przeglądarka hydratuje go bez migotania. Dane (cennik, treści portalu,
  # mapa witryny) skrypt czyta z działającej instancji: PRERENDER_BAZA, domyślnie produkcja
  # na 127.0.0.1:8930. Liczy się wynik: liczba plików równa liczbie adresów mapy i zero błędów –
  # inaczej kontrola staje. Wydanie zabiera `dist/prerender` razem z `dist` (rsync niżej). Bez skryptu
  # prerenderu albo z NEXUS_WYDANIE_PRERENDER=0 krok jest pominięty z komunikatem, a stare
  # `frontend/dist-ssr` i `frontend/dist/prerender` znikają (gałąź `else` niżej): inaczej stary pakiet
  # ssr trafiłby do `zrodla/frontend` wydania, a stare strony – do `dist`.
  if [ -f frontend/scripts/prerender.ts ] && [ "${NEXUS_WYDANIE_PRERENDER:-1}" != 0 ]; then
    powiedz "--- prerender ---"
    PRERENDER_WYNIK="$(mktemp)"
    TYMCZASOWE+=("$PRERENDER_WYNIK")
    if ! (cd frontend && rm -rf dist-ssr dist/prerender &&
      npx vite build --ssr src/entry-server.tsx --outDir dist-ssr &&
      npm run prerender -- --dist dist --ssr dist-ssr) >"$PRERENDER_WYNIK" 2>&1; then
      cat "$PRERENDER_WYNIK" >>"$DZIENNIK"
      tail -n 12 "$PRERENDER_WYNIK" >&2
      powiedz "PRZERWANE: prerender nie powstał (instancja z danymi: ${PRERENDER_BAZA:-http://127.0.0.1:8930}; PRERENDER_BAZA wskazuje inną)"
      rm -f "$PRERENDER_WYNIK"
      exit 1
    fi
    cat "$PRERENDER_WYNIK" >>"$DZIENNIK"
    PRERENDER_PODSUMOWANIE="$(grep '^prerender: zapisano' "$PRERENDER_WYNIK" | tail -n 1 || true)"
    rm -f "$PRERENDER_WYNIK"
    PRERENDER_ADRESY="$(sed -n 's/.*adresów \([0-9][0-9]*\).*/\1/p' <<<"$PRERENDER_PODSUMOWANIE")"
    PRERENDER_BLEDY="$(sed -n 's/.*błędów \([0-9][0-9]*\).*/\1/p' <<<"$PRERENDER_PODSUMOWANIE")"
    PRERENDER_PLIKI="$(find frontend/dist/prerender -name index.html 2>/dev/null | wc -l)"
    if [ -z "$PRERENDER_ADRESY" ] || [ "$PRERENDER_ADRESY" -lt 1 ] || [ "$PRERENDER_BLEDY" != 0 ] ||
      [ "$PRERENDER_PLIKI" != "$PRERENDER_ADRESY" ]; then
      powiedz "PRZERWANE: prerender ma ${PRERENDER_PLIKI:-0} plików przy ${PRERENDER_ADRESY:-?} adresach mapy witryny i ${PRERENDER_BLEDY:-?} błędach (oczekiwane: tyle samo plików co adresów i 0 błędów)"
      exit 1
    fi
    powiedz "prerender: $PRERENDER_PLIKI stron z $PRERENDER_ADRESY adresów mapy witryny, 0 błędów"
    # Teksty stron po prerenderze: LanguageTool sprawdza to, co zobaczy czytelnik i robot.
    # Kod 0 – czysto; 1 – błędy językowe na ekranie, kontrola staje; 2 – usługa niedostępna: ostrzeżenie
    # na ekranie i dalej (awaria pomocniczej usługi nie blokuje budowy), chyba że
    # NEXUS_WYDANIE_LANGUAGETOOL=wymagany. Tylko w kontroli (z --bez-kontroli pominięte). Wynik (także
    # „niedostępny” i „pominięty”) trafia do WYDANIE-JEZYK, a `promote.sh produkcja` takiej wersji odmawia.
    if [ "$BEZ_KONTROLI" != "--bez-kontroli" ]; then
      powiedz "--- język witryny (LanguageTool) ---"
      if [ -f deploy/seo/languagetool_witryny.py ]; then
        KOD_JEZYKA=0
        python3 deploy/seo/languagetool_witryny.py --katalog frontend/dist/prerender \
          --adres "${NEXUS_LANGUAGETOOL_ADRES:-http://127.0.0.1:8010}" \
          --wyjatki deploy/seo/languagetool_wyjatki.json 2>&1 | tee -a "$DZIENNIK" >&2 || KOD_JEZYKA="${PIPESTATUS[0]}"
        case "$KOD_JEZYKA" in
          0)
            JEZYK_STAN=sprawdzony
            JEZYK_POWOD=""
            ;;
          2)
            if [ "${NEXUS_WYDANIE_LANGUAGETOOL:-}" = wymagany ]; then
              powiedz "PRZERWANE: usługa LanguageTool niedostępna, a NEXUS_WYDANIE_LANGUAGETOOL=wymagany"
              exit 1
            fi
            JEZYK_STAN=niedostepny
            JEZYK_POWOD="usługa LanguageTool niedostępna (kod 2)"
            powiedz "UWAGA: LanguageTool niedostępny (danaco-nexus-languagetool, 127.0.0.1:8010) – język witryny niesprawdzony; wersji nie da się wypchnąć na produkcję (uruchom usługę danaco-nexus-languagetool i zbuduj ponownie)"
            ;;
          *)
            powiedz "PRZERWANE: LanguageTool znalazł błędy w tekstach witryny (kod $KOD_JEZYKA)"
            exit 1
            ;;
        esac
      else
        JEZYK_POWOD="brak deploy/seo/languagetool_witryny.py"
        powiedz "--- język witryny: pominięte (brak deploy/seo/languagetool_witryny.py) ---"
      fi
      # Strona produktu jest zaakceptowana przez właściciela (znacznik witryna-zaakceptowana-2026-10-01):
      # zmiana jej wyglądu zatrzymuje kontrolę, chyba że commit od wydania produkcyjnego niesie wiersz
      # „Zgoda-wlasciciela: strona-produktu” (wtedy porównanie jest tylko informacją, a nowy wzorzec
      # zapisuje `node frontend/scripts/wzorzec-strony.mjs zrob` po odbiorze właściciela).
      if [ ! -f frontend/scripts/wzorzec-strony.mjs ] || [ ! -d deploy/strona-wzorzec ]; then
        # Pełna kontrola (jedyna przyjmowana na produkcję) nie może przejść bez ochrony strony.
        if [ "${NEXUS_KONTROLA_PELNA:-0}" = 1 ]; then
          powiedz "PRZERWANE: brak frontend/scripts/wzorzec-strony.mjs albo deploy/strona-wzorzec — pełna kontrola wymaga kontroli wyglądu strony produktu"
          exit 1
        fi
        powiedz "--- wygląd strony produktu: pominięte (brak frontend/scripts/wzorzec-strony.mjs albo deploy/strona-wzorzec) ---"
      else
        powiedz "--- wygląd strony produktu (wzorzec) ---"
        ZGODA_STRONY=""
        # Bez -q: grep -q kończy przy pierwszym trafieniu, git log dostaje SIGPIPE i pipefail psuje wynik.
        if [ -n "${BAZA_ZMIAN:-}" ] && git cat-file -e "$BAZA_ZMIAN^{commit}" 2>/dev/null &&
          git log --format=%B "$BAZA_ZMIAN..HEAD" | grep '^Zgoda-wlasciciela: strona-produktu$' >/dev/null; then
          ZGODA_STRONY=1
        fi
        if (cd frontend && NODE_PATH="${NODE_PATH:-${NEXUS_PROGRAMS_DIR:?ustaw NEXUS_PROGRAMS_DIR}/code/node/lib/node_modules}" \
          PLAYWRIGHT_BROWSERS_PATH="${PLAYWRIGHT_BROWSERS_PATH_WZORCA:-${NEXUS_PROGRAMS_DIR:?ustaw NEXUS_PROGRAMS_DIR}/web/playwright}" \
          node scripts/wzorzec-strony.mjs porownaj --dist dist) 2>&1 | tee -a "$DZIENNIK" >&2; then
          powiedz "wygląd strony produktu zgodny ze wzorcem"
        elif [ -n "$ZGODA_STRONY" ]; then
          powiedz "UWAGA: wygląd strony produktu różni się od wzorca — zmiana ma zgodę właściciela (Zgoda-wlasciciela: strona-produktu)"
        else
          powiedz "PRZERWANE: wygląd strony produktu różni się od zaakceptowanego wzorca (deploy/strona-wzorzec); zmiana wymaga zgody właściciela"
          exit 1
        fi
      fi
    else
      JEZYK_POWOD="budowa z --bez-kontroli"
    fi
  else
    if [ ! -f frontend/scripts/prerender.ts ]; then
      JEZYK_POWOD="brak frontend/scripts/prerender.ts"
      POWOD_PRERENDERU="brak frontend/scripts/prerender.ts"
    else
      JEZYK_POWOD="NEXUS_WYDANIE_PRERENDER=0"
      POWOD_PRERENDERU="NEXUS_WYDANIE_PRERENDER=0"
    fi
    rm -rf frontend/dist-ssr frontend/dist/prerender
    powiedz "--- prerender: pominięte ($POWOD_PRERENDERU; usunięto stare dist-ssr i dist/prerender) ---"
  fi

  # Klienci natywni: rozszerzenie zawsze, pulpit i Android tylko z certyfikatem i kluczem
  # podpisu (deploy/wydania/klienci.sh) — bez nich krok je pomija z powodem na ekranie, a kontrola
  # idzie dalej. Przed kontrolą plików śledzonych i odciskiem źródeł: obie obejmują też budowę
  # klientów. Wynik w .tmp kopii (poza gitem), po kontroli w <wersja>/pobieranie. Szczegóły budowy
  # do dziennika, podsumowanie (pliki, pominięci klienci) także na ekran. Z --bez-kontroli
  # (awaryjnie) i z NEXUS_WYDANIE_KLIENCI=0 pomijane — wersja nie ma wtedy katalogu pobieranie.
  KLIENCI=""
  if [ "$BEZ_KONTROLI" != "--bez-kontroli" ] && [ "${NEXUS_WYDANIE_KLIENCI:-1}" = 1 ]; then
    powiedz "--- klienci natywni ---"
    KLIENCI="$KORZEN_KODU/.tmp/klienci-$ZNACZNIK"
    TYMCZASOWE+=("$KLIENCI")
    rm -rf "$KLIENCI"
    # shellcheck disable=SC2094
    NEXUS_SEKRETY_PRODUKCJI="$(sekrety_etapu produkcja)" bash "$KORZEN_KODU/deploy/wydania/klienci.sh" "$KLIENCI" 2>>"$DZIENNIK" | tee -a "$DZIENNIK" >&2
  fi

  if [ "$BEZ_KONTROLI" != "--bez-kontroli" ] && [ "${NEXUS_KONTROLA_PELNA:-0}" = 1 ] && [ "$WYBOR_TESTOW" = pelny ]; then
    RODZAJ_KONTROLI=pelna
  else
    RODZAJ_KONTROLI=czesciowa
  fi
}

# Kontrola zmieniła plik śledzony: hak `prebuild` odtwarza `frontend/src/dane/narzedzia.ts` z rejestru
# narzędzi w kodzie — różnica znaczy, że rejestr zmienił się bez odtworzenia katalogu.
podpowiedz_zmian_aplikacji() {
  if grep -q 'frontend/src/dane/narzedzia.ts' <<<"$1"; then
    powiedz "katalog narzędzi z rejestru różni się od zatwierdzonego: cd frontend && npm run narzedzia, zatwierdź frontend/src/dane/narzedzia.ts i zbuduj ponownie"
  fi
}

# Skład wersji w katalogu $1: kod, gotowy interfejs, źródła klientów, paczki klientów, własne
# środowisko Pythona z blokady i wynik sprawdzenia języka witryny (WYDANIE-JEZYK).
artefakt_aplikacji() {
  local WERSJA="$1"
  PYTHON="$KORZEN_KODU/.venv/bin/python"
  UV="${UV:-${NEXUS_PROGRAMS_DIR:?ustaw NEXUS_PROGRAMS_DIR}/bin/uv}"
  # Paczki klientów z MANIFEST.json (commit, wersja, sumy) — źródło /pobierz przy
  # NEXUS_POBIERANIE_Z_WYDANIA=1 (backend/nexus/api/modules/pobieranie.py).
  if [ -n "$KLIENCI" ]; then
    mv "$KLIENCI" "$WERSJA/pobieranie"
    chmod 755 "$WERSJA/pobieranie"
  fi
  # Do wydania idzie to, co serwer uruchamia: kod, gotowy interfejs i pliki wdrożeniowe —
  # **oraz źródła klientów**, z których ten interfejs powstał.
  #
  # Źródeł nie było tu do 21 września 2026 i wydanie nie dawało się z niczego odtworzyć: artefakt
  # miał `frontend/dist` (kod zbudowany, bez map źródeł), ale nie `frontend/src`. Kopia zapasowa
  # serwera obejmuje dane użytkowników, nie repozytorium, więc jedynym miejscem, gdzie żyły
  # źródła, było drzewo robocze na tym dysku — z 266 zmienionymi plikami poza commitami.
  # Tego samego dnia jedno nieostrożne `git checkout --` skasowało z niego ~180 wierszy pracy
  # (odzyskane wyłącznie z zapisu rozmowy, który nikomu nie służy za kopię zapasową).
  #
  # Koszt: `frontend/src` 2,4 MB, `desktop/src` 208 kB, `extension` 380 kB, lekkie źródła marki
  # z gita ok. 1,6 MB, reszta poniżej 100 kB. Źródła marki to pliki `marka/` śledzone przez gita
  # (kod ekranu ładowania i teł, kroje, znak, ikony PWA, kod ruchu, dokumenty) — z nich
  # `frontend/scripts/zasoby.py` składa `frontend/public`. Rendery i nagrania pakietów marki
  # zostają poza wydaniem: ich wynik jest już w `frontend/dist`. Dochodzi
  # `frontend/public/ladowanie/opcje.js`, który jest źródłem i leży tam na stałe (cały ten katalog
  # jest w `.gitignore` z wyjątkiem tego pliku). `.gitignore` i `.gitleaks.toml` też wchodzą — bez
  # nich odtworzone repozytorium zachowuje się inaczej niż oryginał.
  #
  # Pliki `*.env` nie wchodzą: `deploy/wydania/produkcja.env` i `przedsionek.env` leżą obok
  # skryptów poza gitem i niosą konfigurację etapów, a `tar` całego `deploy/` zabierał je do
  # każdego wydania. Jednostki czytają je z repozytorium (stary serwer) albo z konfiguracja/
  # (ns341156), nigdy z wydania.
  # Z kopii kodu w wersji powstaje też jej środowisko Pythona (niżej), a blokada zostaje w wersji:
  # po niej widać, z jakich zależności wersja powstała.
  PLIKI_KODU=(backend/nexus deploy README.md CHANGELOG.md NOWOSCI.md backend/pyproject.toml backend/uv.lock)
  tar -cf - \
    --exclude='__pycache__' --exclude='*.pyc' --exclude='.pytest_cache' \
    --exclude='node_modules' --exclude='dist' --exclude='*.env' \
    "${PLIKI_KODU[@]}" | tar -xf - -C "$WERSJA"
  mkdir -p "$WERSJA/zrodla"
  # Tylko pliki marki z gita — w drzewie głównym obok nich leżą rendery i nagrania (.gitignore).
  ZRODLA_MARKI=()
  if ! grep -qx 'commit=brak' <<<"$ZRODLO"; then
    mapfile -d '' ZRODLA_MARKI < <(git ls-files -z -- marka)
  fi
  tar -cf - \
    --exclude='node_modules' --exclude='dist' --exclude='__pycache__' --exclude='*.pyc' \
    --exclude='*.env' \
    frontend/src frontend/scripts frontend/package.json frontend/index.html \
    frontend/vite.config.ts frontend/tsconfig.json \
    desktop/src desktop/package.json desktop/test desktop/assets \
    extension android/scripts \
    "${ZRODLA_MARKI[@]}" \
    frontend/public/ladowanie/opcje.js \
    .gitignore .gitleaks.toml |
    tar -xf - -C "$WERSJA/zrodla"
  # Prerender po publikacji materiału (`nexus.portal.prerender`) działa w wydaniu z `zrodla/frontend`:
  # skrypt, pakiet `dist-ssr` i kilkadziesiąt pakietów npm (jsdom, react, …), bez pełnego node_modules.
  if [ -d frontend/dist-ssr ]; then
    cp -a frontend/dist-ssr "$WERSJA/zrodla/frontend/dist-ssr"
    node deploy/seo/pakiet-prerenderu.mjs frontend "$WERSJA/zrodla/frontend/node_modules" >>"$DZIENNIK"
  fi
  mkdir -p "$WERSJA/frontend"
  # Gotowy interfejs waży 645 MB, z czego 589 MB to nagrania (galeria filmów i kampania);
  # właściwy kod strony to 1,4 MB. Nagrania są w każdym wydaniu identyczne, a kopiowane od
  # nowa urosły do 48 GB w jeden dzień. `--link-dest` zakłada twarde dowiązanie wszędzie
  # tam, gdzie plik jest taki sam jak w poprzednim wydaniu; zmieniony kopiuje się normalnie.
  # Jest to bezpieczne: wydania są tylko do odczytu (serwuje je uvicorn), `prune.sh`
  # usuwa całe katalogi — czyli odpina dowiązania — a kopia zapasowa obejmuje `frontend/public`
  # (źródło nagrań), nie `wydania`. Bez rsynca albo bez poprzedniego wydania kopiujemy po staremu.
  # Poprzednie wydanie szukamy w tym samym magazynie, do którego budujemy ($WERSJE).
  POPRZEDNI_DIST=""
  for katalog in "$WERSJE"/*/frontend/dist; do
    [ -d "$katalog" ] && POPRZEDNI_DIST="$katalog"
  done
  if [ -n "$POPRZEDNI_DIST" ] && command -v rsync >/dev/null 2>&1; then
    # Dwie opcje, obie konieczne — sprawdzone pomiarem, nie z pamięci:
    # `--checksum`, bo budowa przepisuje cały katalog `dist` i każdy plik ma nowy czas
    #   modyfikacji; zwykłe porównanie (rozmiar + czas) uznałoby wszystko za zmienione,
    # `--no-times`, bo rsync dowiązuje tylko pliki zgodne **i treścią, i atrybutami** —
    #   a czas modyfikacji zawsze się różni, więc bez tego nie powstaje ani jedno dowiązanie.
    # Skutek uboczny jest na plus: dowiązany plik zachowuje czas z poprzedniego wydania,
    # więc ETag nagrania przestaje się zmieniać przy każdym wdrożeniu i przeglądarka
    # użytkownika nie ściąga go od nowa.
    # Poprzednia wersja należy do root (utwardzenie): przy fs.protected_hardlinks=1 konto
    # budujące nie założy dowiązania do cudzego pliku, a rsync wtedy po cichu kopiuje (sprawdzone:
    # kod 0, pełna kopia) — setki MB zamiast kilkunastu. Dowiązania zakłada więc root.
    RSYNC=(rsync)
    if [ "$(stat -c %u "$POPRZEDNI_DIST")" != "$(id -u)" ]; then RSYNC=(sudo -n rsync); fi
    "${RSYNC[@]}" -a --checksum --no-times --link-dest="$POPRZEDNI_DIST" \
      frontend/dist/ "$WERSJA/frontend/dist/"
  else
    cp -a frontend/dist "$WERSJA/frontend/dist"
  fi
  powiedz "--- środowisko Pythona wersji (z blokady backend/uv.lock) ---"
  # Każda wersja ma własne .venv, więc cofnięcie wraca także do zależności, a usługa nie
  # sięga do repozytorium. `--relocatable`, bo katalog powstaje jako <znacznik>.tmp i dopiero
  # potem dostaje nazwę docelową. Pakiet `nexus` instaluje się zwykle, nie `-e`: tryb
  # edytowalny zostawiłby w .venv odsyłacz do drzewa roboczego.
  #
  # Wersje zależności pochodzą z zatwierdzonej blokady, z sumami skrótu (`--require-hashes`):
  # do 29.09.2026 brało się je z `uv pip freeze` .venv repozytorium, czyli ze stanu, który
  # nie leżał w historii zmian i który każda sesja mogła po cichu zmienić. `--require-hashes`
  # odrzuca lokalny pakiet bez skrótu, więc projekt instaluje się osobno i bez zależności.
  # Pakiet buduje się z kopii kodu wersji w katalogu tymczasowym, bo setuptools zostawia
  # w źródle `build/` i `*.egg-info`.
  PAKIET="$(mktemp -d)"
  TYMCZASOWE+=("$PAKIET" "$PAKIET.wymagania" "$PAKIET.blokada" "$PAKIET.zamrozenie")
  cp -a "$WERSJA/backend/." "$PAKIET/"
  {
    (cd backend && "$UV" lock --check >&2 &&
      "$UV" export --frozen --no-dev --no-emit-project --format requirements-txt) >"$PAKIET.wymagania"
    "$UV" venv --relocatable --python "$PYTHON" "$WERSJA/.venv"
    "$UV" pip install --python "$WERSJA/.venv/bin/python" --compile-bytecode \
      --require-hashes -r "$PAKIET.wymagania"
    "$UV" pip install --python "$WERSJA/.venv/bin/python" --compile-bytecode --no-deps "$PAKIET"
    # Usługa nie może pisać w wersji, więc kodu bajtowego nie odłoży sama przy starcie.
    "$WERSJA/.venv/bin/python" -m compileall -q "$WERSJA/backend/nexus"
  } >>"$DZIENNIK" 2>&1
  powiedz "--- zgodność środowiska wersji z blokadą ---"
  (cd backend && "$UV" export --frozen --no-dev --no-emit-project --no-hashes) >"$PAKIET.blokada" 2>>"$DZIENNIK"
  "$UV" pip freeze --python "$WERSJA/.venv/bin/python" --exclude-editable >"$PAKIET.zamrozenie" 2>>"$DZIENNIK"
  "$WERSJA/.venv/bin/python" "$KORZEN_KODU/deploy/wydania/zgodnosc-blokady.py" \
    "$PAKIET.blokada" "$PAKIET.zamrozenie" 2>&1 | tee -a "$DZIENNIK" >&2
  rm -rf "$PAKIET" "$PAKIET.wymagania" "$PAKIET.blokada" "$PAKIET.zamrozenie"
  # Wynik sprawdzenia języka witryny (wynik=sprawdzony|niedostepny|pominiety). Powstaje przed
  # manifestem, więc obejmuje go MANIFEST.sha256: późniejsza podmiana wyniku zmienia sumę wersji.
  printf 'wynik=%s\npowod=%s\n' "${JEZYK_STAN:-pominiety}" "${JEZYK_POWOD:-budowa bez kroku języka}" >"$WERSJA/WYDANIE-JEZYK"
  if [ "${JEZYK_STAN:-pominiety}" != sprawdzony ]; then
    powiedz "UWAGA: język witryny: ${JEZYK_STAN:-pominiety} (${JEZYK_POWOD:-}) – wersja nie pójdzie na produkcję"
  fi
}

# Pule kont Claude (2.10.2026): produkcja i przedsionek NIE powinny dzielić kont OAuth — wspólne
# konto znaczy wspólny limit użycia, więc testy w przedsionku zjadałyby limit klientów produkcji.
# Każde środowisko ma własną listę w <dane>/claude-profil/oauth-tokeny/. Krok porównuje skróty
# SHA-256 tokenów obu pul (bez wypisywania wartości); wspólny token to ostrzeżenie (decyzja
# właściciela 2.10.2026), a z NEXUS_WYMUS_ROZDZIAL_KONT=1 — odmowa. Ostrzega też, gdy
# NEXUS_WORKER_CONCURRENCY środowiska przekracza liczbę jego kont.
sprawdz_pule_kont() {
  local etap profil_p profil_q wspolne liczba rownolegle srodowisko
  profil_p="$(dane_etapu produkcja)/claude-profil"
  profil_q="$(dane_etapu przedsionek)/claude-profil"
  # Pula środowiska to oauth-tokeny/*; zapasowy oauth-token liczy się tylko przy pustej puli
  # (backend/nexus/agent/konta.py: konta()).
  skroty() {
    local plik pliki=("$1"/oauth-tokeny/*)
    [ -e "${pliki[0]}" ] || pliki=("$1"/oauth-token)
    for plik in "${pliki[@]}"; do
      case "${plik##*/}" in .*) continue ;; esac
      if [ ! -f "$plik" ] || [ ! -s "$plik" ]; then continue; fi
      printf '%s %s\n' "$(tr -d '[:space:]' <"$plik" | sha256sum | cut -c1-64)" "${plik#"$1"/}"
    done
  }
  if [ -d "$profil_p" ] && [ -d "$profil_q" ]; then
    wspolne="$(join <(skroty "$profil_p" | sort) <(skroty "$profil_q" | sort) | awk '{print "produkcja " $2 " = przedsionek " $3}')"
    if [ -n "$wspolne" ]; then
      echo "OSTRZEŻENIE: produkcja i przedsionek dzielą konto Claude (ten sam token):" >&2
      echo "$wspolne" >&2
      if [ "${NEXUS_WYMUS_ROZDZIAL_KONT:-0}" = 1 ]; then
        echo "NEXUS_WYMUS_ROZDZIAL_KONT=1 — każde środowisko ma mieć własną pulę w claude-profil/oauth-tokeny/." >&2
        exit 1
      fi
    fi
  fi
  for etap in produkcja przedsionek; do
    srodowisko="$(dane_etapu "$etap")/claude-profil/oauth-tokeny"
    [ -d "$srodowisko" ] || continue
    liczba="$(find "$srodowisko" -maxdepth 1 -type f -size +0 ! -name '.*' | wc -l)"
    rownolegle="$(cat "$(sekrety_etapu "$etap")"/*.env 2>/dev/null | sed -n 's/^NEXUS_WORKER_CONCURRENCY=//p' | tail -1)"
    if [ -n "$rownolegle" ] && [ "$liczba" -gt 0 ] && [ "$rownolegle" -gt "$liczba" ]; then
      mow "UWAGA: $etap ma NEXUS_WORKER_CONCURRENCY=$rownolegle przy $liczba kontach Claude — zadania będą czekać na limit kont"
    fi
  done
}

# Język witryny (LanguageTool) sprawdzony przy budowie: wynik w WYDANIE-JEZYK (objęty
# MANIFEST.sha256, więc sprawdzenie manifestu już go zweryfikowało). Produkcja odmawia wersji
# z wynikiem „niedostepny” albo „pominiety” oraz wersji bez pliku; przedsionek tylko ostrzega.
# Obejście produkcji: NEXUS_WYPCHNIJ_BEZ_JEZYKA=1 (nie obejmuje go --pilne, zapis w dzienniku).
sprawdz_jezyk() {
  local plik="$WERSJE/$1/WYDANIE-JEZYK" wynik="brak" powod="wersja sprzed zapisu wyniku (brak WYDANIE-JEZYK)"
  if [ -f "$plik" ]; then
    wynik="$(sed -n 's/^wynik=//p' "$plik" | head -n 1)"
    powod="$(sed -n 's/^powod=//p' "$plik" | head -n 1)"
    [ -n "$wynik" ] || {
      wynik=brak
      powod="nieczytelny WYDANIE-JEZYK"
    }
  fi
  if [ "$wynik" = sprawdzony ]; then
    mow "język witryny $1: sprawdzony (LanguageTool)"
    return 0
  fi
  if [ "$ETAP" = przedsionek ]; then
    mow "UWAGA: język witryny w $1 niesprawdzony ($wynik: $powod) – na produkcję ta wersja nie pójdzie"
    return 0
  fi
  if [ "${NEXUS_WYPCHNIJ_BEZ_JEZYKA:-}" = 1 ]; then
    mow "UWAGA: język witryny w $1 niesprawdzony ($wynik: $powod) – promocja mimo to (NEXUS_WYPCHNIJ_BEZ_JEZYKA=1, zlecił ${SUDO_USER:-$(id -un)})"
    return 0
  fi
  mow "ODMOWA: język witryny w $1 nie został sprawdzony ($wynik: $powod). Uruchom usługę danaco-nexus-languagetool i zbuduj wersję ponownie (z kontrolą i bez NEXUS_WYDANIE_PRERENDER=0); obejście tylko na wyraźne polecenie właściciela: NEXUS_WYPCHNIJ_BEZ_JEZYKA=1"
  exit 1
}

# Migracja schematu bazy etapu kodem nowej wersji, zanim ta wersja obsłuży ruch. Procesy usług
# schematu nie zmieniają (start na bazie ze starszą rewizją się nie udaje), więc to jedyny krok, który
# go zmienia. Rewizje są wyłącznie dodające: wersja, która dotąd obsługuje etap, i wersja, do której
# cofnie ją rollback.sh, działają na nowszym schemacie. NEXUS_WYDANIE_MIGRACJA=0 pomija krok świadomie.
migruj_schemat() {
  local etap="$1" wersja="$WERSJE/$2"
  if [ "${NEXUS_WYDANIE_MIGRACJA:-1}" = 0 ]; then
    mow "migracja schematu: pominięta (NEXUS_WYDANIE_MIGRACJA=0)"
    return 0
  fi
  if ! grep -q -- '--migruj' "$wersja/backend/nexus/cli.py" 2>/dev/null || [ ! -x "$wersja/deploy/nexus-cli.sh" ]; then
    mow "migracja schematu: wersja $2 nie ma polecenia schemat --migruj — pominięta"
    return 0
  fi
  mow "--- migracja schematu ($etap, schemat --migruj kodem wersji $2) ---"
  local polecenie=(env "NEXUS_PRODUKCJA_WERSJA=$wersja" "$wersja/deploy/nexus-cli.sh" schemat --migruj)
  if [ "$etap" = przedsionek ]; then
    polecenie=(env "NEXUS_PRZEDSIONEK_WERSJA=$wersja" "$wersja/deploy/nexus-cli.sh" --przedsionek schemat --migruj)
  fi
  if ! "${polecenie[@]}" >>"$DZIENNIK_PROMOCJI" 2>&1; then
    mow "ODMOWA: migracja schematu nie powiodła się — $etap zostaje bez zmian (dziennik: $DZIENNIK_PROMOCJI)"
    exit 1
  fi
}

# Zadania modułów twórczych, powiadomienia push, porządki (produkcja) i alarmy wykonują osobne procesy
# (jednostki z szablonów platformy). Wersja, która ich zakłada, nie może trafić na etap bez nich: ruch
# obsługiwałby kod, za którego zadaniami nikt nie stoi. Brak jednostki w systemie (`systemctl cat`) to odmowa
# promocji. Procesy mowy i indeksowania oraz repliki są opcjonalne (włącza je plik wartości etapu).
sprawdz_jednostki_procesow() {
  local jednostka brakujace=()
  local wymagane=(
    danaco-nexus-media.service danaco-nexus-notify.service danaco-nexus-cleanup.service
    danaco-nexus-alerts.timer
  )
  if [ "$ETAP" = przedsionek ]; then
    wymagane=(danaco-nexus-media-staging.service danaco-nexus-notify-staging.service danaco-nexus-cleanup-staging.service)
  fi
  for jednostka in "${wymagane[@]}"; do
    systemctl cat "$jednostka" >/dev/null 2>&1 || brakujace+=("$jednostka")
  done
  if [ "${#brakujace[@]}" -gt 0 ]; then
    mow "ODMOWA: w systemie nie ma jednostek procesów, których ta wersja wymaga: ${brakujace[*]}. Wyrenderuj je z szablonów platformy (platforma/jednostki/renderuj.py --wartosci platforma/kontrole/wartosci-ns341156.env), dodaj do danaco-config (konfiguracja serwera/systemd/nexus), wdróż danaco-config-deploy --wdroz --obszar systemd, potem systemctl daemon-reload, enable --now, i ponów promocję."
    exit 1
  fi
  mow "jednostki procesów Nexusa są w systemie: ${wymagane[*]}"
}

kontrole_etapu_aplikacji() {
  sprawdz_jednostki_procesow
  sprawdz_jezyk "$1"
  sprawdz_pule_kont
  # Przedsionek nie ma haka przed przełączeniem, a jego baza jest osobna: migruje tutaj.
  if [ "$ETAP" = przedsionek ]; then
    migruj_schemat przedsionek "$1"
  fi
}

# Migracja schematu, a potem indeksy schematu kodem nowej wersji, zanim ta wersja obsłuży ruch.
przed_przelaczeniem_aplikacji() {
  local wersja="$WERSJE/$1"
  migruj_schemat produkcja "$1"
  if [ "${NEXUS_WYDANIE_INDEKSY:-1}" = 0 ]; then
    mow "indeksy schematu: pominięte (NEXUS_WYDANIE_INDEKSY=0)"
    return 0
  fi
  if ! grep -q -- '--indeksy' "$wersja/backend/nexus/cli.py" 2>/dev/null || [ ! -x "$wersja/deploy/nexus-cli.sh" ]; then
    mow "indeksy schematu: wersja $1 nie ma polecenia schemat --indeksy — pominięte"
    return 0
  fi
  mow "--- indeksy schematu (schemat --indeksy kodem wersji $1) ---"
  if ! NEXUS_PRODUKCJA_WERSJA="$wersja" "$wersja/deploy/nexus-cli.sh" schemat --indeksy >>"$DZIENNIK_PROMOCJI" 2>&1; then
    mow "ODMOWA: uzgadnianie indeksów nie powiodło się — produkcja zostaje na $(znacznik_z "$BIEZACA") (dziennik: $DZIENNIK_PROMOCJI)"
    exit 1
  fi
}

# Test dymny Nexusa po aktywnych jednostkach: GET /api/health odpowiada 200 ze statusem
# „ok” (czeka do DYM_LIMIT_S), strona główna 200 i HTML, początek logowania kontem Nexus Home
# (302 do /oauth/authorize Home z klientem nexus-web) i GET /api/auth/me bez sesji — 401. Nexus nie ma
# własnych kont, więc test nie loguje się hasłem; żaden krok nie uruchamia zadania agenta.
# NEXUS_DYM_ADRES zmienia adres etapu (domyślnie http://127.0.0.1:8930 produkcja, :8950 przedsionek).
dym_aplikacji() {
  local etap="$1" adres roboczy kod kod_zdrowia cel bledy=0 koniec
  case "$etap" in
    produkcja) adres="${NEXUS_DYM_ADRES:-http://127.0.0.1:8930}" ;;
    *) adres="${NEXUS_DYM_ADRES:-http://127.0.0.1:8950}" ;;
  esac
  roboczy="$(mktemp -d)"
  chmod 700 "$roboczy"
  # Kod HTTP odpowiedzi; treść w $roboczy/odpowiedz. Dodatkowe argumenty idą do curl.
  zapytaj() {
    local cel="$1"
    shift
    curl -sS --max-time 10 -o "$roboczy/odpowiedz" -w '%{http_code}' "$@" "$cel" 2>/dev/null || true
  }
  zle() {
    echo "dym: $*"
    bledy=$((bledy + 1))
  }

  koniec=$((SECONDS + ${DYM_LIMIT_S:-60}))
  while :; do
    kod_zdrowia="$(zapytaj "$adres/api/health")"
    if [ "$kod_zdrowia" = 200 ] && grep -q '"status": *"ok"' "$roboczy/odpowiedz" 2>/dev/null; then break; fi
    if [ "$SECONDS" -ge "$koniec" ]; then break; fi
    sleep 2
  done
  if [ "$kod_zdrowia" = 200 ] && grep -q '"status": *"ok"' "$roboczy/odpowiedz" 2>/dev/null; then
    echo "dym: $adres/api/health — 200, status ok"
  else
    zle "$adres/api/health — ${kod_zdrowia:-brak odpowiedzi} (oczekiwane 200 i status ok)"
  fi

  kod="$(zapytaj "$adres/api/ready")"
  if [ "$kod" = 200 ]; then
    echo "dym: $adres/api/ready — 200 (baza i Valkey odpowiadają)"
  else
    zle "$adres/api/ready — ${kod:-brak odpowiedzi} (oczekiwane 200: PostgreSQL i Valkey)"
  fi

  kod="$(zapytaj "$adres/")"
  if [ "$kod" = 200 ] && grep -qi '<html' "$roboczy/odpowiedz" 2>/dev/null; then
    echo "dym: $adres/ — 200, HTML"
  else
    zle "$adres/ — ${kod:-brak odpowiedzi} (oczekiwane 200 i HTML)"
  fi

  kod="$(zapytaj "$adres/api/auth/home/zaloguj?next=%2F" -D "$roboczy/naglowki")"
  cel="$(sed -n 's/^[Ll]ocation: *//p' "$roboczy/naglowki" 2>/dev/null | tr -d '\r' | tail -n 1)"
  case "$kod $cel" in
    "302 "*/oauth/authorize\?*client_id=nexus-web*)
      echo "dym: logowanie kontem Home — 302 do ${cel%%\?*}" ;;
    *) zle "logowanie kontem Home — ${kod:-brak odpowiedzi} ${cel:-bez przekierowania} (oczekiwane 302 do /oauth/authorize Home, klient nexus-web)" ;;
  esac
  kod="$(zapytaj "$adres/api/auth/me")"
  if [ "$kod" = 401 ]; then
    echo "dym: /api/auth/me bez sesji — 401"
  else
    zle "/api/auth/me bez sesji — ${kod:-brak odpowiedzi} (oczekiwane 401)"
  fi
  rm -rf "$roboczy"
  [ "$bledy" -eq 0 ]
}
