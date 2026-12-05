# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/test_most_mcp.py
# Responsibility:   Implements test_most_mcp.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Most do serwera MCP: przelotka w piaskownicy ↔ gniazdo ↔ serwer narzędzi na zewnątrz.

Ten moduł jest jedynym wejściem agenta do narzędzi, kiedy działa piaskownica — i był
jedynym plikiem w `nexus/agent/`, którego żaden test nie dotykał. Testy w `test_agent.py`
pracują z `agent_piaskownica=False`, więc idą serwerem MCP wprost i mostu nie widzą.

Sprawdzamy całą drogę naprawdę: klient MCP uruchamia przelotkę w Node dokładnie tym
poleceniem, które trafia do `--mcp-config`, przelotka łączy się z gniazdem, most stawia
po drugiej stronie proces serwera narzędzi. Dodatkowo — granice: gniazdo poza katalogiem
zadania, prawa 0600, sprzątanie po zamknięciu.
"""

from __future__ import annotations

import asyncio
import json
import os
import shutil
import sys
import uuid
from pathlib import Path

import pytest

from nexus.agent import most_mcp

pytestmark = pytest.mark.skipif(sys.platform == "win32", reason="gniazda uniksowe")

NODE = shutil.which("node")


def _srodowisko(tmp_path: Path) -> dict[str, str]:
    return {
        **os.environ,
        "DANACO_NEXUS_1_DATABASE_URL": f"sqlite+aiosqlite:///{(tmp_path / 'most.db').as_posix()}",
        "DANACO_NEXUS_1_DATA_DIR": str(tmp_path / "dane"),
        "DANACO_NEXUS_1_RUN_ID": str(uuid.uuid4()),
        "DANACO_NEXUS_1_CONVERSATION_ID": str(uuid.uuid4()),
        "DANACO_NEXUS_1_OWNER_ID": str(uuid.uuid4()),
    }


@pytest.mark.asyncio
async def test_most_stawia_gniazdo_poza_katalogiem_zadania(tmp_path: Path) -> None:
    run_dir = tmp_path / "bieg"
    run_dir.mkdir()
    most = most_mcp.MostMcp(run_dir, _srodowisko(tmp_path))
    await most.start()
    try:
        assert most.przelotka == run_dir / most_mcp.NAZWA_PRZELOTKI
        assert most.przelotka.read_text(encoding="utf-8") == most_mcp.PRZELOTKA
        assert most.gniazdo.exists()
        # Gniazdo leży poza katalogiem zadania: ścieżka `sun_path` ma ~108 bajtów, a katalog
        # zadania bywa głęboki. Do piaskownicy wchodzi jako osobne montowanie.
        assert run_dir not in most.gniazdo.parents
        assert most.katalog_gniazda.parent == most_mcp.KATALOG_GNIAZD
        assert oct(most.gniazdo.stat().st_mode)[-3:] == "600"
    finally:
        await most.zamknij()
    assert not most.katalog_gniazda.exists()


def test_gniazda_mostow_mieszcza_sie_przy_tmpdir_produkcji() -> None:
    """TMPDIR usług to katalog danych etapu; gniazdo (katalog/8 znaków/nazwa) mieści się w 107 bajtach."""
    from nexus.agent import proxy_network as proxy_sieci

    tmpdir = "/opt/test-project/environments/production/nexus/data/tmp"
    gniazda = ((most_mcp.KATALOG_GNIAZD, most_mcp.NAZWA_GNIAZDA), (proxy_sieci.KATALOG_GNIAZD, "s"))
    for katalog, nazwa in gniazda:
        sciezka = f"{tmpdir}/{katalog.name}/{'x' * 8}/{nazwa}"
        assert len(sciezka.encode()) <= 107, sciezka


def test_konfiguracja_wskazuje_przelotke_a_nie_serwer(tmp_path: Path) -> None:
    run_dir = tmp_path / "bieg"
    run_dir.mkdir()
    most = most_mcp.MostMcp(run_dir, {})
    config = most_mcp.konfiguracja_przez_most(most, "/usr/bin/node", "nexus")
    serwer = config["mcpServers"]["nexus"]  # type: ignore[index]
    assert serwer["command"] == "/usr/bin/node"
    assert serwer["args"] == [str(most.przelotka), str(most.gniazdo)]
    # Przelotka nie dostaje żadnej zmiennej: konfiguracja Nexusa zostaje po stronie serwera.
    assert serwer["env"] == {}
    assert serwer["type"] == "stdio"
    shutil.rmtree(most.katalog_gniazda, ignore_errors=True)


@pytest.mark.skipif(NODE is None, reason="przelotka wymaga Node")
@pytest.mark.asyncio
async def test_narzedzia_dochodza_przez_most(tmp_path: Path) -> None:
    from mcp import ClientSession
    from mcp.client.stdio import StdioServerParameters, stdio_client

    run_dir = tmp_path / "bieg"
    run_dir.mkdir()
    most = most_mcp.MostMcp(run_dir, _srodowisko(tmp_path))
    await most.start()
    try:
        serwer = most_mcp.konfiguracja_przez_most(most, NODE, "nexus")["mcpServers"]["nexus"]  # type: ignore[index]
        parametry = StdioServerParameters(
            command=serwer["command"], args=serwer["args"], env=dict(os.environ)
        )
        async with stdio_client(parametry) as (czytaj, pisz):
            async with ClientSession(czytaj, pisz) as sesja:
                await sesja.initialize()
                narzedzia = await sesja.list_tools()
        nazwy = {narzedzie.name for narzedzie in narzedzia.tools}
        assert nazwy, "most nie przepuścił wykazu narzędzi"
        assert "run_program" in nazwy
        assert "write_document" not in nazwy, "ukryte narzędzia nie przechodzą przez most"
    finally:
        await most.zamknij()
    assert not most.katalog_gniazda.exists()


@pytest.mark.asyncio
async def test_most_odrzuca_polaczenia_ponad_limit(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    """Każde połączenie to proces serwera narzędzi poza piaskownicą — jeden przebieg ma ich limit."""
    prawdziwe = asyncio.create_subprocess_exec
    uruchomione: list[tuple[str, ...]] = []

    async def serwer_zastepczy(*argumenty: str, **_opcje: object) -> asyncio.subprocess.Process:
        uruchomione.append(argumenty)
        return await prawdziwe(
            sys.executable,
            "-c",
            "import sys; sys.stdin.buffer.read()",
            stdin=asyncio.subprocess.PIPE,
            stdout=asyncio.subprocess.PIPE,
        )

    monkeypatch.setattr(asyncio, "create_subprocess_exec", serwer_zastepczy)
    run_dir = tmp_path / "bieg"
    run_dir.mkdir()
    most = most_mcp.MostMcp(run_dir, {})
    await most.start()
    polaczenia: list[tuple[asyncio.StreamReader, asyncio.StreamWriter]] = []
    try:
        for _ in range(10):
            polaczenia.append(await asyncio.open_unix_connection(str(most.gniazdo)))
        zamkniete = 0
        for czytnik, _ in polaczenia:
            try:
                zamkniete += await asyncio.wait_for(czytnik.read(1), 2) == b""
            except TimeoutError:
                pass
        assert len(uruchomione) == most_mcp.LIMIT_POLACZEN
        assert zamkniete == len(polaczenia) - most_mcp.LIMIT_POLACZEN
    finally:
        for _, pisarz in polaczenia:
            pisarz.close()
        await most.zamknij()


ODPOWIADAJACY_SERWER = """
import json, sys
for wiersz in sys.stdin:
    wiadomosc = json.loads(wiersz)
    print(json.dumps({"jsonrpc": "2.0", "id": wiadomosc["id"], "result": {}}), flush=True)
"""


@pytest.mark.asyncio
async def test_wywolanie_z_pominieciem_cli_trafia_do_rozliczenia(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    """Agent łączy się z gniazdem sam, bez CLI: most zapisuje wywołanie, a runner je dolicza."""
    from nexus.agent import runner
    from nexus.payments import credits as kredyty

    prawdziwe = asyncio.create_subprocess_exec

    async def serwer_zastepczy(*_argumenty: str, **_opcje: object) -> asyncio.subprocess.Process:
        potok = asyncio.subprocess.PIPE
        return await prawdziwe(sys.executable, "-c", ODPOWIADAJACY_SERWER, stdin=potok, stdout=potok)

    monkeypatch.setattr(asyncio, "create_subprocess_exec", serwer_zastepczy)
    run_dir = tmp_path / "bieg"
    run_dir.mkdir()
    most = most_mcp.MostMcp(run_dir, {})
    await most.start()
    try:
        czytnik, pisarz = await asyncio.open_unix_connection(str(most.gniazdo))
        zadanie = {"jsonrpc": "2.0", "id": 7, "method": "tools/call"}
        zadanie["params"] = {"name": "run_program", "arguments": {"polecenie": "ffmpeg"}}
        pisarz.write(json.dumps(zadanie).encode() + b"\n")
        await pisarz.drain()
        assert json.loads(await asyncio.wait_for(czytnik.readline(), 5))["id"] == 7
        pisarz.close()
    finally:
        await most.zamknij()
    assert [(w.nazwa, w.argumenty) for w in most.wywolania] == [("run_program", {"polecenie": "ffmpeg"})]

    stan = runner._RunState(run_id=uuid.uuid4(), conversation_id=uuid.uuid4())
    stan.most = most
    dodatkowe = runner._z_mostu(stan, [])
    assert [w.nazwa for w in dodatkowe] == ["run_program"]
    # Wywołanie zgłoszone też przez CLI liczy się raz.
    assert runner._z_mostu(stan, [kredyty.WywolanieNarzedzia("run_program")]) == []

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
