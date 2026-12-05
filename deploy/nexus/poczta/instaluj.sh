#!/usr/bin/env bash
# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
# Instalacja serwera poczty Stalwart na ns341156.
# Uruchamia koordynator na nowym serwerze, jako root, z katalogu repozytorium:
#
#   sudo deploy/poczta/instaluj.sh --sprawdz   plan działań, niczego nie zmienia
#   sudo deploy/poczta/instaluj.sh             instalacja (powtarzalna: zmienia tylko różnice)
#   sudo deploy/poczta/instaluj.sh --caddy     także witryny Caddy poczty (platforma/caddy/mail.caddy)
#
# Kroki:
#  1. Stalwart (serwer) i stalwart-cli w przypiętych wersjach, pobrane z wydań GitHub i sprawdzone
#     sumą SHA-256 zapisaną niżej, do /danaco-nexus/danaco-mail/server/app/<wersja>/ (root, 0755) oraz
#     polecenie /danaco-nexus/danaco-mail/server/app/stalwart-cli. Usługi samego Nexusa leżą poza katalogiem
#     programów (/danaco-nexus/danaco-programs, w piaskownicy agenta i w jej PATH). Dawne polecenie
#     /danaco-nexus/danaco-programs/bin/stalwart-cli (dowiązanie do ../stalwart/…, ../uslugi/stalwart/…
#     albo ../serwery/stalwart/…) skrypt usuwa. Sumy plików wykonywalnych w SHA256SUMS obok.
#     Katalogu programów agenta (/danaco-nexus/danaco-programs/catalog: rejestr i indeks) skrypt nie zmienia —
#     usługi z /danaco-nexus/danaco-services do niego nie należą (decyzja właściciela z 28.09.2026); zastany
#     wpis poczta.json tylko zgłasza. Polecenia stalwart i stalwart-cli i tak są w UKRYTE
#     w programy_serwera.py (W3c pkt 7).
#  2. Konto danaco-nexus-mail-gateway musi istnieć (zakłada przygotowanie serwera). Katalogi /danaco-nexus/danaco-mail/server/{data,logs}
#     (danaco-nexus-mail-gateway, 0700), /danaco-nexus/danaco-mail/server 0710 z ACL group:danaco-programs-users-access:--x
#     (samo przejście do app/; 0700, gdy grupy nie ma), katalogi sekretów /etc/danaco/secrets/danaco-mail/{,tls,passwords}
#     (root, 0711) i app/config.json z magazynem (root, 0644).
#  3. Jednostki danaco-mail-server.service, danaco-mail-cert.path/.service/.timer i danaco-mail-logs-cleanup.
#     service/.timer do /etc/systemd/system/, skrypt /usr/local/sbin/danaco-mail-cert;
#     danaco-mail-cert.path, danaco-mail-cert.timer (raz na dobę kopia i kontrola certyfikatu
#     — zapas dla .path) i danaco-mail-logs-cleanup.timer włączone (ten raz na dobę usuwa dzienniki
#     z /danaco-nexus/danaco-mail/server/logs starsze niż 30 dni — Stalwart dzieli je codziennie, ale starych nie
#     kasuje). Samej poczty skrypt nie uruchamia — robi to deploy/poczta/zastosuj.sh
#     po wczytaniu konfiguracji.
#  4. Pliki statyczne deploy/poczta/www/<katalog>/ → /var/www/<katalog>/ (czyta je Caddy).
#  5. Z --caddy: platforma/caddy/mail.caddy → /etc/caddy/witryny/ i przeładowanie Caddy (przy
#     błędzie przywraca poprzedni plik). Witryny mta-sts. i autoconfig. dostają certyfikat dopiero
#     po rekordach A z W5 — do tego czasu Caddy ponawia próby.
#
# Aktualizacja Stalwarta tylko świadomą decyzją, po lekturze informacji o wydaniu: nowa wersja
# = nowe WERSJA i SHA_SERWERA niżej, ExecStart w danaco-mail-server.service i ponowne uruchomienie.
set -euo pipefail

PROJEKT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
# Konfiguracja Caddy poczty (mail.caddy) leży w platformie repozytorium głównego projektu.
# shellcheck source=deploy/uklad.sh
. "$PROJEKT/deploy/uklad.sh"
PLATFORMA="$(nexus_katalog_platformy)"
TU=$PROJEKT/deploy/poczta
ZNACZNIK="$(date -u +%Y%m%dT%H%M%SZ)"

# Serwer: wydanie https://github.com/stalwartlabs/stalwart/releases/tag/v0.16.24 (27.09.2026).
# Stalwart nie publikuje pliku .sha256 dla serwera; suma to skrót zasobu podany przez GitHub
# (https://api.github.com/repos/stalwartlabs/stalwart/releases/tags/v0.16.24, assets[].digest),
# obok leży podpis sigstore (…tar.gz.sigstore.json).
WERSJA=0.16.24
SHA_SERWERA=51392691d4ab67864e84af5215277dbd4a069ffaf9a0ceb94a07462e22487843
# Klient: osobne repozytorium i numeracja, https://github.com/stalwartlabs/cli/releases/tag/v1.0.12;
# suma z pliku wydania stalwart-cli-x86_64-unknown-linux-gnu.tar.xz.sha256 (i sha256.sum).
WERSJA_CLI=1.0.12
SHA_CLI=e2bb054509aaac311f13ff4f9e09c38c607195de2e9735cf84cfc6ee4776a5a2

PROGRAMY=/danaco-nexus/danaco-programs
STALWART=/danaco-nexus/danaco-mail/server/app
POCZTA=/danaco-nexus/danaco-mail/server
SEKRETY=/etc/danaco/secrets/danaco-mail
KONTO=danaco-nexus-mail-gateway
JEDNOSTKI=/etc/systemd/system
SBIN=/usr/local/sbin
WWW=/var/www
WITRYNY=/etc/caddy/witryny
USLUGA_CADDY=danaco-caddy
CADDY_BIN=/danaco-nexus/danaco-services/caddy/caddy
# Jednostki systemd poczty z tego katalogu (krok 3).
JEDNOSTKI_POCZTY="danaco-mail-server.service danaco-mail-cert.path danaco-mail-cert.service"
JEDNOSTKI_POCZTY+=" danaco-mail-cert.timer"
JEDNOSTKI_POCZTY+=" danaco-mail-logs-cleanup.service danaco-mail-logs-cleanup.timer"
JEDNOSTKI_POCZTY+=" danaco-poczta-sondy.service danaco-poczta-sondy.timer"
JEDNOSTKI_POCZTY+=" danaco-poczta-listy.service danaco-poczta-listy.timer"
PAKIET_SERWERA=
PAKIET_CLI=
DZIENNIK=
SPRAWDZ=0
CADDY=0
ATRAPA=0

pomoc() {
	cat <<EOF
Użycie: sudo deploy/poczta/instaluj.sh [--sprawdz] [--caddy] [opcje]

Instaluje Stalwart $WERSJA i stalwart-cli $WERSJA_CLI, jednostki poczty i pliki witryn poczty.
Opis kroków: nagłówek tego pliku.

Opcje (w nawiasach wartości domyślne):
  --sprawdz               plan działań bez zmian (nie pobiera, nie wymaga root)
  --caddy                 także witryny Caddy poczty i przeładowanie Caddy
  --pakiet-serwera PLIK   archiwum serwera zamiast pobierania (suma i tak sprawdzana)
  --pakiet-cli PLIK       archiwum stalwart-cli zamiast pobierania (suma i tak sprawdzana)
  --programy KATALOG      katalog programów agenta (dawne bin/stalwart-cli) [$PROGRAMY]
  --stalwart KATALOG      katalog Stalwarta (wersje, polecenie) [$STALWART]
  --poczta KATALOG        katalog poczty                       [$POCZTA]
  --konto NAZWA           konto usługi poczty                  [$KONTO]
  --jednostki KATALOG     katalog jednostek systemd            [$JEDNOSTKI]
  --sbin KATALOG          katalog skryptu kopii certyfikatu    [$SBIN]
  --www KATALOG           katalog plików statycznych Caddy     [$WWW]
  --witryny KATALOG       katalog witryn Caddy                 [$WITRYNY]
  --usluga-caddy NAZWA    jednostka Caddy                      [$USLUGA_CADDY]
  --dziennik PLIK         dziennik przebiegu
                          [.tmp/poczta/dzienniki/poczta-instaluj-<czas UTC>.log]
  --atrapa                próba na atrapie: bez root i systemctl
  --pomoc                 ten opis

Kody wyjścia: 0 — gotowe (albo plan wypisany); 1 — błąd; 2 — błędne wywołanie.
EOF
}

blad_uzycia() {
	printf 'instaluj.sh: %s (opis opcji: --pomoc)\n' "$*" >&2
	exit 2
}
blad() {
	printf '\nBŁĄD: %s\n' "$*" >&2
	exit 1
}
krok() { printf '\n-- %s\n' "$*"; }
info() { printf '   %s\n' "$*"; }
# Działanie zmieniające system: w --sprawdz tylko opis.
zrob() {
	local opis=$1
	shift
	if ((SPRAWDZ)); then
		info "ZROBIŁBYM: $opis"
	else
		info "$opis"
		"$@"
	fi
}
systemd() {
	if ((ATRAPA)); then
		info "(atrapa) pomijam: systemctl $*"
	else
		systemctl "$@"
	fi
}

while (($#)); do
	case $1 in
		--sprawdz) SPRAWDZ=1 ;;
		--caddy) CADDY=1 ;;
		--atrapa) ATRAPA=1 ;;
		--pakiet-serwera | --pakiet-cli | --programy | --stalwart | --poczta | --konto | --jednostki | --sbin | --www | --witryny | --usluga-caddy | --dziennik)
			(($# >= 2)) || blad_uzycia "$1 wymaga wartości"
			case $1 in
				--pakiet-serwera) PAKIET_SERWERA=$2 ;;
				--pakiet-cli) PAKIET_CLI=$2 ;;
				--programy) PROGRAMY=$2 ;;
				--stalwart) STALWART=$2 ;;
				--poczta) POCZTA=$2 ;;
				--konto) KONTO=$2 ;;
				--jednostki) JEDNOSTKI=$2 ;;
				--sbin) SBIN=$2 ;;
				--www) WWW=$2 ;;
				--witryny) WITRYNY=$2 ;;
				--usluga-caddy) USLUGA_CADDY=$2 ;;
				--dziennik) DZIENNIK=$2 ;;
			esac
			shift
			;;
		--pomoc | -h | --help)
			pomoc
			exit 0
			;;
		*) blad_uzycia "nieznana opcja $1" ;;
	esac
	shift
done

DZIENNIK=${DZIENNIK:-$PROJEKT/.tmp/poczta/dzienniki/poczta-instaluj-$ZNACZNIK.log}
mkdir -p "$(dirname "$DZIENNIK")"
exec > >(tee -a "$DZIENNIK") 2>&1
echo "instaluj.sh $ZNACZNIK — Stalwart $WERSJA, stalwart-cli $WERSJA_CLI$( ((SPRAWDZ)) && echo ' (--sprawdz)')"
echo "dziennik: $DZIENNIK"

if ((! SPRAWDZ && ! ATRAPA)) && [[ $(id -u) -ne 0 ]]; then
	blad "instalacja wymaga root (sudo); plan bez zmian: --sprawdz"
fi
for plik in $JEDNOSTKI_POCZTY danaco-mail-cert danaco-poczta-sondy zarzadzanie.py config.json; do
	[[ -f $TU/$plik ]] || blad "brak $TU/$plik — uruchom skrypt z repozytorium Nexusa"
done
# Jednostka ma ścieżki na stałe; wersja w ExecStart musi być ta sama co tutaj.
grep -qx "ExecStart=/danaco-nexus/danaco-mail/server/app/$WERSJA/stalwart --config=/danaco-nexus/danaco-mail/server/app/config.json" \
	"$TU/danaco-mail-server.service" ||
	blad "ExecStart w deploy/poczta/danaco-mail-server.service nie wskazuje wersji $WERSJA"

TMP=$(mktemp -d "${TMPDIR:-/tmp}/poczta-instaluj.XXXXXX")
trap 'rm -rf "$TMP"' EXIT

# --- 1. Programy ------------------------------------------------------------------------------
krok "1. Stalwart $WERSJA i stalwart-cli $WERSJA_CLI w $STALWART/$WERSJA"
KAT=$STALWART/$WERSJA
sumy_zgodne() {
	[[ -x $KAT/stalwart && -x $KAT/stalwart-cli && -f $KAT/SHA256SUMS ]] &&
		(cd "$KAT" && sha256sum --quiet -c SHA256SUMS >/dev/null 2>&1)
}
pobierz() { # url plik suma
	local url=$1 cel=$2 suma=$3 zrodlo=$4
	if [[ -n $zrodlo ]]; then
		cp "$zrodlo" "$cel"
	else
		curl -fsSL --proto '=https' --retry 3 -o "$cel" "$url" || blad "nie udało się pobrać $url"
	fi
	echo "$suma  $cel" | sha256sum --quiet -c - || blad "suma SHA-256 $(basename "$url") niezgodna z przypiętą ($suma)"
	info "suma zgodna: $(basename "$url") $suma"
}
if sumy_zgodne && "$KAT/stalwart" --version | grep -qx "$WERSJA" &&
	"$KAT/stalwart-cli" --version | grep -q " $WERSJA_CLI\$"; then
	info "zainstalowane, sumy zgodne z SHA256SUMS: $("$KAT/stalwart" --version), $("$KAT/stalwart-cli" --version)"
elif ((SPRAWDZ)); then
	info "ZROBIŁBYM: pobranie i sprawdzenie sum, instalacja do $KAT (0755 root)"
else
	URL_S=https://github.com/stalwartlabs/stalwart/releases/download/v$WERSJA/stalwart-x86_64-unknown-linux-gnu.tar.gz
	URL_C=https://github.com/stalwartlabs/cli/releases/download/v$WERSJA_CLI/stalwart-cli-x86_64-unknown-linux-gnu.tar.xz
	pobierz "$URL_S" "$TMP/serwer.tar.gz" "$SHA_SERWERA" "$PAKIET_SERWERA"
	pobierz "$URL_C" "$TMP/cli.tar.xz" "$SHA_CLI" "$PAKIET_CLI"
	mkdir "$TMP/s" "$TMP/c"
	tar -xzf "$TMP/serwer.tar.gz" -C "$TMP/s" stalwart
	tar -xJf "$TMP/cli.tar.xz" -C "$TMP/c" --strip-components=1 stalwart-cli-x86_64-unknown-linux-gnu/stalwart-cli
	# Z archiwum plik wychodzi z prawami 0644 (na ns341156 skończyło się kodem 126) — stąd install -m 0755.
	install -d -m 0755 "$STALWART" "$KAT"
	install -m 0755 "$TMP/s/stalwart" "$KAT/stalwart"
	install -m 0755 "$TMP/c/stalwart-cli" "$KAT/stalwart-cli"
	(cd "$KAT" && sha256sum stalwart stalwart-cli >SHA256SUMS && chmod 0644 SHA256SUMS)
	printf 'stalwart %s: %s\nsha256 archiwum %s\nstalwart-cli %s: %s\nsha256 archiwum %s\n' \
		"$WERSJA" "$URL_S" "$SHA_SERWERA" "$WERSJA_CLI" "$URL_C" "$SHA_CLI" >"$KAT/ZRODLO.txt"
	chmod 0644 "$KAT/ZRODLO.txt"
	[[ $("$KAT/stalwart" --version) == "$WERSJA" ]] || blad "$KAT/stalwart --version nie zwraca $WERSJA"
	info "zainstalowane: $("$KAT/stalwart" --version), $("$KAT/stalwart-cli" --version)"
fi
if [[ $(readlink "$STALWART/stalwart-cli" 2>/dev/null) != "$WERSJA/stalwart-cli" ]]; then
	zrob "polecenie $STALWART/stalwart-cli → $WERSJA/stalwart-cli" \
		ln -sfn "$WERSJA/stalwart-cli" "$STALWART/stalwart-cli"
fi
# Polecenie z czasów, gdy Stalwart leżał w katalogu programów (dawniej stalwart/, potem
# uslugi/ i serwery/) — tylko własne dowiązanie skryptu, cudzego pliku nie rusza.
if [[ -L $PROGRAMY/bin/stalwart-cli ]]; then
	case $(readlink "$PROGRAMY/bin/stalwart-cli") in
		../stalwart/* | ../uslugi/stalwart/* | ../serwery/stalwart/*)
			zrob "usunięcie dawnego polecenia $PROGRAMY/bin/stalwart-cli (Stalwart leży w $STALWART)" \
				rm -f "$PROGRAMY/bin/stalwart-cli"
			;;
	esac
fi
# Katalog programów agenta nie opisuje usług Nexusa; wpisu nie usuwamy sami, bo to wymaga
# przebudowy indeksu programów, której ten skrypt nie robi.
if [[ -f $PROGRAMY/catalog/registry/poczta.json ]]; then
	info "UWAGA: w katalogu programów agenta jest $PROGRAMY/catalog/registry/poczta.json — usługi"
	info "       z /danaco-nexus/danaco-services do niego nie należą; usunięcie wpisu i przebudowa indeksu ręcznie"
fi

# --- 2. Konto i katalogi poczty ---------------------------------------------------------------
krok "2. Konto $KONTO i katalogi $POCZTA"
getent passwd "$KONTO" >/dev/null || blad "brak konta $KONTO — zakłada je przygotowanie serwera"
# Grupa dostępu do programów dostaje w katalogu poczty samo przejście do app/ (binaria Stalwarta, D15); data/ i logs/
# zostają 0700. Tryb 0710 bez wpisu ACL albo 0700 przy istniejącej grupie są poprawiane.
GRUPA_PROGRAMOW=danaco-programs-users-access
katalog_poczty_zgodny() {
	[[ -d $1 && $(stat -c '%U:%a' "$1") == "$KONTO:$2" ]] || return 1
	[[ $2 == 700 ]] || getfacl -cp "$1" 2>/dev/null | grep -qx "group:$GRUPA_PROGRAMOW:--x"
}
for k in "$POCZTA" "$POCZTA/data" "$POCZTA/logs"; do
	tryb=700
	if [[ $k == "$POCZTA" ]] && getent group "$GRUPA_PROGRAMOW" >/dev/null; then
		tryb=710
	fi
	if katalog_poczty_zgodny "$k" "$tryb"; then
		continue
	fi
	zrob "katalog $k ($KONTO, 0$tryb)" install -d -m "0$tryb" -o "$KONTO" -g "$KONTO" "$k"
	if [[ $tryb == 710 ]]; then
		zrob "ACL $k: $GRUPA_PROGRAMOW tylko przejście (--x)" setfacl -m "g:$GRUPA_PROGRAMOW:--x" "$k"
	fi
done
# Sekrety: katalogi root 0711 (proces poczty przechodzi do swoich plików, nie listuje ich), pliki danaco-poczta 0600.
for k in "$SEKRETY" "$SEKRETY/tls" "$SEKRETY/passwords"; do
	if [[ -d $k && $(stat -c '%U:%a' "$k") == "root:711" ]]; then
		continue
	fi
	zrob "katalog $k (root, 0711)" install -d -m 0711 -o root -g root "$k"
done
CONFIG=$POCZTA/app/config.json
if [[ -f $CONFIG ]]; then
	# Porównanie treści JSON, nie bajtów: ręcznie zapisany plik może różnić się odstępami.
	if python3 -c 'import json,sys; sys.exit(json.load(open(sys.argv[1])) != json.load(open(sys.argv[2])))' "$CONFIG" "$TU/config.json"; then
		info "config.json zgodny z repozytorium"
	else
		blad "$CONFIG różni się od deploy/poczta/config.json — magazynu nie zmieniam samoczynnie; sprawdź ręcznie"
	fi
else
	zrob "config.json z magazynem RocksDB ($POCZTA/data/)" install -m 0644 -o root -g root "$TU/config.json" "$CONFIG"
fi

# --- 3. Jednostki, skrypt certyfikatu i sprzątanie dzienników -------------------------------
krok "3. Jednostki systemd, skrypt kopii certyfikatu i sprzątanie dzienników"
zmiany_jednostek=0
for plik in $JEDNOSTKI_POCZTY; do
	if cmp -s "$TU/$plik" "$JEDNOSTKI/$plik"; then
		info "$plik aktualna"
	else
		zrob "$plik → $JEDNOSTKI/" install -D -m 0644 "$TU/$plik" "$JEDNOSTKI/$plik"
		zmiany_jednostek=1
	fi
done
if cmp -s "$TU/danaco-mail-cert" "$SBIN/danaco-mail-cert"; then
	info "danaco-mail-cert aktualny"
else
	zrob "danaco-mail-cert → $SBIN/ (0755 root)" install -D -m 0755 "$TU/danaco-mail-cert" "$SBIN/danaco-mail-cert"
fi
if cmp -s "$TU/danaco-poczta-sondy" "$SBIN/danaco-poczta-sondy"; then
	info "danaco-poczta-sondy aktualny"
else
	zrob "danaco-poczta-sondy → $SBIN/ (0755 root)" install -D -m 0755 "$TU/danaco-poczta-sondy" "$SBIN/danaco-poczta-sondy"
fi
# Przeładowanie certyfikatu kluczem API (danaco-mail-cert), gdy hasło administratora już nie działa.
if cmp -s "$TU/zarzadzanie.py" "$SBIN/danaco-poczta-zarzadzanie"; then
	info "danaco-poczta-zarzadzanie aktualny"
else
	zrob "zarzadzanie.py → $SBIN/danaco-poczta-zarzadzanie (0755 root)" \
		install -D -m 0755 "$TU/zarzadzanie.py" "$SBIN/danaco-poczta-zarzadzanie"
fi
if ((zmiany_jednostek)); then
	zrob "systemctl daemon-reload" systemd daemon-reload
fi
for jednostka in danaco-mail-cert.path danaco-mail-cert.timer danaco-mail-logs-cleanup.timer \
	danaco-poczta-sondy.timer danaco-poczta-listy.timer; do
	if ((! ATRAPA)) && systemctl is-enabled --quiet "$jednostka" 2>/dev/null &&
		systemctl is-active --quiet "$jednostka"; then
		info "$jednostka włączona i aktywna"
	else
		zrob "włączenie $jednostka" systemd enable --now "$jednostka"
	fi
done
zrob "kopia certyfikatu teraz (danaco-mail-cert.service)" systemd start danaco-mail-cert.service

# --- 4. Pliki statyczne witryn poczty ---------------------------------------------------------
krok "4. Pliki statyczne deploy/poczta/www → $WWW"
while IFS= read -r -d '' plik; do
	wzgledna=${plik#"$TU/www/"}
	if cmp -s "$plik" "$WWW/$wzgledna"; then
		continue
	fi
	zrob "$WWW/$wzgledna" install -D -m 0644 "$plik" "$WWW/$wzgledna"
done < <(find "$TU/www" -type f -print0 | sort -z)
info "pliki statyczne sprawdzone"

# --- 5. Witryny Caddy -------------------------------------------------------------------------
krok "5. Witryny Caddy poczty"
if ((! CADDY)); then
	info "pominięte (bez --caddy)"
elif cmp -s "$PLATFORMA/caddy/mail.caddy" "$WITRYNY/mail.caddy"; then
	info "$WITRYNY/mail.caddy aktualny"
else
	"$CADDY_BIN" adapt --config "$PLATFORMA/caddy/mail.caddy" --adapter caddyfile >/dev/null ||
		blad "platforma/caddy/mail.caddy nie przechodzi caddy adapt"
	if ((SPRAWDZ)); then
		info "ZROBIŁBYM: mail.caddy → $WITRYNY/ i systemctl reload $USLUGA_CADDY"
		if [[ -f $WITRYNY/mail.caddy ]]; then
			diff -u "$WITRYNY/mail.caddy" "$PLATFORMA/caddy/mail.caddy" | sed 's/^/   /' || true
		fi
	else
		[[ -f $WITRYNY/mail.caddy ]] && cp -p "$WITRYNY/mail.caddy" "$TMP/mail.caddy.poprzedni"
		install -D -m 0644 "$PLATFORMA/caddy/mail.caddy" "$WITRYNY/mail.caddy"
		if systemd reload "$USLUGA_CADDY"; then
			info "Caddy przeładowany z nowym mail.caddy"
		else
			if [[ -f $TMP/mail.caddy.poprzedni ]]; then
				install -m 0644 "$TMP/mail.caddy.poprzedni" "$WITRYNY/mail.caddy"
			else
				rm -f "$WITRYNY/mail.caddy"
			fi
			systemd reload "$USLUGA_CADDY" || true
			blad "przeładowanie $USLUGA_CADDY nie powiodło się — przywrócony poprzedni mail.caddy"
		fi
	fi
fi

krok "Gotowe$( ((SPRAWDZ)) && echo ' (--sprawdz: bez zmian)')"
info "dalej: deploy/poczta/zastosuj.sh --recovery (pierwsze wczytanie konfiguracji Stalwarta)"
