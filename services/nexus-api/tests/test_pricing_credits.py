# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/test_pricing_credits.py
# Responsibility:   Implements test_pricing_credits.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Cennik kredytów (decyzja właściciela 04.10.2026): zapis do pamięci modelu, dopłata czasowa
narzędzi i minuty maszyn wirtualnych — żadna praca nie zostaje bez ceny."""

from __future__ import annotations

from datetime import UTC, datetime, timedelta

import pytest

from nexus.payments import credits as kredyty
from nexus.payments.credits import WywolanieNarzedzia

T0 = datetime(2026, 10, 4, 12, 0, tzinfo=UTC)


def test_zapis_do_pamieci_modelu_jest_platny() -> None:
    # Pierwsza wiadomość w nowej rozmowie (przebieg z produkcji): dotąd 2 kredyty.
    uzycie = {"input_tokens": 2, "cache_creation_input_tokens": 40_866, "output_tokens": 334}
    assert kredyty.koszt_przebiegu(uzycie) == 43


@pytest.mark.parametrize(
    ("czas_ms", "kredyty_za_czas"),
    [(0, 0), (10_000, 0), (19_999, 0), (20_000, 1), (70_000, 6), (3_600_000, 359)],
)
def test_doplata_czasowa_za_pelne_10_s_ponad_10_s(czas_ms: int, kredyty_za_czas: int) -> None:
    assert kredyty.doplata_czasowa(czas_ms) == kredyty_za_czas


def test_narzedzie_z_tabeli_placi_wyzsza_z_dwoch_kwot() -> None:
    assert kredyty.koszt_narzedzi([WywolanieNarzedzia("upscale_image", 5_000)]) == 20
    assert kredyty.koszt_narzedzi([WywolanieNarzedzia("upscale_image", 400_000)]) == 39


def test_narzedzie_spoza_tabeli_placi_czasem_pracy() -> None:
    assert kredyty.koszt_narzedzi([WywolanieNarzedzia("run_program", 60_000)]) == 5
    assert kredyty.koszt_narzedzi([WywolanieNarzedzia("calendar_list", 300)]) == 0
    assert kredyty.koszt_narzedzi([WywolanieNarzedzia("generate_image", 403_300)]) == 39


def test_sama_nazwa_liczy_tylko_stawke_z_tabeli() -> None:
    assert kredyty.koszt_narzedzi(["upscale_image", "run_program"]) == 20


def test_maszyny_licza_rozpoczete_minuty_od_pierwszej_do_ostatniej_operacji() -> None:
    wywolania = [
        WywolanieNarzedzia("srodowisko", 500, T0, {"operacja": "instrukcja", "strefa": "windows"}),
        WywolanieNarzedzia("srodowisko", 20_000, T0, {"operacja": "start", "strefa": "windows"}),
        WywolanieNarzedzia(
            "srodowisko", 30_000, T0 + timedelta(seconds=90), {"operacja": "polecenie", "strefa": "windows"}
        ),
        WywolanieNarzedzia("srodowisko", 10_000, T0, {"operacja": "start", "strefa": "linux"}),
    ]
    # Windows: 120 s pracy = 2 minuty po 5; Linux: 10 s = rozpoczęta minuta po 2. Czas operacji
    # maszyny nie dolicza się drugi raz jako dopłata czasowa.
    assert kredyty.koszt_narzedzi(wywolania) == 2 * 5 + 1 * 2


def test_stawka_maszyny_ze_zmiennej_srodowiskowej(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("DANACO_NEXUS_1_CREDIT_MACHINE_WINDOWS", "7")
    wywolanie = WywolanieNarzedzia("srodowisko", 1_000, T0, {"operacja": "start", "strefa": "windows"})
    assert kredyty.koszt_narzedzi([wywolanie]) == 7

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
