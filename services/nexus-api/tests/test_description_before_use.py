# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/test_description_before_use.py
# Responsibility:   Implements test_description_before_use.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Opis programu obowiązkowy przed pierwszym użyciem w zadaniu (krok C10 planu naprawczego).

Agent zna na starcie tylko dziedziny programów; opis szczegółowy i instrukcję programu pobiera
``program_instrukcja``. ``run_program`` odrzuca program, którego opisu agent w tym zadaniu nie pobrał —
wywołany wprost, ścieżką, za ``xvfb-run`` i w skrypcie powłoki. Pamięć opisów jest osobna dla
każdego zadania (identyfikator przebiegu), a moduły okna wołają programy bez tego obowiązku.
"""

from __future__ import annotations

import asyncio
import json
import threading
import uuid
from pathlib import Path

import pytest
from conftest import ToolHarness

from nexus import programs_server as programy_serwera
from nexus.agent import sandbox as piaskownica
from nexus.db import ADMIN_OWNER
from nexus.tools import programs as narzedzia_programow
from nexus.tools.base import ToolContext, ToolError, ToolResult, registry

wymaga_piaskownicy = pytest.mark.skipif(not piaskownica.dostepna(), reason="Brak działającego bwrap")


@pytest.fixture
def rejestr(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Path:
    """Katalog w miniaturze: prawdziwe programy systemu pod nazwami z rejestru."""
    katalog = tmp_path / "rejestr"
    katalog.mkdir()
    wpisy = [
        {
            "command": "true",
            "path": "/usr/bin/true",
            "category": "devops",
            "short_description": "Nic nie robi.",
        },
        {"command": "bash", "path": "/usr/bin/bash", "category": "devops", "short_description": "Powłoka."},
        {
            "command": "mkdir",
            "path": "/usr/bin/mkdir",
            "category": "devops",
            "short_description": "Katalogi.",
        },
        {"command": "env", "path": "/usr/bin/env", "category": "devops", "short_description": "Środowisko."},
        {"command": "sox", "path": "/usr/bin/true", "category": "dzwiek", "short_description": "Dźwięk."},
        {"command": "lilypond", "path": "/usr/bin/true", "category": "dzwiek", "short_description": "Nuty."},
        {"command": "xvfb-run", "path": "/usr/bin/true", "category": "devops", "short_description": "Ekran."},
        {
            "command": "python3",
            "path": "/usr/bin/true",
            "category": "kod",
            "short_description": "Python.",
            "aliases": ["python3.13"],
        },
    ]
    (katalog / "rozne.json").write_text(json.dumps({"tools": wpisy}), encoding="utf-8")
    monkeypatch.setattr(programy_serwera, "REJESTR", katalog)
    monkeypatch.setattr(programy_serwera, "SKILLE", tmp_path / "skille-brak")
    # Alias python3.13 istnieje w PATH serwera, ale nie na runnerze CI: katalog bin z atrapą.
    bin_aliasow = tmp_path / "bin"
    bin_aliasow.mkdir()
    (bin_aliasow / "python3.13").symlink_to("/usr/bin/true")
    sciezka_programow = narzedzia_programow._sciezka_programow
    monkeypatch.setattr(
        narzedzia_programow, "_sciezka_programow", lambda: f"{bin_aliasow}:{sciezka_programow()}"
    )
    return katalog


def _kontekst(harness: ToolHarness, run_id: uuid.UUID, opis: bool = True) -> ToolContext:
    return ToolContext(
        harness.settings,
        run_id,
        resolve_file=harness._resolve,
        cancel=threading.Event(),
        progress=harness.progress.append,
        opis_przed_uzyciem=opis,
        owner_id=ADMIN_OWNER,
    )


def _wywolaj(ctx: ToolContext, nazwa: str, /, **argumenty: object) -> ToolResult:
    narzedzie = registry.get(nazwa)
    return narzedzie.handler(ctx, narzedzie.parse(argumenty))


def _wymagane(**argumenty: object) -> set[str]:
    args = narzedzia_programow.UruchomInput(**argumenty)  # type: ignore[arg-type]
    return narzedzia_programow.programy_wywolania(args, narzedzia_programow._program(args.polecenie))


@wymaga_piaskownicy
def test_program_bez_opisu_jest_odrzucany_a_po_opisie_dziala(harness: ToolHarness, rejestr: Path) -> None:
    ctx = _kontekst(harness, uuid.uuid4())
    with pytest.raises(ToolError, match=r"Najpierw pobierz opis: program_instrukcja\(nazwa='true'\)"):
        _wywolaj(ctx, "run_program", polecenie="true")
    opis = _wywolaj(ctx, "program_instrukcja", nazwa="true")
    assert opis.data["program"] == "true" and opis.data["opis_szczegolowy"]
    wynik = _wywolaj(ctx, "run_program", polecenie="true")
    assert wynik.data["kod_wyjscia"] == 0


@wymaga_piaskownicy
def test_opis_z_innego_zadania_nie_otwiera_programu(harness: ToolHarness, rejestr: Path) -> None:
    pierwsze, drugie = uuid.uuid4(), uuid.uuid4()
    _wywolaj(_kontekst(harness, pierwsze), "program_instrukcja", nazwa="true")
    assert "true" in narzedzia_programow.opisane(pierwsze)
    assert "true" not in narzedzia_programow.opisane(drugie)
    with pytest.raises(ToolError, match="Najpierw pobierz opis"):
        _wywolaj(_kontekst(harness, drugie), "run_program", polecenie="true")


@wymaga_piaskownicy
def test_moduly_okna_wolaja_programy_bez_opisu(harness: ToolHarness, rejestr: Path) -> None:
    """Kontekst bez agenta (moduły okna, zadania w tle) nie ma obowiązku opisu."""
    wynik = _wywolaj(_kontekst(harness, uuid.uuid4(), opis=False), "run_program", polecenie="true")
    assert wynik.data["kod_wyjscia"] == 0


def test_opis_wspolnej_instrukcji_nie_otwiera_programu(harness: ToolHarness, rejestr: Path) -> None:
    """Sama instrukcja wspólna (id skilla) nie zastępuje opisu programu."""
    run_id = uuid.uuid4()
    with pytest.raises(ToolError, match="nie ma w katalogu"):
        _wywolaj(_kontekst(harness, run_id), "program_instrukcja", nazwa="nie-ma-takiego")
    assert narzedzia_programow.opisane(run_id) == frozenset()


def test_alias_i_sciezka_wymagaja_opisu_programu(rejestr: Path) -> None:
    assert _wymagane(polecenie="python3.13") == {"python3"}
    assert _wymagane(polecenie="/usr/bin/bash", argumenty=["-c", "sox a b"]) == {"bash", "sox"}


def test_skrypt_powloki_wymaga_opisu_kazdego_programu(rejestr: Path) -> None:
    # Spoiwo skryptu (mkdir, echo) nie wymaga opisu; programy w każdej pozycji polecenia — tak.
    potok = "mkdir -p w && sox a.wav w/b.wav | lilypond -"
    assert _wymagane(polecenie="bash", argumenty=["-c", potok]) == {"bash", "sox", "lilypond"}
    # Za xvfb-run i env z przypisaniem, po komentarzu, w $( ) i w podpowłoce (także alias).
    skrypt = (
        "xvfb-run -a -s '-screen 0 1x1x24' env QT=x lilypond a.ly # koniec\n"
        "X=$(sox --i a.wav)\n"
        "(python3.13 x.py)"
    )
    oczekiwane = {"bash", "xvfb-run", "env", "lilypond", "sox", "python3"}
    assert _wymagane(polecenie="bash", argumenty=["-c", skrypt]) == oczekiwane
    # Skrypt z pliki_tekstowe i zagnieżdżone bash -c.
    assert _wymagane(
        polecenie="bash",
        argumenty=["praca.sh"],
        pliki_tekstowe={"praca.sh": "set -e\nbash -euo pipefail -c 'sox a b'\n", "dane.txt": "lilypond"},
    ) == {"bash", "sox"}
    # Program wołany wprost z argumentem wyglądającym jak skrypt nie jest rozbierany.
    assert _wymagane(polecenie="sox", argumenty=["a.wav", "b.wav", "remix", "1;lilypond"]) == {"sox"}


def test_niedomkniety_cudzyslow_nie_przepuszcza_programu(rejestr: Path) -> None:
    skrypt = "echo Don't\nsox a.wav b.wav"
    assert "sox" in narzedzia_programow.polecenia_skryptu(skrypt)


def test_serwer_narzedzi_wymaga_opisu_i_podaje_dziedziny(
    rejestr: Path, monkeypatch: pytest.MonkeyPatch, tmp_path: Path
) -> None:
    from nexus import mcp_server

    (rejestr.parent / "categories.json").write_text(
        json.dumps({"dzwiek": "Audio i muzyka."}), encoding="utf-8"
    )
    monkeypatch.setenv("DANACO_NEXUS_1_RUN_ID", str(uuid.uuid4()))
    monkeypatch.setenv(
        "DANACO_NEXUS_1_DATABASE_URL", f"sqlite+aiosqlite:///{(tmp_path / 'mcp.db').as_posix()}"
    )
    serwer = mcp_server.ToolServer()
    kontekst = serwer._context(asyncio.new_event_loop(), "run_program")
    assert kontekst.opis_przed_uzyciem
    instrukcje = serwer.instrukcje()
    assert "- dzwiek (2): Audio i muzyka." in instrukcje and "sox" not in instrukcje


def test_podagent_dostaje_dziedziny_hookiem_a_nie_instrukcja(
    harness: ToolHarness, rejestr: Path, tmp_path: Path
) -> None:
    """Podagent nie widzi instrukcji serwera narzędzi: dziedziny daje mu hook SubagentStart z pliku
    w katalogu hooków (tylko do odczytu w piaskownicy); instrukcja podagenta ich nie zawiera."""
    from nexus.agent import runner

    (rejestr.parent / "categories.json").write_text(
        json.dumps({"dzwiek": "Audio i muzyka."}), encoding="utf-8"
    )
    settings = harness.settings.model_copy(update={"claude_subagents": True})
    hooki = tmp_path / "hooks"
    hooki.mkdir()
    pliki = runner.przygotuj_pliki(settings, runner.RunOptions(), tmp_path / "przebieg", hooki)
    ustawienia = json.loads(pliki.ustawienia.read_text(encoding="utf-8"))
    [wpis] = ustawienia["hooks"]["SubagentStart"]
    plik = hooki / runner.DZIEDZINY_PODAGENTA
    assert wpis["hooks"][0]["command"] == f"/usr/bin/cat {plik.resolve()}"
    wyjscie = json.loads(plik.read_text(encoding="utf-8"))["hookSpecificOutput"]
    assert wyjscie["hookEventName"] == "SubagentStart"
    assert "- dzwiek (2): Audio i muzyka." in wyjscie["additionalContext"]
    podagent = pliki.podagent.read_text(encoding="utf-8") if pliki.podagent.exists() else ""
    assert "Audio i muzyka" not in podagent and "sox" not in podagent
    assert "Audio i muzyka" not in pliki.instrukcja.read_text(encoding="utf-8")


def test_instrukcja_serwera_narzedzi_nie_jest_ucinana(harness: ToolHarness, tmp_path: Path) -> None:
    """CLI ucina instrukcję serwera MCP na granicy CLAUDE_CODE_MAX_MCP_DESCRIPTION_LENGTH (domyślnie
    2048 znaków) — runner podnosi ją ponad długość drzewa dziedzin prawdziwego katalogu."""
    from nexus.agent import runner

    env = runner.cli_environment(harness.settings, tmp_path)
    assert env["CLAUDE_CODE_MAX_MCP_DESCRIPTION_LENGTH"] == str(runner.LIMIT_OPISOW_MCP)
    if programy_serwera.REJESTR.is_dir():
        assert len(programy_serwera.wiedza_dla_instrukcji()) * 2 < runner.LIMIT_OPISOW_MCP

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
