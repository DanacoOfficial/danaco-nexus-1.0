# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
"""tools/sync-wewnetrzne na monorepo próbnym w katalogu tymczasowym.

Monorepo próbne ma katalog komponentu `aplikacja/`, ignorowany katalog `internal-repositories/` z repozytorium
wewnętrznym `aplikacja` (osobna historia) i kopię narzędzia w `tools/sync-wewnetrzne/`. Testy nie dotykają
prawdziwych repozytoriów projektu.
"""

from __future__ import annotations

import os
import shutil
import subprocess
from pathlib import Path

import pytest

NARZEDZIE = Path(__file__).resolve().parents[1]
PLIKI_NARZEDZIA = ("sync-wewnetrzne", "hak-pre-commit-monorepo", "hak-post-commit-wewnetrzne")
HAK_PRE_PUSH = NARZEDZIE.parent / "git-hooks" / "pre-push"


def git(katalog: Path, *argumenty: str, sprawdz: bool = True) -> subprocess.CompletedProcess[str]:
    return subprocess.run(
        ["git", "-C", str(katalog), *argumenty], check=sprawdz, capture_output=True, text=True
    )


class Proba:
    def __init__(self, korzen: Path) -> None:
        self.mono = korzen / "monorepo"
        self.wew = self.mono / "internal-repositories" / "aplikacja"

    def narzedzie(self, *argumenty: str, katalog: Path | None = None) -> subprocess.CompletedProcess[str]:
        skrypt = (katalog or self.mono) / "tools" / "sync-wewnetrzne" / "sync-wewnetrzne"
        return subprocess.run(
            [str(skrypt), *argumenty], capture_output=True, text=True, cwd=katalog or self.mono
        )

    def commit_wew(self, opis: str) -> str:
        git(self.wew, "add", "-A")
        git(self.wew, "commit", "-q", "-m", opis)
        return git(self.wew, "rev-parse", "HEAD").stdout.strip()

    def drzewo(self, katalog: Path, rewizja: str) -> str:
        return git(katalog, "rev-parse", rewizja).stdout.strip()


@pytest.fixture
def proba(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Proba:
    for zmienna, wartosc in {
        "GIT_AUTHOR_NAME": "Test", "GIT_AUTHOR_EMAIL": "test@example.invalid",
        "GIT_COMMITTER_NAME": "Test", "GIT_COMMITTER_EMAIL": "test@example.invalid",
        "GIT_CONFIG_GLOBAL": "/dev/null", "GIT_CONFIG_NOSYSTEM": "1", "TMPDIR": str(tmp_path),
    }.items():
        monkeypatch.setenv(zmienna, wartosc)
    p = Proba(tmp_path)
    p.mono.mkdir()
    git(p.mono, "init", "-q", "-b", "main")
    (p.mono / ".gitignore").write_text("/internal-repositories/\nnode_modules/\n*.key\n")
    (p.mono / "README.md").write_text("monorepo\n")
    narzedzia = p.mono / "tools" / "sync-wewnetrzne"
    narzedzia.mkdir(parents=True)
    for nazwa in PLIKI_NARZEDZIA:
        shutil.copy2(NARZEDZIE / nazwa, narzedzia / nazwa)
    (p.mono / "tools" / "git-hooks").mkdir()
    shutil.copy2(HAK_PRE_PUSH, p.mono / "tools" / "git-hooks" / "pre-push")
    (narzedzia / "komponenty.tsv").write_text("# próba\naplikacja\tinternal-repositories/aplikacja\tmain\n")
    p.wew.mkdir(parents=True)
    git(p.wew, "init", "-q", "-b", "main")
    (p.wew / "a.txt").write_text("a\n")
    (p.wew / "skrypt.sh").write_text("#!/bin/sh\necho ok\n")
    (p.wew / "skrypt.sh").chmod(0o755)
    (p.wew / "podkatalog").mkdir()
    (p.wew / "podkatalog" / "b.txt").write_text("b\n")
    (p.wew / "test-idp.key").write_text("atrapa klucza testowego\n")  # pasuje do *.key monorepo
    p.commit_wew("start")
    # Stan monorepo przed pierwszym eksportem: katalog komponentu z inną treścią.
    (p.mono / "aplikacja").mkdir()
    (p.mono / "aplikacja" / "stary.txt").write_text("stary\n")
    git(p.mono, "add", "-A")
    git(p.mono, "commit", "-q", "-m", "monorepo start")
    return p


def test_eksport_daje_drzewo_identyczne_ze_zrodlem(proba: Proba) -> None:
    wynik = proba.narzedzie("eksportuj")
    assert wynik.returncode == 0, wynik.stderr
    assert proba.drzewo(proba.mono, "HEAD:aplikacja") == proba.drzewo(proba.wew, "main^{tree}")
    assert not (proba.mono / "aplikacja" / "stary.txt").exists()
    assert (proba.mono / "aplikacja" / "test-idp.key").read_text() == "atrapa klucza testowego\n"
    assert os.access(proba.mono / "aplikacja" / "skrypt.sh", os.X_OK)
    assert git(proba.mono, "status", "--porcelain").stdout == ""
    tresc = git(proba.mono, "log", "-1", "--format=%B").stdout
    sha = proba.drzewo(proba.wew, "main")
    assert f"Sync-wewnetrzne: aplikacja {sha}" in tresc
    assert "Co-Authored-By: Danaco Code CLI <support@danaco-group.pl>" in tresc
    assert git(proba.mono, "for-each-ref", "refs/sync-wewnetrzne").stdout == ""


def test_drugi_eksport_bez_zmian_nie_tworzy_commita(proba: Proba) -> None:
    proba.narzedzie("eksportuj")
    glowa = proba.drzewo(proba.mono, "HEAD")
    wynik = proba.narzedzie("eksportuj", "aplikacja")
    assert wynik.returncode == 0
    assert "bez zmian" in wynik.stdout
    assert proba.drzewo(proba.mono, "HEAD") == glowa


def test_kolejny_eksport_wymienia_commity_i_zachowuje_pliki_ignorowane(proba: Proba) -> None:
    proba.narzedzie("eksportuj")
    (proba.mono / "aplikacja" / "node_modules").mkdir()
    (proba.mono / "aplikacja" / "node_modules" / "m.js").write_text("x\n")
    (proba.wew / "a.txt").unlink()
    (proba.wew / "c.txt").write_text("c\n")
    proba.commit_wew("zmiana pierwsza")
    (proba.wew / "c.txt").write_text("c2\n")
    proba.commit_wew("zmiana druga")
    wynik = proba.narzedzie("eksportuj")
    assert wynik.returncode == 0, wynik.stderr
    tresc = git(proba.mono, "log", "-1", "--format=%B").stdout
    assert "zmiana pierwsza" in tresc and "zmiana druga" in tresc
    assert not (proba.mono / "aplikacja" / "a.txt").exists()
    assert (proba.mono / "aplikacja" / "c.txt").read_text() == "c2\n"
    assert (proba.mono / "aplikacja" / "node_modules" / "m.js").exists()


def test_sprawdz_wykrywa_rozjazd(proba: Proba) -> None:
    proba.narzedzie("eksportuj")
    assert proba.narzedzie("sprawdz").returncode == 0
    (proba.wew / "nowy.txt").write_text("n\n")
    proba.commit_wew("nowy plik")
    wynik = proba.narzedzie("sprawdz", "aplikacja")
    assert wynik.returncode == 1
    assert "ROZJAZD" in wynik.stderr
    poprzedni = proba.drzewo(proba.mono, "HEAD")
    assert proba.narzedzie("sprawdz", "--rewizja", poprzedni).returncode == 1


def test_sprawdz_pomija_aplikacje_spoza_komponentow(proba: Proba) -> None:
    wynik = proba.narzedzie("sprawdz", "nexus")
    assert wynik.returncode == 0
    assert "nie jest komponentem wewnętrznym" in wynik.stdout


def test_eksport_odmawia_przy_niezatwierdzonych_zmianach_komponentu(proba: Proba) -> None:
    proba.narzedzie("eksportuj")
    (proba.wew / "a.txt").write_text("nowe\n")
    proba.commit_wew("zmiana")
    (proba.mono / "aplikacja" / "podkatalog" / "b.txt").write_text("edycja w monorepo\n")
    wynik = proba.narzedzie("eksportuj")
    assert wynik.returncode == 1
    assert "niezatwierdzone zmiany" in wynik.stderr
    assert (proba.mono / "aplikacja" / "podkatalog" / "b.txt").read_text() == "edycja w monorepo\n"


def test_eksport_zostawia_zaindeksowane_zmiany_poza_komponentem(proba: Proba) -> None:
    (proba.mono / "README.md").write_text("zmiana w toku\n")
    git(proba.mono, "add", "README.md")
    assert proba.narzedzie("eksportuj").returncode == 0
    assert git(proba.mono, "diff", "--cached", "--name-only").stdout.split() == ["README.md"]
    assert git(proba.mono, "show", "HEAD:README.md").stdout == "monorepo\n"


def test_hak_pre_commit_odrzuca_reczna_zmiane_komponentu(proba: Proba) -> None:
    proba.narzedzie("eksportuj")
    instalacja = proba.narzedzie("zainstaluj-haki")
    assert instalacja.returncode == 0, instalacja.stderr
    pre_push = proba.mono / ".git" / "hooks" / "pre-push"
    assert pre_push.read_bytes() == HAK_PRE_PUSH.read_bytes() and os.access(pre_push, os.X_OK)
    assert "pre-push" in instalacja.stdout
    (proba.mono / "aplikacja" / "a.txt").write_text("ręcznie\n")
    git(proba.mono, "add", "aplikacja/a.txt")
    odmowa = git(proba.mono, "commit", "-q", "-m", "ręczna zmiana", sprawdz=False)
    assert odmowa.returncode != 0
    assert "ROZJAZD" in odmowa.stderr
    git(proba.mono, "reset", "-q", "--hard")
    (proba.mono / "README.md").write_text("inna zmiana\n")
    git(proba.mono, "add", "README.md")
    assert git(proba.mono, "commit", "-q", "-m", "zmiana poza komponentem", sprawdz=False).returncode == 0
    (proba.wew / "a.txt").write_text("z repozytorium wewnętrznego\n")
    po = subprocess.run(
        ["git", "-C", str(proba.wew), "commit", "-q", "-am", "zmiana"], capture_output=True, text=True
    )
    assert po.returncode == 0
    assert "eksportuj aplikacja" in po.stderr


def test_kopia_robocza_znajduje_repozytorium_wewnetrzne(proba: Proba) -> None:
    proba.narzedzie("eksportuj")
    kopia = proba.mono.parent / "kopia"
    git(proba.mono, "worktree", "add", "-q", "--detach", str(kopia), "HEAD")
    wynik = proba.narzedzie("sprawdz", "--rewizja", "HEAD", "aplikacja", katalog=kopia)
    assert wynik.returncode == 0, wynik.stderr
    assert "zgodny" in wynik.stdout


def test_brak_repozytorium_wewnetrznego_to_kod_2(proba: Proba) -> None:
    shutil.move(str(proba.wew), str(proba.mono.parent / "przeniesione"))
    assert proba.narzedzie("sprawdz").returncode == 2
    assert proba.narzedzie("eksportuj").returncode == 2


def test_lista(proba: Proba) -> None:
    wynik = proba.narzedzie("lista")
    assert wynik.returncode == 0
    assert "aplikacja\tinternal-repositories/aplikacja\tmain" in wynik.stdout
    assert "rozjazd" in wynik.stdout


def test_skladnia_i_shellcheck() -> None:
    for plik in (*(NARZEDZIE / n for n in PLIKI_NARZEDZIA), HAK_PRE_PUSH):
        subprocess.run(["bash", "-n", str(plik)], check=True)
    if shutil.which("shellcheck"):
        pliki = [str(NARZEDZIE / n) for n in PLIKI_NARZEDZIA]
        wynik = subprocess.run(["shellcheck", *pliki], capture_output=True, text=True)
        assert wynik.returncode == 0, wynik.stdout


# --- hak pre-push (tools/git-hooks/pre-push) na repozytorium próbnym z atrapami gitleaks, ruff i ssh ---

ZERO = "0" * 40


class RepoPush:
    """Repozytorium z bare `origin`; PATH ma tylko git, timeout, cat i atrapy (bez gitleaks i ruff)."""

    def __init__(self, korzen: Path) -> None:
        self.repo = korzen / "hak" / "repo"
        self.origin = korzen / "hak" / "origin.git"
        self.bin = korzen / "hak" / "bin"
        self.dziennik = korzen / "hak" / "gitleaks-wejscie.txt"
        self.bin.mkdir(parents=True)
        for program in ("git", "timeout", "cat"):
            (self.bin / program).symlink_to(shutil.which(program) or program)
        self.repo.mkdir()
        git(self.repo, "init", "-q", "-b", "main")
        git(korzen / "hak", "init", "-q", "--bare", str(self.origin))
        git(self.repo, "remote", "add", "origin", str(self.origin))
        self.zatwierdz("stary.txt", "stary commit")
        git(self.repo, "push", "-q", "origin", "main")

    def zatwierdz(self, plik: str, opis: str) -> str:
        (self.repo / plik).write_text(opis + "\n")
        git(self.repo, "add", "-A")
        git(self.repo, "commit", "-q", "-m", opis)
        return git(self.repo, "rev-parse", "HEAD").stdout.strip()

    def atrapa(self, nazwa: str, tresc: str) -> None:
        plik = self.bin / nazwa
        plik.write_text(f"#!{shutil.which('bash')}\n{tresc}")
        plik.chmod(0o755)

    def atrapa_gitleaks(self, kod: int = 0) -> None:
        self.atrapa("gitleaks", f'cat >> "{self.dziennik}"\nexit {kod}\n')

    def hak(self, sha: str, ref: str = "refs/heads/nowa", **env: str) -> subprocess.CompletedProcess[str]:
        wejscie = f"{ref} {sha} {ref} {ZERO}\n"
        srodowisko = {**os.environ, "PATH": str(self.bin), **env}
        return subprocess.run(
            [shutil.which("bash") or "bash", str(HAK_PRE_PUSH), "origin", str(self.origin)],
            input=wejscie,
            capture_output=True,
            text=True,
            cwd=self.repo,
            env=srodowisko,
        )


@pytest.fixture
def repo_push(proba: Proba, tmp_path: Path) -> RepoPush:
    return RepoPush(tmp_path)


def test_pre_push_nowa_galaz_skanuje_tylko_commity_spoza_zdalnego(repo_push: RepoPush) -> None:
    git(repo_push.repo, "fetch", "-q", "origin")
    git(repo_push.repo, "checkout", "-q", "-b", "nowa")
    sha = repo_push.zatwierdz("nowy.txt", "nowy commit")
    repo_push.atrapa_gitleaks()
    repo_push.atrapa("ruff", "exit 0\n")
    wynik = repo_push.hak(sha)
    assert wynik.returncode == 0, wynik.stderr
    skanowane = repo_push.dziennik.read_text()
    assert "nowy commit" in skanowane and "stary commit" not in skanowane


def test_pre_push_ruff_blokuje_a_jego_brak_tylko_ostrzega(repo_push: RepoPush) -> None:
    sha = repo_push.zatwierdz("nowy.txt", "nowy commit")
    repo_push.atrapa_gitleaks()
    brak = repo_push.hak(sha)
    assert brak.returncode == 0 and "brak ruff" in brak.stderr
    repo_push.atrapa("ruff", "echo E501 >&2\nexit 1\n")
    zly = repo_push.hak(sha)
    assert zly.returncode == 1 and "ruff check ." in zly.stderr


def test_pre_push_przekroczenie_czasu_skanu_ssh_to_nie_trafienia(repo_push: RepoPush) -> None:
    sha = repo_push.zatwierdz("nowy.txt", "nowy commit")
    repo_push.atrapa("ruff", "exit 0\n")
    repo_push.atrapa("ssh", f"exec {shutil.which('sleep')} 30\n")
    wynik = repo_push.hak(sha, PRE_PUSH_SKAN_LIMIT_S="1")
    assert wynik.returncode == 1
    assert "przekroczył limit" in wynik.stderr and "zgłasza trafienia" not in wynik.stderr
