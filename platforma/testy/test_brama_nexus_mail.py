"""Trasy Nexus Mail w bramie (``caddy/*.caddy``): jeden adres poczty na etap (ADR-0032 Nexus Mail)."""

from __future__ import annotations

from pathlib import Path

from test_brama_naglowki import _blok

CADDY = Path(__file__).resolve().parents[1] / "caddy"


def test_fragment_kieruje_sciezki_do_uslug() -> None:
    fragment = _blok((CADDY / "00-nexus-wspolne.caddy").read_text(encoding="utf-8"), "(danaco-nexus-mail) {")
    jmap = _blok(fragment, "\thandle @jmap {")
    assert "@jmap path /jmap /jmap/* /.well-known/jmap /dav/*" in fragment
    assert "reverse_proxy {args[4]}" in jmap and "flush_interval -1" in jmap
    assert "reverse_proxy {args[3]}" in _blok(fragment, "\thandle /v1/me/mail-token {")
    assert "reverse_proxy {args[1]}" in _blok(fragment, "\thandle /ustawienia* {")
    assert "reverse_proxy {args[2]}" in _blok(fragment, "\thandle /admin* {")
    assert "reverse_proxy {args[0]}" in _blok(fragment, "\thandle {")


def test_etapy_poczty_na_swoich_portach() -> None:
    produkty = (CADDY / "danaco-nexus-produkty.caddy").read_text(encoding="utf-8")
    produkcja = _blok(produkty, "poczta.danaco-nexus.pl {")
    assert (
        "import danaco-nexus-mail 127.0.0.1:8910 127.0.0.1:8911 127.0.0.1:8912 127.0.0.1:8913 127.0.0.1:8080"
        in produkcja
    )
    assert "redir" not in produkcja
    przedsionek = _blok(produkty, "test-poczta.danaco-nexus.pl {")
    assert "\timport danaco-nexus-przedsionek\n" in przedsionek and "basic_auth @z_zewnatrz" in przedsionek
    assert (
        "import danaco-nexus-mail 127.0.0.1:8900 127.0.0.1:8901 127.0.0.1:8902 127.0.0.1:8903 127.0.0.1:8907"
        in przedsionek
    )
