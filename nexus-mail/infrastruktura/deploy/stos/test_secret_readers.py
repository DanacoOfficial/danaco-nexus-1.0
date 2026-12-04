# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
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


HOST_MAIL = COMPOSE.parent / "compose.host-mail.yaml"
PRODUCTION_ACCOUNT = "1076"


def host_network_services() -> dict[str, str]:
    """Service name → its block in compose.host-mail.yaml, for the services on the host network."""
    text = HOST_MAIL.read_text(encoding="utf-8").split("\nservices:\n", 1)[1]
    blocks = re.split(r"^  (?=[\w-]+:\n)", text, flags=re.MULTILINE)
    services = {block.split(":", 1)[0]: block for block in blocks if block.strip()}
    return {name: block for name, block in services.items() if "network_mode: host" in block}


def test_production_host_network_services_run_as_the_production_account() -> None:
    services = host_network_services()
    assert {"control-plane", "admin-api", "maintenance", "web", "account-center", "admin"} <= set(services)
    wrong = sorted(n for n, b in services.items() if f"user: '{PRODUCTION_ACCOUNT}:{PRODUCTION_ACCOUNT}'" not in b)
    assert not wrong, f"services on the host network without user {PRODUCTION_ACCOUNT}: {wrong}"


def test_production_secrets_are_readable_by_the_production_account() -> None:
    text = SCRIPT.read_text(encoding="utf-8")
    branch = text.split('if [ "$stage" = produkcja ]; then\n', 1)[1].split("\nfi\n", 1)[0]
    assert f"node_uid={PRODUCTION_ACCOUNT}" in branch
    assert f"curl_uid={PRODUCTION_ACCOUNT}" in branch


def test_production_assistant_runs_on_the_host_network_as_the_production_account() -> None:
    text = (COMPOSE.parent / "compose.host-mail-assistant.yaml").read_text(encoding="utf-8")
    assistant = text.split("\n  assistant:\n", 1)[1].split("\n\n", 1)[0]
    assert "network_mode: host" in assistant
    assert f"user: '{PRODUCTION_ACCOUNT}:{PRODUCTION_ACCOUNT}'" in assistant
    assert "ASSISTANT_URL: http://127.0.0.1:${PORT_ASSISTANT:?}" in text
