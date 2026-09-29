"""Dokumentacja operacyjna opisuje układ ns341156, a nie dawny układ katalogu projektu (Z78).

README i skrypty wdrożenia były pisane dla starego serwera (konto danaco-serwis, systemd użytkownika,
katalog danych dane/app) i po przeprowadzce 28.09.2026 prowadziły administratora w złe miejsca.
Wzorce z kryterium Z78; ``deploy/wydania/README.md`` dochodzi do listy po poprawce w torze wydań.
"""

from __future__ import annotations

import re
from pathlib import Path

import pytest

KORZEN = Path(__file__).resolve().parents[2]
PLIKI = [KORZEN / "README.md", *sorted((KORZEN / "deploy").glob("*.sh"))]
WZORCE = re.compile(
    r"danaco-serwis|systemctl --user|dane/app/|programy/node/bin/claude|Java 17|dane-przedsionek"
    r"|ok\. 540|jeden użytkownik \(administrator\)|siedem kroków"
)


@pytest.mark.parametrize("plik", PLIKI, ids=lambda p: str(p.relative_to(KORZEN)))
def test_bez_opisu_dawnego_ukladu(plik: Path) -> None:
    trafienia = [
        f"{numer}: {wiersz.strip()}"
        for numer, wiersz in enumerate(plik.read_text(encoding="utf-8").splitlines(), 1)
        if WZORCE.search(wiersz)
    ]
    assert not trafienia, "\n".join(trafienia)


def test_stan_obecny_i_dziennik_zmian() -> None:
    stan = (KORZEN / "docs/architektura/STAN-OBECNY.md").read_text(encoding="utf-8")
    assert "2026-09-21" not in stan
    sekcje = re.findall(r"^## ", (KORZEN / "CHANGELOG.md").read_text(encoding="utf-8"), re.M)
    assert len(sekcje) >= 2


def test_runbook_odtworzenia_odsyla_do_protokolu_proby() -> None:
    readme = (KORZEN / "README.md").read_text(encoding="utf-8")
    assert "deploy/serwer/PROBA-ODTWORZENIA.md" in readme
    runbook = (KORZEN / "deploy/serwer/PROBA-ODTWORZENIA.md").read_text(encoding="utf-8")
    assert "Protokół" in runbook or "protokół" in runbook
