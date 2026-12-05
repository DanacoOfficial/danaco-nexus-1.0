# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/portal/zgloszenia.py
# Responsibility:   Implements zgloszenia.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Zgłoszenia z formularza kontaktowego: powiadomienie zespołu i potwierdzenie dla nadawcy.

Formularz zapisywał zgłoszenie w bazie i odpowiadał „wysłano”, ale nikt się o nim nie
dowiadywał, dopóki nie zajrzał do panelu. Teraz po zapisie trafiają do kolejki poczty dwie
wiadomości: do zespołu (``DANACO_NEXUS_1_PORTAL_CONTACT_TEAM``, domyślnie adres pomocy) z Reply-To
nadawcy — odpowiedź w programie pocztowym idzie wprost do niego — i potwierdzenie dla nadawcy.

Potwierdzenie nie powtarza niczego, co wpisał nadawca (imienia, tematu, treści): formularz jest
publiczny, więc takie pole byłoby drogą do wysyłania cudzych treści z adresu Nexusa pod
dowolny adres. Treść zgłoszenia idzie wyłącznie do zespołu i nie trafia do dziennika.

Treści obu wiadomości są szablonami korespondencji stałej (``narzedzia/poczta``). Dopóki szablonu
nie ma w ``mail_templates``, wiadomość jest pomijana z ostrzeżeniem w dzienniku i w diagnostyce —
brak szablonu nie może zatrzymać przyjęcia zgłoszenia ani zapchać kolejki błędami.
"""

from __future__ import annotations

import logging
from datetime import datetime, timedelta
from typing import Any

from sqlalchemy import delete, func

from nexus.config import Settings
from nexus.db import Database, utcnow
from nexus.models.portal import PortalMessage
from nexus.portal import correspondence as korespondencja
from nexus.portal import formats_mail as formaty
from nexus.portal import queue_mail as kolejka_poczty
from nexus.portal.settings import portal_settings

logger = logging.getLogger(__name__)

KOD_ZESPOL = "kontakt-zespol"
KOD_POTWIERDZENIE = "kontakt-potwierdzenie"
#: Kategorie zgłoszeń w panelu (źródło wskaźników: zgłoszenia o zakresie pracy, zapytania firm).
KATEGORIE = ("pytanie", "zakres pracy", "firma", "płatności", "błąd", "inne")


def _zmienne(kod: str, dostepne: dict[str, Any]) -> dict[str, Any] | None:
    """Zmienne, których żąda szablon ``kod``; ``None``, gdy szablonu nie ma albo żąda nieznanej."""
    opis = korespondencja.metadane().get(kod)
    if opis is None:
        logger.warning("Brak szablonu wiadomości %s — wiadomość po zgłoszeniu pominięta.", kod)
        return None
    brak = [nazwa for nazwa in opis["zmienne"] if nazwa not in dostepne]
    if brak:
        logger.error("Szablon %s żąda zmiennych spoza zgłoszenia: %s — wiadomość pominięta.", kod, brak)
        return None
    return {nazwa: dostepne[nazwa] for nazwa in opis["zmienne"]}


async def po_zgloszeniu(settings: Settings, database: Database, zgloszenie: PortalMessage) -> list[str]:
    """Kolejkuje wiadomość do zespołu i potwierdzenie dla nadawcy; zwraca kody dodanych wiadomości."""
    portal = portal_settings(settings)
    kiedy = formaty.data_czas(zgloszenie.created_at or utcnow())
    dodane: list[str] = []
    zespol = portal.kontakt_zespol
    if zespol:
        zmienne = _zmienne(
            KOD_ZESPOL,
            {
                "email": zespol,
                "imie": "",
                "nadawca_imie": zgloszenie.name,
                "nadawca_email": zgloszenie.email,
                "temat_zgloszenia": zgloszenie.subject,
                "tresc_zgloszenia": zgloszenie.body,
                "kiedy": kiedy,
                "link_panelu": f"{portal.adres_aplikacji}/portal/admin",
            },
        )
        if zmienne is not None and await kolejka_poczty.zakolejkuj(
            database,
            KOD_ZESPOL,
            zespol,
            {**zmienne, kolejka_poczty.ZMIENNA_ODPOWIEDZ_DO: zgloszenie.email},
            f"{KOD_ZESPOL}:{zgloszenie.id}",
        ):
            dodane.append(KOD_ZESPOL)
    potwierdzenie = {
        "email": zgloszenie.email,
        "imie": "",
        "kiedy": kiedy,
        "czas_odpowiedzi": portal.kontakt_czas_odpowiedzi,
    }
    zmienne = _zmienne(KOD_POTWIERDZENIE, potwierdzenie)
    if zmienne is not None and await kolejka_poczty.zakolejkuj(
        database, KOD_POTWIERDZENIE, zgloszenie.email, zmienne, f"{KOD_POTWIERDZENIE}:{zgloszenie.id}"
    ):
        dodane.append(KOD_POTWIERDZENIE)
    return dodane


async def usun_obsluzone(settings: Settings, database: Database, teraz: datetime | None = None) -> int:
    """Usuwa zgłoszenia obsłużone dawniej niż ``DANACO_NEXUS_1_PORTAL_CONTACT_RETENTION_DAYS`` dni.

    Krok pętli procesu roboczego tylko na produkcji (wspólna baza z przedsionkiem). Liczy się
    data odpowiedzi (bez niej — data zgłoszenia); zgłoszenie bez odpowiedzi zostaje, dopóki ktoś
    go nie obsłuży. Okres 0 (bez decyzji właściciela) — nic nie znika.
    """
    dni = portal_settings(settings).kontakt_przechowanie_dni
    if dni <= 0:
        return 0
    granica = (teraz or utcnow()) - timedelta(days=dni)
    async with database.session() as session:
        wynik = await session.execute(
            delete(PortalMessage).where(
                PortalMessage.handled.is_(True),
                func.coalesce(PortalMessage.odpowiedziano_at, PortalMessage.created_at) < granica,
            )
        )
    usuniete = wynik.rowcount or 0
    if usuniete:
        logger.info("Usunięto obsłużone zgłoszenia kontaktowe starsze niż %d dni: %d", dni, usuniete)
    return usuniete


def brakujace_szablony() -> list[str]:
    """Kody wiadomości zgłoszeń, których szablonów jeszcze nie ma (dla diagnostyki)."""
    dostepne = set(korespondencja.kody())
    return [kod for kod in (KOD_ZESPOL, KOD_POTWIERDZENIE) if kod not in dostepne]

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
