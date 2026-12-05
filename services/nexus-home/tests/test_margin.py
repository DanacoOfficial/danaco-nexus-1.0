# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/tests/test_margin.py
# Responsibility:   Implements test_margin.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Raport marży planów: przychód z faktur, praca i koszt modelu AI z księgi kredytów, parametry."""

from __future__ import annotations

import uuid
from collections.abc import AsyncIterator
from datetime import UTC, datetime, timedelta
from decimal import Decimal
from pathlib import Path

import pytest

from nexus_home import cli
from nexus_home.db import Database
from nexus_home.models.accounts import PortalUser
from nexus_home.move_plans import DOMENA_GOSCI
from nexus_home.payments import margin as marza
from nexus_home.payments.credits import RuchKredytow
from nexus_home.payments.model import Faktura, Subskrypcja

#: Środa 7.10.2026, 12:00 UTC — tydzień od poniedziałku 5.10.
TERAZ = datetime(2026, 10, 7, 12, 0, tzinfo=UTC)


@pytest.fixture
async def baza(tmp_path: Path) -> AsyncIterator[Database]:
    database = Database(f"sqlite+aiosqlite:///{(tmp_path / 'home.db').as_posix()}")
    await database.create_schema()
    yield database
    await database.close()


async def _konto(database: Database, plan: str, email: str = "") -> uuid.UUID:
    konto = uuid.uuid4()
    async with database.session() as session:
        session.add(PortalUser(id=konto, email=email or f"{konto.hex}@example.com", password_hash="x"))
        session.add(Subskrypcja(uzytkownik=str(konto), plan_kod=plan, status="aktywna"))
    return konto


async def _faktura(database: Database, konto: uuid.UUID, kwota_gr: int, kiedy: datetime) -> None:
    async with database.session() as session:
        session.add(
            Faktura(
                stripe_invoice_id=f"in_{uuid.uuid4().hex}",
                uzytkownik=str(konto),
                kwota_gr=kwota_gr,
                status="paid",
                oplacona_at=kiedy,
            )
        )


async def _ruch(
    database: Database, konto: uuid.UUID, zmiana: int, powod: str, kiedy: datetime, koszt_usd: str = ""
) -> None:
    szczegoly = {"uzycie": {"total_cost_usd": koszt_usd}} if koszt_usd else {}
    async with database.session() as session:
        session.add(
            RuchKredytow(
                owner_id=konto, zmiana=zmiana, saldo_po=0, powod=powod, szczegoly=szczegoly, created_at=kiedy
            )
        )


async def _parametry_kompletne(database: Database) -> None:
    await marza.ustaw_parametry(
        database,
        {
            "kurs_usd_pln": Decimal("4"),
            "prowizja_stripe_proc": Decimal("1.5"),
            "prowizja_stripe_gr": Decimal("100"),
            "koszt_api_udzial_proc": Decimal("100"),
            "koszt_kont_modelu_zl_miesiecznie": Decimal("0"),
        },
    )


def test_tydzien_zaczyna_sie_w_poniedzialek_czasu_polskiego() -> None:
    # Niedziela 23:30 UTC to już poniedziałek w Polsce.
    assert marza.tydzien(datetime(2026, 10, 4, 23, 30, tzinfo=UTC)).isoformat() == "2026-10-05"
    assert marza.tydzien(TERAZ).isoformat() == "2026-10-05"


async def test_marza_z_faktur_i_ksiegi(baza: Database) -> None:
    premium = await _konto(baza, "premium")
    await _faktura(baza, premium, 10_947, TERAZ - timedelta(days=1))
    await _ruch(baza, premium, 1000, "przydzial", TERAZ - timedelta(days=1))
    await _ruch(baza, premium, -250, "przebieg", TERAZ, koszt_usd="2.5")
    await _parametry_kompletne(baza)

    [wiersz] = await marza.zestawienie(baza, tygodnie=1, teraz=TERAZ)

    assert (wiersz["plan"], wiersz["faktury"], wiersz["przychod_brutto_gr"]) == ("premium", 1, 10_947)
    assert wiersz["vat_gr"] == 2047  # 23% zawarte w 109,47 zł
    assert wiersz["prowizja_stripe_gr"] == 264  # 1 zł + 1,5% z 109,47 zł
    assert wiersz["przychod_netto_gr"] == 10_947 - 2047 - 264
    assert (wiersz["kredyty_przydzielone"], wiersz["kredyty_zuzyte"], wiersz["konta_z_praca"]) == (
        1000,
        250,
        1,
    )
    assert wiersz["koszt_modelu_gr"] == 1000  # 2,5 USD po 4 zł
    assert wiersz["marza_gr"] == 10_947 - 2047 - 264 - 1000
    assert wiersz["wykorzystanie_4_tyg_proc"] == Decimal("25.0")


async def test_brak_parametru_daje_pusta_kwote_a_nie_zero(baza: Database) -> None:
    konto = await _konto(baza, "professional")
    await _faktura(baza, konto, 30_627, TERAZ)
    await _ruch(baza, konto, -100, "przebieg", TERAZ, koszt_usd="1")

    [wiersz] = await marza.zestawienie(baza, tygodnie=1, teraz=TERAZ)
    wynik = marza.raport([wiersz], await marza.parametry(baza), 1)

    assert wiersz["przychod_netto_gr"] is None and wiersz["marza_gr"] is None
    assert "Brak parametrów: kurs_usd_pln" in wynik.tekst
    assert "—" in wynik.tekst


async def test_konta_gosci_i_stare_tygodnie_poza_raportem(baza: Database) -> None:
    gosc = await _konto(baza, "premium", email=f"gosc@{DOMENA_GOSCI}")
    stary = await _konto(baza, "premium")
    await _faktura(baza, gosc, 10_947, TERAZ)
    await _faktura(baza, stary, 10_947, TERAZ - timedelta(weeks=3))

    assert await marza.zestawienie(baza, tygodnie=1, teraz=TERAZ) == []
    assert len(await marza.zestawienie(baza, tygodnie=4, teraz=TERAZ)) == 1


async def test_parametry_ustawiane_i_usuwane(baza: Database) -> None:
    await marza.ustaw_parametry(baza, {"kurs_usd_pln": marza.wartosc_parametru("kurs_usd_pln", "3,95")})
    assert (await marza.parametry(baza))["kurs_usd_pln"] == Decimal("3.95")
    await marza.ustaw_parametry(baza, {"kurs_usd_pln": None})
    assert (await marza.parametry(baza))["kurs_usd_pln"] is None
    assert (await marza.parametry(baza))["stawka_vat_proc"] == Decimal(23)


@pytest.mark.parametrize(
    ("nazwa", "wartosc"),
    [("nieznany", "1"), ("kurs_usd_pln", "abc"), ("stawka_vat_proc", "120"), ("kurs_usd_pln", "-1")],
)
def test_zla_wartosc_parametru(nazwa: str, wartosc: str) -> None:
    with pytest.raises(ValueError):
        marza.wartosc_parametru(nazwa, wartosc)


def test_domyslny_odbiorca_raportu_marzy_to_pomoc_nexusa() -> None:
    from nexus_home.config import Settings

    assert Settings().raport_marzy_do == "support@danaco-nexus.pl"


def test_cli_bez_adresu_odbiorcy_konczy_sie_kodem_1(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    monkeypatch.setenv("DANACO_NEXUS_1_HOME_DATA_DIR", str(tmp_path / "etap" / "dane"))
    monkeypatch.setenv(
        "DANACO_NEXUS_1_HOME_DATABASE_URL", f"sqlite+aiosqlite:///{(tmp_path / 'home.db').as_posix()}"
    )
    # Domyślny odbiorca to support@danaco-nexus.pl; pusta zmienna jawnie wyłącza wysyłkę.
    monkeypatch.setenv("DANACO_NEXUS_1_HOME_REPORT_MARGIN_DO", "")
    cli.get_settings.cache_clear()
    try:
        assert cli.main(["marza", "--ustaw", "kurs_usd_pln=4"]) == 0
        assert "Marża planów — ostatnie 8 tygodni" in capsys.readouterr().out
        assert cli.main(["marza", "--wyslij"]) == 1
        assert "DANACO_NEXUS_1_HOME_REPORT_MARGIN_DO" in capsys.readouterr().out
        assert cli.main(["marza", "--ustaw", "kurs_usd_pln=x"]) == 1
    finally:
        cli.get_settings.cache_clear()

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
