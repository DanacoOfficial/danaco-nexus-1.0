"""Every secret of compose.yaml has an entry in the readers table of uprawnienia-sekretow.sh.

A secret file missing from the table stays root:root 0640 without an ACL entry, so the container user cannot
read it and the service stops with EACCES at start. Run: `pytest -q test_secret_readers.py` in this directory.
"""

from __future__ import annotations

import re
from pathlib import Path

HERE = Path(__file__).parent
COMPOSE = HERE.parent.parent / "compose" / "compose.yaml"
SCRIPT = HERE / "uprawnienia-sekretow.sh"


def compose_secrets() -> set[str]:
    """Names in the top-level `secrets:` block of compose.yaml."""
    text = COMPOSE.read_text(encoding="utf-8")
    block = text.split("\nsecrets:\n", 1)[1]
    return set(re.findall(r"^  (\w+): \{ file: ", block, flags=re.MULTILINE))


def readers() -> set[str]:
    """Keys of the `readers` table of uprawnienia-sekretow.sh."""
    text = SCRIPT.read_text(encoding="utf-8")
    table = text.split("declare -A readers=(", 1)[1].split("\n)", 1)[0]
    return set(re.findall(r"^\s+\[(\w+)\]=", table, flags=re.MULTILINE))


def test_the_tables_are_read() -> None:
    assert {"postgres_password", "valkey_password", "home_service_token"} <= compose_secrets()
    assert {"postgres_password", "webhook_secret"} <= readers()


def test_every_compose_secret_has_an_entry_in_the_readers_table() -> None:
    missing = compose_secrets() - readers()
    assert not missing, f"secrets without readers in uprawnienia-sekretow.sh: {sorted(missing)}"
