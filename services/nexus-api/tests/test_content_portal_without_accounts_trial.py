# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/test_content_portal_without_accounts_trial.py
# Responsibility:   Implements test_content_portal_without_accounts_trial.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Treści portalu (services/nexus-api/content/portal) bez konta próbnego, rejestracji i dawnych planów.

Bliźniak testu ``frontend/src/__tests__/without-accounts-trial.test.ts``: te same wzorce, bo materiały
portalu trafiają na stronę z bazy, a nie z kodu interfejsu.
"""

from __future__ import annotations

import re

from product_root import product_root

KATALOG = product_root() / "services/nexus-api/content/portal"
ZAKAZANE = (
    re.compile(r"wej(ście|scie)\s+bez\s+rejestracji", re.IGNORECASE),
    re.compile(r"wypróbuj\s+(nexusa\s+)?bez\s+rejestracji", re.IGNORECASE),
    re.compile(r"kont(o|a|em|ie)\s+próbn", re.IGNORECASE),
    re.compile(r"okres(ie|u)?\s+próbn", re.IGNORECASE),
    re.compile(r"dni\s+próbnych", re.IGNORECASE),
    re.compile(r"plan(ie|y|ach)?\s+(Osobist|Pro\b|Grup)"),
    re.compile(r"\]\(/wyprobuj\)|\]\(/portal/(regulamin|prywatnosc|cookies|kontakt)\)"),
)


def test_tresci_portalu_nie_wracaja_do_konta_probnego() -> None:
    pliki = sorted(KATALOG.glob("content-*/*.md"))
    assert len(pliki) > 10
    naruszenia = [
        f"{plik.relative_to(KATALOG)}: {wzor.pattern}"
        for plik in pliki
        for wzor in ZAKAZANE
        if wzor.search(plik.read_text(encoding="utf-8"))
    ]
    assert naruszenia == []

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
