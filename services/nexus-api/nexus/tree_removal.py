# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/tree_removal.py
# Responsibility:   Implements tree_removal.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Removal of directory trees whose modes block the process account (000, 070, 2070)."""

from __future__ import annotations

import errno
import os
import shutil
import stat

ACCESS_MODE = os.R_OK | os.W_OK | os.X_OK
ACCOUNT_FULL = 0o700
MAX_PASSES = 2


def unlock_directory(path: str | os.PathLike[str]) -> bool:
    """Give the file account rwx on a directory; return True when it is accessible.

    The change goes through an O_PATH | O_NOFOLLOW descriptor, so a swapped-in link is never followed.
    """
    flags = os.O_PATH | os.O_NOFOLLOW | os.O_DIRECTORY | os.O_CLOEXEC
    try:
        descriptor = os.open(path, flags)
    except OSError:
        return False
    try:
        via_descriptor = f"/proc/self/fd/{descriptor}"
        if os.access(via_descriptor, ACCESS_MODE):
            return True
        mode = stat.S_IMODE(os.fstat(descriptor).st_mode)
        os.chmod(via_descriptor, mode | ACCOUNT_FULL)
        return True
    except OSError:
        return False
    finally:
        os.close(descriptor)


def unlock_tree(root: str | os.PathLike[str]) -> None:
    """Unlock every directory below root, root included, without following links."""
    pending = [os.fspath(root)]
    while pending:
        current = pending.pop()
        if not unlock_directory(current):
            continue
        try:
            with os.scandir(current) as entries:
                pending.extend(entry.path for entry in entries if entry.is_dir(follow_symlinks=False))
        except OSError:
            continue


def remove_tree(path: str | os.PathLike[str]) -> list[str]:
    """Remove a file, link or tree; return the paths left behind (empty list = success)."""
    target = os.fspath(path)
    try:
        info = os.lstat(target)
    except FileNotFoundError:
        return []
    except OSError:
        return [target]
    if not stat.S_ISDIR(info.st_mode):
        try:
            os.unlink(target)
        except FileNotFoundError:
            return []
        except OSError:
            return [target]
        return []

    failed: set[str] = set()

    def collect(_function: object, failed_path: str, error: BaseException) -> None:
        if not isinstance(error, FileNotFoundError):
            failed.add(os.fspath(failed_path))

    for _ in range(MAX_PASSES):
        failed.clear()
        unlock_tree(target)
        shutil.rmtree(target, onexc=collect)
        if not failed:
            break
    return sorted(failed)


def remove_or_raise(path: str | os.PathLike[str]) -> None:
    """Like remove_tree, but raise OSError naming the first path left behind."""
    failed = remove_tree(path)
    if failed:
        raise OSError(errno.EACCES, f"{len(failed)} path(s) left, first: {failed[0]}")

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
