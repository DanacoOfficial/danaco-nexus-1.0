# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/test_publishing_pages.py
# Responsibility:   Implements test_publishing_pages.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Kontrola planu dla publikacji stron klientów (``platnosci.publikacja``,
``DANACO_NEXUS_1_PAGES_LIMITS``)."""

# Wspólne fikstury z skrzynki_pomoc są importowane i używane jako parametry testów.
# ruff: noqa: F811

from __future__ import annotations

import asyncio
import threading
import uuid
from collections.abc import Iterator
from datetime import UTC, datetime, timedelta
from typing import Any

import pytest
from fastapi.testclient import TestClient
from mailboxes_help import (  # noqa: F401
    HEADERS,
    database,
    konto_portalu,
    sesja,
    settings,
    zmien_subskrypcje,
)

from nexus.api.app import create_app
from nexus.api.auth import COOKIE_NAME
from nexus.config import Settings, get_settings
from nexus.creative.pages import SiteStore, site_store
from nexus.db import Database
from nexus.payments import publishing as publikacja
from nexus.payments.permissions import STRONY_BEZ_LIMITU, limit_stron, limity_uzytkownika
from nexus.tools import registry
from nexus.tools.base import ToolContext, ToolError

LIMITY = "premium=1,professional=2,*=0"


@pytest.fixture
def kontrola_limitu(monkeypatch: pytest.MonkeyPatch) -> Iterator[None]:
    """Kontrola publikacji włączona na czas testu (``Limity`` czyta ustawienia globalne)."""
    monkeypatch.setenv("DANACO_NEXUS_1_PAGES_LIMITS", LIMITY)
    get_settings.cache_clear()
    yield
    monkeypatch.delenv("DANACO_NEXUS_1_PAGES_LIMITS")
    get_settings.cache_clear()


def _strona(settings: Settings, owner: uuid.UUID, adres: str, zalozona: str = "") -> SiteStore:
    """Strona konta z plikiem index.html (``zalozona`` ustawia datę założenia — kolejność)."""
    store = site_store(settings, owner)
    store.create(adres, adres.capitalize())
    store.write_text(adres, "index.html", f"<h1>{adres}</h1>")
    if zalozona:
        store.update_meta(adres, created_at=zalozona)
    return store


def _konto(settings: Settings, plan: str, status: str = "aktywna") -> tuple[uuid.UUID, str]:
    async def zaloz() -> tuple[uuid.UUID, str]:
        baza = Database(settings.database_url)
        await baza.create_schema()
        owner = await konto_portalu(baza, plan=plan, status=status)
        token = await sesja(baza, owner)
        await baza.close()
        return owner, token

    return asyncio.run(zaloz())


@pytest.fixture
def klient(settings: Settings) -> Iterator[TestClient]:
    with TestClient(create_app(settings), headers=HEADERS) as client:
        yield client


def test_limity_zawieraja_strony(kontrola_limitu: None, settings: Settings) -> None:
    """Odpowiedź API limitów (``Limity.mapa``) ma klucz „strony”; okres próbny i brak planu — 0."""
    assert limit_stron("professional", False) == 2
    assert limit_stron("premium", False) == 1
    assert limit_stron("ultra", False) == 0  # „*=0”
    # Okres próbny planu i konto bez opłaconego planu — klucz „probny”, bez wpisu 0.
    assert limit_stron("premium", True) == 0
    pro, _ = _konto(settings, "professional")
    bez_planu, _ = _konto(settings, "professional", "brak")
    assert asyncio.run(limity_uzytkownika(settings, pro)).mapa()["strony"] == 2
    assert asyncio.run(limity_uzytkownika(settings, bez_planu)).strony == 0


def test_bez_kontroli_limitu_stron_nie_ma() -> None:
    """Bez ``DANACO_NEXUS_1_PAGES_LIMITS`` (dziś na produkcji) publikacja działa jak dotąd."""
    get_settings.cache_clear()
    assert limit_stron("premium", True) == STRONY_BEZ_LIMITU
    assert not publikacja.kontrola_wlaczona()


def test_publikacja_ponad_limit_planu_odrzucona(
    kontrola_limitu: None, klient: TestClient, settings: Settings
) -> None:
    owner, token = _konto(settings, "premium")
    _strona(settings, owner, "pierwsza")
    _strona(settings, owner, "druga")
    klient.cookies.set(COOKIE_NAME, token)

    assert klient.post("/api/strony/pierwsza/publikuj").status_code == 200
    odmowa = klient.post("/api/strony/druga/publikuj")

    assert odmowa.status_code == 402
    assert "pozwala opublikować naraz 1 stronę" in odmowa.json()["detail"]
    assert klient.get("/s/druga/").status_code == 404
    assert klient.get("/api/strony/_publikacja").json() == {"limit": 1, "opublikowane": 1, "probny": False}


def test_publikacja_w_limicie_dozwolona(
    kontrola_limitu: None, klient: TestClient, settings: Settings
) -> None:
    """Nowa publikacja w limicie przechodzi; aktualizacja opublikowanej strony nie zajmuje miejsca."""
    owner, token = _konto(settings, "professional")
    for adres in ("alfa", "beta", "gamma"):
        _strona(settings, owner, adres)
    klient.cookies.set(COOKIE_NAME, token)

    assert klient.post("/api/strony/alfa/publikuj").status_code == 200
    assert klient.post("/api/strony/beta/publikuj").status_code == 200
    # Limit zajęty: aktualizacja opublikowanej strony przechodzi, nowa publikacja — nie.
    assert klient.post("/api/strony/alfa/publikuj").status_code == 200
    assert klient.post("/api/strony/gamma/publikuj").status_code == 402
    # Po wycofaniu jednej publikacji miejsce wraca.
    assert klient.post("/api/strony/beta/wycofaj").status_code == 200
    assert klient.post("/api/strony/gamma/publikuj").status_code == 200
    assert klient.get("/s/gamma/").status_code == 200


async def test_site_publish_agenta_zglasza_limit(
    kontrola_limitu: None, settings: Settings, database: Database
) -> None:
    """Agent słyszy o limicie od razu — prośba o publikację, której nie da się zatwierdzić, nie powstaje."""
    owner = await konto_portalu(database, plan="premium", status="aktywna")
    store = _strona(settings, owner, "opublikowana")
    store.publish("opublikowana")
    _strona(settings, owner, "nowa")
    petla = asyncio.get_running_loop()

    def sprawdz(adres: str) -> None:
        # Jak w serwerze MCP: narzędzie w wątku puli, kontrola na pętli zdarzeń z bazą danych.
        asyncio.run_coroutine_threadsafe(
            publikacja.sprawdz_publikacje(settings, database, owner, adres), petla
        ).result()

    kontekst = ToolContext(
        settings,
        uuid.uuid4(),
        resolve_file=lambda _plik: None,  # type: ignore[arg-type, return-value]
        cancel=threading.Event(),
        progress=lambda _tekst: None,
        owner_id=owner,
        sprawdz_publikacje=sprawdz,
    )
    narzedzie = registry.get("site_publish")

    with pytest.raises(ToolError, match="pozwala opublikować naraz 1 stronę") as odmowa:
        await asyncio.to_thread(narzedzie.handler, kontekst, narzedzie.parse({"site": "nowa"}))

    assert "prośba o publikację nie powstała" in str(odmowa.value)
    assert store.meta("nowa")["publish_request"] is None
    # Aktualizacja strony już opublikowanej — prośba powstaje jak dotąd.
    wynik = await asyncio.to_thread(narzedzie.handler, kontekst, narzedzie.parse({"site": "opublikowana"}))
    assert wynik.data["status"] == "czeka_na_potwierdzenie"


async def test_wygasniecie_planu_wycofuje_publikacje_po_karencji(
    kontrola_limitu: None, settings: Settings, database: Database
) -> None:
    owner = await konto_portalu(database, plan="professional", status="aktywna")
    store = _strona(settings, owner, "starsza", "2026-01-01T10:00:00+00:00")
    _strona(settings, owner, "nowsza", "2026-02-01T10:00:00+00:00")
    store.publish("starsza")
    store.publish("nowsza")
    t0 = datetime(2026, 9, 29, 12, tzinfo=UTC)
    karencja = timedelta(days=settings.strony_karencja_dni)

    # W limicie planu nic się nie dzieje.
    assert await publikacja.wycofaj_ponad_limit(settings, database, t0) == {}

    # Niższy plan: najstarsza strona zostaje, nowsza dostaje datę wycofania i nadal działa;
    # właściciel dostaje jedną wiadomość o terminie (szablon strony-wycofanie).
    await zmien_subskrypcje(database, owner, "premium", "aktywna")
    zapowiedz = await publikacja.wycofaj_ponad_limit(settings, database, t0)
    assert zapowiedz == {"zapowiedziane": 1, "wiadomosci": 1}
    assert store.meta("nowsza")["wycofanie_po"] == (t0 + karencja).isoformat(timespec="seconds")
    assert store.meta("starsza").get("wycofanie_po") is None and store.meta("nowsza")["published_at"]

    # Powrót planu przed terminem zdejmuje zapowiedź.
    await zmien_subskrypcje(database, owner, "professional", "aktywna")
    assert await publikacja.wycofaj_ponad_limit(settings, database, t0 + timedelta(days=1)) == {"odwolane": 1}
    assert store.meta("nowsza")["wycofanie_po"] is None

    # Plan wygasa: obie publikacje ponad limit (0); przed końcem karencji nadal widoczne.
    await zmien_subskrypcje(database, owner, "professional", "anulowana")
    t1 = t0 + timedelta(days=2)
    zapowiedz = await publikacja.wycofaj_ponad_limit(settings, database, t1)
    assert zapowiedz == {"zapowiedziane": 2, "wiadomosci": 1}
    await _wiadomosc_bez_planu_nie_podaje_nazwy_planu(settings, database, owner, t1 + karencja)
    przed_terminem = t1 + karencja - timedelta(seconds=1)
    assert await publikacja.wycofaj_ponad_limit(settings, database, przed_terminem) == {}
    assert store.published_dir("starsza").is_dir()

    assert await publikacja.wycofaj_ponad_limit(settings, database, t1 + karencja) == {"wycofane": 2}
    for adres in ("starsza", "nowsza"):
        meta = store.meta(adres)
        assert meta["published_at"] is None and meta["wycofanie_po"] is None
        assert not store.published_dir(adres).exists()
    # Szkic i wersje zostają — po powrocie planu strona wraca jednym kliknięciem.
    assert store.read_text("starsza", "index.html") == "<h1>starsza</h1>"


async def _wiadomosc_bez_planu_nie_podaje_nazwy_planu(
    settings: Settings, database: Database, owner: uuid.UUID, termin: datetime
) -> None:
    """Konto bez opłaconego planu ma limit 0 i plan `free` (nazwa „Nexus Free”) —
    wiadomość o wycofaniu nie może przypisać limitu planowi, którego konto nie ma."""
    from sqlalchemy import select

    from nexus.models.correspondence import WiadomoscWKolejce
    from nexus.portal import correspondence as korespondencja
    from nexus.portal.settings import portal_settings

    klucz = f"{publikacja.KOD_WYCOFANIA}:{owner}:{termin.date().isoformat()}"
    async with database.session() as session:
        wiersz = await session.scalar(select(WiadomoscWKolejce).where(WiadomoscWKolejce.klucz == klucz))
    assert wiersz is not None
    assert (wiersz.zmienne["limit"], wiersz.zmienne["plan"]) == (0, "Nexus Free")
    wiadomosc = korespondencja.zbuduj(wiersz.kod, portal_settings(settings), **wiersz.zmienne)
    assert "Nexus Free" not in wiadomosc.tekst and "Nexus Free" not in wiadomosc.html
    assert "Obecny zakres konta nie obejmuje publikacji stron" in wiadomosc.tekst
    assert "Wybierz plan:" in wiadomosc.tekst


async def test_zapowiedz_wycofania_idzie_do_kolejki_poczty(
    kontrola_limitu: None, settings: Settings, database: Database, monkeypatch: pytest.MonkeyPatch
) -> None:
    """Wiadomość o wycofaniu idzie przez kolejkę ze wszystkimi zmiennymi, które przekazuje kod —
    szablon żąda dokładnie ich — i wychodzi z procesu roboczego złożona z szablonu."""
    from sqlalchemy import select

    from nexus.models.correspondence import STAN_WYSLANA, WiadomoscWKolejce
    from nexus.portal import correspondence as korespondencja
    from nexus.portal import mail_portal as poczta_portalu
    from nexus.portal import queue_mail as kolejka_poczty

    monkeypatch.delenv("DANACO_NEXUS_1_PORTAL_PUBLIC_URL", raising=False)
    owner = await konto_portalu(
        database, plan="premium", status="aktywna", email="ola@example.com", nazwa="Ola"
    )
    for adres in ("jeden", "dwa"):
        _strona(settings, owner, adres).publish(adres)
    przekazane: list[set[str]] = []
    zmienne_szablonu = publikacja._zmienne

    def szpieg(dostepne: dict[str, Any]) -> dict[str, Any] | None:
        przekazane.append(set(dostepne))
        return zmienne_szablonu(dostepne)

    monkeypatch.setattr(publikacja, "_zmienne", szpieg)

    async def kolejka() -> list[WiadomoscWKolejce]:
        async with database.session() as session:
            return list((await session.scalars(select(WiadomoscWKolejce))).all())

    # Bez szablonu zapowiedź zostaje tylko w module Strony, a kolejka jest pusta.
    metadane = korespondencja.metadane()
    bez_szablonu = {kod: opis for kod, opis in metadane.items() if kod != publikacja.KOD_WYCOFANIA}
    monkeypatch.setattr(korespondencja, "metadane", lambda: bez_szablonu)
    t0 = datetime(2026, 9, 29, 12, tzinfo=UTC)
    assert await publikacja.wycofaj_ponad_limit(settings, database, t0) == {"zapowiedziane": 1}
    assert await kolejka() == []

    monkeypatch.setattr(korespondencja, "metadane", lambda: metadane)
    await zmien_subskrypcje(database, owner, "professional", "aktywna")
    await publikacja.wycofaj_ponad_limit(settings, database, t0)
    await zmien_subskrypcje(database, owner, "premium", "aktywna")
    wynik = await publikacja.wycofaj_ponad_limit(settings, database, t0)
    assert wynik == {"zapowiedziane": 1, "wiadomosci": 1}

    [wiersz] = await kolejka()
    assert (wiersz.kod, wiersz.odbiorca, wiersz.konto) == (publikacja.KOD_WYCOFANIA, "ola@example.com", owner)
    assert wiersz.klucz.startswith(f"{publikacja.KOD_WYCOFANIA}:{owner}:")
    # Szablon żąda dokładnie tych zmiennych, które przekazuje kod: żadna nie ginie po drodze.
    assert set(wiersz.zmienne) == przekazane[-1] == set(metadane[publikacja.KOD_WYCOFANIA]["zmienne"])
    zmienne = dict(wiersz.zmienne)
    assert zmienne["strony"] in ("/s/jeden/", "/s/dwa/")
    assert (zmienne["plan"], zmienne["limit"], zmienne["imie"]) == ("Personal Premium", 1, "Ola")
    assert zmienne["link_stron"].endswith("/m/strony")

    wyslane: list[tuple[str, Any]] = []

    class Nadawca:
        def wyslij(self, odbiorca: str, wiadomosc: Any) -> None:
            wyslane.append((odbiorca, wiadomosc))

    monkeypatch.setattr(poczta_portalu, "nadawca", lambda *_: Nadawca())
    assert await kolejka_poczty.wyslij_oczekujace(settings, database) == {STAN_WYSLANA: 1}
    [(odbiorca, wiadomosc)] = wyslane
    termin = zmienne["kiedy"].replace(" ", " ")
    assert odbiorca == "ola@example.com"
    assert wiadomosc.temat == f"Wycofanie publikacji stron {termin}"
    tekst = " ".join(wiadomosc.tekst.split())
    assert "Dzień dobry, Ola." in tekst
    assert "Plan Personal Premium pozwala opublikować naraz 1 stronę, a na koncie jest więcej" in tekst
    assert f"Strony do wycofania: {zmienne['strony']}" in tekst
    assert f"Termin wycofania: {termin}" in tekst


def test_wycofanie_wylaczone_poza_produkcja(monkeypatch: pytest.MonkeyPatch, tmp_path: Any) -> None:
    """Pętla wycofania zmienia wspólne dane — działa tylko przy DANACO_NEXUS_1_LOOPS_PRODUCTION=1."""
    from nexus import worker

    monkeypatch.delenv("DANACO_NEXUS_1_LOOPS_PRODUCTION", raising=False)
    assert worker.petle_produkcyjne(Settings()) == ()

    monkeypatch.setenv("DANACO_NEXUS_1_LOOPS_PRODUCTION", "1")
    petle = {petla.nazwa: petla for petla in worker.petle_produkcyjne(Settings())}
    assert petle["wycofanie stron ponad limit planu"].krok is publikacja.wycofaj_ponad_limit

    # Bez kontroli krok nic nie robi — nie czyta nawet katalogu stron.
    get_settings.cache_clear()
    monkeypatch.delenv("DANACO_NEXUS_1_PAGES_LIMITS", raising=False)
    ustawienia = Settings(data_dir=tmp_path / "brak", database_url="sqlite+aiosqlite:///:memory:")

    async def krok() -> dict[str, int]:
        baza = Database(ustawienia.database_url)
        try:
            return await publikacja.wycofaj_ponad_limit(ustawienia, baza)
        finally:
            await baza.close()

    assert asyncio.run(krok()) == {}
    assert not (tmp_path / "brak").exists()

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
