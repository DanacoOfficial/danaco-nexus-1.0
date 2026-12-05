# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
# shellcheck shell=bash disable=SC2153,SC2034
# Release hooks of the Nexus One services (account/Gaia facade, Sync, update server) for the shared
# release scripts of the main repository (repozytorium/wydania, configuration deploy/server-release/nexus-one.conf,
# hook contract in wydania/README.md). Release layout and stage installation:
# infrastruktura/deploy/stos/README.md.
#
# The file only defines functions: build.sh loads it from the build tree, promote.sh, rollback.sh,
# smoke-test.sh and prune.sh from the release they act on. Variables and functions of the shared scripts:
# KORZEN_KODU, KATALOG_APLIKACJI, WERSJE, BIEZACA, PRZEDSIONEK, ZNACZNIK, DOCELOWY, DZIENNIK,
# BEZ_KONTROLI, SPRZATANIE, ETAP, DZIENNIK_PROMOCJI, powiedz, mow.
#
# A release is two Docker images tagged with the release name (nexus-account-api:<znacznik>,
# nexus-update-server:<znacznik>) plus wersje/<znacznik> with the compose stack, the public settings
# of both stages, obrazy.env (image references for compose) and obrazy.id (image IDs at build time).

NEXUS_ONE_STOS=infrastruktura/deploy/stos
NEXUS_ONE_OBRAZY=(nexus-account-api nexus-update-server)

# Canonical stage name (staging|production) of $1, or of ETAP_EN / ETAP when $1 is empty. The release scripts pass
# the former Polish name in ETAP (przedsionek|produkcja) and the canonical one in ETAP_EN.
stage_name() {
  local given="${1:-${ETAP_EN:-${ETAP:-}}}"
  case "$given" in
    staging | przedsionek) echo staging ;;
    production | produkcja) echo production ;;
    *) echo "$given" ;;
  esac
}

# Programs of the gate and of the image build. The full gate never skips a step for a missing
# program: a release with a partial gate could not carry kontrola=pelna.
sprawdz_parametry_aplikacji() {
  local brak=() program
  local potrzebne=(docker git)
  if [ "$BEZ_KONTROLI" != --bez-kontroli ]; then
    potrzebne+=(pnpm node shellcheck shfmt python3)
  fi
  for program in "${potrzebne[@]}"; do
    command -v "$program" >/dev/null 2>&1 || brak+=("$program")
  done
  if [ ${#brak[@]} -gt 0 ]; then
    echo "Brak programów potrzebnych do budowy Nexus One: ${brak[*]}" >&2
    exit 2
  fi
  if ! docker info >/dev/null 2>&1; then
    echo "Brak dostępu do Dockera (konto budujące w grupie docker) — obrazów wersji nie zbuduję" >&2
    exit 2
  fi
}

# Gate (the only one: there are no GitHub Actions workflows, owner decision of 12.10.2026): lint, type
# check and tests (unit and integration, with coverage thresholds; integration tests start PostgreSQL and
# Valkey containers) of system-projektowy, sync/, infrastruktura/update-server and the WebUI of the
# browser (przegladarka/webui), the deployment scripts and the compose stack. Chromium itself is built
# and tested on the build hosts, not in this gate. Dependencies come from the committed lockfiles.
zbuduj_aplikacji() {
  if [ "$BEZ_KONTROLI" = --bez-kontroli ]; then return 0; fi
  local skladnik

  # The WebUI links the Design System by path, so system-projektowy goes first (its type check
  # builds the tokens the WebUI imports).
  for skladnik in system-projektowy sync infrastruktura/update-server przegladarka/webui; do
    powiedz "--- $skladnik: zależności (pnpm install --frozen-lockfile) ---"
    pnpm -C "$skladnik" install --frozen-lockfile >>"$DZIENNIK" 2>&1
    powiedz "--- $skladnik: lint, typy, testy z pokryciem ---"
    {
      pnpm -C "$skladnik" lint
      pnpm -C "$skladnik" typecheck
      pnpm -C "$skladnik" test
    } >>"$DZIENNIK" 2>&1
  done

  powiedz "--- skrypty wdrożenia (shellcheck, shfmt) ---"
  find infrastruktura/deploy -name '*.sh' -print0 | xargs -0 -r shellcheck -x >>"$DZIENNIK" 2>&1
  find infrastruktura/deploy -name '*.sh' -print0 | xargs -0 -r shfmt -i 2 -ci -d >>"$DZIENNIK" 2>&1

  powiedz "--- test dymny przez serwer Caddy: składnia ---"
  python3 -c 'import ast, sys; ast.parse(open(sys.argv[1], encoding="utf-8").read())' \
    infrastruktura/e2e/nexus-staging-smoke.py >>"$DZIENNIK" 2>&1

  powiedz "--- stos compose obu etapów (docker compose config) ---"
  sprawdz_stos_compose >>"$DZIENNIK" 2>&1

  RODZAJ_KONTROLI=pelna
}

# The compose file with the public settings of each stage, placeholder secrets and image references
# must resolve: a missing variable or a broken file stops the build, not the promotion.
sprawdz_stos_compose() {
  local stage robocze
  robocze="$(mktemp -d)"
  TYMCZASOWE+=("$robocze")
  printf 'POSTGRES_PASSWORD=x\nNEXUS_KEK=x\nNEXUS_HOME_APP_KEY=x\n' >"$robocze/sekrety.env"
  printf 'NEXUS_ONE_OBRAZ_KONTO=nexus-account-api:proba\nNEXUS_ONE_OBRAZ_AKTUALIZACJE=nexus-update-server:proba\n' \
    >"$robocze/obrazy.env"
  for stage in staging production; do
    docker compose -p "nexus-one-$stage" -f "$NEXUS_ONE_STOS/compose.yaml" --env-file "$NEXUS_ONE_STOS/$stage.env" \
      --env-file "$robocze/sekrety.env" --env-file "$robocze/obrazy.env" config --quiet
  done
}

# Release contents in $1: the stack (units come from the platform templates), the hooks, the smoke test through the gateway,
# and the two images built from the build tree and tagged with the release name. obrazy.id records
# the image IDs: a tag moved later to other images stops the promotion (kontrole_etapu_aplikacji).
artefakt_aplikacji() {
  local wersja="$1" commit obraz
  commit="$(git rev-parse HEAD 2>/dev/null || echo brak)"
  git archive --format=tar HEAD "$NEXUS_ONE_STOS" infrastruktura/deploy/wydania \
    infrastruktura/e2e/nexus-staging-smoke.py | tar -xf - -C "$wersja"

  # Tags of an unfinished release are removed with it (the release directory appears only at the end).
  SPRZATANIE+=("[ -d '$DOCELOWY' ] || docker image rm ${NEXUS_ONE_OBRAZY[*]/%/:$ZNACZNIK} >/dev/null 2>&1")

  powiedz "--- obraz nexus-account-api:$ZNACZNIK ---"
  docker build --label "pl.danaco.nexus-one.wydanie=$ZNACZNIK" --label "pl.danaco.nexus-one.commit=$commit" \
    -f sync/apps/api/Dockerfile -t "nexus-account-api:$ZNACZNIK" . >>"$DZIENNIK" 2>&1
  powiedz "--- obraz nexus-update-server:$ZNACZNIK ---"
  docker build --label "pl.danaco.nexus-one.wydanie=$ZNACZNIK" --label "pl.danaco.nexus-one.commit=$commit" \
    -t "nexus-update-server:$ZNACZNIK" infrastruktura/update-server >>"$DZIENNIK" 2>&1

  printf 'NEXUS_ONE_OBRAZ_KONTO=nexus-account-api:%s\nNEXUS_ONE_OBRAZ_AKTUALIZACJE=nexus-update-server:%s\n' \
    "$ZNACZNIK" "$ZNACZNIK" >"$wersja/$NEXUS_ONE_STOS/obrazy.env"
  for obraz in "${NEXUS_ONE_OBRAZY[@]}"; do
    printf '%s:%s %s\n' "$obraz" "$ZNACZNIK" "$(docker image inspect --format '{{.Id}}' "$obraz:$ZNACZNIK")"
  done >"$wersja/$NEXUS_ONE_STOS/obrazy.id"
  powiedz "obrazy wersji: $(cut -d' ' -f1 "$wersja/$NEXUS_ONE_STOS/obrazy.id" | paste -sd' ' -)"
}

# Before release $1 goes to $ETAP: the stage's secrets file exists and is not readable by others,
# the unit is installed, and the images still are the ones the release was built with.
kontrole_etapu_aplikacji() {
  local wersja="$WERSJE/$1" katalog="${NEXUS_ONE_SEKRETY:-${NEXUS_SECRETS_DIR:?ustaw NEXUS_SECRETS_DIR}/nexus-one}" sekrety
  local prawa obraz oczekiwany obecny
  # The secrets file carries the stage name staging or production; the former name $ETAP.env is a fallback.
  sekrety="$katalog/$(stage_name).env"
  [ -f "$sekrety" ] || sekrety="$katalog/$ETAP.env"
  if [ ! -f "$sekrety" ]; then
    mow "ODMOWA: brak sekretów etapu $sekrety (instalacja etapu: $wersja/$NEXUS_ONE_STOS/README.md)"
    exit 1
  fi
  prawa="$(stat -c '%a' "$sekrety")"
  if [ "${prawa: -1}" != 0 ]; then
    mow "ODMOWA: $sekrety ma prawa $prawa — inni nie mogą go czytać (0640 albo 0600)"
    exit 1
  fi
  if [ -z "$(systemctl list-unit-files --no-legend "danaco-nexus-one@.service" 2>/dev/null)" ]; then
    mow "ODMOWA: nie ma jednostki danaco-nexus-one@.service (instalacja etapu: $wersja/$NEXUS_ONE_STOS/README.md)"
    exit 1
  fi
  if [ ! -f "$wersja/$NEXUS_ONE_STOS/obrazy.id" ] || [ ! -f "$wersja/$NEXUS_ONE_STOS/obrazy.env" ]; then
    mow "ODMOWA: wersja $1 nie ma obrazy.env i obrazy.id — zbuduj ją ponownie"
    exit 1
  fi
  while read -r obraz oczekiwany; do
    obecny="$(docker image inspect --format '{{.Id}}' "$obraz" 2>/dev/null || true)"
    if [ "$obecny" != "$oczekiwany" ]; then
      mow "ODMOWA: obraz $obraz wersji $1 to ${obecny:-brak obrazu}, a przy budowie był $oczekiwany — zbuduj wersję ponownie"
      exit 1
    fi
  done <"$wersja/$NEXUS_ONE_STOS/obrazy.id"
  mow "obrazy wersji $1: zgodne z obrazy.id"
}

# Smoke test of the stage after its unit is active: readiness of the account API and of Sync (database
# and Valkey answer), the account key set, liveness of the update server, the running containers on the
# images of the release, and — when the stage has a test account file — the end-to-end check through
# the gateway (infrastruktura/e2e/nexus-staging-smoke.py of the release). Nothing here changes data
# except what the end-to-end check does with its own test account.
#
# NEXUS_ONE_DYM_KONTO: credentials of the test account (default $NEXUS_SECRETS_DIR/nexus-one/<etap>-konto-testowe.env);
# NEXUS_ONE_DYM_KONTO_WYMAGANE=1 makes a missing file an error (default: a warning on both stages);
# NEXUS_ONE_DYM_E2E=0 skips the end-to-end check.
dym_aplikacji() {
  local etap="$1" wskazanie stos ustawienia port_konto port_sync port_update koniec bledy=0
  local konto obrazy projekt usluga obraz oczekiwany_konto oczekiwany_aktualizacje etap_en
  etap_en="$(stage_name "$etap")"
  case "$etap_en" in
    production) wskazanie="$BIEZACA" ;;
    *) wskazanie="$PRZEDSIONEK" ;;
  esac
  stos="$wskazanie/$NEXUS_ONE_STOS"
  # Versions built before the rename carry <przedsionek|produkcja>.env instead of <staging|production>.env.
  ustawienia="$stos/$etap_en.env"
  [ -f "$ustawienia" ] || ustawienia="$stos/$etap.env"
  port_konto="$(sed -n 's/^PORT_KONTO=//p' "$ustawienia" 2>/dev/null | tail -n 1)"
  port_sync="$(sed -n 's/^PORT_SYNC=//p' "$ustawienia" 2>/dev/null | tail -n 1)"
  port_update="$(sed -n 's/^PORT_UPDATE=//p' "$ustawienia" 2>/dev/null | tail -n 1)"
  zle() {
    echo "dym: $*"
    bledy=$((bledy + 1))
  }
  if [ -z "$port_konto" ] || [ -z "$port_sync" ] || [ -z "$port_update" ]; then
    zle "brak PORT_KONTO, PORT_SYNC albo PORT_UPDATE w $ustawienia"
    return 1
  fi
  kod_http() { curl -sS --max-time 10 -o /dev/null -w '%{http_code}' "$1" 2>/dev/null || true; }

  # The stack is up (up --wait) before the unit becomes active, but the API may still be migrating
  # or connecting; wait for readiness up to DYM_LIMIT_S.
  koniec=$((SECONDS + ${DYM_LIMIT_S:-60}))
  while :; do
    if [ "$(kod_http "http://127.0.0.1:$port_konto/health/ready")" = 200 ] &&
      [ "$(kod_http "http://127.0.0.1:$port_sync/health/ready")" = 200 ] &&
      [ "$(kod_http "http://127.0.0.1:$port_update/healthz")" = 200 ]; then break; fi
    if [ "$SECONDS" -ge "$koniec" ]; then break; fi
    sleep 2
  done
  local adres kod
  for adres in "http://127.0.0.1:$port_konto/health/ready" "http://127.0.0.1:$port_sync/health/ready" \
    "http://127.0.0.1:$port_update/healthz"; do
    kod="$(kod_http "$adres")"
    if [ "$kod" = 200 ]; then echo "dym: $adres — 200"; else zle "$adres — ${kod:-brak odpowiedzi} (oczekiwane 200)"; fi
  done
  if curl -sS --max-time 10 "http://127.0.0.1:$port_konto/.well-known/jwks.json" 2>/dev/null |
    jq -e '.keys | length > 0' >/dev/null 2>&1; then
    echo "dym: klucze konta (/.well-known/jwks.json) — są"
  else
    zle "klucze konta http://127.0.0.1:$port_konto/.well-known/jwks.json — brak kluczy albo odpowiedzi"
  fi

  oczekiwany_konto="$(sed -n 's/^NEXUS_ONE_OBRAZ_KONTO=//p' "$stos/obrazy.env" 2>/dev/null)"
  oczekiwany_aktualizacje="$(sed -n 's/^NEXUS_ONE_OBRAZ_AKTUALIZACJE=//p' "$stos/obrazy.env" 2>/dev/null)"
  # The project is nexus-one-<staging|production>; the former Polish name is read too until every stage has migrated.
  obrazy="$(
    for projekt in "nexus-one-$etap_en" "nexus-one-$etap"; do
      docker ps --filter "label=com.docker.compose.project=$projekt" \
        --format '{{.Label "com.docker.compose.service"}} {{.Image}}' 2>/dev/null || true
    done
  )"
  for usluga in account-api account-sync update-server; do
    obraz="$(awk -v u="$usluga" '$1 == u { print $2 }' <<<"$obrazy")"
    case "$usluga" in
      update-server) oczekiwany="$oczekiwany_aktualizacje" ;;
      *) oczekiwany="$oczekiwany_konto" ;;
    esac
    if [ -n "$oczekiwany" ] && [ "$obraz" = "$oczekiwany" ]; then
      echo "dym: kontener $usluga — $obraz"
    else
      zle "kontener $usluga — ${obraz:-nie działa} (oczekiwany ${oczekiwany:-nieznany})"
    fi
  done

  # The test account file carries the stage name staging or production; the former <etap>-konto-testowe.env is a fallback.
  konto="$etap_en-test-account.env"
  konto="${NEXUS_SECRETS_DIR:?ustaw NEXUS_SECRETS_DIR}/nexus-one/$konto"
  [ -e "$konto" ] || konto="${NEXUS_SECRETS_DIR:?ustaw NEXUS_SECRETS_DIR}/nexus-one/$etap-konto-testowe.env"
  konto="${NEXUS_ONE_DYM_KONTO:-$konto}"
  if [ "${NEXUS_ONE_DYM_E2E:-1}" = 0 ]; then
    echo "dym: test przez serwer Caddy pominięty (NEXUS_ONE_DYM_E2E=0)"
  elif [ ! -e "$konto" ]; then
    if [ "${NEXUS_ONE_DYM_KONTO_WYMAGANE:-0}" = 1 ]; then
      zle "brak pliku konta testowego $konto — test przez serwer Caddy niesprawdzony"
    else
      echo "dym: UWAGA — brak pliku konta testowego $konto; test przez serwer Caddy pominięty"
    fi
  else
    local wynik kod_e2e=0
    wynik="$(python3 "$wskazanie/infrastruktura/e2e/nexus-staging-smoke.py" "$konto" 2>&1)" || kod_e2e=$?
    printf '%s\n' "$wynik" | sed 's/^/dym: e2e: /'
    if [ "$kod_e2e" -eq 0 ]; then
      echo "dym: test przez serwer Caddy (nexus-staging-smoke.py) — przeszedł"
    else
      zle "test przez serwer Caddy (nexus-staging-smoke.py) nie przeszedł (kod $kod_e2e)"
    fi
  fi
  [ "$bledy" -eq 0 ]
}

# After prune.sh removed release $1: its image tags go too (an image shared with another tag stays).
po_usunieciu_wersji_aplikacji() {
  local obraz tagi=()
  for obraz in "${NEXUS_ONE_OBRAZY[@]}"; do
    if docker image inspect "$obraz:$1" >/dev/null 2>&1; then tagi+=("$obraz:$1"); fi
  done
  [ ${#tagi[@]} -gt 0 ] || return 0
  docker image rm "${tagi[@]}" >/dev/null
  echo "usunięte obrazy: ${tagi[*]}"
}
