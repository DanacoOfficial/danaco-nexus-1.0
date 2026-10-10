#!/usr/bin/env bash
# Wczytanie planu konfiguracji Stalwarta (deploy/poczta/konfiguracja.ndjson) poleceniem
# stalwart-cli apply (plan przeprowadzki: W2c pkt 1, W3a, Załącznik C). Uruchamia koordynator na
# ns341156, jako root, z katalogu repozytorium, po deploy/poczta/instaluj.sh:
#
#   sudo deploy/poczta/zastosuj.sh --sprawdz     kontrola planu, plików i stanu, bez zmian
#   sudo deploy/poczta/zastosuj.sh --recovery    PIERWSZY raz: Stalwart w trybie recovery
#   sudo deploy/poczta/zastosuj.sh               każdy następny raz, na działającym serwerze
#
# Pierwszy raz baza Stalwarta jest pusta i nie ma w niej żadnego konta, więc plan idzie przez tryb
# recovery (configuration/recovery-mode): usługa startuje z STALWART_RECOVERY_MODE=1 i
# jednorazowym kontem STALWART_RECOVERY_ADMIN o losowym haśle. Obie zmienne leżą wyłącznie
# w /run (plik 0600 root i dodatek jednostki w /run/systemd/system/danaco-poczta.service.d/),
# nigdy w stalwart.env, i znikają przy każdym zakończeniu skryptu, także błędem — po czym
# usługa startuje zwykle. Plan zakłada stałe konto administratora (hasło z pliku, logowanie tylko
# z 127.0.0.1 i ::1); nim działają kolejne uruchomienia i przeładowanie certyfikatu.
# W trybie recovery nasłuch 8080 może nie być ograniczony do pętli zwrotnej — z zewnątrz
# zamyka go zapora z W1 (ufw przepuszcza tylko 22, 80, 443, 25, 465, 587, 993).
#
# Hasła kont z planu to pliki /danaco-nexus/danaco-config/secrets/danaco-mail/hasla/<adres> (0600 danaco-poczta).
# Brakujące skrypt tworzy (losowe, 32 znaki); istniejących nie zmienia. Plan z hasłami nie trafia
# na dysk: plan.py renderuje go wprost do stalwart-cli apply --stdin.
# Po planie: Action/ReloadSettings, ReloadTlsCertificates i ReloadLookupStores (nasłuchy, reguły
# MTA i wyrażenia działają dopiero po przeładowaniu ustawień — configuration/index).
set -euo pipefail

PROJEKT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
TU=$PROJEKT/deploy/poczta
ZNACZNIK="$(date -u +%Y%m%dT%H%M%SZ)"

PLAN=$TU/konfiguracja.ndjson
POCZTA=/danaco-nexus/danaco-mail/server
SEKRETY=/danaco-nexus/danaco-config/secrets/danaco-mail
KONTO=danaco-poczta
USLUGA=danaco-poczta.service
CLI=/danaco-nexus/danaco-mail/server/app/stalwart-cli
API=http://127.0.0.1:8080
LOGIN=administrator@danaco-nexus.pl
PYTHON=python3
CZEKAJ=90
DZIENNIK=
SPRAWDZ=0
RECOVERY=0
RESTART=0
ATRAPA=0

pomoc() {
	cat <<EOF
Użycie: sudo deploy/poczta/zastosuj.sh [--sprawdz] [--recovery] [opcje]

Stosuje plan konfiguracji Stalwarta. Opis działania: nagłówek tego pliku.

Opcje (w nawiasach wartości domyślne z planu przeprowadzki):
  --sprawdz           kontrola planu (także wobec schematu serwera, gdy odpowiada), plików
                      i stanu usługi; plan w stalwart-cli apply --dry-run; bez zmian
  --recovery          pierwsze zastosowanie: przez tryb recovery Stalwarta
  --restart           po planie restart usługi zamiast Action/ReloadSettings (np. nowe porty)
  --plan PLIK         plan NDJSON                                [deploy/poczta/konfiguracja.ndjson]
  --poczta KATALOG    katalog poczty                             [$POCZTA]
  --konto NAZWA       konto usługi poczty                        [$KONTO]
  --usluga NAZWA      jednostka Stalwarta                        [$USLUGA]
  --cli PLIK          stalwart-cli                               [$CLI]
  --api ADRES         API zarządzania                            [$API]
  --login NAZWA       login stałego administratora poczty        [$LOGIN]
  --czekaj SEKUNDY    czas na start usługi                       [$CZEKAJ]
  --dziennik PLIK     dziennik przebiegu
                      [.tmp/przeprowadzka/dzienniki/poczta-zastosuj-<czas UTC>.log]
  --atrapa            próba na atrapie: bez root i systemctl (serwer pod --api)
  --pomoc             ten opis

Kody wyjścia: 0 — plan zastosowany (albo kontrola bez błędów); 1 — błąd; 2 — błędne wywołanie.
EOF
}

blad_uzycia() {
	printf 'zastosuj.sh: %s (opis opcji: --pomoc)\n' "$*" >&2
	exit 2
}
blad() {
	printf '\nBŁĄD: %s\n' "$*" >&2
	exit 1
}
krok() { printf '\n-- %s\n' "$*"; }
info() { printf '   %s\n' "$*"; }
uwaga() { printf '   UWAGA: %s\n' "$*"; }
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
		--recovery) RECOVERY=1 ;;
		--restart) RESTART=1 ;;
		--atrapa) ATRAPA=1 ;;
		--plan | --poczta | --konto | --usluga | --cli | --api | --login | --czekaj | --dziennik)
			(($# >= 2)) || blad_uzycia "$1 wymaga wartości"
			case $1 in
				--plan) PLAN=$2 ;;
				--poczta) POCZTA=$2 ;;
				--konto) KONTO=$2 ;;
				--usluga) USLUGA=$2 ;;
				--cli) CLI=$2 ;;
				--api) API=$2 ;;
				--login) LOGIN=$2 ;;
				--czekaj) CZEKAJ=$2 ;;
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
[[ $CZEKAJ =~ ^[0-9]+$ ]] || blad_uzycia "--czekaj: liczba sekund"

DZIENNIK=${DZIENNIK:-$PROJEKT/.tmp/przeprowadzka/dzienniki/poczta-zastosuj-$ZNACZNIK.log}
mkdir -p "$(dirname "$DZIENNIK")"
exec > >(tee -a "$DZIENNIK") 2>&1
echo "zastosuj.sh $ZNACZNIK — $(basename "$PLAN")$( ((RECOVERY)) && echo ' --recovery')$( ((SPRAWDZ)) && echo ' --sprawdz')"
echo "dziennik: $DZIENNIK"

if ((! SPRAWDZ && ! ATRAPA)) && [[ $(id -u) -ne 0 ]]; then
	blad "wymaga root (sudo); kontrola bez zmian: --sprawdz"
fi
[[ -x $CLI ]] || blad "brak $CLI — najpierw deploy/poczta/instaluj.sh"
[[ -f $PLAN ]] || blad "brak planu $PLAN"
HASLA=$SEKRETY/hasla
ZARZADZANIE=$SEKRETY/zarzadzanie.env
HASLO_ADMINA=$HASLA/$LOGIN
if [[ $LOGIN != *@* ]]; then
	HASLO_ADMINA=$HASLA/$LOGIN@danaco-nexus.pl
fi
RUN_ENV=/run/danaco-poczta-recovery.env
RUN_DODATEK=/run/systemd/system/${USLUGA}.d/zz-recovery.conf
TMP=$(mktemp -d "${TMPDIR:-/tmp}/poczta-zastosuj.XXXXXX")
trap 'rm -rf "$TMP"' EXIT

plan_py() { "$PYTHON" "$TU/plan.py" "$@"; }
# Przy haśle tylko ze zmiennej środowiska: nie widać go w liście procesów.
cli_jako() { # login plik_hasla|-haslo polecenie…
	local login=$1 haslo=$2
	shift 2
	if [[ $haslo == -* ]]; then
		haslo=${haslo#-}
	else
		haslo=$(<"$haslo")
	fi
	STALWART_URL=$API STALWART_USER=$login STALWART_PASSWORD=$haslo "$CLI" --no-color "$@"
}
czekaj_na_api() {
	local i kod
	for ((i = 0; i < CZEKAJ; i++)); do
		kod=$(curl -s -o /dev/null -w '%{http_code}' --max-time 2 "$API/" || true)
		[[ $kod != 000 ]] && return 0
		sleep 1
	done
	return 1
}

# --- 1. Plan ----------------------------------------------------------------------------------
krok "1. Plan $PLAN"
plan_py sprawdz "$PLAN" | sed 's/^/   /'
mapfile -t WYMAGANE < <(plan_py pliki "$PLAN")
# /api/schema wymaga logowania, przekierowuje pod adres z wersją i oddaje treść skompresowaną.
# Hasło przez -K z potoku, nie w argumentach procesu.
if [[ -s $HASLO_ADMINA ]] && curl -fsSL --compressed --max-time 10 -o "$TMP/schemat.json" \
	-K <(printf 'user = "%s:%s"\n' "$LOGIN" "$(<"$HASLO_ADMINA")") "$API/api/schema" 2>/dev/null; then
	plan_py sprawdz --schemat "$TMP/schemat.json" "$PLAN" | sed 's/^/   zgodność ze schematem serwera: /'
else
	info "schemat serwera niedostępny ($API/api/schema) — kontrola pól dopiero przy stosowaniu"
fi

# --- 2. Pliki: klucze, certyfikat, hasła ------------------------------------------------------
krok "2. Pliki wskazane w planie"
brakuje=0
for wpis in "${WYMAGANE[@]}"; do
	rodzaj=${wpis%% *}
	plik=${wpis#* }
	if [[ -s $plik ]]; then
		wlasciciel=$(stat -c '%U' "$plik")
		[[ $wlasciciel == "$KONTO" || $rodzaj == haslo ]] ||
			uwaga "$plik należy do $wlasciciel, nie do $KONTO — Stalwart może go nie odczytać"
		info "jest: $plik"
	elif [[ $rodzaj == haslo ]]; then
		if ((SPRAWDZ)); then
			info "ZROBIŁBYM: losowe hasło $plik (0600 $KONTO)"
		else
			install -d -m 0711 -o root -g root "$(dirname "$plik")"
			(
				umask 077
				openssl rand -base64 48 | tr -d '/+=\n' | cut -c1-32 >"$TMP/haslo"
			)
			install -m 0600 -o "$KONTO" -g "$KONTO" "$TMP/haslo" "$plik"
			rm -f "$TMP/haslo"
			info "utworzone losowe hasło: $plik"
		fi
	else
		uwaga "brak pliku $plik"
		brakuje=1
	fi
done
((brakuje == 0)) || blad "brakuje plików wskazanych w planie (certyfikat: danaco-poczta-cert.service, DKIM: klucze z W3b)"
[[ -s $HASLO_ADMINA ]] || ((SPRAWDZ)) || blad "brak hasła administratora $HASLO_ADMINA (konto z planu)"

# --- 3. Kontrola na sucho ---------------------------------------------------------------------
if ((SPRAWDZ)); then
	krok "3. stalwart-cli apply --dry-run (hasła zastąpione atrapą)"
	if ((! ATRAPA)); then
		info "usługa $USLUGA: $(systemctl is-active "$USLUGA" 2>/dev/null || true), $(systemctl is-enabled "$USLUGA" 2>/dev/null || true)"
	fi
	# --dry-run pobiera schemat z serwera, a ten wymaga logowania: kontem administratora, gdy już
	# jest (przed pierwszym --recovery serwer i tak nie odpowiada).
	login_proby=x haslo_proby=-x
	if [[ -s $HASLO_ADMINA ]]; then
		login_proby=$LOGIN haslo_proby=$HASLO_ADMINA
	fi
	if plan_py renderuj --atrapy "$PLAN" | cli_jako "$login_proby" "$haslo_proby" apply --stdin --dry-run 2>&1 |
		sed 's/^/   /'; then
		info "plan przechodzi kontrolę stalwart-cli"
	else
		uwaga "stalwart-cli --dry-run nie przeszedł (serwer niedostępny albo błąd planu — wyżej)"
	fi
	krok "Koniec kontroli (--sprawdz: bez zmian)"
	info "następny krok: $( ((RECOVERY)) && echo 'sudo deploy/poczta/zastosuj.sh --recovery' || echo 'sudo deploy/poczta/zastosuj.sh')"
	exit 0
fi

# --- 4. Zastosowanie --------------------------------------------------------------------------
sprzatnij_recovery() {
	local byl=0
	[[ -e $RUN_DODATEK || -e $RUN_ENV ]] && byl=1
	rm -f "$RUN_DODATEK" "$RUN_ENV"
	rmdir "$(dirname "$RUN_DODATEK")" 2>/dev/null || true
	if ((byl)); then
		echo "   tryb recovery zdjęty (konto recovery usunięte ze środowiska usługi)"
		systemd daemon-reload
		systemd restart "$USLUGA" || echo "   UWAGA: $USLUGA nie wystartowała zwykle — journalctl -u $USLUGA"
	fi
}

if ((RECOVERY)); then
	krok "4. Tryb recovery i plan kontem recovery"
	if ((ATRAPA)); then
		RUN_ENV=$TMP/recovery.env
		RUN_DODATEK=$TMP/dodatek/zz-recovery.conf
	fi
	trap 'sprzatnij_recovery; rm -rf "$TMP"' EXIT
	HASLO_RECOVERY=$(openssl rand -hex 24)
	(
		umask 077
		printf 'STALWART_RECOVERY_MODE=1\nSTALWART_RECOVERY_ADMIN=admin:%s\n' "$HASLO_RECOVERY" >"$RUN_ENV"
	)
	mkdir -p "$(dirname "$RUN_DODATEK")"
	printf '# Tymczasowo: zastosuj.sh --recovery (usuwany na końcu skryptu).\n[Service]\nEnvironmentFile=%s\n' \
		"$RUN_ENV" >"$RUN_DODATEK"
	systemd daemon-reload
	systemd restart "$USLUGA"
	czekaj_na_api || blad "API recovery nie odpowiada na $API po $CZEKAJ s — journalctl -u $USLUGA"
	info "Stalwart w trybie recovery odpowiada na $API"
	plan_py renderuj "$PLAN" | cli_jako admin "-$HASLO_RECOVERY" apply --stdin
	unset HASLO_RECOVERY
	krok "5. Zwykły start usługi (bez trybu recovery)"
	sprzatnij_recovery
	trap 'rm -rf "$TMP"' EXIT
	systemd enable "$USLUGA"
	czekaj_na_api || blad "$USLUGA nie odpowiada na $API po $CZEKAJ s — journalctl -u $USLUGA"
else
	krok "4. Plan na działającym serwerze"
	((ATRAPA)) || systemctl is-active --quiet "$USLUGA" ||
		blad "$USLUGA nie działa — pierwszy raz: --recovery"
fi

# Login stałego administratora: pełny adres albo sama nazwa konta (sposób logowania Stalwarta 0.16
# do potwierdzenia na serwerze) — wybieramy ten, który działa, i zapisujemy dla danaco-poczta-cert.
zalogowany=
for proba in "$LOGIN" "${LOGIN%@*}"; do
	if cli_jako "$proba" "$HASLO_ADMINA" query Domain >/dev/null 2>&1; then
		zalogowany=$proba
		break
	fi
done
[[ -n $zalogowany ]] || blad "konto administratora $LOGIN nie loguje się do $API — pierwszy raz: --recovery;" \
	"po recovery sprawdź nasłuch management (127.0.0.1:8080) i logowanie Basic po HTTP (README, Do potwierdzenia pkt 11)"
info "administrator poczty loguje się jako: $zalogowany"
if ((! RECOVERY)); then
	plan_py renderuj "$PLAN" | cli_jako "$zalogowany" "$HASLO_ADMINA" apply --stdin
fi
(
	umask 077
	printf '# Zapisuje deploy/poczta/zastosuj.sh; czyta danaco-poczta-cert. Bez hasła.\nSTALWART_USER=%s\nSTALWART_HASLO_PLIK=%s\n' \
		"$zalogowany" "$HASLO_ADMINA" >"$TMP/zarzadzanie.env"
)
if ! cmp -s "$TMP/zarzadzanie.env" "$ZARZADZANIE"; then
	if ((ATRAPA)); then
		install -m 0600 "$TMP/zarzadzanie.env" "$ZARZADZANIE"
	else
		install -m 0600 -o root -g root "$TMP/zarzadzanie.env" "$ZARZADZANIE"
	fi
	info "zapisane: $ZARZADZANIE"
fi

krok "6. Przeładowanie"
if ((RESTART)); then
	systemd restart "$USLUGA"
	czekaj_na_api || blad "$USLUGA nie odpowiada po restarcie"
	info "usługa zrestartowana"
elif ((! RECOVERY)); then
	cli_jako "$zalogowany" "$HASLO_ADMINA" create action/ReloadSettings >/dev/null
	info "Action/ReloadSettings"
fi
for akcja in ReloadTlsCertificates ReloadLookupStores; do
	cli_jako "$zalogowany" "$HASLO_ADMINA" create "action/$akcja" >/dev/null
	info "Action/$akcja"
done

krok "7. Kontrola nasłuchów"
if ((ATRAPA)); then
	info "(atrapa) pomijam"
else
	nasluchy=$(ss -ltnH)
	# Gniazdo dwustosowe [::] ss pokazuje jako *:port.
	for port in 25 465 587 993; do
		grep -Eq "(\]|\*):$port " <<<"$nasluchy" || uwaga "brak nasłuchu [::]:$port (nowe porty: --restart)"
	done
	grep -q '127.0.0.1:8080 ' <<<"$nasluchy" || uwaga "brak nasłuchu 127.0.0.1:8080 (nowe porty: --restart)"
	stalwart_porty=$(ss -ltnpH | grep '"stalwart"' | awk '{print $4}' | sed 's/.*://' | sort -un | paste -sd' ' -)
	info "porty Stalwarta: $stalwart_porty"
	for port in 443 143 110 995 4190; do
		[[ " $stalwart_porty " != *" $port "* ]] || uwaga "Stalwart nadal słucha na $port (nowe nasłuchy: --restart)"
	done
fi
krok "8. Stan obiektów domyślnych (snapshot bez sekretów; README: Do potwierdzenia, pkt 1)"
cli_jako "$zalogowany" "$HASLO_ADMINA" snapshot --quiet MtaDeliverySchedule MtaTlsStrategy \
	MtaConnectionStrategy MtaVirtualQueue MtaRoute NetworkListener 2>&1 | sed 's/^/   /' ||
	uwaga "snapshot nie powiódł się — sprawdź ręcznie stalwart-cli snapshot"
krok "Gotowe"
