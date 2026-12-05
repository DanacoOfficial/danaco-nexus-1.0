#!/usr/bin/env python3
# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           apps/nexus-one-browser/scripts/rebrand-strings.py
# Responsibility:   Implements rebrand-strings.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl

"""Replaces the product name "Chromium" with "Nexus One" in the user-visible strings of the
Chromium tree (chromium_strings.grd and its translations).

The strings are rewritten at apply time instead of being kept as a patch: the files change with
every Chromium release and a patch of thousands of translated lines would conflict on each
rebase (ADR-0001). Copyright holders ("The Chromium Authors"), the Chromium project name in
links and identifiers stay unchanged. Idempotent.

Translation bundles (.xtb) are keyed by GRIT message fingerprints computed from the English text,
so renaming the product changes the ids; the script moves every translation to the new id of its
message, otherwise rebranded messages would show in English in every other language.

Usage: rebrand-strings.py <chromium src> [--list]
"""

import io
import pathlib
import re
import subprocess
import sys


def zapisz_tekst(sciezka, tekst, **opcje):
    """Zapis przez nowy plik i podmianę: drzewo budowy dzieli pliki ze źródłami
    w $DANACO_NEXUS_1_PROGRAMS_DIR."""
    tymczasowy = sciezka.with_name(sciezka.name + ".zapis")
    tymczasowy.write_text(tekst, **opcje)
    tymczasowy.replace(sciezka)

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


# The publisher named by the installer and the About page; the copyright line keeps
# "The Chromium Authors" next to the company (BRANDING).
COMPANY = "Danaco"
_COMPANY_MESSAGE = re.compile(
    r'(<message name="IDS_ABOUT_VERSION_COMPANY_NAME"[^>]*>\s*)The Chromium Authors(\s*</message>)'
)
_COMPANY_TRANSLATION = re.compile(r"(<translation id=\"\d+\">)The Chromium Authors(</translation>)")


def rebrand_text(text: str) -> str:
    text = _COMPANY_MESSAGE.sub(rf"\g<1>{COMPANY}\g<2>", text)
    text = _COMPANY_TRANSLATION.sub(rf"\g<1>{COMPANY}\g<2>", text)
    return _WORD.sub(PRODUCT, text)


# Message sources and the translation bundles keyed by their fingerprints.
BUNDLES = {
    "chrome/app/chromium_strings.grd": "chrome/app/resources/chromium_strings_*.xtb",
    "components/components_chromium_strings.grd": "components/strings/components_chromium_strings_*.xtb",
}

_MESSAGE = re.compile(r"<message\s[^>]*>.*?</message>", re.DOTALL)


def grit_message_ids(src: pathlib.Path, grd_text: str) -> list[str]:
    """GRIT fingerprints of the <message> elements of `grd_text`, in document order."""
    sys.path.insert(0, str(src / "tools" / "grit"))
    from grit import grd_reader  # pylint: disable=import-outside-toplevel

    messages = _MESSAGE.findall(grd_text)
    # Unique names and no <if> blocks: the ids depend only on text and meaning.
    body = "".join(
        re.sub(r'name="[^"]*"', f'name="IDS_M{index}"', message, count=1)
        for index, message in enumerate(messages)
    )
    root = grd_reader.Parse(
        io.StringIO(
            '<?xml version="1.0" encoding="UTF-8"?><grit latest_public_release="0" '
            'current_release="1" source_lang_id="en"><release seq="1"><messages '
            f'fallback_to_english="true">{body}</messages></release></grit>'
        ),
        dir=str(src),
        debug=False,
    )
    return [
        node.GetCliques()[0].GetMessage().GetId()
        for node in root.Preorder()
        if node.name == "message"
    ]


def pristine(src: pathlib.Path, relative: str) -> str | None:
    """The file as committed in the Chromium checkout, before any rebranding."""
    try:
        return subprocess.run(
            ["git", "-C", str(src), "show", f"HEAD:{relative}"], check=True, capture_output=True
        ).stdout.decode("utf-8")
    except (OSError, subprocess.CalledProcessError):
        return None


def remap_translations(xtb_text: str, mapping: dict[str, str]) -> str:
    """Moves translations from old message ids to new ones; idempotent."""
    present = set(re.findall(r'<translation id="(\d+)"', xtb_text))

    def replace(match: re.Match) -> str:
        old = match.group(1)
        new = mapping.get(old)
        if new is None or new in present:
            return match.group(0)
        return f'<translation id="{new}"'

    return re.sub(r'<translation id="(\d+)"', replace, xtb_text)


def remap_bundles(src: pathlib.Path, message_ids=grit_message_ids) -> int:
    """Points the translations of every rebranded message at its new fingerprint."""
    updated = 0
    for grd, bundles in BUNDLES.items():
        original = pristine(src, grd)
        current_path = src / grd
        if original is None or not current_path.exists():
            continue
        before = message_ids(src, original)
        after = message_ids(src, current_path.read_text(encoding="utf-8"))
        if len(before) != len(after):
            raise SystemExit(f"rebrand: {grd} changed its messages, cannot map translations")
        mapping = {old: new for old, new in zip(before, after) if old != new}
        for xtb in sorted(src.glob(bundles)):
            text = xtb.read_text(encoding="utf-8")
            remapped = remap_translations(text, mapping)
            if remapped != text:
                zapisz_tekst(xtb, remapped, encoding="utf-8")
                updated += 1
    return updated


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
            zapisz_tekst(path, updated, encoding="utf-8")
            changed += 1
    print(f"rebrand: {changed} of {len(files)} string files updated")
    print(f"rebrand: translations re-keyed in {remap_bundles(src)} bundles")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
