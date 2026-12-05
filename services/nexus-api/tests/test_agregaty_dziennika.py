# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
"""Agregaty dziennika dostępu dla pomiaru SEO (``deploy/seo/agregaty_dziennika.py``)."""

from __future__ import annotations

import importlib.util
import json
from pathlib import Path

from product_root import product_root

SKRYPT = product_root() / "deploy" / "seo" / "agregaty_dziennika.py"
_spec = importlib.util.spec_from_file_location("agregaty_dziennika", SKRYPT)
assert _spec and _spec.loader
agregaty = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(agregaty)

TS = 1790000000  # 2026-09-21 UTC


def _wpis(
    uri: str,
    status: int = 200,
    ua: str = "Mozilla/5.0",
    referer: str = "",
    host: str = "nexus.danaco-nexus.pl",
) -> str:
    naglowki = {"User-Agent": [ua]}
    if referer:
        naglowki["Referer"] = [referer]
    return json.dumps(
        {
            "ts": TS,
            "status": status,
            "request": {
                "client_ip": "203.0.113.7",
                "remote_ip": "203.0.113.7",
                "method": "GET",
                "host": host,
                "uri": uri,
                "headers": naglowki,
            },
        }
    )


def test_agregaty_bez_adresow_ip_i_zapytan(tmp_path: Path) -> None:
    dziennik = tmp_path / "access.log"
    dziennik.write_text(
        "\n".join(
            [
                _wpis("/portal/blog/plany-nexusa?token=tajny&email=a@b.pl", referer="https://www.google.com/"),
                _wpis("/portal/cennik", referer="https://chatgpt.com/"),
                _wpis("/portal/nie-ma", status=404),
                _wpis("/api/portal/tresci/blog/x", ua="Mozilla/5.0 (compatible; Googlebot/2.1)"),
                _wpis("/wyprobuj", ua="GPTBot/1.2", status=404),
                _wpis("/portal/blog", referer="https://nexus.danaco-nexus.pl/"),
                _wpis("/", host="app.danaco-nexus.pl"),
                "to nie jest JSON",
            ]
        ),
        encoding="utf-8",
    )
    wyniki = tmp_path / "wyniki"
    assert agregaty.main(["--dziennik", str(dziennik), "--wyniki", str(wyniki)]) == 0
    (plik,) = sorted(wyniki.iterdir())
    tekst = plik.read_text(encoding="utf-8")
    assert "203.0.113.7" not in tekst and "tajny" not in tekst and "a@b.pl" not in tekst
    dane = json.loads(tekst)
    assert dane["zadania"] == 6  # host aplikacji pominięty
    assert dane["404_wg_sciezki"] == {"/portal/nie-ma": 1, "/wyprobuj": 1}
    assert dane["roboty"]["Googlebot"] == {"zadania": 1, "api": 1}
    assert dane["roboty"]["GPTBot"] == {"zadania": 1, "404": 1}
    assert dane["wejscia_z_wyszukiwarek_i_ai"] == {"Google": 1, "ChatGPT": 1}
    assert dane["strony_wejscia_z_wyszukiwarek"] == {"/portal/blog/plany-nexusa": 1, "/portal/cennik": 1}


def test_zrodla_i_roboty() -> None:
    assert agregaty.zrodlo("https://gemini.google.com/app", "danaco-nexus.pl") == "Gemini"
    assert agregaty.zrodlo("https://www.bing.com/search?q=x", "danaco-nexus.pl") == "Bing"
    assert agregaty.zrodlo("https://www.danaco-nexus.pl/portal", "danaco-nexus.pl") == ""
    assert agregaty.robot("Mozilla/5.0 AppleWebKit (KHTML) Claude-User/1.0") == "Claude-User"
    assert agregaty.robot("Mozilla/5.0 Firefox/140.0") == ""


def test_jednostka_uruchamia_kopie_roota_a_nie_drzewo_robocze() -> None:
    """Usługa konta caddy czyta surowe dzienniki z adresami IP — kod nie może pochodzić z repozytorium,
    które zmienia każda sesja pracy; README instaluje tę samą kopię, którą wskazuje jednostka."""
    seo = SKRYPT.parent
    jednostka = (seo / "danaco-nexus-seo-agregaty.service").read_text(encoding="utf-8")
    (start,) = [w for w in jednostka.splitlines() if w.startswith("ExecStart=")]
    program = start.split()[1]
    assert program.startswith(("/usr/local/sbin/", "/usr/local/bin/")), start
    assert "/danaco/" not in start
    instrukcja = (seo / "README.md").read_text(encoding="utf-8")
    assert f"deploy/seo/agregaty_dziennika.py {program}" in instrukcja
