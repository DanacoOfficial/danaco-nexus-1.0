# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
"""Ruch wychodzący przez proxy bramy: plik nadpisania
/danaco-nexus/danaco-projects/danaco-nexus-1.0/repositories/danaco-nexus-1.0/platforma/jednostki/overlays/egress-proxy.conf
i dokument /danaco-nexus/danaco-projects/danaco-nexus-1.0/repositories/danaco-nexus-1.0/platforma/OUTBOUND-TRAFFIC.md."""

from __future__ import annotations

import re
from pathlib import Path

PLATFORM = Path(__file__).resolve().parents[1]
OVERLAY = PLATFORM / "jednostki" / "overlays" / "egress-proxy.conf"
DOCUMENT = PLATFORM / "OUTBOUND-TRAFFIC.md"
PROXY = "http://127.0.0.1:18482"
NO_PROXY_HOSTS = ["localhost", "127.0.0.1", "::1", "danaco-nexus.pl", ".danaco-nexus.pl", "nexus.mail.pl", ".nexus.mail.pl"]
CONFIG_HEADER = "# Wygenerowane z danaco-config: danaco-server-config/systemd/nexus/danaco-nexus/egress-proxy.conf"


def _environment() -> dict[str, str]:
    values: dict[str, str] = {}
    for line in OVERLAY.read_text(encoding="utf-8").splitlines():
        if line.startswith("Environment="):
            for pair in line.removeprefix("Environment=").split():
                name, _, value = pair.partition("=")
                values[name] = value
    return values


def test_first_line_names_config_repository_file() -> None:
    assert OVERLAY.read_text(encoding="utf-8").splitlines()[0].startswith(CONFIG_HEADER)


def test_proxy_and_exceptions_in_both_spellings() -> None:
    values = _environment()
    assert values["HTTPS_PROXY"] == values["https_proxy"] == PROXY
    assert values["NO_PROXY"] == values["no_proxy"] == ",".join(NO_PROXY_HOSTS)
    assert "HTTP_PROXY" not in values and "ALL_PROXY" not in values


def test_unit_depends_on_proxy() -> None:
    text = OVERLAY.read_text(encoding="utf-8")
    assert "Wants=danaco-api-gateway-egress.service" in text
    assert "After=danaco-api-gateway-egress.service" in text


def test_document_names_proxy_address_and_exceptions() -> None:
    text = DOCUMENT.read_text(encoding="utf-8")
    assert "127.0.0.1:18482" in text
    assert "NO_PROXY=" + ",".join(NO_PROXY_HOSTS) in text
    assert re.search(r"^## 8\. Kryteria odbioru$", text, re.MULTILINE)
