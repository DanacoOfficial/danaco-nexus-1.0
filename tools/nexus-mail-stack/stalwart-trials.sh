#!/usr/bin/env bash
# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           tools/nexus-mail-stack/stalwart-trials.sh
# Responsibility:   Implements stalwart-trials.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
# Próby na API zarządzania Stalwarta etapu bez odczytu klucza API przez wywołującego (decyzja D20).
# stalwart-trials.mjs działa w kontenerze płaszczyzny sterowania etapu z UID i GID pliku klucza
# (/credentials/stalwart_api_key, katalog stalwart-credentials sekretów etapu), sam czyta klucz i go nie wypisuje.
# Konto UID 2000 nie istnieje na hoście, a katalog sekretów etapu ma prawa 0700 root, więc próba działa w
# przestrzeni kontenera (docker exec -u), nie przez sudo -u na hoście. Wymaga dostępu do Dockera.
#
#   stalwart-trials.sh staging schema > schemat.json
#   stalwart-trials.sh staging get x:MtaMilter
#   stalwart-trials.sh staging set x:MtaMilter '{"destroy":["<id>"]}'
#   stalwart-trials.sh staging smtp postmaster@<domena> eicar
#   stalwart-trials.sh staging plan-check < plan.ndjson   stalwart-cli apply --dry-run wobec serwera etapu
set -euo pipefail

etap=${1:-}
case $etap in
staging | production) shift ;;
*)
	echo "użycie: stalwart-trials.sh staging|production schema|get|set|smtp|plan-check ..." >&2
	exit 2
	;;
esac

kontener=nexus-mail-$etap-control-plane-1
konto_klucza=$(docker exec "$kontener" stat -c '%u:%g' /credentials/stalwart_api_key)
if [[ ${1:-} == plan-check ]]; then
	# Kontrola planu z stdin klientem stalwart-cli obrazu serwera etapu, w jednorazowym kontenerze z katalogiem
	# poświadczeń płaszczyzny sterowania (tylko do odczytu) i tym samym kontem pliku klucza.
	obraz=$(docker inspect -f '{{.Config.Image}}' "nexus-mail-$etap-stalwart-1")
	katalog=$(docker inspect -f '{{range .Mounts}}{{if eq .Destination "/credentials"}}{{.Source}}{{end}}{{end}}' "$kontener")
	exec docker run --rm -i --network "nexus-mail-${etap}_internal" -u "$konto_klucza" \
		-v "$katalog:/credentials:ro" -w /tmp -e HOME=/tmp --entrypoint /bin/sh "$obraz" -c \
		'export STALWART_TOKEN="$(cat /credentials/stalwart_api_key)"; exec stalwart-cli --no-color --url http://stalwart:8080 apply --stdin --dry-run'
fi
exec docker exec -i -u "$konto_klucza" -w /app "$kontener" node --input-type=module - "$@" \
	<"$(dirname "$0")/stalwart-trials.mjs"

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
