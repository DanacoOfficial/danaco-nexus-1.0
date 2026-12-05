# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
"""Kopia kodu referencyjnego pakietu ruchu w interfejsie nie rozjeżdża się z pakietem.

Karta kroku gra animacje z ``frontend/src/ruch/stany`` — kopii 1:1 ``motion/stany/kod``
(zmieniony jest tylko import i eksport modułu). Poprawka w pakiecie bez przeniesienia jej
do interfejsu oznaczałaby, że aplikacja pokazuje inny ruch niż specyfikacja. Test mieszka
tutaj, bo testy frontendu (Vite) nie mogą czytać plików spoza katalogu ``frontend``.
"""

from __future__ import annotations

from pathlib import Path

import pytest

KORZEN = Path(__file__).resolve().parents[2]


@pytest.mark.parametrize("nazwa", ["ruch.js", "narzedzia.js", "stany.css"])
def test_kopia_zawiera_niezmieniony_oryginal(nazwa: str) -> None:
    zrodlo = KORZEN / "marka" / "motion" / "stany" / "kod" / nazwa
    if not zrodlo.is_file():
        # Kod pakietu ruchu jest w gicie; nie ma go tylko w kopii źródeł poza repozytorium.
        pytest.skip("brak kodu pakietu ruchu marka/motion/stany/kod")
    oryginal = zrodlo.read_text(encoding="utf-8")
    kopia = (KORZEN / "frontend" / "src" / "ruch" / "stany" / nazwa).read_text(encoding="utf-8")
    assert len(oryginal) > 1000
    assert oryginal in kopia, f"frontend/src/ruch/stany/{nazwa} różni się od marka/motion/stany/kod/{nazwa}"
