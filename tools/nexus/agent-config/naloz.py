#!/usr/bin/env python3
# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           tools/nexus/agent-config/naloz.py
# Responsibility:   Implements naloz.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Nakłada odstępstwa Nexusa (``overlays/<profil>.json``) na wynik generatora wtyczki (``database/``).

Wynik: ``nexus-<profil>.settings.json`` (plik ``--settings`` runnera) i ``nexus-<profil>.variables.txt``
(zmienne procesu CLI). Każde odstępstwo ma uzasadnienie w pliku nakładki (pole ``uzasadnienia``).
"""

import json
import sys
from pathlib import Path

TU = Path(__file__).resolve().parent


def main(profil: str) -> None:
    baza = json.loads((TU / "database" / f"nexus-{profil}.settings.json").read_text(encoding="utf-8"))
    nakladka = json.loads((TU / "overlays" / f"{profil}.json").read_text(encoding="utf-8"))
    for klucz, wartosc in nakladka.get("ustaw", {}).items():
        baza[klucz] = wartosc
    for sciezka in nakladka.get("usun", []):
        czesci = sciezka.split(".")
        wezel = baza
        for czesc in czesci[:-1]:
            wezel = wezel.get(czesc, {})
        wezel.pop(czesci[-1], None)
    deny = baza.setdefault("permissions", {}).setdefault("deny", [])
    deny += [regula for regula in nakladka.get("deny_dodaj", []) if regula not in deny]
    (TU / f"nexus-{profil}.settings.json").write_text(
        json.dumps(baza, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )
    zmienne = [
        wiersz
        for wiersz in (TU / "database" / f"nexus-{profil}.variables.txt").read_text(encoding="utf-8").splitlines()
        if wiersz.strip() and wiersz.split("=", 1)[0] not in nakladka.get("zmienne_usun", [])
    ]
    obecne = {wiersz.split("=", 1)[0] for wiersz in zmienne}
    zmienne += [f"{k}={v}" for k, v in nakladka.get("zmienne_ustaw", {}).items() if k not in obecne]
    (TU / f"nexus-{profil}.variables.txt").write_text("\n".join(zmienne) + "\n", encoding="utf-8")
    print(f"nexus-{profil}: nałożono {len(nakladka.get('uzasadnienia', {}))} odstępstw")


if __name__ == "__main__":
    for profil in sys.argv[1:] or ("chat", "code"):
        main(profil)

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
