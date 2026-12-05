#!/usr/bin/env python3
# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           apps/nexus-one-browser/scripts/generate_policy_templates_test.py
# Responsibility:   Implements generate_policy_templates_test.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Tests of generate-policy-templates.py (run: python3 scripts/generate_policy_templates_test.py)."""

import importlib.util
import json
import pathlib
import plistlib
import tempfile
import unittest
from xml.etree import ElementTree as ET

_SPEC = importlib.util.spec_from_file_location(
    "generate_policy_templates",
    pathlib.Path(__file__).with_name("generate-policy-templates.py"))
templates = importlib.util.module_from_spec(_SPEC)
_SPEC.loader.exec_module(templates)

NS = {"p": templates.ADMX_NAMESPACE}

CATALOG = {
    "wersja": 1,
    "zasady": [
        {"nazwa": "URLBlocklist", "typ": "list", "grupa": "Strony",
         "etykieta": "Zablokowane adresy", "opis": "Adresy bez dostępu."},
        {"nazwa": "IncognitoModeAvailability", "typ": "integer",
         "grupa": "Prywatność", "etykieta": "Tryb incognito", "opis": "Opis.",
         "opcje": [{"wartosc": 0, "etykieta": "Dostępny"},
                   {"wartosc": 1, "etykieta": "Wyłączony"}]},
        {"nazwa": "PasswordManagerEnabled", "typ": "boolean",
         "grupa": "Prywatność", "etykieta": "Menedżer haseł", "opis": "Opis."},
        {"nazwa": "NewTabPageLocation", "typ": "string", "grupa": "Strony",
         "etykieta": "Adres nowej karty", "opis": "Opis."},
    ],
}
VALUES = {
    "URLBlocklist": ["hazard.example", 'z "cudzysłowem".example'],
    "IncognitoModeAvailability": 1,
    "PasswordManagerEnabled": False,
    "NewTabPageLocation": "https://intranet.example/start",
}


def write_catalog(directory, catalog=CATALOG):
  path = pathlib.Path(directory) / "katalog.json"
  path.write_text(json.dumps(catalog), encoding="utf-8")
  return str(path)


class CatalogTest(unittest.TestCase):

  def test_loads_a_file(self):
    with tempfile.TemporaryDirectory() as directory:
      catalog = templates.load_catalog(write_catalog(directory))
    self.assertEqual(len(catalog["zasady"]), 4)

  def test_rejects_unusable_catalogs(self):
    for bad in ({"zasady": []}, {"zasady": [{"nazwa": "A b", "typ": "list"}]},
                {"zasady": [{"nazwa": "A", "typ": "integer"}]},
                {"zasady": [CATALOG["zasady"][0], CATALOG["zasady"][0]]}):
      with tempfile.TemporaryDirectory() as directory, self.assertRaises(
          templates.TemplateError):
        templates.load_catalog(write_catalog(directory, bad))

  def test_refuses_other_schemes(self):
    with self.assertRaises(templates.TemplateError):
      templates.load_catalog("http://danaco-nexus.pl/api/nexus-one/directory-rules")


class ValuesTest(unittest.TestCase):

  def test_accepts_valid_values(self):
    self.assertEqual(templates.validate_values(CATALOG, VALUES), VALUES)

  def test_reports_every_problem(self):
    with self.assertRaises(templates.TemplateError) as raised:
      templates.validate_values(
          CATALOG, {"Nieznana": 1, "IncognitoModeAvailability": 7,
                    "PasswordManagerEnabled": 1, "URLBlocklist": [],
                    "NewTabPageLocation": "http://x.example"})
    message = str(raised.exception)
    for name in ("Nieznana", "IncognitoModeAvailability",
                 "PasswordManagerEnabled", "URLBlocklist", "NewTabPageLocation"):
      self.assertIn(name, message)


class AdmxTest(unittest.TestCase):

  def setUp(self):
    self.root = ET.fromstring(templates.build_admx(CATALOG))

  def test_every_policy_is_defined_once_in_its_category(self):
    policies = self.root.findall("p:policies/p:policy", NS)
    self.assertEqual([p.get("name") for p in policies],
                     [p["nazwa"] for p in CATALOG["zasady"]])
    categories = {c.get("name") for c in self.root.findall("p:categories/p:category", NS)}
    self.assertEqual(categories, {"NexusOne", "NexusOneStrony", "NexusOnePrywatnosc"})
    for policy in policies:
      self.assertIn(policy.find("p:parentCategory", NS).get("ref"), categories)
      self.assertEqual(policy.get("key"), templates.WINDOWS_POLICY_KEY)

  def test_value_types_map_to_admx_elements(self):
    by_name = {p.get("name"): p for p in self.root.findall("p:policies/p:policy", NS)}
    boolean = by_name["PasswordManagerEnabled"]
    self.assertEqual(boolean.get("valueName"), "PasswordManagerEnabled")
    self.assertEqual(boolean.find("p:enabledValue/p:decimal", NS).get("value"), "1")
    self.assertEqual(boolean.find("p:disabledValue/p:decimal", NS).get("value"), "0")
    enum = by_name["IncognitoModeAvailability"].find("p:elements/p:enum", NS)
    self.assertEqual([i.find("p:value/p:decimal", NS).get("value")
                      for i in enum.findall("p:item", NS)], ["0", "1"])
    listing = by_name["URLBlocklist"].find("p:elements/p:list", NS)
    self.assertEqual(listing.get("key"), templates.WINDOWS_POLICY_KEY + "\\URLBlocklist")
    self.assertEqual(by_name["NewTabPageLocation"].find("p:elements/p:text", NS)
                     .get("valueName"), "NewTabPageLocation")

  def test_every_string_reference_has_a_resource(self):
    resources = ET.fromstring(templates.build_adml(CATALOG))
    prefix = f"{{{templates.ADMX_NAMESPACE}}}"
    strings = {s.get("id") for s in resources.iter(f"{prefix}string")}
    presentations = {p.get("id") for p in resources.iter(f"{prefix}presentation")}
    for element in self.root.iter():
      for value in element.attrib.values():
        if value.startswith("$(string."):
          self.assertIn(value[len("$(string."):-1], strings, value)
        if value.startswith("$(presentation."):
          self.assertIn(value[len("$(presentation."):-1], presentations, value)


class UpdaterAdmxTest(unittest.TestCase):

  def setUp(self):
    self.root = ET.fromstring(templates.build_updater_admx())

  def test_policies_write_to_the_key_of_the_updater(self):
    policies = {p.get("name"): p for p in self.root.findall("p:policies/p:policy", NS)}
    self.assertEqual(set(policies), {"NexusOneUpdatesBrowser", "NexusOneUpdatesDefault",
                                     "NexusOneUpdateCheckPeriod"})
    for policy in policies.values():
      self.assertEqual(policy.get("key"), "Software\\Policies\\Danaco\\Update")
      self.assertEqual(policy.get("class"), "Machine")
    browser = policies["NexusOneUpdatesBrowser"].find("p:elements/p:enum", NS)
    self.assertEqual(browser.get("valueName"),
                     "Update{8a4e2b91-5c3d-4f76-a1e8-6b9d0c2f4e37}")
    self.assertEqual(sorted(i.find("p:value/p:decimal", NS).get("value")
                            for i in browser.findall("p:item", NS)), ["0", "1", "2", "3"])
    period = policies["NexusOneUpdateCheckPeriod"].find("p:elements/p:decimal", NS)
    self.assertEqual(period.get("valueName"), "AutoUpdateCheckPeriodMinutes")

  def test_every_string_reference_has_a_resource(self):
    resources = ET.fromstring(templates.build_updater_adml())
    prefix = f"{{{templates.ADMX_NAMESPACE}}}"
    strings = {s.get("id") for s in resources.iter(f"{prefix}string")}
    presentations = {p.get("id") for p in resources.iter(f"{prefix}presentation")}
    for element in self.root.iter():
      for value in element.attrib.values():
        if value.startswith("$(string."):
          self.assertIn(value[len("$(string."):-1], strings, value)
        if value.startswith("$(presentation."):
          self.assertIn(value[len("$(presentation."):-1], presentations, value)


class OutputsTest(unittest.TestCase):

  def test_mobileconfig_carries_values_under_the_bundle_id(self):
    profile = plistlib.loads(templates.build_mobileconfig(VALUES, "Firma"))
    self.assertEqual(profile["PayloadType"], "Configuration")
    (payload,) = profile["PayloadContent"]
    self.assertEqual(payload["PayloadType"], templates.MACOS_BUNDLE_ID)
    self.assertEqual(payload["IncognitoModeAvailability"], 1)
    self.assertIs(payload["PasswordManagerEnabled"], False)
    self.assertEqual(payload["URLBlocklist"], VALUES["URLBlocklist"])
    self.assertEqual(templates.build_mobileconfig(VALUES, "Firma"),
                     templates.build_mobileconfig(VALUES, "Firma"))

  def test_linux_json_is_the_values_object(self):
    self.assertEqual(json.loads(templates.build_linux_json(VALUES)), VALUES)

  def test_reg_escapes_text_and_numbers_list_items(self):
    text = templates.build_reg(VALUES).decode("utf-16")
    self.assertTrue(text.startswith("Windows Registry Editor Version 5.00"))
    self.assertIn('"IncognitoModeAvailability"=dword:00000001', text)
    self.assertIn('"PasswordManagerEnabled"=dword:00000000', text)
    self.assertIn("[HKEY_LOCAL_MACHINE\\Software\\Policies\\Danaco\\NexusOne\\URLBlocklist]", text)
    self.assertIn('"2"="z \\"cudzysłowem\\".example"', text)

  def test_main_writes_the_files(self):
    with tempfile.TemporaryDirectory() as directory:
      output = pathlib.Path(directory) / "wyniki"
      values = pathlib.Path(directory) / "wartosci.json"
      values.write_text(json.dumps(VALUES), encoding="utf-8")
      code = templates.main(["--catalog", write_catalog(directory), "--output",
                             str(output), "--values", str(values)])
      self.assertEqual(code, 0)
      written = sorted(str(p.relative_to(output)) for p in output.rglob("*") if p.is_file())
    self.assertEqual(written, [
        "linux/nexus-one.json",
        "macos/app.nexus-one.NexusOne.mobileconfig",
        "windows/en-US/nexus-one-updater.adml",
        "windows/en-US/nexus-one.adml",
        "windows/nexus-one-updater.admx",
        "windows/nexus-one.admx",
        "windows/nexus-one.reg",
        "windows/pl-PL/nexus-one-updater.adml",
        "windows/pl-PL/nexus-one.adml",
    ])

  def test_main_without_values_writes_only_admx_and_adml(self):
    with tempfile.TemporaryDirectory() as directory:
      output = pathlib.Path(directory) / "wyniki"
      self.assertEqual(templates.main(["--catalog", write_catalog(directory),
                                       "--output", str(output)]), 0)
      written = sorted(p.suffix for p in output.rglob("*") if p.is_file())
    self.assertEqual(written, [".adml", ".adml", ".adml", ".adml", ".admx", ".admx"])

  def test_main_reports_invalid_values_with_exit_code_1(self):
    with tempfile.TemporaryDirectory() as directory:
      values = pathlib.Path(directory) / "wartosci.json"
      values.write_text('{"Nieznana": 1}', encoding="utf-8")
      code = templates.main(["--catalog", write_catalog(directory), "--output",
                             str(pathlib.Path(directory) / "w"), "--values", str(values)])
    self.assertEqual(code, 1)


if __name__ == "__main__":
  unittest.main()

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
