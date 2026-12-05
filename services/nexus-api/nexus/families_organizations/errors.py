# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/families_organizations/errors.py
# Responsibility:   Implements errors.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Błąd operacji na rodzinie albo organizacji z kodem HTTP i komunikatem dla człowieka."""

from __future__ import annotations


class BladNadzoru(Exception):
    """Odmowa operacji; ``kod`` jest stały i czytelny dla maszyn, ``komunikat`` trafia do użytkownika."""

    def __init__(self, status: int, kod: str, komunikat: str, pola: dict[str, str] | None = None) -> None:
        super().__init__(komunikat)
        self.status = status
        self.kod = kod
        self.komunikat = komunikat
        self.pola = pola or {}

    def jako_slownik(self) -> dict[str, object]:
        tresc: dict[str, object] = {"kod": self.kod, "komunikat": self.komunikat}
        if self.pola:
            tresc["pola"] = self.pola
        return tresc


def nie_znaleziono(rzecz: str) -> BladNadzoru:
    return BladNadzoru(404, "nie_znaleziono", f"{rzecz} nie istnieje albo nie masz do niej dostępu.")


def brak_uprawnien(komunikat: str) -> BladNadzoru:
    return BladNadzoru(403, "brak_uprawnien", komunikat)


def konflikt(kod: str, komunikat: str) -> BladNadzoru:
    return BladNadzoru(409, kod, komunikat)

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
