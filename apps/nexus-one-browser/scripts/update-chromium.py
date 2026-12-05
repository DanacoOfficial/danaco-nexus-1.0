#!/usr/bin/env python3
# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           apps/nexus-one-browser/scripts/update-chromium.py
# Responsibility:   Implements update-chromium.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Moves Nexus One to a newer stable Chromium (PRD section 6: a stable release reaches users within
7 days, a security patch within 48 hours; docs/adr/0058-chromium-update-procedure.md).

  check                  compares CHROMIUM_VERSION with the releases that are stable on Linux,
                         Windows, Mac and Android alike (chromiumdash) and tells whether a
                         deadline is missed. Releases of the pinned major (security patches, 48
                         hours) and of a newer major (7 days) are judged separately, each from
                         the oldest release newer than the pinned one.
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
RELEASE_HISTORY = 30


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


def stable_since(history: dict[str, list[dict]]) -> dict[str, datetime.datetime]:
    """Release versions stable on every platform and when the last platform got each of them."""
    since: dict[str, datetime.datetime] = {}
    versions = set.intersection(*(set(r["version"] for r in releases) for releases in history.values()))
    for version in versions:
        since[version] = max(
            datetime.datetime.fromtimestamp(r["time"] / 1000, datetime.timezone.utc)
            for releases in history.values()
            for r in releases
            if r["version"] == version
        )
    return since


def pending_by_kind(pinned: str, since: dict[str, datetime.datetime]) -> list[dict]:
    """Verdicts for the releases newer than the pinned one, security patches and major versions apart.

    The deadline runs from the oldest release of its kind that is newer than the pinned version,
    not from the newest one: a later release must not restart the clock of an earlier one.
    A release inside the pinned major carries security fixes (48 hours); a newer major has 7 days.
    """
    now = datetime.datetime.now(datetime.timezone.utc)
    newer = sorted((v for v in since if version_key(v) > version_key(pinned)), key=version_key)
    kinds = (
        ("security", SECURITY_DEADLINE, [v for v in newer if v.split(".")[0] == pinned.split(".")[0]]),
        ("major", RELEASE_DEADLINE, [v for v in newer if v.split(".")[0] != pinned.split(".")[0]]),
    )
    verdicts = []
    for kind, window, versions in kinds:
        if not versions:
            continue
        oldest = versions[0]
        deadline = since[oldest] + window
        verdicts.append({
            "kind": kind,
            "oldest": oldest,
            "newest": versions[-1],
            "stable_since": since[oldest].isoformat(),
            "deadline": deadline.isoformat(),
            "overdue": now > deadline,
        })
    return verdicts


def check(args: argparse.Namespace) -> int:
    pinned = (ROOT / "CHROMIUM_VERSION").read_text().strip()
    try:
        history = {platform: stable_releases(platform, RELEASE_HISTORY) for platform in PLATFORMS}
    except (urllib.error.URLError, RuntimeError, KeyError, json.JSONDecodeError) as error:
        print(f"no answer from chromiumdash: {error}", file=sys.stderr)
        return 1
    # One source tree serves every platform, so only a release that is stable on all of them counts.
    since = stable_since(history)
    verdicts = pending_by_kind(pinned, since)
    overdue = any(verdict["overdue"] for verdict in verdicts)
    if args.json:
        print(json.dumps({
            "pinned": pinned,
            "pending": verdicts,
            "overdue": overdue,
            "platforms": {platform: releases[0]["version"] for platform, releases in history.items()},
        }, indent=2))
    else:
        for platform, releases in history.items():
            print(f"{platform:8} {releases[0]['version']}")
        print(f"pinned   {pinned}")
        if not verdicts:
            print("Nexus One follows the newest stable release.")
        for verdict in verdicts:
            state = "PAST the deadline" if verdict["overdue"] else "inside the deadline"
            print(
                f"{verdict['kind']}: {verdict['newest']} is the newest; the oldest newer release "
                f"{verdict['oldest']} is stable on every platform since {verdict['stable_since']}, "
                f"deadline {verdict['deadline']}: {state}."
            )
    return 11 if overdue else 10 if verdicts else 0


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


ACCOUNT_DELEGATE_PATH = (
    "components/signin/public/android/java/src/org/chromium/components/signin/AccountManagerDelegate.java"
)
MIGRATE_FLAG_PATH = "components/signin/public/base/signin_switches.cc"


def account_delegate_state(pinned: str, version: str) -> list[tuple[str, str]]:
    """Android risk of docs/android-plan.md: NexusAccountManagerDelegate implements today's
    AccountManagerDelegate, which kMigrateAccountManagerDelegate moves to a new shape."""
    rows: list[tuple[str, str]] = []
    # Tolerates the macro with or without a name string: the default is the first FEATURE_ token.
    flag = re.compile(r"BASE_FEATURE\(\s*kMigrateAccountManagerDelegate\s*,[^;]*?(base::FEATURE_\w+)", re.S)
    for label, tag in (("przypięta", pinned), ("nowa", version)):
        text = upstream_text(tag, MIGRATE_FLAG_PATH)
        match = flag.search(text) if text else None
        rows.append((f"`kMigrateAccountManagerDelegate` ({label} {tag})", match.group(1) if match else "brak funkcji"))
    old, new = upstream_text(pinned, ACCOUNT_DELEGATE_PATH), upstream_text(version, ACCOUNT_DELEGATE_PATH)
    if new is None:
        rows.append(("`AccountManagerDelegate.java`", "usunięty w nowej wersji"))
    elif old != new:
        rows.append(("`AccountManagerDelegate.java`", "zmieniony w nowej wersji"))
    else:
        rows.append(("`AccountManagerDelegate.java`", "bez zmian"))
    return rows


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
        "## Android: AccountManagerDelegate",
        "",
        "| Element | Stan |",
        "|---|---|",
        *[f"| {element} | {state} |" for element, state in account_delegate_state(pinned, version)],
        "",
        "Zmiana domyślnej wartości funkcji albo kształtu interfejsu wymaga poprawki `NexusAccountManagerDelegate`",
        "(`docs/android-plan.md`, sekcja „Ryzyka”).",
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
    # A major version reaches the stable channel on one platform before the others (156 was stable on
    # Windows, Mac and Android while Linux still had 155), so every platform is searched.
    release, platform = None, "Linux"
    for platform in ("Linux", "Windows", "Mac", "Android"):
        release = next((r for r in stable_releases(platform, 20) if r["version"] == version), None)
        if release is not None:
            break
    if release is None:
        sys.exit(f"{version} is not among the last 20 stable releases of Linux, Windows, Mac or Android")
    old = (ROOT / "CHROMIUM_VERSION").read_text().strip()
    major, minor, build, _ = version.split(".")
    (ROOT / "CHROMIUM_VERSION").write_text(f"{version}\n", encoding="utf-8")
    (ROOT / "CHROMIUM_REVISION").write_text(
        "\n".join([
            f"version={version}",
            f"commit={release['hashes']['chromium']}",
            f"branch_position={release['chromium_main_branch_position']}",
            "channel=Stable",
            f"source={RELEASES_URL}?channel=Stable&platform={platform}",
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

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
