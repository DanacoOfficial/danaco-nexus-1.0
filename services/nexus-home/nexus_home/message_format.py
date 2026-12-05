# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/nexus_home/message_format.py
# Responsibility:   Implements message_format.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Formatowanie wartości wiadomości systemowych i kody wiadomości planów i płatności.

Czyste funkcje bez bazy i konfiguracji, wspólne dla płatności Nexus Home i poczty systemowej programu kont
(``nexus_accounts.mail.messages`` je eksportuje). Płatności nie importują programu kont: wiadomość składają
z kodu i zmiennych, a wysyłkę zleca ``nexus_home.account_directory.wyslij_raz``.
"""

from __future__ import annotations

from datetime import datetime
from zoneinfo import ZoneInfo

STREFA = ZoneInfo("Europe/Warsaw")
NBSP = " "
MIESIACE = (
    "stycznia",
    "lutego",
    "marca",
    "kwietnia",
    "maja",
    "czerwca",
    "lipca",
    "sierpnia",
    "września",
    "października",
    "listopada",
    "grudnia",
)

KOD_PLAN_AKTYWNY = "plan-aktywny"
KOD_ODNOWIENIE_ZAPOWIEDZ = "odnowienie-zapowiedz"
KOD_PLATNOSC_PRZYJETA = "platnosc-przyjeta"
KOD_PLATNOSC_NIEUDANA = "platnosc-nieudana"
KOD_REZYGNACJA = "rezygnacja-przyjeta"
KOD_PLAN_WZNOWIONY = "plan-wznowiony"
KOD_PLAN_ZAKONCZONY = "plan-zakonczony"
KOD_DOSTEP_KONCZY_SIE = "dostep-konczy-sie"
KOD_DOSTEP_WYCZERPANY = "dostep-wyczerpany"


def data_czas(chwila: datetime) -> str:
    """„28 września 2026, 14:05” w czasie polskim."""
    lokalnie = chwila.astimezone(STREFA)
    return f"{lokalnie.day}{NBSP}{MIESIACE[lokalnie.month - 1]} {lokalnie.year}, {lokalnie:%H:%M}"


def data(chwila: datetime) -> str:
    """„28 września 2026” w czasie polskim."""
    lokalnie = chwila.astimezone(STREFA)
    return f"{lokalnie.day}{NBSP}{MIESIACE[lokalnie.month - 1]} {lokalnie.year}"


def kwota(grosze: int, waluta: str = "pln") -> str:
    """„1 234,50 zł” — kwota w groszach z tysiącami oddzielonymi twardą spacją."""
    zlote, reszta = divmod(abs(int(grosze)), 100)
    znak = "-" if grosze < 0 else ""
    jednostka = "zł" if waluta.lower() == "pln" else waluta.upper()
    return f"{znak}{zlote:,}".replace(",", NBSP) + f",{reszta:02d}{NBSP}{jednostka}"

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
