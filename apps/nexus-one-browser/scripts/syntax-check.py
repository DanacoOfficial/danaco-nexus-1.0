#!/usr/bin/env python3
# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           apps/nexus-one-browser/scripts/syntax-check.py
# Responsibility:   Implements syntax-check.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Compiles overlay code with -fsyntax-only, without a build and without touching the Chromium
tree: overlay files of this checkout, and upstream files as this checkout's patches change them
(taken from git, patched in a scratch directory). The flags come from the compile commands of a
build directory (gn gen --export-compile-commands); this checkout comes first on the include path
as //nexus, so a worktree is checked against its own headers. Useful while a long build runs.

Usage: syntax-check.py [--out out/linux-x64-testing] <overlay file | patches/NNN.patch>...
"""
import argparse
import json
import os
import pathlib
import re
import shlex
import shutil
import subprocess
import sys

overlay = pathlib.Path(__file__).resolve().parent.parent


def default_src():
    """../chromium/src of the checkout; a git worktree uses the one of its main checkout."""
    candidate = overlay.parent / 'chromium' / 'src'
    if (candidate / '.gn').exists():
        return candidate
    common = subprocess.run(
        ['git', '-C', str(overlay), 'rev-parse', '--path-format=absolute', '--git-common-dir'],
        capture_output=True, text=True, check=True).stdout.strip()
    return pathlib.Path(common).parent.parent / 'chromium' / 'src'


src = pathlib.Path(os.environ.get('CHROMIUM_SRC') or default_src()).resolve()

parser = argparse.ArgumentParser()
parser.add_argument('--out', default='out/linux-x64-testing')
parser.add_argument('paths', nargs='+')
options = parser.parse_args()
out = src / options.out
commands = {}
for entry in json.loads((out / 'compile_commands.json').read_text()):
    commands[os.path.normpath(os.path.join(entry['directory'], entry['file']))] = entry

scratch = out / 'nexus-syntax-check'
shutil.rmtree(scratch, ignore_errors=True)
(scratch / 'include').mkdir(parents=True)
(scratch / 'include' / 'nexus').symlink_to(overlay)
patched = scratch / 'patched'

# Strings added to app/strings.json since the last build are not in the generated header yet; a
# shim header declares them so they do not show up as errors.
generated = out / 'gen' / 'nexus' / 'app' / 'grit' / 'nexus_strings.h'
shim = scratch / 'strings' / 'nexus' / 'app' / 'grit' / 'nexus_strings.h'
shim.parent.mkdir(parents=True)
known = generated.read_text() if generated.exists() else ''
names = [entry['name'] for entry in
         json.loads((overlay / 'app' / 'strings.json').read_text())['messages']]
shim.write_text(f'#include "{generated}"\n' + ''.join(
    f'#define {name} {60000 + index}\n' for index, name in enumerate(names)
    if f'#define {name} ' not in known))


def compile_args(entry, file):
    args, skip = [], False
    for arg in shlex.split(entry['command']):
        if skip:
            skip = False
            continue
        if arg in ('-o', '-MF'):
            skip = True
            continue
        if arg in ('-c', '-MMD') or arg.endswith(('.cc', '.mm')):
            continue
        args.append(arg)
    # Patched copies of Chromium headers come before the tree's own.
    return ([args[0], f'-I{scratch / "strings"}', f'-I{scratch / "include"}', f'-I{patched}'] +
            args[1:] +
            ['-fsyntax-only', str(file)])


def check(file, reference):
    entry = commands.get(os.path.normpath(str(reference)))
    if entry is None:
        # A new file borrows the flags of a neighbour in the same directory.
        prefix = os.path.dirname(os.path.normpath(str(reference))) + '/'
        entry = next((e for k, e in commands.items() if k.startswith(prefix)), None)
    if entry is None:
        print(f'SKIP {file}: no compile command')
        return True
    result = subprocess.run(compile_args(entry, file), cwd=entry['directory'],
                            capture_output=True, text=True)
    print(f'{"ok  " if result.returncode == 0 else "FAIL"} {file}', flush=True)
    if result.returncode:
        print(result.stderr[-3000:], flush=True)
    return result.returncode == 0


ok = True
for path in options.paths:
    if path.endswith('.patch'):
        patch = (overlay / path).resolve()
        files = re.findall(r'^diff --git a/(\S+) b/', patch.read_text(), re.M)
        for name in files:
            target = patched / name
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_bytes(subprocess.run(['git', '-C', str(src), 'show', f'HEAD:{name}'],
                                              capture_output=True, check=True).stdout)
        # `patch`, not `git apply`: inside the Chromium checkout (out/ is in it) git apply
        # silently skips paths outside its working directory and leaves the copies unchanged.
        applied = subprocess.run(['patch', '-p1', '--forward', '--silent',
                                  '--no-backup-if-mismatch', '-d', str(patched), '-i', str(patch)],
                                 capture_output=True, text=True)
        unchanged = [name for name in files if (patched / name).read_bytes() ==
                     subprocess.run(['git', '-C', str(src), 'show', f'HEAD:{name}'],
                                    capture_output=True, check=True).stdout]
        if applied.returncode or unchanged:
            print(f'FAIL {path}: does not apply\n{applied.stdout}{applied.stderr}'
                  f'{"unchanged: " + ", ".join(unchanged) if unchanged else ""}', flush=True)
            ok = False
            continue
        for name in files:
            if name.endswith('.cc'):
                ok = check(patched / name, src / name) and ok
    else:
        ok = check(overlay / path, src / 'nexus' / path) and ok
sys.exit(0 if ok else 1)

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
