# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           tests/migrations/test_checksums.py
# Responsibility:   Implements test_checksums.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl

import hashlib
import unittest
from pathlib import Path

REPO = Path(__file__).resolve().parents[2]
LIST = Path(__file__).with_name("checksums.tsv")
#: Pliki migracji objęte wykazem: wersje alembic, znaczniki pakietów migracji, migracje i migawki drizzle oraz dziennik.
GLOBS = (
    "services/*/*/migrations/versions/*.py",
    "services/*/*/migrations/account_tables/*.py",
    "services/nexus-one-sync/drizzle/*.sql",
    "services/nexus-one-sync/drizzle/meta/*.json",
)


def read_list() -> dict[str, str]:
    rows = {}
    for line in LIST.read_text(encoding="utf-8").splitlines():
        if line.strip() and not line.startswith("#"):
            path, digest, _source = line.split("\t", 2)
            rows[path] = digest
    return rows


def found_files() -> set[str]:
    return {str(path.relative_to(REPO)) for pattern in GLOBS for path in REPO.glob(pattern)}


class MigrationChecksumsTest(unittest.TestCase):
    def test_every_migration_file_is_listed(self) -> None:
        self.assertEqual(sorted(found_files() - set(read_list())), [], "nowy plik migracji bez wpisu w checksums.tsv")

    def test_every_listed_file_exists(self) -> None:
        self.assertEqual(sorted(set(read_list()) - found_files()), [], "wpis w checksums.tsv bez pliku migracji")

    def test_content_matches_released_bytes(self) -> None:
        changed = [
            path
            for path, digest in read_list().items()
            if hashlib.sha256((REPO / path).read_bytes()).hexdigest() != digest
        ]
        self.assertEqual(
            changed, [], "migracja zmieniona po zastosowaniu: zmianę schematu wprowadza nowa migracja, nie edycja istniejącej"
        )


if __name__ == "__main__":
    unittest.main()

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
