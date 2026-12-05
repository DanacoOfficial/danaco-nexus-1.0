# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/test_scaling.py
# Responsibility:   Implements test_scaling.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Praca na wielu replikach: dzierżawa gniazda komputera, limit strumieni, pule połączeń, klienci procesów."""

from __future__ import annotations

import asyncio
import uuid
from pathlib import Path
from types import SimpleNamespace
from typing import Any

import pytest

from nexus import limit_streams as limit_strumieni
from nexus import pool_connections as pula_polaczen
from nexus.api.modules import desktop as modul_pulpitu
from nexus.config import Settings
from nexus.db import Database
from nexus.desktop import MemoryBroker, socket_key, takeover_channel
from nexus.limit_streams import LimitStrumieni
from nexus.voice import VoiceEngine, VoiceUnavailable, utworz_mowe


def test_nowe_polaczenie_przejmuje_gniazdo_i_oglasza_to() -> None:
    async def scenariusz() -> None:
        broker = MemoryBroker()
        async with broker.subscribe(takeover_channel("pc1")) as odbierz:
            await broker.claim_socket("pc1", "stare", 90)
            assert await odbierz(1) == "stare"
            await broker.claim_socket("pc1", "nowe", 90)
            assert await odbierz(1) == "nowe"
        assert not await broker.renew_socket("pc1", "stare", 90)
        assert await broker.renew_socket("pc1", "nowe", 90)

    asyncio.run(scenariusz())


def test_blad_odnowienia_dzierzawy_zamyka_gniazdo_kodem_przejecia(monkeypatch: pytest.MonkeyPatch) -> None:
    class ZepsutyBroker:
        async def renew_socket(self, *_: object) -> bool:
            raise ConnectionError("Valkey niedostępny")

    zamkniecia: list[int] = []

    class Gniazdo:
        async def close(self, code: int) -> None:
            zamkniecia.append(code)

    gniazdo: Any = Gniazdo()
    broker: Any = ZepsutyBroker()
    monkeypatch.setattr(modul_pulpitu, "GNIAZDO_ODNOWIENIE_S", 0)
    asyncio.run(modul_pulpitu._renew_lease(gniazdo, broker, "pc1", "polaczenie"))
    assert zamkniecia == [modul_pulpitu.CLOSE_REPLACED]


def test_zwolnic_gniazdo_moze_tylko_jego_posiadacz() -> None:
    async def scenariusz() -> None:
        broker = MemoryBroker()
        await broker.claim_socket("pc1", "stare", 90)
        await broker.claim_socket("pc1", "nowe", 90)
        assert await broker.release_socket("pc1", "stare") is False
        assert await broker.release_socket("pc1", "nowe") is True
        assert await broker.release_socket("pc1", "nowe") is False

    asyncio.run(scenariusz())


def test_klucz_gniazda_nalezy_do_urzadzenia() -> None:
    assert socket_key("abc") == "nexus:pc:socket:abc"
    assert takeover_channel("abc") == "nexus:pc:abc:takeover"


def test_limit_strumieni_w_pamieci_zajmuje_i_zwalnia_miejsca() -> None:
    async def scenariusz() -> None:
        limit = LimitStrumieni(Settings(strumienie_na_konto=2, strumienie_dzierzawa_s=30, redis_url=""))
        konto, inne = uuid.uuid4(), uuid.uuid4()
        assert await limit.zajmij(konto, "a") and await limit.zajmij(konto, "b")
        assert not await limit.zajmij(konto, "c")
        assert await limit.zajmij(konto, "a"), "odnowienie zajętego miejsca nie liczy się drugi raz"
        assert await limit.zajmij(inne, "x"), "limit dotyczy jednego konta"
        await limit.zwolnij(konto, "a")
        assert await limit.zajmij(konto, "c")

    asyncio.run(scenariusz())


def test_limit_strumieni_zero_wylacza_kontrole() -> None:
    async def scenariusz() -> None:
        limit = LimitStrumieni(Settings(strumienie_na_konto=0, redis_url=""))
        konto = uuid.uuid4()
        assert all([await limit.zajmij(konto, str(numer)) for numer in range(100)])

    asyncio.run(scenariusz())


def test_wygasla_dzierzawa_strumienia_zwalnia_miejsce(monkeypatch: pytest.MonkeyPatch) -> None:
    async def scenariusz() -> None:
        limit = LimitStrumieni(Settings(strumienie_na_konto=1, strumienie_dzierzawa_s=10, redis_url=""))
        konto = uuid.uuid4()
        czas = [1000.0]
        monkeypatch.setattr(limit_strumieni, "time", SimpleNamespace(monotonic=lambda: czas[0]))
        assert await limit.zajmij(konto, "a")
        assert not await limit.zajmij(konto, "b")
        czas[0] += 11
        assert await limit.zajmij(konto, "b")

    asyncio.run(scenariusz())


def test_budzet_polaczen_sumuje_procesy_i_serwery_mcp() -> None:
    ustawienia = Settings(
        baza_pula=10,
        baza_nadmiar=5,
        baza_pula_pomocnicza=2,
        baza_nadmiar_pomocnicza=1,
        baza_pula_mcp=1,
        baza_nadmiar_mcp=1,
        baza_repliki_api=2,
        baza_procesy_robocze=2,
        worker_concurrency=12,
    )
    budzet = pula_polaczen.wylicz(ustawienia, limit_bazy=200)
    assert budzet.razem == 2 * 15 + 2 * 15 + 2 * 12 * 2 + 3 + 4 + 4 + pula_polaczen.REZERWA_ADMINISTRACYJNA
    assert budzet.miesci_sie
    assert not pula_polaczen.wylicz(ustawienia, limit_bazy=100).miesci_sie
    assert "PRZEKRACZA" in pula_polaczen.wylicz(ustawienia, limit_bazy=100).raport()


def test_parametry_puli_zaleza_od_roli() -> None:
    ustawienia = Settings(baza_pula=7, baza_nadmiar=3, baza_pula_mcp=1, baza_nadmiar_mcp=2)
    assert pula_polaczen.parametry_puli(ustawienia, pula_polaczen.ROLA_API) == {"pula": 7, "nadmiar": 3}
    assert pula_polaczen.parametry_puli(ustawienia, pula_polaczen.ROLA_MCP) == {"pula": 1, "nadmiar": 2}
    pomocnicza = pula_polaczen.parametry_puli(ustawienia, pula_polaczen.ROLA_POMOCNICZA)
    assert pomocnicza == {"pula": 2, "nadmiar": 1}


def test_baza_sqlite_ignoruje_rozmiar_puli(tmp_path: Path) -> None:
    baza = Database(f"sqlite+aiosqlite:///{(tmp_path / 'k.db').as_posix()}", pula=3, nadmiar=1)
    asyncio.run(baza.close())


def test_mowa_w_procesie_albo_przez_gniazdo(tmp_path: Path) -> None:
    assert isinstance(utworz_mowe(Settings(data_dir=tmp_path)), VoiceEngine)
    zdalna = utworz_mowe(Settings(data_dir=tmp_path, mowa_gniazdo=str(tmp_path / "mowa.sock")))
    assert not isinstance(zdalna, VoiceEngine)
    assert zdalna.stt_available() is False, "niedostępny proces mowy nie zatrzymuje API"
    assert zdalna.voices() == [] and zdalna.default_voice() == ""
    with pytest.raises(VoiceUnavailable):
        zdalna.speak("Dzień dobry")


class _OdpowiedzIndeksera:
    def __init__(self, tresc: dict[str, Any]) -> None:
        self._tresc = tresc

    def raise_for_status(self) -> None:
        return None

    def json(self) -> dict[str, Any]:
        return self._tresc


class _KlientIndeksera:
    def __init__(self) -> None:
        self.zadania: list[tuple[str, dict[str, Any]]] = []

    def post(self, sciezka: str, json: dict[str, Any]) -> _OdpowiedzIndeksera:
        self.zadania.append((sciezka, json))
        return _OdpowiedzIndeksera({"fragmenty": 3, "wyniki": [{"score": 0.9, "name": "a.txt"}], "ok": True})


def test_klient_indeksera_mapuje_operacje_na_zadania_procesu(tmp_path: Path) -> None:
    from nexus.indexer_client import ZdalnaBazaWiedzy

    baza = ZdalnaBazaWiedzy(Settings(data_dir=tmp_path, indexer_gniazdo=str(tmp_path / "i.sock")))
    klient = _KlientIndeksera()
    baza._klient = klient  # type: ignore[assignment]
    plik, konto = uuid.uuid4(), uuid.uuid4()
    assert baza.index(plik, "a.txt", None, [(1, "tekst strony")], owner_id=konto) == 3
    assert baza.search("pytanie", 5, None, owner_id=konto) == [{"score": 0.9, "name": "a.txt"}]
    baza.delete(plik)
    baza.usun_konto(konto)
    assert [sciezka for sciezka, _ in klient.zadania] == ["/indeksuj", "/szukaj", "/usun", "/usun-konto"]
    assert klient.zadania[0][1]["pages"] == [[1, "tekst strony"]]
    assert klient.zadania[1][1]["owner_id"] == str(konto)


def test_baza_wiedzy_wybor_wedlug_konfiguracji(tmp_path: Path) -> None:
    from nexus.indexer_client import ZdalnaBazaWiedzy
    from nexus.knowledge import KnowledgeBase, baza_wiedzy

    lokalna = baza_wiedzy(Settings(data_dir=tmp_path, qdrant_url="http://127.0.0.1:1"))
    assert isinstance(lokalna, KnowledgeBase)
    zdalna = baza_wiedzy(Settings(data_dir=tmp_path, indexer_gniazdo=str(tmp_path / "i.sock")))
    assert isinstance(zdalna, ZdalnaBazaWiedzy)

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
