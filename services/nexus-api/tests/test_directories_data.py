# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/test_directories_data.py
# Responsibility:   Implements test_directories_data.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Katalogi danych kont i katalogi robocze jako ustawienia (przeprowadzka na serwerze).

Stary serwer czyta i pisze dane klientów pod dotychczasowymi ścieżkami, więc wartości
domyślne muszą dawać dokładnie te same katalogi co przed podziałem. Nowy układ (dane kont
w ``uzytkownicy/``, katalogi robocze w ``dane/``) włączają dopiero zmienne
``DANACO_NEXUS_1_USERS_DIR``, ``DANACO_NEXUS_1_WORK_DIR``, ``DANACO_NEXUS_1_CACHE_DIR`` i
``DANACO_NEXUS_1_DOWNLOAD_DIR``.
"""

from __future__ import annotations

import stat
import uuid
from pathlib import Path

import pytest
from test_agent import calls, prepare

from nexus.agent.runner import AgentRunner
from nexus.agent.spaces import project_dir
from nexus.cloud_accounts import KontoChmury, _zapisz_haslo, konto_chmury, uid_konta, usun_haslo
from nexus.config import Settings
from nexus.creative.pages import site_store
from nexus.db import ADMIN_OWNER, Run
from nexus.deletion_accounts import _usun_poczte
from nexus.mail import MailConfig, config_path, load_accounts, save_accounts

NOWE_ZMIENNE = (
    "DANACO_NEXUS_1_USERS_DIR",
    "DANACO_NEXUS_1_WORK_DIR",
    "DANACO_NEXUS_1_CACHE_DIR",
    "DANACO_NEXUS_1_DOWNLOAD_DIR",
)


def ustawienia_starego_serwera(tmp_path: Path) -> Settings:
    """Jak na starym serwerze: klucze poczty i chmury leżą w samym katalogu danych."""
    dane = tmp_path / "dane" / "app"
    return Settings(
        data_dir=dane, poczta_config_file=dane / "poczta.json", chmura_token_file=dane / "chmura-token"
    )


def test_domyslnie_katalogi_jak_przed_podzialem(tmp_path: Path) -> None:
    ustawienia = ustawienia_starego_serwera(tmp_path)
    dane = ustawienia.data_dir
    konto = uuid.uuid4()

    assert ustawienia.files_dir == dane / "files"
    assert ustawienia.kod_dir == dane / "kod"
    assert project_dir(ustawienia, "sklep") == dane / "kod" / "sklep"
    assert ustawienia.strony_dir == site_store(ustawienia).root == dane / "strony"
    assert ustawienia.work_dir == dane / "work"
    assert ustawienia.agent_dir == dane / "agent"
    assert ustawienia.cache_dir == dane / "cache"
    assert ustawienia.downloads_dir == dane / "pobieranie"
    assert config_path(ustawienia, ADMIN_OWNER) == dane / "poczta.json"
    assert config_path(ustawienia, konto) == dane / "poczta" / f"{konto}.json"
    assert ustawienia.chmura_konta_dir == dane / "chmura-konta"

    # Wzór pliku poczty podaje ścieżkę względną — liczoną od katalogu danych, jak dotąd.
    wzgledna = Settings(data_dir=dane)
    assert config_path(wzgledna, ADMIN_OWNER) == dane / "poczta.json"
    assert config_path(wzgledna, konto) == dane / "poczta" / f"{konto}.json"


def test_bez_katalogu_kont_konta_poczty_i_chmury_zostaja_przy_kluczach(tmp_path: Path) -> None:
    """Przedsionek starego serwera ma własny ``data_dir``, a klucze poczty i chmury może brać z produkcji.

    Skrzynki i hasła kont chmury klientów mają wtedy zostać tam, gdzie były — obok plików
    z kluczami — a nie przejść po cichu do katalogu danych przedsionka.
    """
    klucze = tmp_path / "produkcja" / "app"
    ustawienia = Settings(
        data_dir=tmp_path / "przedsionek" / "app",
        poczta_config_file=klucze / "poczta.json",
        chmura_token_file=klucze / "chmura-token",
    )
    konto = uuid.uuid4()

    assert config_path(ustawienia, konto) == klucze / "poczta" / f"{konto}.json"
    _zapisz_haslo(ustawienia, uid_konta(konto), "haslo-konta")
    assert (klucze / "chmura-konta" / uid_konta(konto)).is_file()
    assert not (tmp_path / "przedsionek").exists()


def test_wartosci_serwera_ze_zmiennych_srodowiska(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    produkcja = tmp_path / "aplikacja" / "produkcja"
    uzytkownicy, dane = produkcja / "uzytkownicy", produkcja / "dane"
    konfiguracja = produkcja / "konfiguracja"
    monkeypatch.setenv("DANACO_NEXUS_1_USERS_DIR", str(uzytkownicy))
    monkeypatch.setenv("DANACO_NEXUS_1_WORK_DIR", str(dane / "praca"))
    monkeypatch.setenv("DANACO_NEXUS_1_CACHE_DIR", str(dane / "cache"))
    monkeypatch.setenv("DANACO_NEXUS_1_DOWNLOAD_DIR", str(dane / "pobieranie"))
    # Katalog danych celowo gdzie indziej: układ mają wyznaczać same nowe zmienne.
    ustawienia = Settings(
        data_dir=tmp_path / "gdzie-indziej",
        poczta_config_file=konfiguracja / "poczta.json",
        chmura_token_file=konfiguracja / "chmura-token",
    )
    konto = uuid.uuid4()

    assert ustawienia.files_dir == uzytkownicy / "pliki"
    assert ustawienia.kod_dir == uzytkownicy / "kod"
    assert site_store(ustawienia).root == uzytkownicy / "strony"
    assert ustawienia.work_dir == dane / "praca" / "work"
    assert ustawienia.agent_dir == dane / "praca" / "agent"
    assert ustawienia.cache_dir == dane / "cache"
    assert ustawienia.downloads_dir == dane / "pobieranie"
    # Plik właściciela to klucz instalacji i zostaje w konfiguracji; skrzynki klientów to dane kont.
    assert config_path(ustawienia, ADMIN_OWNER) == konfiguracja / "poczta.json"
    assert config_path(ustawienia, konto) == uzytkownicy / "poczta-konta" / f"{konto}.json"
    assert ustawienia.chmura_konta_dir == uzytkownicy / "chmura-konta"


def test_pusta_zmienna_to_uklad_jak_dotad(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    """``NEXUS_…_DIR=`` w pliku etapu nie może zamienić katalogu na katalog bieżący procesu."""
    for nazwa in NOWE_ZMIENNE:
        monkeypatch.setenv(nazwa, "")
    ustawienia = ustawienia_starego_serwera(tmp_path)
    dane = ustawienia.data_dir

    assert ustawienia.uzytkownicy_dir is None and ustawienia.praca_dir is None
    assert ustawienia.nexus_cache_dir is None and ustawienia.pobieranie_dir is None
    assert ustawienia.files_dir == dane / "files"
    assert ustawienia.work_dir == dane / "work"
    assert ustawienia.cache_dir == dane / "cache"
    assert ustawienia.downloads_dir == dane / "pobieranie"


def test_pamiec_podreczna_czyta_dokladnie_nexus_cache_dir(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    """Pole nazywa się inaczej niż właściwość ``cache_dir``, ale zmienna to dokładnie
    DANACO_NEXUS_1_CACHE_DIR."""
    dane = tmp_path / "dane"
    monkeypatch.setenv("DANACO_NEXUS_1_NEXUS_CACHE_DIR", str(tmp_path / "podwojny-przedrostek"))
    assert Settings(data_dir=dane).cache_dir == dane / "cache"

    monkeypatch.setenv("DANACO_NEXUS_1_CACHE_DIR", str(tmp_path / "cache"))
    assert Settings(data_dir=dane).cache_dir == tmp_path / "cache"
    # Podany wprost w kodzie wygrywa ze środowiskiem, jak każde inne ustawienie.
    assert Settings(data_dir=dane, nexus_cache_dir=tmp_path / "wprost").cache_dir == tmp_path / "wprost"


def test_skrzynki_klientow_leza_w_katalogu_kont(tmp_path: Path) -> None:
    """Hasła skrzynek klientów to dane kont: ``uzytkownicy/poczta-konta``, nie konfiguracja instalacji."""
    konfiguracja, uzytkownicy = tmp_path / "konfiguracja", tmp_path / "uzytkownicy"
    ustawienia = Settings(
        data_dir=tmp_path / "dane",
        poczta_config_file=konfiguracja / "poczta.json",
        uzytkownicy_dir=uzytkownicy,
    )
    konto = uuid.uuid4()
    skrzynka = MailConfig(login="klient@example.com", password="haslo-skrzynki", address="klient@example.com")

    save_accounts(ustawienia, [skrzynka], owner=konto)

    plik = uzytkownicy / "poczta-konta" / f"{konto}.json"
    assert plik.is_file() and stat.S_IMODE(plik.stat().st_mode) == 0o600
    assert not konfiguracja.exists() and not (tmp_path / "dane").exists()
    assert [wpis.address for wpis in load_accounts(ustawienia, konto)] == ["klient@example.com"]
    # Usunięcie konta sprząta skrzynkę z nowego miejsca.
    _usun_poczte(ustawienia, konto)
    assert not plik.exists()


def test_hasla_kont_chmury_leza_w_katalogu_kont(tmp_path: Path) -> None:
    """Hasło konta Nextcloud klienta: ``uzytkownicy/chmura-konta``, nie obok tokenu konta technicznego."""
    token = tmp_path / "konfiguracja" / "chmura-token"
    token.parent.mkdir()
    token.write_text("token-techniczny\n", encoding="utf-8")
    uzytkownicy = tmp_path / "uzytkownicy"
    ustawienia = Settings(data_dir=tmp_path / "dane", chmura_token_file=token, uzytkownicy_dir=uzytkownicy)
    klient = uuid.uuid4()
    uid = uid_konta(klient)

    _zapisz_haslo(ustawienia, uid, "haslo-konta")

    plik = uzytkownicy / "chmura-konta" / uid
    assert plik.is_file() and plik.stat().st_mode & 0o077 == 0
    assert not (token.parent / "chmura-konta").exists()
    assert konto_chmury(ustawienia, klient) == KontoChmury(uid, "haslo-konta")
    usun_haslo(ustawienia, uid)
    assert not plik.exists() and konto_chmury(ustawienia, klient) is None


def test_strony_i_projekty_klientow_w_katalogu_kont(tmp_path: Path) -> None:
    uzytkownicy = tmp_path / "uzytkownicy"
    ustawienia = Settings(data_dir=tmp_path / "dane", uzytkownicy_dir=uzytkownicy)

    site_store(ustawienia, uuid.uuid4()).create("sklep", "Sklep")

    assert (uzytkownicy / "strony" / "sklep").is_dir()
    assert project_dir(ustawienia, "sklep") == uzytkownicy / "kod" / "sklep"
    assert not (tmp_path / "dane").exists()


@pytest.mark.parametrize("praca", [None, "praca"], ids=["domyslnie-data-dir", "katalog-pracy"])
async def test_agent_bez_przestrzeni_pracuje_w_katalogu_agenta(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, praca: str | None
) -> None:
    """Katalog bieżący CLI w rozmowie bez przestrzeni projektu i katalog roboczy zadania.

    Dotąd ``<data_dir>/agent`` i ``<data_dir>/work``; z katalogiem pracy — ``<praca>/agent``
    i ``<praca>/work``, a w katalogu danych nic z tego nie powstaje.
    """
    settings, database, _conversation_id, run_id, _file_id, log = await prepare(tmp_path, monkeypatch, "text")
    if praca:
        settings.praca_dir = tmp_path / praca
    baza = tmp_path / praca if praca else settings.data_dir

    await AgentRunner(settings, database).execute(run_id)

    async with database.session() as session:
        run = await session.get(Run, run_id)
    assert run is not None and run.status == "done", run.error if run else ""
    (invocation,) = calls(log)
    assert Path(invocation["cwd"]).resolve() == (baza / "agent").resolve()
    assert (baza / "work").is_dir()
    if praca:
        assert not (settings.data_dir / "agent").exists() and not (settings.data_dir / "work").exists()

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
