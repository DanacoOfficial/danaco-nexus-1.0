# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
# shellcheck shell=bash disable=SC2153,SC2034
# Release hooks of Nexus Mail (webmail, settings, admin portal, control plane, admin API) for the shared
# release scripts of the main repository (repozytorium/wydania, configuration deploy/server-release/nexus-mail.conf, hook
# contract in wydania/README.md). Release layout and stage installation: infrastruktura/deploy/stos/README.md.
#
# The file only defines functions: build.sh loads it from the build tree, promote.sh, rollback.sh, smoke-test.sh
# and prune.sh from the release they act on. Variables and functions of the shared scripts:
# KORZEN_KODU, KATALOG_APLIKACJI, WERSJE, BIEZACA, PRZEDSIONEK, ZNACZNIK, DOCELOWY, DZIENNIK, BEZ_KONTROLI,
# SPRZATANIE, TYMCZASOWE, ETAP, DZIENNIK_PROMOCJI, powiedz, mow.
#
# A release is the images tagged with the release name (nexus-mail/<service>:<znacznik>) plus
# wersje/<znacznik> with the Compose files, the stage settings, obrazy.env (image references for Compose)
# and obrazy.id (image IDs at build time).

NEXUS_MAIL_STOS=infrastruktura/deploy/stos
NEXUS_MAIL_OBRAZY=(control-plane admin-api web account-center admin stalwart-init assistant)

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
# Workspaces of the deployed services: lint, types and unit tests run in each.
NEXUS_MAIL_SKLADNIKI=(aplikacja serwer administracja asystent)

# Programs of the gate and of the image build. The full gate never skips a step for a missing program.
sprawdz_parametry_aplikacji() {
  local brak=() program
  local potrzebne=(docker git)
  if [ "$BEZ_KONTROLI" != --bez-kontroli ]; then
    potrzebne+=(pnpm node shellcheck shfmt)
    if [ -z "${NEXUS_MAIL_BEZ_SKANOW:-}" ]; then potrzebne+=(gitleaks osv-scanner trivy); fi
  fi
  for program in "${potrzebne[@]}"; do
    command -v "$program" >/dev/null 2>&1 || brak+=("$program")
  done
  if [ ${#brak[@]} -gt 0 ]; then
    echo "Brak programów potrzebnych do budowy Nexus Mail: ${brak[*]}" >&2
    exit 2
  fi
  if ! docker info >/dev/null 2>&1; then
    echo "Brak dostępu do Dockera (konto budujące w grupie docker) — obrazów wersji nie zbuduję" >&2
    exit 2
  fi
}

# Gate: dependencies from the committed lockfiles, lint, types and unit tests with the coverage threshold
# (95% of lines and branches, vitest.config.ts of each workspace) of the deployed workspaces, the deployment
# scripts, the static checks of the infrastructure (make check) and the Compose model of both stages. The
# integration tests of the mail server run against the local development stack unless
# NEXUS_MAIL_BEZ_INTEGRACYJNYCH is set.
zbuduj_aplikacji() {
  if [ "$BEZ_KONTROLI" = --bez-kontroli ]; then return 0; fi
  local skladnik
  # The @swc/core addon (vitest of the NestJS workspaces) unpacks itself into a cache whose parents
  # nobody else may write to; $NEXUS_HOST_CACHE_DIR is group-writable, so the cache goes to the runtime directory.
  export SWC_NATIVE_BINDING_CACHE="${SWC_NATIVE_BINDING_CACHE:-${XDG_RUNTIME_DIR:-/run/user/$(id -u)}/swc-native}"
  for skladnik in "${NEXUS_MAIL_SKLADNIKI[@]}"; do
    powiedz "--- $skladnik: zależności (pnpm install --frozen-lockfile) ---"
    pnpm -C "$skladnik" install --frozen-lockfile >>"$DZIENNIK" 2>&1
    powiedz "--- $skladnik: budowa pakietów, lint, typy, testy ---"
    {
      pnpm -C "$skladnik" -r --filter './packages/*' run build
      pnpm -C "$skladnik" lint
      pnpm -C "$skladnik" typecheck
      pnpm -C "$skladnik" test:cov
    } >>"$DZIENNIK" 2>&1
  done

  if [ -z "${NEXUS_MAIL_BEZ_SKANOW:-}" ]; then skan_zrodel_aplikacji; fi

  powiedz "--- skrypty wdrożenia (shellcheck, shfmt) ---"
  find infrastruktura/deploy -name '*.sh' -print0 | xargs -0 -r shellcheck -x >>"$DZIENNIK" 2>&1
  find infrastruktura/deploy -name '*.sh' -print0 | xargs -0 -r shfmt -i 2 -ci -d >>"$DZIENNIK" 2>&1

  powiedz "--- infrastruktura (make check: modele Compose, shellcheck, konfiguracja Prometheusa) ---"
  make -C infrastruktura check >>"$DZIENNIK" 2>&1

  powiedz "--- stos Compose obu etapów (docker compose config) ---"
  sprawdz_stos_compose >>"$DZIENNIK" 2>&1

  if [ -z "${NEXUS_MAIL_BEZ_INTEGRACYJNYCH:-}" ]; then
    powiedz "--- testy integracyjne serwera na stosie lokalnym (dev-stack.sh) ---"
    # The stack is stopped whatever the result, so a failed gate leaves no listeners behind.
    serwer/scripts/dev-stack.sh up >>"$DZIENNIK" 2>&1
    local wynik=0
    pnpm -C serwer test:integration >>"$DZIENNIK" 2>&1 || wynik=$?
    serwer/scripts/dev-stack.sh down >>"$DZIENNIK" 2>&1 || true
    [ "$wynik" -eq 0 ] || return "$wynik"
  fi

  RODZAJ_KONTROLI=pelna
}

# Security scans of the sources (ADR-0095): secrets in the tree and its history, known vulnerabilities of the
# locked dependencies and of the deployment files. Findings that were judged and accepted are written down
# with a reason: .gitleaksignore (fingerprints), osv-scanner.toml (identifier, expiry date) and
# .trivyignore, all in infrastruktura/deploy/wydania. Any other finding stops the release.
# The scans are prepared code: NEXUS_MAIL_BEZ_SKANOW=1 skips them (also the image scan below), and no stage of the
# realisation plan runs them; the decision to run them belongs to the closing stage of the release.
skan_zrodel_aplikacji() {
  local skladnik ustawienia=infrastruktura/deploy/wydania
  powiedz "--- sekrety w drzewie i historii (gitleaks) ---"
  gitleaks git . --no-banner --redact --exit-code 1 --gitleaks-ignore-path "$ustawienia/.gitleaksignore" \
    >>"$DZIENNIK" 2>&1
  powiedz "--- znane podatności zależności (osv-scanner) ---"
  for skladnik in "${NEXUS_MAIL_SKLADNIKI[@]}"; do
    osv-scanner scan source --config "$ustawienia/osv-scanner.toml" -L "$skladnik/pnpm-lock.yaml" \
      >>"$DZIENNIK" 2>&1
  done
  powiedz "--- konfiguracja wdrożenia i zależności (trivy fs) ---"
  trivy fs -q --scanners vuln,misconfig,secret --severity HIGH,CRITICAL --ignore-unfixed --exit-code 1 \
    --ignorefile "$ustawienia/.trivyignore" --skip-dirs '**/node_modules' --skip-dirs aplikacja/apps/nexus-mail-desktop/src-tauri \
    . >>"$DZIENNIK" 2>&1
}

# The images of the release: no fixable HIGH or CRITICAL vulnerability of their packages (an unfixed one has
# no remedy to wait for; the full list stays in the log of the build).
skan_obrazow_aplikacji() {
  local obraz
  for obraz in "${NEXUS_MAIL_OBRAZY[@]}"; do
    powiedz "--- trivy: obraz nexus-mail/$obraz:$ZNACZNIK ---"
    trivy image -q --scanners vuln --severity HIGH,CRITICAL --ignore-unfixed --exit-code 1 \
      --ignorefile infrastruktura/deploy/wydania/.trivyignore "nexus-mail/$obraz:$ZNACZNIK" >>"$DZIENNIK" 2>&1
  done
}

# Compose of each stage with placeholder secrets and image references must resolve: a missing variable
# or a broken file stops the build, not the promotion.
sprawdz_stos_compose() {
  local etap_en robocze nakladka nazwa
  local -a asystent
  robocze="$(mktemp -d)"
  TYMCZASOWE+=("$robocze")
  mkdir -p "$robocze/sekrety"
  for nazwa in postgres_password home_app_key mail_token_signing_key control_plane_database_url \
    control_plane_service_token stalwart_admin_password stalwart_system_password webhook_secret \
    admin_database_url web_session_key center_session_key admin_session_key booking_service_token home_service_token home_event_secret valkey_password \
    web_valkey_url center_valkey_url admin_valkey_url; do
    printf 'x' >"$robocze/sekrety/$nazwa"
  done
  for nazwa in "${NEXUS_MAIL_OBRAZY[@]}"; do
    printf 'NEXUS_MAIL_OBRAZ_%s=nexus-mail/%s:proba\n' "$(zmienna_obrazu "$nazwa")" "$nazwa"
  done >"$robocze/obrazy.env"
  for etap_en in staging production; do
    nakladka=compose.host-mail.yaml
    asystent=(-f infrastruktura/compose/compose.host-assistant.yaml -f infrastruktura/compose/compose.host-mail-assistant.yaml)
    if [ "$etap_en" != production ]; then
      nakladka=compose.host-staging.yaml
      asystent=(-f infrastruktura/compose/compose.host-assistant.yaml)
    fi
    sed "s#^SECRETS_DIR=.*#SECRETS_DIR=$robocze/sekrety#" "$NEXUS_MAIL_STOS/$etap_en.env" >"$robocze/$etap_en.env"
    docker compose -p "nexus-mail-$etap_en" -f infrastruktura/compose/compose.yaml \
      -f infrastruktura/compose/compose.host.yaml -f "infrastruktura/compose/$nakladka" \
      --env-file "$robocze/$etap_en.env" --env-file "$robocze/obrazy.env" config --quiet
    # The assistant overlays join a stage whose settings name the Nexus API (stack.sh).
    NEXUS_API_URL=https://nexus.example docker compose -p "nexus-mail-$etap_en" -f infrastruktura/compose/compose.yaml \
      -f infrastruktura/compose/compose.host.yaml -f "infrastruktura/compose/$nakladka" "${asystent[@]}" \
      --env-file "$robocze/$etap_en.env" --env-file "$robocze/obrazy.env" config --quiet
  done
}

# NEXUS_MAIL_OBRAZ_<NAME> for an image name (control-plane → CONTROL_PLANE).
zmienna_obrazu() {
  printf '%s' "$1" | tr '[:lower:]-' '[:upper:]_'
}

# Release contents in $1: the Compose files and stage settings, the hooks, and the images built from the
# build tree and tagged with the release name. obrazy.id records the image IDs: a tag moved later to other
# images stops the promotion (kontrole_etapu_aplikacji).
artefakt_aplikacji() {
  local wersja="$1" commit obraz
  commit="$(git rev-parse HEAD 2>/dev/null || echo brak)"
  git archive --format=tar HEAD infrastruktura/compose infrastruktura/scripts/maintenance.sh "$NEXUS_MAIL_STOS" \
    infrastruktura/deploy/wydania | tar -xf - -C "$wersja"

  # Tags of an unfinished release are removed with it (the release directory appears only at the end).
  local tagi=("${NEXUS_MAIL_OBRAZY[@]/#/nexus-mail/}")
  tagi=("${tagi[@]/%/:$ZNACZNIK}")
  SPRZATANIE+=("[ -d '$DOCELOWY' ] || docker image rm ${tagi[*]} >/dev/null 2>&1")

  for obraz in "${NEXUS_MAIL_OBRAZY[@]}"; do
    powiedz "--- obraz nexus-mail/$obraz:$ZNACZNIK ---"
    buduj_obraz "$obraz" "nexus-mail/$obraz:$ZNACZNIK" "$commit" >>"$DZIENNIK" 2>&1
  done

  for obraz in "${NEXUS_MAIL_OBRAZY[@]}"; do
    printf 'NEXUS_MAIL_OBRAZ_%s=nexus-mail/%s:%s\n' "$(zmienna_obrazu "$obraz")" "$obraz" "$ZNACZNIK"
  done >"$wersja/$NEXUS_MAIL_STOS/obrazy.env"
  for obraz in "${NEXUS_MAIL_OBRAZY[@]}"; do
    printf 'nexus-mail/%s:%s %s\n' "$obraz" "$ZNACZNIK" \
      "$(docker image inspect --format '{{.Id}}' "nexus-mail/$obraz:$ZNACZNIK")"
  done >"$wersja/$NEXUS_MAIL_STOS/obrazy.id"
  powiedz "obrazy wersji: $(cut -d' ' -f1 "$wersja/$NEXUS_MAIL_STOS/obrazy.id" | paste -sd' ' -)"
  if [ "$BEZ_KONTROLI" != --bez-kontroli ] && [ -z "${NEXUS_MAIL_BEZ_SKANOW:-}" ]; then skan_obrazow_aplikacji; fi

  # The images of this release run once as an isolated Compose project (no published ports) until every
  # service is healthy; NEXUS_MAIL_BEZ_DYMU_COMPOSE skips the step.
  if [ "$BEZ_KONTROLI" != --bez-kontroli ] && [ -z "${NEXUS_MAIL_BEZ_DYMU_COMPOSE:-}" ]; then
    powiedz "--- test dymny Compose na obrazach wersji (scripts/smoke.sh) ---"
    (cd infrastruktura && REGISTRY=nexus-mail TAG="$ZNACZNIK" scripts/smoke.sh) >>"$DZIENNIK" 2>&1
  fi
}

buduj_obraz() {
  local nazwa="$1" tag="$2" commit="$3"
  local etykiety=(--label "pl.danaco.nexus-mail.wydanie=$ZNACZNIK" --label "pl.danaco.nexus-mail.commit=$commit")
  case "$nazwa" in
    control-plane) DOCKER_BUILDKIT=0 docker build "${etykiety[@]}" -t "$tag" serwer ;;
    stalwart-init) DOCKER_BUILDKIT=0 docker build "${etykiety[@]}" -t "$tag" -f serwer/docker/stalwart-init/Dockerfile serwer ;;
    admin-api) DOCKER_BUILDKIT=0 docker build "${etykiety[@]}" -t "$tag" administracja ;;
    assistant) DOCKER_BUILDKIT=0 docker build "${etykiety[@]}" -t "$tag" asystent ;;
    *) DOCKER_BUILDKIT=0 docker build "${etykiety[@]}" --build-arg "APP=$nazwa" -t "$tag" aplikacja ;;
  esac
}

# Before release $1 goes to $ETAP: the stage's secrets exist and are not readable by others, the unit is
# installed, and the images still are the ones the release was built with.
kontrole_etapu_aplikacji() {
  local wersja="$WERSJE/$1" sekrety ustawienia prawa obraz oczekiwany obecny nazwa
  # Versions built before the rename carry <przedsionek|produkcja>.env instead of <staging|production>.env.
  ustawienia="$wersja/$NEXUS_MAIL_STOS/$(stage_name).env"
  [ -f "$ustawienia" ] || ustawienia="$wersja/$NEXUS_MAIL_STOS/$ETAP.env"
  sekrety="$(sed -n 's/^SECRETS_DIR=//p' "$ustawienia")"
  for nazwa in postgres_password home_app_key mail_token_signing_key control_plane_database_url \
    control_plane_service_token webhook_secret admin_database_url web_session_key center_session_key \
    admin_session_key booking_service_token home_service_token home_event_secret valkey_password web_valkey_url center_valkey_url admin_valkey_url; do
    if [ ! -s "$sekrety/$nazwa" ]; then
      mow "ODMOWA: brak sekretu $sekrety/$nazwa (instalacja etapu: $wersja/$NEXUS_MAIL_STOS/README.md)"
      exit 1
    fi
  done
  prawa="$(stat -c '%a' "$sekrety")"
  if [ "${prawa: -1}" != 0 ]; then
    mow "ODMOWA: $sekrety ma prawa $prawa — inni nie mogą do niego wejść (0700)"
    exit 1
  fi
  if [ -z "$(systemctl list-unit-files --no-legend "danaco-nexus-mail@.service" 2>/dev/null)" ]; then
    mow "ODMOWA: nie ma jednostki danaco-nexus-mail@.service (instalacja etapu: $wersja/$NEXUS_MAIL_STOS/README.md)"
    exit 1
  fi
  if [ ! -f "$wersja/$NEXUS_MAIL_STOS/obrazy.id" ] || [ ! -f "$wersja/$NEXUS_MAIL_STOS/obrazy.env" ]; then
    mow "ODMOWA: wersja $1 nie ma obrazy.env i obrazy.id — zbuduj ją ponownie"
    exit 1
  fi
  while read -r obraz oczekiwany; do
    obecny="$(docker image inspect --format '{{.Id}}' "$obraz" 2>/dev/null || true)"
    if [ "$obecny" != "$oczekiwany" ]; then
      mow "ODMOWA: obraz $obraz wersji $1 to ${obecny:-brak obrazu}, a przy budowie był $oczekiwany — zbuduj wersję ponownie"
      exit 1
    fi
  done <"$wersja/$NEXUS_MAIL_STOS/obrazy.id"
  mow "obrazy wersji $1: zgodne z obrazy.id"
}

# Smoke test of the stage after its unit is active: readiness of the control plane (database) and of the
# admin API, the sign-in pages of the webmail, the settings and the admin portal, the mail-token issuer
# the mail server reads, and the running containers on the images of the release. Changes no data.
dym_aplikacji() {
  local etap="$1" wskazanie stos ustawienia koniec bledy=0 port adres kod obrazy projekt usluga obraz oczekiwany etap_en
  etap_en="$(stage_name "$etap")"
  case "$etap_en" in
    production) wskazanie="$BIEZACA" ;;
    *) wskazanie="$PRZEDSIONEK" ;;
  esac
  stos="$wskazanie/$NEXUS_MAIL_STOS"
  # Versions built before the rename carry <przedsionek|produkcja>.env instead of <staging|production>.env.
  ustawienia="$stos/$etap_en.env"
  [ -f "$ustawienia" ] || ustawienia="$stos/$etap.env"
  port() { sed -n "s/^$1=//p" "$ustawienia" 2>/dev/null | tail -n 1; }
  zle() {
    echo "dym: $*"
    bledy=$((bledy + 1))
  }
  kod_http() { curl -sS --max-time 10 -o /dev/null -w '%{http_code}' "$1" 2>/dev/null || true; }
  local adresy=(
    "http://127.0.0.1:$(port PORT_CONTROL_PLANE)/health/ready"
    "http://127.0.0.1:$(port PORT_CONTROL_PLANE)/mail-tokens/.well-known/openid-configuration"
    "http://127.0.0.1:$(port PORT_ADMIN_API)/health"
    "http://127.0.0.1:$(port PORT_WEB)/signed-out"
    "http://127.0.0.1:$(port PORT_SETTINGS)/ustawienia/signed-out"
    "http://127.0.0.1:$(port PORT_ADMIN)/admin/signed-out"
  )
  # The assistant runs in the stages whose settings name the Nexus API (stack.sh); its health route needs no token.
  if [ -n "$(port NEXUS_API_URL)" ]; then adresy+=("http://127.0.0.1:$(port PORT_ASSISTANT)/health"); fi
  koniec=$((SECONDS + ${DYM_LIMIT_S:-120}))
  while :; do
    bledy=0
    for adres in "${adresy[@]}"; do [ "$(kod_http "$adres")" = 200 ] || bledy=$((bledy + 1)); done
    if [ "$bledy" -eq 0 ] || [ "$SECONDS" -ge "$koniec" ]; then break; fi
    sleep 2
  done
  bledy=0
  for adres in "${adresy[@]}"; do
    kod="$(kod_http "$adres")"
    if [ "$kod" = 200 ]; then echo "dym: $adres — 200"; else zle "$adres — ${kod:-brak odpowiedzi} (oczekiwane 200)"; fi
  done

  # The project is nexus-mail-<staging|production>; the former Polish name is read too until every stage has migrated.
  obrazy="$(
    for projekt in "nexus-mail-$etap_en" "nexus-mail-$etap"; do
      docker ps --filter "label=com.docker.compose.project=$projekt" \
        --format '{{.Label "com.docker.compose.service"}} {{.Image}}' 2>/dev/null || true
    done
  )"
  local uslugi=(control-plane admin-api web account-center admin)
  # The assistant runs in the stages whose settings name the Nexus API (stack.sh).
  if [ -n "$(port NEXUS_API_URL)" ]; then uslugi+=(assistant); fi
  for usluga in "${uslugi[@]}"; do
    obraz="$(awk -v u="$usluga" '$1 == u { print $2 }' <<<"$obrazy")"
    oczekiwany="$(sed -n "s/^NEXUS_MAIL_OBRAZ_$(zmienna_obrazu "$usluga")=//p" "$stos/obrazy.env" 2>/dev/null)"
    if [ -n "$oczekiwany" ] && [ "$obraz" = "$oczekiwany" ]; then
      echo "dym: kontener $usluga — $obraz"
    else
      zle "kontener $usluga — ${obraz:-nie działa} (oczekiwany ${oczekiwany:-nieznany})"
    fi
  done
  if [ "$etap_en" = production ]; then
    local scenariusz wynik_scenariusza=0
    scenariusz="$(python3 "$wskazanie/infrastruktura/deploy/wydania/scenariusz_poczty.py" --dym 2>&1)" || wynik_scenariusza=$?
    printf 'dym: %s\n' "${scenariusz//$'\n'/$'\n'dym: }"
    [ "$wynik_scenariusza" -eq 0 ] || zle "scenariusz poczty (porty, przekaźnik, klienci Home) zakończył się kodem $wynik_scenariusza"
  fi
  [ "$bledy" -eq 0 ]
}

# After prune.sh removed release $1: its image tags go too (an image shared with another tag stays).
po_usunieciu_wersji_aplikacji() {
  local obraz tagi=()
  for obraz in "${NEXUS_MAIL_OBRAZY[@]}"; do
    if docker image inspect "nexus-mail/$obraz:$1" >/dev/null 2>&1; then tagi+=("nexus-mail/$obraz:$1"); fi
  done
  [ ${#tagi[@]} -gt 0 ] || return 0
  docker image rm "${tagi[@]}" >/dev/null
  echo "usunięte obrazy: ${tagi[*]}"
}
