# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/nexus_home/models/events_app.py
# Responsibility:   Implements events_app.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Kolejka zdarzeń konta Home do aplikacji platformy (``nexus_accounts.app_events``).

Umowa: ``umowy/konta/openapi.yaml``, webhook ``zdarzeniaKonta``. Wpis powstaje w tej samej transakcji co
zdarzenie konta (usunięcie konta, koniec zachowania danych po braku opłaty), więc zdarzenie nie może się
wydarzyć bez wpisu. Wiersz nie ma klucza obcego do ``portal_users``: po usunięciu konta ``sub`` jest potrzebny
już tylko aplikacjom.
"""

from __future__ import annotations

import uuid
from datetime import datetime
from typing import Any

from sqlalchemy import Boolean, Integer, String, Uuid
from sqlalchemy.orm import Mapped, mapped_column

from nexus_home.db import Base, JsonType, UtcDateTime, utcnow

CEL_NEXUS = "nexus"
CEL_SYNC = "sync"
CEL_MAIL = "mail"
CELE = (CEL_NEXUS, CEL_SYNC, CEL_MAIL)

#: Nazwy zdarzeń z umowy ``konta`` (pole ``zdarzenie`` treści webhooka).
TYP_KONTO_USUNIETE = "konto_usuniete"
TYP_DANE_PONAD_PLAN = "dane_ponad_plan_do_usuniecia"


class ZdarzenieAplikacji(Base):
    """Zdarzenie do jednej aplikacji: oczekujące (``wykonane_at`` puste) albo wykonane."""

    __tablename__ = "zdarzenia_aplikacji"

    # Identyfikator zdarzenia w treści webhooka (``id``): ten sam przy każdej próbie, aplikacja przetwarza go
    # idempotentnie.
    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    # Klucz odtwarzalny ze zdarzenia (cel, typ, konto, okres): ponowne zgłoszenie nie dubluje wpisu.
    klucz: Mapped[str] = mapped_column(String(160), unique=True)
    cel: Mapped[str] = mapped_column(String(10), index=True)
    typ: Mapped[str] = mapped_column(String(40))
    konto_id: Mapped[uuid.UUID] = mapped_column(Uuid, index=True)
    # Treść webhooka bez pól ``id``, ``zdarzenie`` i ``sub``, które wynikają z wiersza.
    tresc: Mapped[dict[str, Any]] = mapped_column(JsonType, default=dict)
    utworzone_at: Mapped[datetime] = mapped_column(UtcDateTime(), default=utcnow, index=True)
    nastepna_at: Mapped[datetime] = mapped_column(UtcDateTime(), default=utcnow, index=True)
    proby: Mapped[int] = mapped_column(Integer, default=0)
    ostatni_blad: Mapped[str] = mapped_column(String(300), default="")
    wykonane_at: Mapped[datetime | None] = mapped_column(UtcDateTime(), nullable=True, index=True)
    # Odmowa trwała aplikacji (400/404/410/422): wpis nie wraca do kolejki, a kontrola go zgłasza.
    odrzucone: Mapped[bool] = mapped_column(Boolean, default=False)


#: Kolumna dopisana do tabeli utworzonej przed wprowadzeniem odmów trwałych.
COLUMNS: list[tuple[str, str, str, str]] = [
    ("zdarzenia_aplikacji", "odrzucone", "BOOLEAN NOT NULL DEFAULT FALSE", "BOOLEAN NOT NULL DEFAULT 0"),
]

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
