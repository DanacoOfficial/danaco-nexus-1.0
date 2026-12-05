# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/tests/test_app.py
# Responsibility:   Implements test_app.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Konfiguracja, uruchomienie aplikacji (dzienniki) i polecenia schematu oraz kluczy."""

from __future__ import annotations

import asyncio
import logging
from collections.abc import Iterator
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError
from sqlalchemy import inspect

from nexus_accounts import consents as zgody
from nexus_home import cli
from nexus_home.api.app import create_app
from nexus_home.config import Settings, get_settings
from nexus_home.db import Database
from nexus_home.logging_setup import FiltrTokenowWAdresach


@pytest.fixture
def srodowisko(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Iterator[Path]:
    monkeypatch.setenv("DANACO_NEXUS_1_HOME_DATA_DIR", str(tmp_path / "etap" / "dane"))
    monkeypatch.setenv(
        "DANACO_NEXUS_1_HOME_DATABASE_URL", f"sqlite+aiosqlite:///{(tmp_path / 'home.db').as_posix()}"
    )
    get_settings.cache_clear()
    yield tmp_path
    get_settings.cache_clear()


def test_wartosci_domyslne_i_katalog_kluczy(tmp_path: Path) -> None:
    ustawienia = Settings(data_dir=tmp_path / "etap" / "dane")
    assert ustawienia.oidc_klucze_dir == tmp_path / "etap" / "konfiguracja" / "oidc-klucze"
    assert (ustawienia.session_days, ustawienia.cookie_name, ustawienia.cookie_secure) == (
        14,
        "nexus_home",
        True,
    )
    assert (ustawienia.login_attempts_per_15_min, ustawienia.login_attempts_per_account_15_min) == (8, 10)
    assert ustawienia.registration_open is True


def test_katalogi_w_ukladzie_projektu(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    import nexus_home.config as konfiguracja

    monkeypatch.setattr(konfiguracja, "KORZEN_SEKRETOW", tmp_path / "sekrety")
    etap = tmp_path / "environments" / "staging" / "nexus-home"
    ustawienia = Settings(data_dir=etap / "data")
    assert ustawienia.oidc_klucze_dir == etap / "config" / "oidc-klucze"
    sekrety = tmp_path / "sekrety" / "nexus-home" / "staging" / "secrets"
    assert ustawienia.sync_sekret_plik == sekrety / "nexus-one-sync-secret"
    assert ustawienia.poczta_plik == sekrety / "system-mail.json"


def test_katalogi_w_ukladzie_danych_etapu(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    import nexus_home.config as konfiguracja

    monkeypatch.setattr(konfiguracja, "KORZEN_SEKRETOW", tmp_path / "sekrety")
    dane = tmp_path / "data" / "staging" / "home"
    ustawienia = Settings(data_dir=dane)
    assert ustawienia.oidc_klucze_dir == dane / "config" / "oidc-klucze"
    sekrety = tmp_path / "sekrety" / "nexus-home" / "staging" / "secrets"
    assert ustawienia.sync_sekret_plik == sekrety / "nexus-one-sync-secret"
    assert ustawienia.poczta_plik == sekrety / "system-mail.json"


def test_nazwa_ciasteczka(tmp_path: Path) -> None:
    assert Settings(data_dir=tmp_path, cookie_name="  ").cookie_name == "nexus_home"
    assert Settings(data_dir=tmp_path, cookie_name=" home_test ").cookie_name == "home_test"
    with pytest.raises(ValidationError, match="niedozwolona nazwa ciasteczka"):
        Settings(data_dir=tmp_path, cookie_name="zła nazwa;")


def test_aplikacja_pisze_dziennik_i_maskuje_tokeny_w_dzienniku_dostepu(tmp_path: Path) -> None:
    dostep = logging.getLogger("uvicorn.access")
    dostep.filters = [filtr for filtr in dostep.filters if not isinstance(filtr, FiltrTokenowWAdresach)]
    korzen = logging.getLogger()
    poprzednie = list(korzen.handlers)
    ustawienia = Settings(
        data_dir=tmp_path / "dane", database_url=f"sqlite+aiosqlite:///{(tmp_path / 'home.db').as_posix()}"
    )
    try:
        with TestClient(create_app(ustawienia)) as klient:
            assert klient.get("/api/account/state").json() == {
                "registration_open": True,
                "domena_kont": "",
                "captcha_klucz": "",
                "klucze_dostepu": False,
                "zgoda_rejestracji": zgody.TRESC_REJESTRACJA,
            }
            logging.getLogger("nexus_home.test").warning("zapis do dziennika")
        assert "zapis do dziennika" in (tmp_path / "dane" / "logs" / "api.log").read_text(encoding="utf-8")
        assert any(isinstance(filtr, FiltrTokenowWAdresach) for filtr in dostep.filters)
    finally:
        for uchwyt in list(korzen.handlers):
            korzen.removeHandler(uchwyt)
            uchwyt.close()
        for uchwyt in poprzednie:
            korzen.addHandler(uchwyt)


def test_bez_dziennikow_aplikacja_nie_zaklada_plikow(tmp_path: Path) -> None:
    ustawienia = Settings(
        data_dir=tmp_path / "dane", database_url=f"sqlite+aiosqlite:///{(tmp_path / 'home.db').as_posix()}"
    )
    with TestClient(create_app(ustawienia, dzienniki=False)) as klient:
        assert klient.get("/api/account/session").json() == {"konto": None}
    assert not (tmp_path / "dane" / "logs").exists()


def test_polecenie_schemat(srodowisko: Path, capsys: pytest.CaptureFixture[str]) -> None:
    assert cli.main(["schemat", "--migruj"]) == 0
    assert "Schemat bazy Nexus Home: brak schematu → " in capsys.readouterr().out

    async def tabele() -> set[str]:
        baza = Database(get_settings().database_url)
        async with baza.engine.connect() as polaczenie:
            nazwy = await polaczenie.run_sync(lambda c: set(inspect(c).get_table_names()))
        await baza.close()
        return nazwy

    assert {"portal_users", "portal_zgody", "oidc_rodziny", "platnosci_subskrypcje"} <= asyncio.run(tabele())


def test_polecenie_wymaga_podpolecenia(srodowisko: Path) -> None:
    with pytest.raises(SystemExit):
        cli.main([])


def test_polecenia_rotacji_i_sprzatania_kluczy(srodowisko: Path, capsys: pytest.CaptureFixture[str]) -> None:
    assert cli.main(["oidc-klucze", "pokaz"]) == 0
    pierwszy = capsys.readouterr().out.split("Aktywny: ")[1].split()[0]
    assert cli.main(["oidc-klucze", "rotuj"]) == 0
    wyjscie = capsys.readouterr().out
    assert wyjscie.startswith("Nowy aktywny klucz: ") and pierwszy not in wyjscie
    assert cli.main(["oidc-klucze", "sprzataj"]) == 0
    assert capsys.readouterr().out.strip() == "Nie ma kluczy do usunięcia."
    katalog = get_settings().oidc_klucze_dir
    assert len(list(katalog.glob("*.pem"))) == 2
    for plik in katalog.glob("*.pem"):
        assert "BEGIN" not in wyjscie and plik.read_text().splitlines()[1] not in wyjscie

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
