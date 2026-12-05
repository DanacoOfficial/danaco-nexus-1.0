# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/test_checks.py
# Responsibility:   Implements test_checks.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Rejestr kontroli diagnostyki w modułach ``nexus.checks``, tryb cykliczny i pętle produkcyjne."""

from __future__ import annotations

import sys
from pathlib import Path

import pytest

from nexus import checks as kontrole
from nexus import doctor
from nexus.config import Settings

ATRAPA = '''
from nexus.checks import CIEZKA, LEKKA, Check, kontrola


@kontrola(LEKKA)
def check_atrapa_lekka(settings):
    return Check("atrapa lekka", True, "z modułu")


@kontrola(CIEZKA, kolejnosc=15)
async def check_atrapa_ciezka(settings):
    return [Check("atrapa ciężka", True, "współprogram z modułu")]


def pomocnik_bez_znacznika(settings):
    raise AssertionError("funkcja bez dekoratora nie jest kontrolą")
'''


@pytest.fixture
def pakiet_z_atrapa(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    """Katalog tymczasowy dołożony do ``nexus.checks.__path__`` — moduły bez zmian w drzewie źródeł."""
    katalog = tmp_path / "kontrole_proba"
    katalog.mkdir()
    monkeypatch.setattr(kontrole, "__path__", [*kontrole.__path__, str(katalog)])
    yield katalog
    for nazwa in [nazwa for nazwa in sys.modules if nazwa.startswith("nexus.checks.proba_")]:
        del sys.modules[nazwa]


def _ustawienia(tmp_path: Path) -> Settings:
    return Settings(database_url="sqlite+aiosqlite:///:memory:", data_dir=tmp_path / "dane" / "app")


def _bez_ciezkich(monkeypatch: pytest.MonkeyPatch) -> dict[str, int]:
    """Kontrole ciężkie i online zastąpione licznikami wywołań (diagnostyka bez programów)."""
    wywolania: dict[str, int] = {}

    def atrapa(nazwa: str):
        def funkcja(*_args, **_kwargs) -> doctor.Check:
            wywolania[nazwa] = wywolania.get(nazwa, 0) + 1
            return doctor.Check(nazwa, True, "atrapa")

        return funkcja

    for nazwa in (
        "check_realesrgan",
        "check_whisper",
        "check_google_speech",
        "check_claude_cli",
        "check_mcp_server",
        "check_claude_online",
        "check_tika_app",
    ):
        monkeypatch.setattr(doctor, nazwa, atrapa(nazwa))
    # Kontrola „izolacja narzędzi” uruchamia bwrap; w testach podstawiona.
    from nexus.agent import sandbox as piaskownica

    monkeypatch.setattr(piaskownica, "dostepna", lambda: True)
    # Usługi na pętli zwrotnej serwera (Qdrant, chmura, Valkey, LanguageTool) bez zapytań.
    monkeypatch.setattr(doctor, "check_qdrant", lambda settings: doctor.Check("qdrant", True, "atrapa"))
    monkeypatch.setattr(doctor, "check_chmura", lambda settings: doctor.Check("chmura", True, "atrapa"))
    monkeypatch.setattr(doctor, "check_redis", lambda settings: doctor.Check("redis", True, "atrapa"))
    monkeypatch.setattr(doctor, "check_http", lambda nazwa, url: doctor.Check(nazwa, True, "atrapa"))
    return wywolania


def test_kontrole_odkrywane_z_modulow(
    pakiet_z_atrapa: Path, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    """Nowa kontrola to nowy plik w ``nexus/checks`` — bez zmiany ``doctor.py``.

    Kontrole kilkunastu zadań zmieniałyby inaczej tę samą listę kroków w jednym pliku.
    """
    (pakiet_z_atrapa / "proba_atrapa.py").write_text(ATRAPA, encoding="utf-8")
    _bez_ciezkich(monkeypatch)

    znalezione, bledy = kontrole.odkryj()
    nazwy = {pozycja.funkcja.__name__: pozycja for pozycja in znalezione}
    assert bledy == []
    assert {"check_atrapa_lekka", "check_atrapa_ciezka"} <= set(nazwy)
    assert "pomocnik_bez_znacznika" not in nazwy
    assert nazwy["check_atrapa_lekka"].rodzaj == kontrole.LEKKA
    assert nazwy["check_atrapa_ciezka"].kolejnosc == 15
    # Przeniesione kontrole są w rejestrze, z miejscem na liście sprzed przeniesienia.
    assert nazwy["check_kopia_zapasowa"].zrodlo == "nexus.checks.backup"
    assert "check_licencje_narzedzi" not in nazwy

    wyniki = [wynik.name for wynik in doctor.run_checks(_ustawienia(tmp_path))]
    assert "atrapa lekka" in wyniki
    # Kolejność 15 stawia kontrolę między bazą danych (10) a kolejką zadań (20); współprogram
    # z modułu wykonuje się jak zwykła funkcja.
    assert wyniki.index("baza danych") < wyniki.index("atrapa ciężka") < wyniki.index("kolejka zadań")
    # Bez podanej kolejności kontrola idzie na koniec, po kontrolach wbudowanych.
    assert wyniki.index("atrapa lekka") > wyniki.index("check_mcp_server")


def test_blad_modulu_kontroli_nie_przerywa_diagnostyki(
    pakiet_z_atrapa: Path, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    """Moduł, który rzuca przy imporcie, wychodzi jako „kontrola przerwana” — reszta się wykonuje."""
    zepsuty = "raise RuntimeError('zepsuty moduł')\n"
    (pakiet_z_atrapa / "proba_zepsuty.py").write_text(zepsuty, encoding="utf-8")
    (pakiet_z_atrapa / "proba_atrapa.py").write_text(ATRAPA, encoding="utf-8")
    _bez_ciezkich(monkeypatch)

    wyniki = doctor.run_checks(_ustawienia(tmp_path))

    przerwane = [wynik for wynik in wyniki if wynik.name == "kontrola przerwana"]
    assert len(przerwane) == 1 and "proba_zepsuty" in przerwane[0].detail
    assert not przerwane[0].ok
    nazwy = [wynik.name for wynik in wyniki]
    assert "atrapa lekka" in nazwy and "kopia zapasowa" in nazwy and "baza danych" in nazwy


def test_kolejnosc_kontroli_bez_zmian(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    """Przeniesienie kontroli do modułów nie zmienia listy, którą widzi operator.

    Porównanie list przed i po zmianie na przedsionku jest kryterium odbioru — błąd
    odkrywania mógłby po cichu ukryć kontrolę.
    """
    _bez_ciezkich(monkeypatch)
    nazwy = [wynik.name for wynik in doctor.run_checks(_ustawienia(tmp_path))]
    oczekiwane = [
        "baza danych",
        "kolejka zadań",
        "katalog danych",
        "ścieżki etapu",
        "limit czasu zadania",
        "pliki konfiguracji",
        "czcionka PDF",
        "programy narzędzi",
        "programy serwera",
        "miejsce na dysku",
        "kopia zapasowa",
        "poczta portalu",
        "korespondencja",
        "check_realesrgan",
        "qdrant",
        "languagetool",
        "redis",
        "check_whisper",
        "check_google_speech",
        "chmura",
        "check_claude_cli",
        "check_mcp_server",
    ]
    assert [nazwa for nazwa in nazwy if nazwa in oczekiwane] == oczekiwane
    assert "check_claude_online" not in nazwy


def test_doctor_cykliczny_tylko_lekkie(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    """Kontrola z timera nie uruchamia programów ani modelu; żadna diagnostyka nie zmienia schematu.

    Chodzi co kilkanaście minut na produkcji: ma trwać sekundy i nie pytać kont silnika.
    Schemat zmienia wyłącznie migracja, więc ``doctor`` go tylko odczytuje.
    """
    wywolania = _bez_ciezkich(monkeypatch)
    uzgodnienia: list[str] = []

    async def create_schema(self) -> None:
        uzgodnienia.append("create_schema")

    monkeypatch.setattr(doctor.Database, "create_schema", create_schema)

    wyniki = doctor.run_checks(_ustawienia(tmp_path), cykliczny=True)

    assert wywolania == {}, f"tryb cykliczny wywołał kontrole ciężkie: {wywolania}"
    assert uzgodnienia == []
    nazwy = [wynik.name for wynik in wyniki]
    assert "baza danych" in nazwy and "kopia zapasowa" in nazwy
    assert "licencje narzędzi" not in nazwy
    baza = next(wynik for wynik in wyniki if wynik.name == "baza danych")
    assert baza.ok, baza.detail

    # Zwykła diagnostyka wykonuje kontrole ciężkie, ale schematu nie zakłada; zapytanie do modelu
    # dopiero z ``online``.
    doctor.run_checks(_ustawienia(tmp_path))
    assert uzgodnienia == []
    assert "check_mcp_server" in wywolania and "check_claude_online" not in wywolania
    doctor.run_checks(_ustawienia(tmp_path), online=True)
    assert wywolania.get("check_claude_online") == 1


def test_doctor_cykliczny_w_wierszu_polecen(monkeypatch: pytest.MonkeyPatch) -> None:
    """``nexus-cli doctor --cykliczny``: kod wyjścia 1 przy błędzie (na nim opiera się OnFailure)."""
    from nexus import cli

    przekazane: dict[str, bool] = {}

    def run_checks(settings, online=False, cykliczny=False):
        przekazane.update(online=online, cykliczny=cykliczny)
        return [doctor.Check("baza danych", False, "brak połączenia")]

    monkeypatch.setattr(cli, "run_checks", run_checks)
    assert cli.main(["doctor", "--cykliczny"]) == 1
    assert przekazane == {"online": False, "cykliczny": True}
    with pytest.raises(SystemExit):
        cli.main(["doctor", "--cykliczny", "--online"])


def test_petle_produkcyjne_domyslnie_wylaczone(monkeypatch: pytest.MonkeyPatch) -> None:
    """Pętla zmieniająca wspólne dane działa tylko przy DANACO_NEXUS_1_LOOPS_PRODUCTION=1 (produkcja.env).

    Przedsionek dzieli z produkcją bazę: bez przełącznika ta sama praca szłaby z dwóch
    procesów roboczych, na dwóch wersjach kodu.
    """
    from nexus import worker

    async def krok(settings, database) -> None:
        return None

    petla = worker.PetlaProdukcyjna("próba", 60, krok)
    monkeypatch.setattr(worker, "PETLE_PRODUKCYJNE", (petla,))

    monkeypatch.delenv("DANACO_NEXUS_1_LOOPS_PRODUCTION", raising=False)
    assert Settings().petle_produkcyjne is False
    assert worker.petle_produkcyjne(Settings()) == ()

    monkeypatch.setenv("DANACO_NEXUS_1_LOOPS_PRODUCTION", "0")
    assert worker.petle_produkcyjne(Settings()) == ()

    monkeypatch.setenv("DANACO_NEXUS_1_LOOPS_PRODUCTION", "1")
    assert worker.petle_produkcyjne(Settings()) == (petla,)


def test_chmura_wylaczona_to_ostrzezenie_a_nie_blad(monkeypatch: pytest.MonkeyPatch) -> None:
    """Puste DANACO_NEXUS_1_CLOUD_URL (przedsionek: chmura jest jedna, produkcyjna) — ostrzeżenie z nazwą
    ustawienia.

    Dotąd kontrola pytała o ``/status.php`` pod adres bez schematu i zgłaszała błąd
    „: UnsupportedProtocol”, z którego nie dało się wyczytać przyczyny.
    """
    monkeypatch.setenv("DANACO_NEXUS_1_CLOUD_URL", "")
    wynik = doctor.check_chmura(Settings())
    assert wynik.ok and wynik.ostrzezenie
    assert "DANACO_NEXUS_1_CLOUD_URL" in wynik.detail

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
