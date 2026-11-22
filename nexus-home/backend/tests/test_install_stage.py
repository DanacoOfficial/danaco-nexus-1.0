# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
"""Konfiguracja etapu z ``deploy/install-stage.sh``: back-channel logout wszystkich klientów Nexus Mail."""

from __future__ import annotations

import re
from pathlib import Path

import pytest

from nexus_accounts.oidc.clients import KLIENCI
from nexus_home.config import Settings

SKRYPT = Path(__file__).resolve().parents[2] / "deploy" / "install-stage.sh"


def _klienci_poczty_skryptu() -> list[str]:
    dopasowanie = re.search(r"^KLIENCI_POCZTY=\(([^)]*)\)", SKRYPT.read_text(encoding="utf-8"), re.MULTILINE)
    assert dopasowanie, "install-stage.sh nie ma listy KLIENCI_POCZTY"
    return dopasowanie.group(1).split()


def test_lista_obejmuje_wszystkich_klientow_nexus_mail() -> None:
    assert sorted(_klienci_poczty_skryptu()) == sorted(k for k in KLIENCI if k.startswith("nexus-mail-"))


@pytest.mark.parametrize("mail", ["http://127.0.0.1:8913", "http://127.0.0.1:8903"])
def test_adresy_wylogowania_przechodza_walidacje_ustawien(tmp_path: Path, mail: str) -> None:
    adresy = {klient: f"{mail}/v1/auth/backchannel-logout" for klient in _klienci_poczty_skryptu()}
    ustawienia = Settings(data_dir=tmp_path, oidc_wylogowanie_zaplecza=adresy)
    assert ustawienia.oidc_wylogowanie_zaplecza == adresy
