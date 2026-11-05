"""Pomocnicze funkcje modelu (szybkie pytanie, tłumacz, kontrola kont) biorą program Claude z miejsc Code CLI.

Testy pilnują, że wiersz polecenia, model i instrukcja pochodzą z ``danaco-code-cli command``, że brak
konfiguracji miejsca zatrzymuje funkcję z komunikatem bez szczegółów systemowych i że do procesu nie
trafia klucz API.
"""

from __future__ import annotations

import json
import subprocess
import sys
from pathlib import Path

import pytest
from code_cli_atrapa import (
    JEDNOSTKA,
    MIEJSCA,
    ZMIENNE,
    argumenty_krotkiej_odpowiedzi,
    ustaw_program_claude,
    zapisz_atrape,
)
from test_konta_claude import TOKENY, zapisz_konta

from nexus import doctor, miejsce_code_cli, model_krotki
from nexus.agent import konta
from nexus.config import Settings
from nexus.kontrole import miejsca_code_cli as kontrola_miejsc
from nexus.miejsce_code_cli import BladMiejsca, PolecenieMiejsca
from nexus.tworczy import tlumaczenie

MIEJSCE = "nexus/translator"


def dane(**zmiany: object) -> dict[str, object]:
    podstawa: dict[str, object] = {
        "miejsce": MIEJSCE,
        "program": sys.executable,
        "argumenty": argumenty_krotkiej_odpowiedzi("claude-sonnet-5-5", "/miejsca/instrukcja.txt"),
        "zmienne": dict(ZMIENNE),
        "jednostka": [*JEDNOSTKA, "RuntimeMaxSec=330"],
    }
    return {**podstawa, **zmiany}


def ustawienia_bez_atrapy(tmp_path: Path, **zmiany: object) -> Settings:
    return Settings(data_dir=tmp_path / "dane", claude_profile_dir=tmp_path / "profil", **zmiany)  # type: ignore[arg-type]


# --- odczyt polecenia miejsca ---------------------------------------------------------------


def test_polecenie_miejsca_podaje_model_limit_i_wiersz() -> None:
    polecenie = miejsce_code_cli.z_danych(dane(), MIEJSCE)
    assert polecenie.model == "claude-sonnet-5-5"
    assert polecenie.limit_czasu_s == 300
    assert polecenie.wiersz("--", "pytanie")[:2] == [sys.executable, "-p"]
    assert polecenie.wiersz("--", "pytanie")[-2:] == ["--", "pytanie"]


def test_miejsce_bez_limitu_i_modelu() -> None:
    polecenie = miejsce_code_cli.z_danych(dane(argumenty=["-p"], jednostka=["User=danaco-nexus"]), MIEJSCE)
    assert polecenie.limit_czasu_s is None and polecenie.model == ""


@pytest.mark.parametrize(
    ("zmiana", "fragment"),
    [
        ({"program": "claude"}, "ścieżki programu"),
        ({"program": "/nie/ma/takiego/programu"}, "nie istnieje"),
        ({"argumenty": "-p"}, "argumenty"),
        ({"zmienne": {"A": 1}}, "zmienne"),
        ({"jednostka": ["bez-znaku-rownosci"]}, "jednostki"),
        ({"jednostka": ["User=a\nUser=b"]}, "jednostki"),
        ({"argumenty": ["-p", "--system-prompt", "tekst"]}, "--system-prompt"),
        ({"argumenty": ["-p", "--resume", "x"]}, "--resume"),
        ({"zmienne": {"INNA_ZMIENNA": "<do ustawienia>"}}, "INNA_ZMIENNA"),
    ],
)
def test_niepoprawne_polecenie_miejsca_jest_odrzucane(zmiana: dict[str, object], fragment: str) -> None:
    with pytest.raises(BladMiejsca, match=fragment):
        miejsce_code_cli.z_danych(dane(**zmiana), MIEJSCE)


def test_wynik_nie_bedacy_obiektem_jest_odrzucony() -> None:
    with pytest.raises(BladMiejsca, match="obiektem JSON"):
        miejsce_code_cli.z_danych([], MIEJSCE)


def uruchomienie(kod: int = 0, stdout: bytes = b"", stderr: bytes = b"", blad: Exception | None = None):  # type: ignore[no-untyped-def]
    def uruchom(polecenie: list[str], **_: object) -> subprocess.CompletedProcess[bytes]:
        if blad is not None:
            raise blad
        return subprocess.CompletedProcess(polecenie, kod, stdout, stderr)

    return uruchom


@pytest.mark.parametrize(
    ("uruchom", "fragment"),
    [
        (uruchomienie(blad=FileNotFoundError()), "brak polecenia"),
        (uruchomienie(blad=subprocess.TimeoutExpired("x", 20)), "przekroczony czas"),
        (uruchomienie(blad=PermissionError(13, "Brak dostępu")), "Brak dostępu"),
        (
            uruchomienie(kod=1, stderr=b"danaco-code-cli: nexus/translator: brak konfiguracji\n"),
            "kod 1.*brak konfiguracji",
        ),
        (uruchomienie(stdout=b"to nie jest json"), "poprawnym JSON"),
    ],
)
def test_brak_polecenia_miejsca_ma_przyczyne(uruchom, fragment: str) -> None:  # type: ignore[no-untyped-def]
    with pytest.raises(BladMiejsca, match=fragment):
        miejsce_code_cli.wczytaj("/usr/local/sbin/danaco-code-cli", MIEJSCE, uruchom)


@pytest.mark.parametrize("nazwa", ["tlumacz", "../nexus/translator", "Nexus/Tlumacz", "nexus/translator --x"])
def test_nazwa_miejsca_musi_miec_postac_projekt_miejsce(nazwa: str) -> None:
    with pytest.raises(BladMiejsca, match="projekt/miejsce"):
        miejsce_code_cli.wczytaj("/usr/local/sbin/danaco-code-cli", nazwa, uruchomienie())


def test_polecenie_miejsca_z_atrapy_prawdziwym_procesem(tmp_path: Path) -> None:
    atrapa = zapisz_atrape(tmp_path, jednostka=["RuntimeMaxSec=90"])
    polecenie = miejsce_code_cli.wczytaj(str(atrapa), "nexus/account-checks")
    assert polecenie.model == "claude-opus-5-5" and polecenie.limit_czasu_s == 60
    with pytest.raises(BladMiejsca, match="kod 1.*brak konfiguracji złożonej"):
        miejsce_code_cli.wczytaj(str(atrapa), "nexus/nieznane")


# --- środowisko procesu ----------------------------------------------------------------------


def test_srodowisko_ma_token_konta_katalog_nexusa_i_nie_ma_klucza_api(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    zapisz_konta(tmp_path / "profil")
    monkeypatch.setenv("ANTHROPIC_API_KEY", "klucz-testowy")
    monkeypatch.setenv("CLAUDE_CODE_USE_BEDROCK", "1")
    settings = ustawienia_bez_atrapy(tmp_path)
    polecenie = miejsce_code_cli.z_danych(dane(), MIEJSCE)
    srodowisko = miejsce_code_cli.srodowisko(settings, polecenie, tmp_path / "praca")
    assert "ANTHROPIC_API_KEY" not in srodowisko and "CLAUDE_CODE_USE_BEDROCK" not in srodowisko
    assert srodowisko["CLAUDE_CODE_OAUTH_TOKEN"] == TOKENY["account-1"]
    assert (
        srodowisko["DISABLE_AUTOUPDATER"] == "1"
        and srodowisko["CLAUDE_CODE_PROJECT_DIR_NAME"] == "nexus-miejsce"
    )
    assert srodowisko["CLAUDE_CONFIG_DIR"].startswith(str(tmp_path / "profil"))
    assert "<" not in srodowisko["CLAUDE_CONFIG_DIR"]
    assert srodowisko["TMPDIR"] == str(tmp_path / "praca") and srodowisko["HOME"] == str(tmp_path)


def test_srodowisko_dla_wskazanego_konta(tmp_path: Path) -> None:
    zapisz_konta(tmp_path / "profil")
    konto = konta.Konto("account-3", TOKENY["account-3"])
    polecenie = miejsce_code_cli.z_danych(dane(), MIEJSCE)
    srodowisko = miejsce_code_cli.srodowisko(
        ustawienia_bez_atrapy(tmp_path), polecenie, tmp_path / "praca", konto=konto
    )
    assert srodowisko["CLAUDE_CODE_OAUTH_TOKEN"] == TOKENY["account-3"]


# --- szybkie pytanie ------------------------------------------------------------------------


def test_szybkie_pytanie_bierze_wiersz_z_miejsca(tmp_path: Path) -> None:
    settings = ustawienia_bez_atrapy(tmp_path)
    wywolania: list[tuple[list[str], dict[str, str]]] = []

    def biegacz(polecenie: list[str], srodowisko: dict[str, str], katalog: Path) -> str:
        wywolania.append((polecenie, srodowisko))
        return '{"type":"result","result":"Odpowiedź."}'

    settings.code_cli = str(zapisz_atrape(tmp_path / "atrapa"))
    assert model_krotki.zapytaj(settings, "--help", tmp_path / "praca", biegacz) == "Odpowiedź."
    [(polecenie, srodowisko)] = wywolania
    assert polecenie[0] == sys.executable
    assert polecenie[-2:] == ["--", "--help"]
    assert polecenie[polecenie.index("--model") + 1] == "claude-sonnet-5-5"
    assert "--system-prompt" not in polecenie and "--system-prompt-file" in polecenie
    assert srodowisko["DANACO_PROFILE"] == "nexus/quick-question"


def test_szybkie_pytanie_bez_konfiguracji_miejsca_nie_uruchamia_modelu(tmp_path: Path) -> None:
    settings = ustawienia_bez_atrapy(tmp_path, code_cli=str(tmp_path / "nie-ma-polecenia"))

    def biegacz(*_: object) -> str:
        raise AssertionError("program Claude nie powinien wystartować")

    with pytest.raises(model_krotki.BladModelu) as blad:
        model_krotki.zapytaj(settings, "pytanie", tmp_path / "praca", biegacz)
    assert "nie-ma-polecenia" not in str(blad.value)


def test_szybkie_pytanie_uzywa_limitu_miejsca(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    settings = ustawienia_bez_atrapy(tmp_path)
    settings.code_cli = str(zapisz_atrape(tmp_path / "atrapa", jednostka=["RuntimeMaxSec=75"]))
    limity: list[int] = []
    monkeypatch.setattr(
        model_krotki,
        "_domyslny_uruchamiacz",
        lambda limit: limity.append(limit) or (lambda *_: '{"result":"ok"}'),
    )
    model_krotki.zapytaj(settings, "pytanie", tmp_path / "praca")
    assert limity == [45]


# --- tłumacz --------------------------------------------------------------------------------


def test_tlumacz_bierze_wiersz_z_miejsca_i_dokleja_schemat(tmp_path: Path) -> None:
    settings = ustawienia_bez_atrapy(tmp_path)
    settings.code_cli = str(zapisz_atrape(tmp_path / "atrapa"))
    wywolania: list[tuple[list[str], dict[str, str]]] = []

    def runner(command: list[str], env: dict[str, str], cwd: Path, wejscie: str) -> str:
        wywolania.append((command, env))
        return json.dumps({"structured_output": {"translations": ["Hello"], "source_language": "pl"}})

    assert tlumaczenie.ClaudeTranslator(settings, "en", runner=runner)(["Dzień dobry"]) == ["Hello"]
    [(polecenie, srodowisko)] = wywolania
    assert polecenie[0] == sys.executable and polecenie[-2] == "--json-schema"
    assert polecenie[polecenie.index("--model") + 1] == "claude-sonnet-5-5"
    assert srodowisko["DANACO_PROFILE"] == "nexus/translator"


def test_tlumacz_pobiera_polecenie_raz_na_dokument(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    settings = ustawienia_bez_atrapy(tmp_path)
    settings.code_cli = str(zapisz_atrape(tmp_path / "atrapa"))
    pobrania: list[str] = []
    prawdziwe = miejsce_code_cli.wczytaj
    monkeypatch.setattr(
        miejsce_code_cli,
        "wczytaj",
        lambda cli, miejsce, *a: pobrania.append(miejsce) or prawdziwe(cli, miejsce, *a),
    )
    settings.tworczy_translate_batch_chars = 12

    def runner(command: list[str], env: dict[str, str], cwd: Path, wejscie: str) -> str:
        segmenty = json.loads(wejscie.split("Segmenty (JSON):\n", 1)[1])["segments"]
        return json.dumps({"structured_output": {"translations": [s.upper() for s in segmenty]}})

    tlumacz = tlumaczenie.ClaudeTranslator(settings, "en", runner=runner)
    assert tlumacz(["Dzień dobry", "Do widzenia", "Dzień dobry"]) == [
        "DZIEŃ DOBRY",
        "DO WIDZENIA",
        "DZIEŃ DOBRY",
    ]
    assert pobrania == ["nexus/translator"]


def test_tlumacz_bez_konfiguracji_miejsca_daje_komunikat_tlumacza(tmp_path: Path) -> None:
    settings = ustawienia_bez_atrapy(tmp_path, code_cli=str(tmp_path / "nie-ma-polecenia"))

    def runner(*_: object) -> str:
        raise AssertionError("program Claude nie powinien wystartować")

    with pytest.raises(tlumaczenie.TranslationError) as blad:
        tlumaczenie.ClaudeTranslator(settings, "en", runner=runner)(["Dzień dobry"])
    assert str(blad.value) == tlumaczenie.KOMUNIKAT_AWARII


# --- kontrola kont w diagnostyce ---------------------------------------------------------------


def test_kontrola_kont_wywoluje_polecenie_miejsca_dla_kazdego_konta(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    zapisz_konta(tmp_path / "profil", ("account-1", "account-2"))
    settings = ustawienia_bez_atrapy(tmp_path)
    settings.code_cli = str(zapisz_atrape(tmp_path / "atrapa", jednostka=["RuntimeMaxSec=210"]))
    wywolania: list[tuple[list[str], float, dict[str, str]]] = []

    def udawany_run(polecenie: list[str], timeout: float, env: dict[str, str] | None = None, **_: object):  # type: ignore[no-untyped-def]
        wywolania.append((polecenie, timeout, env or {}))
        return subprocess.CompletedProcess(polecenie, 0, '{"is_error": false, "result": "OK"}', "")

    monkeypatch.setattr(doctor, "_run", udawany_run)
    wyniki = doctor.check_claude_online(settings)
    assert [w.ok for w in wyniki] == [True, True]
    assert wyniki[0].detail == "model claude-opus-5-5 odpowiada"
    assert [w[2]["CLAUDE_CODE_OAUTH_TOKEN"] for w in wywolania] == [TOKENY["account-1"], TOKENY["account-2"]]
    for polecenie, limit, _ in wywolania:
        assert polecenie[0] == sys.executable and polecenie[-2:] == ["--", "Odpowiedz jednym słowem: OK"]
        assert "--allowed-tools" not in polecenie and limit == 180


def test_kontrola_kont_bez_konfiguracji_miejsca_mowi_dlaczego(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    zapisz_konta(tmp_path / "profil", ("account-1",))
    settings = ustawienia_bez_atrapy(tmp_path, code_cli=str(tmp_path / "nie-ma-polecenia"))
    monkeypatch.setattr(
        doctor, "_run", lambda *a, **k: pytest.fail("program Claude nie powinien wystartować")
    )
    [wynik] = doctor.check_claude_online(settings)
    assert not wynik.ok and "nexus/account-checks" in wynik.detail and "niedostępna" in wynik.detail


def test_kontrola_miejsc_raportuje_kazde_miejsce(tmp_path: Path) -> None:
    settings = ustawienia_bez_atrapy(tmp_path)
    settings.code_cli = str(zapisz_atrape(tmp_path / "atrapa"))
    wyniki = kontrola_miejsc.sprawdz(settings)
    assert [w.name for w in wyniki] == [
        f"miejsce Code CLI {m}" for m in ("nexus/quick-question", "nexus/translator", "nexus/account-checks")
    ]
    assert all(w.ok for w in wyniki)
    assert set(MIEJSCA) == {w.name.rsplit(" ", 1)[1] for w in wyniki}

    settings.code_cli_miejsce_tlumacz = "nexus/nieznane"
    niepoprawne = [w for w in kontrola_miejsc.sprawdz(settings) if not w.ok]
    assert [w.name for w in niepoprawne] == ["miejsce Code CLI nexus/nieznane"]
    assert "brak konfiguracji złożonej" in niepoprawne[0].detail


def test_polecenie_miejsca_jest_niezmienne() -> None:
    polecenie = miejsce_code_cli.z_danych(dane(), MIEJSCE)
    assert isinstance(polecenie, PolecenieMiejsca)
    with pytest.raises(AttributeError):
        polecenie.program = "inny"  # type: ignore[misc]
    assert ustaw_program_claude  # pomocnik testów dostępny dla pozostałych modułów
