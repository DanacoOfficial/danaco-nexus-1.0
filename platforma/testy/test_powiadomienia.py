"""Powiadomienie o awarii jednostki (platforma/kontrole/danaco-powiadom): najwyżej raz na okno na jednostkę.

Wysyłkę przez msmtp sprawdza próba na serwerze (OnFailure= → danaco-powiadom → mailpit,
platforma/kontrole/POWIADOMIENIA.md); tu — zachowanie bez sieci.
"""

from __future__ import annotations

import os
import subprocess
from pathlib import Path

SKRYPT = Path(__file__).resolve().parents[1] / "kontrole" / "danaco-powiadom"


def _powiadom(tmp_path: Path, *argumenty: str) -> subprocess.CompletedProcess[str]:
    srodowisko = {
        "PATH": os.environ["PATH"],
        "DANACO_POWIADOM_STAN": str(tmp_path / "stan"),
        # Konfiguracja, której nie ma: próba wysyłki kończyłaby się błędem msmtp.
        "DANACO_POWIADOM_MSMTP": str(tmp_path / "brak-msmtprc"),
        "DANACO_POWIADOM_ODSTEP_MIN": "60",
    }
    return subprocess.run(
        ["bash", str(SKRYPT), *argumenty], env=srodowisko, capture_output=True, text=True, check=False
    )


def test_druga_awaria_w_oknie_nie_wysyla_kolejnej_wiadomosci(tmp_path: Path) -> None:
    """Usługa z Restart= przechodzi przez „failed” przy każdym upadku — skrzynka dostaje jedną wiadomość."""
    (tmp_path / "stan").mkdir()
    (tmp_path / "stan" / "danaco-nexus-api.service").touch()

    wynik = _powiadom(tmp_path, "danaco-nexus-api.service")

    assert wynik.returncode == 0, wynik.stderr
    assert "pominięte" in wynik.stdout


def test_nieudana_wysylka_nie_zapisuje_znacznika(tmp_path: Path) -> None:
    """Znacznik powstaje dopiero po wysyłce — po awarii poczty następny upadek spróbuje ponownie."""
    wynik = _powiadom(tmp_path, "danaco-nexus-worker.service")

    assert wynik.returncode != 0
    assert not (tmp_path / "stan" / "danaco-nexus-worker.service").exists()


def test_bez_nazwy_jednostki_konczy_sie_bledem(tmp_path: Path) -> None:
    wynik = _powiadom(tmp_path)
    assert wynik.returncode != 0 and "Użycie" in wynik.stderr
