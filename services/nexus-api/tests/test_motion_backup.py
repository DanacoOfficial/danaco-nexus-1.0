# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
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


@pytest.mark.parametrize("nazwa", ["motion.js", "tools.js", "states.css"])
def test_kopia_zawiera_niezmieniony_oryginal(nazwa: str) -> None:
    zrodlo = KORZEN / "marka" / "motion" / "states" / "code" / nazwa
    if not zrodlo.is_file():
        # Kod pakietu ruchu jest w gicie; nie ma go tylko w kopii źródeł poza repozytorium.
        pytest.skip("brak kodu pakietu ruchu marka/motion/states/code")
    # Pierwsze trzy wiersze to nagłówek licencyjny; kopia wstawia po nim własny komentarz.
    oryginal = "".join(zrodlo.read_text(encoding="utf-8").splitlines(keepends=True)[3:])
    kopia = (KORZEN / "frontend" / "src" / "motion" / "states" / nazwa).read_text(encoding="utf-8")
    assert len(oryginal) > 1000
    assert oryginal in kopia, f"frontend/src/motion/states/{nazwa} różni się od marka/motion/states/code/{nazwa}"  # noqa: E501
