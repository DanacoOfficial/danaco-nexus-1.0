#!/usr/bin/env bash
# Certyfikaty TLS pięciu nazw Nexusa z magazynu Caddy starego serwera do magazynu Caddy na
# ns341156 (plan przeprowadzki: W2c pkt 5, W4 pkt 3 i G3). Dzięki temu po przełączeniu DNS (G4)
# nowy Caddy od razu podaje ważne certyfikaty — bez ponownego wystawiania i przerwy w HTTPS.
#
# Uruchamia koordynator na STARYM serwerze, jako właściciel magazynu Caddy (admin). Nowy serwer
# osiąga przez ssh kluczem przeprowadzki (konto admin, sudo bez hasła), przez sieć vRack:
#
#   deploy/serwer/przenies-certyfikaty.sh --sprawdz   plan i podgląd zmian, niczego nie zmienia
#   deploy/serwer/przenies-certyfikaty.sh             kopia, kontrola, przeładowanie Caddy
#
# Przechodzą WYŁĄCZNIE katalogi certificates/<wystawca>/<nazwa>/ pięciu nazw Nexusa, a w nich
# tylko <nazwa>.crt, .key i .json. Bez acme/: konto ACME jest wspólne z produktami
# kancelaryjnymi, a jego klucz daje władzę nad ich certyfikatami (także unieważnienie). Nowy
# Caddy zakłada własne konto i sam odnawia przeniesione certyfikaty. Bez locks/, ocsp/ i
# certyfikatów innych nazw. Po stronie celu: właściciel caddy, katalogi 700, pliki 600.
#
# Powtarzalny: od ok. 18.11 stary Caddy może certyfikaty odnowić, więc w oknie G3 kopię się
# powtarza — idą tylko różnice. Certyfikatu nowszego na celu niż w źródle skrypt nie nadpisuje
# (to stan po G4, gdy odnawia już nowy Caddy); świadomie nadpisuje go dopiero --wymus.
# Kontrola: dla każdej nazwy data ważności na celu = źródła (openssl x509 -enddate), ten sam
# odcisk SHA-256, klucz pasuje do certyfikatu, właściciel i prawa.
#
# Przeładowanie Caddy wczytuje z magazynu tylko nazwy, których Caddy jeszcze nie obsługuje
# (pierwsza kopia). Certyfikat nazwy już obsługiwanej (powtórka w G3) Caddy podmienia sam przy
# przeglądzie odnowień (co 10 min, gdy dotychczasowy wejdzie w okno odnowienia), a od razu —
# po --przeladuj restart. Na końcu skrypt pokazuje, jaki certyfikat Caddy faktycznie podaje.
set -euo pipefail

PROJEKT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
ZNACZNIK="$(date -u +%Y%m%dT%H%M%SZ)"
ARGUMENTY=("$@")

ZRODLO=/var/lib/caddy
CEL=admin@10.10.0.2
KLUCZ=/danaco/uzytkownik/admin/.ssh/admin
ZNANE_HOSTY=/danaco/uzytkownik/admin/.ssh/known_hosts
CEL_MAGAZYN=/var/lib/caddy
WYSTAWCA=acme-v02.api.letsencrypt.org-directory
NAZWY_LISTA=danaco-nexus.pl,www.danaco-nexus.pl,api.danaco-nexus.pl,test.danaco-nexus.pl,cloud.danaco-nexus.pl
WLASCICIEL=caddy:caddy
PRZELADUJ=gniazdo
GNIAZDO=/run/caddy/admin.sock
USLUGA=danaco-caddy
DZIENNIK=
SPRAWDZ=0
WYMUS=0
JAWNE_ZRODLO=0
JAWNY_CEL_MAGAZYN=0
# Adres, na którym po przeładowaniu sprawdzamy, jaki certyfikat Caddy podaje dla każdej nazwy.
ADRES_TLS=127.0.0.1:443

pomoc() {
	cat <<EOF
Użycie: deploy/serwer/przenies-certyfikaty.sh [--sprawdz] [opcje]

Kopiuje certyfikaty TLS nazw Nexusa z magazynu Caddy starego serwera do magazynu Caddy
nowego serwera — bez konta ACME (acme/). Opis działania: nagłówek tego pliku.

Opcje (w nawiasach wartości domyślne z planu przeprowadzki):
  --sprawdz              plan działań i podgląd zmian (rsync --dry-run), bez zmian
  --zrodlo KATALOG       magazyn Caddy starego serwera            [$ZRODLO]
  --cel KONTO@HOST       nowy serwer, osiągany przez ssh + sudo -n  [$CEL]
                         wartość lokalnie: ten komputer bez ssh i sudo — tylko próby na atrapie;
                         wymaga jawnych --zrodlo i --cel-magazyn
  --klucz PLIK           klucz ssh przeprowadzki  [$KLUCZ]
  --znane-hosty PLIK     klucze hostów dla ssh (StrictHostKeyChecking=yes)  [$ZNANE_HOSTY]
  --cel-magazyn KATALOG  magazyn Caddy nowego serwera              [$CEL_MAGAZYN]
  --wystawca KATALOG     katalog wystawcy w certificates/  [$WYSTAWCA]
  --nazwy A,B,...        nazwy certyfikatów  [$NAZWY_LISTA]
  --wlasciciel K:G       właściciel plików po stronie celu          [$WLASCICIEL]
  --przeladuj SPOSÓB     gniazdo | systemctl | restart | nie        [$PRZELADUJ]
                         gniazdo: wymuszone wczytanie konfiguracji przez API Caddy;
                         systemctl: systemctl reload; restart: systemctl restart
  --gniazdo PLIK         gniazdo API Caddy na celu                  [$GNIAZDO]
  --usluga NAZWA         jednostka Caddy na celu                    [$USLUGA]
  --dziennik PLIK        dziennik przebiegu
                         [.tmp/przeprowadzka/dzienniki/przenies-certyfikaty-<czas UTC>.log]
  --wymus                nadpisz także certyfikat nowszy na celu niż w źródle
  --pomoc                ten opis

Kody wyjścia: 0 — na celu te same certyfikaty co w źródle; 1 — błąd albo pominięta nazwa;
2 — błędne wywołanie.
EOF
}

blad_uzycia() {
	printf 'przenies-certyfikaty: %s (opis opcji: --pomoc)\n' "$*" >&2
	exit 2
}
blad() {
	printf '\nBŁĄD: %s\n' "$*" >&2
	exit 1
}
krok() { printf '\n-- %s\n' "$*"; }
info() { printf '   %s\n' "$*"; }
uwaga() { printf '   UWAGA: %s\n' "$*"; }
epoka() { LC_ALL=C date -u -d "$1" +%s; }

# --- Funkcje wykonywane po stronie celu (jako root) -------------------------------------------
# Nie są wołane wprost: na_celu przesyła ich tekst (declare -f) do bash po drugiej stronie.
# Dlatego nie sięgają po zmienne globalne — wszystko dostają w argumentach.

# Stan magazynu celu w wierszach „rodzaj|pola”. Z czwartym argumentem „tak” sprawdza też, czy
# klucz pasuje do certyfikatu (porównanie kluczy publicznych; klucza prywatnego nie wypisuje).
# shellcheck disable=SC2329 # wołana po stronie celu przez na_celu
cel_stan() {
	local mag=$1 wyst=$2 wlasciciel=$3 para_tez=$4
	shift 4
	local konto=${wlasciciel%%:*} grupa=${wlasciciel#*:} kat=$mag/certificates/$wyst
	local n k data odcisk para pub_crt pub_key prawa
	if getent passwd "$konto" >/dev/null; then echo "konto|jest"; else echo "konto|brak"; fi
	if getent group "$grupa" >/dev/null; then echo "grupa|jest"; else echo "grupa|brak"; fi
	if [[ -d $mag ]]; then echo "magazyn|jest"; else echo "magazyn|brak"; fi
	if [[ -d $kat ]]; then
		echo "rodzice|$(stat -c '%U:%G:%a' "$mag/certificates" "$kat" | paste -sd, -)"
	else
		echo "rodzice|brak"
	fi
	for n in "$@"; do
		k=$kat/$n
		if [[ ! -e $k/$n.crt ]]; then
			echo "nazwa|$n|brak"
			continue
		fi
		data=$(openssl x509 -noout -enddate -in "$k/$n.crt" 2>/dev/null) || data=
		odcisk=$(openssl x509 -noout -fingerprint -sha256 -in "$k/$n.crt" 2>/dev/null) || odcisk=
		para=-
		if [[ $para_tez == tak ]]; then
			pub_crt=$(openssl x509 -noout -pubkey -in "$k/$n.crt" 2>/dev/null) || pub_crt=
			pub_key=$(openssl pkey -pubout -in "$k/$n.key" 2>/dev/null) || pub_key=
			if [[ -n $pub_crt && $pub_crt == "$pub_key" ]]; then para=zgodna; else para=niezgodna; fi
		fi
		prawa=$(stat -c '%U:%G:%a' "$k" "$k/$n.crt" "$k/$n.key" "$k/$n.json" 2>/dev/null | paste -sd, -) || prawa=
		echo "nazwa|$n|jest|${data#notAfter=}|${odcisk#*=}|$para|$prawa"
	done
}

# Katalogi nad certyfikatami: właściciel Caddy, 700. Sam magazyn zakłada instalacja Caddy
# (W1 pkt 5g) — jego brak to błąd kolejności kroków, nie zadanie dla tego skryptu.
# shellcheck disable=SC2329 # wołana po stronie celu przez na_celu
cel_przygotuj() {
	local mag=$1 wyst=$2 wlasciciel=$3
	if [[ ! -d $mag ]]; then
		echo "brak magazynu Caddy $mag" >&2
		return 1
	fi
	install -d -o "${wlasciciel%%:*}" -g "${wlasciciel#*:}" -m 0700 "$mag/certificates" "$mag/certificates/$wyst"
}

# Przeładowanie Caddy. „gniazdo” wczytuje bieżącą konfigurację jeszcze raz przez API na gnieździe
# uniksowym; nagłówek Cache-Control: must-revalidate wymusza przeładowanie mimo braku zmian.
# shellcheck disable=SC2329 # wołana po stronie celu przez na_celu
cel_przeladuj() {
	local sposob=$1 gniazdo=$2 usluga=$3 konf
	case $sposob in
	gniazdo)
		if [[ ! -S $gniazdo ]]; then
			echo "Caddy nie działa (brak gniazda $gniazdo) — certyfikaty wczyta z magazynu przy starcie."
			return 0
		fi
		konf=$(curl -sS --fail-with-body --max-time 30 --unix-socket "$gniazdo" http://127.0.0.1/config/)
		if [[ -z $konf || $konf == null ]]; then
			echo "Caddy działa bez konfiguracji — nie ma czego przeładować." >&2
			return 1
		fi
		curl -sS --fail-with-body --max-time 120 --unix-socket "$gniazdo" -X POST \
			-H 'Content-Type: application/json' -H 'Cache-Control: must-revalidate' \
			--data-binary @- http://127.0.0.1/load <<<"$konf"
		echo "Przeładowano konfigurację Caddy przez $gniazdo (wymuszone)."
		;;
	systemctl)
		if ! systemctl is-active --quiet "$usluga"; then
			echo "$usluga nie działa — certyfikaty wczyta z magazynu przy starcie."
			return 0
		fi
		systemctl reload "$usluga"
		echo "Przeładowano $usluga (systemctl reload)."
		;;
	restart)
		systemctl restart "$usluga"
		echo "Uruchomiono ponownie $usluga."
		;;
	*)
		echo "nieznany sposób przeładowania: $sposob" >&2
		return 1
		;;
	esac
}

# Data ważności certyfikatu, który Caddy faktycznie podaje dla każdej nazwy (uścisk TLS z SNI
# na adres lokalny). Najpierw czeka do 30 s, aż port przyjmie połączenie (po restarcie).
# shellcheck disable=SC2329 # wołana po stronie celu przez na_celu
cel_podawane() {
	local adres=$1 n wynik i
	shift
	for ((i = 0; i < 30; i++)); do
		if timeout 2 bash -c ": >/dev/tcp/${adres%:*}/${adres##*:}" 2>/dev/null; then
			break
		fi
		sleep 1
	done
	for n in "$@"; do
		wynik=$(timeout 15 openssl s_client -connect "$adres" -servername "$n" </dev/null 2>/dev/null |
			openssl x509 -noout -enddate 2>/dev/null) || wynik=
		echo "podaje|$n|${wynik#notAfter=}"
	done
}

# Uruchamia funkcję cel_* po stronie celu: przez ssh jako root (sudo -n), a w trybie „lokalnie”
# tutaj, bez ssh i sudo — po obu stronach ten sam kod. Argumenty są wcześniej sprawdzone.
na_celu() {
	local funkcja=$1 tresc
	shift
	tresc="set -euo pipefail; export LC_ALL=C; $(declare -f "$funkcja"); $funkcja \"\$@\""
	if [[ $CEL == lokalnie ]]; then
		bash -s -- "$@" <<<"$tresc"
	else
		# shellcheck disable=SC2029 # argumenty rozwijane celowo tutaj, zacytowane przez printf %q
		ssh "${SSH_OPCJE[@]}" "$CEL" "sudo -n bash -s -- $(printf '%q ' "$@")" <<<"$tresc"
	fi
}

# --- Wywołanie -----------------------------------------------------------------------------------

wartosc() { [[ $# -ge 2 && -n $2 ]] || blad_uzycia "opcja $1 wymaga wartości"; }
while (($#)); do
	case $1 in
	--sprawdz) SPRAWDZ=1 ;;
	--wymus) WYMUS=1 ;;
	--zrodlo) wartosc "$@" && ZRODLO=$2 && JAWNE_ZRODLO=1 && shift ;;
	--cel) wartosc "$@" && CEL=$2 && shift ;;
	--klucz) wartosc "$@" && KLUCZ=$2 && shift ;;
	--znane-hosty) wartosc "$@" && ZNANE_HOSTY=$2 && shift ;;
	--cel-magazyn) wartosc "$@" && CEL_MAGAZYN=$2 && JAWNY_CEL_MAGAZYN=1 && shift ;;
	--wystawca) wartosc "$@" && WYSTAWCA=$2 && shift ;;
	--nazwy) wartosc "$@" && NAZWY_LISTA=$2 && shift ;;
	--wlasciciel) wartosc "$@" && WLASCICIEL=$2 && shift ;;
	--przeladuj) wartosc "$@" && PRZELADUJ=$2 && shift ;;
	--gniazdo) wartosc "$@" && GNIAZDO=$2 && shift ;;
	--usluga) wartosc "$@" && USLUGA=$2 && shift ;;
	--dziennik) wartosc "$@" && DZIENNIK=$2 && shift ;;
	-h | --pomoc)
		pomoc
		exit 0
		;;
	*) blad_uzycia "nieznana opcja: $1" ;;
	esac
	shift
done

# Wartości trafiają do ścieżek i do polecenia po stronie celu, więc dopuszczamy tylko bezpieczne
# znaki — bez spacji, cudzysłowów i składników „..”.
WZOR_SCIEZKI='^/[A-Za-z0-9._/-]*$'
WZOR_NAZWY='^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$'
sciezka() {
	[[ $2 =~ $WZOR_SCIEZKI && /$2/ != */../* ]] || blad_uzycia "$1: oczekiwano ścieżki bezwzględnej bez spacji i składników '..', jest: $2"
}
sciezka --zrodlo "$ZRODLO"
sciezka --cel-magazyn "$CEL_MAGAZYN"
sciezka --gniazdo "$GNIAZDO"
[[ $WYSTAWCA =~ ^[A-Za-z0-9][A-Za-z0-9._-]*$ ]] || blad_uzycia "--wystawca: niedozwolona nazwa katalogu: $WYSTAWCA"
[[ $WLASCICIEL =~ ^[a-z_][a-z0-9_-]*:[a-z_][a-z0-9_-]*$ ]] || blad_uzycia "--wlasciciel: oczekiwano konto:grupa, jest: $WLASCICIEL"
[[ $USLUGA =~ ^[A-Za-z0-9@._-]+$ ]] || blad_uzycia "--usluga: niedozwolona nazwa jednostki: $USLUGA"
case $PRZELADUJ in
gniazdo | systemctl | restart | nie) ;;
*) blad_uzycia "--przeladuj: gniazdo, systemctl, restart albo nie — jest: $PRZELADUJ" ;;
esac

IFS=, read -r -a NAZWY <<<"$NAZWY_LISTA"
((${#NAZWY[@]})) || blad_uzycia "--nazwy: pusta lista"
declare -A WIDZIANE=()
for n in "${NAZWY[@]}"; do
	[[ $n =~ $WZOR_NAZWY ]] || blad_uzycia "--nazwy: to nie jest nazwa domeny: '$n'"
	[[ -z ${WIDZIANE[$n]:-} ]] || blad_uzycia "--nazwy: nazwa podana dwa razy: $n"
	WIDZIANE[$n]=1
done

if [[ $CEL == lokalnie ]]; then
	# Próby na atrapie: bez jawnych ścieżek skrypt skopiowałby prawdziwe klucze z magazynu tego
	# serwera w domyślne miejsce — dlatego obie ścieżki muszą być podane wprost.
	((JAWNE_ZRODLO && JAWNY_CEL_MAGAZYN)) || blad_uzycia "--cel lokalnie wymaga jawnych --zrodlo i --cel-magazyn"
	[[ ${ZRODLO%/} != "${CEL_MAGAZYN%/}" ]] || blad_uzycia "--zrodlo i --cel-magazyn wskazują ten sam katalog"
	SSH_OPCJE=()
else
	[[ $CEL =~ ^([A-Za-z0-9._-]+@)?[A-Za-z0-9.-]+$ ]] || blad_uzycia "--cel: oczekiwano konto@host albo lokalnie, jest: $CEL"
	sciezka --klucz "$KLUCZ"
	[[ -f $KLUCZ && -r $KLUCZ ]] || blad_uzycia "--klucz: brak pliku klucza albo brak prawa odczytu: $KLUCZ"
	sciezka --znane-hosty "$ZNANE_HOSTY"
	[[ -r $ZNANE_HOSTY ]] || blad_uzycia "--znane-hosty: brak pliku $ZNANE_HOSTY — dopisz klucz hosta celu po porównaniu odcisku"
	SSH_OPCJE=(-i "$KLUCZ" -o IdentitiesOnly=yes -o BatchMode=yes -o StrictHostKeyChecking=yes
		-o "UserKnownHostsFile=$ZNANE_HOSTY" -o ConnectTimeout=15)
fi

ZRODLO_KAT=${ZRODLO%/}/certificates/$WYSTAWCA
CEL_KAT=${CEL_MAGAZYN%/}/certificates/$WYSTAWCA
[[ -n $DZIENNIK ]] || DZIENNIK=$PROJEKT/.tmp/przeprowadzka/dzienniki/przenies-certyfikaty-$ZNACZNIK.log
mkdir -p "$(dirname "$DZIENNIK")"
exec > >(tee -a "$DZIENNIK") 2>&1

if ((SPRAWDZ)); then TRYB="sprawdzenie (--sprawdz, bez zmian)"; else TRYB="wykonanie"; fi
printf '== Przeniesienie certyfikatów Caddy %s — %s\n' "$ZNACZNIK" "$TRYB"
printf 'Polecenie: %q' "${BASH_SOURCE[0]}"
((${#ARGUMENTY[@]} == 0)) || printf ' %q' "${ARGUMENTY[@]}"
printf '\nDziennik:  %s\n' "$DZIENNIK"
printf 'Źródło:    %s\n' "$ZRODLO_KAT"
printf 'Cel:       %s:%s (właściciel %s, katalogi 700, pliki 600)\n' "$CEL" "$CEL_KAT" "$WLASCICIEL"

# --- Źródło -----------------------------------------------------------------------------------

declare -A Z_DATA=() Z_EPOKA=() Z_ODCISK=()
# Czyta certyfikaty źródła (pliki .crt są publiczne). Klucza nie czyta — sprawdza tylko, że jest
# i da się go odczytać. Braki wypisuje i liczy w BRAKI_ZRODLA.
czytaj_zrodlo() {
	local n k plik data odcisk
	BRAKI_ZRODLA=0
	for n in "${NAZWY[@]}"; do
		k=$ZRODLO_KAT/$n
		for plik in "$k/$n.crt" "$k/$n.key" "$k/$n.json"; do
			if [[ ! -f $plik || ! -r $plik ]]; then
				info "$n: brak pliku albo brak prawa odczytu: $plik"
				BRAKI_ZRODLA=$((BRAKI_ZRODLA + 1))
			fi
		done
		[[ -r $k/$n.crt ]] || continue
		data=$(openssl x509 -noout -enddate -in "$k/$n.crt" 2>/dev/null) || data=
		odcisk=$(openssl x509 -noout -fingerprint -sha256 -in "$k/$n.crt" 2>/dev/null) || odcisk=
		if [[ -z $data || -z $odcisk ]]; then
			info "$n: $k/$n.crt nie jest czytelnym certyfikatem"
			BRAKI_ZRODLA=$((BRAKI_ZRODLA + 1))
			continue
		fi
		# -checkhost kończy się zerem także przy niezgodności — liczy się tylko jego komunikat.
		if ! openssl x509 -noout -checkhost "$n" -in "$k/$n.crt" 2>/dev/null | grep -q 'does match'; then
			info "$n: certyfikat w $k nie obejmuje nazwy $n"
			BRAKI_ZRODLA=$((BRAKI_ZRODLA + 1))
			continue
		fi
		Z_DATA[$n]=${data#notAfter=}
		Z_EPOKA[$n]=$(epoka "${Z_DATA[$n]}")
		Z_ODCISK[$n]=${odcisk#*=}
	done
}

krok "Źródło: certyfikaty do przeniesienia (${#NAZWY[@]})"
[[ -d $ZRODLO && -r $ZRODLO && -x $ZRODLO ]] || blad "brak dostępu do magazynu $ZRODLO — uruchom jako jego właściciel (na starym serwerze: admin)"
[[ -d $ZRODLO_KAT ]] || blad "brak katalogu wystawcy $ZRODLO_KAT"
czytaj_zrodlo
((BRAKI_ZRODLA == 0)) || blad "źródło niekompletne (braki: $BRAKI_ZRODLA) — niczego nie zmieniono"
TERAZ=$(date -u +%s)
for n in "${NAZWY[@]}"; do
	printf '   %-26s ważny do %s\n' "$n" "${Z_DATA[$n]}"
	((Z_EPOKA[$n] > TERAZ)) || uwaga "$n: certyfikat źródła już wygasł — sprawdź odnawianie w starym Caddy"
done

# Wszystko, czego skrypt nie przenosi, wypisujemy wprost — dziennik ma to pokazać czarno na białym.
wpisy() { find "$1" -mindepth 1 -maxdepth 1 -printf '%f\n' 2>/dev/null | LC_ALL=C sort; }
krok "Źródło: pomijam (nie kopiuję)"
INNE=()
while IFS= read -r wpis; do
	case $wpis in
	certificates) ;;
	acme) info "acme/ — konto ACME wspólne z produktami kancelaryjnymi: jego klucz daje władzę nad ich certyfikatami (także unieważnienie); nowy Caddy zakłada własne konto" ;;
	*) if [[ -d $ZRODLO/$wpis ]]; then INNE+=("$wpis/"); else INNE+=("$wpis"); fi ;;
	esac
done < <(wpisy "$ZRODLO")
((${#INNE[@]} == 0)) || info "${INNE[*]} — stan pracy starego Caddy (nowy prowadzi własny)"
INNE=()
while IFS= read -r wpis; do
	[[ $wpis == "$WYSTAWCA" ]] || INNE+=("certificates/$wpis/")
done < <(wpisy "${ZRODLO%/}/certificates")
((${#INNE[@]} == 0)) || info "${INNE[*]} — inny wystawca"
INNE=()
while IFS= read -r wpis; do
	[[ -n ${WIDZIANE[$wpis]:-} ]] || INNE+=("$wpis")
done < <(wpisy "$ZRODLO_KAT")
((${#INNE[@]} == 0)) || info "certificates/$WYSTAWCA/: ${INNE[*]} — nazwy spoza listy"

# --- Cel ------------------------------------------------------------------------------------------

declare -A C_STAN=() C_DATA=() C_ODCISK=() C_PARA=() C_PRAWA=()
# Odczytuje stan celu (tylko odczyt). Argument „tak” dokłada kontrolę pary klucz–certyfikat.
czytaj_cel() {
	local wyjscie rodzaj a b c d e f
	C_STAN=() C_DATA=() C_ODCISK=() C_PARA=() C_PRAWA=()
	wyjscie=$(na_celu cel_stan "$CEL_MAGAZYN" "$WYSTAWCA" "$WLASCICIEL" "$1" "${NAZWY[@]}") ||
		blad "nie udało się odczytać stanu celu $CEL (ssh, sudo -n albo openssl po stronie celu)"
	while IFS='|' read -r rodzaj a b c d e f; do
		case $rodzaj in
		konto) CEL_KONTO=$a ;;
		grupa) CEL_GRUPA=$a ;;
		magazyn) CEL_MAG=$a ;;
		rodzice) CEL_RODZICE=$a ;;
		nazwa)
			C_STAN[$a]=$b
			C_DATA[$a]=${c:-}
			C_ODCISK[$a]=${d:-}
			C_PARA[$a]=${e:-}
			C_PRAWA[$a]=${f:-}
			;;
		esac
	done <<<"$wyjscie"
}

krok "Cel: stan magazynu"
CEL_KONTO='' CEL_GRUPA='' CEL_MAG='' CEL_RODZICE=''
czytaj_cel nie
info "konto ${WLASCICIEL%%:*}: $CEL_KONTO, grupa ${WLASCICIEL#*:}: $CEL_GRUPA, magazyn $CEL_MAGAZYN: $CEL_MAG"
[[ $CEL_KONTO == jest && $CEL_GRUPA == jest ]] || blad "na celu brak konta lub grupy $WLASCICIEL — najpierw instalacja Caddy (W1 pkt 5g)"
[[ $CEL_MAG == jest ]] || blad "na celu brak magazynu $CEL_MAGAZYN — najpierw instalacja Caddy (W1 pkt 5g)"

KOPIUJ=()
POMIJAM=()
for n in "${NAZWY[@]}"; do
	if [[ ${C_STAN[$n]:-brak} != jest ]]; then
		opis="brak na celu → kopiuję"
		KOPIUJ+=("$n")
	elif [[ ${C_ODCISK[$n]} == "${Z_ODCISK[$n]}" ]]; then
		opis="ten sam certyfikat → dosyłam tylko różnice (metadane, prawa)"
		KOPIUJ+=("$n")
	elif [[ -z ${C_DATA[$n]} ]]; then
		opis="certyfikat nieczytelny → zastępuję"
		KOPIUJ+=("$n")
	elif (($(epoka "${C_DATA[$n]}") > Z_EPOKA[$n])) && ((!WYMUS)); then
		opis="na celu NOWSZY (ważny do ${C_DATA[$n]}) → pomijam; nadpisze go dopiero --wymus"
		POMIJAM+=("$n")
	else
		opis="na celu ważny do ${C_DATA[$n]} → zastępuję"
		KOPIUJ+=("$n")
	fi
	printf '   %-26s %s\n' "$n" "$opis"
done

# rsync wyłącznie katalogów z KOPIUJ, a w nich tylko <nazwa>.crt, .key i .json; po stronie celu
# jako root (sudo -n rsync), z właścicielem Caddy i prawami 700/600. Pliki mają po kilka KB, więc
# porównanie po treści (--checksum) nic nie kosztuje. Dodatkowe opcje — z argumentów.
kopiuj() {
	local opcje=(-rpt --checksum --chown="$WLASCICIEL" '--chmod=D0700,F0600' --itemize-changes) zrodla=() n
	for n in "${KOPIUJ[@]}"; do
		opcje+=(--include="/$n/" --include="/$n/$n.crt" --include="/$n/$n.key" --include="/$n/$n.json")
		zrodla+=("$ZRODLO_KAT/$n")
	done
	opcje+=(--exclude='*' "$@")
	if [[ $CEL == lokalnie ]]; then
		rsync "${opcje[@]}" "${zrodla[@]}" "$CEL_KAT/"
	else
		rsync "${opcje[@]}" -e "ssh ${SSH_OPCJE[*]}" --rsync-path="sudo -n rsync" "${zrodla[@]}" "$CEL:$CEL_KAT/"
	fi
}

case $PRZELADUJ in
gniazdo) OPIS_PRZELADOWANIA="gniazdo $GNIAZDO (GET /config/, POST /load z Cache-Control: must-revalidate)" ;;
systemctl) OPIS_PRZELADOWANIA="systemctl reload $USLUGA" ;;
restart) OPIS_PRZELADOWANIA="systemctl restart $USLUGA" ;;
nie) OPIS_PRZELADOWANIA="bez przeładowania (--przeladuj nie)" ;;
esac
KOMUNIKAT_POMINIETYCH="na celu nowszy certyfikat niż w źródle: ${POMIJAM[*]:-} — nie nadpisuję; jeśli certyfikat ze starego serwera ma go zastąpić: --wymus"

# --- Plan (--sprawdz) ------------------------------------------------------------------------

if ((SPRAWDZ)); then
	krok "Plan (niczego nie zmieniam)"
	info "1. na celu: install -d -o ${WLASCICIEL%%:*} -g ${WLASCICIEL#*:} -m 0700 ${CEL_MAGAZYN%/}/certificates $CEL_KAT"
	info "2. rsync — katalogi nazw: ${#KOPIUJ[@]} (w każdym tylko <nazwa>.crt, .key, .json); podgląd zmian:"
	if ((${#KOPIUJ[@]})); then
		podglad=$(kopiuj --dry-run) || blad "podgląd rsync nie powiódł się (połączenie albo sudo -n rsync po stronie celu)"
		if [[ -n $podglad ]]; then
			printf '%s\n' "$podglad" | sed 's/^/      /'
		else
			info "   (bez zmian — pliki na celu są aktualne)"
		fi
	fi
	info "3. kontrola: data ważności na celu = źródła (openssl x509 -enddate), odcisk SHA-256, klucz ↔ certyfikat, właściciel i prawa"
	info "4. przeładowanie Caddy: $OPIS_PRZELADOWANIA"
	[[ $PRZELADUJ == nie ]] || info "5. jaki certyfikat Caddy podaje na $ADRES_TLS (ostrzeżenie, nie błąd)"
	if ((${#POMIJAM[@]})); then
		printf '\n== Sprawdzenie zakończone — UWAGA: %s\n' "$KOMUNIKAT_POMINIETYCH"
		exit 1
	fi
	printf '\n== Sprawdzenie zakończone: plan wykonalny, niczego nie zmieniono.\n'
	exit 0
fi

# --- Wykonanie ------------------------------------------------------------------------------

krok "Kopiowanie (katalogi nazw: ${#KOPIUJ[@]})"
if ((${#KOPIUJ[@]})); then
	na_celu cel_przygotuj "$CEL_MAGAZYN" "$WYSTAWCA" "$WLASCICIEL" || blad "nie udało się przygotować katalogów na celu"
	wynik=$(kopiuj) || blad "rsync nie powiódł się — Caddy nie przeładowany; uruchom ponownie (kopia jest powtarzalna)"
	if [[ -n $wynik ]]; then printf '%s\n' "$wynik" | sed 's/^/   /'; else info "bez zmian — pliki na celu są aktualne"; fi
else
	info "nic do skopiowania"
fi

# Źródło czytamy jeszcze raz: stary Caddy mógł w międzyczasie odnowić certyfikat.
krok "Kontrola: cel = źródło"
czytaj_zrodlo
((BRAKI_ZRODLA == 0)) || blad "źródło zmieniło się w trakcie (braki: $BRAKI_ZRODLA) — uruchom ponownie"
czytaj_cel tak
BLEDY=0
OCZEKIWANE_PRAWA="$WLASCICIEL:700,$WLASCICIEL:600,$WLASCICIEL:600,$WLASCICIEL:600"
if [[ $CEL_RODZICE != "$WLASCICIEL:700,$WLASCICIEL:700" ]]; then
	info "katalogi certificates/ i $WYSTAWCA/: $CEL_RODZICE (oczekiwano $WLASCICIEL:700 dla obu)"
	BLEDY=$((BLEDY + 1))
fi
for n in "${NAZWY[@]}"; do
	problemy=()
	if [[ ${C_STAN[$n]:-brak} != jest ]]; then
		problemy+=("brak certyfikatu na celu")
	else
		[[ ${C_PARA[$n]} == zgodna ]] || problemy+=("klucz nie pasuje do certyfikatu")
		[[ ${C_PRAWA[$n]} == "$OCZEKIWANE_PRAWA" ]] || problemy+=("właściciel i prawa: ${C_PRAWA[$n]:-brak pliku} (oczekiwano $OCZEKIWANE_PRAWA)")
		if [[ ${C_DATA[$n]} != "${Z_DATA[$n]}" || ${C_ODCISK[$n]} != "${Z_ODCISK[$n]}" ]]; then
			problemy+=("inny certyfikat niż w źródle")
		fi
	fi
	printf '   %-26s źródło: %s | cel: %s\n' "$n" "${Z_DATA[$n]}" "${C_DATA[$n]:-brak}"
	if ((${#problemy[@]} == 0)); then
		info "   OK — ten sam certyfikat, klucz zgodny, $WLASCICIEL 700/600"
	elif [[ " ${POMIJAM[*]:-} " == *" $n "* ]]; then
		info "   POMINIĘTY — na celu nowszy certyfikat (${problemy[*]})"
	else
		opis=$(printf '%s; ' "${problemy[@]}")
		info "   BŁĄD — ${opis%; }"
		BLEDY=$((BLEDY + 1))
	fi
done
((BLEDY == 0)) || blad "kontrola nie przeszła (błędy: $BLEDY) — Caddy nie przeładowany; uruchom ponownie (kopia jest powtarzalna)"

if [[ $PRZELADUJ != nie ]]; then
	krok "Przeładowanie Caddy: $OPIS_PRZELADOWANIA"
	na_celu cel_przeladuj "$PRZELADUJ" "$GNIAZDO" "$USLUGA" | sed 's/^/   /' ||
		blad "przeładowanie Caddy nie powiodło się — certyfikaty są już w magazynie celu; spróbuj --przeladuj systemctl albo restart"

	# Ostrzeżenie, nie błąd: przed G4 Caddy może jeszcze podawać poprzednio wczytany certyfikat.
	krok "Co Caddy podaje na $ADRES_TLS"
	podawane=$(na_celu cel_podawane "$ADRES_TLS" "${NAZWY[@]}") || podawane=
	declare -A PODAJE=()
	while IFS='|' read -r rodzaj nazwa data; do
		if [[ $rodzaj == podaje ]]; then PODAJE[$nazwa]=$data; fi
	done <<<"$podawane"
	for n in "${NAZWY[@]}"; do
		data=${PODAJE[$n]:-}
		if [[ -z $data ]]; then
			printf '   %-26s nie podaje certyfikatu — czy witryna tej nazwy jest w konfiguracji Caddy?\n' "$n"
		elif [[ $data == "${Z_DATA[$n]}" ]]; then
			printf '   %-26s podaje certyfikat ze źródła (ważny do %s)\n' "$n" "$data"
		else
			printf '   %-26s podaje inny certyfikat (ważny do %s) — podmieni go przegląd odnowień albo --przeladuj restart\n' "$n" "$data"
		fi
	done
fi

if ((${#POMIJAM[@]})); then
	printf '\n== Zakończono — UWAGA: %s\n' "$KOMUNIKAT_POMINIETYCH"
	exit 1
fi
printf '\n== Zakończono: na celu te same certyfikaty co w źródle (nazwy: %s).\n' "${#NAZWY[@]}"
