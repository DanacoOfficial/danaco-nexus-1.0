# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/tests/test_prices_stripe.py
# Responsibility:   Implements test_prices_stripe.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Ceny brutto w Stripe i przeniesienie subskrypcji: ``nexus-home-cli subskrypcje-brutto``.

Stripe zastępuje atrapa na ``httpx.MockTransport``; nic nie wychodzi do sieci.
"""

from __future__ import annotations

import asyncio
import json
import uuid
from pathlib import Path
from typing import Any
from urllib.parse import parse_qsl

import httpx
import pytest
from sqlalchemy import select

from nexus_home import cli
from nexus_home.config import get_settings
from nexus_home.db import Database
from nexus_home.models.administration import CzynnoscAdministratora
from nexus_home.payments.configuration import KLUCZE_CEN, UstawieniaPlatnosci
from nexus_home.payments.model import STATUS_AKTYWNA, STATUS_ANULOWANA, Subskrypcja
from nexus_home.payments.plans import brutto, pozycja_katalogu
from nexus_home.payments.prices_stripe import (
    CZYNNOSC_CENY_BRUTTO,
    CZYNNOSC_CENY_NETTO_PRZYWROCONE,
    cofnij_na_ceny_netto,
    przenies_na_ceny_brutto,
)

KONIEC_OKRESU = 1_800_000_000
KLUCZ_STARY = "nexus_premium_month"


class AtrapaStripe:
    """Najmniejsza część Stripe, której używa polecenie: produkty, ceny i subskrypcje."""

    def __init__(self) -> None:
        self.produkty: list[dict[str, Any]] = []
        self.ceny: dict[str, dict[str, Any]] = {}
        self.subskrypcje: dict[str, dict[str, Any]] = {}
        self.zmiany: list[tuple[str, dict[str, str], str]] = []

    def dodaj_cene(self, **pola: Any) -> dict[str, Any]:
        cena = {"id": f"price_{len(self.ceny) + 1}", "active": True, "currency": "pln", **pola}
        self.ceny[cena["id"]] = cena
        return cena

    def dodaj_subskrypcje(self, identyfikator: str, cena: dict[str, Any], **pola: Any) -> None:
        self.subskrypcje[identyfikator] = {
            "id": identyfikator,
            "status": "active",
            "schedule": None,
            "automatic_tax": {"enabled": True},
            "current_period_end": KONIEC_OKRESU,
            "items": {"data": [{"id": f"si_{identyfikator}", "price": cena}]},
            **pola,
        }

    def obsluga(self, zadanie: httpx.Request) -> httpx.Response:
        sciezka = zadanie.url.path.removeprefix("/v1")
        dane = dict(parse_qsl(zadanie.content.decode())) if zadanie.content else {}
        if zadanie.method == "GET" and sciezka == "/products":
            return httpx.Response(200, json={"data": self.produkty, "has_more": False})
        if zadanie.method == "POST" and sciezka == "/products":
            produkt = {
                "id": f"prod_{len(self.produkty) + 1}",
                "metadata": {"nexus": dane["metadata[nexus]"], "kod": dane["metadata[kod]"]},
            }
            self.produkty.append(produkt)
            return httpx.Response(200, json=produkt)
        if zadanie.method == "GET" and sciezka == "/prices":
            klucz = zadanie.url.params["lookup_keys[0]"]
            pasujace = [c for c in self.ceny.values() if c.get("lookup_key") == klucz and c["active"]]
            return httpx.Response(200, json={"data": pasujace[:1], "has_more": False})
        if zadanie.method == "GET" and sciezka.startswith("/prices/"):
            cena = self.ceny.get(sciezka.removeprefix("/prices/"))
            if cena is None:
                return httpx.Response(404, json={"error": {"message": "No such price"}})
            return httpx.Response(200, json=cena)
        if zadanie.method == "POST" and sciezka == "/prices":
            for inna in self.ceny.values():
                if inna.get("lookup_key") == dane["lookup_key"]:
                    inna["lookup_key"] = None
            cena = self.dodaj_cene(
                product=dane["product"],
                unit_amount=int(dane["unit_amount"]),
                lookup_key=dane["lookup_key"],
                recurring={"interval": dane["recurring[interval]"], "interval_count": 1},
            )
            return httpx.Response(200, json=cena)
        if sciezka.startswith("/subscriptions/"):
            identyfikator = sciezka.removeprefix("/subscriptions/")
            subskrypcja = self.subskrypcje.get(identyfikator)
            if subskrypcja is None:
                return httpx.Response(404, json={"error": {"message": "No such subscription"}})
            if zadanie.method == "POST":
                self.zmiany.append((identyfikator, dane, zadanie.headers.get("Idempotency-Key", "")))
                if "items[0][price]" in dane:
                    subskrypcja["items"]["data"][0]["price"] = self.ceny[dane["items[0][price]"]]
                subskrypcja["automatic_tax"] = {"enabled": dane["automatic_tax[enabled]"] == "true"}
            return httpx.Response(200, json=subskrypcja)
        return httpx.Response(404, json={"error": {"message": f"nieobsługiwane: {sciezka}"}})


def _cena_netto(atrapa: AtrapaStripe, plan: str = "premium", okres: str = "miesiac") -> dict[str, Any]:
    """Cena netto z kluczem sprzed decyzji o cenach brutto (współdzielone konto Stripe)."""
    interwal = "month" if okres == "miesiac" else "year"
    return atrapa.dodaj_cene(
        unit_amount=pozycja_katalogu(plan).cena_gr(okres),
        lookup_key=f"nexus_{plan}_{interwal}",
        recurring={"interval": interwal, "interval_count": 1},
    )


async def _przygotuj_baze(adres: str, subskrypcje: dict[str, tuple[str, str]]) -> dict[str, str]:
    """Zakłada konta z subskrypcjami: ``{subskrypcja: (plan, status)}`` → ``{subskrypcja: konto}``."""
    baza = Database(adres)
    await baza.create_schema()
    konta: dict[str, str] = {}
    async with baza.session() as session:
        for identyfikator, (plan, status) in subskrypcje.items():
            konto = str(uuid.uuid4())
            konta[identyfikator] = konto
            session.add(
                Subskrypcja(
                    uzytkownik=konto,
                    plan_kod=plan,
                    status=status,
                    okres="miesiac",
                    stripe_customer_id=f"cus_{identyfikator}",
                    stripe_subscription_id=identyfikator,
                )
            )
    await baza.close()
    return konta


def _uruchom(adres: str, atrapa: AtrapaStripe, wykonaj: bool) -> tuple[int, str]:
    wiersze: list[str] = []

    async def przebieg() -> int:
        baza = Database(adres)
        try:
            return await przenies_na_ceny_brutto(
                baza,
                UstawieniaPlatnosci(stripe_klucz="sk_test_123"),
                wykonaj,
                wiersze.append,
                transport=httpx.MockTransport(atrapa.obsluga),
            )
        finally:
            await baza.close()

    kod = asyncio.run(przebieg())
    return kod, "\n".join(wiersze)


@pytest.fixture
def adres(tmp_path: Path) -> str:
    return f"sqlite+aiosqlite:///{(tmp_path / 'nexus-home.db').as_posix()}"


def test_tryb_probny_pokazuje_zmiany_i_niczego_nie_zmienia(adres: str) -> None:
    atrapa = AtrapaStripe()
    atrapa.dodaj_subskrypcje("sub_1", _cena_netto(atrapa))
    asyncio.run(_przygotuj_baze(adres, {"sub_1": ("premium", STATUS_AKTYWNA)}))

    kod, wynik = _uruchom(adres, atrapa, wykonaj=False)

    assert kod == 0
    assert "tryb próbny" in wynik and "do przeniesienia na cenę brutto bez Stripe Tax: 1" in wynik
    assert "sub_1" in wynik and "DO ZAŁOŻENIA" in wynik
    assert atrapa.zmiany == [] and atrapa.produkty == [] and len(atrapa.ceny) == 1


def test_wykonanie_zaklada_ceny_brutto_i_przenosi_subskrypcje(adres: str) -> None:
    atrapa = AtrapaStripe()
    stara = _cena_netto(atrapa)
    atrapa.dodaj_subskrypcje("sub_1", stara)
    konta = asyncio.run(_przygotuj_baze(adres, {"sub_1": ("premium", STATUS_AKTYWNA)}))

    kod, wynik = _uruchom(adres, atrapa, wykonaj=True)

    assert kod == 0, wynik
    premium = pozycja_katalogu("premium")
    cena = atrapa.subskrypcje["sub_1"]["items"]["data"][0]["price"]
    assert cena["lookup_key"] == KLUCZE_CEN["premium:miesiac"]
    assert cena["unit_amount"] == brutto(premium.cena_gr("miesiac"))
    assert cena["id"] != stara["id"] and stara["unit_amount"] == premium.cena_gr("miesiac")
    assert atrapa.subskrypcje["sub_1"]["automatic_tax"] == {"enabled": False}
    [(identyfikator, dane, klucz)] = atrapa.zmiany
    assert identyfikator == "sub_1" and dane["proration_behavior"] == "none"
    assert dane["items[0][id]"] == "si_sub_1" and klucz == f"nexus-home-brutto-sub_1-{cena['id']}"
    assert atrapa.subskrypcje["sub_1"]["current_period_end"] == KONIEC_OKRESU
    assert "przeniesione na cenę brutto bez Stripe Tax: 1" in wynik and "@" not in wynik

    async def dziennik() -> list[CzynnoscAdministratora]:
        baza = Database(adres)
        try:
            async with baza.session() as session:
                return list((await session.scalars(select(CzynnoscAdministratora))).all())
        finally:
            await baza.close()

    [wpis] = asyncio.run(dziennik())
    assert wpis.czynnosc == CZYNNOSC_CENY_BRUTTO and str(wpis.konto_id) == konta["sub_1"]
    # `podatek_przed` zapisuje dawny automatic_tax dla `--cofnij` (ADR-0017, pkt 10).
    assert wpis.szczegoly == {
        "subskrypcja": "sub_1",
        "cena_przed": stara["id"],
        "cena_po": cena["id"],
        "podatek_przed": True,
    }


def test_ponowne_uruchomienie_niczego_nie_zmienia(adres: str) -> None:
    atrapa = AtrapaStripe()
    atrapa.dodaj_subskrypcje("sub_1", _cena_netto(atrapa))
    asyncio.run(_przygotuj_baze(adres, {"sub_1": ("premium", STATUS_AKTYWNA)}))
    _uruchom(adres, atrapa, wykonaj=True)
    zmiany, ceny = len(atrapa.zmiany), len(atrapa.ceny)

    kod, wynik = _uruchom(adres, atrapa, wykonaj=True)

    assert kod == 0 and (len(atrapa.zmiany), len(atrapa.ceny)) == (zmiany, ceny)
    assert "już na cenie brutto bez Stripe Tax albo nieaktywne w Stripe: 1" in wynik


def test_cena_brutto_z_wlaczonym_podatkiem_dostaje_tylko_wylaczenie_podatku(adres: str) -> None:
    atrapa = AtrapaStripe()
    asyncio.run(_przygotuj_baze(adres, {}))
    _uruchom(adres, atrapa, wykonaj=True)
    docelowa = next(c for c in atrapa.ceny.values() if c["lookup_key"] == KLUCZE_CEN["premium:miesiac"])
    atrapa.dodaj_subskrypcje("sub_1", docelowa)
    asyncio.run(_przygotuj_baze(adres, {"sub_1": ("premium", STATUS_AKTYWNA)}))

    kod, _ = _uruchom(adres, atrapa, wykonaj=True)

    assert kod == 0
    [(_, dane, _)] = atrapa.zmiany
    assert "items[0][price]" not in dane and dane["automatic_tax[enabled]"] == "false"


def test_obce_i_nietypowe_subskrypcje_nie_sa_ruszane(adres: str) -> None:
    atrapa = AtrapaStripe()
    atrapa.dodaj_subskrypcje("sub_obca", _cena_netto(atrapa, "standard"))  # nie ma jej w bazie Home
    atrapa.dodaj_subskrypcje("sub_harmonogram", _cena_netto(atrapa), schedule="sub_sched_1")
    inna_kwota = atrapa.dodaj_cene(unit_amount=1234, recurring={"interval": "month", "interval_count": 1})
    atrapa.dodaj_subskrypcje("sub_kwota", inna_kwota)
    atrapa.dodaj_subskrypcje("sub_zakonczona", _cena_netto(atrapa), status="canceled")
    asyncio.run(
        _przygotuj_baze(
            adres,
            {
                "sub_harmonogram": ("premium", STATUS_AKTYWNA),
                "sub_kwota": ("premium", STATUS_AKTYWNA),
                "sub_zakonczona": ("premium", STATUS_AKTYWNA),
                "sub_anulowana": ("premium", STATUS_ANULOWANA),
            },
        )
    )

    kod, wynik = _uruchom(adres, atrapa, wykonaj=True)

    assert kod == 1 and atrapa.zmiany == []
    assert "sub_harmonogram: subskrypcja ma harmonogram Stripe" in wynik
    assert "sub_kwota: kwota albo waluta ceny nie pasuje do cennika planu" in wynik
    assert "sub_obca" not in wynik and "sub_anulowana" not in wynik


def test_brak_subskrypcji_w_stripe_to_blad_pozycji_a_nie_przerwanie(adres: str) -> None:
    atrapa = AtrapaStripe()
    asyncio.run(_przygotuj_baze(adres, {"sub_zniknela": ("premium", STATUS_AKTYWNA)}))

    kod, wynik = _uruchom(adres, atrapa, wykonaj=False)

    assert kod == 1 and "błędy: 1" in wynik and "sub_zniknela" in wynik


def test_polecenie_bez_klucza_konczy_sie_komunikatem(
    adres: str, tmp_path: Path, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    monkeypatch.setenv("DANACO_NEXUS_1_HOME_DATA_DIR", str(tmp_path / "dane"))
    monkeypatch.setenv("DANACO_NEXUS_1_HOME_DATABASE_URL", adres)
    monkeypatch.delenv("DANACO_NEXUS_1_HOME_PAYMENTS_STRIPE_KEY", raising=False)
    monkeypatch.delenv("DANACO_NEXUS_1_HOME_PAYMENTS_STRIPE_KEY_FILE", raising=False)
    from nexus_home.payments import configuration as konfiguracja

    get_settings.cache_clear()
    konfiguracja.ustawienia_platnosci.cache_clear()
    try:
        assert cli.main(["subskrypcje-brutto"]) == 1
        assert "Brak klucza Stripe" in capsys.readouterr().err
    finally:
        get_settings.cache_clear()
        konfiguracja.ustawienia_platnosci.cache_clear()


def test_ladunek_zmiany_nie_zawiera_danych_osobowych(adres: str) -> None:
    atrapa = AtrapaStripe()
    atrapa.dodaj_subskrypcje("sub_1", _cena_netto(atrapa))
    asyncio.run(_przygotuj_baze(adres, {"sub_1": ("premium", STATUS_AKTYWNA)}))
    _uruchom(adres, atrapa, wykonaj=True)

    [(_, dane, _)] = atrapa.zmiany
    assert set(dane) == {"items[0][id]", "items[0][price]", "proration_behavior", "automatic_tax[enabled]"}
    assert "@" not in json.dumps(dane)


def _cofnij(adres: str, atrapa: AtrapaStripe, wykonaj: bool) -> tuple[int, str]:
    wiersze: list[str] = []

    async def przebieg() -> int:
        baza = Database(adres)
        try:
            return await cofnij_na_ceny_netto(
                baza,
                UstawieniaPlatnosci(stripe_klucz="sk_test_123"),
                wykonaj,
                wiersze.append,
                transport=httpx.MockTransport(atrapa.obsluga),
            )
        finally:
            await baza.close()

    return asyncio.run(przebieg()), "\n".join(wiersze)


def _przeniesiona(adres: str, atrapa: AtrapaStripe) -> dict[str, Any]:
    """Subskrypcja po przeniesieniu poleceniem (cena netto z podatkiem → brutto bez podatku)."""
    stara = _cena_netto(atrapa)
    atrapa.dodaj_subskrypcje("sub_1", stara)
    asyncio.run(_przygotuj_baze(adres, {"sub_1": ("premium", STATUS_AKTYWNA)}))
    assert _uruchom(adres, atrapa, wykonaj=True)[0] == 0
    return stara


def test_cofniecie_w_trybie_probnym_niczego_nie_zmienia(adres: str) -> None:
    atrapa = AtrapaStripe()
    _przeniesiona(adres, atrapa)
    zmiany = len(atrapa.zmiany)

    kod, wynik = _cofnij(adres, atrapa, wykonaj=False)

    assert kod == 0 and len(atrapa.zmiany) == zmiany
    assert "do przywrócenia na dawną cenę i ustawienie podatku: 1" in wynik and "sub_1" in wynik
    assert "--cofnij --wykonaj" in wynik


def test_cofniecie_przywraca_cene_netto_podatek_i_ten_sam_okres(adres: str) -> None:
    atrapa = AtrapaStripe()
    stara = _przeniesiona(adres, atrapa)

    kod, wynik = _cofnij(adres, atrapa, wykonaj=True)

    assert kod == 0, wynik
    subskrypcja = atrapa.subskrypcje["sub_1"]
    assert subskrypcja["items"]["data"][0]["price"]["id"] == stara["id"]
    assert subskrypcja["automatic_tax"] == {"enabled": True}
    assert subskrypcja["current_period_end"] == KONIEC_OKRESU
    identyfikator, dane, klucz = atrapa.zmiany[-1]
    assert identyfikator == "sub_1" and dane["proration_behavior"] == "none"
    assert dane["items[0][price]"] == stara["id"] and dane["automatic_tax[enabled]"] == "true"
    assert klucz == f"nexus-home-brutto-cofnij-sub_1-{stara['id']}"

    async def dziennik() -> list[CzynnoscAdministratora]:
        baza = Database(adres)
        try:
            async with baza.session() as session:
                wpisy = select(CzynnoscAdministratora).where(
                    CzynnoscAdministratora.czynnosc == CZYNNOSC_CENY_NETTO_PRZYWROCONE
                )
                return list((await session.scalars(wpisy)).all())
        finally:
            await baza.close()

    [wpis] = asyncio.run(dziennik())
    assert wpis.szczegoly["cena_na"] == stara["id"] and wpis.szczegoly["podatek"] is True


def test_ponowne_cofniecie_niczego_nie_zmienia(adres: str) -> None:
    atrapa = AtrapaStripe()
    _przeniesiona(adres, atrapa)
    _cofnij(adres, atrapa, wykonaj=True)
    zmiany = len(atrapa.zmiany)

    kod, wynik = _cofnij(adres, atrapa, wykonaj=True)

    assert kod == 0 and len(atrapa.zmiany) == zmiany
    assert "już w dawnym stanie albo nieaktywne w Stripe: 1" in wynik


def test_cofniecie_dotyczy_tylko_subskrypcji_z_dziennika(adres: str) -> None:
    atrapa = AtrapaStripe()
    _przeniesiona(adres, atrapa)
    docelowa = next(c for c in atrapa.ceny.values() if c.get("lookup_key") == KLUCZE_CEN["premium:miesiac"])
    atrapa.dodaj_subskrypcje("sub_reczna", docelowa, automatic_tax={"enabled": False})
    asyncio.run(_przygotuj_baze(adres, {"sub_reczna": ("premium", STATUS_AKTYWNA)}))

    kod, wynik = _cofnij(adres, atrapa, wykonaj=True)

    assert kod == 0 and "sub_reczna" not in wynik
    assert atrapa.subskrypcje["sub_reczna"]["items"]["data"][0]["price"]["id"] == docelowa["id"]


def test_cena_zmieniona_po_przeniesieniu_i_nieaktywna_dawna_cena_nie_sa_cofane(adres: str) -> None:
    atrapa = AtrapaStripe()
    stara = _przeniesiona(adres, atrapa)
    atrapa.subskrypcje["sub_1"]["items"]["data"][0]["price"] = atrapa.dodaj_cene(
        unit_amount=1234, recurring={"interval": "month", "interval_count": 1}
    )
    kod, wynik = _cofnij(adres, atrapa, wykonaj=True)
    assert kod == 1 and "sub_1: cena zmieniona od przeniesienia, nie cofam" in wynik

    atrapa.subskrypcje["sub_1"]["items"]["data"][0]["price"] = next(
        c for c in atrapa.ceny.values() if c.get("lookup_key") == KLUCZE_CEN["premium:miesiac"]
    )
    stara["active"] = False
    zmiany = len(atrapa.zmiany)
    kod, wynik = _cofnij(adres, atrapa, wykonaj=True)
    assert kod == 1 and "jest nieaktywna w Stripe" in wynik and len(atrapa.zmiany) == zmiany

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
