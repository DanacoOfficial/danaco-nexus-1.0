#!/usr/bin/env bash
# Przenosi dane Nexusa ze starego serwera na ns341156 w nowym układzie katalogów (plan
# przeprowadzki: W2c pkt 2, W4 pkt 2 i 5, ustalenie K-03). Uruchamia koordynator na STARYM
# serwerze, przez sudo — dane należą do danaco-serwis:
#
#   sudo deploy/serwer/przenies-dane.sh --wstepnie --sprawdz   plan i próba na sucho (rsync --dry-run)
#   sudo deploy/serwer/przenies-dane.sh --wstepnie             kopia wstępna, usługi działają dalej
#   sudo deploy/serwer/przenies-dane.sh --dosylka              dosyłka w oknie G3, po zatrzymaniu usług
#   deploy/serwer/przenies-dane.sh --lista                     mapowania i wykluczenia, bez kopiowania
#
# Opcje [domyślnie według planu]:
#   --zrodlo KATALOG    korzeń Nexusa na starym serwerze [/danaco/projekty/danaco-nexus]
#   --cel KATALOG       katalog aplikacji na ns341156 [/danaco/nexus/aplikacja]
#   --host KONTO@ADRES  cel przez SSH, sieć vRack [admin@10.10.0.2]; --host '' = cel lokalny (atrapy)
#   --klucz PLIK        klucz przeprowadzki [/danaco/uzytkownik/admin/.ssh/admin]
#   --znane-hosty PLIK  known_hosts dla ssh spod sudo [/danaco/uzytkownik/admin/.ssh/known_hosts]
#   --wlasciciel U:G    właściciel wszystkiego po stronie celu [danaco-nexus:danaco-nexus]
#   --mapowanie PLIK    pary katalogów [deploy/serwer/mapowanie-danych.tsv obok skryptu]
#   --uslugi "J …"      jednostki, które przy --dosylka muszą stać [usługi Nexusa]; '' = bez kontroli
#   --limit KB/s        ogranicznik przepustowości rsync [bez]
#   --dziennik PLIK     pełny dziennik [<repozytorium>/.logs/przenies-dane-<faza>-<czas>.log]
#
# Co i dokąd — wyłącznie z mapowanie-danych.tsv (ten sam plik czyta sprawdz-przeniesienie.sh).
# Obie fazy robią z celu lustro źródła (rsync --delete) i dają się powtarzać; wzorce „pomin”
# nie jadą, a --delete omija je także po stronie celu (bez --delete-excluded), więc klucze
# dołożone przez koordynatora zostają. Klucze z wykazu KLUCZE nie jadą nigdy: skrypt odmawia
# pracy, gdy któryś leży w parze bez wykluczenia. Właściciel nadawany od nowa, bez ACL i xattr,
# bez praw dla „innych”. Pozycję źródła, której mapowanie nie zna, wypisuje jako NIEZNANE: kopia
# idzie dalej, ale kończy się kodem 3.
# config.php Nextcloud przychodzi w postaci ze starego serwera: poprawia go przenies-chmure.sh w G3,
# po przenies-baze.sh (occ potrzebuje bazy nextcloud z przeniesionego klastra) — uwagi-w2c-przenosiny.md.
# Kody wyjścia: 0 dobrze, 1 błąd, 2 zły argument, 3 nieznane pozycje w źródle.

set -Eeuo pipefail

REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
ZRODLO=/danaco/projekty/danaco-nexus
CEL=/danaco/nexus/aplikacja
HOST=admin@10.10.0.2
KLUCZ=/danaco/uzytkownik/admin/.ssh/admin
ZNANE_HOSTY=/danaco/uzytkownik/admin/.ssh/known_hosts
WLASCICIEL=danaco-nexus:danaco-nexus
MAPOWANIE="$REPO/deploy/serwer/mapowanie-danych.tsv"
USLUGI="danaco-nexus-api.service danaco-nexus-worker.service danaco-nexus-przedsionek.service"
USLUGI+=" danaco-nexus-worker-przedsionek.service danaco-nexus-chmura.service"
USLUGI+=" danaco-nexus-chmura-cron.timer danaco-nexus-chmura-cron.service danaco-nexus-qdrant.service"
LIMIT=0
DZIENNIK=
FAZA=
SPRAWDZ=0
LISTA=0

# Pliki z kluczami — nie jadą, przenosi je koordynator osobno (do konfiguracja/ albo do kluczy
# konta admin). Ścieżki względem --zrodlo, wzorce powłoki. Leżący w parze mapowania musi mieć
# w niej wykluczenie „/<ścieżka względem pary>” (z „/” na końcu dla katalogu) — nigdy wzorzec
# na całe drzewo: w uzytkownicy/kod leżą projekty klientów, w których plik stripe-… albo *.jks
# jest ich danymi. poczta-zapas = kopie poczta.json.
KLUCZE_APP=(chmura-token google-api-key semantic-scholar-key 'stripe-*' vapid 'poczta.json*'
  poczta-zapas android-keystore)
KLUCZE=(
  dane/klucze
  dane/nextcloud/db-haslo
  dane/nextcloud/admin-haslo-poczatkowe
  dane/claude-profil/oauth-token
  dane/claude-profil/.credentials.json
  dane/claude-profil/oauth-tokeny
  wydania/dane-przedsionek/claude-profil/oauth-token
  wydania/dane-przedsionek/claude-profil/.credentials.json
  wydania/dane-przedsionek/claude-profil/oauth-tokeny
)
for k in "${KLUCZE_APP[@]}"; do
  KLUCZE+=("dane/app/$k" "wydania/dane-przedsionek/app/$k")
done
# Klucze-katalogi: w wykluczeniu potrzebny „/” na końcu, inaczej rsync pominąłby też plik o tej nazwie.
KLUCZE_KATALOGI=" dane/klucze dane/app/poczta-zapas dane/app/android-keystore"
KLUCZE_KATALOGI+=" wydania/dane-przedsionek/app/poczta-zapas wydania/dane-przedsionek/app/android-keystore "
# Tokeny kont Claude (backend/nexus/agent/konta.py), po jednym pliku na konto.
KLUCZE_KATALOGI+=" dane/claude-profil/oauth-tokeny wydania/dane-przedsionek/claude-profil/oauth-tokeny "

# Katalogi źródła, których każda pozycja musi mieć klasę: mapowanie, klucz albo pominięcie.
SKANOWANE=(dane dane/app wydania/dane-przedsionek)

# Po stronie celu: czy jest gotowy (rsync, konto właściciela, katalogi z przygotuj.sh) i które
# katalogi pośrednie trzeba założyć. Zakłada je tylko przy wykonaj=1, poziom po poziomie, z
# właścicielem — install -d nadaje go wyłącznie ostatniemu składnikowi ścieżki.
read -r -d '' SKRYPT_CELU <<'KONIEC' || true
set -euo pipefail
cel=$1 wlasciciel=$2 wykonaj=$3 zmien=$4
shift 4
braki=0
command -v rsync >/dev/null 2>&1 || { echo "BRAK: rsync"; braki=1; }
if [ "$zmien" = 1 ]; then
  id -u "${wlasciciel%%:*}" >/dev/null 2>&1 || { echo "BRAK: konto ${wlasciciel%%:*}"; braki=1; }
  getent group "${wlasciciel#*:}" >/dev/null 2>&1 || { echo "BRAK: grupa ${wlasciciel#*:}"; braki=1; }
fi
for k in "$cel" "$cel/produkcja" "$cel/przedsionek"; do
  [ -d "$k" ] || { echo "BRAK: katalog $k (zakłada go przygotuj.sh, W1)"; braki=1; }
done
if [ "$braki" = 1 ] && [ "$wykonaj" = 1 ]; then exit 3; fi
for k in "$@"; do
  [ -d "$k" ] && continue
  if [ "$wykonaj" != 1 ]; then echo "DO ZAŁOŻENIA: $k"; continue; fi
  if [ "$zmien" = 1 ]; then
    install -d -o "${wlasciciel%%:*}" -g "${wlasciciel#*:}" -m 0750 "$k"
  else
    install -d -m 0750 "$k"
  fi
  echo "ZAŁOŻONY: $k"
done
KONIEC

pomoc() { awk 'NR > 1 && /^#/ { sub(/^# ?/, ""); print; next } NR > 1 { exit }' "$0"; }
blad_argumentu() {
  echo "przenies-dane: $*" >&2
  echo "Pomoc: $0 --help" >&2
  exit 2
}
pisz() { printf '%s\n' "$*"; printf '%s\n' "$*" >&3; }
dziennik() { printf '%s\n' "$*" >&3; }
uwaga() { pisz "UWAGA: $*"; }
blad() { printf 'BŁĄD: %s\n' "$*" >&2; printf 'BŁĄD: %s\n' "$*" >&3; }

# Mapowanie z pliku TSV: MAPOWANIA („źródło|cel”), POMIN i ROZNE (wzorce po przecinku, klucz =
# źródło pary) oraz POMINIECIA („wzorzec|powód”). Błąd formatu kończy skrypt kodem 2.
declare -a MAPOWANIA=() POMINIECIA=()
declare -A POMIN=() ROZNE=()
wczytaj_mapowanie() {
  local nr=0 wiersz zr cel kontrola pomin rozne opis reszta wzorzec pole gdzie plik
  local -a wzorce
  [[ -r $MAPOWANIE ]] || blad_argumentu "nie ma pliku mapowania $MAPOWANIE (--mapowanie)"
  plik=${MAPOWANIE##*/}
  while IFS= read -r wiersz || [[ -n $wiersz ]]; do
    nr=$((nr + 1))
    wiersz=${wiersz%$'\r'}
    case $wiersz in '' | '#'*) continue ;; esac
    gdzie="$plik:$nr"
    IFS=$'\t' read -r zr cel kontrola pomin rozne opis reszta <<<"$wiersz"
    [[ -n ${opis:-} && -z ${reszta:-} ]] ||
      blad_argumentu "$gdzie: potrzeba 6 pól rozdzielonych tabulatorem (zrodlo cel kontrola pomin rozne opis)"
    if [[ $cel == - ]]; then
      [[ $zr =~ ^[A-Za-z0-9._*/-]+$ && /$zr/ != */../* ]] || blad_argumentu "$gdzie: zła ścieżka źródła '${zr}'"
      POMINIECIA+=("$zr|$opis")
      continue
    fi
    for wzorzec in "$zr" "$cel"; do
      [[ $wzorzec =~ ^[A-Za-z0-9._-]+(/[A-Za-z0-9._-]+)*$ && /$wzorzec/ != */../* && /$wzorzec/ != */./* ]] ||
        blad_argumentu "$gdzie: zła ścieżka względna '${wzorzec}'"
    done
    case $kontrola in pliki | tresc | brak) ;; *) blad_argumentu "$gdzie: kontrola '${kontrola}'" ;; esac
    for pole in "$pomin" "$rozne"; do
      [[ $pole == - ]] && continue
      IFS=, read -r -a wzorce <<<"$pole"
      for wzorzec in "${wzorce[@]}"; do
        [[ $wzorzec =~ ^/[A-Za-z0-9._*?/-]+$ ]] || blad_argumentu "$gdzie: zły wzorzec '${wzorzec}' (zaczyna się od /)"
      done
    done
    [[ -z ${POMIN[$zr]+x} ]] || blad_argumentu "$gdzie: źródło $zr podane dwa razy"
    MAPOWANIA+=("$zr|$cel")
    POMIN[$zr]=$([[ $pomin == - ]] || printf '%s' "$pomin")
    ROZNE[$zr]=$([[ $rozne == - ]] || printf '%s' "$rozne")
  done <"$MAPOWANIE"
  ((${#MAPOWANIA[@]})) || blad_argumentu "$MAPOWANIE nie ma żadnej pary"
}

# Każdy klucz leżący w parze musi być w jej wykluczeniach — inaczej pojechałby na nowy serwer.
# Wypisuje braki; kod 1, gdy są.
sprawdz_klucze() {
  local wpis zr k wzorzec braki=0
  for wpis in "${MAPOWANIA[@]}"; do
    zr=${wpis%%|*}
    for k in "${KLUCZE[@]}"; do
      [[ $k == "$zr"/* ]] || continue
      wzorzec="/${k#"$zr"/}"
      [[ $KLUCZE_KATALOGI == *" $k "* ]] && wzorzec+=/
      if [[ ",${POMIN[$zr]}," != *",$wzorzec,"* ]]; then
        printf 'klucz %s leży w parze %s bez wykluczenia %s w %s\n' "$k" "$zr" "$wzorzec" "$(basename "$MAPOWANIE")"
        braki=1
      fi
    done
  done
  return "$braki"
}

# Klasa pozycji źródła: „mapowane|cel”, „rozpisane|”, „klucz|”, „pominiete|powód”, „nieznane|”.
klasa() {
  local p=$1 wpis
  for wpis in "${KLUCZE[@]}"; do
    # shellcheck disable=SC2053  # wzorzec powłoki, np. stripe-*
    if [[ $p == $wpis ]]; then printf 'klucz|\n'; return; fi
  done
  for wpis in "${MAPOWANIA[@]}"; do
    if [[ ${wpis%%|*} == "$p" ]]; then printf 'mapowane|%s\n' "${wpis#*|}"; return; fi
  done
  for wpis in "${MAPOWANIA[@]}"; do
    if [[ ${wpis%%|*} == "$p"/* ]]; then printf 'rozpisane|\n'; return; fi
  done
  for wpis in "${POMINIECIA[@]}"; do
    # shellcheck disable=SC2053  # wzorzec powłoki, np. dane/.*
    if [[ $p == ${wpis%%|*} ]]; then printf 'pominiete|%s\n' "${wpis#*|}"; return; fi
  done
  printf 'nieznane|\n'
}

# Wykluczenia pary o źródle $1, po jednym w wierszu: „wzorzec|powód”.
wykluczenia() {
  local zr=$1 wzorzec k powod
  local -a wzorce
  [[ -n ${POMIN[$zr]} ]] || return 0
  IFS=, read -r -a wzorce <<<"${POMIN[$zr]}"
  for wzorzec in "${wzorce[@]}"; do
    powod="pomin w mapowaniu"
    for k in "${KLUCZE[@]}"; do
      if [[ /${k#"$zr"/} == "${wzorzec%/}" ]]; then powod="klucz, przenosi koordynator"; fi
    done
    printf '%s|%s\n' "$wzorzec" "$powod"
  done
}

wypisz_liste() {
  local wpis zr
  printf '# źródło\tcel\twykluczenia (nie jadą)\tjadą, ale na celu zmieniane\n'
  for wpis in "${MAPOWANIA[@]}"; do
    zr=${wpis%%|*}
    printf '%s\t%s\t%s\t%s\n' "$ZRODLO/$zr" "$CEL/${wpis#*|}" "${POMIN[$zr]:--}" "${ROZNE[$zr]:--}"
  done
  printf '# klucze (nie jadą, przenosi je koordynator osobno):\n'
  for wpis in "${KLUCZE[@]}"; do printf '#\t%s\n' "$ZRODLO/$wpis"; done
  printf '# zostają na starym serwerze:\n'
  for wpis in "${POMINIECIA[@]}"; do printf '#\t%s\t%s\n' "$ZRODLO/${wpis%%|*}" "${wpis#*|}"; done
}

adres_celu() { if [[ -n $HOST ]]; then printf '%s:%s' "$HOST" "$1"; else printf '%s' "$1"; fi; }

# Skrypt bash po stronie celu: przez SSH jako root (sudo -n) albo lokalnie, argumenty po skrypcie.
na_celu() {
  local skrypt=$1
  shift
  if [[ -z $HOST ]]; then
    bash -s -- "$@" <<<"$skrypt"
  else
    # shellcheck disable=SC2029  # argumenty celowo rozwija strona źródła, w postaci %q
    ssh "${SSH_OPCJE[@]}" "$HOST" "sudo -n bash -s -- $(printf '%q ' "$@")" <<<"$skrypt"
  fi
}

ARGUMENTY=("$@")
while (($#)); do
  case $1 in
    --wstepnie | --dosylka)
      [[ -z $FAZA ]] || blad_argumentu "podaj jedną fazę: --wstepnie albo --dosylka"
      FAZA=${1#--}
      shift
      ;;
    --sprawdz) SPRAWDZ=1; shift ;;
    --lista) LISTA=1; shift ;;
    --zrodlo | --cel | --host | --klucz | --znane-hosty | --wlasciciel | --mapowanie | --uslugi | --limit | --dziennik)
      [[ $# -ge 2 ]] || blad_argumentu "$1 wymaga wartości"
      case $1 in
        --zrodlo) ZRODLO=$2 ;;
        --cel) CEL=$2 ;;
        --host) HOST=$2 ;;
        --klucz) KLUCZ=$2 ;;
        --znane-hosty) ZNANE_HOSTY=$2 ;;
        --wlasciciel) WLASCICIEL=$2 ;;
        --mapowanie) MAPOWANIE=$2 ;;
        --uslugi) USLUGI=$2 ;;
        --limit) LIMIT=$2 ;;
        --dziennik) DZIENNIK=$2 ;;
      esac
      shift 2
      ;;
    -h | --help) pomoc; exit 0 ;;
    *) blad_argumentu "nieznany argument: $1" ;;
  esac
done

[[ $ZRODLO == /* && $CEL == /* ]] || blad_argumentu "--zrodlo i --cel muszą być ścieżkami bezwzględnymi"
ZRODLO=${ZRODLO%/}
CEL=${CEL%/}
[[ -n $ZRODLO && -n $CEL ]] || blad_argumentu "--zrodlo i --cel nie mogą być katalogiem /"
wczytaj_mapowanie
if ! braki_kluczy=$(sprawdz_klucze); then
  printf 'przenies-dane: %s\n' "$braki_kluczy" >&2
  echo "przenies-dane: klucz pojechałby na nowy serwer — dopisz wykluczenie w $MAPOWANIE" >&2
  exit 1
fi
if ((LISTA)); then
  [[ -z $FAZA && $SPRAWDZ == 0 ]] || blad_argumentu "--lista nie łączy się z fazą ani z --sprawdz"
  wypisz_liste
  exit 0
fi
[[ -n $FAZA ]] || blad_argumentu "podaj fazę: --wstepnie albo --dosylka"
[[ $LIMIT =~ ^[0-9]+$ ]] || blad_argumentu "--limit wymaga liczby (KB/s)"
[[ $WLASCICIEL =~ ^[a-z_][a-z0-9_-]*:[a-z_][a-z0-9_-]*$ ]] || blad_argumentu "--wlasciciel ma postać konto:grupa"
[[ $KLUCZ != *[[:space:]]* && $ZNANE_HOSTY != *[[:space:]]* ]] ||
  blad_argumentu "ścieżki --klucz i --znane-hosty nie mogą zawierać spacji"
read -r -d '' -a LISTA_USLUG <<<"$USLUGI" || true

if [[ -z $DZIENNIK ]]; then
  DZIENNIK="$REPO/.logs/przenies-dane-$FAZA$( ((SPRAWDZ)) && echo -sprawdz)-$(date -u +%Y%m%dT%H%M%SZ).log"
fi
mkdir -p "$(dirname "$DZIENNIK")"
(umask 077 && : >>"$DZIENNIK")
chmod 600 "$DZIENNIK"
# Dziennik wymienia nazwy plików klientów (dane osobowe): 600, właściciel ten, kto wołał sudo.
if ((EUID == 0)) && [[ -n ${SUDO_UID:-} ]]; then chown "$SUDO_UID:${SUDO_GID:-$SUDO_UID}" "$DZIENNIK"; fi
exec 3>>"$DZIENNIK"
trap 'blad "przerwane w wierszu $LINENO (kod $?)"' ERR

pisz "== przenies-dane: faza $FAZA$( ((SPRAWDZ)) && echo ', --sprawdz (rsync --dry-run, cel bez zmian)')"
pisz "   źródło: $ZRODLO"
pisz "   cel:    $(adres_celu "$CEL")   właściciel: $WLASCICIEL"
pisz "   mapowanie: $MAPOWANIE (par ${#MAPOWANIA[@]}, pominięć ${#POMINIECIA[@]})"
pisz "   dziennik: $DZIENNIK"
dziennik "   polecenie: $(printf '%q ' "$0" "${ARGUMENTY[@]}")"
dziennik "   uruchomił: $(id -un) (sudo: ${SUDO_USER:-brak}), $(date -u '+%F %T UTC'), $(rsync --version | sed -n 1p)"

[[ -d $ZRODLO/dane/app ]] || {
  blad "brak $ZRODLO/dane/app — to nie jest katalog Nexusa (--zrodlo)"
  exit 1
}

pisz "-- źródło: pozycje, które nie jadą"
NIEZNANE=0
for katalog in "${SKANOWANE[@]}"; do
  [[ -d $ZRODLO/$katalog ]] || continue
  while IFS= read -r -d '' sciezka; do
    pozycja=${sciezka#"$ZRODLO"/}
    wynik=$(klasa "$pozycja")
    case ${wynik%%|*} in
      mapowane | rozpisane) ;;
      klucz) pisz "   klucz      $pozycja — przenosi koordynator osobno" ;;
      pominiete) pisz "   zostaje    $pozycja — ${wynik#*|}" ;;
      *)
        pisz "   NIEZNANE   $pozycja — dopisz parę albo pominięcie w $MAPOWANIE"
        NIEZNANE=$((NIEZNANE + 1))
        ;;
    esac
  done < <(find "$ZRODLO/$katalog" -mindepth 1 -maxdepth 1 -print0 | LC_ALL=C sort -z)
done

if [[ $FAZA == dosylka && ${#LISTA_USLUG[@]} -gt 0 ]]; then
  pisz "-- usługi starego serwera (dosyłka wymaga zatrzymanych)"
  DZIALAJA=()
  for jednostka in "${LISTA_USLUG[@]}"; do
    stan=$(systemctl is-active "$jednostka" 2>/dev/null || true)
    dziennik "   $jednostka: ${stan:-nieznany}"
    case $stan in
      active | activating | reloading | deactivating | refreshing) DZIALAJA+=("$jednostka") ;;
    esac
  done
  if ((${#DZIALAJA[@]} == 0)); then
    pisz "   zatrzymane: ${#LISTA_USLUG[@]} z ${#LISTA_USLUG[@]}"
  elif ((SPRAWDZ)); then
    uwaga "działają ${DZIALAJA[*]} — dosyłka bez --sprawdz odmówi pracy"
  else
    blad "działają ${DZIALAJA[*]}. Zatrzymaj usługi Nexusa (okno G3) i powtórz dosyłkę."
    exit 1
  fi
fi

# Właściciela zmienia tylko root: po stronie celu zawsze (sudo rsync), lokalnie gdy skrypt ma roota.
if [[ -n $HOST ]] || ((EUID == 0)); then ZMIEN=1; else ZMIEN=0; fi
if ((EUID != 0)); then
  if ((SPRAWDZ)); then
    uwaga "bez sudo część źródła może być nieczytelna (np. dane/claude-profil/sessions)"
  elif [[ -n $HOST ]]; then
    blad "uruchom przez sudo — dane źródła należą do danaco-serwis"
    exit 1
  else
    uwaga "cel lokalny bez roota: właściciel plików zostaje bez zmian (próba na atrapach)"
  fi
fi

SSH_OPCJE=(-i "$KLUCZ" -o IdentitiesOnly=yes -o BatchMode=yes -o StrictHostKeyChecking=yes
  -o "UserKnownHostsFile=$ZNANE_HOSTY" -o ConnectTimeout=20)
if [[ -n $HOST && ! -r $KLUCZ ]]; then
  blad "nie mogę odczytać klucza $KLUCZ (--klucz)"
  exit 1
fi
if [[ -n $HOST && ! -r $ZNANE_HOSTY ]]; then
  blad "brak $ZNANE_HOSTY — zaloguj się raz do $HOST jako admin albo podaj --znane-hosty"
  exit 1
fi

POSREDNIE=()
declare -A WIDZIANE=()
for wpis in "${MAPOWANIA[@]}"; do
  rodzic=${wpis#*|}
  IFS=/ read -r -a czesci <<<"${rodzic%/*}"
  sciezka=${czesci[0]}
  for ((i = 1; i < ${#czesci[@]}; i++)); do
    sciezka+="/${czesci[i]}"
    if [[ -z ${WIDZIANE[$sciezka]:-} ]]; then
      WIDZIANE[$sciezka]=1
      POSREDNIE+=("$CEL/$sciezka")
    fi
  done
done

pisz "-- cel: $(adres_celu "$CEL")"
kod=0
wynik=$(na_celu "$SKRYPT_CELU" "$CEL" "$WLASCICIEL" "$((1 - SPRAWDZ))" "$ZMIEN" "${POSREDNIE[@]}" 2>&1) || kod=$?
[[ -z $wynik ]] || while IFS= read -r wiersz; do pisz "   $wiersz"; done <<<"$wynik"
if ((kod != 0)); then
  if ((kod == 3)); then
    blad "cel nieprzygotowany (wyżej BRAK: …) — najpierw przygotuj.sh na ns341156 (W1)"
  else
    blad "polecenie po stronie celu zakończone kodem $kod (SSH, klucz, known_hosts, sudo -n)"
  fi
  exit 1
fi
[[ -n $wynik ]] || pisz "   gotowy"

RSYNC_OPCJE=(-aH --no-D --no-acls --no-xattrs --delete "--chmod=Dg-s,D-t,Fug-s,o-rwx" --itemize-changes --stats)
if ((ZMIEN)); then RSYNC_OPCJE+=("--chown=$WLASCICIEL"); fi
if ((SPRAWDZ)); then RSYNC_OPCJE+=(--dry-run); fi
if ((LIMIT > 0)); then RSYNC_OPCJE+=("--bwlimit=$LIMIT"); fi
if [[ -n $HOST ]]; then RSYNC_OPCJE+=(-e "ssh ${SSH_OPCJE[*]}" "--rsync-path=sudo -n rsync"); fi

pisz "-- przenoszenie$( ((SPRAWDZ)) && echo ' (na sucho)')"
BLEDY=0
BEZ_ZRODLA=0
for wpis in "${MAPOWANIA[@]}"; do
  zr=${wpis%%|*}
  docel=${wpis#*|}
  if [[ ! -e $ZRODLO/$zr ]]; then
    pisz "   $zr → $docel: brak źródła, pomijam"
    BEZ_ZRODLA=$((BEZ_ZRODLA + 1))
    continue
  fi
  if [[ ! -d $ZRODLO/$zr ]]; then
    blad "$ZRODLO/$zr nie jest katalogiem"
    BLEDY=$((BLEDY + 1))
    continue
  fi
  wyklucz=()
  opis=()
  while IFS='|' read -r wzorzec powod; do
    wyklucz+=("--exclude=$wzorzec")
    opis+=("$wzorzec ($powod)")
  done < <(wykluczenia "$zr")
  polecenie=(rsync "${RSYNC_OPCJE[@]}" "${wyklucz[@]}" "$ZRODLO/$zr/" "$(adres_celu "$CEL/$docel")/")
  dziennik ""
  dziennik "### $zr → $docel"
  dziennik "\$ $(printf '%q ' "${polecenie[@]}")"
  kod=0
  wyjscie=$("${polecenie[@]}" 2>&1) || kod=$?
  dziennik "$wyjscie"
  dziennik "(kod rsync: $kod)"
  zmian=$(grep -cE '^([<>ch.][fdLDS]|\*deleting)' <<<"$wyjscie" || true)
  usuniec=$(grep -c '^\*deleting' <<<"$wyjscie" || true)
  rozmiar=$(sed -n 's/^Total transferred file size: //p' <<<"$wyjscie")
  case $kod in
    0) stan=ok ;;
    24)
      if [[ $FAZA == wstepnie ]]; then
        stan="ok (część plików zniknęła w trakcie; przy działających usługach to normalne)"
      else
        stan="BŁĄD (pliki znikały w trakcie — czy usługi na pewno stoją?)"
        BLEDY=$((BLEDY + 1))
      fi
      ;;
    *)
      stan="BŁĄD (rsync, kod $kod)"
      BLEDY=$((BLEDY + 1))
      ;;
  esac
  pisz "   $zr → $docel: zmian $zmian (usunięć $usuniec), przesłać ${rozmiar:-0} — $stan"
  if ((${#opis[@]})); then
    printf -v lista '%s, ' "${opis[@]}"
    pisz "      bez: ${lista%, }"
  fi
  if [[ $stan == BŁĄD* ]]; then
    grep -E '^rsync|error|failed' <<<"$wyjscie" | head -5 | sed 's/^/      /' >&2 || true
  fi
done

pisz "== koniec fazy $FAZA: par ${#MAPOWANIA[@]} (bez źródła $BEZ_ZRODLA), błędów $BLEDY, nieznanych pozycji $NIEZNANE"
pisz "   pełny wykaz zmian: $DZIENNIK"
if ((!SPRAWDZ && BLEDY == 0)); then
  if [[ $FAZA == wstepnie ]]; then
    pisz "   dalej: klucze osobno (--lista); config.php Nextcloud poprawia przenies-chmure.sh w G3"
  else
    pisz "   dalej (W4 pkt 5): przenies-certyfikaty.sh, przenies-baze.sh, przenies-chmure.sh, sprawdz-przeniesienie.sh, start usług"
  fi
fi
if ((BLEDY)); then exit 1; fi
if ((NIEZNANE)); then exit 3; fi
exit 0
