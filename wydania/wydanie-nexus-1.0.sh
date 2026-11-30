#!/usr/bin/env bash
# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
# Wydanie Nexus 1.0 dla Danaco Official: fazy listy kroków z wydania/README.md („Lista kroków wydania Nexus 1.0”)
# uruchamiane osobno, każda z warunkiem przejścia, dziennikiem i znacznikiem sukcesu:
#
#   sudo bash wydania/wydanie-nexus-1.0.sh [--sucho] <faza> [argumenty]
#
# Fazy (kolejność wydania; faza odmawia, gdy poprzednia wymagana nie ma znacznika sukcesu):
#   stan                    odczyt stanu repozytoriów i serwera
#   konfiguracja            jednostki systemd i pliki Caddy z repozytorium konfiguracji serwera (danaco-config-deploy)
#   sekrety                 kontrola obecności, praw i konta plików sekretów (bez odczytu wartości)
#   wydanie <element>       nexus-accounts | nexus-home | nexus | nexus-mail | nexus-one: budowa, staging, production
#   poczta-host             plan hosta serwera poczty (instaluj.sh, zastosuj.sh --sprawdz, --recovery --start)
#   dns-odkrywanie          rekordy DNS etapu odkrywanie: bez --wykonaj tylko --sprawdz
#   stripe-proba            subskrypcje-brutto bez zmian, lista i jej skrót do przeglądu
#   stripe-wykonaj          wykonanie po przeglądzie (--potwierdzam <skrót listy>), potem platnosci kontrola
#   stripe-cofnij           powrót Stripe: bez --wykonaj próbnie
#   konta-startowe          konta startowe Nexus Home, hasła tylko w plikach 0600
#   zamkniecie              kontrole końcowe i znacznik instalacji platformy (bez wysyłki repozytorium)
#
# Opcje: --sucho (wypisuje polecenia i wymagane znaczniki, niczego nie wykonuje i nie zapisuje).
# Dziennik: /var/log/danaco/wydanie-nexus-1.0/<data>-<faza>.log (0640, bez wartości sekretów).
# Znaczniki: /var/lib/danaco/wydanie-nexus-1.0/<faza>.ok. Kod wyjścia 0 albo 1 z jednym zdaniem przyczyny.
# Zmienne (do prób): WYDANIE_PROJEKT, WYDANIE_REPOZYTORIUM, WYDANIE_REPOZYTORIUM_KONFIGURACJI, WYDANIE_GALAZ_KONFIGURACJI,
# WYDANIE_ZNACZNIKI, WYDANIE_DZIENNIKI, WYDANIE_GRUPA_DZIENNIKA, WYDANIE_BEZ_ROOTA=1 (tylko --sucho i próby).
set -euo pipefail

P="${WYDANIE_PROJEKT:-/danaco-nexus/danaco-projects/danaco-nexus-1.0}"
R="${WYDANIE_REPOZYTORIUM:-$P/repositories/danaco-nexus-1.0}"
W="$R/wydania"
REPOZYTORIUM_KONFIGURACJI="${WYDANIE_REPOZYTORIUM_KONFIGURACJI:-/danaco-nexus/danaco-config}"
GALAZ_KONFIGURACJI="${WYDANIE_GALAZ_KONFIGURACJI:-pw/p2-jedno-zrodlo}"
SEKRETY="${WYDANIE_SEKRETY:-/etc/danaco/secrets/danaco-nexus-1.0}"
ZNACZNIKI="${WYDANIE_ZNACZNIKI:-/var/lib/danaco/wydanie-nexus-1.0}"
DZIENNIKI="${WYDANIE_DZIENNIKI:-/var/log/danaco/wydanie-nexus-1.0}"
GRUPA_DZIENNIKA="${WYDANIE_GRUPA_DZIENNIKA:-danaco-official}"
APLIKACJE=(nexus-accounts nexus-home nexus nexus-mail nexus-one)
JEDNOSTKI_NEXUSA=('danaco-nexus*' 'danaco-notify@*')
SUCHO=0
FAZA=""
ARGUMENTY=()

blad() {
  echo "BŁĄD: $*" >&2
  exit 1
}
info() { printf '%s\n' "$*"; }

pomoc() { sed -n '2,24p' "$0" | sed 's/^# \{0,1\}//'; }

# git i skrypty budowy działają na koncie repozytorium, żeby nie zostawić w nim plików roota.
KONTO_REPOZYTORIUM="$(stat -c %U "$R" 2>/dev/null || echo danaco-official)"
jako_konto_repozytorium() {
  if [ "$(id -u)" -eq 0 ] && [ "$KONTO_REPOZYTORIUM" != root ]; then
    runuser -u "$KONTO_REPOZYTORIUM" -- "$@"
  else
    "$@"
  fi
}

run() {
  printf '+ %s\n' "$*"
  [ "$SUCHO" -eq 1 ] || "$@"
}
sprawdzenie() { printf '? %s\n' "$*"; }

wymagane() {
  local faza="$1" aplikacja="${2:-}"
  case "$faza" in
    stan) ;;
    konfiguracja) echo stan ;;
    sekrety) echo konfiguracja ;;
    wydanie)
      case "$aplikacja" in
        nexus-accounts) echo sekrety ;;
        nexus-home) echo wydanie-nexus-accounts ;;
        nexus) echo wydanie-nexus-home ;;
        nexus-mail) echo "wydanie-nexus poczta-host" ;;
        nexus-one) echo wydanie-nexus-mail ;;
      esac
      ;;
    poczta-host) echo wydanie-nexus ;;
    dns-odkrywanie) echo poczta-host ;;
    stripe-proba) echo wydanie-nexus-home ;;
    stripe-wykonaj) echo stripe-proba ;;
    stripe-cofnij) echo stripe-wykonaj ;;
    konta-startowe) echo "wydanie-nexus-home wydanie-nexus-mail" ;;
    zamkniecie) echo "wydanie-nexus-one konfiguracja" ;;
  esac
}

wymagaj_znacznikow() {
  local brak=() znacznik
  for znacznik in $1; do
    if [ "$SUCHO" -eq 1 ]; then
      printf 'wymaga znacznika: %s/%s.ok\n' "$ZNACZNIKI" "$znacznik"
    elif [ ! -f "$ZNACZNIKI/$znacznik.ok" ]; then
      brak+=("$znacznik")
    fi
  done
  [ "${#brak[@]}" -eq 0 ] || blad "poprzednia faza bez sukcesu: ${brak[*]} (znacznik $ZNACZNIKI/<faza>.ok)"
}

zapisz_znacznik() {
  [ "$SUCHO" -eq 0 ] || return 0
  install -d -m 0750 "$ZNACZNIKI"
  printf '%s %s\n' "$(date -Is)" "$(jako_konto_repozytorium git -C "$R" rev-parse --short HEAD 2>/dev/null || echo -)" >"$ZNACZNIKI/$1.ok"
}

http_kod() { curl -s -o /dev/null -m 20 -w '%{http_code}' "$@" || true; }

jednostki_failed() {
  systemctl list-units "${JEDNOSTKI_NEXUSA[@]}" --failed --no-legend --plain | cut -d' ' -f1 | tr '\n' ' '
}

# --- faza stan ----------------------------------------------------------------------------------------------------
faza_stan() {
  local katalog galaz zmiany niezgodne=0
  for katalog in "$R" "$R/internal-repositories/nexus-home" "$R/internal-repositories/nexus-mail" "$R/internal-repositories/nexus-one"; do
    if [ "$SUCHO" -eq 1 ]; then
      sprawdzenie "git -C $katalog: gałąź main, brak zmian niezatwierdzonych"
      continue
    fi
    galaz="$(jako_konto_repozytorium git -C "$katalog" branch --show-current)"
    zmiany="$(jako_konto_repozytorium git -C "$katalog" status --short)"
    if [ "$galaz" != main ] || [ -n "$zmiany" ]; then
      info "NIEZGODNE $katalog: gałąź ${galaz:-?}, zmiany niezatwierdzone: ${zmiany:+tak}${zmiany:-nie}"
      niezgodne=1
    fi
  done
  run jako_konto_repozytorium "$R/tools/sync-wewnetrzne/sync-wewnetrzne" sprawdz
  run jako_konto_repozytorium git -C "$R" log --oneline origin/main..main
  run systemctl list-units "${JEDNOSTKI_NEXUSA[@]}" --failed --no-pager
  [ "$niezgodne" -eq 0 ] || blad "repozytoria muszą stać na main bez zmian niezatwierdzonych (stan powyżej)"
  zapisz_znacznik stan
}

# --- faza konfiguracja --------------------------------------------------------------------------------------------
# Jednostki i pliki Caddy Nexusa mają źródło w platforma/ (renderuj.py), a na serwer trafiają wyłącznie przez repozytorium
# konfiguracji serwera i danaco-config-deploy. Warunkiem jest gałąź robocza P2 scalona do main tego repozytorium.
kontrola_caddy() {
  local kod zle=0 p
  for p in / /regulamin /prywatnosc /cookies /kontakt; do
    kod="$(http_kod "https://danaco-nexus.pl$p")"
    [ "$kod" = 200 ] || {
      info "NIEZGODNE https://danaco-nexus.pl$p: $kod (oczekiwano 200)"
      zle=1
    }
  done
  kod="$(http_kod https://api.danaco-nexus.pl/nexus-one2/update/healthz)"
  [ "$kod" = 200 ] || {
    info "NIEZGODNE update/healthz: $kod (oczekiwano 200)"
    zle=1
  }
  return "$zle"
}

faza_konfiguracja() {
  local testy="$REPOZYTORIUM_KONFIGURACJI/danaco-server-config/tests/danaco-config-tests" niedzialajace
  run git -C "$REPOZYTORIUM_KONFIGURACJI" merge-base --is-ancestor "$GALAZ_KONFIGURACJI" main ||
    blad "$GALAZ_KONFIGURACJI nie jest scalona do main $REPOZYTORIUM_KONFIGURACJI (scalenie wykonuje Danaco Official)"
  run "$testy"
  run python3 "$R/platforma/jednostki/renderuj.py" --wartosci "$R/platforma/kontrole/wartosci-ns341156.env" \
    --do "$REPOZYTORIUM_KONFIGURACJI/danaco-server-config/systemd/nexus/danaco-nexus" --sprawdz
  run danaco-config-deploy --check || true
  run danaco-config-deploy --deploy
  run danaco-config-deploy --check
  run caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile
  run systemctl reload danaco-caddy
  if [ "$SUCHO" -eq 1 ]; then
    sprawdzenie "dokumenty witryny 200, update/healthz 200; brak jednostek Nexusa w stanie failed"
  else
    kontrola_caddy || blad "kontrola Caddy po wdrożeniu nie przeszła; powrót: git -C $REPOZYTORIUM_KONFIGURACJI revert <scalenie>, danaco-config-deploy --deploy"
    niedzialajace="$(jednostki_failed)"
    [ -z "${niedzialajace// /}" ] || blad "jednostki w stanie failed po wdrożeniu: $niedzialajace"
  fi
  zapisz_znacznik konfiguracja
}

# --- faza sekrety -------------------------------------------------------------------------------------------------
kontrola_pliku() { # sciezka wymagany(tak|nie)
  local sciezka="$1" wymagany="$2" prawa konto
  if [ ! -e "$sciezka" ]; then
    [ "$wymagany" = nie ] || {
      info "BRAK (wymagany) $sciezka"
      return 1
    }
    info "brak (opcjonalny) $sciezka"
    return 0
  fi
  prawa="$(stat -c %a "$sciezka")"
  konto="$(stat -c %U "$sciezka")"
  if [ $((8#$prawa & 8#007)) -ne 0 ]; then
    info "ZŁE PRAWA $sciezka: $prawa (inni nie mogą mieć dostępu)"
    return 1
  fi
  [ -n "$konto" ] && [ "$konto" != UNKNOWN ] || {
    info "BRAK KONTA $sciezka"
    return 1
  }
  info "ok $prawa $konto $sciezka"
}

faza_sekrety() {
  local zle=0 wiersz sciezka wymagany klucz
  local lista=(
    "caddy/staging-password tak"
    "caddy/cloud-sso-secret tak"
    "caddy/cloud-sso-secret-staging nie"
    "nexus/production/nexus.env tak"
    "nexus/production/production.env tak"
    "nexus/production/home-app-key tak"
    "nexus/production/qdrant-api-key tak"
    "nexus/production/qdrant.env nie"
    "nexus/production/google-api-key nie"
    "nexus/production/vapid nie"
    "nexus/staging/nexus.env nie"
    "nexus-home/production/nexus-home.env tak"
    "nexus-home/production/secrets.env tak"
    "nexus-home/production/smoke-account.env tak"
    "nexus-home/staging/nexus-home.env nie"
    "nexus-home/staging/smoke-account.env nie"
    "nexus-home/staging/smoke-account-without-assistant.env nie"
    "nexus-one/production.env tak"
    "nexus-one/staging-test-account.env nie"
  )
  if [ "$SUCHO" -eq 1 ]; then
    sprawdzenie "pliki sekretów w $SEKRETY (obecność, prawa bez dostępu dla innych, konto): ${#lista[@]} pozycji, wartości nie są czytane"
    sprawdzenie "nexus-home.env production: klucz NEXUS_HOME_ADMINISTRATORZY niepusty, klienci nexus-mail-desktop i nexus-mail-mobile"
    sprawdzenie "katalogi $SEKRETY/nexus-mail/production i $SEKRETY/nexus-accounts istnieją"
    return 0
  fi
  for wiersz in "${lista[@]}"; do
    sciezka="${wiersz% *}"
    wymagany="${wiersz##* }"
    kontrola_pliku "$SEKRETY/$sciezka" "$wymagany" || zle=1
  done
  for sciezka in nexus-mail/production nexus-accounts; do
    [ -d "$SEKRETY/$sciezka" ] || {
      info "BRAK (wymagany) katalog $SEKRETY/$sciezka"
      zle=1
    }
  done
  local env_home="$SEKRETY/nexus-home/production/nexus-home.env"
  if [ -f "$env_home" ]; then
    grep -q '^NEXUS_HOME_ADMINISTRATORZY=.\+' "$env_home" || {
      info "BRAK klucza NEXUS_HOME_ADMINISTRATORZY (niepusty) w nexus-home.env production"
      zle=1
    }
    for klucz in nexus-mail-desktop nexus-mail-mobile; do
      grep -E '^NEXUS_HOME_OIDC_ADRESY_KLIENTOW=' "$env_home" | grep -q "$klucz" || {
        info "BRAK klienta $klucz w NEXUS_HOME_OIDC_ADRESY_KLIENTOW"
        zle=1
      }
    done
  fi
  [ "$zle" -eq 0 ] || blad "braki lub złe prawa w sekretach (lista powyżej)"
  zapisz_znacznik sekrety
}

# --- faza wydanie <element> ---------------------------------------------------------------------------------------
jednostki_production() { # element → nazwy jednostek z konfiguracji elementu
  (
    # shellcheck source=/dev/null
    . "$W/$1.conf"
    printf '%s\n' "${JEDNOSTKI_PRODUKCJI[@]}"
  )
}

kontrola_po_wydaniu() { # element
  local jednostka zle=0
  while read -r jednostka; do
    [ -n "$jednostka" ] || continue
    if [ "$(systemctl is-failed "$jednostka" 2>/dev/null || true)" = failed ]; then
      info "jednostka $jednostka w stanie failed"
      zle=1
    fi
  done < <(jednostki_production "$1")
  run jako_konto_repozytorium "$W/wersje.sh" "$1"
  return "$zle"
}

faza_wydanie() {
  local a="${1:-}" commit znacznik
  printf '%s\n' "${APLIKACJE[@]}" | grep -qx -- "$a" || blad "podaj element: ${APLIKACJE[*]}"
  [ -f "$W/$a.conf" ] || blad "brak konfiguracji elementu $W/$a.conf"
  if [ "$SUCHO" -eq 1 ]; then
    run jako_konto_repozytorium git -C "$R" rev-parse origin/main
    run jako_konto_repozytorium "$W/zbuduj.sh" "$a" --ref '<commit origin/main repozytorium głównego>'
  else
    commit="$(jako_konto_repozytorium git -C "$R" rev-parse origin/main)"
    info "+ zbuduj.sh $a --ref $commit"
    znacznik="$(jako_konto_repozytorium "$W/zbuduj.sh" "$a" --ref "$commit" | tail -n 1)"
    [ -n "$znacznik" ] || blad "budowa $a nie zwróciła znacznika wersji"
    info "wersja: $znacznik"
  fi
  # Staging służy kontroli (test dymny i E2E); porażka zatrzymuje fazę, production pozostaje bez zmian.
  if ! run env "E2E_DOMENA_KONT=${E2E_DOMENA_KONT:-nexus.mail.pl}" "$W/wypchnij.sh" "$a" staging; then
    blad "staging $a nie przeszedł kontroli (test dymny lub E2E); production bez zmian"
  fi
  run "$W/wypchnij.sh" "$a" production || blad "promocja $a na production nie powiodła się (wypchnij.sh cofa wersję przy porażce testu dymnego)"
  if [ "$SUCHO" -eq 1 ]; then
    sprawdzenie "kontrola po wydaniu: jednostki z $a.conf nie są failed, wersje.sh; porażka → cofnij.sh $a 1"
  elif ! kontrola_po_wydaniu "$a"; then
    info "kontrola po wydaniu nie przeszła: cofanie production $a do poprzedniej wersji"
    "$W/cofnij.sh" "$a" 1 || info "UWAGA: cofnij.sh $a 1 nie powiodło się, sprawdź ręcznie"
    blad "kontrola po wydaniu $a nie przeszła; production cofnięty do poprzedniej wersji"
  fi
  zapisz_znacznik "wydanie-$a"
}

# --- pozostałe fazy -----------------------------------------------------------------------------------------------
faza_poczta_host() {
  local poczta="$R/nexus/deploy/poczta" port
  run "$poczta/instaluj.sh"
  run "$poczta/zastosuj.sh" --sprawdz
  run "$poczta/zastosuj.sh" --recovery --start
  sprawdzenie "serwer poczty działa: systemctl is-active danaco-mail-server.service; porty 25, 465, 587, 993 otwarte"
  if [ "$SUCHO" -eq 0 ]; then
    systemctl is-active --quiet danaco-mail-server.service || blad "danaco-mail-server.service nie działa po zastosowaniu planu hosta"
    for port in 25 465 587 993; do
      (exec 3<>"/dev/tcp/127.0.0.1/$port") 2>/dev/null || blad "port $port serwera poczty nie nasłuchuje"
    done
  fi
  zapisz_znacznik poczta-host
}

faza_dns() {
  local wykonaj=0 a
  for a in "${ARGUMENTY[@]}"; do [ "$a" != --wykonaj ] || wykonaj=1; done
  local dns=("$R/platforma/domeny/ustaw-dns.py" --strefa danaco-nexus.pl --strefa nexus.mail.pl --etap odkrywanie)
  run "${dns[@]}" --sprawdz
  if [ "$wykonaj" -eq 1 ]; then
    run "${dns[@]}"
    run "${dns[@]}" --sprawdz
    zapisz_znacznik dns-odkrywanie
  else
    info "Tylko sprawdzenie. Zmiana DNS: sudo bash wydania/wydanie-nexus-1.0.sh dns-odkrywanie --wykonaj"
  fi
}

# Program nexus-home-cli.sh przyjmuje etap w swojej nazwie „produkcja”.
cli_home() { printf '%s' "$P/environments/production/nexus-home/current/deploy/nexus-home-cli.sh"; }

faza_stripe_proba() {
  local plik_listy="$ZNACZNIKI/stripe-lista.txt"
  if [ "$SUCHO" -eq 1 ]; then
    run "$(cli_home)" produkcja subskrypcje-brutto
    sprawdzenie "lista zapisana w $plik_listy (0640 root:$GRUPA_DZIENNIKA), skrót sha256 do przeglądu"
    return 0
  fi
  install -d -m 0750 "$ZNACZNIKI"
  "$(cli_home)" produkcja subskrypcje-brutto | tee "$plik_listy"
  chmod 0640 "$plik_listy"
  chgrp "$GRUPA_DZIENNIKA" "$plik_listy" 2>/dev/null || true
  info "Skrót listy do potwierdzenia: $(sha256sum "$plik_listy" | cut -d' ' -f1)"
  info "Przejrzyj listę, potem: sudo bash wydania/wydanie-nexus-1.0.sh stripe-wykonaj --potwierdzam <skrót>"
  zapisz_znacznik stripe-proba
}

faza_stripe_wykonaj() {
  local potwierdzenie="" i
  for ((i = 0; i < ${#ARGUMENTY[@]}; i++)); do
    [ "${ARGUMENTY[i]}" != --potwierdzam ] || potwierdzenie="${ARGUMENTY[i + 1]:-}"
  done
  if [ "$SUCHO" -eq 1 ]; then
    sprawdzenie "--potwierdzam <sha256 listy z $ZNACZNIKI/stripe-lista.txt> zgodny z bieżącym zapisem"
    run "$(cli_home)" produkcja subskrypcje-brutto --wykonaj
    run "$(cli_home)" produkcja platnosci kontrola
    return 0
  fi
  [ -f "$ZNACZNIKI/stripe-lista.txt" ] || blad "brak listy z fazy stripe-proba"
  [ -n "$potwierdzenie" ] || blad "wymagane --potwierdzam <skrót listy> po przeglądzie (skrót wypisała faza stripe-proba)"
  [ "$(sha256sum "$ZNACZNIKI/stripe-lista.txt" | cut -d' ' -f1)" = "$potwierdzenie" ] ||
    blad "skrót nie zgadza się z zapisaną listą: powtórz stripe-proba i przejrzyj listę"
  "$(cli_home)" produkcja subskrypcje-brutto --wykonaj
  "$(cli_home)" produkcja platnosci kontrola
  zapisz_znacznik stripe-wykonaj
}

faza_stripe_cofnij() {
  local a wykonaj=0
  for a in "${ARGUMENTY[@]}"; do [ "$a" != --wykonaj ] || wykonaj=1; done
  run "$(cli_home)" produkcja subskrypcje-brutto --cofnij
  if [ "$wykonaj" -eq 1 ]; then
    run "$(cli_home)" produkcja subskrypcje-brutto --cofnij --wykonaj
    run "$(cli_home)" produkcja platnosci kontrola
  else
    info "Tylko próba. Wykonanie powrotu: stripe-cofnij --wykonaj"
  fi
}

faza_konta_startowe() {
  local katalog="$SEKRETY/nexus-home/production" plik konto f zle=0
  plik="$katalog/konta-startowe.json"
  if [ "$SUCHO" -eq 1 ]; then
    sprawdzenie "wzór deploy/konta-startowe.json.wzor → $plik (0640, konto usług etapu), jeśli brak"
    run "$(cli_home)" produkcja konta-startowe
    sprawdzenie "pliki konto-startowe-*.haslo w $katalog mają prawa 0600"
    return 0
  fi
  if [ ! -f "$plik" ]; then
    konto="$(stat -c %U:%G "$katalog/nexus-home.env")"
    install -m 0640 -o "${konto%%:*}" -g "${konto##*:}" "$P/environments/production/nexus-home/current/deploy/konta-startowe.json.wzor" "$plik"
    info "zapisano $plik z wzoru"
  fi
  "$(cli_home)" produkcja konta-startowe
  for f in "$katalog"/konto-startowe-*.haslo; do
    [ -e "$f" ] || continue
    [ "$(stat -c %a "$f")" = 600 ] || {
      info "ZŁE PRAWA $f"
      zle=1
    }
    info "plik hasła: $f (hasło przekazuje się poza serwerem)"
  done
  [ "$zle" -eq 0 ] || blad "pliki haseł kont startowych bez prawa 0600"
  zapisz_znacznik konta-startowe
}

faza_zamkniecie() {
  local niedzialajace
  run danaco-config-deploy --check
  run python3 "$R/platforma/jednostki/renderuj.py" --wartosci "$R/platforma/kontrole/wartosci-ns341156.env" \
    --do "$REPOZYTORIUM_KONFIGURACJI/danaco-server-config/systemd/nexus/danaco-nexus" --sprawdz
  if [ "$SUCHO" -eq 1 ]; then
    sprawdzenie "systemctl list-units ${JEDNOSTKI_NEXUSA[*]} --failed puste"
    sprawdzenie "zapis /etc/danaco/platforma-zainstalowana dopiero po wszystkich kontrolach"
  else
    niedzialajace="$(jednostki_failed)"
    [ -z "${niedzialajace// /}" ] || blad "jednostki w stanie failed: $niedzialajace"
    printf '%s %s\n' "$(jako_konto_repozytorium git -C "$R" rev-parse main)" "$(date -Is)" >/etc/danaco/platforma-zainstalowana
  fi
  run jako_konto_repozytorium git -C "$R" log --oneline origin/main..main
  info "Wysyłka nie należy do skryptu: po przeglądzie listy commitów sudo danaco-git-push $R origin main."
  zapisz_znacznik zamkniecie
}

# --- główna pętla -------------------------------------------------------------------------------------------------
while [ $# -gt 0 ]; do
  case "$1" in
    --sucho) SUCHO=1 ;;
    -h | --help)
      pomoc
      exit 0
      ;;
    *)
      if [ -z "$FAZA" ]; then FAZA="$1"; else ARGUMENTY+=("$1"); fi
      ;;
  esac
  shift
done
[ -n "$FAZA" ] || {
  pomoc >&2
  exit 2
}

case "$FAZA" in
  stan | konfiguracja | sekrety | wydanie | poczta-host | dns-odkrywanie | stripe-proba | stripe-wykonaj | stripe-cofnij | konta-startowe | zamkniecie) ;;
  *) blad "nieznana faza: $FAZA (pomoc: --help)" ;;
esac

if [ "$SUCHO" -eq 0 ]; then
  [ "$(id -u)" -eq 0 ] || [ "${WYDANIE_BEZ_ROOTA:-0}" = 1 ] || blad "faza wymaga praw roota: sudo bash $0 $FAZA"
  install -d -m 0750 "$DZIENNIKI" 2>/dev/null || true
  DZIENNIK="$DZIENNIKI/$(date +%Y-%m-%d)-${FAZA}${ARGUMENTY[0]:+-${ARGUMENTY[0]#--}}.log"
  install -m 0640 /dev/null "$DZIENNIK"
  chgrp "$GRUPA_DZIENNIKA" "$DZIENNIK" 2>/dev/null || true
  exec > >(tee -a "$DZIENNIK") 2>&1
  info "== faza $FAZA ${ARGUMENTY[*]:-} ($(date -Is)), dziennik $DZIENNIK"
fi

wymagaj_znacznikow "$(wymagane "$FAZA" "${ARGUMENTY[0]:-}")"

case "$FAZA" in
  stan) faza_stan ;;
  konfiguracja) faza_konfiguracja ;;
  sekrety) faza_sekrety ;;
  wydanie) faza_wydanie "${ARGUMENTY[0]:-}" ;;
  poczta-host) faza_poczta_host ;;
  dns-odkrywanie) faza_dns ;;
  stripe-proba) faza_stripe_proba ;;
  stripe-wykonaj) faza_stripe_wykonaj ;;
  stripe-cofnij) faza_stripe_cofnij ;;
  konta-startowe) faza_konta_startowe ;;
  zamkniecie) faza_zamkniecie ;;
esac
if [ "$SUCHO" -eq 1 ]; then info "faza $FAZA: tryb --sucho, nic nie wykonano"; else info "faza $FAZA: sukces"; fi
