# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
"""Ścieżki programów serwera: /danaco-nexus/danaco-programs według dziedzin, usługi samego Nexusa w
/danaco-nexus/danaco-services.

Kod pyta o pozycję (``sciezki_programow.UKLAD``) i dostaje jej katalog; ustawienie podane wprost
wygrywa. Skrypty powłoki i pliki wartości jednostek systemd mają te same katalogi.
"""

from __future__ import annotations

import re
from pathlib import Path

import pytest

from nexus.config import KATALOG_PLATFORMY
from nexus.sciezki_programow import (
    PROGRAMY,
    UKLAD,
    USLUGI,
    katalog_programu,
    sciezka_programu,
)

REPO = Path(__file__).resolve().parents[2]
WARTOSCI_SERWERA = KATALOG_PLATFORMY / "kontrole" / "wartosci-ns341156.env"


def test_program_agenta_w_katalogu_programow(tmp_path: Path) -> None:
    assert katalog_programu("node", tmp_path) == tmp_path / "code/node"
    assert sciezka_programu("node", "bin", "node", korzen=tmp_path) == tmp_path / "code/node/bin/node"
    assert katalog_programu("tika") == PROGRAMY / "servers/tika"
    assert katalog_programu("java") == PROGRAMY / "code/java/jdk-21"


def test_usluga_nexusa_poza_katalogiem_programow(tmp_path: Path) -> None:
    """PostgreSQL Nexusa leży w /danaco-nexus/danaco-services, nie w katalogu programów."""
    programy, uslugi = tmp_path / "programy", tmp_path / "uslugi"

    assert katalog_programu("postgresql", programy, uslugi) == uslugi / "postgresql"
    assert (
        sciezka_programu("postgresql", "usr", "lib", korzen=programy, uslugi=uslugi)
        == uslugi / "postgresql/usr/lib"
    )
    assert katalog_programu("java-uslugi") == USLUGI / "runtimes/java/jdk-21"


def test_katalog_nie_zalezy_od_dysku(tmp_path: Path) -> None:
    """O katalogu rozstrzyga mapa, nie to, co leży na dysku (np. blokada Fluttera powstaje przy pracy)."""
    (tmp_path / "flutter").mkdir()

    assert sciezka_programu("flutter", "bin", "cache", "lockfile", korzen=tmp_path) == (
        tmp_path / "code/flutter/bin/cache/lockfile"
    )


def test_zasoby_w_zasobach_a_nie_w_dziedzinach(tmp_path: Path) -> None:
    """``grafika/`` i ``web/`` to dziedziny programów, a zasoby są w ``assets/``."""
    assert katalog_programu("grafika", tmp_path) == tmp_path / "assets/grafika"
    assert katalog_programu("web", tmp_path) == tmp_path / "assets/web"
    assert katalog_programu("playwright", tmp_path) == tmp_path / "web/playwright"


def test_mowa_w_katalogu_audio_a_modele_w_models() -> None:
    from nexus.config import Settings

    assert katalog_programu("mowa") == PROGRAMY / "audio/mowa/srodowisko"
    ustawienia = Settings()
    assert ustawienia.whisper_python == str(PROGRAMY / "audio/mowa/srodowisko/bin/python")
    assert ustawienia.whisper_model_dir == PROGRAMY / "models/mowa"
    assert (ustawienia.code_cli_miejsce_szybkie_pytanie, ustawienia.code_cli_miejsce_tlumacz) == (
        "nexus/quick-question",
        "nexus/translator",
    )
    assert ustawienia.code_cli_miejsce_kontrola_kont == "nexus/account-checks"


@pytest.mark.parametrize("nadpisanie", ["/inne/tika.jar", Path("/inne/tika.jar")])
def test_ustawienie_wygrywa_z_katalogiem(tmp_path: Path, nadpisanie: str | Path) -> None:
    assert sciezka_programu("tika", "tika-app-4.0.0.jar", nadpisanie=nadpisanie, korzen=tmp_path) == Path(
        "/inne/tika.jar"
    )


def test_puste_ustawienie_nie_nadpisuje(tmp_path: Path) -> None:
    assert (
        sciezka_programu("tika", "x.jar", nadpisanie="", korzen=tmp_path) == tmp_path / "servers/tika/x.jar"
    )


def test_mapa_ma_sciezki_wzgledne_albo_uslugi() -> None:
    """Pozycja leży względnie w /danaco-nexus/danaco-programs albo bezwzględnie w
    /danaco-nexus/danaco-services."""
    for pozycja, sciezka in UKLAD.items():
        assert not sciezka.startswith("/") or Path(sciezka).is_relative_to(USLUGI), pozycja
        # Dawna dziedzina „uslugi” w /danaco-nexus/danaco-programs nazywa się teraz „servers”.
        assert not sciezka.startswith("uslugi/"), pozycja


def test_uslugi_samego_nexusa_leza_w_uslugach() -> None:
    uslugi = {p for p, sciezka in UKLAD.items() if sciezka.startswith("/")}
    assert uslugi == {"postgresql", "valkey", "qdrant", "frankenphp", "languagetool", "java-uslugi"}


#: Wartości, których pozycja w ``UKLAD`` nie wynika z nazwy: Java jednostek to JDK usług Nexusa
#: (``java-uslugi``), nie JDK agenta (``java``).
POZYCJE_WARTOSCI = {"PROGRAMY_JAVA": "java-uslugi"}


def test_programy_jednostek_systemd_z_mapy() -> None:
    """Jednostki systemd biorą katalogi usług (pełne ścieżki) z pliku wartości serwera — zgodnie z mapą."""
    wiersze = WARTOSCI_SERWERA.read_text(encoding="utf-8").splitlines()
    katalogi = dict(wiersz.split("=", 1) for wiersz in wiersze if wiersz.startswith("PROGRAMY_"))

    assert katalogi
    for nazwa, katalog in katalogi.items():
        pozycja = POZYCJE_WARTOSCI.get(nazwa, nazwa.removeprefix("PROGRAMY_").lower())
        assert katalog == str(katalog_programu(pozycja)), nazwa


def _skrypty() -> list[Path]:
    """Skrypty powłoki repozytorium: ``deploy/**`` (także bez rozszerzenia) i ``extension/**/*.sh``."""
    powloki = (b"#!/bin/sh", b"#!/bin/bash", b"#!/usr/bin/env bash", b"#!/usr/bin/env sh")
    pliki = [
        plik
        for plik in sorted((REPO / "deploy").rglob("*"))
        if plik.is_file()
        and "node_modules" not in plik.parts
        and (plik.suffix == ".sh" or plik.read_bytes()[:32].startswith(powloki))
    ]
    return pliki + sorted((REPO / "extension").rglob("*.sh"))


#: Pierwsze katalogi ścieżek w /danaco-nexus/danaco-programs, które wolno podawać wprost: dziedziny, bin/,
#: models/ i catalog/ (``/danaco-nexus/danaco-programs`` na ns341156).
KATALOGI_PROGRAMOW = {
    "3d", "agents", "ai", "applications", "assets", "audio", "bin", "catalog", "code", "content",
    "devops", "diagnostics", "documents", "graphics", "images", "mail", "models", "security",
    "servers", "system-tools", "tests", "video", "web",
}  # fmt: skip
SCIEZKA_PROGRAMU = re.compile(r"/danaco-nexus/danaco-programs/([A-Za-z0-9_.-]+)")


def test_skrypty_bez_sciezek_starego_ukladu_programow() -> None:
    """Skrypty wskazują programy w katalogach dziedzin, nie w dawnym płaskim
    /danaco-nexus/danaco-programs/<program>."""
    skrypty = _skrypty()
    assert len(skrypty) > 10 and REPO / "deploy/poczta/danaco-mail-cert" in skrypty
    obce = {
        f"{skrypt.relative_to(REPO)}: /danaco-nexus/danaco-programs/{katalog}"
        for skrypt in skrypty
        for katalog in SCIEZKA_PROGRAMU.findall(skrypt.read_text(encoding="utf-8"))
        if katalog not in KATALOGI_PROGRAMOW
    }
    assert obce == set()


#: Usługi samego Nexusa i ich polecenia w /danaco-nexus/danaco-programs/bin — tam ich nie ma, leżą w
#: /danaco-nexus/danaco-services.
POLECENIA_USLUG = {
    "postgresql": re.compile(
        r"/danaco-nexus/danaco-programs/bin/(?:psql|pg_\w+|createdb|dropdb|initdb|postgres)\b|PG_BIN=/danaco-nexus/danaco-programs/bin\b"
    ),
    "valkey": re.compile(r"/danaco-nexus/danaco-programs/bin/valkey-"),
    "qdrant": re.compile(r"/danaco-nexus/danaco-programs/bin/qdrant\b"),
    "frankenphp": re.compile(r"/danaco-nexus/danaco-programs/bin/frankenphp\b"),
    "languagetool": re.compile(r"/danaco-nexus/danaco-programs/bin/languagetool"),
    "caddy": re.compile(r"/danaco-nexus/danaco-programs/bin/caddy\b"),
    "stalwart": re.compile(r"/danaco-nexus/danaco-programs/bin/stalwart"),
}
#: Katalog usługi, gdy nie leży w /danaco-nexus/danaco-services/<usługa>: Stalwart należy do poczty.
KATALOGI_USLUG = {"stalwart": "/danaco-nexus/danaco-mail/server/app"}


def test_skrypty_biora_uslugi_nexusa_z_uslug() -> None:
    """Polecenie usługi Nexusa z /danaco-nexus/danaco-programs/bin tylko obok jej katalogu w
    /danaco-nexus/danaco-services.

    Wyjątek to sprzątanie dawnego dowiązania (deploy/poczta/instaluj.sh usuwa
    /danaco-nexus/danaco-programs/bin/stalwart-cli i instaluje /danaco-nexus/danaco-mail/server/app).
    """
    samotne = {
        str(skrypt.relative_to(REPO)): usluga
        for skrypt in _skrypty()
        for usluga, wzorzec in POLECENIA_USLUG.items()
        if wzorzec.search(tresc := skrypt.read_text(encoding="utf-8"))
        and KATALOGI_USLUG.get(usluga, f"/danaco-nexus/danaco-services/{usluga}") not in tresc
    }
    assert samotne == {}
