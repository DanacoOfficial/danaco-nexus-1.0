# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/test_motion_backup.py
# Responsibility:   Implements test_motion_backup.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Kopia kodu referencyjnego pakietu ruchu w interfejsie nie rozjeżdża się z pakietem.

Karta kroku gra animacje z ``frontend/src/motion/states`` — kopii 1:1 ``motion/states/code``
(zmieniony jest tylko import i eksport modułu). Poprawka w pakiecie bez przeniesienia jej
do interfejsu oznaczałaby, że aplikacja pokazuje inny ruch niż specyfikacja. Test mieszka
tutaj, bo testy frontendu (Vite) nie mogą czytać plików spoza katalogu ``frontend``.
"""

from __future__ import annotations

import pytest
from product_root import product_root

KORZEN = product_root()


def _tresc_bez_naglowka_i_stopki(tekst: str) -> str:
    """Treść pliku bez nagłówka producenta (do pierwszego pustego wiersza) i bez stopki."""
    wiersze = tekst.splitlines(keepends=True)
    poczatek = next(numer for numer, wiersz in enumerate(wiersze) if not wiersz.strip()) + 1
    return "".join(wiersze[poczatek:-4])


@pytest.mark.parametrize("nazwa", ["motion.js", "tools.js", "states.css"])
def test_kopia_zawiera_niezmieniony_oryginal(nazwa: str) -> None:
    zrodlo = KORZEN / "marka" / "motion" / "states" / "code" / nazwa
    if not zrodlo.is_file():
        # Kod pakietu ruchu jest w gicie; nie ma go tylko w kopii źródeł poza repozytorium.
        pytest.skip("brak kodu pakietu ruchu marka/motion/states/code")
    oryginal = _tresc_bez_naglowka_i_stopki(zrodlo.read_text(encoding="utf-8"))
    kopia = (KORZEN / "frontend" / "src" / "motion" / "states" / nazwa).read_text(encoding="utf-8")
    assert len(oryginal) > 1000
    assert oryginal in kopia, f"frontend/src/motion/states/{nazwa} różni się od marka/motion/states/code/{nazwa}"  # noqa: E501

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
