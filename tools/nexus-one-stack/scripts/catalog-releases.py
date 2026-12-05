#!/usr/bin/env python3
# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           tools/nexus-one-stack/scripts/catalog-releases.py
# Responsibility:   Implements catalog-releases.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Writes the two release catalogs of Nexus One (standard library only).

omaha   adds a Windows build to the catalog read by the update server (releases.json of a stage,
        RELEASES_FILE in stos/compose.yaml); the shape is `Release` in update-server/src/omaha.ts.
        Publishing a version again replaces its entry but keeps `pulled`.
strona  adds files of a version to the download manifest (wydania.json) that the product page
        reads; it lists Windows, Android and Linux files with sums, addresses and the user-facing
        changes. A file (--file) has a local path, so its sum and size are written; a link
        (--link) is a store page without a file (kind "sklep", Google Play) and has an address only.

Linux is not in the Omaha catalog: apt and dnf update it from the signed repositories.
Android is not in it either: the browser is updated by Google Play, an APK installed by hand is
replaced by hand (docs/android-plan.md).
"""

import argparse
import hashlib
import json
import pathlib
import re
import sys

VERSION = re.compile(r"^[0-9]+(\.[0-9]+){3}$")


def version_key(version: str) -> tuple[int, ...]:
    return tuple(int(part) for part in version.split("."))


def read_list(path: pathlib.Path, key: str | None = None) -> list:
    if not path.exists():
        return []
    data = json.loads(path.read_text(encoding="utf-8"))
    return data if key is None else data.get(key, [])


def sha256_of(path: pathlib.Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for block in iter(lambda: handle.read(1 << 20), b""):
            digest.update(block)
    return digest.hexdigest()


def write_atomically(path: pathlib.Path, text: str) -> None:
    """The update server reloads the catalog on a signal: it must never read a half-written file."""
    temporary = path.with_name(path.name + ".tmp")
    temporary.write_text(text, encoding="utf-8")
    temporary.replace(path)


def omaha(args: argparse.Namespace) -> None:
    crx = pathlib.Path(args.crx)
    catalog = pathlib.Path(args.catalog)
    releases = read_list(catalog)

    def same_build(release: dict) -> bool:
        return release["appid"] == args.appid and release["version"] == args.version and release["platform"] == "win"

    # A withdrawn build stays withdrawn when its files are published again.
    pulled = any(release.get("pulled") for release in releases if same_build(release))
    releases = [release for release in releases if not same_build(release)]
    release = {
        "appid": args.appid,
        "version": args.version,
        "channel": "stable",
        "platform": "win",
        "arch": "x64",
        "full": {"url": args.url, "sha256": sha256_of(crx), "size": crx.stat().st_size},
        "installer": {"path": "mini_installer.exe", "arguments": "--do-not-launch-chrome"},
    }
    if pulled:
        release["pulled"] = True
    releases.append(release)
    write_atomically(catalog, json.dumps(releases, indent=2) + "\n")
    print(f"{len(releases)} release(s) in {catalog}")


def user_changes(notes: pathlib.Path) -> list[str]:
    """Bullets of the "Dla użytkownika" section of a release note, without Markdown emphasis."""
    changes: list[str] = []
    inside = False
    for line in notes.read_text(encoding="utf-8").splitlines():
        if line.startswith("## "):
            inside = line.strip() == "## Dla użytkownika"
        elif inside and line.startswith("- "):
            changes.append(line[2:].replace("**", "").strip())
    return changes


def replace_entry(version_entry: dict, file: dict) -> None:
    """One entry per system, architecture and kind: publishing it again replaces the earlier one."""
    key = (file["system"], file["architektura"], file["rodzaj"])
    version_entry["pliki"] = [
        f for f in version_entry["pliki"] if (f["system"], f["architektura"], f["rodzaj"]) != key
    ]
    version_entry["pliki"].append(file)


def strona(args: argparse.Namespace) -> None:
    manifest = pathlib.Path(args.manifest)
    versions = read_list(manifest, "wersje")
    entry = next((v for v in versions if v["wersja"] == args.version), None)
    if entry is None:
        entry = {"wersja": args.version, "data": args.date, "kanal": "stable", "zmiany": [], "pliki": []}
        versions.append(entry)
    entry["data"] = args.date
    if args.notes:
        entry["zmiany"] = user_changes(pathlib.Path(args.notes))
    for spec in args.file:
        system, arch, kind, path, url = spec.split(",", 4)
        file = pathlib.Path(path)
        replace_entry(
            entry,
            {
                "system": system,
                "architektura": arch,
                "rodzaj": kind,
                "nazwa": file.name,
                "adres": url,
                "sha256": sha256_of(file),
                "rozmiar": file.stat().st_size,
            },
        )
    for spec in args.link:
        system, arch, kind, url = spec.split(",", 3)
        if not url.startswith("https://"):
            sys.exit(f"the address of a link must be https: {url}")
        replace_entry(
            entry,
            {"system": system, "architektura": arch, "rodzaj": kind, "adres": url},
        )
    versions.sort(key=lambda v: version_key(v["wersja"]), reverse=True)
    write_atomically(manifest, json.dumps({"wersje": versions}, indent=2, ensure_ascii=False) + "\n")
    print(f"{len(versions)} version(s) in {manifest}")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="command", required=True)

    omaha_parser = commands.add_parser("omaha")
    omaha_parser.add_argument("--catalog", required=True)
    omaha_parser.add_argument("--version", required=True)
    omaha_parser.add_argument("--appid", required=True)
    omaha_parser.add_argument("--crx", required=True)
    omaha_parser.add_argument("--url", required=True)
    omaha_parser.set_defaults(run=omaha)

    page_parser = commands.add_parser("strona")
    page_parser.add_argument("--manifest", required=True)
    page_parser.add_argument("--version", required=True)
    page_parser.add_argument("--date", required=True, help="publication date, YYYY-MM-DD")
    page_parser.add_argument("--notes", help="docs/wydania/<version>.md")
    page_parser.add_argument(
        "--file",
        action="append",
        default=[],
        help="system,architecture,kind,local path,public address",
    )
    page_parser.add_argument(
        "--link",
        action="append",
        default=[],
        help="system,architecture,kind,https address (a store page, no local file: kind sklep)",
    )
    page_parser.set_defaults(run=strona)

    args = parser.parse_args()
    if not VERSION.match(args.version):
        sys.exit(f"bad version {args.version}")
    args.run(args)


if __name__ == "__main__":
    main()

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
