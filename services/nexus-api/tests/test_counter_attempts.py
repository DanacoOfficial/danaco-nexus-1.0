# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/test_counter_attempts.py
# Responsibility:   Implements test_counter_attempts.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Licznik nieudanych prób w Valkey: blokada po limicie, zerowanie po sukcesie, rezerwa w pamięci bez
Valkey."""

from __future__ import annotations

from typing import Any

from nexus.counter_attempts import LicznikProb


class AtrapaValkey:
    """Minimalny Valkey: licznik z `incr`/`get`/`delete`; skrypt zliczający rejestruje `register_script`."""

    def __init__(self) -> None:
        self.dane: dict[str, int] = {}

    def register_script(self, _tresc: str) -> Any:
        async def skrypt(keys: list[str], args: list[int]) -> int:
            self.dane[keys[0]] = self.dane.get(keys[0], 0) + 1
            return self.dane[keys[0]]

        return skrypt

    async def get(self, klucz: str) -> bytes | None:
        return str(self.dane[klucz]).encode() if klucz in self.dane else None

    async def delete(self, klucz: str) -> None:
        self.dane.pop(klucz, None)


async def test_licznik_w_valkey_blokuje_po_limicie_i_zeruje_po_sukcesie() -> None:
    licznik = LicznikProb("redis://atrapa", "kontakt", 2)
    atrapa = AtrapaValkey()
    licznik._klient = atrapa
    licznik._skrypt = atrapa.register_script("")

    assert await licznik.zablokowany("203.0.113.1") is False
    await licznik.porazka("203.0.113.1")
    assert await licznik.zablokowany("203.0.113.1") is False
    await licznik.porazka("203.0.113.1")
    assert await licznik.zablokowany("203.0.113.1") is True
    assert await licznik.zablokowany("203.0.113.2") is False, "inny adres ma osobny licznik"
    assert "nexus:proby:kontakt:203.0.113.1" in atrapa.dane

    await licznik.sukces("203.0.113.1")
    assert await licznik.zablokowany("203.0.113.1") is False


async def test_licznik_bez_valkey_liczy_w_pamieci_procesu() -> None:
    licznik = LicznikProb("", "kontakt", 2)
    await licznik.porazka("203.0.113.3")
    await licznik.porazka("203.0.113.3")
    assert await licznik.zablokowany("203.0.113.3") is True


async def test_niedostepny_valkey_nie_odcina_formularza() -> None:
    class Zepsuty:
        async def get(self, _klucz: str) -> None:
            raise ConnectionError("Valkey nie odpowiada")

    licznik = LicznikProb("redis://atrapa", "kontakt", 1)
    licznik._klient = Zepsuty()
    assert await licznik.zablokowany("203.0.113.4") is False

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
