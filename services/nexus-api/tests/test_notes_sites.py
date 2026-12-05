# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/test_notes_sites.py
# Responsibility:   Implements test_notes_sites.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Uwagi o witrynie przed publikacją: zasoby z cudzych serwerów i cudze adresy kanoniczne.

Kontrola działa przy publikacji (site_publish). Do 28.09.2026 mieszkała przy narzędziach
Web Kitu, które zniknęły razem z generatorem stron.
"""

from __future__ import annotations

from pathlib import Path

from nexus.creative.notes_sites import _uwagi_witryny


def test_uwagi_witryny_liczy_zasoby_a_nie_odsylacze(tmp_path: Path) -> None:
    """Uwaga ma dotyczyć wczytywanych zasobów; zwykły odsyłacz w treści nie jest usterką."""
    (tmp_path / "index.html").write_text(
        "<!doctype html><html><head>"
        '<link rel="stylesheet" href="https://cdn.example/styl.css">'
        '<link rel="stylesheet" href="/assets/styl.css">'
        "</head><body>"
        '<a href="https://astro.build">Astro</a>'
        '<a href="/o-nas">O nas</a>'
        '<img src="https://cdn.example/logo.png">'
        '<script src="/js/app.js"></script>'
        "</body></html>",
        encoding="utf-8",
    )

    uwagi = _uwagi_witryny(tmp_path)

    # Dwa zasoby z sieci (arkusz i obraz), nie trzy — odsyłacz w treści się nie liczy.
    # Ścieżek od korzenia domeny nie ma na liście uwag: te są naprawiane przy wstawianiu.
    assert len(uwagi) == 1
    assert "2 odwołań do zasobów z sieci" in uwagi[0]
    # Sama liczba nie mówi, co pobrać — nazwa serwera mówi.
    assert "cdn.example (2)" in uwagi[0]


def test_witryna_bez_zewnetrznych_zasobow_nie_ma_uwag(tmp_path: Path) -> None:
    (tmp_path / "index.html").write_text(
        '<!doctype html><link rel="stylesheet" href="style.css"><img src="img/logo.png">',
        encoding="utf-8",
    )
    assert _uwagi_witryny(tmp_path) == []


def test_kroje_z_google_dostaja_osobna_uwage(tmp_path: Path) -> None:
    """Hotlink do Google Fonts to nie tylko wygląd — to wysyłka adresu IP odwiedzającego."""
    (tmp_path / "index.html").write_text(
        '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter">'
        '<link rel="preconnect" href="https://fonts.gstatic.com">',
        encoding="utf-8",
    )

    uwagi = _uwagi_witryny(tmp_path)

    assert len(uwagi) == 2
    assert "adres IP odwiedzającego" in uwagi[1]
    assert "pyftsubset" in uwagi[1] and "repozytorium krojów serwera" in uwagi[1]


def test_witryna_z_cdn_bez_krojow_ma_jedna_uwage(tmp_path: Path) -> None:
    """Uwaga o krojach należy się tylko wtedy, gdy kroje faktycznie idą z Google."""
    (tmp_path / "index.html").write_text(
        '<script src="https://cdn.jsdelivr.net/npm/alpine.js"></script>', encoding="utf-8"
    )

    assert len(_uwagi_witryny(tmp_path)) == 1


def test_adresy_w_skryptach_sa_zgloszone_a_nie_przepisane(tmp_path: Path) -> None:
    """W JavaScripcie „/login” bywa adresem, kluczem albo tekstem — automat by je pomylił."""
    (tmp_path / "index.html").write_text("<p>bez zasobów z sieci</p>", encoding="utf-8")
    (tmp_path / "panel.js").write_text(
        'if (!zalogowany) location.href = "/login";\nconst api = "/api/data";\nconst x = "/ab";',
        encoding="utf-8",
    )

    uwagi = _uwagi_witryny(tmp_path)

    assert len(uwagi) == 1
    # „/ab” jest za krótkie, żeby uznać je za ścieżkę — liczymy dwa adresy, nie trzy.
    assert "2 adresów liczonych od korzenia" in uwagi[0]
    assert "site_write_file" in uwagi[0]


def test_cudzy_adres_kanoniczny_jest_zglaszany(tmp_path: Path) -> None:
    """Zostawiony `canonical` autora mówi wyszukiwarce, że strona użytkownika jest kopią."""
    (tmp_path / "index.html").write_text(
        '<link rel="canonical" href="https://dashboard.autor.dev/">'
        '<meta property="og:url" content="https://dashboard.autor.dev/">',
        encoding="utf-8",
    )
    (tmp_path / "cennik.html").write_text(
        '<link rel="canonical" href="https://dashboard.autor.dev/cennik">', encoding="utf-8"
    )

    uwagi = _uwagi_witryny(tmp_path)

    assert len(uwagi) == 1
    assert "dashboard.autor.dev (3)" in uwagi[0]
    assert "canonical" in uwagi[0]


def test_canonical_nie_liczy_sie_jako_zasob_z_sieci(tmp_path: Path) -> None:
    """`rel="canonical"` niczego nie pobiera — liczony jako zasób mieszał dwie różne sprawy."""
    (tmp_path / "index.html").write_text(
        '<link rel="canonical" href="https://autor.dev/">'
        '<link rel="alternate" hreflang="en" href="https://autor.dev/en/">'
        '<link rel="stylesheet" href="https://cdn.example/styl.css">'
        '<link rel="preconnect" href="https://cdn.example">',
        encoding="utf-8",
    )

    uwagi = _uwagi_witryny(tmp_path)

    # Dwie uwagi: zasoby z sieci (arkusz + preconnect) oraz cudzy adres kanoniczny.
    assert len(uwagi) == 2
    assert "2 odwołań do zasobów z sieci" in uwagi[0]
    assert "cdn.example (2)" in uwagi[0]
    assert "autor.dev" in uwagi[1]

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
