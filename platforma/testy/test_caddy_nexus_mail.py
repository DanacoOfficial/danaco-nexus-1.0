# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
"""Trasy Nexus Mail w ``caddy/*.caddy``: jeden adres poczty na etap (ADR-0032 Nexus Mail)."""

from __future__ import annotations

from pathlib import Path

from test_caddy_naglowki import _blok

CADDY = Path(__file__).resolve().parents[1] / "caddy"


def test_fragment_kieruje_sciezki_do_uslug() -> None:
    fragment = _blok((CADDY / "00-nexus-common.caddy").read_text(encoding="utf-8"), "(danaco-nexus-mail) {")
    jmap = _blok(fragment, "\thandle @jmap {")
    assert "@jmap path /jmap /jmap/* /.well-known/jmap /dav/*" in fragment
    assert "reverse_proxy {args[4]}" in jmap and "flush_interval -1" in jmap
    sterowanie = _blok(fragment, "\thandle @sterowanie_male {")
    assert "reverse_proxy {args[3]}" in sterowanie and "max_size 64KB" in sterowanie
    trasy = (
        "/v1/me/mail-token", "/v1/me/push-devices*", "/v1/auth/backchannel-logout", "/desktop-releases/*",
    )
    for trasa in trasy:
        assert trasa in fragment.split("@sterowanie_male path ", 1)[1].splitlines()[0]
    assert "reverse_proxy {args[3]}" in _blok(fragment, "\thandle /v1/push/receive/* {")
    assert "reverse_proxy {args[5]}" in _blok(fragment, "\thandle /v1/assistant/* {")
    assert "reverse_proxy {args[1]}" in _blok(fragment, "\thandle /ustawienia* {")
    assert "reverse_proxy {args[2]}" in _blok(fragment, "\thandle /admin* {")
    assert "reverse_proxy {args[0]}" in _blok(fragment, "\thandle {")


def test_mail_internal_routes_closed_first() -> None:
    fragment = _blok((CADDY / "00-nexus-common.caddy").read_text(encoding="utf-8"), "(danaco-nexus-mail) {")
    wewnetrzne = fragment.index("\thandle @wewnetrzne_poczty {")
    assert "@wewnetrzne_poczty path_regexp (?i)^/+(v1/+service|wewnetrzne)(\\W|$)" in fragment
    assert wewnetrzne < fragment.index("\thandle @jmap {")
    assert fragment.count("import danaco-nexus-adres-klienta") >= 8


def test_etapy_poczty_na_swoich_portach() -> None:
    produkty = (CADDY / "danaco-nexus-products.caddy").read_text(encoding="utf-8")
    produkcja = _blok(produkty, "poczta.danaco-nexus.pl {")
    assert "redir https://danaco-nexus.pl/#nexus-mail 302" in produkcja
    assert "import danaco-nexus-mail" not in produkcja
    staging = _blok(produkty, "test-poczta.danaco-nexus.pl {")
    assert "\timport danaco-nexus-staging\n" in staging and "basic_auth @z_zewnatrz" in staging
    assert (
        "import danaco-nexus-mail 127.0.0.1:8900 127.0.0.1:8901 127.0.0.1:8902 127.0.0.1:8903 127.0.0.1:8907"
        " 127.0.0.1:8908" in staging
    )


def test_mail_staging_bearer_bypass_only_for_api() -> None:
    staging = _blok(
        (CADDY / "danaco-nexus-products.caddy").read_text(encoding="utf-8"), "test-poczta.danaco-nexus.pl {"
    )
    dopasowanie = _blok(staging, "\t@z_zewnatrz {")
    assert "not remote_ip 127.0.0.1/32 ::1" in dopasowanie
    assert "header Authorization Bearer*" in dopasowanie
    assert "path /v1/* /jmap /jmap/* /.well-known/jmap" in dopasowanie
