#!/usr/bin/env python3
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


if __name__ == "__main__":
  unittest.main()
