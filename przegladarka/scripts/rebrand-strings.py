#!/usr/bin/env python3
"""Replaces the product name "Chromium" with "Nexus One" in the user-visible strings of the
Chromium tree (chromium_strings.grd and its translations).

The strings are rewritten at apply time instead of being kept as a patch: the files change with
every Chromium release and a patch of thousands of translated lines would conflict on each
rebase (ADR-0001). Copyright holders ("The Chromium Authors"), the Chromium project name in
links and identifiers stay unchanged. Idempotent.

Usage: rebrand-strings.py <chromium src> [--list]
"""

import pathlib
import re
import sys

PRODUCT = "Nexus One"

# Files whose messages name the product; paths relative to the Chromium src directory.
TARGETS = [
    "chrome/app/chromium_strings.grd",
    "chrome/app/resources/chromium_strings_*.xtb",
    "components/components_chromium_strings.grd",
    "components/strings/components_chromium_strings_*.xtb",
]

# "Chromium" as a word, but not in "The Chromium Authors", "Chromium OS", URLs or identifiers.
_WORD = re.compile(r"(?<![\w./-])Chromium(?![\w/-])(?! Authors)(?! OS)")


def rebrand_text(text: str) -> str:
    return _WORD.sub(PRODUCT, text)


def targets(src: pathlib.Path) -> list[pathlib.Path]:
    files: list[pathlib.Path] = []
    for pattern in TARGETS:
        files.extend(sorted(src.glob(pattern)))
    return files


def main(argv: list[str]) -> int:
    if len(argv) < 2:
        print(__doc__, file=sys.stderr)
        return 2
    src = pathlib.Path(argv[1])
    files = targets(src)
    if "--list" in argv[2:]:
        for path in files:
            print(path.relative_to(src))
        return 0
    changed = 0
    for path in files:
        original = path.read_text(encoding="utf-8")
        updated = rebrand_text(original)
        if updated != original:
            path.write_text(updated, encoding="utf-8")
            changed += 1
    print(f"rebrand: {changed} of {len(files)} string files updated")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
