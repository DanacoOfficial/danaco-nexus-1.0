"""Sumy programów agenta w rejestrze katalogu: skrypt Operatora i kontrola doctor."""

from __future__ import annotations

import importlib.util
import json
import os
import stat
import subprocess
import sys
from pathlib import Path
from types import ModuleType

import pytest

from nexus.config import KATALOG_PLATFORMY, Settings
from nexus.kontrole import CIEZKA, odkryj, sumy_programow

SKRYPT = KATALOG_PLATFORMY / "kontrole" / "sumy-programow.py"


def _katalog(tmp_path: Path) -> tuple[Path, Path, Path]:
    """Rejestr z dwoma programami: plik wykonywalny i katalog (jak SDK)."""
    program = tmp_path / "bin" / "narzedzie"
    program.parent.mkdir()
    program.write_text("#!/bin/sh\necho 1\n", encoding="utf-8")
    program.chmod(0o755)
    sdk = tmp_path / "sdk"
    (sdk / "lib").mkdir(parents=True)
    (sdk / "lib" / "a.so").write_bytes(b"\x7fELF")
    rejestr = tmp_path / "rejestr"
    rejestr.mkdir()
    wpis = {"polecenie": "narzedzie", "sciezka": str(program), "proba": "narzedzie", "kategoria": "kod",
            "do_czego": "próba", "kiedy_uzywac": "próba"}
    sdk_wpis = {**wpis, "polecenie": "sdk", "sciezka": str(sdk)}
    dzial = {"dzial": "kod", "narzedzia": [wpis, sdk_wpis]}
    (rejestr / "kod.json").write_text(json.dumps(dzial), encoding="utf-8")
    return rejestr, program, sdk


def _skrypt(rejestr: Path, *argumenty: str) -> subprocess.CompletedProcess[str]:
    return subprocess.run(
        [sys.executable, str(SKRYPT), "--rejestr", str(rejestr), *argumenty],
        capture_output=True,
        text=True,
        check=False,
    )


def test_wpisz_sprawdz_i_braki(tmp_path: Path) -> None:
    rejestr, program, sdk = _katalog(tmp_path)
    assert _skrypt(rejestr, "braki").returncode == 1
    assert _skrypt(rejestr, "wpisz", "--wersja", "narzedzie=1.2", "--wersja", "sdk=36").returncode == 0
    wpisy = json.loads((rejestr / "kod.json").read_text(encoding="utf-8"))["narzedzia"]
    assert all(len(w["sha256"]) == 64 for w in wpisy) and [w["wersja"] for w in wpisy] == ["1.2", "36"]
    assert _skrypt(rejestr, "braki").returncode == 0
    assert _skrypt(rejestr, "sprawdz").returncode == 0

    # Zmiana jednego bajtu w pliku programu i w pliku katalogu — obie wychodzą.
    program.write_text("#!/bin/sh\necho 2\n", encoding="utf-8")
    (sdk / "lib" / "a.so").write_bytes(b"\x7fELG")
    wynik = _skrypt(rejestr, "sprawdz")
    assert wynik.returncode == 1 and "narzedzie:" in wynik.stdout and "sdk:" in wynik.stdout


def _server_layout(rejestr: Path) -> Path:
    """Kopia rejestru z fixture w układzie plików serwera (``catalog/registry``: ``tools``, ``command``,
    ``path``, ``category``) — tak czyta go Nexus; skrypt Operatora pracuje na układzie fixture."""
    kopia = rejestr.parent / "registry"
    kopia.mkdir(exist_ok=True)
    pola = {"polecenie": "command", "sciezka": "path", "kategoria": "category"}
    for plik in rejestr.glob("*.json"):
        dane = json.loads(plik.read_text(encoding="utf-8"))
        wpisy = [
            {pola.get(klucz, klucz): wartosc for klucz, wartosc in wpis.items()} for wpis in dane["narzedzia"]
        ]
        tresc = json.dumps({"category": dane["dzial"], "tools": wpisy})
        (kopia / plik.name).write_text(tresc, encoding="utf-8")
    return kopia


def test_kontrola_doctor_wykrywa_zmiane_pliku(tmp_path: Path) -> None:
    rejestr, program, _ = _katalog(tmp_path)
    przed = sumy_programow.sprawdz(Settings(), rejestr=_server_layout(rejestr))
    assert przed.ok and przed.ostrzezenie and "z sumą 0 z 2" in przed.detail

    assert _skrypt(rejestr, "wpisz").returncode == 0
    zgodne = sumy_programow.sprawdz(Settings(), rejestr=_server_layout(rejestr))
    assert zgodne.ok and not zgodne.ostrzezenie and "katalogi: 1" in zgodne.detail

    program.write_text("#!/bin/sh\necho podmieniony\n", encoding="utf-8")
    po = sumy_programow.sprawdz(Settings(), rejestr=_server_layout(rejestr))
    assert not po.ok and "narzedzie" in po.detail


def _modul_skryptu() -> ModuleType:
    spec = importlib.util.spec_from_file_location("sumy_programow_skrypt", SKRYPT)
    assert spec is not None and spec.loader is not None
    modul = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(modul)
    return modul


def test_root_utwardza_tylko_katalog_programow_i_da_sie_cofnac(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    """``wpisz --root`` nie dotyka plików spoza katalogu programów ani plików z setuid (weryfikacja rundy 8):
    chown zdjąłby setuid z programów systemowych (np. /usr/bin/mount) — a zmianę da się cofnąć z dziennika."""
    skrypt = _modul_skryptu()
    programy = tmp_path / "programy"
    monkeypatch.setattr(skrypt, "KORZENIE_UTWARDZANE", (programy,))
    wolany: list[tuple[str, int, int]] = []
    monkeypatch.setattr(os, "chown", lambda sciezka, uid, gid, **_: wolany.append((str(sciezka), uid, gid)))

    def program(sciezka: Path, tryb: int) -> Path:
        sciezka.parent.mkdir(parents=True, exist_ok=True)
        sciezka.write_text("#!/bin/sh\n", encoding="utf-8")
        sciezka.chmod(tryb)
        return sciezka

    zwykly = program(programy / "bin" / "narzedzie", 0o775)
    z_setuid = program(programy / "bin" / "z-setuid", 0o4755)
    systemowy = program(tmp_path / "usr" / "bin" / "systemowy", 0o775)
    rejestr = tmp_path / "rejestr"
    rejestr.mkdir()
    wpisy = [{"polecenie": p.name, "sciezka": str(p)} for p in (zwykly, z_setuid, systemowy)]
    (rejestr / "kod.json").write_text(json.dumps({"dzial": "kod", "narzedzia": wpisy}), encoding="utf-8")
    (rejestr / "kod.json").chmod(0o664)
    dziennik = tmp_path / "utwardzenie" / "proba.jsonl"

    assert skrypt.wpisz(rejestr, set(), {}, True, dziennik) == 0
    assert wolany == [(str(zwykly.resolve()), 0, 0)]
    assert stat.S_IMODE(zwykly.stat().st_mode) == 0o755
    assert stat.S_IMODE(z_setuid.stat().st_mode) == 0o4755, "setuid zostaje"
    assert stat.S_IMODE(systemowy.stat().st_mode) == 0o775, "plik spoza katalogu programów bez zmian"
    [zapis] = [json.loads(w) for w in dziennik.read_text(encoding="utf-8").splitlines()]
    oczekiwany = {"sciezka": str(zwykly.resolve()), "uid": os.getuid(), "gid": os.getgid(), "tryb": "0o775"}
    assert zapis == oczekiwany
    # Plik rejestru zachowuje tryb, a jego poprzednia treść leży obok dziennika.
    assert stat.S_IMODE((rejestr / "kod.json").stat().st_mode) == 0o664
    assert len(list(dziennik.parent.glob("kod.json.przed-*"))) == 1

    wolany.clear()
    assert skrypt.cofnij(dziennik) == 0
    assert wolany == [(str(zwykly.resolve()), os.getuid(), os.getgid())]
    assert stat.S_IMODE(zwykly.stat().st_mode) == 0o775


def test_suma_katalogu_bez_pamieci_podrecznej_pythona(tmp_path: Path) -> None:
    """``__pycache__`` i ``*.pyc`` powstają w katalogach programów same — nie są zmianą programu."""
    skrypt = _modul_skryptu()
    _, _, sdk = _katalog(tmp_path)
    przed = skrypt.suma(sdk)
    (sdk / "lib" / "__pycache__").mkdir()
    (sdk / "lib" / "__pycache__" / "modul.cpython-313.pyc").write_bytes(b"\x00")
    (sdk / "lib" / "stary.pyc").write_bytes(b"\x00")
    assert skrypt.suma(sdk) == przed


def test_w_rejestrze_kontroli_jako_ciezka() -> None:
    """Liczy sumy ponad tysiąca plików — nie w kontroli cyklicznej co kilka minut."""
    kontrole, bledy = odkryj()
    assert not bledy
    [pozycja] = [k for k in kontrole if k.zrodlo == "nexus.kontrole.sumy_programow"]
    assert pozycja.rodzaj == CIEZKA
