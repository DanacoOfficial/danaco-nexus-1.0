#!/usr/bin/env python3
# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           packages/nexus-mail-brand/scripts/build-logos.py
# Responsibility:   Implements build-logos.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Builds only the SVG logo set of a direction; the same as `build-assets.py --only svg`.

Usage: build-logos.py [--direction ID] [--out DIR]
"""
import subprocess
import sys
from pathlib import Path

command = [sys.executable, str(Path(__file__).resolve().parent / "build-assets.py"), "--only", "svg", *sys.argv[1:]]
raise SystemExit(subprocess.run(command, check=False).returncode)

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
