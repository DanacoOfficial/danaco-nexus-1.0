"""Akceptacja regulaminu: przełącznik, brzmienie pola i zapis w rejestrze zgód (``portal_zgody``).

Wymóg akceptacji włącza ``NEXUS_PORTAL_ZGODA_REGULAMINU=1``. Domyślnie jest wyłączony, bo brzmienie
pola czeka na przegląd prawny (``docs/zgodnosc/PROJEKT-1.4.md``): formularz rejestracji wygląda wtedy
jak dotąd, a serwer niczego nie wymaga. Po włączeniu rejestracja bez zaznaczonego pola kończy się
błędem 422, a zaznaczone pole zostawia wpis z wersjami dokumentów i dokładnym brzmieniem, które
klient widział — to samo, które interfejs dostaje z ``GET /api/portal/stan``.

Wersja i data regulaminu to te same stałe, z których korzysta poczta (``korespondencja``); test
pilnuje ich zgodności z ``frontend/src/portal/tresc-prawna.ts``. Polityka prywatności ma wspólny
numer wersji z regulaminem.

Z tych samych funkcji korzysta wejście bez rejestracji (``rodzaj="konto-probne"``) i zakup planu
(``"kasa"``, ``"natychmiastowe-wykonanie"``) — wpięcie tam należy do toru kont próbnych i płatności.
"""

from __future__ import annotations

import uuid
from typing import Any

from sqlalchemy.ext.asyncio import AsyncSession

from nexus.models.zgody import RODZAJE_ZGOD, PortalZgoda
from nexus.portal.formaty_poczty import NBSP
from nexus.portal.korespondencja import DOKUMENTY_PRAWNE, REGULAMIN_DATA, REGULAMIN_WERSJA
from nexus.portal.ustawienia import PortalSettings

#: Polityka prywatności ma własny numer (``WERSJE`` w tresc-prawna.ts) — zapis zgody pamięta oba.
POLITYKA_WERSJA: str = DOKUMENTY_PRAWNE["prywatnosc"]["wersja"]

#: Brzmienie pola akceptacji — projekt do przeglądu prawnego, nieopublikowany, dopóki przełącznik
#: jest wyłączony. Polityki prywatności się nie „akceptuje”: interfejs odsyła do niej osobnym zdaniem.
TRESC_AKCEPTACJI = "Akceptuję regulamin Danaco Nexus (wersja {wersja} z{nbsp}{data})."


class BrakAkceptacji(ValueError):
    """Rejestracja bez akceptacji regulaminu przy włączonym wymogu."""


def tresc_akceptacji() -> str:
    """Brzmienie pola z bieżącą wersją i datą regulaminu."""
    return TRESC_AKCEPTACJI.format(wersja=REGULAMIN_WERSJA, data=REGULAMIN_DATA, nbsp=NBSP)


def opis(portal: PortalSettings) -> dict[str, Any]:
    """Stan wymogu dla interfejsu: czy pole jest wymagane, wersja, data i brzmienie."""
    return {
        "wymagana": portal.zgoda_regulaminu,
        "wersja": REGULAMIN_WERSJA,
        "data": REGULAMIN_DATA,
        "tresc": tresc_akceptacji(),
    }


def sprawdz(portal: PortalSettings, zaakceptowano: bool) -> None:
    """Odmowa, gdy wymóg jest włączony, a klient nie zaznaczył pola."""
    if portal.zgoda_regulaminu and not zaakceptowano:
        raise BrakAkceptacji("Zaznacz akceptację regulaminu — bez niej nie założymy konta.")


async def zapisz(
    session: AsyncSession, user_id: uuid.UUID, rodzaj: str, tresc: str | None = None
) -> PortalZgoda:
    """Dopisuje zgodę konta z bieżącymi wersjami dokumentów (w transakcji wywołującego)."""
    if rodzaj not in RODZAJE_ZGOD:
        raise ValueError(f"Nieznany rodzaj zgody: {rodzaj}.")
    wpis = PortalZgoda(
        user_id=user_id,
        rodzaj=rodzaj,
        regulamin_wersja=REGULAMIN_WERSJA,
        polityka_wersja=POLITYKA_WERSJA,
        tresc=tresc if tresc is not None else tresc_akceptacji(),
    )
    session.add(wpis)
    return wpis
