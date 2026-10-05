"""Zależności npm: wersje z poprawkami podatności i skan osv-scanner wszystkich blokad."""

from __future__ import annotations

import json
import re
import tomllib
from datetime import date
from pathlib import Path

KORZEN = Path(__file__).resolve().parents[2]
#: Najniższe wersje bez opublikowanych podatności (GHSA-p98j-92pf-mc4p, GHSA-gfhx-hw2g-v5hg).
MINIMALNE = {"dompurify": (3, 4, 16), "serialize-javascript": (7, 1, 2)}


def _wersja(tekst: str) -> tuple[int, ...]:
    return tuple(int(czesc) for czesc in re.findall(r"\d+", tekst)[:3])


def test_blokady_npm_nie_maja_wersji_z_podatnosciami() -> None:
    za_stare = []
    for blokada in sorted(KORZEN.glob("*/package-lock.json")):
        pakiety = json.loads(blokada.read_text(encoding="utf-8"))["packages"]
        for sciezka, opis in pakiety.items():
            nazwa = sciezka.rpartition("node_modules/")[2]
            if nazwa in MINIMALNE and _wersja(opis["version"]) < MINIMALNE[nazwa]:
                za_stare.append(f"{blokada.relative_to(KORZEN)}: {sciezka} {opis['version']}")
    assert za_stare == []


def test_skan_podatnosci_obejmuje_wszystkie_blokady() -> None:
    zbuduj = (KORZEN / "deploy" / "wydania" / "zbuduj.sh").read_text(encoding="utf-8")
    ci = (KORZEN / ".github" / "workflows" / "ci.yml").read_text(encoding="utf-8")
    krok_ci = ci[ci.index("- name: osv-scanner") :]
    krok_ci = krok_ci[: krok_ci.index("\n      - ")]
    blokady = [str(p.relative_to(KORZEN)) for p in sorted(KORZEN.glob("*/package-lock.json"))]
    for blokada in ["backend/uv.lock", *blokady]:
        assert blokada in zbuduj, f"zbuduj.sh: {blokada}"
        assert f"-L {blokada}" in krok_ci, f"ci.yml: {blokada}"


def test_wyjatki_osv_maja_termin_i_powod() -> None:
    for plik in KORZEN.glob("*/osv-scanner.toml"):
        for wyjatek in tomllib.loads(plik.read_text(encoding="utf-8")).get("IgnoredVulns", []):
            assert wyjatek.get("reason"), f"{plik}: {wyjatek.get('id')}"
            termin = wyjatek.get("ignoreUntil")
            assert isinstance(termin, date), f"{plik}: {wyjatek.get('id')} bez terminu"
