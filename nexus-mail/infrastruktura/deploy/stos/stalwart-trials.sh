#!/usr/bin/env bash
# Danaco Agent [danaco-agent-5-0] · Danaco Code CLI by Danaco Official
# Próby na API zarządzania Stalwarta etapu bez odczytu klucza API przez wywołującego (decyzja D20).
# stalwart-trials.mjs działa w kontenerze płaszczyzny sterowania etapu z UID i GID pliku klucza
# (/credentials/stalwart_api_key, katalog stalwart-credentials sekretów etapu), sam czyta klucz i go nie wypisuje.
# Konto UID 2000 nie istnieje na hoście, a katalog sekretów etapu ma prawa 0700 root, więc próba działa w
# przestrzeni kontenera (docker exec -u), nie przez sudo -u na hoście. Wymaga dostępu do Dockera.
#
#   stalwart-trials.sh staging schema > schemat.json
#   stalwart-trials.sh staging get MtaMilter
#   stalwart-trials.sh staging set MtaMilter '{"destroy":["<id>"]}'
#   stalwart-trials.sh staging smtp postmaster@<domena> eicar
set -euo pipefail

etap=${1:-}
case $etap in
staging | production) shift ;;
*)
	echo "użycie: stalwart-trials.sh staging|production schema|get|set|smtp ..." >&2
	exit 2
	;;
esac

kontener=nexus-mail-$etap-control-plane-1
konto_klucza=$(docker exec "$kontener" stat -c '%u:%g' /credentials/stalwart_api_key)
exec docker exec -i -u "$konto_klucza" -w /app "$kontener" node --input-type=module - "$@" \
	<"$(dirname "$0")/stalwart-trials.mjs"
