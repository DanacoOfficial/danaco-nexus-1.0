"""Nagłówki bezpieczeństwa bramy (``deploy/caddy``): strony poczty i odpowiedzi błędów przedsionka."""

from __future__ import annotations

import json
import os
import shutil
import subprocess
from pathlib import Path

import pytest

KORZEN = Path(__file__).resolve().parents[2]
CADDY = KORZEN / "deploy" / "caddy"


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
    naglowki = _blok((CADDY / "poczta.caddy").read_text(encoding="utf-8"), "(danaco-poczta-naglowki) {")
    assert "Content-Security-Policy" in naglowki and "frame-ancestors 'none'" in naglowki
    assert "default-src 'none'" in naglowki
    assert "X-Frame-Options DENY" in naglowki and "Referrer-Policy" in naglowki


def test_bledy_przedsionka_dostaja_naglowki_witryny() -> None:
    """Odpowiedź 401 basic_auth omija odroczone nagłówki; handle_errors nakłada je na każdy błąd."""
    blok = _blok((CADDY / "danaco-nexus.caddy").read_text(encoding="utf-8"), "test.danaco-nexus.pl {")
    bledy = _blok(blok, "\thandle_errors {")
    assert "import danaco-nexus-naglowki" in bledy


@pytest.mark.skipif(shutil.which("caddy") is None, reason="brak programu caddy")
def test_csp_strony_nexus_mail_pl_po_adaptacji(tmp_path: Path) -> None:
    """Sam Caddy czyta plik tak jak test: nagłówki fragmentu trafiają do trasy nexus.mail.pl."""
    env = {**os.environ, "XDG_DATA_HOME": str(tmp_path), "XDG_CONFIG_HOME": str(tmp_path)}
    wynik = subprocess.run(
        ["caddy", "adapt", "--config", str(CADDY / "poczta.caddy"), "--adapter", "caddyfile"],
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
