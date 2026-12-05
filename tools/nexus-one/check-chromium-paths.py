#!/usr/bin/env python3
# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           tools/nexus-one/check-chromium-paths.py
# Responsibility:   Implements check-chromium-paths.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Checks that every Chromium source path cited in docs/research exists in the pinned tree.

A cited path is a backticked token whose first segment is a top-level directory of chromium/src;
workspace-relative paths are written with a leading "./" and are not checked.
Exit code 1 lists missing paths (F1 gate).
"""
import os, pathlib, re, sys

root = pathlib.Path(__file__).resolve().parent.parent
# Drzewo przypiętej wersji 157.0.8103.78 (drzewo budowy z łatkami Nexus); CHROMIUM_SRC wskazuje inne drzewo,
# np. czyste 154.0.8037.57 w $DANACO_NEXUS_1_PROGRAMS_DIR/code/chromium/154.0.8037.57/src.
src = pathlib.Path(os.environ["CHROMIUM_SRC"])
top = {p.name for p in src.iterdir() if p.is_dir() and not p.name.startswith(".")} | {"BUILD.gn"}
cited, missing = set(), []
for doc in sorted((root / "docs" / "research").glob("*.md")):
    for token in re.findall(r"`([^`\s]+)`", doc.read_text()):
        path = token.split("(")[0].rstrip(",.:")
        if path.split("/")[0] not in top or "<" in path or "*" in path:
            continue
        cited.add(path)
        if not (src / path).exists():
            missing.append(f"{doc.name}: {path}")
print(f"chromium paths: {len(cited) - len(missing)}/{len(cited)} exist in {src}")
for line in missing:
    print("MISSING", line)
sys.exit(1 if missing else 0)

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
