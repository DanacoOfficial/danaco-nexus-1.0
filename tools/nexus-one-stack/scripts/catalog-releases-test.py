# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           tools/nexus-one-stack/scripts/catalog-releases-test.py
# Responsibility:   Implements catalog-releases-test.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Tests of catalog-releases.py; run with `python3 infrastruktura/deploy/katalog-wydan-test.py`."""

import importlib.util
import json
import pathlib
import shutil
import tempfile
import unittest

SPEC = importlib.util.spec_from_file_location(
    "katalog_wydan", pathlib.Path(__file__).with_name("catalog-releases.py")
)
katalog = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(katalog)

APPID = "{8a4e2b91-5c3d-4f76-a1e8-6b9d0c2f4e37}"


class CatalogTest(unittest.TestCase):
    def setUp(self):
        self.dir = pathlib.Path(tempfile.mkdtemp(dir=tempfile.gettempdir()))
        self.addCleanup(shutil.rmtree, self.dir, ignore_errors=True)

    def write(self, name: str, content: bytes) -> pathlib.Path:
        path = self.dir / name
        path.write_bytes(content)
        return path

    def run_omaha(self, version: str, content: bytes) -> list:
        crx = self.write(f"{version}.crx3", content)
        catalog = self.dir / "releases.json"
        katalog.omaha(
            katalog_args(catalog=str(catalog), version=version, appid=APPID, crx=str(crx), url=f"https://x/{version}")
        )
        return json.loads(catalog.read_text())

    def test_omaha_adds_and_replaces_a_version(self):
        self.run_omaha("154.0.8037.1004", b"one")
        releases = self.run_omaha("154.0.8037.1004", b"two")
        self.assertEqual(len(releases), 1)
        self.assertEqual(releases[0]["full"]["size"], 3)
        self.assertEqual(releases[0]["installer"]["path"], "mini_installer.exe")

    def test_omaha_keeps_a_withdrawn_version_withdrawn(self):
        self.run_omaha("154.0.8037.1004", b"one")
        catalog = self.dir / "releases.json"
        withdrawn = json.loads(catalog.read_text())
        withdrawn[0]["pulled"] = True
        catalog.write_text(json.dumps(withdrawn))
        releases = self.run_omaha("154.0.8037.1004", b"two")
        self.assertEqual(len(releases), 1)
        self.assertTrue(releases[0]["pulled"])
        self.assertEqual(releases[0]["full"]["size"], 3)

    def test_omaha_leaves_no_temporary_file(self):
        self.run_omaha("154.0.8037.1004", b"one")
        self.assertEqual(sorted(path.name for path in self.dir.glob("releases*")), ["releases.json"])

    def test_omaha_keeps_other_versions(self):
        self.run_omaha("154.0.8037.1003", b"a")
        releases = self.run_omaha("154.0.8037.1004", b"b")
        self.assertEqual([r["version"] for r in releases], ["154.0.8037.1003", "154.0.8037.1004"])

    def test_user_changes_reads_only_the_user_section(self):
        notes = self.write(
            "notes.md",
            "# T\n\n## Dla użytkownika\n- **Jeden** opis\n- Drugi\n\n## Pod spodem\n- ukryte\n".encode(),
        )
        self.assertEqual(katalog.user_changes(notes), ["Jeden opis", "Drugi"])

    def test_page_manifest_sorts_versions_and_replaces_files(self):
        manifest = self.dir / "wydania.json"
        installer = self.write("NexusOne-1.exe", b"abc")
        for version in ("154.0.8037.1003", "154.0.8037.1004", "154.0.8037.1004"):
            katalog.strona(
                katalog_args(
                    manifest=str(manifest),
                    version=version,
                    date="2026-10-11",
                    notes=None,
                    file=[f"windows,x64,instalator,{installer},https://x/NexusOne-1.exe"],
                    link=[],
                )
            )
        versions = json.loads(manifest.read_text())["wersje"]
        self.assertEqual([v["wersja"] for v in versions], ["154.0.8037.1004", "154.0.8037.1003"])
        self.assertEqual(len(versions[0]["pliki"]), 1)
        self.assertEqual(versions[0]["pliki"][0]["rozmiar"], 3)

    def run_page(self, manifest: pathlib.Path, version: str, files: list[str], links: list[str]) -> list:
        katalog.strona(
            katalog_args(manifest=str(manifest), version=version, date="2026-10-12", notes=None, file=files, link=links)
        )
        return json.loads(manifest.read_text())["wersje"]

    def test_page_manifest_lists_an_apk_with_its_sum_and_a_store_link_without_one(self):
        manifest = self.dir / "wydania.json"
        apk = self.write("NexusOne-156.0.8078.1004-android-arm64.apk", b"apk!")
        store = "https://play.google.com/store/apps/details?id=pl.danaco.nexusone"
        versions = self.run_page(
            manifest,
            "156.0.8078.1004",
            [f"android,arm64,apk,{apk},https://x/android/production/{apk.name}"],
            [f"android,arm64,sklep,{store}"],
        )
        files = {f["rodzaj"]: f for f in versions[0]["pliki"]}
        self.assertEqual(files["apk"]["rozmiar"], 4)
        self.assertEqual(files["apk"]["nazwa"], apk.name)
        self.assertEqual(len(files["apk"]["sha256"]), 64)
        # The product page reads only the address of a store entry: no file, no sum, no size.
        self.assertEqual(files["sklep"], {"system": "android", "architektura": "arm64", "rodzaj": "sklep", "adres": store})

    def test_page_manifest_replaces_an_apk_and_keeps_windows_files_of_the_version(self):
        manifest = self.dir / "wydania.json"
        installer = self.write("NexusOne-1.exe", b"abc")
        first = self.write("a.apk", b"one")
        second = self.write("b.apk", b"three")
        self.run_page(manifest, "156.0.8078.1004", [f"windows,x64,instalator,{installer},https://x/1.exe"], [])
        self.run_page(manifest, "156.0.8078.1004", [f"android,arm64,apk,{first},https://x/a.apk"], [])
        versions = self.run_page(manifest, "156.0.8078.1004", [f"android,arm64,apk,{second},https://x/b.apk"], [])
        self.assertEqual(len(versions), 1)
        by_kind = {f["rodzaj"]: f for f in versions[0]["pliki"]}
        self.assertEqual(sorted(by_kind), ["apk", "instalator"])
        self.assertEqual(by_kind["apk"]["nazwa"], "b.apk")
        self.assertEqual(by_kind["apk"]["rozmiar"], 5)

    def test_page_manifest_refuses_a_store_link_that_is_not_https(self):
        manifest = self.dir / "wydania.json"
        with self.assertRaises(SystemExit):
            self.run_page(manifest, "156.0.8078.1004", [], ["android,arm64,sklep,http://play.example/app"])
        self.assertFalse(manifest.exists())


def katalog_args(**values):
    return type("Arguments", (), values)()


if __name__ == "__main__":
    unittest.main()

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
