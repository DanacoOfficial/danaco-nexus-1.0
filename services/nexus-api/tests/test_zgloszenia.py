# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/test_zgloszenia.py
# Responsibility:   Implements test_zgloszenia.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Formularz kontaktowy: powiadomienie zespołu, potwierdzenie dla nadawcy, znacznik odpowiedzi.

Szablony obu wiadomości powstają w ``narzedzia/poczta`` (treści korespondencji). Testy pominięcia
wiadomości bez szablonu usuwają oba opisy z korespondencji (``messages.json``) na czas testu.
"""

from __future__ import annotations

import asyncio
import uuid
from collections.abc import Iterator
from email.message import EmailMessage
from pathlib import Path
from typing import Any

import pytest
from fastapi.testclient import TestClient
from session_help import zaloguj_administratora
from sqlalchemy import select

from nexus.api.app import create_app
from nexus.config import Settings, get_settings
from nexus.db import Database
from nexus.models.correspondence import STAN_WYSLANA, WiadomoscWKolejce
from nexus.models.portal import PortalMessage
from nexus.portal import correspondence as korespondencja
from nexus.portal import mail_portal as poczta_portalu
from nexus.portal import queue_mail as kolejka_poczty
from nexus.portal import zgloszenia
from nexus.portal.correspondence import Wiadomosc
from nexus.portal.settings import portal_settings

HEADERS = {"X-Nexus-Request": "1"}
HASLO = "bardzo-tajne-haslo-panelu"
ZGLOSZENIE = {
    "name": "Anna Kowalska",
    "email": "anna@example.com",
    "subject": "Zakres pracy w planie Pro",
    "message": "Czy plan Pro wystarczy na tłumaczenie 200 stron miesięcznie?",
}
KODY = (zgloszenia.KOD_ZESPOL, zgloszenia.KOD_POTWIERDZENIE)


@pytest.fixture
def settings(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Settings:
    for nazwa in ("KONTAKT_ZESPOL", "KONTAKT_CZAS_ODPOWIEDZI", "MAIL_REPLY_TO", "PUBLIC_URL"):
        monkeypatch.delenv(f"DANACO_NEXUS_1_PORTAL_{nazwa}", raising=False)
    return Settings(
        data_dir=tmp_path / "data",
        static_dir=tmp_path / "static",
        database_url=f"sqlite+aiosqlite:///{(tmp_path / 'kontakt.db').as_posix()}",
        cookie_secure=False,
        cookie_domain="",
        redis_url="",
        voice_warm_up=False,
        qdrant_url="http://127.0.0.1:1",
    )


@pytest.fixture
def client(settings: Settings) -> Iterator[TestClient]:
    with TestClient(create_app(settings)) as test_client:
        yield test_client


@pytest.fixture
def bez_szablonow(monkeypatch: pytest.MonkeyPatch) -> None:
    """Korespondencja bez obu wiadomości zgłoszeń na czas testu — jak przed dodaniem szablonów."""
    bez = {kod: opis for kod, opis in korespondencja.metadane().items() if kod not in KODY}
    monkeypatch.setattr(korespondencja, "metadane", lambda: bez)


def _kolejka(settings: Settings) -> list[WiadomoscWKolejce]:
    async def run() -> list[WiadomoscWKolejce]:
        database = Database(settings.database_url)
        try:
            async with database.session() as session:
                return list((await session.scalars(select(WiadomoscWKolejce))).all())
        finally:
            await database.close()

    return asyncio.run(run())


def test_kontakt_kolejkuje_dwie_wiadomosci(client: TestClient, settings: Settings) -> None:
    """Zgłoszenie daje dwie wiadomości o różnych kodach: do zespołu (z Reply-To nadawcy)
    i potwierdzenie dla nadawcy — bez niczego, co nadawca wpisał."""
    assert client.post("/api/portal/kontakt", json=ZGLOSZENIE, headers=HEADERS).status_code == 201

    wiersze = {wiersz.kod: wiersz for wiersz in _kolejka(settings)}
    assert set(wiersze) == {zgloszenia.KOD_ZESPOL, zgloszenia.KOD_POTWIERDZENIE}
    zespol, potwierdzenie = wiersze[zgloszenia.KOD_ZESPOL], wiersze[zgloszenia.KOD_POTWIERDZENIE]
    assert zespol.odbiorca == "support@danaco-nexus.pl"
    assert zespol.zmienne[kolejka_poczty.ZMIENNA_ODPOWIEDZ_DO] == "anna@example.com"
    assert zespol.zmienne["tresc_zgloszenia"] == ZGLOSZENIE["message"]
    assert potwierdzenie.odbiorca == "anna@example.com"
    # Formularz jest publiczny: potwierdzenie nie niesie imienia, tematu ani treści nadawcy.
    wpisane = {ZGLOSZENIE["name"], ZGLOSZENIE["subject"], ZGLOSZENIE["message"]}
    assert not wpisane & {str(wartosc) for wartosc in potwierdzenie.zmienne.values()}
    # Klucz jednoznaczności to zgłoszenie: ponowne zakolejkowanie nie dubluje wiadomości.
    zgloszenie = zespol.klucz.split(":", 1)[1]
    assert potwierdzenie.klucz == f"{zgloszenia.KOD_POTWIERDZENIE}:{zgloszenie}"


def test_kontakt_bez_szablonow_przyjmuje_zgloszenie(
    client: TestClient, settings: Settings, bez_szablonow: None
) -> None:
    """Bez szablonów zgłoszenie trafia do panelu bez błędów w kolejce poczty."""
    assert client.post("/api/portal/kontakt", json=ZGLOSZENIE, headers=HEADERS).status_code == 201
    assert _kolejka(settings) == []
    assert zgloszenia.brakujace_szablony() == [zgloszenia.KOD_ZESPOL, zgloszenia.KOD_POTWIERDZENIE]


def test_szablony_zgloszen_zadaja_dokladnie_zmiennych_z_kodu(
    client: TestClient, settings: Settings, monkeypatch: pytest.MonkeyPatch
) -> None:
    """Każdy szablon zgłoszeń opisuje dokładnie te zmienne, które przekazuje ``po_zgloszeniu``:
    żadnej nie brakuje (wiadomość nie jest pomijana) i żadna nie jest zbędna."""
    przekazane: dict[str, set[str]] = {}
    zmienne_szablonu = zgloszenia._zmienne

    def szpieg(kod: str, dostepne: dict[str, Any]) -> dict[str, Any] | None:
        przekazane[kod] = set(dostepne)
        return zmienne_szablonu(kod, dostepne)

    monkeypatch.setattr(zgloszenia, "_zmienne", szpieg)
    assert client.post("/api/portal/kontakt", json=ZGLOSZENIE, headers=HEADERS).status_code == 201

    assert set(przekazane) == set(KODY)
    for kod, nazwy in przekazane.items():
        assert set(korespondencja.metadane()[kod]["zmienne"]) == nazwy, kod
    assert zgloszenia.brakujace_szablony() == []
    assert {wiersz.kod for wiersz in _kolejka(settings)} == set(KODY)


def test_adres_zespolu_z_ustawien(
    client: TestClient, settings: Settings, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv("DANACO_NEXUS_1_PORTAL_CONTACT_TEAM", "Zespół <zespol@danaco-nexus.pl>")
    monkeypatch.setenv("DANACO_NEXUS_1_PORTAL_CONTACT_TIME_REPLIES", "1 dzień roboczy")
    client.post("/api/portal/kontakt", json=ZGLOSZENIE, headers=HEADERS)
    wiersze = {wiersz.kod: wiersz for wiersz in _kolejka(settings)}
    assert wiersze[zgloszenia.KOD_ZESPOL].odbiorca == "zespol@danaco-nexus.pl"
    potwierdzenie = wiersze[zgloszenia.KOD_POTWIERDZENIE]
    assert potwierdzenie.zmienne["czas_odpowiedzi"] == "1 dzień roboczy"
    # Zadeklarowany czas odpowiedzi pada w potwierdzeniu; bez deklaracji — żadnego terminu.
    wiadomosc = korespondencja.zbuduj(
        zgloszenia.KOD_POTWIERDZENIE, portal_settings(settings), **potwierdzenie.zmienne
    )
    assert "Czas odpowiedzi: 1 dzień roboczy" in " ".join(wiadomosc.tekst.split())
    assert "Czas odpowiedzi: 1 dzień roboczy." in wiadomosc.html  # preheader


class NadawcaZOdpowiedzia:
    """Atrapa nadawcy: zapamiętuje odbiorcę, kod i Reply-To pojedynczej wiadomości oraz samą wiadomość."""

    def __init__(self) -> None:
        self.wyslane: list[tuple[str, str, str]] = []
        self.wiadomosci: dict[str, Wiadomosc] = {}

    def wyslij(self, odbiorca: str, wiadomosc: Wiadomosc, odpowiedz_do: str = "") -> None:
        self.wyslane.append((odbiorca, wiadomosc.kod, odpowiedz_do))
        self.wiadomosci[wiadomosc.kod] = wiadomosc


def _wyslij_kolejke(settings: Settings) -> dict[str, int]:
    """Krok procesu roboczego: wysyłka oczekujących wiadomości z kolejki."""

    async def run() -> dict[str, int]:
        database = Database(settings.database_url)
        try:
            return await kolejka_poczty.wyslij_oczekujace(settings, database)
        finally:
            await database.close()

    return asyncio.run(run())


def test_kolejka_wysyla_zgloszenie_zespolowi_i_potwierdzenie_nadawcy(
    client: TestClient, settings: Settings, monkeypatch: pytest.MonkeyPatch
) -> None:
    """Obie wiadomości przechodzą przez kolejkę: składają się z szablonów i wychodzą, a nie są pomijane."""
    nadawca = NadawcaZOdpowiedzia()
    monkeypatch.setattr(poczta_portalu, "nadawca", lambda *_: nadawca)
    zgloszenie = {**ZGLOSZENIE, "message": "Pierwszy wiersz zapytania.\n\nDrugi <b>wiersz</b> zapytania."}
    assert client.post("/api/portal/kontakt", json=zgloszenie, headers=HEADERS).status_code == 201

    assert _wyslij_kolejke(settings) == {STAN_WYSLANA: 2}
    assert sorted(nadawca.wyslane) == [
        ("anna@example.com", zgloszenia.KOD_POTWIERDZENIE, ""),
        ("support@danaco-nexus.pl", zgloszenia.KOD_ZESPOL, "anna@example.com"),
    ]
    zespol = nadawca.wiadomosci[zgloszenia.KOD_ZESPOL]
    assert zespol.temat == "Zgłoszenie: Zakres pracy w planie Pro"
    plaski = " ".join(zespol.tekst.split())
    assert "Od: Anna Kowalska" in plaski and "Adres zwrotny: anna@example.com" in plaski
    assert "Temat: Zakres pracy w planie Pro" in plaski
    # Treść z podziałem na wiersze; w HTML jako tekst, nie znaczniki.
    assert "  Pierwszy wiersz zapytania.\n\n  Drugi <b>wiersz</b> zapytania." in zespol.tekst
    assert "Pierwszy wiersz zapytania.<br><br>Drugi &lt;b&gt;wiersz&lt;/b&gt; zapytania.<br>" in zespol.html
    assert "<b>wiersz</b>" not in zespol.html
    assert 'href="mailto:anna@example.com"' in zespol.html
    assert "Otwórz panel administratora:\nhttps://app.danaco-nexus.pl/portal/admin\n" in zespol.tekst

    potwierdzenie = nadawca.wiadomosci[zgloszenia.KOD_POTWIERDZENIE]
    assert potwierdzenie.temat == "Wiadomość do Danaco Nexus przyjęta"
    assert "Dzień dobry.\n" in potwierdzenie.tekst
    # Nic z tego, co wpisał nadawca — poza adresem, na który idzie potwierdzenie.
    for tresc in (potwierdzenie.temat, potwierdzenie.tekst, potwierdzenie.html):
        assert "Kowalska" not in tresc and "Zakres pracy" not in tresc and "zapytania" not in tresc
    assert "w dni robocze" in potwierdzenie.tekst
    # Bez DANACO_NEXUS_1_PORTAL_CONTACT_TIME_REPLIES potwierdzenie nie obiecuje terminu.
    assert "Czas odpowiedzi" not in potwierdzenie.tekst and "Czas odpowiedzi" not in potwierdzenie.html


def test_zgloszenie_bez_tematu_ma_temat_ogolny(
    client: TestClient, settings: Settings, monkeypatch: pytest.MonkeyPatch
) -> None:
    nadawca = NadawcaZOdpowiedzia()
    monkeypatch.setattr(poczta_portalu, "nadawca", lambda *_: nadawca)
    client.post("/api/portal/kontakt", json={**ZGLOSZENIE, "subject": ""}, headers=HEADERS)
    _wyslij_kolejke(settings)
    zespol = nadawca.wiadomosci[zgloszenia.KOD_ZESPOL]
    assert zespol.temat == "Zgłoszenie z formularza kontaktowego"
    assert "Temat:" not in zespol.tekst


async def test_kolejka_przekazuje_reply_to_pojedynczej_wiadomosci(
    settings: Settings, monkeypatch: pytest.MonkeyPatch
) -> None:
    """Zmienna techniczna ``_odpowiedz_do`` nie trafia do szablonu — staje się Reply-To wiadomości."""
    otrzymane: list[dict[str, Any]] = []

    def zbuduj(kod: str, _portal: Any, **zmienne: Any) -> Wiadomosc:
        otrzymane.append(zmienne)
        return Wiadomosc(kod, "Temat", "tekst", "<p>tekst</p>")

    monkeypatch.setattr(korespondencja, "sprawdz_zmienne", lambda _kod, _zmienne: None)
    monkeypatch.setattr(korespondencja, "zbuduj", zbuduj)
    nadawca = NadawcaZOdpowiedzia()
    monkeypatch.setattr(poczta_portalu, "nadawca", lambda *_: nadawca)
    database = Database(settings.database_url)
    await database.create_schema()
    try:
        await kolejka_poczty.dodaj(
            database,
            "kontakt-zespol",
            "zespol@example.com",
            {"tresc_zgloszenia": "…", kolejka_poczty.ZMIENNA_ODPOWIEDZ_DO: "anna@example.com"},
            "k1",
        )
        await kolejka_poczty.dodaj(database, "inna", "klient@example.com", {"a": 1}, "k2")
        await kolejka_poczty.wyslij_oczekujace(settings, database)
    finally:
        await database.close()
    assert sorted(nadawca.wyslane) == [
        ("klient@example.com", "inna", ""),
        ("zespol@example.com", "kontakt-zespol", "anna@example.com"),
    ]
    assert all(kolejka_poczty.ZMIENNA_ODPOWIEDZ_DO not in zmienne for zmienne in otrzymane)


def test_nadawca_smtp_ustawia_reply_to_wiadomosci(
    settings: Settings, monkeypatch: pytest.MonkeyPatch
) -> None:
    """Reply-To pojedynczej wiadomości zastępuje adres pomocy z konfiguracji."""
    from nexus import mail

    wyslane: list[EmailMessage] = []

    class Konto:
        address = "noreply@danaco-nexus.pl"

    monkeypatch.setattr(mail, "load_config", lambda *_argumenty, **_nazwane: Konto())
    monkeypatch.setattr(mail, "send_message", lambda _konto, wiadomosc, timeout=0: wyslane.append(wiadomosc))
    nadawca = poczta_portalu.NadawcaSmtp(settings, reply_to="Pomoc <support@danaco-nexus.pl>")
    wiadomosc = Wiadomosc("kontakt-zespol", "Zgłoszenie", "tekst", "<p>tekst</p>")
    nadawca.wyslij("zespol@danaco-nexus.pl", wiadomosc, odpowiedz_do="anna@example.com")
    nadawca.wyslij("klient@example.com", wiadomosc)
    assert [gotowa["Reply-To"] for gotowa in wyslane] == [
        "anna@example.com",
        "Pomoc <support@danaco-nexus.pl>",
    ]


def _zaloguj_administratora(client: TestClient, settings: Settings) -> None:
    async def ustaw() -> None:
        database = Database(settings.database_url)
        await database.create_schema()
        await database.close()

    asyncio.run(ustaw())
    zaloguj_administratora(client)


def test_panel_oznacza_odpowiedz_i_kategorie(client: TestClient, settings: Settings) -> None:
    """Znacznik „odpowiedziano” z datą serwera i kategoria zgłoszenia — w panelu administratora."""
    client.post("/api/portal/kontakt", json=ZGLOSZENIE, headers=HEADERS)
    obce = client.patch(f"/api/portal/admin/wiadomosci/{uuid.uuid4()}", json={}, headers=HEADERS)
    assert obce.status_code == 401
    _zaloguj_administratora(client, settings)
    (pozycja,) = client.get("/api/portal/admin/wiadomosci").json()
    assert pozycja["odpowiedziano_at"] is None and pozycja["kategoria"] == ""

    adres = f"/api/portal/admin/wiadomosci/{pozycja['id']}"
    oznaczona = client.patch(
        adres, json={"odpowiedziano": True, "kategoria": "zakres pracy"}, headers=HEADERS
    )
    assert oznaczona.status_code == 200, oznaczona.text
    assert oznaczona.json()["odpowiedziano_at"] and oznaczona.json()["handled"] is True
    (po,) = client.get("/api/portal/admin/wiadomosci").json()
    assert po["kategoria"] == "zakres pracy"
    assert po["odpowiedziano_at"] == oznaczona.json()["odpowiedziano_at"]

    assert client.patch(adres, json={"kategoria": "reklama"}, headers=HEADERS).status_code == 422
    cofnieta = client.patch(adres, json={"odpowiedziano": False}, headers=HEADERS).json()
    assert cofnieta["odpowiedziano_at"] is None and cofnieta["kategoria"] == "zakres pracy"
    brak = client.patch(f"/api/portal/admin/wiadomosci/{uuid.uuid4()}", json={}, headers=HEADERS)
    assert brak.status_code == 404


def test_poczta_testowa_z_wiersza_polecen(
    monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture
) -> None:
    """``nexus-cli poczta-testowa --do ADRES`` wysyła nadawcą systemowym; bez poczty — odmowa."""
    from nexus import cli

    nadawca = NadawcaZOdpowiedzia()
    monkeypatch.setattr(poczta_portalu, "nadawca", lambda *_: nadawca)
    monkeypatch.setattr(poczta_portalu, "konto_wysylki", lambda *_: "noreply@danaco-nexus.pl")
    get_settings.cache_clear()
    try:
        assert cli.main(["poczta-testowa", "--do", "skrzynka@example.com"]) == 0
        assert nadawca.wyslane == [("skrzynka@example.com", "test-dostarczalnosci", "")]
        assert "Authentication-Results" in capsys.readouterr().out

        monkeypatch.setattr(poczta_portalu, "nadawca", lambda *_: poczta_portalu.NadawcaDoDziennika())
        assert cli.main(["poczta-testowa", "--do", "skrzynka@example.com"]) == 1
        assert "dziennika" in capsys.readouterr().err
    finally:
        get_settings.cache_clear()


def test_diagnostyka_formularza_kontaktowego(monkeypatch: pytest.MonkeyPatch) -> None:
    from nexus.checks.mail import check_formularz_kontaktowy

    for nazwa in ("KONTAKT_ZESPOL", "KONTAKT_CZAS_ODPOWIEDZI", "MAIL_REPLY_TO"):
        monkeypatch.delenv(f"DANACO_NEXUS_1_PORTAL_{nazwa}", raising=False)
    z = check_formularz_kontaktowy(Settings())
    assert z.ok and not z.ostrzezenie and "support@danaco-nexus.pl" in z.detail
    assert "bez deklarowanego czasu odpowiedzi" in z.detail

    bez = {kod: opis for kod, opis in korespondencja.metadane().items() if kod not in KODY}
    monkeypatch.setattr(korespondencja, "metadane", lambda: bez)
    brak = check_formularz_kontaktowy(Settings())
    assert brak.ok and brak.ostrzezenie and "kontakt-zespol" in brak.detail


def test_model_zgloszenia_ma_znacznik_odpowiedzi() -> None:
    assert {"odpowiedziano_at", "kategoria"} <= set(PortalMessage.__table__.columns.keys())


def _zgloszenia(settings: Settings) -> list[PortalMessage]:
    async def run() -> list[PortalMessage]:
        database = Database(settings.database_url)
        try:
            async with database.session() as session:
                return list((await session.scalars(select(PortalMessage))).all())
        finally:
            await database.close()

    return asyncio.run(run())


def test_pole_pulapka_pomija_zgloszenie_po_cichu(client: TestClient, settings: Settings) -> None:
    """Wypełnione pole-pułapka: 201 jak dla człowieka, ale bez wiersza i bez poczty."""
    odpowiedz = client.post(
        "/api/portal/kontakt", json={**ZGLOSZENIE, "strona": "https://reklama.example"}, headers=HEADERS
    )

    assert odpowiedz.status_code == 201 and odpowiedz.json() == {"ok": True}
    assert _zgloszenia(settings) == []
    assert _kolejka(settings) == []
    # Puste pole (formularz wypełniony przez człowieka) — zgłoszenie jak zawsze.
    pusta = client.post("/api/portal/kontakt", json={**ZGLOSZENIE, "strona": ""}, headers=HEADERS)
    assert pusta.status_code == 201
    assert len(_zgloszenia(settings)) == 1


def test_usuwanie_obsluzonych_po_okresie(settings: Settings, monkeypatch: pytest.MonkeyPatch) -> None:
    """Obsłużone zgłoszenie znika po okresie przechowywania; nieobsłużone i świeże zostają."""
    from datetime import timedelta

    from nexus.db import utcnow

    teraz = utcnow()

    async def przygotuj() -> None:
        database = Database(settings.database_url)
        await database.create_schema()
        def wpis(nazwa: str, dni: int, odpowiedz: int | None) -> PortalMessage:
            return PortalMessage(
                name=nazwa,
                email="a@example.com",
                body="x" * 20,
                handled=odpowiedz is not None,
                created_at=teraz - timedelta(days=dni),
                odpowiedziano_at=None if odpowiedz is None else teraz - timedelta(days=odpowiedz),
            )

        async with database.session() as session:
            session.add_all([wpis("Stare", 90, 60), wpis("Świeże", 90, 5), wpis("Bez odpowiedzi", 400, None)])
        await database.close()

    async def usun() -> int:
        database = Database(settings.database_url)
        try:
            return await zgloszenia.usun_obsluzone(settings, database, teraz)
        finally:
            await database.close()

    asyncio.run(przygotuj())
    # Bez okresu przechowywania nic nie znika.
    monkeypatch.delenv("DANACO_NEXUS_1_PORTAL_CONTACT_RETENTION_DAYS", raising=False)
    assert asyncio.run(usun()) == 0
    monkeypatch.setenv("DANACO_NEXUS_1_PORTAL_CONTACT_RETENTION_DAYS", "30")
    assert asyncio.run(usun()) == 1
    assert sorted(wpis.name for wpis in _zgloszenia(settings)) == ["Bez odpowiedzi", "Świeże"]


def test_usuwanie_zgloszen_tylko_na_produkcji(monkeypatch: pytest.MonkeyPatch) -> None:
    from nexus import worker

    monkeypatch.delenv("DANACO_NEXUS_1_LOOPS_PRODUCTION", raising=False)
    assert worker.petle_produkcyjne(Settings()) == ()
    monkeypatch.setenv("DANACO_NEXUS_1_LOOPS_PRODUCTION", "1")
    petle = {petla.nazwa: petla for petla in worker.petle_produkcyjne(Settings())}
    assert petle["usuwanie obsłużonych zgłoszeń"].krok is zgloszenia.usun_obsluzone

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
