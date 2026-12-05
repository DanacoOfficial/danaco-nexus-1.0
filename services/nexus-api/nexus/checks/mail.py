# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/checks/mail.py
# Responsibility:   Implements mail.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Kontrola poczty formularza kontaktowego: czy zgłoszenie powiadamia zespół i nadawcę."""

from __future__ import annotations

from nexus.checks import LEKKA, Check, kontrola
from nexus.config import Settings


@kontrola(LEKKA, kolejnosc=122)
def check_formularz_kontaktowy(settings: Settings) -> Check:
    """Zgłoszenie z formularza ma dać dwie wiadomości: do zespołu i potwierdzenie dla nadawcy.

    Bez szablonów (``narzedzia/poczta``) zgłoszenia trafiają tylko do panelu — nikt się o nich nie
    dowiaduje, dopóki tam nie zajrzy. To ostrzeżenie, nie błąd: formularz działa.
    """
    from nexus.portal.settings import portal_settings
    from nexus.portal.zgloszenia import brakujace_szablony

    portal = portal_settings(settings)
    brak = brakujace_szablony()
    if brak:
        return Check(
            "formularz kontaktowy",
            True,
            f"brak szablonów {', '.join(brak)} (narzedzia/poczta) — zgłoszenia widać tylko w panelu",
            ostrzezenie=True,
        )
    czas = portal.kontakt_czas_odpowiedzi or "bez deklarowanego czasu odpowiedzi"
    return Check("formularz kontaktowy", True, f"powiadomienia na {portal.kontakt_zespol}; odpowiedź: {czas}")

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
