#!/bin/sh
# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           tools/nexus-mail-stack/perf/run-web.sh
# Responsibility:   Implements run-web.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
# Runs perf/web.k6.js RUNS times (default 10) and prints one JSON line per run: request rate, failures,
# median and p95 of the discovery documents and of the sign-in pages.
# Usage: perf/run-web.sh [runs] [duration]   (the stack must listen on the ports of CLAUDE.md)
set -eu

runs=${1:-10}
duration=${2:-20s}
out=$(mktemp -d "${TMPDIR:-/tmp}/k6.XXXXXX")
chmod 777 "$out"
here=$(cd "$(dirname "$0")" && pwd)
i=1
while [ "$i" -le "$runs" ]; do
  docker run --rm --network host -v "$here:/perf:ro" -v "$out:/out" grafana/k6:1.3.0 run --quiet \
    --summary-export "/out/run-$i.json" -e "DURATION=$duration" /perf/web.k6.js >/dev/null 2>&1 || true
  node -e '
    const m = JSON.parse(require("fs").readFileSync(process.argv[1], "utf8")).metrics;
    const pick = (k) => (m[k] ? { med: m[k].med, p95: m[k]["p(95)"] } : null);
    console.log(JSON.stringify({
      run: Number(process.argv[2]), reqs: m.http_reqs.count, rate: m.http_reqs.rate, failed: m.http_req_failed.value,
      discovery: pick("http_req_duration{endpoint:discovery}"), signedOut: pick("http_req_duration{endpoint:signed-out}"),
    }));' "$out/run-$i.json" "$i"
  i=$((i + 1))
done
rm -rf "$out"

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
