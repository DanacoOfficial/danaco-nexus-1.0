"""Wiadomości e-mail o planie i płatnościach: zakup, odnowienie, nieudana płatność, rezygnacja,
koniec planu i wyczerpany dostęp.

Wiadomość powstaje w kolejce poczty systemowej (``nexus_home.poczta.kolejka``) z kluczem zdarzenia,
więc ponowione zdarzenie Stripe albo ponowione obciążenie nie wysyła jej drugi raz. Błąd kolejkowania
nie przerywa obsługi zdarzenia: płatność i przydział są ważniejsze od powiadomienia, błąd idzie do dziennika.
"""

from __future__ import annotations

import logging
import uuid
from datetime import UTC, datetime
from typing import Any

from nexus_home.db import Database
from nexus_home.models.konta import PortalUser
from nexus_home.platnosci.plany import pozycja_katalogu
from nexus_home.poczta import kolejka, wiadomosci

logger = logging.getLogger(__name__)

OPISY_OKRESU = {"miesiac": "miesięcznie", "rok": "rocznie"}


def nazwa_planu(kod: str) -> str:
    pozycja = pozycja_katalogu(kod)
    return pozycja.nazwa if pozycja else kod


def kwota_faktury(faktura: dict[str, Any]) -> int:
    """Kwota brutto faktury w groszach: zapłacona, a bez niej łączna."""
    for pole in ("amount_paid", "total", "amount_due"):
        wartosc = faktura.get(pole)
        if isinstance(wartosc, int) and not isinstance(wartosc, bool):
            return wartosc
    return 0


def koniec_okresu_faktury(faktura: dict[str, Any]) -> datetime | None:
    """Koniec okresu opłaconego fakturą: najpóźniejszy koniec jej pozycji bez zwrotów."""
    konce = [
        int(((wpis or {}).get("period") or {}).get("end") or 0)
        for wpis in ((faktura.get("lines") or {}).get("data")) or []
        if not (isinstance((wpis or {}).get("amount"), int | float) and (wpis or {})["amount"] < 0)
    ]
    koniec = max(konce, default=0)
    return datetime.fromtimestamp(koniec, UTC) if koniec else None


async def _wyslij(
    database: Database, konto: uuid.UUID, klucz: str, kod: str, zmienne: dict[str, Any]
) -> None:
    """Kolejkuje wiadomość dla konta z adresem i imieniem z jego profilu; błąd idzie do dziennika."""
    try:
        async with database.session() as session:
            user = await session.get(PortalUser, konto)
        if user is None:
            return
        pelne = {"email": user.email, "imie": wiadomosci.imie(user.name), **zmienne}
        await kolejka.zakolejkuj_raz(database, klucz, kod, user.email, pelne, konto_id=user.id)
    except Exception:  # noqa: BLE001 - powiadomienie nie może cofnąć obsługi płatności
        logger.exception("Nie zakolejkowano wiadomości %s (%s)", kod, klucz)


async def zakup_planu(
    database: Database, konto: uuid.UUID, faktura: dict[str, Any], plan_kod: str, okres: str
) -> None:
    """Plan opłacony pierwszą fakturą albo zmieniony w trakcie okresu."""
    koniec = koniec_okresu_faktury(faktura)
    await _wyslij(
        database,
        konto,
        f"plan-aktywny:{faktura.get('id')}",
        wiadomosci.KOD_PLAN_AKTYWNY,
        {
            "nazwa_planu": nazwa_planu(plan_kod),
            "okres": OPISY_OKRESU.get(okres, ""),
            "kwota": wiadomosci.kwota(kwota_faktury(faktura), str(faktura.get("currency") or "pln")),
            "numer_faktury": str(faktura.get("number") or ""),
            "do_kiedy": wiadomosci.data(koniec) if koniec else "",
        },
    )


async def odnowienie_planu(
    database: Database, konto: uuid.UUID, faktura: dict[str, Any], plan_kod: str
) -> None:
    koniec = koniec_okresu_faktury(faktura)
    await _wyslij(
        database,
        konto,
        f"platnosc-przyjeta:{faktura.get('id')}",
        wiadomosci.KOD_PLATNOSC_PRZYJETA,
        {
            "opis": f"odnowienie planu {nazwa_planu(plan_kod)}",
            "kwota": wiadomosci.kwota(kwota_faktury(faktura), str(faktura.get("currency") or "pln")),
            "numer_faktury": str(faktura.get("number") or ""),
            "do_kiedy": wiadomosci.data(koniec) if koniec else "",
        },
    )


async def doladowanie(database: Database, konto: uuid.UUID, sesja: dict[str, Any]) -> None:
    """Wpłata za przedłużenie dostępu; kwota brutto z sesji Checkout."""
    kwota = sesja.get("amount_total") or sesja.get("amount_subtotal") or 0
    await _wyslij(
        database,
        konto,
        f"platnosc-przyjeta:{sesja.get('id')}",
        wiadomosci.KOD_PLATNOSC_PRZYJETA,
        {
            "opis": "przedłużenie dostępu",
            "kwota": wiadomosci.kwota(int(kwota), str(sesja.get("currency") or "pln")),
            "numer_faktury": "",
            "do_kiedy": "",
        },
    )


async def platnosc_nieudana(
    database: Database,
    konto: uuid.UUID,
    faktura: dict[str, Any],
    plan_kod: str,
    okres_do: datetime | None,
    *,
    wymaga_potwierdzenia: bool,
) -> None:
    await _wyslij(
        database,
        konto,
        f"platnosc-nieudana:{faktura.get('id')}:{int(wymaga_potwierdzenia)}",
        wiadomosci.KOD_PLATNOSC_NIEUDANA,
        {
            "nazwa_planu": nazwa_planu(plan_kod),
            "kwota": wiadomosci.kwota(kwota_faktury(faktura), str(faktura.get("currency") or "pln")),
            "do_kiedy": wiadomosci.data(okres_do) if okres_do else "",
            "wymaga_potwierdzenia": wymaga_potwierdzenia,
        },
    )


async def rezygnacja(
    database: Database, konto: uuid.UUID, subskrypcja: str, plan_kod: str, okres_do: datetime | None
) -> None:
    koniec = wiadomosci.data(okres_do) if okres_do else ""
    await _wyslij(
        database,
        konto,
        f"rezygnacja:{subskrypcja}:{koniec}",
        wiadomosci.KOD_REZYGNACJA,
        {"nazwa_planu": nazwa_planu(plan_kod), "do_kiedy": koniec},
    )


async def koniec_planu(database: Database, konto: uuid.UUID, subskrypcja: str, plan_kod: str) -> None:
    await _wyslij(
        database,
        konto,
        f"plan-zakonczony:{subskrypcja}",
        wiadomosci.KOD_PLAN_ZAKONCZONY,
        {"nazwa_planu": nazwa_planu(plan_kod)},
    )


async def dostep_wyczerpany(
    database: Database, konto: uuid.UUID, klucz_obciazenia: str, plan_kod: str
) -> None:
    await _wyslij(
        database,
        konto,
        f"dostep-wyczerpany:{konto}:{klucz_obciazenia}",
        wiadomosci.KOD_DOSTEP_WYCZERPANY,
        {"nazwa_planu": nazwa_planu(plan_kod)},
    )
