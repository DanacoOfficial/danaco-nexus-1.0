#!/usr/bin/env bash
# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
# Narzędzie do użycia po wdrożeniu replik (jednostki danaco-nexus-api-replika i danaco-nexus-worker-2 z
# szablonów platformy są zainstalowane i działają); wydania (wypchnij.sh) go nie wołają. Po przestawieniu
# wersji produkcji (dowiązanie `app`) uruchamia ponownie repliki API i procesy po kolei, tak żeby w każdej
# chwili działała co najmniej jedna replika API i jedna instancja procesu roboczego. Przy układzie z jedną
# repliką nadpisz NEXUS_REPLIKI_API i NEXUS_PROCESY_ROBOCZE. Każdy proces z listy musi mieć w jednostce
# ustawiony NEXUS_METRYKI_PORT zgodny z podanym portem (tak robią szablony platformy): po tym porcie
# skrypt poznaje gotowość, a stan wyjściowy odrzuca proces, który metryk nie wystawia.
# Serwer Caddy wyłącza restartowaną replikę z rotacji przez kontrolę /api/ready,
# strumienie zdarzeń klient wznawia na drugiej replice przez Last-Event-ID, a proces roboczy po SIGTERM
# dokańcza przebiegi (NEXUS_WORKER_STOP_GRACE_S) albo oddaje je do kolejki z wznowieniem sesji CLI.
#
#   deploy/wdrozenie-kroczace.sh --sprawdz   # tylko kontrola stanu i plan, bez restartów
#   deploy/wdrozenie-kroczace.sh             # restart po kolei
#
# Przerywa przy pierwszej replice, która po restarcie nie osiągnie gotowości: pozostałe zostają na
# poprzednim kodzie do czasu decyzji (powrót do poprzedniej wersji: narzędzie wydań platformy).
#
# Parametry (nieustawione dają układ produkcji z szablonów platformy, platforma/jednostki/szablony):
#   NEXUS_REPLIKI_API        pary jednostka:port replik API [danaco-nexus-api:8930 danaco-nexus-api-replika:8931]
#   NEXUS_PROCESY_ROBOCZE    pary jednostka:port metryk procesów roboczych
#                            [danaco-nexus-worker:8961 danaco-nexus-worker-2:8968]
#   NEXUS_PROCESY_POMOCNICZE pary jednostka:port metryk procesów pomocniczych
#                            [danaco-nexus-media:8962 danaco-nexus-notify:8963 danaco-nexus-cleanup:8964]
#   NEXUS_GOTOWOSC_LIMIT_S   ile sekund czekać na gotowość jednej jednostki [180]
#   NEXUS_GOTOWOSC_PROBY     ile kolejnych poprawnych odpowiedzi uznaje replikę za gotową [3]
#   NEXUS_SYSTEMCTL          polecenie restartu jednostek [sudo -n systemctl]
set -euo pipefail

REPLIKI_API="${NEXUS_REPLIKI_API:-danaco-nexus-api:8930 danaco-nexus-api-replika:8931}"
PROCESY_ROBOCZE="${NEXUS_PROCESY_ROBOCZE:-danaco-nexus-worker:8961 danaco-nexus-worker-2:8968}"
PROCESY_POMOCNICZE="${NEXUS_PROCESY_POMOCNICZE:-danaco-nexus-media:8962 danaco-nexus-notify:8963 danaco-nexus-cleanup:8964}"
LIMIT_S="${NEXUS_GOTOWOSC_LIMIT_S:-180}"
PROBY="${NEXUS_GOTOWOSC_PROBY:-3}"
read -ra SYSTEMCTL <<<"${NEXUS_SYSTEMCTL:-sudo -n systemctl}"
TYLKO_SPRAWDZ=0

case "${1:-}" in
    --sprawdz) TYLKO_SPRAWDZ=1 ;;
    "") ;;
    *)
        echo "Użycie: $0 [--sprawdz]" >&2
        exit 2
        ;;
esac

powiedz() { printf '%s %s\n' "$(date -u +%H:%M:%S)" "$*"; }

# Replika API jest gotowa, gdy /api/ready (PostgreSQL i Valkey) odpowiada 200.
replika_gotowa() {
    curl --silent --fail --max-time 3 --output /dev/null "http://127.0.0.1:$1/api/ready"
}

# Proces bez HTTP API jest gotowy, gdy jednostka działa i wystawia /metrics na swoim porcie.
proces_gotowy() {
    "${SYSTEMCTL[@]}" is-active --quiet "$1" \
        && curl --silent --fail --max-time 3 --output /dev/null "http://127.0.0.1:$2/metrics"
}

# czekaj_na <opis> <polecenie...>: kolejne $PROBY poprawnych odpowiedzi w ciągu $LIMIT_S sekund.
czekaj_na() {
    local opis="$1" kolejne=0 uplynelo=0
    shift
    while [ "$uplynelo" -lt "$LIMIT_S" ]; do
        if "$@"; then
            kolejne=$((kolejne + 1))
            [ "$kolejne" -ge "$PROBY" ] && return 0
        else
            kolejne=0
        fi
        sleep 2
        uplynelo=$((uplynelo + 2))
    done
    echo "Brak gotowości: $opis po ${LIMIT_S} s." >&2
    return 1
}

# Wszystkie repliki muszą być gotowe przed startem: restart jedynej zdrowej repliki przerwałby obsługę.
sprawdz_stan_wyjsciowy() {
    local para port
    for para in $REPLIKI_API; do
        port="${para##*:}"
        if ! replika_gotowa "$port"; then
            echo "Replika ${para%%:*} (port $port) nie jest gotowa — wdrożenie kroczące nie startuje." >&2
            return 1
        fi
        powiedz "gotowa: ${para%%:*} (port $port)"
    done
    for para in $PROCESY_ROBOCZE $PROCESY_POMOCNICZE; do
        port="${para##*:}"
        if ! proces_gotowy "${para%%:*}" "$port"; then
            echo "Proces ${para%%:*} nie działa albo nie wystawia metryk na porcie $port (Environment=NEXUS_METRYKI_PORT=$port w jednostce) — wdrożenie kroczące nie startuje." >&2
            return 1
        fi
        powiedz "działa: ${para%%:*} (metryki, port $port)"
    done
}

restartuj_repliki_api() {
    local para jednostka port
    for para in $REPLIKI_API; do
        jednostka="${para%%:*}"
        port="${para##*:}"
        powiedz "restart repliki API $jednostka"
        "${SYSTEMCTL[@]}" restart "$jednostka"
        czekaj_na "replika $jednostka (port $port)" replika_gotowa "$port"
        powiedz "replika $jednostka gotowa"
    done
}

restartuj_procesy() {
    local para jednostka port
    for para in "$@"; do
        jednostka="${para%%:*}"
        port="${para##*:}"
        powiedz "restart procesu $jednostka"
        "${SYSTEMCTL[@]}" restart "$jednostka"
        czekaj_na "proces $jednostka (metryki, port $port)" proces_gotowy "$jednostka" "$port"
        powiedz "proces $jednostka gotowy"
    done
}

sprawdz_stan_wyjsciowy
if [ "$TYLKO_SPRAWDZ" -eq 1 ]; then
    powiedz "plan: repliki API [$REPLIKI_API], procesy robocze [$PROCESY_ROBOCZE], pomocnicze [$PROCESY_POMOCNICZE]"
    exit 0
fi

restartuj_repliki_api
read -ra ROBOCZE <<<"$PROCESY_ROBOCZE"
restartuj_procesy "${ROBOCZE[@]}"
read -ra POMOCNICZE <<<"$PROCESY_POMOCNICZE"
restartuj_procesy "${POMOCNICZE[@]}"
powiedz "wdrożenie kroczące zakończone"
