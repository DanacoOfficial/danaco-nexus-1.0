# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
"""Kontrola dobowej kopii i kontroli certyfikatu poczty (timer ``danaco-mail-cert``).

Certyfikat ``mail.danaco-nexus.pl`` odnawia Caddy, a do Stalwarta kopiuje go ``danaco-mail-cert``:
po zdarzeniu ``.path`` oraz raz na dobę z timera, który sprawdza też porty poczty (``--check``).
Bez timera przeoczone zdarzenie albo odnowienie u zapasowego wystawcy zostawia Stalwarta ze starym
certyfikatem aż do jego wygaśnięcia, bez żadnego sygnału.
"""

from __future__ import annotations

import shutil
import subprocess
from pathlib import Path

from nexus.config import Settings
from nexus.host_paths import host_dir
from nexus.kontrole import LEKKA, Check, kontrola

#: Dane serwera poczty; bez tego katalogu serwera poczty na tym komputerze nie ma.
KATALOG_POCZTY = host_dir("NEXUS_MAIL_SERVER_DIR")
TIMER = "danaco-mail-cert.timer"
NAZWA = "certyfikat poczty"


@kontrola(LEKKA, kolejnosc=123)
def check_poczta_certyfikat(settings: Settings, katalog: Path = KATALOG_POCZTY) -> Check:
    try:
        jest = katalog.is_dir()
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
        return Check(NAZWA, True, f"{TIMER} aktywny (kopia i kontrola certyfikatu raz na dobę)")
    return Check(
        NAZWA,
        False,
        f"{TIMER}: {stan} — certyfikat poczty bez dobowej kopii i kontroli; zainstaluj jednostki "
        "deploy/poczta/instaluj.sh i włącz timer",
    )
