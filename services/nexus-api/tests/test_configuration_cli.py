# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/test_configuration_cli.py
# Responsibility:   Implements test_configuration_cli.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Konfiguracja Claude Code CLI agenta (plan naprawczy, część G): flagi, plik ``--settings``,
instrukcja z granicą cache, zasady serwera, polecenia „/”, izolacja kont, przerwanie i konto rozmowy.

Przebiegi idą przez atrapę CLI (``tests/fake_claude.py``), która zapisuje argumenty, środowisko
i treść plików z flag runnera; próby na prawdziwym CLI opisuje ``tools/nexus/agent-config/README.md``.
"""

from __future__ import annotations

import asyncio
import json
import uuid
from pathlib import Path

import pytest
from product_root import product_root
from sqlalchemy import select, update
from test_agent import add_run, calls, events, prepare

from nexus.agent import accounts as konta
from nexus.agent import commands as polecenia
from nexus.agent import runner
from nexus.agent.runner import (
    ZNACZNIK_GRANICY,
    AgentRunner,
    RunOptions,
    build_command,
    cli_environment,
    effort_przebiegu,
    instrukcja_przebiegu,
)
from nexus.config import Settings
from nexus.db import ADMIN_OWNER, Conversation, Message, Run

KONFIGURACJA = product_root() / "tools" / "nexus" / "agent-config"


def _opcja(polecenie: list[str], nazwa: str) -> str:
    return polecenie[polecenie.index(nazwa) + 1]


# --- flagi i plik --settings ---------------------------------------------------------------


@pytest.mark.parametrize("tryb", ["chat", "research", "strona", "code"])
def test_polecenie_cli_ma_wszystkie_flagi_ustalen(tmp_path: Path, tryb: str) -> None:
    """G1, G2, G4, G13, G14, G15: każdy tryb dostaje te same wiążące flagi i pliki."""
    opcje = RunOptions(mode=tryb, workspace=tmp_path / "projekt" if tryb == "code" else None)
    # Zasady serwera z pliku próbnego: bez nich (runner CI) nie powstaje dopisek dla podagentów.
    zasady = tmp_path / "nexus.md"
    zasady.write_text("## Zasady serwera\n- ZASADA-PROBNA\n", encoding="utf-8")
    settings = Settings(claude_zasady_serwera=zasady)
    polecenie = build_command(settings, tmp_path / "mcp.json", "abc", False, options=opcje)
    assert _opcja(polecenie, "--system-prompt-snapshot") == "off"
    assert _opcja(polecenie, "--setting-sources") == ""
    assert "--strict-mcp-config" in polecenie and "--include-hook-events" in polecenie
    assert _opcja(polecenie, "--permission-mode") == ("acceptEdits" if tryb == "code" else "dontAsk")
    assert _opcja(polecenie, "--permission-prompts") == "none"
    assert (
        _opcja(polecenie, "--effort")
        == {"chat": "high", "research": "xhigh", "strona": "high", "code": "xhigh"}[tryb]
    )
    assert int(_opcja(polecenie, "--max-turns")) > 0
    assert "--add-dir" not in polecenie and "--system-prompt" not in polecenie
    # Polecenia „/” filtruje runner, skille zostają dostępne.
    assert "--disable-slash-commands" not in polecenie
    for flaga in ("--system-prompt-file", "--settings", "--agents", "--append-subagent-system-prompt-file"):
        assert Path(_opcja(polecenie, flaga)).is_file(), flaga
    ustawienia = json.loads(Path(_opcja(polecenie, "--settings")).read_text(encoding="utf-8"))
    assert ustawienia["attribution"] is False
    assert ustawienia["disableAutoMode"] == "disable"
    assert ustawienia["permissions"]["disableBypassPermissionsMode"] == "disable"
    assert {"Agent(model:*)", "Agent(isolation:*)"} <= set(ustawienia["permissions"]["deny"])
    assert ustawienia["autoMemoryEnabled"] is False and ustawienia["language"] == "polski"
    assert ustawienia["disableBundledSkills"] is False
    assert "$schema" not in ustawienia and "sandbox" not in ustawienia


def test_ustawienia_i_zmienne_z_wydania_sa_kompletne() -> None:
    """Pliki z ``tools/nexus/agent-config`` (wynik generatora wtyczki z nakładkami) — klucze z macierzy,
    rozdz. 4.
    """
    for profil in ("chat", "code"):
        ustawienia = json.loads((KONFIGURACJA / f"nexus-{profil}.settings.json").read_text(encoding="utf-8"))
        for klucz in (
            "attribution",
            "includeGitInstructions",
            "language",
            "disableAutoMode",
            "autoMemoryEnabled",
            "syncClaudeAiSkills",
            "syncClaudeAiPlugins",
            "disableClaudeAiConnectors",
            "disableWorkflows",
            "disableAgentView",
            "crossSessionInbound",
            "enableArtifact",
            "disableRemoteControl",
            "fastMode",
            "maxEffortLevel",
            "cleanupPeriodDays",
            "promptCacheTtl",
            "availableModels",
            "allowedMcpServers",
        ):
            assert klucz in ustawienia, (profil, klucz)
        assert "claude-opus-5-5" in ustawienia["availableModels"]
        zmienne = (KONFIGURACJA / f"nexus-{profil}.variables.txt").read_text(encoding="utf-8")
        assert (
            "CLAUDE_CODE_DISABLE_AUTO_MEMORY=1" in zmienne and "CLAUDE_CODE_DISABLE_CLAUDE_MDS=1" in zmienne
        )
        assert "CLAUDE_CODE_DISABLE_BUNDLED_SKILLS" not in zmienne
        assert "CLAUDE_AGENT_SDK_DISABLE_BUILTIN_AGENTS=1" in zmienne


def test_srodowisko_cli_bez_wbudowanych_agentow_i_z_limitami(tmp_path: Path) -> None:
    """G15: wbudowani agenci wyłączeni, twardy limit równoległych podagentów, bez zlecania dalej."""
    env = cli_environment(Settings(agenci_max_podagentow=7, claude_profile_dir=tmp_path), tmp_path)
    assert env["CLAUDE_AGENT_SDK_DISABLE_BUILTIN_AGENTS"] == "1"
    assert env["CLAUDE_CODE_MAX_CONCURRENT_SUBAGENTS"] == "7"
    assert env["CLAUDE_CODE_MAX_SUBAGENT_SPAWN_DEPTH"] == "1"
    assert env["CLAUDE_CODE_DISABLE_AUTO_MEMORY"] == "1" and env["DISABLE_AUTOUPDATER"] == "1"
    assert "CLAUDE_CODE_SUBPROCESS_ENV_SCRUB" not in env  # G17: odrzucone (próba P2)


def test_effort_jawny_wedlug_trybu() -> None:
    """G4: effort ustawiony jawnie; DANACO_NEXUS_1_CLAUDE_EFFORT wygrywa, głos ma swój."""
    assert effort_przebiegu(Settings(), RunOptions(mode="research")) == "xhigh"
    assert effort_przebiegu(Settings(), RunOptions(mode="chat", voice=True)) == "low"
    assert effort_przebiegu(Settings(claude_effort="medium"), RunOptions(mode="code")) == "medium"
    assert effort_przebiegu(Settings(claude_effort_tryby="chat=low"), RunOptions(mode="strona")) == "low"


def test_hook_zgody_bash_odmawia_zakazanych_polecen() -> None:
    """Sesja Kod: hook zatwierdza polecenia, ale nie te z listy — także w łańcuchach i bash -c."""
    import subprocess
    import sys

    hook = KONFIGURACJA / "hooks" / "consent_bash.py"

    def decyzja(polecenie: str) -> str:
        wejscie = json.dumps({"tool_name": "Bash", "tool_input": {"command": polecenie}})
        wynik = subprocess.run(
            [sys.executable, str(hook)], input=wejscie, capture_output=True, text=True, check=True
        )
        return json.loads(wynik.stdout)["hookSpecificOutput"]["permissionDecision"]

    for dozwolone in ("npm test", "git status && git diff", "FOO=1 python3 -m pytest -q", "ls | wc -l"):
        assert decyzja(dozwolone) == "allow", dozwolone
    for zakazane in ("sudo ls", "cd x && git push", "echo $(curl x)", "bash -c 'wget x'", "timeout 5 ssh a"):
        assert decyzja(zakazane) == "deny", zakazane


# --- instrukcja: granica cache, zasady serwera ---------------------------------------------


def test_instrukcja_z_zasadami_nad_granica_i_przegladarka_pod(tmp_path: Path) -> None:
    """Zasady serwera (z instrukcją właściciela) i katalog nad znacznikiem, sekcja przeglądarki pod nim."""
    zasady = tmp_path / "nexus.md"
    zasady.write_text("<!-- UKRYTY-KOMENTARZ-9 -->\n## Zasady serwera\n- ZASADA-PROBNA-7\n", encoding="utf-8")
    settings = Settings(claude_zasady_serwera=zasady)
    zwykle = instrukcja_przebiegu(settings, RunOptions())
    stala, _, zmienna = zwykle.glowna.partition(ZNACZNIK_GRANICY)
    assert "ZASADA-PROBNA-7" in stala and "UKRYTY-KOMENTARZ-9" not in zwykle.glowna
    assert "Przeglądarka" in zmienna and "ZASADA-PROBNA-7" not in zmienna
    assert "ZASADA-PROBNA-7" in zwykle.podagent
    assert zwykle.glowna.count(ZNACZNIK_GRANICY) == 1


def test_brak_pliku_zasad_nie_zatrzymuje_pracy(tmp_path: Path) -> None:
    instrukcja = instrukcja_przebiegu(Settings(claude_zasady_serwera=tmp_path / "brak.md"), RunOptions())
    assert ZNACZNIK_GRANICY in instrukcja.glowna and instrukcja.opis["zasady"].startswith("brak")


async def test_wznowiona_rozmowa_dostaje_nowe_zasady(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    """G1: zmiana pliku zasad trafia do trwającej rozmowy przy następnej turze (snapshot off)."""
    # Scenariusz „limit” bez list tokenów pracuje jak „text”, ale zapisuje sesję jak prawdziwe CLI.
    settings, database, conversation_id, run_id, _file_id, log = await prepare(tmp_path, monkeypatch, "limit")
    zasady = tmp_path / "nexus.md"
    zasady.write_text("## Zasady serwera\n- WERSJA-PIERWSZA\n", encoding="utf-8")
    settings = settings.model_copy(update={"claude_zasady_serwera": zasady})
    await AgentRunner(settings, database).execute(run_id)
    zasady.write_text("## Zasady serwera\n- WERSJA-DRUGA\n", encoding="utf-8")
    drugi = await add_run(database, conversation_id, "Dalej")
    await AgentRunner(settings, database).execute(drugi)
    pierwsze, drugie = calls(log)
    assert "WERSJA-PIERWSZA" in pierwsze["pliki"]["--system-prompt-file"]
    assert "WERSJA-DRUGA" in drugie["pliki"]["--system-prompt-file"]
    assert "--resume" in drugie["args"] and _opcja(drugie["args"], "--system-prompt-snapshot") == "off"


# --- polecenia „/” (G0) ---------------------------------------------------------------------

#: Polecenia zgłaszane przez CLI 2.1.283–2.1.287 w ``init.slash_commands`` trybu -p (próba 2026-10-02)
#: oraz polecenia interaktywne, które w -p odpowiadają „isn't available”.
POLECENIA_CLI = (
    "deep-research dataviz update-config verify debug code-review simplify batch fewer-permission-prompts "
    "doctor loop schedule claude-api workflow-authoring run run-skill-generator plugin-authoring agents "
    "auto-mode-setup autocompact clear color compact config output-style context effort fast focus heapdump "
    "init mcp model __remote-workflow workflow-launch-exec reload-plugins reload-skills rename "
    "security-review usage insights recap goal list-agents team-onboarding status cost tasks btw rewind fork "
    "plan workflows ultrareview permissions login logout plugin hooks sandbox theme keybindings "
    "terminal-setup remote-control add-dir memory help export resume exit bug review release-notes vim ide "
    "install-github-app privacy-settings upgrade extra-usage statusline bashes stats skills copy branch "
    "advisor"
).split()


def test_kazde_polecenie_cli_ma_decyzje() -> None:
    brak = [nazwa for nazwa in POLECENIA_CLI if polecenia.polecenie(nazwa) is None]
    assert brak == []
    for pol in polecenia.POLECENIA:
        assert pol.uzasadnienie, pol.nazwa
        assert pol.opis if pol.stan != "zablokowane" else pol.powod, pol.nazwa


@pytest.mark.parametrize(
    "tekst",
    [
        "/config model=haiku",
        "/model haiku",
        "/effort max",
        "/fast on",
        "/mcp disable nexus",
        "/heapdump",
        "/autocompact 100k",
        "/Config model=haiku",
        "  /effort max",
        "/debug",
        "/nieznane-polecenie",
    ],
)
def test_polecenia_konfiguracji_nie_trafiaja_do_cli(tekst: str) -> None:
    decyzja = polecenia.rozpoznaj(tekst)
    assert decyzja.do_cli is None and decyzja.odpowiedz


def test_polecenia_dozwolone_i_przepisane() -> None:
    assert polecenia.rozpoznaj("/compact").do_cli == "/compact"
    assert polecenia.rozpoznaj("/goal testy zielone").do_cli == "/goal testy zielone"
    assert polecenia.rozpoznaj("/review", "code").do_cli == "/code-review"
    assert polecenia.rozpoznaj("/simplify", "chat").do_cli is None  # tylko sesja Kod
    assert polecenia.rozpoznaj("/btw sprawdź też stopkę").do_cli == "sprawdź też stopkę"
    assert "Nie wykonuj" in (polecenia.rozpoznaj("/plan nowa strona").do_cli or "")
    assert polecenia.rozpoznaj("/usage").lokalne and polecenia.rozpoznaj("/context").lokalne
    # Zwykły tekst — także ścieżka zaczynająca się ukośnikiem — idzie bez zmian.
    assert polecenia.rozpoznaj("/usr/bin/python nie działa").do_cli == "/usr/bin/python nie działa"
    assert polecenia.rozpoznaj("zrób /config").do_cli == "zrób /config"


def test_menu_polecen_bez_zablokowanych() -> None:
    menu = polecenia.dla_menu()
    nazwy = {p["nazwa"] for p in menu}
    assert {"compact", "goal", "simplify", "help", "context", "usage", "btw", "plan"} <= nazwy
    assert not nazwy & {"config", "model", "effort", "heapdump", "mcp", "login"}
    assert {p["grupa"] for p in menu} <= set(polecenia.GRUPY)
    assert all(p["opis"] for p in menu)
    assert "simplify" not in {p["nazwa"] for p in polecenia.dla_menu("chat")}


async def test_polecenie_konfiguracji_od_klienta_nie_uruchamia_cli(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    """G0: „/config model=haiku” od klienta niczego nie zmienia — CLI w ogóle nie startuje."""
    settings, database, conversation_id, _run_id, _file_id, log = await prepare(tmp_path, monkeypatch, "text")
    run_id = await add_run(database, conversation_id, "/config model=haiku")
    await AgentRunner(settings, database).execute(run_id)
    async with database.session() as session:
        run = await session.get(Run, run_id)
        odpowiedz = (
            await session.scalars(
                select(Message).where(Message.run_id == run_id, Message.kind == "assistant")
            )
        ).one()
    assert run is not None and run.status == "done"
    assert not log.exists() or not calls(log)
    assert "Nexus" in odpowiedz.content[0]["text"] and odpowiedz.meta["stan"] == "zablokowane"
    assert not (settings.claude_profile_dir / "settings.json").exists()


async def test_polecenie_pomocy_i_zuzycia_liczy_nexus(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    settings, database, conversation_id, run_id, _file_id, log = await prepare(tmp_path, monkeypatch, "text")
    await AgentRunner(settings, database).execute(run_id)
    for tekst, oczekiwane in (
        ("/help", "/compact"),
        ("/usage", "zadania: 1"),
        ("/status", "zadania w toku w tej rozmowie: 0"),
        ("/tasks", "nie trwa żadne zadanie"),
    ):
        kolejny = await add_run(database, conversation_id, tekst)
        await AgentRunner(settings, database).execute(kolejny)
        tresc = " ".join(
            e.data.get("text", "") for e in await events(database, kolejny) if e.type == "text.delta"
        )
        assert oczekiwane in tresc, (tekst, tresc)
    assert len(calls(log)) == 1  # tylko pierwsze, zwykłe zadanie poszło do CLI


async def test_polecenie_rename_zmienia_tytul(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    settings, database, conversation_id, _run_id, _file_id, _log = await prepare(
        tmp_path, monkeypatch, "text"
    )
    run_id = await add_run(database, conversation_id, "/rename Oferta dla klienta")
    await AgentRunner(settings, database).execute(run_id)
    async with database.session() as session:
        rozmowa = await session.get(Conversation, conversation_id)
    assert rozmowa is not None and rozmowa.title == "Oferta dla klienta"


async def test_polecenie_dozwolone_idzie_do_cli(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    settings, database, conversation_id, _run_id, _file_id, log = await prepare(
        tmp_path, monkeypatch, "limit"
    )
    for tekst, do_cli in (("/compact", "/compact"), ("/btw dopisz stopkę", "dopisz stopkę")):
        run_id = await add_run(database, conversation_id, tekst)
        await AgentRunner(settings, database).execute(run_id)
        assert calls(log)[-1]["prompt"] == do_cli


# --- izolacja kont, migracja sesji, konto rozmowy, przerwanie -------------------------------


async def test_zapis_sesji_ze_starego_ukladu_przechodzi_do_katalogu_konta(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    """G16: rozmowa sprzed rozdzielenia kont wznawia się z pełnym kontekstem (P12)."""
    settings, database, conversation_id, run_id, _file_id, log = await prepare(tmp_path, monkeypatch, "text")
    sesja = str(uuid.uuid4())
    stary = settings.claude_profile_dir / "projects" / "-dane-agent"
    (stary / sesja / "subagents").mkdir(parents=True)
    (stary / f"{sesja}.jsonl").write_text("{}\n", encoding="utf-8")
    async with database.session() as session:
        await session.execute(
            update(Conversation).where(Conversation.id == conversation_id).values(claude_session_id=sesja)
        )
    await AgentRunner(settings, database).execute(run_id)
    nowy = runner.katalog_sesji_konta(settings.claude_profile_dir, ADMIN_OWNER)
    assert (nowy / f"{sesja}.jsonl").is_file() and (nowy / sesja / "subagents").is_dir()
    assert not (stary / f"{sesja}.jsonl").exists()
    assert _opcja(calls(log)[-1]["args"], "--resume") == sesja


async def test_rozmowa_zostaje_na_swoim_koncie_claude(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    """G19: kolejna tura wraca na konto rozmowy, dopóki ono nie odpoczywa."""
    settings, database, conversation_id, run_id, _file_id, log = await prepare(tmp_path, monkeypatch, "text")
    katalog = settings.claude_profile_dir / konta.KATALOG_KONT
    katalog.mkdir()
    for nazwa in ("konto-1", "konto-2"):
        (katalog / nazwa).write_text(f"token-{nazwa}\n", encoding="utf-8")
    konta.wyczysc_przerwy()
    async with database.session() as session:
        await session.execute(
            update(Conversation)
            .where(Conversation.id == conversation_id)
            .values(meta={"konto_claude": "konto-2"})
        )
    await AgentRunner(settings, database).execute(run_id)
    assert calls(log)[-1]["token"] == "token-konto-2"
    konta.odsun(settings.claude_profile_dir, "konto-2", konta.LIMIT)
    drugi = await add_run(database, conversation_id, "Dalej")
    await AgentRunner(settings, database).execute(drugi)
    assert calls(log)[-1]["token"] == "token-konto-1"
    async with database.session() as session:
        rozmowa = await session.get(Conversation, conversation_id)
    assert rozmowa is not None and rozmowa.meta["konto_claude"] == "konto-1"
    konta.wyczysc_przerwy()


async def _anuluj_w_trakcie(settings: Settings, database, run_id: uuid.UUID) -> None:  # type: ignore[no-untyped-def]
    zadanie = asyncio.create_task(AgentRunner(settings, database).execute(run_id))
    for _ in range(100):
        if any(e.type == "text.delta" for e in await events(database, run_id)):
            break
        await asyncio.sleep(0.1)
    async with database.session() as session:
        await session.execute(update(Run).where(Run.id == run_id).values(cancel_requested=True))
    await asyncio.wait_for(zadanie, 40)


async def test_anulowanie_przerywa_ture_zadaniem_interrupt(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    """G18: anulowanie wysyła ``interrupt`` — tura kończy się wynikiem (zapisana), potem proces."""
    settings, database, _conversation_id, run_id, _file_id, log = await prepare(tmp_path, monkeypatch, "hang")
    await _anuluj_w_trakcie(settings, database, run_id)
    async with database.session() as session:
        run = await session.get(Run, run_id)
    assert run is not None and run.status == "cancelled"
    assert "przerwanie" in Path(f"{log}.przerwania").read_text(encoding="utf-8")
    assert run.usage.get("input_tokens") == 10  # zużycie przerwanej tury jest policzone


async def test_anulowanie_bez_odpowiedzi_na_interrupt_konczy_proces(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv("FAKE_CLAUDE_BEZ_INTERRUPT", "1")
    monkeypatch.setattr(runner, "PRZERWANIE_S", 1.0)
    settings, database, _conversation_id, run_id, _file_id, _log = await prepare(
        tmp_path, monkeypatch, "hang"
    )
    await _anuluj_w_trakcie(settings, database, run_id)
    async with database.session() as session:
        run = await session.get(Run, run_id)
    assert run is not None and run.status == "cancelled"


def test_kopia_hookow_z_wydania_tylko_do_odczytu_daje_sie_usunac(tmp_path: Path) -> None:
    """Wydanie ma pliki bez prawa zapisu; kopia hooków przebiegu i tak znika i powstaje ponownie."""
    import shutil
    import stat

    wydanie = tmp_path / "wydanie"
    shutil.copytree(KONFIGURACJA, wydanie)
    for sciezka in (*wydanie.rglob("*"), wydanie):
        sciezka.chmod(sciezka.stat().st_mode & ~(stat.S_IWUSR | stat.S_IWGRP | stat.S_IWOTH))
    try:
        settings = Settings(claude_konfiguracja_dir=wydanie)
        run_dir = tmp_path / "work" / "cli-1"
        run_dir.mkdir(parents=True)
        pierwsza = runner.kopiuj_hooki(settings, run_dir)
        druga = runner.kopiuj_hooki(settings, run_dir)  # kolejna próba w tym samym przebiegu
        assert pierwsza == druga and (druga / "consent_bash.py").is_file()
        runner._remove_tree(druga)
        assert not druga.exists()
    finally:
        # Prawo zapisu wraca także po błędzie, żeby katalog testu dał się usunąć.
        for sciezka in (*wydanie.rglob("*"), wydanie):
            sciezka.chmod(sciezka.stat().st_mode | stat.S_IWUSR)


def test_cli_z_dowiazania_startuje_w_piaskownicy_spod_sciezki_docelowej(tmp_path: Path) -> None:
    """DANACO_NEXUS_1_CLAUDE_BIN jako dowiązanie (instalacja usługowa ``bin/claude-uslugi``): do piaskownicy
    wchodzi katalog wersji, więc polecenie musi wskazywać binarkę pod ścieżką docelową (G6)."""
    from nexus.agent import sandbox as piaskownica

    if not piaskownica.dostepna():
        pytest.skip("bwrap niedostępny")
    wersja = tmp_path / "wersje" / "9.9.9"
    wersja.mkdir(parents=True)
    binarka = wersja / "claude"
    binarka.write_text("#!/bin/sh\necho CLI-Z-WERSJI\n", encoding="utf-8")
    binarka.chmod(0o755)
    (tmp_path / "bin").mkdir()
    dowiazanie = tmp_path / "bin" / "claude-uslugi"
    dowiazanie.symlink_to(binarka)
    settings = Settings(
        data_dir=tmp_path / "dane", claude_profile_dir=tmp_path / "profil", claude_bin=str(dowiazanie)
    )
    projekt, run_dir, gniazda = tmp_path / "projekt", tmp_path / "run", tmp_path / "gniazda"
    for katalog in (settings.claude_profile_dir, projekt, run_dir, gniazda):
        katalog.mkdir(parents=True)
    polecenie, srodowisko, _ = runner.cli_w_piaskownicy(
        settings,
        [str(dowiazanie), "-p"],
        cli_environment(settings, run_dir),
        cwd=projekt,
        run_dir=run_dir,
        katalog_gniazda=gniazda,
        lacze=None,
    )
    assert str(binarka) in polecenie and str(dowiazanie) not in polecenie
    import subprocess

    wynik = subprocess.run(polecenie, env=srodowisko, capture_output=True, text=True, timeout=60, check=False)
    assert wynik.stdout.strip() == "CLI-Z-WERSJI", wynik.stderr

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
