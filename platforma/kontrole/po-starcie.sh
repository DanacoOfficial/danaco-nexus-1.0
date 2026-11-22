#!/usr/bin/env bash
# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
# Sprawdzenie serwera po zimnym starcie albo restarcie usług: montowanie /danaco-nexus, cel
# danaco-nexus.target i jego usługi, serwer Caddy, poczta z certyfikatem, chmura, aplikacja i przedsionek.
# Tylko odczyt. Jako root (kontrola certyfikatu poczty czyta magazyn Caddy):
#
#   sudo platforma/kontrole/po-starcie.sh               jeden przebieg, kod 0 = wszystko działa
#   sudo platforma/kontrole/po-starcie.sh --czekaj 900  powtarza co 10 s do skutku (najwyżej 900 s) i podaje
#                                                  czas od rozruchu jądra — „czas powrotu” do protokołu
#
# Lista i procedura próby: platforma/kontrole/ZIMNY-START.md.
set -uo pipefail
export PATH=/usr/sbin:/usr/bin:/sbin:/bin

CZEKAJ=0
case "${1:-}" in
	"") ;;
	--czekaj) CZEKAJ=${2:?podaj liczbę sekund} ;;
	*)
		echo "Użycie: po-starcie.sh [--czekaj SEKUNDY]" >&2
		exit 2
		;;
esac
API=${NEXUS_PO_STARCIE_API:-http://127.0.0.1:8930/api/health}
PRZEDSIONEK=${NEXUS_PO_STARCIE_PRZEDSIONEK:-http://127.0.0.1:8950/api/health}
CHMURA=${NEXUS_PO_STARCIE_CHMURA:-http://127.0.0.1:8940/status.php}
CHMURA_PRZEDSIONKA=${NEXUS_PO_STARCIE_CHMURA_PRZEDSIONKA:-http://127.0.0.1:8945/status.php}
CADDY=${NEXUS_PO_STARCIE_CADDY:-https://app.danaco-nexus.pl/api/health}
CEL=danaco-nexus.target
DODATKOWE="danaco-caddy.service danaco-mail-server.service danaco-mail-cert.path"

bledy=()
blad() { bledy+=("$*"); }
aktywna() { systemctl is-active --quiet "$1" || blad "$1: $(systemctl is-active "$1" 2>&1)"; }
http_ok() { curl -fsS -m 10 -o /dev/null "$2" 2>/dev/null || blad "$1: brak odpowiedzi 2xx z $2"; }

przebieg() {
	bledy=()
	findmnt -n /danaco-nexus >/dev/null || blad "/danaco-nexus niezamontowany"
	aktywna "$CEL"
	for jednostka in $(systemctl show -p Wants --value "$CEL") $DODATKOWE; do
		aktywna "$jednostka"
	done
	# Timery kontroli cyklicznej i poczty są obowiązkowe: brak jednostki to brak alarmów o awariach
	# (doctor --cykliczny), odnowienia certyfikatu poczty i sprzątania jej dzienników, a nie stan dopuszczalny.
	for timer in danaco-nexus-monitor.timer danaco-nexus-alerts.timer danaco-nexus-home-check.timer danaco-mail-cert.timer danaco-mail-logs-cleanup.timer; do
		aktywna "$timer"
	done
	local nieudane
	nieudane=$(systemctl --failed --no-legend --plain 2>/dev/null | grep -o '^danaco[^ ]*' | tr '\n' ' ')
	[[ -z $nieudane ]] || blad "jednostki w stanie failed: $nieudane"
	http_ok "API" "$API"
	if systemctl is-enabled --quiet danaco-nexus-staging.service 2>/dev/null; then
		http_ok "przedsionek" "$PRZEDSIONEK"
	fi
	curl -fsS -m 10 "$CHMURA" 2>/dev/null | grep -q '"installed":true' || blad "chmura: $CHMURA bez \"installed\":true"
	if systemctl is-enabled --quiet danaco-nexus-cloud-staging.service 2>/dev/null; then
		curl -fsS -m 10 "$CHMURA_PRZEDSIONKA" 2>/dev/null | grep -q '"installed":true' ||
			blad "chmura przedsionka: $CHMURA_PRZEDSIONKA bez \"installed\":true"
	fi
	http_ok "serwer Caddy" "$CADDY"
	if [[ -x /usr/local/sbin/danaco-mail-cert ]]; then
		local kod=0
		/usr/local/sbin/danaco-mail-cert --check >/dev/null 2>&1 || kod=$?
		case $kod in
			0) ;;
			2) blad "poczta: zainstalowany danaco-mail-cert nie zna --check (deploy/poczta/instaluj.sh)" ;;
			*) blad "poczta: danaco-mail-cert --check (porty 25/465/587/993 albo termin certyfikatu)" ;;
		esac
	fi
}

od_rozruchu() {
	local sekundy _
	read -r sekundy _ </proc/uptime
	echo "${sekundy%.*}"
}

poczatek=$(date +%s)
while :; do
	przebieg
	if ((${#bledy[@]} == 0)); then
		echo "po-starcie: wszystko działa — $(od_rozruchu) s od rozruchu jądra ($(uptime -s)), sprawdzanie $(($(date +%s) - poczatek)) s"
		exit 0
	fi
	if (($(date +%s) - poczatek >= CZEKAJ)); then
		echo "po-starcie: ${#bledy[@]} problem(y) po $(($(date +%s) - poczatek)) s ($(od_rozruchu) s od rozruchu):" >&2
		printf '  - %s\n' "${bledy[@]}" >&2
		exit 1
	fi
	sleep 10
done
