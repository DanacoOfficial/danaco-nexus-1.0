#!/bin/bash
# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           tools/brand-mockups/examples/build.sh
# Responsibility:   Renderuje przykłady wszystkich albo wskazanych scen generatora makiet.
# Dependencies:     mockup, Blender (DANACO_NEXUS_1_BLENDER)
# Author:           Danaco Official
# Version:          1.1.0
# License:          see the LICENSE file or https://www.danaco-group.pl

# Skrypt przyjmuje katalog wyjścia i opcjonalną listę scen, a polecenia czyta z pliku commands.txt obok siebie.
# Każdy render zapisuje dwa ujęcia, a czasy trafiają do pliku render-times.log w katalogu wyjścia.
set -euo pipefail
examples_dir=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
export W="$examples_dir/inputs"
output_dir=${1:-${TMPDIR:-/tmp}/brand-mockups-examples}
shift || true
selected="$*"
mockup_command=${DANACO_NEXUS_1_MOCKUP_COMMAND:-"$examples_dir/../mockup"}
mkdir -p "$output_dir"
while read -r scene options; do
  case "$scene" in ''|'#'*) continue ;; esac
  if [ -n "$selected" ] && ! printf '%s\n' $selected | grep -qx "$scene"; then continue; fi
  eval "\"$mockup_command\" $scene $options --ujecie oba -o \"$output_dir/$scene.png\" </dev/null" | tee -a "$output_dir/render-times.log"
done < "$examples_dir/commands.txt"

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
