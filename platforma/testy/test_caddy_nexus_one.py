# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
"""Serwer Caddy (pliki platforma/caddy/*.caddy) kieruje ruch Nexus One tylko do działających usług.

Pierwszy tor Nexus One nie ma serwera produkcji, a jego serwer Sync przedsionka (8970, aktualizacje 8971)
zastąpił stos danaco-nexus-one@staging (8980–8982). Import serwera Caddy na porty bez usługi wystawiałby
w internecie dowolną usługę, która zajęła wolny port pętli zwrotnej (03.10.2026: diagnostykę serwera
na 8960).
"""

from __future__ import annotations

import re
from pathlib import Path

import pytest

PLATFORMA = Path(__file__).resolve().parents[1]
CADDY = PLATFORMA / "caddy"
CADDY_API = CADDY / "danaco-nexus-app.caddy"
CADDY_HOME = CADDY / "danaco-nexus-home.caddy"
#: Porty pierwszego toru Nexus One (Sync i aktualizacje produkcji oraz przedsionka) — bez usług.
PORTY_WYCOFANE = frozenset({"8960", "8961", "8970", "8971"})
#: Usługi stosów danaco-nexus-one@<etap> pod prefiksem /nexus-one2, wkompilowanym w wydane przeglądarki.
PORTY_STOSOW = {
    "api.danaco-nexus.pl": ("8990", "8991", "8992"),
    "test.danaco-nexus.pl": ("8980", "8981", "8982"),
}
BLOKI = [(CADDY_API, "api.danaco-nexus.pl"), (CADDY_HOME, "test.danaco-nexus.pl")]


def _bez_komentarzy(tekst: str) -> str:
    return "\n".join(wiersz for wiersz in tekst.splitlines() if not wiersz.lstrip().startswith("#"))


def test_caddy_nie_kieruje_ruchu_na_porty_pierwszego_toru() -> None:
    tekst = "\n".join(
        _bez_komentarzy(plik.read_text(encoding="utf-8")) for plik in sorted(CADDY.glob("*.caddy"))
    )
    porty = set(re.findall(r"127\.0\.0\.1:(\d+)", tekst))
    assert not porty & PORTY_WYCOFANE, sorted(porty & PORTY_WYCOFANE)


def _blok(plik: Path, host: str) -> str:
    tekst = _bez_komentarzy(plik.read_text(encoding="utf-8"))
    return tekst.split(f"\n{host} {{", 1)[1].split("\n}\n", 1)[0]


@pytest.mark.parametrize(("plik", "host"), BLOKI)
def test_sciezki_pierwszego_toru_koncza_sie_404(plik: Path, host: str) -> None:
    blok = _blok(plik, host)
    assert re.search(r"handle /nexus-one/\* \{\s*respond 404\s*\}", blok)
    assert "import danaco-nexus-one " not in blok


def test_brak_fragmentu_pierwszego_toru() -> None:
    tekst = "\n".join(
        _bez_komentarzy(plik.read_text(encoding="utf-8")) for plik in sorted(CADDY.glob("*.caddy"))
    )
    assert "(danaco-nexus-one)" not in tekst and "import danaco-nexus-one " not in tekst


@pytest.mark.parametrize(("plik", "host"), BLOKI)
def test_uslugi_stosow_pod_prefiksem_nexus_one2(plik: Path, host: str) -> None:
    porty = " ".join(f"127.0.0.1:{port}" for port in PORTY_STOSOW[host])
    assert f"import danaco-nexus-one2 {porty}" in _blok(plik, host)


def test_sciezki_wewnetrzne_zamkniete_takze_z_separatorem_innym_niz_ukosnik() -> None:
    """Znak spoza słowa po ``wewnetrzne`` (``;``, ``%00``, ``.``) też daje 404 Caddy, nie tylko ``/``."""
    fragment = _bez_komentarzy((CADDY / "00-nexus-common.caddy").read_text(encoding="utf-8"))
    wzorce = re.findall(r"@wewnetrzne path_regexp (\S+)", fragment)
    assert len(wzorce) == 2
    for wzorzec in wzorce:
        regula = re.compile(wzorzec)
        for sciezka in (
            "/wewnetrzne",
            "/wewnetrzne/konta/a/usun",
            "/wewnetrzne;x",
            "/WEWNETRZNE.",
            "//wewnetrzne\0",
        ):
            assert regula.match(sciezka), (wzorzec, sciezka)
        assert not regula.match("/wewnetrznex"), wzorzec


def test_trasy_wewnetrzne_nexusa_zamkniete_przed_proxy_aplikacji() -> None:
    """``/api/wewnetrzne/…`` (rodziny i organizacje dla Home) daje 404 Caddy, także z innym separatorem."""
    fragment = _bez_komentarzy((CADDY / "00-nexus-common.caddy").read_text(encoding="utf-8"))
    blok = fragment.split("(danaco-nexus-aplikacja-proxy) {", 1)[1].split("\n}\n", 1)[0]
    (wzorzec,) = re.findall(r"@wewnetrzne_nexusa path_regexp (\S+)", blok)
    assert blok.index("respond @wewnetrzne_nexusa 404") < blok.index("reverse_proxy")
    regula = re.compile(wzorzec)
    zamkniete = ("/api/wewnetrzne/konta/a/rodzina", "/API/wewnetrzne", "//api//wewnetrzne;x")
    for sciezka in zamkniete:
        assert regula.match(sciezka), sciezka
    for sciezka in ("/api/wewnetrznex", "/api/nexus-one/zasady-profilu", "/wewnetrzne/konta/a/usun"):
        assert not regula.match(sciezka), sciezka
