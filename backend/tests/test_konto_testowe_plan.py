"""``nexus-cli konto-testowe --plan``: aktywna subskrypcja planu obok przydziału kredytów.

Do tej pory polecenie przydzielało tylko kredyty, więc konto zostawało z planem „osobisty/brak”
i aplikacja Nexus One odpowiadała mu 402 ``wymagana_usluga_nexus``.
"""

from __future__ import annotations

import asyncio
import uuid
from collections.abc import Iterator
from pathlib import Path
from typing import Any

import pytest
from sqlalchemy import select

from nexus import cli
from nexus.config import get_settings
from nexus.db import Database
from nexus.models.portal import PortalUser
from nexus.oidc.roszczenia import UslugaNexus, plan_i_aktywnosc
from nexus.platnosci import kredyty
from nexus.platnosci.model import Subskrypcja

HASLO = "Haslo-testera-2026!"


def _run(zadanie: Any) -> Any:
    return asyncio.run(zadanie)


@pytest.fixture
def baza(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Iterator[Database]:
    adres = f"sqlite+aiosqlite:///{(tmp_path / 'konto-testowe.db').as_posix()}"
    monkeypatch.setenv("NEXUS_DATABASE_URL", adres)
    monkeypatch.setattr("getpass.getpass", lambda _zachęta="": HASLO)
    get_settings.cache_clear()
    database = Database(adres)
    _run(database.create_schema())
    yield database
    _run(database.close())
    get_settings.cache_clear()


def _konto(baza: Database, email: str) -> uuid.UUID:
    async def czytaj() -> uuid.UUID:
        async with baza.session() as session:
            return (await session.scalars(select(PortalUser.id).where(PortalUser.email == email))).one()

    return _run(czytaj())


def _subskrypcja(baza: Database, konto: uuid.UUID) -> Subskrypcja | None:
    async def czytaj() -> Subskrypcja | None:
        async with baza.session() as session:
            return await session.scalar(select(Subskrypcja).where(Subskrypcja.uzytkownik == str(konto)))

    return _run(czytaj())


@pytest.mark.parametrize("plan", ["osobisty", "pro", "bez_limitu"])
def test_konto_testowe_ma_aktywna_subskrypcje_planu(
    baza: Database, plan: str, capsys: pytest.CaptureFixture[str]
) -> None:
    email = f"tester-{plan}@example.com"
    assert cli.main(["konto-testowe", "--email", email, "--plan", plan]) == 0
    assert "Konto " + email in capsys.readouterr().out
    konto = _konto(baza, email)
    rekord = _subskrypcja(baza, konto)
    assert rekord is not None
    assert (rekord.plan_kod, rekord.status) == (plan, "aktywna")
    assert rekord.stripe_customer_id == "" and rekord.stripe_subscription_id == ""
    assert rekord.okres_do is None
    assert _run(plan_i_aktywnosc(baza, konto)) == UslugaNexus(plan, True)
    assert _run(kredyty.stan(baza, konto)).saldo > 0


def test_ponowne_polecenie_zmienia_plan_bez_drugiej_subskrypcji(baza: Database) -> None:
    email = "zmiana@example.com"
    assert cli.main(["konto-testowe", "--email", email, "--plan", "osobisty"]) == 0
    assert cli.main(["konto-testowe", "--email", email, "--plan", "pro"]) == 0
    konto = _konto(baza, email)

    async def liczba() -> int:
        async with baza.session() as session:
            zapytanie = select(Subskrypcja.id).where(Subskrypcja.uzytkownik == str(konto))
            return len((await session.scalars(zapytanie)).all())

    assert _run(liczba()) == 1
    assert _run(plan_i_aktywnosc(baza, konto)) == UslugaNexus("pro", True)


def test_nieznany_plan_jest_odrzucony_bez_zakladania_konta(
    baza: Database, capsys: pytest.CaptureFixture[str]
) -> None:
    assert cli.main(["konto-testowe", "--email", "nieznany@example.com", "--plan", "platynowy"]) == 1
    assert "Nieznany plan" in capsys.readouterr().err

    async def konta() -> int:
        async with baza.session() as session:
            return len((await session.scalars(select(PortalUser.id))).all())

    assert _run(konta()) == 0


def test_subskrypcja_ze_stripe_nie_jest_nadpisywana(
    baza: Database, capsys: pytest.CaptureFixture[str]
) -> None:
    email = "platny@example.com"
    assert cli.main(["konto-testowe", "--email", email, "--plan", "osobisty"]) == 0
    konto = _konto(baza, email)

    async def powiaz() -> None:
        async with baza.session() as session:
            rekord = await session.scalar(select(Subskrypcja).where(Subskrypcja.uzytkownik == str(konto)))
            assert rekord is not None
            rekord.stripe_subscription_id = "sub_test_1"
            rekord.plan_kod = "zespol"

    _run(powiaz())
    assert cli.main(["konto-testowe", "--email", email, "--plan", "pro"]) == 1
    assert "Stripe" in capsys.readouterr().err
    rekord = _subskrypcja(baza, konto)
    assert rekord is not None and rekord.plan_kod == "zespol"
