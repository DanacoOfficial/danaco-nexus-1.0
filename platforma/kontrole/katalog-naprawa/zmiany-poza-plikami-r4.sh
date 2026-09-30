#!/usr/bin/env bash
# Zmiany serwera z rundy 4 (30.09.2026), których nie da się przenieść jako pliki pakietu: prawa zapisu Fluttera
# do sprawdzenia wersji. Idempotentny: sudo bash zmiany-poza-plikami-r4.sh   (ponowne uruchomienie nic nie zmienia).
#
# `flutter --version` raz na kilka dni sprawdza wersję zdalną (`git fetch --tags` w kopii SDK) i zapisuje stempel
# bin/cache/flutter_version_check.stamp. Kopia SDK była własnością root:root, więc konto spoza roota dostawało
# „nie można otworzyć .git/FETCH_HEAD” i kod 255 polecenia fetch, a bin/cache bez wpisów ACL nie przyjmował stempla
# od sesji uruchomionej przed dopisaniem konta do grupy programy-zapis.
#
#   .git         grupa programy-zapis, g+rw (katalogi 2775) bez config i hooks; dla każdego konta grupy
#                wpis ACL (rw, a na katalogach także domyślny), bo sesja sprzed dopisania do grupy jej nie ma;
#                core.sharedRepository=group, żeby obiekty i referencje pobrane przez fetch zostawały dostępne dla grupy
#   bin/cache    pliki i katalog bin/cache: ACL kont grupy (rw / rwx, katalog także domyślny); podkatalogi artefaktów
#                (artifacts, dart-sdk, flutter_web_sdk) bez zmian – sprawdzenie wersji w nich nie pisze
# Nowe konto dopisane do grupy programy-zapis: uruchom skrypt ponownie.
set -euo pipefail
[ "$(id -u)" -eq 0 ] || { echo "Uruchom jako root: sudo bash $0" >&2; exit 1; }
KORZEN=${DANACO_KORZEN:-/danaco}
F=$KORZEN/programy/kod/flutter
[ -d "$F/.git" ] || { echo "brak SDK Fluttera w $F – pomijam"; exit 0; }
G=$F/.git
C=$F/bin/cache
KONTA=()
for konto in $(getent group programy-zapis | cut -d: -f4 | tr ',' ' '); do
  id -u "$konto" > /dev/null 2>&1 && KONTA+=("$konto")
done

# Zapisywalne są katalogi i pliki .git poza config i hooks (kod uruchamiany przez git).
wybierz() { # $1 = d albo f
  find "$G" \( -path "$G/hooks" -o -path "$G/config" \) -prune -o -type "$1" -print0
}

chgrp -R programy-zapis "$G"
wybierz d | xargs -0 -r chmod 2775
wybierz f | xargs -0 -r chmod g+rw
chmod g-w "$G/config"
git config --file "$G/config" core.sharedRepository group

for konto in "${KONTA[@]}"; do
  wybierz d | xargs -0 -r setfacl -m "u:$konto:rwx" -m "d:u:$konto:rwx"
  wybierz f | xargs -0 -r setfacl -m "u:$konto:rw"
  find "$C" -maxdepth 1 -type f -print0 | xargs -0 -r setfacl -m "u:$konto:rw"
  setfacl -m "u:$konto:rwx" -m "d:u:$konto:rwx" "$C"
done

stat -c '.git: %A %U:%G' "$G"
stat -c 'FETCH_HEAD: %A %U:%G' "$G/FETCH_HEAD"
getfacl -p -s "$G/FETCH_HEAD" 2>/dev/null | grep '^user:' || true
