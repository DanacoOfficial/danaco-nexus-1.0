#!/usr/bin/env bash
# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           packages/nexus-one-design-system-brand/scripts/wordmark-curves.sh
# Responsibility:   Implements wordmark-curves.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
# Regenerates src/logo/wordmark-curves.json: "nexus one" set in Figtree (the Danaco Nexus
# heading face) and converted to outlines, so the wordmark renders without the font installed.
# Weights follow the Danaco Nexus rule: umbrella name Medium 500, product name Bold 700.
set -euo pipefail
here="$(cd "$(dirname "$0")/.." && pwd)"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
cat > "$work/in.svg" <<'SVG'
<svg xmlns="http://www.w3.org/2000/svg" width="5000" height="1400" viewBox="0 0 5000 1400"><text xml:space="preserve" x="0" y="1000" font-family="Figtree" font-size="1000" letter-spacing="-25"><tspan font-weight="500">nexus </tspan><tspan font-weight="700">one</tspan></text></svg>
SVG
inkscape "$work/in.svg" --export-text-to-path --export-plain-svg --export-filename="$work/out.svg" 2>/dev/null
query="$(inkscape "$work/out.svg" --query-all 2>/dev/null)"
python3 - "$work/out.svg" "$query" > "$here/src/logo/wordmark-curves.json" <<'PY'
import json, re, sys
svg, query = open(sys.argv[1]).read(), sys.argv[2]
paths = re.findall(r'<path\s[^>]*?\sd="([^"]+)"', svg, re.S)
boxes = [line.split(",") for line in query.splitlines() if line.startswith("path")]
assert len(paths) == 2 and len(boxes) == 2, (len(paths), len(boxes))
x0 = min(float(b[1]) for b in boxes); y0 = min(float(b[2]) for b in boxes)
x1 = max(float(b[1]) + float(b[3]) for b in boxes); y1 = max(float(b[2]) + float(b[4]) for b in boxes)
json.dump({
    "source": "Figtree, nexus 500, one 700; size 1000, baseline 1000, tracking -25/1000 em",
    "unitsPerEm": 1000, "baseline": 1000, "xHeight": 500,
    "bbox": [round(x0, 2), round(y0, 2), round(x1, 2), round(y1, 2)],
    "umbrella": " ".join(paths[0].split()), "product": " ".join(paths[1].split()),
}, sys.stdout, indent=1)
PY

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
