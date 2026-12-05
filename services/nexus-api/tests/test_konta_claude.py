# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
"""Kilka kont Claude w profilu CLI: wybór, przerwy po limicie i przejście przebiegu na inne konto."""

from __future__ import annotations

import os
import subprocess
import sys
import time
from collections.abc import Iterator
from pathlib import Path

import pytest
from product_root import product_root
from sqlalchemy import select
from test_agent import calls, events, prepare

from nexus import doctor
from nexus.agent import konta
from nexus.agent.runner import PROMPT_ZMIANY_KONTA, AgentRunner, cli_environment, read_oauth_token
from nexus.db import Message, Run

TOKENY = {f"account-{n}": f"sk-ant-oat01-{str(n) * 70}" for n in (1, 2, 3)}
ZAPISZ_TOKEN = product_root() / "deploy" / "zapisz-token.sh"


@pytest.fixture(autouse=True)
def bez_przerw() -> Iterator[None]:
    konta.wyczysc_przerwy()
    yield
    konta.wyczysc_przerwy()


def zapisz_konta(profil: Path, nazwy: tuple[str, ...] = ("account-1", "account-2", "account-3")) -> None:
    katalog = profil / konta.KATALOG_KONT
    katalog.mkdir(parents=True, exist_ok=True)
    for nazwa in nazwy:
        (katalog / nazwa).write_text(TOKENY[nazwa] + "\n", encoding="utf-8")


# --- wybór kont ---------------------------------------------------------------------------


def test_konta_w_kolejnosci_nazw_bez_pustych_i_ukrytych(tmp_path: Path) -> None:
    katalog = tmp_path / konta.KATALOG_KONT
    katalog.mkdir()
    for nazwa, tresc in (("account-10", "c"), ("account-2", "b\n"), ("account-1", " a \n"), ("puste", "")):
        (katalog / nazwa).write_text(tresc, encoding="utf-8")
    (katalog / ".account-3.nowy").write_text("x", encoding="utf-8")
    (tmp_path / konta.PLIK_TOKENU).write_text("stary", encoding="utf-8")
    assert [(k.nazwa, k.token) for k in konta.konta(tmp_path)] == [
        ("account-1", "a"),
        ("account-2", "b"),
        ("account-10", "c"),
    ]


def test_bez_katalogu_kont_zostaje_stary_token(tmp_path: Path) -> None:
    assert konta.konta(tmp_path) == []
    assert read_oauth_token(tmp_path) == ""
    (tmp_path / konta.PLIK_TOKENU).write_text("stary\n", encoding="utf-8")
    assert konta.konta(tmp_path) == [konta.Konto(konta.PLIK_TOKENU, "stary")]
    assert read_oauth_token(tmp_path) == "stary"


def test_przerwa_przesuwa_wybor_na_nastepne_konto(tmp_path: Path) -> None:
    zapisz_konta(tmp_path)
    assert konta.wybierz(tmp_path).nazwa == "account-1"
    konta.odsun(tmp_path, "account-1", konta.LIMIT)
    assert konta.wybierz(tmp_path).nazwa == "account-2"
    assert read_oauth_token(tmp_path) == TOKENY["account-2"]
    assert konta.wybierz(tmp_path, pomin={"account-2"}).nazwa == "account-3"
    assert konta.wybierz(tmp_path, pomin={"account-1", "account-2", "account-3"}) is None


def test_gdy_odpoczywaja_wszystkie_wraca_najwczesniejsze(tmp_path: Path) -> None:
    zapisz_konta(tmp_path)
    teraz = time.time()
    konta.odsun(tmp_path, "account-1", konta.LOGOWANIE)
    konta.odsun(tmp_path, "account-2", konta.LIMIT, do_chwili=teraz + 600)
    konta.odsun(tmp_path, "account-3", konta.LIMIT, do_chwili=teraz + 60)
    assert konta.wybierz(tmp_path).nazwa == "account-3"
    # Chwila odnowienia spoza rozsądnego zakresu nie wydłuża przerwy ponad domyślną.
    koniec = konta.odsun(tmp_path, "account-3", konta.LIMIT, do_chwili=teraz + 10**9)
    assert koniec <= time.time() + konta.PRZERWA_LIMIT_S


def test_rodzaj_bledu() -> None:
    assert konta.rodzaj_bledu("You've hit your session limit · resets 7:50pm (UTC)") == konta.LIMIT
    assert konta.rodzaj_bledu("Failed to authenticate. API Error: 401") == konta.LOGOWANIE
    assert konta.rodzaj_bledu("TypeError: nieoczekiwany błąd") is None


def test_srodowisko_cli_z_tokenem_wskazanego_konta(tmp_path: Path) -> None:
    from nexus.config import Settings

    zapisz_konta(tmp_path / "profil")
    settings = Settings(data_dir=tmp_path / "dane", claude_profile_dir=tmp_path / "profil")
    assert cli_environment(settings, tmp_path)["CLAUDE_CODE_OAUTH_TOKEN"] == TOKENY["account-1"]
    drugie = konta.Konto("account-2", TOKENY["account-2"])
    assert cli_environment(settings, tmp_path, konto=drugie)["CLAUDE_CODE_OAUTH_TOKEN"] == TOKENY["account-2"]


# --- przebieg agenta ----------------------------------------------------------------------


async def test_przebieg_po_limicie_przechodzi_na_kolejne_konto(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    settings, database, conversation_id, run_id, _file_id, log = await prepare(tmp_path, monkeypatch, "limit")
    zapisz_konta(settings.claude_profile_dir)
    monkeypatch.setenv("FAKE_CLAUDE_LIMIT_TOKENY", TOKENY["account-1"])
    await AgentRunner(settings, database).execute(run_id)

    async with database.session() as session:
        run = await session.get(Run, run_id)
        odpowiedzi = (
            await session.scalars(
                select(Message).where(Message.run_id == run_id, Message.role == "assistant")
            )
        ).all()
    assert run is not None and run.status == "done", run.error if run else None
    wywolania = calls(log)
    assert [w["token"] for w in wywolania] == [TOKENY["account-1"], TOKENY["account-2"]]
    # Druga próba wznawia sesję pierwszej i dostaje polecenie jeszcze raz.
    sesja = wywolania[0]["args"][wywolania[0]["args"].index("--session-id") + 1]
    assert wywolania[1]["args"][wywolania[1]["args"].index("--resume") + 1] == sesja
    assert wywolania[1]["prompt"].startswith(PROMPT_ZMIANY_KONTA)
    assert wywolania[1]["prompt"].endswith(wywolania[0]["prompt"])
    # Komunikat CLI o limicie nie trafia do rozmowy.
    teksty = " ".join(str(m.content) for m in odpowiedzi)
    assert "limit" not in teksty and "Gotowe" in teksty
    assert (await events(database, run_id))[-1].type == "run.completed"

    # Konto z limitem odpoczywa: następne zadanie zaczyna od razu na drugim.
    from test_agent import add_run

    drugi = await add_run(database, conversation_id, "Jeszcze raz")
    await AgentRunner(settings, database).execute(drugi)
    assert calls(log)[-1]["token"] == TOKENY["account-2"]
    assert len(calls(log)) == 3


async def test_blad_logowania_tez_zmienia_konto(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    settings, database, _conversation_id, run_id, _file_id, log = await prepare(
        tmp_path, monkeypatch, "limit"
    )
    zapisz_konta(settings.claude_profile_dir)
    monkeypatch.setenv("FAKE_CLAUDE_ZLE_TOKENY", TOKENY["account-1"])
    monkeypatch.setenv("FAKE_CLAUDE_LIMIT_TOKENY", TOKENY["account-2"])
    await AgentRunner(settings, database).execute(run_id)
    async with database.session() as session:
        run = await session.get(Run, run_id)
    assert run is not None and run.status == "done"
    assert [w["token"] for w in calls(log)] == [TOKENY[n] for n in ("account-1", "account-2", "account-3")]


async def test_gdy_wszystkie_konta_wyczerpane_przebieg_konczy_sie_bledem(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    settings, database, _conversation_id, run_id, _file_id, log = await prepare(
        tmp_path, monkeypatch, "limit"
    )
    zapisz_konta(settings.claude_profile_dir)
    monkeypatch.setenv("FAKE_CLAUDE_LIMIT_TOKENY", ",".join(TOKENY.values()))
    await AgentRunner(settings, database).execute(run_id)
    async with database.session() as session:
        run = await session.get(Run, run_id)
    assert run is not None and run.status == "failed"
    # Użytkownik nie dowiaduje się o kontach silnika ani ich limitach.
    assert "przeciążona" in run.error and "limit" not in run.error
    assert len(calls(log)) == 3


async def test_jedno_konto_bez_katalogu_nie_ponawia(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    settings, database, _conversation_id, run_id, _file_id, log = await prepare(
        tmp_path, monkeypatch, "limit"
    )
    monkeypatch.setenv("FAKE_CLAUDE_LIMIT_TOKENY", "token-testowy")
    await AgentRunner(settings, database).execute(run_id)
    async with database.session() as session:
        run = await session.get(Run, run_id)
    assert run is not None and run.status == "failed"
    assert [w["token"] for w in calls(log)] == ["token-testowy"]


# --- doctor ---------------------------------------------------------------------------------


def test_doctor_sprawdza_kazde_konto(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    from nexus.config import Settings

    zapisz_konta(tmp_path / "profil")
    (tmp_path / "profil" / konta.KATALOG_KONT / "account-4").write_text("zly-token", encoding="utf-8")
    settings = Settings(
        data_dir=tmp_path / "dane", claude_profile_dir=tmp_path / "profil", claude_bin=sys.executable
    )

    def udawany_run(polecenie: list[str], timeout: float, env: dict[str, str] | None = None, **_: object):
        token = (env or {}).get("CLAUDE_CODE_OAUTH_TOKEN", "")
        if token == TOKENY["account-2"]:
            wyjscie = '{"is_error": true, "result": "You\'ve hit your session limit"}'
        elif token == "zly-token":
            wyjscie = '{"is_error": true, "result": "Failed to authenticate"}'
        else:
            wyjscie = '{"is_error": false, "result": "OK"}'
        return subprocess.CompletedProcess(polecenie, 0, wyjscie, "")

    monkeypatch.setattr(doctor, "_run", udawany_run)
    tokeny = {c.name: c.ok for c in doctor.check_claude_cli(settings)}
    assert tokeny == {
        "claude cli": True,
        "token account-1": True,
        "token account-2": True,
        "token account-3": True,
        "token account-4": False,
    }
    # Kontrola online idzie przez profil launchera z tokenem z bramy API: jedna kontrola, bez tokenu w env.
    assert [(c.name, c.ok) for c in doctor.check_claude_online(settings)] == [("claude online", True)]


# --- zapisz-token.sh ----------------------------------------------------------------------


@pytest.mark.skipif(sys.platform == "win32", reason="skrypt bash")
@pytest.mark.parametrize("konto", ["account-2", ""])
def test_zapisz_token_do_konta(tmp_path: Path, konto: str) -> None:
    profil = tmp_path / "profil"
    env = {
        **os.environ,
        "NEXUS_USLUGA_UZYTKOWNIK": subprocess.run(
            ["id", "-un"], capture_output=True, text=True
        ).stdout.strip(),
        "NEXUS_CLAUDE_PROFILE_DIR": str(profil),
    }
    wynik = subprocess.run(
        ["bash", str(ZAPISZ_TOKEN), *(["--konto", konto] if konto else [])],
        input=TOKENY["account-2"][:40] + "\n" + TOKENY["account-2"][40:] + "\n\n",
        capture_output=True,
        text=True,
        env=env,
        check=True,
    )
    cel = profil / konta.KATALOG_KONT / konto if konto else profil / konta.PLIK_TOKENU
    assert cel.read_text(encoding="utf-8").strip() == TOKENY["account-2"]
    assert oct(cel.stat().st_mode & 0o777) == "0o600"
    assert TOKENY["account-2"] not in wynik.stdout + wynik.stderr
    assert sorted(p.name for p in cel.parent.iterdir()) == [cel.name]


def test_zapisz_token_odrzuca_zla_nazwe_konta(tmp_path: Path) -> None:
    env = {
        **os.environ,
        "NEXUS_USLUGA_UZYTKOWNIK": subprocess.run(
            ["id", "-un"], capture_output=True, text=True
        ).stdout.strip(),
        "NEXUS_CLAUDE_PROFILE_DIR": str(tmp_path),
    }
    wynik = subprocess.run(
        ["bash", str(ZAPISZ_TOKEN), "--konto", "../zle"], input="", capture_output=True, text=True, env=env
    )
    assert wynik.returncode == 1 and not any(tmp_path.iterdir())


def test_rozpoznanie_bledu_konta_nie_reaguje_na_zwykly_adres_logowania() -> None:
    assert konta.rodzaj_bledu("Formularz jest pod adresem https://sklep.example.com/login") is None
    assert konta.rodzaj_bledu("Invalid API key · Please run /login") == konta.LOGOWANIE
    assert konta.rodzaj_bledu_zdarzenia("rate_limit") == konta.LIMIT
    assert konta.rodzaj_bledu_zdarzenia("authentication_failed") == konta.LOGOWANIE
    assert konta.rodzaj_bledu_zdarzenia("server_error") is None
    assert konta.rodzaj_bledu_zdarzenia(None) is None


async def test_przebieg_rozpoznaje_limit_po_polu_bledu_cli(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    # Komunikat bez żadnej frazy z LIMIT_PATTERNS: o przejściu na inne konto decyduje pole ``error``.
    settings, database, _rozmowa, run_id, _file_id, log = await prepare(tmp_path, monkeypatch, "limit")
    zapisz_konta(settings.claude_profile_dir)
    monkeypatch.setenv("FAKE_CLAUDE_LIMIT_TOKENY", TOKENY["account-1"])
    monkeypatch.setenv("FAKE_CLAUDE_KOMUNIKAT_LIMITU", "Request rejected · try again later")
    await AgentRunner(settings, database).execute(run_id)
    async with database.session() as session:
        run = await session.get(Run, run_id)
    assert run is not None and run.status == "done", run.error if run else None
    assert [w["token"] for w in calls(log)] == [TOKENY["account-1"], TOKENY["account-2"]]
