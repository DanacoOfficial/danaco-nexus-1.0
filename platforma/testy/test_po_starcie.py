# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
"""platforma/kontrole/po-starcie.sh: timery kontroli cyklicznej i poczty są obowiązkowe.

Skrypt ustawia własny PATH (/usr/sbin:/usr/bin…), więc atrapy systemctl się do niego nie wstrzyknie —
test czyta pętlę timerów. Brak timera kontroli nie może przejść bez sygnału (audyt 03.10.2026: jednostek
danaco-nexus-kontrola nie było na serwerze, a sprawdzenie milczało).
"""

from __future__ import annotations

import re
from pathlib import Path

SKRYPT = Path(__file__).resolve().parents[1] / "kontrole" / "po-starcie.sh"
OBOWIAZKOWE = (
    "danaco-nexus-monitor.timer",
    "danaco-mail-cert.timer",
    "danaco-mail-logs-cleanup.timer",
)


def test_timery_kontroli_i_poczty_sa_obowiazkowe() -> None:
    tresc = SKRYPT.read_text(encoding="utf-8")
    petla = re.search(r"for timer in (.*?); do\n(.*?)\n\s*done", tresc, flags=re.DOTALL)
    assert petla, "brak pętli timerów w po-starcie.sh"
    timery = petla.group(1).replace("\\\n", " ").split()
    assert set(OBOWIAZKOWE) <= set(timery)
    # Warunek „tylko gdy włączony” wyłączał sprawdzenie, gdy jednostki nie było wcale.
    assert "is-enabled" not in petla.group(2)
    assert re.fullmatch(r'\s*aktywna "\$timer"', petla.group(2))
