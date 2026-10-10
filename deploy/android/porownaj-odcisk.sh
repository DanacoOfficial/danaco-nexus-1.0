#!/usr/bin/env bash
# Czy klucz w magazynie podpisu APK to ten, którym podpisano opublikowaną aplikację (Z49).
#
#   deploy/android/porownaj-odcisk.sh [katalog kluczy]   (domyślnie $KLUCZE jak w buduj-apk.sh)
#
# Uruchamia właściciel klucza (D24): skrypt czyta hasło z keystore.properties do pliku
# tymczasowego 600 i podaje je keytool przez -storepass:file — hasło nie trafia do argumentów
# procesów, na ekran ani do dziennika. Wypisuje wyłącznie publiczny odcisk SHA-256 certyfikatu
# i wynik porównania z deploy/android/odcisk-certyfikatu.txt (NEXUS_ODCISK_PLIK).
# Kod 0 — zgodny, 1 — niezgodny albo brak plików.
set -euo pipefail

KATALOG_SKRYPTU="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
KLUCZE="${1:-${KLUCZE:-/danaco-nexus/danaco-projects/danaco-nexus-1.0/environments/production/nexus/config/android-keystore}}"
ODCISK_PLIK="${NEXUS_ODCISK_PLIK:-$KATALOG_SKRYPTU/odcisk-certyfikatu.txt}"
KEYTOOL="${KEYTOOL:-/danaco-nexus/danaco-programs/kod/java/jdk-21/bin/keytool}"
ALIAS="${NEXUS_KLUCZ_ALIAS:-nexus}"

WLASCIWOSCI="$KLUCZE/keystore.properties"
MAGAZYN="$KLUCZE/nexus-release.jks"
for plik in "$WLASCIWOSCI" "$MAGAZYN" "$ODCISK_PLIK"; do
  [ -f "$plik" ] || { echo "Nie ma pliku $plik." >&2; exit 1; }
done
OCZEKIWANY="$(grep -v '^#' "$ODCISK_PLIK" | tr -d ' :\n' | tr 'A-F' 'a-f')"

TYMCZASOWY="$(mktemp -d)"
trap 'rm -rf "$TYMCZASOWY"' EXIT
chmod 700 "$TYMCZASOWY"
( umask 077; sed -n 's/^storePassword=//p' "$WLASCIWOSCI" | head -n 1 | tr -d '\n' > "$TYMCZASOWY/haslo" )
[ -s "$TYMCZASOWY/haslo" ] || { echo "W $WLASCIWOSCI nie ma storePassword." >&2; exit 1; }

"$KEYTOOL" -list -v -keystore "$MAGAZYN" -alias "$ALIAS" -storepass:file "$TYMCZASOWY/haslo" \
  > "$TYMCZASOWY/lista" 2>&1 || { echo "keytool nie odczytał magazynu (alias $ALIAS)." >&2; exit 1; }
ODCISK="$(sed -n 's/^[[:space:]]*SHA256: *//p' "$TYMCZASOWY/lista" | head -n 1 | tr -d ' :' | tr 'A-F' 'a-f')"
[ -n "$ODCISK" ] || { echo "keytool nie podał odcisku SHA-256 certyfikatu." >&2; exit 1; }

echo "odcisk certyfikatu w magazynie: $ODCISK"
echo "odcisk opublikowanej aplikacji: $OCZEKIWANY"
if [ "$ODCISK" = "$OCZEKIWANY" ]; then
  echo "zgodny — tym kluczem da się wydać aktualizację"
  exit 0
fi
echo "NIEZGODNY — APK podpisane tym kluczem nie zainstaluje się jako aktualizacja opublikowanej aplikacji"
exit 1
