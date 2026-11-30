# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
"""Nagłówki bezpieczeństwa serwera Caddy (``platforma/caddy``): strony poczty i błędy przedsionka."""

from __future__ import annotations

import json
import os
import shutil
import subprocess
from pathlib import Path

import pytest

PLATFORMA = Path(__file__).resolve().parents[1]
CADDY = PLATFORMA / "caddy"


def _blok(tekst: str, poczatek: str) -> str:
    """Treść bloku Caddyfile od wiersza ``poczatek`` do domykającego nawiasu."""
    wiersze = tekst.splitlines()
    start = wiersze.index(poczatek)
    glebokosc = 0
    for numer in range(start, len(wiersze)):
        glebokosc += wiersze[numer].count("{") - wiersze[numer].count("}")
        if glebokosc == 0:
            return "\n".join(wiersze[start : numer + 1])
    raise AssertionError(f"niedomknięty blok {poczatek}")


def test_strony_poczty_maja_csp_i_zakaz_ramek() -> None:
    naglowki = _blok((CADDY / "mail.caddy").read_text(encoding="utf-8"), "(danaco-mail-naglowki) {")
    assert "Content-Security-Policy" in naglowki and "frame-ancestors 'none'" in naglowki
    assert "default-src 'none'" in naglowki
    assert "X-Frame-Options DENY" in naglowki and "Referrer-Policy" in naglowki


def test_bledy_przedsionka_dostaja_naglowki_witryny() -> None:
    """Odpowiedź 401 basic_auth omija odroczone nagłówki; handle_errors nakłada je na każdy błąd."""
    wspolne = (CADDY / "00-nexus-common.caddy").read_text(encoding="utf-8")
    bledy = _blok(_blok(wspolne, "(danaco-nexus-staging) {"), "\thandle_errors {")
    assert "import danaco-nexus-naglowki" in bledy
    for plik, host in (
        ("danaco-nexus-home.caddy", "test.danaco-nexus.pl {"),
        ("danaco-nexus-app.caddy", "test-app.danaco-nexus.pl {"),
        ("danaco-nexus-website.caddy", "test-nexus.danaco-nexus.pl {"),
        ("danaco-nexus-products.caddy", "test-one.danaco-nexus.pl {"),
        ("danaco-nexus-products.caddy", "test-poczta.danaco-nexus.pl {"),
    ):
        blok = _blok((CADDY / plik).read_text(encoding="utf-8"), host)
        assert "\timport danaco-nexus-staging\n" in blok, host


def test_csp_strony_nexus_mail_pl_po_adaptacji(tmp_path: Path) -> None:
    """Sam Caddy czyta plik tak jak test: nagłówki fragmentu trafiają do trasy nexus.mail.pl."""
    if shutil.which("caddy") is None:
        # Na serwerze i w CI (WYMAGAJ_NARZEDZI=1) brak programu to porażka, nie ciche pominięcie.
        if os.environ.get("WYMAGAJ_NARZEDZI") == "1":
            pytest.fail("brak programu caddy, a WYMAGAJ_NARZEDZI=1")
        pytest.skip("brak programu caddy")
    env = {**os.environ, "XDG_DATA_HOME": str(tmp_path), "XDG_CONFIG_HOME": str(tmp_path)}
    wynik = subprocess.run(
        ["caddy", "adapt", "--config", str(CADDY / "mail.caddy"), "--adapter", "caddyfile"],
        capture_output=True,
        text=True,
        env=env,
        timeout=60,
        check=False,
    )
    assert wynik.returncode == 0, wynik.stderr[-500:]
    trasy = [
        trasa
        for serwer in json.loads(wynik.stdout)["apps"]["http"]["servers"].values()
        for trasa in serwer["routes"]
        if any("nexus.mail.pl" in dopasowanie.get("host", []) for dopasowanie in trasa.get("match", []))
    ]
    assert trasy and "Content-Security-Policy" in json.dumps(trasy)
