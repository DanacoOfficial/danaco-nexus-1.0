#!/usr/bin/env bash
# Przesuwa wydanie o jeden etap: strefa robocza → przedsionek → produkcja.
#
#   deploy/wydania/wypchnij.sh przedsionek [znacznik]            — wystawia wydanie na test.danaco-nexus.pl
#   deploy/wydania/wypchnij.sh produkcja [znacznik] [--pilne]   — promuje to, co stoi w przedsionku
#                                                                 (albo wskazane wydanie)
#
# Produkcja nigdy nie bierze wydania, którego nie było w przedsionku: tam się je ogląda
# i sprawdza. Poprzednia wersja produkcji zostaje zapamiętana, żeby dało się cofnąć
# jednym poleceniem (deploy/wydania/cofnij.sh). W układzie ns341156 (NEXUS_APLIKACJA_DIR,
# zob. uklad.sh) promocja przesuwa dotychczasową wersję do produkcja/poprzednie/1, starsze
# o jedno miejsce dalej, a szósta wypada z listy.
#
# W układzie ns341156 promocja (Z47):
#   - odmawia wersji z podglad=tak (zbuduj.sh --podglad) na oba etapy;
#   - na produkcję przyjmuje tylko commit z origin/main (git merge-base --is-ancestor), z udanymi
#     przebiegami „CI” i „main tylko przez PR” na GitHubie (NEXUS_WYDANIE_CI=0 wyłącza) i dopiero
#     po NEXUS_MIN_OBSERWACJA_MIN minutach w przedsionku (domyślnie 30, 0 wyłącza); te warunki
#     omija --pilne, zapisane w dzienniku promocji (decyzja D26);
#   - ostrzega, gdy jednostki systemd serwera różnią się od szablonów wersji (renderuj.py --sprawdz);
#   - ostrzega, gdy konfiguracja bramy w wydaniu (deploy/caddy) różni się od /etc/caddy/witryny;
#   - przed przełączeniem produkcji uzgadnia indeksy schematu kodem nowej wersji
#     (nexus-cli schemat --indeksy; NEXUS_WYDANIE_INDEKSY=0 pomija);
#   - cały przebieg obu etapów (z testem dymnym i cofnięciem) trzyma jedną blokadę zmian etapów
#     (zablokuj_etapy w uklad.sh, wspólną z cofnij.sh); zajęta dłużej niż NEXUS_PROMOCJA_CZEKAJ_S — odmowa;
#   - po przeładowaniu uruchamia test dymny (dym.sh); na produkcji porażka cofa wersję
#     (cofnij.sh 1), wysyła powiadomienie i kończy się kodem 1;
#   - po udanej promocji na produkcję zakłada tag wydanie-<znacznik> i go wypycha;
#   - na produkcję odmawia wersji, w której język witryny nie został sprawdzony (WYDANIE-JEZYK:
#     wynik inny niż „sprawdzony” albo brak pliku); NEXUS_WYPCHNIJ_BEZ_JEZYKA=1 to jawne obejście,
#     zapisane w dzienniku promocji. Na przedsionek – tylko ostrzeżenie.
# Dziennik promocji: $DZIENNIKI/promocje.log (uklad.sh).

# shellcheck source-path=SCRIPTDIR
set -euo pipefail

# shellcheck source=uklad.sh
. "$(dirname "${BASH_SOURCE[0]}")/uklad.sh"
SKRYPTY="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ETAP="${1:-}"
[ -n "$ETAP" ] || { echo "Podaj etap: przedsionek albo produkcja." >&2; exit 2; }
shift
ZNACZNIK=""
PILNE=0
for argument in "$@"; do
  case "$argument" in
    --pilne) PILNE=1 ;;
    -*) echo "Nieznana opcja: $argument (znana: --pilne)" >&2; exit 2 ;;
    *)
      [ -z "$ZNACZNIK" ] || { echo "Podaj jeden znacznik wydania, nie kilka." >&2; exit 2; }
      ZNACZNIK="$argument"
      ;;
  esac
done

biezace() { if [ -L "$WYDANIA/$1" ]; then basename "$(readlink -f "$WYDANIA/$1")" || true; fi; }

# Pule kont Claude (2.10.2026): produkcja i przedsionek NIE dzielą kont OAuth — wspólne konto
# znaczy wspólny limit użycia, więc testy w przedsionku zjadałyby limit klientów produkcji.
# Każde środowisko ma własną listę w <dane>/claude-profil/oauth-tokeny/ (produkcja: konto-1..3,
# przedsionek: konto-4); żaden skrypt nie kopiuje tokenów między nimi. Ten krok porównuje skróty
# SHA-256 tokenów obu pul (bez wypisywania wartości) i odmawia wydania, gdy ten sam token jest
# w obu. Ostrzega też, gdy NEXUS_WORKER_CONCURRENCY środowiska przekracza liczbę jego kont.
sprawdz_pule_kont() {
  [ -n "$APLIKACJA" ] || return 0
  local etap profil_p profil_q wspolne liczba rownolegle srodowisko
  profil_p="$APLIKACJA/produkcja/dane/claude-profil"
  profil_q="$APLIKACJA/przedsionek/dane/claude-profil"
  # Pula środowiska to oauth-tokeny/*; zapasowy oauth-token liczy się tylko przy pustej puli
  # (backend/nexus/agent/konta.py: konta()).
  skroty() {
    local plik pliki=("$1"/oauth-tokeny/*)
    [ -e "${pliki[0]}" ] || pliki=("$1"/oauth-token)
    for plik in "${pliki[@]}"; do
      case "${plik##*/}" in .*) continue ;; esac
      if [ ! -f "$plik" ] || [ ! -s "$plik" ]; then continue; fi
      printf '%s %s\n' "$(tr -d '[:space:]' < "$plik" | sha256sum | cut -c1-64)" "${plik#"$1"/}"
    done
  }
  if [ -d "$profil_p" ] && [ -d "$profil_q" ]; then
    wspolne="$(join <(skroty "$profil_p" | sort) <(skroty "$profil_q" | sort) | awk '{print "produkcja " $2 " = przedsionek " $3}')"
    if [ -n "$wspolne" ]; then
      # Wspólna pula kont prod/przedsionek jest dopuszczona decyzją właściciela (2.10.2026):
      # to ostrzeżenie, nie błąd. Wymuszenie rozdziału: NEXUS_WYMUS_ROZDZIAL_KONT=1.
      echo "OSTRZEŻENIE: produkcja i przedsionek dzielą konto Claude (ten sam token):" >&2
      echo "$wspolne" >&2
      if [ "${NEXUS_WYMUS_ROZDZIAL_KONT:-0}" = 1 ]; then
        echo "NEXUS_WYMUS_ROZDZIAL_KONT=1 — każde środowisko ma mieć własną pulę w claude-profil/oauth-tokeny/." >&2
        exit 1
      fi
    fi
  fi
  for etap in produkcja przedsionek; do
    srodowisko="$APLIKACJA/$etap"
    [ -d "$srodowisko/dane/claude-profil/oauth-tokeny" ] || continue
    liczba="$(find "$srodowisko/dane/claude-profil/oauth-tokeny" -maxdepth 1 -type f -size +0 ! -name '.*' | wc -l)"
    rownolegle="$(cat "$srodowisko"/konfiguracja/*.env 2>/dev/null | sed -n 's/^NEXUS_WORKER_CONCURRENCY=//p' | tail -1)"
    if [ -n "$rownolegle" ] && [ "$liczba" -gt 0 ] && [ "$rownolegle" -gt "$liczba" ]; then
      mow "UWAGA: $etap ma NEXUS_WORKER_CONCURRENCY=$rownolegle przy $liczba kontach Claude — zadania będą czekać na limit kont"
    fi
  done
}

# Etap to dwie jednostki: API i proces roboczy. Obie biorą kod z tego samego wydania,
# więc obie muszą wstać na nowe — inaczej agent zostałby na poprzednim kodzie.
przeladuj() {
  # Jednostki systemd to kopie wyrenderowanych szablonów (deploy/instalacja.sh), a nie dowiązania:
  # wydanie ich nie zmienia. Przeładowanie łapie pliki wgrane od ostatniego wydania, a rozjazd
  # z szablonami wersji zgłasza porownaj_jednostki przed przełączeniem.
  systemctl daemon-reload 2>/dev/null || sudo systemctl daemon-reload
  for jednostka in "$@"; do
    # Instalacja bez przedsionka nie ma jego jednostek — brak jednostki nie jest błędem
    # wypchnięcia, ale musi być widoczny, żeby nie wyglądało, że coś wstało.
    if ! systemctl list-unit-files "$jednostka" >/dev/null 2>&1 \
        || [ -z "$(systemctl list-unit-files --no-legend "$jednostka" 2>/dev/null)" ]; then
      echo "pominięto: nie ma jednostki $jednostka" >&2
      continue
    fi
    systemctl restart "$jednostka" 2>/dev/null || sudo systemctl restart "$jednostka"
  done
}

if [ "$UKLAD" = aplikacja ]; then
  DZIENNIK_PROMOCJI="$DZIENNIKI/promocje.log"
  mkdir -p "$DZIENNIKI"
  # Wiersz dziennika promocji: czas, etap, treść. Na ekran idzie to samo.
  mow() {
    printf '%s\n' "$*" >&2
    printf '%s [%s] %s\n' "$(date -Is)" "$ETAP" "$*" >>"$DZIENNIK_PROMOCJI" 2>/dev/null || true
  }

  # git drzewa głównego jako jego właściciel: promocja biegnie przez sudo (root), a git odmawia
  # pracy w cudzym repozytorium i nie ma kluczy konta do wypchnięcia tagu. Tożsamość tagu jak
  # commitów repozytorium (konfiguracja gita na serwerze jej nie ma — commity dostają ją ze
  # zmiennych). Root bez SUDO_USER też pracuje jako właściciel repozytorium: tag i refy zapisane
  # przez roota byłyby potem nie do zmiany dla konta właściciela. safe.directory zostaje tylko
  # dla repozytorium należącego do roota.
  git_repo() {
    local tozsamosc=(
      "GIT_AUTHOR_NAME=${GIT_AUTHOR_NAME:-DanacoGroup}"
      "GIT_AUTHOR_EMAIL=${GIT_AUTHOR_EMAIL:-support@danaco-group.pl}"
      "GIT_COMMITTER_NAME=${GIT_COMMITTER_NAME:-DanacoGroup}"
      "GIT_COMMITTER_EMAIL=${GIT_COMMITTER_EMAIL:-support@danaco-group.pl}"
    )
    local konto=""
    if [ "$(id -u)" -eq 0 ]; then
      if [ -n "${SUDO_USER:-}" ] && [ "$SUDO_USER" != root ]; then
        konto=$SUDO_USER
      else
        konto=$(stat -c %U "$KORZEN_WSPOLNY" 2>/dev/null || true)
        case "$konto" in root | UNKNOWN) konto="" ;; esac
      fi
    fi
    if [ -n "$konto" ]; then
      runuser -u "$konto" -- env HOME="$(getent passwd "$konto" | cut -d: -f6)" "${tozsamosc[@]}" \
        git -C "$KORZEN_WSPOLNY" "$@"
    elif [ "$(id -u)" -eq 0 ]; then
      env "${tozsamosc[@]}" git -c safe.directory="$KORZEN_WSPOLNY" -C "$KORZEN_WSPOLNY" "$@"
    else
      env "${tozsamosc[@]}" git -C "$KORZEN_WSPOLNY" "$@"
    fi
  }

  pole_zrodla() { sed -n "s/^$2=//p" "$WERSJE/$1/WYDANIE-ZRODLO" 2>/dev/null | head -n 1; }
  commit_wersji() {
    local commit
    commit="$(head -n 1 "$WERSJE/$1/WYDANIE-COMMIT" 2>/dev/null || true)"
    if [ -n "$commit" ] && [ "$commit" != brak ]; then printf '%s\n' "$commit"; fi
  }

  # Podgląd lokalny (zbuduj.sh --podglad) powstał z niezatwierdzonego albo niewypchniętego stanu.
  odmow_podgladu() {
    if [ "$(pole_zrodla "$1" podglad)" = tak ]; then
      mow "ODMOWA: $1 to podgląd lokalny (podglad=tak w WYDANIE-ZRODLO) — nie trafia do przedsionka ani na produkcję"
      exit 1
    fi
  }

  # Na produkcję tylko commit z origin/main; stan origin/main odświeżony, jeśli się da.
  sprawdz_origin_main() {
    local commit
    commit="$(commit_wersji "$1")"
    git_repo fetch --quiet origin 2>/dev/null \
      || mow "UWAGA: git fetch origin nie powiódł się — sprawdzam wobec ostatniego pobranego origin/main"
    if [ -n "$commit" ] && git_repo merge-base --is-ancestor "$commit" refs/remotes/origin/main 2>/dev/null; then
      mow "wersja $1: commit ${commit:0:12} jest na origin/main"
      return 0
    fi
    if [ "$PILNE" -eq 1 ]; then
      mow "PILNE: $1 (commit ${commit:-nieznany}) spoza origin/main — promocja w trybie pilnym, zlecił ${SUDO_USER:-$(id -un)}"
      return 0
    fi
    mow "ODMOWA: commit ${commit:-nieznany} wersji $1 nie jest na origin/main — na produkcję trafiają tylko commity z origin/main (tryb pilny: --pilne)"
    exit 1
  }

  # Minimalny czas w przedsionku liczony od przestawienia jego dowiązania (czas samego dowiązania).
  # Domyślnie 30 min: przedsionek jest etapem kontroli, a nie przystankiem na kilka sekund; 0 wyłącza.
  MIN_OBSERWACJI="${NEXUS_MIN_OBSERWACJA_MIN:-30}"
  case "$MIN_OBSERWACJI" in
    ''|*[!0-9]*) echo "NEXUS_MIN_OBSERWACJA_MIN to liczba minut (jest: $MIN_OBSERWACJI)." >&2; exit 2 ;;
  esac
  sprawdz_obserwacje() {
    local od minelo
    [ "$MIN_OBSERWACJI" -gt 0 ] || return 0
    if [ "$PILNE" -eq 1 ]; then
      mow "PILNE: bez minimalnej obserwacji w przedsionku ($MIN_OBSERWACJI min)"
      return 0
    fi
    if [ "$(znacznik_z "$PRZEDSIONEK")" != "$1" ]; then
      mow "ODMOWA: $1 nie stoi w przedsionku — minimalna obserwacja ($MIN_OBSERWACJI min) liczy się od wystawienia tam"
      exit 1
    fi
    od="$(stat -c %Y "$PRZEDSIONEK")"
    minelo=$((($(date +%s) - od) / 60))
    if [ "$minelo" -lt "$MIN_OBSERWACJI" ]; then
      mow "ODMOWA: $1 stoi w przedsionku od $minelo min, minimum to $MIN_OBSERWACJI min (tryb pilny: --pilne)"
      exit 1
    fi
    mow "obserwacja w przedsionku: $minelo min (minimum $MIN_OBSERWACJI)"
  }

  # Jednostki systemd serwera wobec szablonów wersji (renderuj.py --sprawdz). Wydanie ich nie instaluje,
  # więc limity, utwardzenie i zależności z repozytorium nie działają, dopóki nie wgra ich instalacja
  # (audyt 03.10.2026: procesy robocze bez limitów Z51 na jednostkach z 28.09). Szczegóły różnic idą do
  # dziennika promocji; NEXUS_JEDNOSTKI_SYSTEMD wskazuje inny katalog jednostek (testy).
  porownaj_jednostki() {
    local katalog="${NEXUS_JEDNOSTKI_SYSTEMD:-/etc/systemd/system}" wynik rozne
    local renderer="$WERSJE/$1/deploy/systemd/renderuj.py"
    local wartosci="$WERSJE/$1/deploy/serwer/wartosci-${NEXUS_SERWER:-ns341156}.env"
    if [ ! -f "$renderer" ] || [ ! -f "$wartosci" ]; then
      mow "jednostki systemd: wersja $1 nie ma renderera albo pliku wartości — porównanie pominięte"
      return 0
    fi
    if wynik="$(python3 "$renderer" --wartosci "$wartosci" --do "$katalog" --sprawdz 2>&1)"; then
      mow "jednostki systemd: zgodne z szablonami wersji $1"
      return 0
    fi
    printf '%s\n' "$wynik" | sed "s/^/$(date -Is) [$ETAP] /" >>"$DZIENNIK_PROMOCJI" 2>/dev/null || true
    rozne="$(printf '%s\n' "$wynik" | sed -n 's/^\(RÓŻNICA\|BRAK\|Błąd:\) *//p' | paste -sd' ' -)"
    mow "UWAGA: jednostki systemd w $katalog różnią się od szablonów wersji $1: $rozne — zainstaluj je (deploy/instalacja.sh, krok usług systemd); szczegóły: $DZIENNIK_PROMOCJI"
  }

  # gh jako konto, które zleciło promocję: promocja biegnie przez sudo (root), a logowanie gh
  # (~/.config/gh) ma konto właściciela repozytorium.
  gh_konto() {
    local gh="${NEXUS_GH:-$(command -v gh || echo /danaco/programy/bin/gh)}"
    if [ "$(id -u)" -eq 0 ] && [ -n "${SUDO_USER:-}" ] && [ "$SUDO_USER" != root ]; then
      runuser -u "$SUDO_USER" -- env HOME="$(getent passwd "$SUDO_USER" | cut -d: -f6)" "$gh" "$@"
    else
      "$gh" "$@"
    fi
  }

  # Na produkcję tylko commit z udanym CI i z udanym sprawdzeniem „main tylko przez PR” (Z46):
  # czerwony CI albo commit wypchnięty na main z pominięciem PR to kod bez pełnych testów i przeglądu.
  sprawdz_ci() {
    local commit repozytorium wyniki przeplyw lista
    local brak=()
    if [ "${NEXUS_WYDANIE_CI:-1}" = 0 ]; then
      mow "CI: sprawdzenie wyłączone (NEXUS_WYDANIE_CI=0)"
      return 0
    fi
    commit="$(commit_wersji "$1")"
    repozytorium="${NEXUS_REPOZYTORIUM_GH:-DanacoGroup/danaco-nexus}"
    if [ -n "$commit" ]; then
      wyniki="$(gh_konto run list --repo "$repozytorium" --commit "$commit" --limit 20 \
        --json workflowName,conclusion --jq '.[] | "\(.workflowName)=\(.conclusion)"' 2>/dev/null || true)"
    fi
    for przeplyw in "CI" "main tylko przez PR"; do
      printf '%s\n' "${wyniki:-}" | grep -qxF "$przeplyw=success" || brak+=("$przeplyw")
    done
    lista="$(printf '%s, ' "${brak[@]}")"
    lista="${lista%, }"
    if [ ${#brak[@]} -eq 0 ]; then
      mow "CI: przebiegi CI oraz main tylko przez PR dla ${commit:0:12} zakończone sukcesem"
      return 0
    fi
    if [ "$PILNE" -eq 1 ]; then
      mow "PILNE: $1 (commit ${commit:-nieznany}) bez udanego przebiegu: $lista — promocja w trybie pilnym, zlecił ${SUDO_USER:-$(id -un)}"
      return 0
    fi
    mow "ODMOWA: commit ${commit:-nieznany} wersji $1 nie ma udanego przebiegu na GitHubie: $lista (gh run list --commit ${commit:-…}) — tryb pilny: --pilne"
    exit 1
  }

  # Brama (Caddy) nie jest częścią wydania: wdraża ją osobno operator bramy. Wydanie ze zmienioną
  # konfiguracją bramy działałoby na starej (audyt: 7540974, Z04) — mówimy o tym przed promocją.
  porownaj_brame() {
    local katalog="${NEXUS_CADDY_WITRYNY:-/etc/caddy/witryny}" plik nazwa
    local rozne=()
    for plik in "$WERSJE/$1"/deploy/caddy/*.caddy; do
      [ -f "$plik" ] || continue
      nazwa="$(basename "$plik")"
      [ -e "$katalog/$nazwa" ] || continue
      if [ ! -r "$katalog/$nazwa" ]; then
        mow "UWAGA: nie mogę przeczytać $katalog/$nazwa — konfiguracji bramy nie porównano"
        continue
      fi
      cmp -s "$plik" "$katalog/$nazwa" || rozne+=("$nazwa")
    done
    if [ ${#rozne[@]} -gt 0 ]; then
      mow "UWAGA: konfiguracja bramy w wydaniu różni się od $katalog: ${rozne[*]} — zmiany z deploy/caddy nie są wdrożone na bramie"
    fi
  }

  # Wersja nie zmieniła się od budowy (Z52): sumy z MANIFEST.sha256 i suma samego manifestu
  # w dzienniku promocji — poza wersją. Wersja sprzed Z52 (bez manifestu) — ostrzeżenie.
  sprawdz_manifest() {
    local wersja="$WERSJE/$1"
    if [ ! -f "$wersja/MANIFEST.sha256" ]; then
      mow "UWAGA: $1 nie ma MANIFEST.sha256 (wersja sprzed Z52) — integralności nie sprawdzono"
      return 0
    fi
    if ! ( cd "$wersja" && sha256sum --quiet --strict -c MANIFEST.sha256 ) >>"$DZIENNIK_PROMOCJI" 2>&1; then
      mow "ODMOWA: pliki wersji $1 różnią się od MANIFEST.sha256 — wersja zmieniła się po budowie (dziennik: $DZIENNIK_PROMOCJI)"
      exit 1
    fi
    mow "manifest $1: zgodny, sha256 manifestu $(sha256sum "$wersja/MANIFEST.sha256" | cut -d' ' -f1)"
  }

  # Język witryny (LanguageTool) sprawdzony przy budowie: zbuduj.sh zapisuje wynik w WYDANIE-JEZYK
  # (objęte MANIFEST.sha256, więc sprawdz_manifest już go zweryfikował). Produkcja odmawia wersji
  # z wynikiem „niedostepny” albo „pominiety” (usługa nie działała, --bez-bramki, brak skryptu,
  # NEXUS_WYDANIE_PRERENDER=0) oraz wersji sprzed zapisu; przedsionek tylko ostrzega. Obejście
  # produkcji: NEXUS_WYPCHNIJ_BEZ_JEZYKA=1 (nie obejmuje go --pilne, zapis w dzienniku promocji).
  sprawdz_jezyk() {
    local plik="$WERSJE/$1/WYDANIE-JEZYK" wynik="brak" powod="wersja sprzed zapisu wyniku (brak WYDANIE-JEZYK)"
    if [ -f "$plik" ]; then
      wynik="$(sed -n 's/^wynik=//p' "$plik" | head -n 1)"
      powod="$(sed -n 's/^powod=//p' "$plik" | head -n 1)"
      [ -n "$wynik" ] || { wynik=brak; powod="nieczytelny WYDANIE-JEZYK"; }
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
    mow "ODMOWA: język witryny w $1 nie został sprawdzony ($wynik: $powod). Uruchom usługę danaco-nexus-languagetool i zbuduj wydanie ponownie (zbuduj.sh, z bramką i bez NEXUS_WYDANIE_PRERENDER=0); obejście tylko na wyraźne polecenie właściciela: NEXUS_WYPCHNIJ_BEZ_JEZYKA=1"
    exit 1
  }

  # Indeksy schematu kodem nowej wersji, zanim ta wersja obsłuży ruch (Z21).
  uzgodnij_indeksy() {
    local wersja="$WERSJE/$1"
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

  test_dymny() {
    local wynik kod=0
    wynik="$(bash "$SKRYPTY/dym.sh" "$1" 2>&1)" || kod=$?
    printf '%s\n' "$wynik" >&2
    printf '%s\n' "$wynik" | sed "s/^/$(date -Is) [$1] /" >>"$DZIENNIK_PROMOCJI" 2>/dev/null || true
    return "$kod"
  }

  # Powiadomienie tą samą drogą co awarie usług (Z18): sendmail do aliasu root.
  powiadom() {
    local adresat="${DANACO_POWIADOM_DO:-root}"
    if ! command -v sendmail >/dev/null 2>&1; then
      mow "UWAGA: brak sendmail — powiadomienie tylko w dzienniku promocji"
      return 0
    fi
    if printf 'To: %s\nSubject: [%s] %s\nContent-Type: text/plain; charset=UTF-8\n\n%s\n' \
        "$adresat" "$(hostname)" "$1" "$2" | sendmail -t 2>/dev/null; then
      mow "powiadomienie wysłane do $adresat: $1"
    else
      mow "UWAGA: powiadomienie nie wyszło (sendmail): $1"
    fi
  }

  oznacz_wydanie() {
    local commit="$1" nazwa="wydanie-$2"
    if [ -z "$commit" ]; then
      mow "tag: commit wersji nieznany — bez tagu $nazwa"
      return 0
    fi
    if ! git_repo tag -a "$nazwa" "$commit" -m "Wydanie $2 na produkcji ($(date -Is))" 2>/dev/null; then
      mow "UWAGA: tag $nazwa nie powstał (już jest albo brak repozytorium)"
      return 0
    fi
    if git_repo push --quiet origin "refs/tags/$nazwa" 2>/dev/null; then
      mow "tag $nazwa wypchnięty"
    else
      mow "UWAGA: tag $nazwa bez wypchnięcia — git push origin $nazwa"
    fi
  }

  case "$ETAP" in
    przedsionek)
      # Przed wyborem wersji: równoległa promocja czyta wersję z dowiązania przedsionka.
      zablokuj_etapy
      if [ -z "$ZNACZNIK" ]; then
        # Katalog <znacznik>.tmp zostaje po przerwanej budowie i sortuje się tuż za
        # własnym znacznikiem — to nie jest wersja.
        ZNACZNIK="$(lista_wersji | grep -v '\.tmp$' | tail -1 || true)"
      fi
      if [ -z "$ZNACZNIK" ] || [ ! -d "$WERSJE/$ZNACZNIK" ]; then echo "Nie ma wydania $ZNACZNIK." >&2; exit 1; fi
      [ -d "${PRZEDSIONEK%/*}" ] || { echo "Nie ma katalogu ${PRZEDSIONEK%/*} (zakłada go instalacja)." >&2; exit 1; }
      odmow_podgladu "$ZNACZNIK"
      sprawdz_manifest "$ZNACZNIK"
      sprawdz_jezyk "$ZNACZNIK"
      sprawdz_pule_kont
      porownaj_jednostki "$ZNACZNIK"
      przestaw "$PRZEDSIONEK" "$WERSJE/$ZNACZNIK"
      przeladuj danaco-nexus-przedsionek.service danaco-nexus-worker-przedsionek.service
      # Przedsionek nie cofa się sam: zepsutą wersję trzeba móc obejrzeć (dzienniki jednostek).
      if ! test_dymny przedsionek; then
        mow "BŁĄD: test dymny przedsionka nie przeszedł — $ZNACZNIK nie nadaje się do promocji"
        exit 1
      fi
      mow "przedsionek: $ZNACZNIK → https://test.danaco-nexus.pl"
      ;;
    produkcja)
      zablokuj_etapy
      if [ -z "$ZNACZNIK" ]; then
        ZNACZNIK="$(znacznik_z "$PRZEDSIONEK")"
        [ -n "$ZNACZNIK" ] || { echo "Przedsionek jest pusty — najpierw wypchnij tam wydanie." >&2; exit 1; }
      fi
      [ -d "$WERSJE/$ZNACZNIK" ] || { echo "Nie ma wydania $ZNACZNIK." >&2; exit 1; }
      [ -d "${BIEZACA%/*}" ] || { echo "Nie ma katalogu ${BIEZACA%/*} (zakłada go instalacja)." >&2; exit 1; }
      odmow_podgladu "$ZNACZNIK"
      sprawdz_manifest "$ZNACZNIK"
      sprawdz_jezyk "$ZNACZNIK"
      sprawdz_origin_main "$ZNACZNIK"
      sprawdz_ci "$ZNACZNIK"
      sprawdz_pule_kont
      sprawdz_obserwacje "$ZNACZNIK"
      porownaj_brame "$ZNACZNIK"
      porownaj_jednostki "$ZNACZNIK"
      uzgodnij_indeksy "$ZNACZNIK"
      COMMIT="$(commit_wersji "$ZNACZNIK")"
      # Najpierw lista, potem bieżąca: przerwanie w połowie zostawia najwyżej wersję wpisaną
      # dwa razy, a nie wersję, na którą nic nie wskazuje — taką usunęłoby sprzątanie.
      # Promowana wersja znika z listy, jeśli na niej była (lista to wersje sprzed bieżącej).
      mapfile -t LISTA < <({ znacznik_z "$BIEZACA"; poprzednie 1; } | grep -vxF -e "$ZNACZNIK" | bez_powtorzen)
      zapisz_poprzednie "${LISTA[@]}"
      przestaw "$BIEZACA" "$WERSJE/$ZNACZNIK"
      przeladuj danaco-nexus-api.service danaco-nexus-worker.service
      COFNIECIE="$(znacznik_z "$KATALOG_POPRZEDNICH/1")"
      if ! test_dymny produkcja; then
        if [ -n "$COFNIECIE" ]; then
          mow "BŁĄD: test dymny produkcji nie przeszedł — automatyczne cofnięcie $ZNACZNIK → $COFNIECIE"
          bash "$SKRYPTY/cofnij.sh" 1 >&2 || mow "BŁĄD: cofnięcie nie powiodło się — sprawdź produkcję ręcznie"
          test_dymny produkcja || mow "BŁĄD: po cofnięciu produkcja też nie przechodzi testu dymnego"
          powiadom "produkcja: wydanie $ZNACZNIK cofnięte do $COFNIECIE" \
            "Test dymny wydania $ZNACZNIK nie przeszedł; produkcja wróciła do $COFNIECIE. Dziennik: $DZIENNIK_PROMOCJI"
        else
          mow "BŁĄD: test dymny produkcji nie przeszedł, a nie ma poprzedniej wersji do cofnięcia"
          powiadom "produkcja: wydanie $ZNACZNIK nie działa" \
            "Test dymny wydania $ZNACZNIK nie przeszedł i nie ma wersji do cofnięcia. Dziennik: $DZIENNIK_PROMOCJI"
        fi
        exit 1
      fi
      oznacz_wydanie "$COMMIT" "$ZNACZNIK"
      mow "produkcja: $ZNACZNIK → https://danaco-nexus.pl (cofnięcie do: ${COFNIECIE:-brak})"
      ;;
    *)
      echo "Nieznany etap: $ETAP (przedsionek albo produkcja)." >&2
      exit 2
      ;;
  esac
  exit 0
fi

case "$ETAP" in
  przedsionek)
    if [ -z "$ZNACZNIK" ]; then
      ZNACZNIK="$(lista_wersji | tail -1)"
    fi
    if [ -z "$ZNACZNIK" ] || [ ! -d "$WERSJE/$ZNACZNIK" ]; then echo "Nie ma wydania $ZNACZNIK." >&2; exit 1; fi
    ln -sfn "$WERSJE/$ZNACZNIK" "$WYDANIA/przedsionek"
    przeladuj danaco-nexus-przedsionek.service danaco-nexus-worker-przedsionek.service
    echo "przedsionek: $ZNACZNIK → https://test.danaco-nexus.pl"
    ;;
  produkcja)
    if [ -z "$ZNACZNIK" ]; then
      ZNACZNIK="$(biezace przedsionek)"
      [ -n "$ZNACZNIK" ] || { echo "Przedsionek jest pusty — najpierw wypchnij tam wydanie." >&2; exit 1; }
    fi
    [ -d "$WERSJE/$ZNACZNIK" ] || { echo "Nie ma wydania $ZNACZNIK." >&2; exit 1; }
    POPRZEDNIE="$(biezace produkcja)"
    if [ -n "$POPRZEDNIE" ] && [ "$POPRZEDNIE" != "$ZNACZNIK" ]; then
      printf '%s\n' "$POPRZEDNIE" > "$WYDANIA/POPRZEDNIA-PRODUKCJA"
    fi
    ln -sfn "$WERSJE/$ZNACZNIK" "$WYDANIA/produkcja"
    przeladuj danaco-nexus-api.service danaco-nexus-worker.service
    echo "produkcja: $ZNACZNIK → https://danaco-nexus.pl (cofnięcie do: ${POPRZEDNIE:-brak})"
    ;;
  *)
    echo "Nieznany etap: $ETAP (przedsionek albo produkcja)." >&2
    exit 2
    ;;
esac
