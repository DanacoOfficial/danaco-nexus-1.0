#!/usr/bin/env python3
# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           tools/nexus-one/check-mermaid.py
# Responsibility:   Implements check-mermaid.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Renders every ```mermaid block in the given Markdown files with mmdc; exits non-zero on any failure."""
import pathlib, re, subprocess, sys, tempfile

BLOCK = re.compile(r"```mermaid\n(.*?)```", re.S)
failures = 0
total = 0
with tempfile.TemporaryDirectory() as tmp:
    for path in sys.argv[1:]:
        for index, match in enumerate(BLOCK.finditer(pathlib.Path(path).read_text())):
            total += 1
            src = pathlib.Path(tmp, f"d{total}.mmd")
            src.write_text(match.group(1))
            result = subprocess.run(["mmdc", "-q", "-i", str(src), "-o", str(src.with_suffix(".svg"))],
                                    capture_output=True, text=True)
            if result.returncode != 0 or not src.with_suffix(".svg").exists():
                failures += 1
                print(f"FAIL {path} block {index + 1}: {(result.stderr or result.stdout).strip()[:400]}")
print(f"mermaid: {total - failures}/{total} diagrams rendered")
sys.exit(1 if failures else 0)

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
