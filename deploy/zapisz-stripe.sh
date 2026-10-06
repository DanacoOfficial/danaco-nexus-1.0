#!/usr/bin/env bash
# Wpina sprzedaż: zapisuje klucze Stripe i identyfikatory cen, sprawdza je i restartuje API.
#
# Sprzedaż jest w produkcie gotowa — plany, kredyty, doładowania, faktury, kupony, portal
# rozliczeniowy i webhooki. Nie działa, dopóki serwer nie ma poświadczeń konta Stripe:
# `sprzedaz_aktywna` jest wtedy fałszem i interfejs pokazuje „powiadom mnie” zamiast
# przycisku zakupu. Ten skrypt zamyka tę lukę bez ręcznej edycji plików.
#
# Skrypt przyjmuje klucze prawdziwe (`sk_live_…`) i testowe (`sk_test_…`) — decyduje
# właściciel. Prawdziwe znaczy prawdziwe płatności od pierwszego zakupu; testowe pozwalają
# przeklikać ścieżkę kartami testowymi, ale nie sprawdzają, czy ktoś naprawdę zapłaci.
#
#   sudo deploy/zapisz-stripe.sh
#
# Skrypt pyta o wartości i niczego nie wypisuje na ekran ani do historii powłoki. Działa jako root
# (zapis i restart API) albo jako konto usług (sam zapis; restart zleca rootowi). Pliki sekretów
# i nexus.env należą zawsze do konta usług i mają prawa 600 od pierwszej chwili — plik roota
# nie dałby się przeczytać aplikacji ani deploy/nexus-cli.sh.
#
# Parametry instalacji (opcjonalne; domyślnie produkcja ns341156): NEXUS_PLATNOSCI_STRIPE_KLUCZ_PLIK
# i NEXUS_PLATNOSCI_WEBHOOK_SEKRET_PLIK — pliki sekretów, te same, które czyta aplikacja,
# NEXUS_ENV_PLIK — plik środowiska usług, do którego trafiają wpisy, NEXUS_USLUGA_UZYTKOWNIK — konto
# usług. sudo czyści środowisko:  sudo env NEXUS_…=… deploy/zapisz-stripe.sh

set -euo pipefail
umask 077

USLUGA_UZYTKOWNIK="${NEXUS_USLUGA_UZYTKOWNIK:-danaco-nexus}"
KONFIGURACJA=/danaco-projects/danaco-nexus-1.0/nexus/produkcja/konfiguracja
KLUCZ_PLIK="${NEXUS_PLATNOSCI_STRIPE_KLUCZ_PLIK:-$KONFIGURACJA/stripe-klucz}"
WEBHOOK_PLIK="${NEXUS_PLATNOSCI_WEBHOOK_SEKRET_PLIK:-$KONFIGURACJA/stripe-webhook}"
ENV_PLIK="${NEXUS_ENV_PLIK:-$KONFIGURACJA/nexus.env}"

if [ "$(id -u)" -ne 0 ] && [ "$(id -un)" != "$USLUGA_UZYTKOWNIK" ]; then
  echo "Uruchom jako root (sudo $0) albo jako $USLUGA_UZYTKOWNIK — inne konto zostawiłoby pliki, których usługi nie przeczytają." >&2
  exit 1
fi
[ -f "$ENV_PLIK" ] || { echo "Nie ma pliku środowiska $ENV_PLIK — zakłada go administrator (platforma/kontrole repozytorium głównego)." >&2; exit 1; }

# Wpisy trafiają do nexus.env w cudzysłowach, a deploy/nexus-cli.sh wczytuje plik poleceniem `.`:
# w cudzysłowie powłoka nadal rozwija $, ` i \, a cudzysłów kończy wartość. Dozwolony jest tylko
# zapis cennika i ścieżek: litery, cyfry i znaki _ - . : ; = , /.
sprawdz_wartosc() {
  if [[ ! "$2" =~ ^[A-Za-z0-9_./:\;=,-]*$ ]]; then
    echo "$1: niedozwolone znaki (dozwolone: litery, cyfry i _ - . : ; = , /). Nic nie zapisano." >&2
    exit 1
  fi
}
sprawdz_wartosc "Plik klucza" "$KLUCZ_PLIK"
sprawdz_wartosc "Plik sekretu webhooka" "$WEBHOOK_PLIK"

# Pliki tymczasowe zapisu: po przerwaniu skryptu nie zostają obok sekretów.
TYMCZASOWE=()
trap 'rm -f "${TYMCZASOWE[@]}"' EXIT

czytaj_tajne() {
  local zmienna="$1" pytanie="$2" wartosc=""
  printf '%s: ' "$pytanie" >&2
  read -rs wartosc
  printf '\n' >&2
  printf -v "$zmienna" '%s' "$wartosc"
}

echo "=== Wpięcie sprzedaży Stripe ==="
echo "Klucze i ceny bierzesz z panelu Stripe — z tego trybu, w którym chcesz sprzedawać." >&2
echo >&2

czytaj_tajne KLUCZ "Klucz tajny (sk_live_… do sprzedaży, sk_test_… do przeklikania)"
[ -n "$KLUCZ" ] || { echo "Bez klucza tajnego sprzedaż się nie włączy." >&2; exit 1; }
case "$KLUCZ" in
  sk_test_*|sk_live_*|rk_test_*|rk_live_*) ;;
  *) echo "To nie wygląda na klucz tajny Stripe (oczekiwane sk_test_… albo sk_live_…)." >&2; exit 1 ;;
esac

czytaj_tajne WEBHOOK "Sekret webhooka (whsec_…, można pominąć na start)"

echo >&2
echo "Identyfikatory cen — zapis: plan:okres=price_… oddzielone średnikiem." >&2
echo "Przykład: osobisty:miesiac=price_A;osobisty:rok=price_B;pro:miesiac=price_C" >&2
printf 'Ceny: ' >&2
read -r CENY

echo >&2
echo "Kwoty w groszach, tym samym zapisem — muszą zgadzać się z cenami w Stripe." >&2
echo "Przykład: osobisty:miesiac=2900;osobisty:rok=29000" >&2
printf 'Kwoty: ' >&2
read -r KWOTY
sprawdz_wartosc "Ceny" "$CENY"
sprawdz_wartosc "Kwoty" "$KWOTY"

# Zapis przez plik tymczasowy w katalogu celu i mv: plik ma prawa 600 od utworzenia (umask 077),
# przerwany zapis nie zostawia okrojonego pliku, a dowiązanie w miejscu celu jest podmieniane,
# a nie zapisywane na wskroś. Treść przychodzi na standardowe wejście.
zapisz_plik() {
  local cel="$1" tmp
  mkdir -p "$(dirname "$cel")"
  tmp="$(mktemp "$cel.XXXXXX")"
  TYMCZASOWE+=("$tmp")
  cat > "$tmp"
  if [ "$(id -u)" -eq 0 ]; then
    chown "$USLUGA_UZYTKOWNIK:" "$tmp"
  fi
  mv -f "$tmp" "$cel"
}
zapisz_sekret() {
  [ -n "$2" ] || return 0
  printf '%s' "$2" | zapisz_plik "$1"
  echo "  zapisano $(basename "$1")" >&2
}
zapisz_sekret "$KLUCZ_PLIK" "$KLUCZ"
zapisz_sekret "$WEBHOOK_PLIK" "$WEBHOOK"

# Wartość idzie w cudzysłowach: cennik ma postać `kod:okres=price_…;kod:okres=price_…`, a średnik
# bez cudzysłowu rozcina wiersz przy `source` — tak przestały działać wszystkie polecenia
# `deploy/nexus-cli.sh`. systemd czyta cudzysłowy poprawnie i je zdejmuje.
ustaw_env() {
  { grep -v "^${1}=" "$ENV_PLIK" || true; printf '%s="%s"\n' "$1" "$2"; } | zapisz_plik "$ENV_PLIK"
}
ustaw_env NEXUS_PLATNOSCI_STRIPE_KLUCZ_PLIK "$KLUCZ_PLIK"
[ -n "$WEBHOOK" ] && ustaw_env NEXUS_PLATNOSCI_WEBHOOK_SEKRET_PLIK "$WEBHOOK_PLIK"
[ -n "$CENY" ] && ustaw_env NEXUS_PLATNOSCI_CENY "$CENY"
[ -n "$KWOTY" ] && ustaw_env NEXUS_PLATNOSCI_KWOTY "$KWOTY"

echo >&2
echo "-- restart API" >&2
if ! systemctl restart danaco-nexus-api.service 2>/dev/null; then
  echo "Zapisano, ale restart API wymaga roota: sudo systemctl restart danaco-nexus-api.service — potem sprawdź cennik." >&2
  exit 3
fi
sleep 4

echo "-- sprawdzenie" >&2
ADRES="${NEXUS_PUBLIC_URL:-https://danaco-nexus.pl}"
STAN="$(curl -sf "$ADRES/api/platnosci/cennik" | grep -o '"sprzedaz_aktywna":[a-z]*' || true)"
if [ "$STAN" = '"sprzedaz_aktywna":true' ]; then
  echo "Sprzedaż włączona — cennik pokazuje przyciski zakupu." >&2
else
  echo "Sprzedaż nadal wyłączona. Sprawdź dziennik: journalctl -u danaco-nexus-api -n 50" >&2
  exit 1
fi
