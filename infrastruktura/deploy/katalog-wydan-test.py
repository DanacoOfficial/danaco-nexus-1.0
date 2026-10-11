"""Tests of katalog-wydan.py; run with `python3 infrastruktura/deploy/katalog-wydan-test.py`."""

import importlib.util
import json
import pathlib
import tempfile
import unittest

SPEC = importlib.util.spec_from_file_location(
    "katalog_wydan", pathlib.Path(__file__).with_name("katalog-wydan.py")
)
katalog = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(katalog)

APPID = "{8a4e2b91-5c3d-4f76-a1e8-6b9d0c2f4e37}"


class CatalogTest(unittest.TestCase):
    def setUp(self):
        self.dir = pathlib.Path(tempfile.mkdtemp(dir=tempfile.gettempdir()))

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
                )
            )
        versions = json.loads(manifest.read_text())["wersje"]
        self.assertEqual([v["wersja"] for v in versions], ["154.0.8037.1004", "154.0.8037.1003"])
        self.assertEqual(len(versions[0]["pliki"]), 1)
        self.assertEqual(versions[0]["pliki"][0]["rozmiar"], 3)


def katalog_args(**values):
    return type("Arguments", (), values)()


if __name__ == "__main__":
    unittest.main()
