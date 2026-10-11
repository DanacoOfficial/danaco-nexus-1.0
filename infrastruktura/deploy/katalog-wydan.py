#!/usr/bin/env python3
"""Writes the two release catalogs of Nexus One (standard library only).

omaha   adds a Windows build to the catalog read by the update server (releases.json of a stage,
        RELEASES_FILE in stos/compose.yaml); the shape is `Release` in update-server/src/omaha.ts.
strona  adds files of a version to the download manifest (wydania.json) that the product page
        reads; it lists Windows and Linux files with sums, addresses and the user-facing changes.

Linux is not in the Omaha catalog: apt and dnf update it from the signed repositories.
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


def omaha(args: argparse.Namespace) -> None:
    crx = pathlib.Path(args.crx)
    catalog = pathlib.Path(args.catalog)
    releases = read_list(catalog)
    releases = [
        r
        for r in releases
        if not (r["appid"] == args.appid and r["version"] == args.version and r["platform"] == "win")
    ]
    releases.append(
        {
            "appid": args.appid,
            "version": args.version,
            "channel": "stable",
            "platform": "win",
            "arch": "x64",
            "full": {"url": args.url, "sha256": sha256_of(crx), "size": crx.stat().st_size},
            "installer": {"path": "mini_installer.exe", "arguments": "--do-not-launch-chrome"},
        }
    )
    catalog.write_text(json.dumps(releases, indent=2) + "\n", encoding="utf-8")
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
        entry["pliki"] = [
            f
            for f in entry["pliki"]
            if (f["system"], f["architektura"], f["rodzaj"]) != (system, arch, kind)
        ]
        entry["pliki"].append(
            {
                "system": system,
                "architektura": arch,
                "rodzaj": kind,
                "nazwa": file.name,
                "adres": url,
                "sha256": sha256_of(file),
                "rozmiar": file.stat().st_size,
            }
        )
    versions.sort(key=lambda v: version_key(v["wersja"]), reverse=True)
    manifest.write_text(json.dumps({"wersje": versions}, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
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
    page_parser.set_defaults(run=strona)

    args = parser.parse_args()
    if not VERSION.match(args.version):
        sys.exit(f"bad version {args.version}")
    args.run(args)


if __name__ == "__main__":
    main()
