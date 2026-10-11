#!/usr/bin/env python3
"""Moves Nexus One to a newer stable Chromium (PRD section 6: a stable release reaches users within
7 days, a security patch within 48 hours; docs/adr/0058-chromium-update-procedure.md).

  check                  compares CHROMIUM_VERSION with the newest release that is stable on Linux,
                         Windows, Mac and Android alike (chromiumdash) and tells whether the
                         deadline is missed.
                         Exit status 0: current, 10: a newer release inside its deadline,
                         11: a newer release past its deadline, 1: no answer.
  conflicts <version>    tries every patch of patches/series, in order, on the files of that
                         release (read from chromium.googlesource.com, no checkout needed) and
                         lists the patches that no longer apply and the overrides whose upstream
                         file changed. Writes a Markdown report to stdout or --output.
  bump <version>         writes the version, the commit and the branch position of the release to
                         CHROMIUM_VERSION, CHROMIUM_REVISION and overrides/chrome/VERSION (the
                         PATCH of the Nexus One release is left alone) and lists the other places
                         that name the old version.

After `bump` the work continues in the checkout: scripts/sync.sh, scripts/apply-patches.sh,
scripts/export-patches.sh --check, the testing build and nexus_unittests (docs/adr/0058).
"""

import argparse
import base64
import datetime
import json
import os
import pathlib
import re
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.parse
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parent.parent
RELEASES_URL = "https://chromiumdash.appspot.com/fetch_releases"
SOURCE_URL = "https://chromium.googlesource.com/chromium/src"
PLATFORMS = ("Linux", "Windows", "Mac", "Android")
SECURITY_DEADLINE = datetime.timedelta(hours=48)
RELEASE_DEADLINE = datetime.timedelta(days=7)
BINARY_SUFFIXES = (".png", ".icns", ".ico", ".jpg", ".car", ".webp", ".svg")
VERSION_PATTERN = re.compile(r"^\d+\.\d+\.\d+\.\d+$")


def version_key(version: str) -> tuple[int, ...]:
    return tuple(int(part) for part in version.split("."))


def fetch(url: str, attempts: int = 4) -> bytes:
    """GET with a few retries: both services answer 429 and 5xx under load."""
    for attempt in range(attempts):
        try:
            request = urllib.request.Request(url, headers={"User-Agent": "nexus-one-update-chromium"})
            with urllib.request.urlopen(request, timeout=30) as answer:
                return answer.read()
        except urllib.error.HTTPError as error:
            if error.code == 404 or attempt == attempts - 1:
                raise
        except urllib.error.URLError:
            if attempt == attempts - 1:
                raise
        time.sleep(2 ** attempt)
    raise AssertionError("unreachable")


def stable_releases(platform: str, count: int = 1) -> list[dict]:
    """The newest stable releases of a platform, newest first."""
    query = urllib.parse.urlencode({"channel": "Stable", "platform": platform, "num": count})
    releases = json.loads(fetch(f"{RELEASES_URL}?{query}"))
    if not releases:
        raise RuntimeError(f"chromiumdash lists no stable release for {platform}")
    return releases


def deadline_for(pinned: str, newer: str) -> datetime.timedelta:
    """A new major version has 7 days; a release inside the pinned major carries security fixes."""
    same_major = pinned.split(".")[0] == newer.split(".")[0]
    return SECURITY_DEADLINE if same_major else RELEASE_DEADLINE


def check(args: argparse.Namespace) -> int:
    pinned = (ROOT / "CHROMIUM_VERSION").read_text().strip()
    now = datetime.datetime.now(datetime.timezone.utc)
    rows = []
    try:
        for platform in PLATFORMS:
            release = stable_releases(platform)[0]
            published = datetime.datetime.fromtimestamp(release["time"] / 1000, datetime.timezone.utc)
            rows.append((platform, release["version"], published))
    except (urllib.error.URLError, RuntimeError, KeyError, json.JSONDecodeError) as error:
        print(f"no answer from chromiumdash: {error}", file=sys.stderr)
        return 1
    # One source tree serves every platform, so the target is the newest release that is stable on
    # all of them: the lowest of the four newest versions.
    _, target, published = min(rows, key=lambda row: version_key(row[1]))
    behind = version_key(target) > version_key(pinned)
    overdue = behind and now - published > deadline_for(pinned, target)
    if args.json:
        print(json.dumps({
            "pinned": pinned,
            "newest": target,
            "published": published.isoformat(),
            "behind": behind,
            "overdue": overdue,
            "platforms": {platform: version for platform, version, _ in rows},
        }, indent=2))
    else:
        for platform, version, when in rows:
            print(f"{platform:8} {version:16} {when:%Y-%m-%d %H:%M} UTC")
        print(f"pinned   {pinned}")
        if not behind:
            print("Nexus One follows the newest stable release.")
        else:
            window = deadline_for(pinned, target)
            state = "PAST the deadline" if overdue else "inside the deadline"
            print(f"{target} is newer, published {now - published} ago; deadline {window}: {state}.")
    return 11 if overdue else 10 if behind else 0


def patch_files(patch: pathlib.Path) -> list[tuple[str, bool]]:
    """Paths a patch changes and whether the patch creates them."""
    files: list[tuple[str, bool]] = []
    text = patch.read_text(encoding="utf-8")
    for block in re.split(r"(?m)^(?=diff --git )", text):
        match = re.match(r"diff --git a/(\S+) b/\S+", block)
        if match:
            files.append((match.group(1), bool(re.search(r"(?m)^new file mode ", block))))
    return files


def upstream_text(version: str, path: str) -> str | None:
    """The file at the release tag; None when the release has no such file."""
    url = f"{SOURCE_URL}/+/refs/tags/{version}/{urllib.parse.quote(path)}?format=TEXT"
    try:
        return base64.b64decode(fetch(url)).decode("utf-8")
    except urllib.error.HTTPError as error:
        if error.code == 404:
            return None
        raise


def conflicts(args: argparse.Namespace) -> int:
    version = args.version
    pinned = (ROOT / "CHROMIUM_VERSION").read_text().strip()
    series = [
        line.strip()
        for line in (ROOT / "patches" / "series").read_text().splitlines()
        if line.strip() and not line.startswith("#")
    ]
    failed: set[str] = set()
    rows: list[tuple[str, str, str]] = []
    with tempfile.TemporaryDirectory() as scratch_name:
        scratch = pathlib.Path(scratch_name)
        subprocess.run(["git", "init", "-q", str(scratch)], check=True)
        for name in series:
            patch = ROOT / "patches" / name
            files = patch_files(patch)
            for path, creates in files:
                target = scratch / path
                if creates or target.exists():
                    continue
                text = upstream_text(version, path)
                if text is None:
                    rows.append((name, "MISSING", f"{path} does not exist in {version}"))
                    failed.add(name)
                    continue
                target.parent.mkdir(parents=True, exist_ok=True)
                target.write_text(text, encoding="utf-8")
            if name in failed:
                continue
            # The apply that apply-patches.sh does; a three-way merge has no base blobs in a
            # shallow checkout, so a patch that fails here fails there as well.
            command = ["git", "-C", str(scratch), "apply", "--whitespace=nowarn", str(patch)]
            result = subprocess.run(
                command, capture_output=True, text=True, env={**os.environ, "LC_ALL": "C"}
            )
            if result.returncode:
                failed.add(name)
                rows.append((name, "CONFLICT", result.stderr.strip().splitlines()[0] if result.stderr else ""))
            else:
                rows.append((name, "ok", f"{len(files)} file(s)"))
    stale = override_changes(pinned, version)
    report = render_report(pinned, version, rows, stale)
    if args.output:
        pathlib.Path(args.output).write_text(report, encoding="utf-8")
    else:
        print(report)
    return 1 if failed else 0


def override_changes(pinned: str, version: str) -> list[tuple[str, str]]:
    """Text overrides replace the whole upstream file: when upstream changed, the copy is stale."""
    changes = []
    base = ROOT / "overrides"
    for file in sorted(base.rglob("*")):
        if not file.is_file() or file.name == "README.md" or file.suffix in BINARY_SUFFIXES:
            continue
        path = file.relative_to(base).as_posix()
        if path == "chrome/VERSION":
            continue  # `bump` rewrites its version lines
        old, new = upstream_text(pinned, path), upstream_text(version, path)
        if new is None:
            changes.append((path, "removed upstream"))
        elif old != new:
            changes.append((path, "changed upstream"))
    return changes


def render_report(pinned: str, version: str, rows: list, stale: list) -> str:
    lines = [
        f"# Przejście z Chromium {pinned} na {version}",
        "",
        f"Raport `scripts/update-chromium.py conflicts {version}` z {datetime.date.today()}.",
        "",
        "## Łatki",
        "",
        "| Łatka | Wynik | Uwagi |",
        "|---|---|---|",
        *[f"| `{name}` | {status} | {note} |" for name, status, note in rows],
        "",
        "## Nadpisania (`overrides/`), których plik zmienił się w Chromium",
        "",
    ]
    if stale:
        lines += ["| Plik | Zmiana |", "|---|---|", *[f"| `{path}` | {change} |" for path, change in stale]]
    else:
        lines.append("Brak zmian.")
    lines += [
        "",
        "Obrazy (ikony, grafiki) nie są porównywane. Łatka z wynikiem CONFLICT lub MISSING wymaga",
        "ręcznego przeniesienia; po jej poprawie `scripts/export-patches.sh --check` w drzewie z nową",
        "wersją sprawdza, że każdy zmieniony plik należy do obszaru z `patches/areas.txt`.",
        "",
    ]
    return "\n".join(lines)


def bump(args: argparse.Namespace) -> int:
    version = args.version
    if not VERSION_PATTERN.match(version):
        sys.exit(f"bad version {version}")
    release = next((r for r in stable_releases("Linux", 20) if r["version"] == version), None)
    if release is None:
        sys.exit(f"{version} is not among the last 20 stable releases of Linux")
    old = (ROOT / "CHROMIUM_VERSION").read_text().strip()
    major, minor, build, _ = version.split(".")
    (ROOT / "CHROMIUM_VERSION").write_text(f"{version}\n", encoding="utf-8")
    (ROOT / "CHROMIUM_REVISION").write_text(
        "\n".join([
            f"version={version}",
            f"commit={release['hashes']['chromium']}",
            f"branch_position={release['chromium_main_branch_position']}",
            "channel=Stable",
            f"source={RELEASES_URL}?channel=Stable&platform=Linux",
            f"retrieved={datetime.date.today()}",
            "",
        ]),
        encoding="utf-8",
    )
    version_file = ROOT / "overrides" / "chrome" / "VERSION"
    text = version_file.read_text(encoding="utf-8")
    for key, value in (("MAJOR", major), ("MINOR", minor), ("BUILD", build)):
        text = re.sub(rf"(?m)^{key}=.*$", f"{key}={value}", text)
    version_file.write_text(text, encoding="utf-8")
    print(f"CHROMIUM_VERSION, CHROMIUM_REVISION and overrides/chrome/VERSION now name {version}.")
    print("PATCH of overrides/chrome/VERSION is the Nexus One release counter: raise it for the release.")
    mentions = subprocess.run(
        ["git", "-C", str(ROOT.parent), "grep", "-l", "-F", old, "--", ":!*/node_modules/*"],
        capture_output=True,
        text=True,
    )
    print("Other files that name the old version (update the ones that pin the tree):")
    print(mentions.stdout or "  none")
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    commands = parser.add_subparsers(dest="command", required=True)
    check_parser = commands.add_parser("check")
    check_parser.add_argument("--json", action="store_true")
    check_parser.set_defaults(run=check)
    conflicts_parser = commands.add_parser("conflicts")
    conflicts_parser.add_argument("version")
    conflicts_parser.add_argument("--output")
    conflicts_parser.set_defaults(run=conflicts)
    bump_parser = commands.add_parser("bump")
    bump_parser.add_argument("version")
    bump_parser.set_defaults(run=bump)
    args = parser.parse_args()
    if args.command != "check" and not VERSION_PATTERN.match(args.version):
        sys.exit(f"bad version {args.version}")
    return args.run(args)


if __name__ == "__main__":
    sys.exit(main())
