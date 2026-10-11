#!/usr/bin/env python3
"""Builds only the SVG logo set of a direction; the same as `build-assets.py --only svg`.

Usage: build-logos.py [--direction ID] [--out DIR]
"""
import subprocess
import sys
from pathlib import Path

command = [sys.executable, str(Path(__file__).resolve().parent / "build-assets.py"), "--only", "svg", *sys.argv[1:]]
raise SystemExit(subprocess.run(command, check=False).returncode)
