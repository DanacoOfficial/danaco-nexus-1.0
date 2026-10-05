"""CI (``.github/workflows/ci.yml``): zakres shellcheck i wersja Pythona zgodna z produkcją."""

from __future__ import annotations

import re
import subprocess
from pathlib import Path

import pytest

KORZEN = Path(__file__).resolve().parents[2]
CI = KORZEN / ".github" / "workflows" / "ci.yml"
#: Pliki powłoki spoza zakresu: wrapper generowany przez Gradle.
POZA_ZAKRESEM = {"android/android/gradlew"}


def _krok(ci: str, nazwa: str) -> str:
    poczatek = ci.index(f"- name: {nazwa}")
    koniec = ci.find("\n      - ", poczatek)
    return ci[poczatek : koniec if koniec != -1 else len(ci)]


def test_ci_testuje_na_pythonie_produkcji() -> None:
    """Wersje produkcji mają .venv z interpretera instalacji; CI na innej wersji przepuszcza jej błędy."""
    instalacja = (KORZEN / "deploy" / "instalacja.sh").read_text(encoding="utf-8")
    produkcja = re.search(r"cpython-(\d+\.\d+)\.\d+-", instalacja)
    assert produkcja, "deploy/instalacja.sh nie wskazuje interpretera cpython-X.Y.Z"
    wersje = set(re.findall(r"--python (\d+\.\d+)", CI.read_text(encoding="utf-8")))
    assert wersje == {produkcja[1]}


def test_shellcheck_w_ci_obejmuje_wszystkie_skrypty_powloki() -> None:
    krok = _krok(CI.read_text(encoding="utf-8"), "shellcheck wszystkich skryptów powłoki")
    assert "git ls-files -z '*.sh'" in krok
    try:
        sledzone = subprocess.run(
            ["git", "-C", str(KORZEN), "ls-files"], capture_output=True, text=True, check=True
        ).stdout.splitlines()
    except (OSError, subprocess.CalledProcessError):
        pytest.skip("drzewo poza gitem")
    bez_rozszerzenia = []
    for nazwa in sledzone:
        plik = KORZEN / nazwa
        if "." in plik.name or nazwa in POZA_ZAKRESEM or not plik.is_file():
            continue
        with plik.open("rb") as uchwyt:
            if re.match(rb"#!.*\b(bash|sh)\b", uchwyt.readline()):
                bez_rozszerzenia.append(nazwa)
    assert bez_rozszerzenia, "brak skryptów bez rozszerzenia — zmienił się układ repozytorium"
    assert [nazwa for nazwa in bez_rozszerzenia if nazwa not in krok] == []
