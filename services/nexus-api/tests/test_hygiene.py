# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/test_hygiene.py
# Responsibility:   Implements test_hygiene.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Higiena komentarzy w kodzie backendu: bez kodów roboczych i bez kroniki zmian.

Komentarz mówi, co kod robi i dlaczego — nie kiedy i przez kogo go zmieniono. Historia jest
w gicie i w CHANGELOG.md. Kody robocze w rodzaju „KR-2” nic czytelnikowi nie mówią, a daty,
decyzje z datą i nazwa dawnego serwera starzeją się razem z kodem, który opisują.

Wzorzec kroniki obejmuje daty w zapisie dd.mm.rrrr, „stary serwer” i nazwę serwera. Wyjątki są
jawne: to dane (komunikaty dziennika), nie komentarze, albo plik, którego nie wolno zmieniać.
"""

from __future__ import annotations

import re
from pathlib import Path

NEXUS = Path(__file__).resolve().parents[1] / "nexus"
KOD_ROBOCZY = re.compile(r"KR-[0-9]")
KRONIKA = re.compile(r"\b[0-9]{1,2}\.[01][0-9]\.20[0-9]{2}\b|stary serwer|ns[0-9]{6}")
PLIKI_TEKSTOWE = frozenset(
    {".py", ".mjs", ".js", ".json", ".html", ".txt", ".md", ".sql", ".css", ".toml", ".yaml", ".yml"}
)

#: Dopuszczone trafienia wzorca kroniki: (plik względem backend/nexus, fragment wiersza) → powód.
WYJATKI_KRONIKI: dict[tuple[str, str], str] = {
    ("payments/plans.py", "Cena (28.09.2026)"): "plik bez zmian z decyzji właściciela (plans.py)",
    ("payments/configuration.py", "pakiety kredytów wycofane 28.09.2026"): "komunikat dziennika",
    ("payments/events.py", "wycofane 28.09.2026 — kredytów nie dopisuję"): "komunikat dziennika",
    ("config.py", 'serwer: str = ""'): "domyślne DANACO_NEXUS_1_SERVER, jak w deploy/instalacja.sh",
}


def _pliki(wzor: str) -> list[Path]:
    return sorted(sciezka for sciezka in NEXUS.rglob(wzor) if "__pycache__" not in sciezka.parts)


def test_bez_kodow_roboczych() -> None:
    trafienia = []
    for plik in _pliki("*"):
        if plik.suffix not in PLIKI_TEKSTOWE or not plik.is_file():
            continue
        for numer, wiersz in enumerate(plik.read_text(encoding="utf-8", errors="replace").splitlines(), 1):
            if KOD_ROBOCZY.search(wiersz):
                trafienia.append(f"{plik.relative_to(NEXUS)}:{numer}: {wiersz.strip()}")
    assert not trafienia, "kod roboczy zamiast opisu słownego:\n" + "\n".join(trafienia)


def test_komentarze_bez_kroniki() -> None:
    trafienia = []
    for plik in _pliki("*.py"):
        sciezka = plik.relative_to(NEXUS).as_posix()
        for numer, wiersz in enumerate(plik.read_text(encoding="utf-8").splitlines(), 1):
            if not KRONIKA.search(wiersz):
                continue
            if any(sciezka == wyjatek and fragment in wiersz for wyjatek, fragment in WYJATKI_KRONIKI):
                continue
            trafienia.append(f"{sciezka}:{numer}: {wiersz.strip()}")
    assert not trafienia, (
        "data, „stary serwer” albo nazwa serwera w kodzie — komentarz ma opisywać stan obecny "
        "(historia jest w gicie), a dane dopisz do WYJATKI_KRONIKI z powodem:\n" + "\n".join(trafienia)
    )


def test_wzorce_lapia_kronike() -> None:
    """Wzorce łapią to, po co są, i nie łapią zwykłych liczb ani wersji."""
    assert KRONIKA.search("# wycofane 28.09.2026")
    assert KRONIKA.search("(układ ns123456)")
    assert KRONIKA.search("bez nich (stary serwer, rozwój)")
    assert not KRONIKA.search("wersja 1.28.2026-rc")
    assert not KRONIKA.search("kwota 28.50 zł")
    assert KOD_ROBOCZY.search("wyjście awaryjne KR-2")
    assert not KOD_ROBOCZY.search("KRS-0000123")

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
