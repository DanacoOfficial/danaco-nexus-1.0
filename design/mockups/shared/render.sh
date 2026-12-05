#!/bin/bash
# Uzycie: render.sh <scena> <nazwa-podgladu> [opcje mockup...]
# Wysyla lokalny katalog sceny (i wspolne/) na ns341156, renderuje, kopiuje PNG do katalogu podgladow.
# Wyniki: /danaco-nexus/danaco-projects/danaco-nexus/.tmp/przeprowadzka/wp-dodatki/mockupy-podglad/<nazwa>[-calosc|-detal].png
set -e
L=/danaco-nexus/danaco-user/admin/tmp/claude-1001/-danaco-projekty-danaco-nexus/840899d2-1938-449b-9a97-9a51ef70c3c1/scratchpad/mockupy
SSH="ssh -i /danaco-nexus/danaco-user/admin/.ssh/admin -o IdentitiesOnly=yes"
R=/danaco-nexus/danaco-user/admin/tmp/mockupy-dev
P=/danaco-nexus/danaco-projects/danaco-nexus/.tmp/przeprowadzka/wp-dodatki/mockupy-podglad
SC="$1"; N="$2"; shift 2
rsync -a -e "$SSH" "$L/$SC/" admin@10.10.0.2:$R/lib/$SC/
rsync -a -e "$SSH" "$L/wspolne/" admin@10.10.0.2:$R/lib/wspolne/
rsync -a -e "$SSH" "$L/przyklady/" admin@10.10.0.2:$R/lib/przyklady/
ARGS=$(printf ' %q' "$@" | sed 's/\\$W/$W/g')
$SSH admin@10.10.0.2 "cd $R && mkdir -p out && export MOCKUP_KATALOG=$R/lib TMPDIR=/danaco-nexus/danaco-user/admin/tmp && W=lib/przyklady/wejscia && lib/bin/mockup $SC $ARGS -o out/$N.png"
rsync -a -e "$SSH" --include="$N.png" --include="$N-*.png" --exclude='*' admin@10.10.0.2:$R/out/ $P/
ls -1 $P/$N*.png
