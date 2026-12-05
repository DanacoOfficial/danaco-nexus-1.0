#!/usr/bin/env python3
# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           apps/nexus-one-browser/scripts/rebrand_strings_test.py
# Responsibility:   Implements rebrand_strings_test.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Tests of rebrand-strings.py (run: python3 scripts/rebrand_strings_test.py)."""

import importlib.util
import pathlib
import tempfile
import unittest

_SPEC = importlib.util.spec_from_file_location(
    "rebrand_strings", pathlib.Path(__file__).with_name("rebrand-strings.py"))
rebrand = importlib.util.module_from_spec(_SPEC)
_SPEC.loader.exec_module(rebrand)


class RebrandTextTest(unittest.TestCase):

  def test_replaces_product_name(self):
    self.assertEqual(rebrand.rebrand_text("About Chromium"), "About Nexus One")
    self.assertEqual(
        rebrand.rebrand_text("Chromium is up to date. Relaunch Chromium?"),
        "Nexus One is up to date. Relaunch Nexus One?")
    self.assertEqual(rebrand.rebrand_text("<ph>Chromium</ph>"),
                     "<ph>Nexus One</ph>")

  def test_names_the_company_but_keeps_the_copyright(self):
    self.assertEqual(
        rebrand.rebrand_text(
            '<message name="IDS_ABOUT_VERSION_COMPANY_NAME" desc="d">\n'
            '            The Chromium Authors\n          </message>'),
        '<message name="IDS_ABOUT_VERSION_COMPANY_NAME" desc="d">\n'
        '            Danaco\n          </message>')
    self.assertEqual(
        rebrand.rebrand_text('<translation id="12">The Chromium Authors</translation>'),
        '<translation id="12">Danaco</translation>')
    copyright_line = "Copyright 2026 The Chromium Authors. All rights reserved."
    self.assertEqual(rebrand.rebrand_text(copyright_line), copyright_line)

  def test_keeps_authors_os_links_and_identifiers(self):
    for text in [
        "Copyright The Chromium Authors",
        "Chromium OS",
        "https://www.chromium.org/Chromium",
        "IDS_Chromium_NAME",
        "org.chromium.Chromium",
        "ChromiumBrowser",
    ]:
      self.assertEqual(rebrand.rebrand_text(text), text)


class MainTest(unittest.TestCase):

  def test_rewrites_targets_once_and_lists_them(self):
    with tempfile.TemporaryDirectory() as directory:
      src = pathlib.Path(directory)
      grd = src / "chrome/app/chromium_strings.grd"
      xtb = src / "chrome/app/resources/chromium_strings_pl.xtb"
      grd.parent.mkdir(parents=True)
      xtb.parent.mkdir(parents=True)
      grd.write_text("<message>Chromium</message>", encoding="utf-8")
      xtb.write_text("<translation>Przeglądarka Chromium</translation>",
                     encoding="utf-8")
      self.assertEqual(rebrand.main(["x", directory]), 0)
      self.assertEqual(grd.read_text(encoding="utf-8"),
                       "<message>Nexus One</message>")
      self.assertIn("Nexus One", xtb.read_text(encoding="utf-8"))
      self.assertEqual(rebrand.main(["x", directory]), 0)
      self.assertEqual(rebrand.main(["x", directory, "--list"]), 0)
      self.assertEqual(rebrand.main(["x"]), 2)


class TranslationIdsTest(unittest.TestCase):

  def test_moves_translations_to_new_ids_once(self):
    xtb = ('<translation id="1">Chromium a</translation>'
           '<translation id="2">b</translation>'
           '<translation id="3">c</translation><translation id="30">c2</translation>')
    remapped = rebrand.remap_translations(xtb, {"1": "10", "3": "30"})
    self.assertIn('<translation id="10">Chromium a</translation>', remapped)
    self.assertIn('<translation id="2">b</translation>', remapped)
    # A translation already under the new id wins; the old one stays untouched.
    self.assertIn('<translation id="3">c</translation>', remapped)
    self.assertEqual(rebrand.remap_translations(remapped, {"1": "10"}), remapped)

  def test_maps_bundles_from_the_pristine_messages(self):
    with tempfile.TemporaryDirectory() as directory:
      src = pathlib.Path(directory)
      grd = src / "chrome/app/chromium_strings.grd"
      xtb = src / "chrome/app/resources/chromium_strings_pl.xtb"
      xtb.parent.mkdir(parents=True)
      grd.write_text('<message name="a">Nexus One</message><message name="b">x</message>', encoding="utf-8")
      xtb.write_text('<translation id="8">P</translation>', encoding="utf-8")
      original = rebrand.pristine
      rebrand.pristine = lambda _src, path: (
          '<message name="a">Chromium</message><message name="b">x</message>' if path.endswith("chrome/app/chromium_strings.grd") else None)
      try:
        # Fake fingerprint: the length of the message text ("Chromium" 8, "Nexus One" 9).
        ids = lambda _src, text: [
            str(len(m.split(">")[1].split("<")[0])) for m in rebrand._MESSAGE.findall(text)]
        self.assertEqual(rebrand.remap_bundles(src, ids), 1)
        self.assertEqual(xtb.read_text(encoding="utf-8"),
                         '<translation id="9">P</translation>')
        rebrand.pristine = lambda _src, path: '<message name="a">a</message>' if path.endswith(
            "chrome/app/chromium_strings.grd") else None
        with self.assertRaises(SystemExit):
          rebrand.remap_bundles(src, ids)
      finally:
        rebrand.pristine = original

  def test_reads_the_committed_file_and_grit_ids(self):
    self.assertIsNone(rebrand.pristine(pathlib.Path("/nonexistent"), "a.grd"))
    src = pathlib.Path(__file__).resolve().parents[2] / "chromium" / "src"
    if (src / "tools" / "grit").is_dir():
      ids = rebrand.grit_message_ids(
          src, '<message name="IDS_A" desc="d">Chromium</message>'
          '<message name="IDS_B" desc="d">Nexus One</message>')
      self.assertEqual(len(ids), 2)
      self.assertNotEqual(ids[0], ids[1])


if __name__ == "__main__":
  unittest.main()

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
