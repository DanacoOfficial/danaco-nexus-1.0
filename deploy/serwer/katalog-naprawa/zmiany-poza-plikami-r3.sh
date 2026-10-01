#!/usr/bin/env bash
# Zmiany serwera z rundy 3 (30.09.2026), których nie da się przenieść jako pliki pakietu: prawa blokady Fluttera
# oraz nakładki bin/flutter i bin/dart w miejscu dowiązań do SDK (wgraj.sh nie nadpisuje dowiązań).
# Idempotentny: sudo bash zmiany-poza-plikami-r3.sh   (ponowne uruchomienie nic nie zmienia).
#
# Blokada SDK Fluttera (bin/cache/lockfile) jest pustym plikiem, który skrypt `flutter` otwiera do zapisu. Wcześniej
# miała prawa o+rw (kompromis W4: proces bez grupy programy-zapis, np. sesja agenta uruchomiona przed dopisaniem konta
# do grupy, nie mógł jej otworzyć). Docelowo: root:programy-zapis 0664 jak sąsiedzi (o tylko do odczytu), a zapis dla
# takiego procesu daje wpis ACL nazwanego konta – tak samo zabezpieczone są pliki rejestru katalogu (user:admin:rwx).
# Wpisy ACL dostają bieżący członkowie grupy programy-zapis; nowe konto dopisane do grupy: uruchom skrypt ponownie.
set -euo pipefail
Z=$(cd "$(dirname "$0")" && pwd)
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

# Nakładki flutter i dart: zamknięty katalog domowy konta (root:<konto> 0750) nie przyjmuje ~/.dart-tool, więc
# SDK wywołane przez dowiązanie kończyło się kodem 255. Dowiązanie trafia do kopii (jego cel w pliku .cel) tylko do
# sprawdzenia zamiany: po udanej zamianie kopia jest kasowana (zasada właściciela: bez kopii zapasowych po sukcesie),
# gdy zamiana padnie, kopia zostaje. Na miejscu dowiązania nakładka z pakietu z prawami i ACL jak bin/irb.
# Ponowne uruchomienie: „bez zmian”.
KOPIE=$KORZEN/cache/wgraj-kopie/$(date -u +%Y%m%d-%H%M%S)-r3
for n in flutter dart; do
  zrodlo=$Z/programy/bin/$n
  cel=$KORZEN/programy/bin/$n
  if [ ! -L "$cel" ] && [ -f "$cel" ] && cmp -s "$zrodlo" "$cel"; then
    echo "nakładka $n: bez zmian"
    continue
  fi
  if [ -e "$cel" ] || [ -L "$cel" ]; then
    mkdir -p "$KOPIE/bin"
    cp -a "$cel" "$KOPIE/bin/$n"
    [ -L "$cel" ] && readlink "$cel" > "$KOPIE/bin/$n.cel"
    /usr/bin/rm -f "$cel"
  fi
  install -m 0775 -o root -g programy-zapis "$zrodlo" "$cel"
  [ -e "$KORZEN/programy/bin/irb" ] && getfacl -p "$KORZEN/programy/bin/irb" | setfacl --set-file=- "$cel"
  cmp -s "$zrodlo" "$cel" && [ ! -L "$cel" ] || { echo "nakładka $n: zamiana nie powiodła się, kopia w $KOPIE/bin" >&2; exit 1; }
  echo "nakładka $n: założona"
done
# Wszystkie nakładki założone i sprawdzone: kopia dowiązań nie jest już potrzebna (bez kosza: /usr/bin/rm).
if [ -d "$KOPIE" ]; then /usr/bin/rm -rf -- "$KOPIE"; fi
