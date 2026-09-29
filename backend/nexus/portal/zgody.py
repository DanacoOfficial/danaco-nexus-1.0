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
(``"kasa"``, ``"natychmiastowe-wykonanie"``): ten sam przełącznik wymaga przed kasą w module
Płatności obu pól (``opis_kasy``, ``sprawdz_kase``), a sesja kasy Stripe zbiera wtedy akceptację
regulaminu, NIP i adres nabywcy (``nexus.api.modules.platnosci``, S29).
"""

from __future__ import annotations

import uuid
from typing import Any

from sqlalchemy.ext.asyncio import AsyncSession

from nexus.models.zgody import RODZAJE_ZGOD, PortalZgoda
from nexus.portal.formaty_poczty import NBSP
from nexus.portal.korespondencja import REGULAMIN_DATA, REGULAMIN_WERSJA
from nexus.portal.ustawienia import PortalSettings

#: Polityka prywatności i regulamin mają wspólny numer (``WERSJA`` w tresc-prawna.ts).
POLITYKA_WERSJA = REGULAMIN_WERSJA

#: Brzmienie pola akceptacji — projekt do przeglądu prawnego, nieopublikowany, dopóki przełącznik
#: jest wyłączony. Polityki prywatności się nie „akceptuje”: interfejs odsyła do niej osobnym zdaniem.
TRESC_AKCEPTACJI = "Akceptuję regulamin Danaco Nexus (wersja {wersja} z{nbsp}{data})."

#: Żądanie rozpoczęcia świadczenia przed upływem terminu odstąpienia — drugie pole przed kasą
#: (S29). Brzmienie robocze z projektu 1.4 (``docs/zgodnosc/PROJEKT-1.4.md``, rozdz. 4), do opinii
#: prawnika (pytanie 1 z rozdz. 5: reżim odstąpienia i zapłata za część wykonaną).
TRESC_WYKONANIA = (
    "Chcę, żeby Danaco Nexus zaczął działać od razu, przed upływem 14 dni na odstąpienie od umowy. "
    "Wiem, że po pełnym wykonaniu usługi prawo odstąpienia wygaśnie, a jeśli odstąpię wcześniej, "
    "zapłacę za część usługi wykonaną do tej chwili."
)

#: Akceptacja regulaminu w kasie Stripe (``custom_text.terms_of_service_acceptance``): Markdown
#: z odsyłaczem do regulaminu portalu. Stripe pokazuje ją przy polu ``consent_collection``.
TRESC_KASY_STRIPE = "Akceptuję [regulamin Danaco Nexus]({adres})."


class BrakAkceptacji(ValueError):
    """Rejestracja albo zakup bez wymaganych pól przy włączonym wymogu."""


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


def opis_kasy(portal: PortalSettings) -> dict[str, Any]:
    """Pola przed kasą w module Płatności (S29): wymóg, wersja regulaminu i brzmienie obu pól."""
    return {
        "wymagana": portal.zgoda_regulaminu,
        "wersja": REGULAMIN_WERSJA,
        "data": REGULAMIN_DATA,
        "regulamin": tresc_akceptacji(),
        "wykonanie": TRESC_WYKONANIA,
    }


def sprawdz_kase(portal: PortalSettings, regulamin: bool, wykonanie: bool) -> None:
    """Odmowa zakupu bez obu pól przed kasą, gdy wymóg jest włączony."""
    if portal.zgoda_regulaminu and not (regulamin and wykonanie):
        raise BrakAkceptacji(
            "Zaznacz oba pola nad planami: akceptację regulaminu i zgodę na rozpoczęcie usługi od razu. "
            "Bez nich nie przejdziemy do płatności."
        )


def tresc_kasy_stripe(portal: PortalSettings) -> str:
    """Akceptacja regulaminu w kasie Stripe z odsyłaczem do regulaminu portalu."""
    return TRESC_KASY_STRIPE.format(adres=f"{portal.base_url}/portal/regulamin")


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
