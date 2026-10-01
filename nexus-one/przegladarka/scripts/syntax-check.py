#!/usr/bin/env python3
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
    return [args[0], f'-I{scratch / "include"}'] + args[1:] + ['-fsyntax-only', str(file)]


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
        applied = subprocess.run(['git', 'apply', '--unsafe-paths', f'--directory={patched}',
                                  str(patch)], cwd=patched, capture_output=True, text=True)
        if applied.returncode:
            print(f'FAIL {path}: does not apply\n{applied.stderr}', flush=True)
            ok = False
            continue
        for name in files:
            if name.endswith('.cc'):
                ok = check(patched / name, src / name) and ok
    else:
        ok = check(overlay / path, src / 'nexus' / path) and ok
sys.exit(0 if ok else 1)
