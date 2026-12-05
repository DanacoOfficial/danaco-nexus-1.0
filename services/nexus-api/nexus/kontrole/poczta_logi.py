# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
"""Kontrola sprzątania dzienników serwera poczty (timer ``danaco-mail-logs-cleanup``)."""

from __future__ import annotations

import shutil
import subprocess

from nexus.config import Settings
from nexus.host_paths import host_dir
from nexus.kontrole import LEKKA, Check, kontrola

#: Dzienniki Stalwarta; bez tego katalogu serwera poczty na tym komputerze nie ma.
KATALOG_LOGOW = host_dir("NEXUS_MAIL_SERVER_DIR") / "logs"
TIMER = "danaco-mail-logs-cleanup.timer"
NAZWA = "sprzątanie dzienników poczty"


@kontrola(LEKKA, kolejnosc=124)
def check_poczta_logi(settings: Settings) -> Check:
    """Czy timer usuwający dzienniki poczty starsze niż 30 dni działa.

    Stalwart dzieli dzienniki codziennie, ale starych nie kasuje. Jednostki są w repozytorium
    (``deploy/poczta``), a instaluje je ``deploy/poczta/instaluj.sh`` — bez tego dzienniki z adresami
    nadawców i odbiorców rosną bez końca, wbrew okresowi przechowywania z polityki.
    """
    try:
        jest = KATALOG_LOGOW.is_dir()
    except PermissionError:
        # Katalog jest, tylko bez prawa odczytu dla tego konta (poczta ma własne konto usługi).
        jest = True
    except OSError:
        jest = False
    if not jest:
        return Check(NAZWA, True, "serwera poczty nie ma na tym komputerze")
    systemctl = shutil.which("systemctl")
    if systemctl is None:
        return Check(NAZWA, True, "nie sprawdzono (brak systemctl)", ostrzezenie=True)
    try:
        wynik = subprocess.run(  # noqa: S603 - stała lista argumentów
            [systemctl, "is-active", TIMER], capture_output=True, text=True, timeout=10, check=False
        )
    except (OSError, subprocess.TimeoutExpired) as blad:
        return Check(NAZWA, True, f"nie sprawdzono ({blad.__class__.__name__})", ostrzezenie=True)
    stan = wynik.stdout.strip() or "unknown"
    if stan == "active":
        return Check(NAZWA, True, f"{TIMER} aktywny (pliki starsze niż 30 dni znikają raz na dobę)")
    return Check(
        NAZWA,
        True,
        f"{TIMER}: {stan} — dzienniki poczty nie są sprzątane; "
        "zainstaluj jednostki deploy/poczta/instaluj.sh",
        ostrzezenie=True,
    )
