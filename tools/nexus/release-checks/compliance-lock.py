# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           tools/nexus/release-checks/compliance-lock.py
# Responsibility:   Implements compliance-lock.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Czy środowisko Pythona wersji ma dokładnie pakiety z blokady backend/uv.lock.

    <python wersji> tools/nexus/release-checks/compliance-lock.py <eksport blokady> <uv pip freeze wersji>

Eksport to ``uv export --frozen --no-dev --no-emit-project --no-hashes``: pakiety ze znacznikami
platformy (``; sys_platform == 'win32'``). Znaczniki ocenia interpreter wersji, więc pakiety
Windows czy emscripten nie liczą się jako brakujące. Sam projekt (``danaco-nexus``) pomijamy —
instaluje się osobno, bez zależności. Kod 1 i lista różnic, gdy zbiory się rozchodzą.
"""

from __future__ import annotations

import sys
from pathlib import Path

from packaging.markers import Marker
from packaging.utils import canonicalize_name

PROJEKT = "danaco-nexus"


def z_eksportu(tekst: str) -> dict[str, str]:
    pakiety: dict[str, str] = {}
    for wiersz in tekst.splitlines():
        wiersz = wiersz.strip()
        if not wiersz or wiersz.startswith(("#", "-")):
            continue
        wymaganie, _, znacznik = wiersz.partition(";")
        if znacznik.strip() and not Marker(znacznik.strip()).evaluate():
            continue
        nazwa, _, wersja = wymaganie.partition("==")
        pakiety[canonicalize_name(nazwa.strip())] = wersja.strip()
    return pakiety


def z_zamrozenia(tekst: str) -> dict[str, str]:
    pakiety: dict[str, str] = {}
    for wiersz in tekst.splitlines():
        nazwa, rowne, wersja = wiersz.strip().partition("==")
        if rowne:
            pakiety[canonicalize_name(nazwa)] = wersja.strip()
    return pakiety


def roznice(blokada: dict[str, str], srodowisko: dict[str, str]) -> list[str]:
    wynik = []
    for nazwa in sorted(set(blokada) | set(srodowisko)):
        if nazwa == PROJEKT:
            continue
        w_blokadzie, w_srodowisku = blokada.get(nazwa), srodowisko.get(nazwa)
        if w_blokadzie != w_srodowisku:
            wynik.append(f"{nazwa}: blokada {w_blokadzie or '—'}, środowisko {w_srodowisku or '—'}")
    return wynik


def main(argumenty: list[str]) -> int:
    eksport, zamrozenie = (Path(sciezka).read_text(encoding="utf-8") for sciezka in argumenty)
    blokada = z_eksportu(eksport)
    lista = roznice(blokada, z_zamrozenia(zamrozenie))
    if lista:
        print("Środowisko wersji różni się od blokady backend/uv.lock:")
        print("\n".join(f"  {pozycja}" for pozycja in lista))
        return 1
    print(f"Środowisko wersji zgodne z blokadą: {len(blokada)} pakietów.")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
