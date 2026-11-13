#!/usr/bin/env python3
"""Checks that every Chromium source path cited in docs/research exists in the pinned tree.

A cited path is a backticked token whose first segment is a top-level directory of chromium/src;
workspace-relative paths are written with a leading "./" and are not checked.
Exit code 1 lists missing paths (gate of Chromium source paths in the research documents).
"""
import os, pathlib, re, sys

root = pathlib.Path(__file__).resolve().parent.parent
# Czyste źródła Chromium serwera (program chromium-drzewo); CHROMIUM_SRC wskazuje inne drzewo.
src = pathlib.Path(os.environ.get("CHROMIUM_SRC", "/danaco-nexus/danaco-programs/code/chromium/154.0.8037.57/src"))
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
