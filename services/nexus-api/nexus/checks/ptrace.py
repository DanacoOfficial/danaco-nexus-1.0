# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/checks/ptrace.py
# Responsibility:   Implements ptrace.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Kontrola „ptrace”: procesy jednego konta nie czytają nawzajem swojej pamięci.

Zadania agenta, API i worker działają na jednym koncie usług. Przy ``kernel.yama.ptrace_scope = 0``
każdy proces tego konta może podpiąć się do innego (``ptrace``, ``/proc/<pid>/mem``) — także kod
uruchomiony przez agenta do procesu CLI silnika, który trzyma w pamięci token konta. Wartość 1
zostawia ``ptrace`` tylko rodzicowi wobec potomków. Ustawienie wdraża
``platforma/kontrole/sysctl-danaco-nexus.conf`` repozytorium głównego
(``/etc/sysctl.d/90-danaco-nexus.conf``).
"""

from __future__ import annotations

from pathlib import Path
from typing import TYPE_CHECKING

from nexus.checks import LEKKA, Check, kontrola

if TYPE_CHECKING:
    from nexus.config import Settings

NAZWA = "ptrace"
PLIK = Path("/proc/sys/kernel/yama/ptrace_scope")
WDROZENIE = "platforma/kontrole/sysctl-danaco-nexus.conf"


@kontrola(LEKKA, kolejnosc=38)
def sprawdz(settings: Settings, plik: Path | None = None) -> Check:
    sciezka = PLIK if plik is None else plik
    try:
        wartosc = int(sciezka.read_text(encoding="ascii").strip())
    except FileNotFoundError:
        return Check(
            NAZWA,
            False,
            f"brak {sciezka} (jądro bez modułu Yama) — procesy konta usług mogą czytać nawzajem swoją pamięć",
        )
    except (OSError, ValueError) as blad:
        return Check(NAZWA, False, f"nie da się odczytać {sciezka}: {blad}"[:300])
    if wartosc < 1:
        return Check(
            NAZWA,
            False,
            f"kernel.yama.ptrace_scope = {wartosc} — procesy konta usług mogą czytać nawzajem swoją pamięć "
            f"(tokeny silnika); wymagane ≥ 1 ({WDROZENIE})",
        )
    return Check(NAZWA, True, f"kernel.yama.ptrace_scope = {wartosc}")

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
