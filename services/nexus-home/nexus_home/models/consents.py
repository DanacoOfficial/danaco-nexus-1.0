# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/nexus_home/models/consents.py
# Responsibility:   Implements consents.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Rejestr zgód: akceptacja regulaminu przy zakładaniu konta, a dalej — przy zakupie planu.

Wpis mówi, kto, kiedy i na jakie brzmienie się zgodził, z wersjami regulaminu i polityki
prywatności z chwili zgody. Dokumenty platformy są pod adresami ``/terms`` i ``/privacy``
w Nexus Home, a ich wersje wynikają z ``deploy/documents/content.json`` (``nexus_home.documents``). Wpisy
zapisuje ``nexus_accounts.consents`` przy rejestracji i przed kasą. Wpisów się nie zmienia: nowa
wersja dokumentów to nowy wpis, a nie nadpisanie starego — tak zostaje ślad, na jakich warunkach
zawarto umowę. Wpisy znikają razem z kontem (``konta.usun_konto``, a w PostgreSQL także
``ON DELETE CASCADE``).
"""

from __future__ import annotations

import uuid
from datetime import datetime

from sqlalchemy import ForeignKey, String, Text, Uuid
from sqlalchemy.orm import Mapped, mapped_column

from nexus_home.db import Base, UtcDateTime, utcnow

#: Rodzaje zgód. „rejestracja” to akceptacja warunków świadczenia usługi przy zakładaniu konta,
#: a „powierzenie” — akceptacja umów powierzenia przetwarzania danych podmiotów przetwarzających;
#: „kasa” i „natychmiastowe-wykonanie” zapisuje zakup planu (akceptacja regulaminu przed kasą
#: i żądanie rozpoczęcia świadczenia przed upływem terminu odstąpienia).
RODZAJE_ZGOD = ("rejestracja", "powierzenie", "kasa", "natychmiastowe-wykonanie", "kwota-brutto")


class PortalZgoda(Base):
    """Jedna zgoda konta: rodzaj, wersje dokumentów i brzmienie, które zobaczył klient."""

    __tablename__ = "portal_zgody"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("portal_users.id", ondelete="CASCADE"), index=True
    )
    rodzaj: Mapped[str] = mapped_column(String(40))
    regulamin_wersja: Mapped[str] = mapped_column(String(20))
    polityka_wersja: Mapped[str] = mapped_column(String(20))
    tresc: Mapped[str] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(UtcDateTime(), default=utcnow)

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
