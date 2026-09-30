#!/usr/bin/env bash
# Zmiany serwera z rundy 3 (30.09.2026), których nie da się przenieść jako pliki pakietu: prawa blokady Fluttera.
# Idempotentny: sudo bash zmiany-poza-plikami-r3.sh   (ponowne uruchomienie nic nie zmienia).
#
# Blokada SDK Fluttera (bin/cache/lockfile) jest pustym plikiem, który skrypt `flutter` otwiera do zapisu. Wcześniej
# miała prawa o+rw (kompromis W4: proces bez grupy programy-zapis, np. sesja agenta uruchomiona przed dopisaniem konta
# do grupy, nie mógł jej otworzyć). Docelowo: root:programy-zapis 0664 jak sąsiedzi (o tylko do odczytu), a zapis dla
# takiego procesu daje wpis ACL nazwanego konta – tak samo zabezpieczone są pliki rejestru katalogu (user:admin:rwx).
# Wpisy ACL dostają bieżący członkowie grupy programy-zapis; nowe konto dopisane do grupy: uruchom skrypt ponownie.
set -euo pipefail
[ "$(id -u)" -eq 0 ] || { echo "Uruchom jako root: sudo bash $0" >&2; exit 1; }
KORZEN=${DANACO_KORZEN:-/danaco}
L=$KORZEN/programy/kod/flutter/bin/cache/lockfile

[ -e "$L" ] || install -D -m 0664 -o root -g programy-zapis /dev/null "$L"
chown root:programy-zapis "$L"
setfacl -b "$L"
for konto in $(getent group programy-zapis | cut -d: -f4 | tr ',' ' '); do
  id -u "$konto" > /dev/null 2>&1 && setfacl -m "u:$konto:rw" "$L"
done
chmod 0664 "$L"   # przy ACL ustawia też maskę na rw-, więc wpisy kont działają
stat -c 'lockfile Fluttera: %A (%a) %U:%G' "$L"
getfacl -p -s "$L" 2>/dev/null | grep -v '^#' || true
