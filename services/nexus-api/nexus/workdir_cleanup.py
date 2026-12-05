# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/workdir_cleanup.py
# Responsibility:   Implements workdir_cleanup.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Removal of stale artifacts from the application temporary directory."""

from __future__ import annotations

import fnmatch
import logging
import os
import re
import socket
import stat
import tempfile
import time
from dataclasses import dataclass, field
from datetime import timedelta
from pathlib import Path

from nexus.tree_removal import remove_tree

logger = logging.getLogger(__name__)

TMP_DIR_ENV = "DANACO_NEXUS_1_TMP_DIR"
DEFAULT_MAX_AGE = timedelta(hours=24)
SOCKET_GRACE = timedelta(minutes=10)
PROBE_TIMEOUT_S = 1.0
RUN_PATTERN = "run_*"
AGED_DIRECTORY_PATTERNS = ("nexus-etc-*", "sandbox-etc-*")
AGED_FILE_PATTERNS = (".ses", ":memory:.ses", "mat-debug-*.log")
SOCKET_DIRECTORY = "cc-socks"
SOCKET_HOLDER_GLOBS = (("nexus-mcp", "tmp*"), ("nexus-siec", "tmp*"), ("nexus-przegladarka", "*"))
PROCESS_ID = re.compile(r"[0-9]+")


@dataclass
class CleanupReport:
    removed: list[str] = field(default_factory=list)
    failed: list[str] = field(default_factory=list)


def default_tmp_dir() -> Path:
    """The directory from DANACO_NEXUS_1_TMP_DIR, otherwise the interpreter temporary directory."""
    return Path(os.environ.get(TMP_DIR_ENV) or tempfile.gettempdir())


def probe_socket(path: str) -> bool:
    """True unless the socket certainly has no listener; any doubt counts as live."""
    probe = socket.socket(socket.AF_UNIX, socket.SOCK_STREAM)
    probe.settimeout(PROBE_TIMEOUT_S)
    try:
        probe.connect(path)
    except (ConnectionRefusedError, FileNotFoundError):
        return False
    except OSError:
        return True
    finally:
        probe.close()
    return True


def used_paths() -> set[str]:
    """Working directories, open files and mount points of the processes visible to this one."""
    paths: set[str] = set()
    try:
        names = [name for name in os.listdir("/proc") if PROCESS_ID.fullmatch(name)]
    except OSError:
        return paths
    for name in names:
        base = f"/proc/{name}"
        links = [f"{base}/cwd", f"{base}/root"]
        try:
            links.extend(entry.path for entry in os.scandir(f"{base}/fd"))
        except OSError:
            pass
        for link in links:
            try:
                paths.add(os.readlink(link))
            except OSError:
                continue
        try:
            with open(f"{base}/mountinfo", encoding="utf-8", errors="replace") as handle:
                paths.update(line.split(" ")[4] for line in handle if line.count(" ") > 4)
        except OSError:
            continue
    return paths


def is_used(path: str, used: set[str]) -> bool:
    prefix = path.rstrip("/") + "/"
    return any(item == path or item.startswith(prefix) for item in used)


def newest_mtime(path: str) -> float:
    """Newest modification time of a path and of its direct entries."""
    newest = os.lstat(path).st_mtime
    if stat.S_ISDIR(os.lstat(path).st_mode):
        try:
            with os.scandir(path) as entries:
                for entry in entries:
                    newest = max(newest, entry.stat(follow_symlinks=False).st_mtime)
        except OSError:
            pass
    return newest


def contains_live_socket(directory: str) -> bool:
    try:
        entries = list(os.scandir(directory))
    except OSError:
        return True
    for entry in entries:
        try:
            if entry.is_symlink() or not stat.S_ISSOCK(entry.stat(follow_symlinks=False).st_mode):
                continue
        except OSError:
            continue
        if probe_socket(entry.path):
            return True
    return False


def child_paths(base: str, pattern: str, *, directories: bool) -> list[str]:
    """Entries of base matching pattern; links are skipped, never followed."""
    try:
        entries = list(os.scandir(base))
    except OSError:
        return []
    found = []
    for entry in entries:
        if not fnmatch.fnmatchcase(entry.name, pattern) or entry.is_symlink():
            continue
        try:
            if entry.is_dir(follow_symlinks=False) == directories:
                found.append(entry.path)
        except OSError:
            continue
    return found


def cleanup_tmp_dir(
    tmp_dir: str | os.PathLike[str] | None = None,
    *,
    max_age: timedelta = DEFAULT_MAX_AGE,
    socket_grace: timedelta = SOCKET_GRACE,
) -> CleanupReport:
    """Remove stale artifacts from tmp_dir and report what was removed or could not be.

    Idempotent. Artifacts held by a visible process, or with a listening socket, are kept.
    """
    report = CleanupReport()
    base = os.fspath(tmp_dir if tmp_dir is not None else default_tmp_dir())
    if not os.path.isdir(base) or os.path.realpath(base) == os.sep:
        logger.warning("Temporary directory %s is unusable; nothing removed", base)
        return report
    now = time.time()
    old = now - max_age.total_seconds()
    settled = now - socket_grace.total_seconds()
    used = used_paths()

    def removable(path: str, threshold: float) -> bool:
        try:
            return newest_mtime(path) < threshold and not is_used(path, used)
        except OSError:
            return False

    def drop(path: str) -> None:
        left = remove_tree(path)
        if left:
            report.failed.extend(left)
            logger.warning("Could not remove %s (left: %s)", path, left[:3])
        else:
            report.removed.append(path)
            logger.info("Removed %s", path)

    for pattern in (RUN_PATTERN, *AGED_DIRECTORY_PATTERNS):
        for path in child_paths(base, pattern, directories=True):
            if removable(path, old):
                drop(path)
    for pattern in AGED_FILE_PATTERNS:
        for path in child_paths(base, pattern, directories=False):
            if removable(path, old):
                drop(path)
    socket_base = os.path.join(base, SOCKET_DIRECTORY)
    for path in child_paths(socket_base, "*.sock", directories=False):
        if removable(path, settled) and not probe_socket(path):
            drop(path)
    for holder, pattern in SOCKET_HOLDER_GLOBS:
        for path in child_paths(os.path.join(base, holder), pattern, directories=True):
            if removable(path, settled) and not contains_live_socket(path):
                drop(path)
    return report


def cleanup_default() -> int:
    """Clean the default directory and return the number of removed entries."""
    return len(cleanup_tmp_dir().removed)

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
