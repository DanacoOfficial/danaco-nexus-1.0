#!/usr/bin/env python3
# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           apps/nexus-one-browser/scripts/generate-policy-templates.py
# Responsibility:   Implements generate-policy-templates.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Generates deployment templates of Nexus One policies for IT administrators from the Nexus policy catalog.

The catalog is `GET /api/nexus-one/directory-rules` of Nexus (an https URL) or a file with the same JSON, so the
administrator templates always list exactly the policies an organisation can set in the Nexus Home panel.

Always written:
  windows/nexus-one.admx, windows/pl-PL/nexus-one.adml, windows/en-US/nexus-one.adml
  windows/nexus-one-updater.admx, windows/{pl-PL,en-US}/nexus-one-updater.adml (policies of the updater, not from the catalog)
With `--values` (a JSON object policy name -> value, checked against the catalog) also:
  windows/nexus-one.reg, macos/<bundle id>.mobileconfig, linux/nexus-one.json

Usage: generate-policy-templates.py --catalog <url|file> --output <dir> [--values file.json] [--organization name]
"""

import argparse
import json
import pathlib
import plistlib
import re
import sys
import unicodedata
import urllib.parse
import urllib.request
import uuid
from xml.etree import ElementTree as ET

# Nexus One reads machine policies from its own key (patch 090 changes kRegistryChromePolicyKey, ADR-0075), not
# from the key shared with every other Chromium build (`Software\Policies\Chromium`, used before ADR-0075).
WINDOWS_POLICY_KEY = "Software\\Policies\\Danaco\\NexusOne"
# overrides/chrome/app/theme/chromium/BRANDING: MAC_BUNDLE_ID; the managed preferences domain is the bundle id.
MACOS_BUNDLE_ID = "app.nexus-one.NexusOne"
ADMX_NAMESPACE = "http://schemas.microsoft.com/GroupPolicy/2006/07/PolicyDefinitions"
ADMX_TARGET_NAMESPACE = "Danaco.Policies.NexusOne"
ADMX_FILE = "nexus-one.admx"
PRODUCT = "Nexus One"
# Nexus One Updater (ADR-0050, ADR-0076) reads its Group Policy from `Software\Policies\<company>\Update`; the company
# short name is "Danaco" (patch 080). Update{app id} = 0 stops updates of the browser, UpdateDefault = 0 of every app
# the updater manages, AutoUpdateCheckPeriodMinutes sets the check interval (0 = no periodic checks).
UPDATER_POLICY_KEY = "Software\\Policies\\Danaco\\Update"
UPDATER_APP_ID = "{8a4e2b91-5c3d-4f76-a1e8-6b9d0c2f4e37}"
UPDATER_ADMX_FILE = "nexus-one-updater.admx"
UPDATER_ADMX_TARGET_NAMESPACE = "Danaco.Policies.NexusOneUpdater"
UPDATER_MODES = {
    1: "Aktualizacje włączone (domyślnie)",
    0: "Aktualizacje wyłączone",
    2: "Tylko ręczne aktualizacje",
    3: "Tylko automatyczne aktualizacje w tle",
}
UPDATER_POLICIES = (
    ("NexusOneUpdatesBrowser", f"Update{UPDATER_APP_ID}", "mode"),
    ("NexusOneUpdatesDefault", "UpdateDefault", "mode"),
    ("NexusOneUpdateCheckPeriod", "AutoUpdateCheckPeriodMinutes", "minutes"),
)
UPDATER_TEXTS = {
    "NexusOneUpdatesBrowser": (
        "Aktualizacje przeglądarki Nexus One",
        "Określa, czy Nexus One Updater aktualizuje przeglądarkę. Wyłączenie zatrzymuje automatyczne aktualizacje "
        "przeglądarki na tym komputerze (wdrażanie nowych wersji przejmuje administrator, np. przez MSI). "
        "Zasady działają na komputerach należących do domeny albo zarządzanych (Intune)."),
    "NexusOneUpdatesDefault": (
        "Aktualizacje domyślne aplikacji zarządzanych przez Nexus One Updater",
        "Wartość dla aplikacji, które nie mają własnej zasady. Zasada dla przeglądarki ma pierwszeństwo."),
    "NexusOneUpdateCheckPeriod": (
        "Okres sprawdzania aktualizacji (minuty)",
        "Co ile minut Nexus One Updater pyta serwer o nowe wersje. 0 wyłącza okresowe sprawdzanie."),
}
MAX_CATALOG_BYTES = 1024 * 1024
LANGUAGES = ("pl-PL", "en-US")
TYPES = ("boolean", "integer", "string", "list")


class TemplateError(Exception):
    """Catalog or values are unusable; the message is shown to the administrator."""


def load_catalog(source: str) -> dict:
    parsed = urllib.parse.urlparse(source)
    if parsed.scheme == "https":
        with urllib.request.urlopen(source, timeout=30) as response:
            raw = response.read(MAX_CATALOG_BYTES + 1)
    elif parsed.scheme in ("", "file"):
        raw = pathlib.Path(parsed.path or source).read_bytes()
    else:
        raise TemplateError(f"Catalog source must be an https URL or a file: {source}")
    if len(raw) > MAX_CATALOG_BYTES:
        raise TemplateError("Catalog is larger than 1 MiB.")
    catalog = json.loads(raw)
    policies = catalog.get("zasady") if isinstance(catalog, dict) else None
    if not isinstance(policies, list) or not policies:
        raise TemplateError("Catalog has no policies.")
    names = set()
    for policy in policies:
        if policy.get("typ") not in TYPES or not re.fullmatch(r"[A-Za-z][A-Za-z0-9]*", policy.get("nazwa", "")):
            raise TemplateError(f"Unusable catalog entry: {policy!r}")
        if policy["nazwa"] in names:
            raise TemplateError(f"Duplicate policy in catalog: {policy['nazwa']}")
        names.add(policy["nazwa"])
        if policy["typ"] == "integer" and not policy.get("opcje"):
            raise TemplateError(f"Integer policy without options: {policy['nazwa']}")
    return catalog


def validate_values(catalog: dict, values: object) -> dict:
    """Values by policy name; raises with every problem found, not only the first."""
    if not isinstance(values, dict):
        raise TemplateError("Values must be a JSON object policy name -> value.")
    by_name = {policy["nazwa"]: policy for policy in catalog["zasady"]}
    problems = []
    for name, value in values.items():
        policy = by_name.get(name)
        if policy is None:
            problems.append(f"{name}: not in the catalog")
        elif policy["typ"] == "boolean" and not isinstance(value, bool):
            problems.append(f"{name}: expected true or false")
        elif policy["typ"] == "integer" and (
            isinstance(value, bool) or value not in [option["wartosc"] for option in policy["opcje"]]
        ):
            problems.append(f"{name}: expected one of {[option['wartosc'] for option in policy['opcje']]}")
        elif policy["typ"] == "string" and not (isinstance(value, str) and value.startswith("https://")):
            problems.append(f"{name}: expected an https:// address")
        elif policy["typ"] == "list" and not (
            isinstance(value, list) and value and all(isinstance(item, str) and item.strip() for item in value)
        ):
            problems.append(f"{name}: expected a non-empty list of texts")
    if problems:
        raise TemplateError("Invalid values:\n  " + "\n  ".join(problems))
    return values


def ascii_id(text: str) -> str:
    folded = text.replace("ł", "l").replace("Ł", "L")
    plain = unicodedata.normalize("NFKD", folded).encode("ascii", "ignore").decode("ascii")
    return re.sub(r"[^A-Za-z0-9]", "", plain)


def _tag(name: str) -> str:
    return f"{{{ADMX_NAMESPACE}}}{name}"


def _sub(parent: ET.Element, tag: str, /, **attributes: str) -> ET.Element:
    return ET.SubElement(parent, _tag(tag), attributes)


def _serialize(root: ET.Element) -> bytes:
    ET.register_namespace("", ADMX_NAMESPACE)
    ET.indent(root, space="  ")
    return ET.tostring(root, encoding="utf-8", xml_declaration=True) + b"\n"


def categories(catalog: dict) -> dict[str, str]:
    """Group label -> category id, in catalog order."""
    result: dict[str, str] = {}
    for policy in catalog["zasady"]:
        result.setdefault(policy["grupa"], f"NexusOne{ascii_id(policy['grupa'])}")
    return result


def build_admx(catalog: dict) -> bytes:
    root = ET.Element(_tag("policyDefinitions"), {"revision": "1.0", "schemaVersion": "1.0"})
    namespaces = _sub(root, "policyNamespaces")
    _sub(namespaces, "target", prefix="nexusone", namespace=ADMX_TARGET_NAMESPACE)
    _sub(namespaces, "using", prefix="windows", namespace="Microsoft.Policies.Windows")
    _sub(root, "resources", minRequiredRevision="1.0")
    supported = _sub(_sub(root, "supportedOn"), "definitions")
    _sub(supported, "definition", name="SUPPORTED_NexusOne", displayName="$(string.SUPPORTED_NexusOne)")
    category_list = _sub(root, "categories")
    _sub(category_list, "category", name="NexusOne", displayName="$(string.NexusOne)")
    for category_id in categories(catalog).values():
        category = _sub(category_list, "category", name=category_id, displayName=f"$(string.{category_id})")
        _sub(category, "parentCategory", ref="NexusOne")
    policies = _sub(root, "policies")
    for definition in catalog["zasady"]:
        name = definition["nazwa"]
        kind = definition["typ"]
        attributes = {
            "name": name,
            "class": "Both",
            "displayName": f"$(string.{name})",
            "explainText": f"$(string.{name}_Explain)",
            "key": WINDOWS_POLICY_KEY,
        }
        if kind == "boolean":
            attributes["valueName"] = name
        else:
            attributes["presentation"] = f"$(presentation.{name})"
        policy = _sub(policies, "policy", **attributes)
        _sub(policy, "parentCategory", ref=categories(catalog)[definition["grupa"]])
        _sub(policy, "supportedOn", ref="SUPPORTED_NexusOne")
        if kind == "boolean":
            _sub(_sub(policy, "enabledValue"), "decimal", value="1")
            _sub(_sub(policy, "disabledValue"), "decimal", value="0")
            continue
        elements = _sub(policy, "elements")
        if kind == "integer":
            enum = _sub(elements, "enum", id=name, valueName=name, required="true")
            for option in definition["opcje"]:
                item = _sub(enum, "item", displayName=f"$(string.{name}_{option['wartosc']})")
                _sub(_sub(item, "value"), "decimal", value=str(option["wartosc"]))
        elif kind == "string":
            _sub(elements, "text", id=name, valueName=name, required="true")
        else:
            _sub(elements, "list", id=f"{name}List", key=f"{WINDOWS_POLICY_KEY}\\{name}", valuePrefix="")
    return _serialize(root)


def build_adml(catalog: dict) -> bytes:
    """Resource file. The catalog texts are Polish, so `en-US` (the fallback of Group Policy) repeats them."""
    root = ET.Element(_tag("policyDefinitionResources"), {"revision": "1.0", "schemaVersion": "1.0"})
    _sub(root, "displayName").text = PRODUCT
    _sub(root, "description").text = f"Zasady przeglądarki {PRODUCT}"
    resources = _sub(root, "resources")
    strings = _sub(resources, "stringTable")

    def add(identifier: str, text: str) -> None:
        _sub(strings, "string", id=identifier).text = text

    add("NexusOne", PRODUCT)
    add("SUPPORTED_NexusOne", PRODUCT)
    for label, category_id in categories(catalog).items():
        add(category_id, label)
    presentations = _sub(resources, "presentationTable")
    for definition in catalog["zasady"]:
        name = definition["nazwa"]
        add(name, definition["etykieta"])
        add(f"{name}_Explain", definition["opis"])
        if definition["typ"] == "boolean":
            continue
        presentation = _sub(presentations, "presentation", id=name)
        if definition["typ"] == "integer":
            for option in definition["opcje"]:
                add(f"{name}_{option['wartosc']}", option["etykieta"])
            dropdown = _sub(presentation, "dropdownList", refId=name, noSort="true", defaultItem="0")
            dropdown.text = definition["etykieta"]
        elif definition["typ"] == "string":
            box = _sub(presentation, "textBox", refId=name)
            _sub(box, "label").text = definition["etykieta"]
        else:
            _sub(presentation, "listBox", refId=f"{name}List").text = definition["etykieta"]
    return _serialize(root)


def build_updater_admx() -> bytes:
    """Group Policy of Nexus One Updater (ADR-0076): own file, because these values live in another key."""
    root = ET.Element(_tag("policyDefinitions"), {"revision": "1.0", "schemaVersion": "1.0"})
    namespaces = _sub(root, "policyNamespaces")
    _sub(namespaces, "target", prefix="nexusoneupdater", namespace=UPDATER_ADMX_TARGET_NAMESPACE)
    _sub(namespaces, "using", prefix="windows", namespace="Microsoft.Policies.Windows")
    _sub(root, "resources", minRequiredRevision="1.0")
    supported = _sub(_sub(root, "supportedOn"), "definitions")
    _sub(supported, "definition", name="SUPPORTED_NexusOneUpdater", displayName="$(string.SUPPORTED_NexusOneUpdater)")
    _sub(_sub(root, "categories"), "category", name="NexusOneUpdater", displayName="$(string.NexusOneUpdater)")
    policies = _sub(root, "policies")
    for name, value_name, kind in UPDATER_POLICIES:
        policy = _sub(
            policies, "policy", name=name, **{"class": "Machine"}, displayName=f"$(string.{name})",
            explainText=f"$(string.{name}_Explain)", presentation=f"$(presentation.{name})", key=UPDATER_POLICY_KEY)
        _sub(policy, "parentCategory", ref="NexusOneUpdater")
        _sub(policy, "supportedOn", ref="SUPPORTED_NexusOneUpdater")
        elements = _sub(policy, "elements")
        if kind == "mode":
            enum = _sub(elements, "enum", id=name, valueName=value_name, required="true")
            for mode in UPDATER_MODES:
                item = _sub(enum, "item", displayName=f"$(string.{name}_{mode})")
                _sub(_sub(item, "value"), "decimal", value=str(mode))
        else:
            _sub(elements, "decimal", id=name, valueName=value_name, minValue="0", maxValue="43200", required="true")
    return _serialize(root)


def build_updater_adml() -> bytes:
    root = ET.Element(_tag("policyDefinitionResources"), {"revision": "1.0", "schemaVersion": "1.0"})
    _sub(root, "displayName").text = f"{PRODUCT}: aktualizacje"
    _sub(root, "description").text = f"Zasady aktualizatora {PRODUCT}"
    resources = _sub(root, "resources")
    strings = _sub(resources, "stringTable")

    def add(identifier: str, text: str) -> None:
        _sub(strings, "string", id=identifier).text = text

    add("NexusOneUpdater", f"{PRODUCT}: aktualizacje")
    add("SUPPORTED_NexusOneUpdater", PRODUCT)
    presentations = _sub(resources, "presentationTable")
    for name, _value_name, kind in UPDATER_POLICIES:
        label, explanation = UPDATER_TEXTS[name]
        add(name, label)
        add(f"{name}_Explain", explanation)
        presentation = _sub(presentations, "presentation", id=name)
        if kind == "mode":
            for mode, text in UPDATER_MODES.items():
                add(f"{name}_{mode}", text)
            _sub(presentation, "dropdownList", refId=name, noSort="true", defaultItem="0").text = label
        else:
            _sub(presentation, "decimalTextBox", refId=name, defaultValue="300").text = label
    return _serialize(root)


def build_linux_json(values: dict) -> str:
    return json.dumps(values, ensure_ascii=False, indent=2, sort_keys=True) + "\n"


def build_mobileconfig(values: dict, organization: str, bundle_id: str = MACOS_BUNDLE_ID) -> bytes:
    """Configuration profile for MDM; identifiers are derived from the content, so the same values give the same file."""
    seed = json.dumps([bundle_id, organization, values], sort_keys=True, ensure_ascii=False)
    payload = {
        "PayloadType": bundle_id,
        "PayloadIdentifier": f"{bundle_id}.policies",
        "PayloadUUID": str(uuid.uuid5(uuid.NAMESPACE_URL, f"{seed}:payload")).upper(),
        "PayloadVersion": 1,
        "PayloadDisplayName": f"{PRODUCT}: zasady",
        **values,
    }
    profile = {
        "PayloadType": "Configuration",
        "PayloadIdentifier": f"{bundle_id}.profile",
        "PayloadUUID": str(uuid.uuid5(uuid.NAMESPACE_URL, f"{seed}:profile")).upper(),
        "PayloadVersion": 1,
        "PayloadScope": "System",
        "PayloadDisplayName": f"{PRODUCT}: zasady organizacji",
        "PayloadOrganization": organization,
        "PayloadContent": [payload],
    }
    return plistlib.dumps(profile, fmt=plistlib.FMT_XML, sort_keys=True)


def _reg_text(value: str) -> str:
    return '"' + value.replace("\\", "\\\\").replace('"', '\\"') + '"'


def build_reg(values: dict) -> bytes:
    """Registry file for machine policies (UTF-16 with BOM, as Registry Editor writes and reads it)."""
    root = f"HKEY_LOCAL_MACHINE\\{WINDOWS_POLICY_KEY}"
    lines = ["Windows Registry Editor Version 5.00", "", f"[{root}]"]
    lists = {}
    for name, value in sorted(values.items()):
        if isinstance(value, bool):
            lines.append(f'"{name}"=dword:{int(value):08x}')
        elif isinstance(value, int):
            lines.append(f'"{name}"=dword:{value:08x}')
        elif isinstance(value, str):
            lines.append(f'"{name}"={_reg_text(value)}')
        else:
            lists[name] = value
    for name, items in lists.items():
        lines += ["", f"[{root}\\{name}]"]
        lines += [f'"{index}"={_reg_text(item)}' for index, item in enumerate(items, start=1)]
    return ("\r\n".join(lines) + "\r\n").encode("utf-16")


def write(path: pathlib.Path, data: bytes | str) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    if isinstance(data, str):
        data = data.encode("utf-8")
    path.write_bytes(data)


def main(argv: list[str]) -> int:
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument("--catalog", required=True, help="https URL of katalog-zasad or a JSON file")
    parser.add_argument("--output", required=True, type=pathlib.Path)
    parser.add_argument("--values", type=pathlib.Path, help="JSON object: policy name -> value")
    parser.add_argument("--organization", default="Organizacja", help="name shown in the macOS profile")
    arguments = parser.parse_args(argv)
    try:
        catalog = load_catalog(arguments.catalog)
        values = None
        if arguments.values:
            values = validate_values(catalog, json.loads(arguments.values.read_text(encoding="utf-8")))
    except (TemplateError, OSError, ValueError) as error:
        print(f"Error: {error}", file=sys.stderr)
        return 1
    out = arguments.output
    write(out / "windows" / ADMX_FILE, build_admx(catalog))
    write(out / "windows" / UPDATER_ADMX_FILE, build_updater_admx())
    for language in LANGUAGES:
        write(out / "windows" / language / "nexus-one.adml", build_adml(catalog))
        write(out / "windows" / language / "nexus-one-updater.adml", build_updater_adml())
    if values is not None:
        write(out / "windows" / "nexus-one.reg", build_reg(values))
        write(out / "macos" / f"{MACOS_BUNDLE_ID}.mobileconfig", build_mobileconfig(values, arguments.organization))
        write(out / "linux" / "nexus-one.json", build_linux_json(values))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
