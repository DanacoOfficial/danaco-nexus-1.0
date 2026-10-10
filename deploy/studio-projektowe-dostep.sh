#!/usr/bin/env bash
# Dostęp usługi stref środowisk (konto danaco-srodowiska) do projektów klientów etapu, żeby studio projektowe
# mogło zamontować wskazany przez Nexusa katalog projektu w piaskownicy tylko do odczytu.
#
#   sudo deploy/studio-projektowe-dostep.sh <NEXUS_UZYTKOWNICY_DIR etapu>
#
# Pośrednik widzi wyłącznie katalog `kod` (projekty modułu Kod) wskazanego etapu: przejście przez katalogi
# nadrzędne i odczyt drzewa `kod` bez wykazu właścicieli `.wlasciciele.*`. Wpis domyślny (default ACL)
# obejmuje projekty zakładane później. Skrypt jest idempotentny; nie zmienia właściciela ani trybów plików.
set -euo pipefail

KONTO="${STUDIO_KONTO_POSREDNIKA:-danaco-srodowiska}"
uzytkownicy="${1:-}"

if [ -z "$uzytkownicy" ] || [ ! -d "$uzytkownicy/kod" ]; then
    echo "Użycie: $0 <NEXUS_UZYTKOWNICY_DIR etapu> (katalog z podkatalogiem kod)" >&2
    exit 2
fi
if [ "$(id -u)" -ne 0 ]; then
    echo "Skrypt zmienia ACL katalogów danych etapu — uruchom przez sudo." >&2
    exit 2
fi
if ! id -u "$KONTO" >/dev/null 2>&1; then
    echo "Nie ma konta $KONTO — usługa stref środowisk nie jest zainstalowana." >&2
    exit 2
fi

uzytkownicy="$(readlink -f "$uzytkownicy")"
kod="$uzytkownicy/kod"

# Przejście do kod: wpis x na każdym katalogu nadrzędnym, którego konto jeszcze nie przechodzi.
katalog="$uzytkownicy"
while [ "$katalog" != "/" ]; do
    if ! sudo -n -u "$KONTO" test -x "$katalog"; then
        setfacl -m "u:$KONTO:x" "$katalog"
    fi
    katalog="$(dirname "$katalog")"
done

# Odczyt drzewa kod (X: wykonanie tylko na katalogach) i dziedziczenie przez nowe projekty; wykazy właścicieli pomijamy.
find "$kod" -mindepth 0 -not -name '.wlasciciele.*' -not -path '*/.wlasciciele.*' -exec setfacl -m "u:$KONTO:rX" {} +
find "$kod" -type d -exec setfacl -d -m "u:$KONTO:rX" {} +
echo "Konto $KONTO ma odczyt projektów w $kod."
