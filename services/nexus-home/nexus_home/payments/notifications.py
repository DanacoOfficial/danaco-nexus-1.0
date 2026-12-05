# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/nexus_home/payments/notifications.py
# Responsibility:   Implements notifications.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Wiadomości e-mail o planie i płatnościach: zakup, zapowiedź odnowienia, odnowienie, nieudana płatność,
rezygnacja, koniec planu, dostęp bliski wyczerpania i wyczerpany dostęp.

Wiadomość powstaje w kolejce poczty systemowej (``account_directory.wyslij_raz``) z kluczem zdarzenia,
więc ponowione zdarzenie Stripe albo ponowione obciążenie nie wysyła jej drugi raz. Błąd kolejkowania
nie przerywa obsługi zdarzenia: płatność i przydział są ważniejsze od powiadomienia, błąd idzie do dziennika.
"""

from __future__ import annotations

import logging
import uuid
from datetime import UTC, datetime
from typing import Any

from sqlalchemy import select

from nexus_home import account_directory
from nexus_home import message_format as wiadomosci
from nexus_home.config import get_settings
from nexus_home.db import Database
from nexus_home.payments.model import STATUSY_UPRAWNIAJACE, Subskrypcja
from nexus_home.payments.plans import pozycja_katalogu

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
        await account_directory.wyslij_raz(database, klucz, kod, konto, zmienne)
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


def kwota_zapowiedzi(faktura: dict[str, Any]) -> int:
    """Kwota brutto zapowiadanej faktury: do zapłaty, a bez niej łączna (podgląd nie ma jeszcze wpłaty)."""
    for pole in ("amount_due", "total"):
        wartosc = faktura.get(pole)
        if isinstance(wartosc, int) and not isinstance(wartosc, bool):
            return wartosc
    return 0


def termin_odnowienia(faktura: dict[str, Any]) -> datetime | None:
    """Dzień pobrania opłaty z podglądu faktury: próba płatności, a bez niej koniec bieżącego okresu."""
    for pole in ("next_payment_attempt", "period_end"):
        wartosc = faktura.get(pole)
        if isinstance(wartosc, int) and not isinstance(wartosc, bool) and wartosc > 0:
            return datetime.fromtimestamp(wartosc, UTC)
    return None


async def zapowiedz_odnowienia(
    database: Database, konto: uuid.UUID, faktura: dict[str, Any], subskrypcja: str, plan_kod: str, okres: str
) -> None:
    """Zapowiedź odnowienia z kwotą i dniem z podglądu faktury; raz na subskrypcję i termin."""
    termin = termin_odnowienia(faktura)
    if termin is None:
        logger.warning("Zapowiedź odnowienia %s: brak terminu — bez wiadomości.", subskrypcja)
        return
    await _wyslij(
        database,
        konto,
        f"odnowienie-zapowiedz:{subskrypcja}:{int(termin.timestamp())}",
        wiadomosci.KOD_ODNOWIENIE_ZAPOWIEDZ,
        {
            "nazwa_planu": nazwa_planu(plan_kod),
            "okres": OPISY_OKRESU.get(okres, ""),
            "kwota": wiadomosci.kwota(kwota_zapowiedzi(faktura), str(faktura.get("currency") or "pln")),
            "data_odnowienia": wiadomosci.data(termin),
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


async def wznowienie(
    database: Database, konto: uuid.UUID, subskrypcja: str, plan_kod: str, okres_do: datetime | None
) -> None:
    """Plan wznowiony po rezygnacji; wychodzi tylko przy włączonym ``poczta_wiadomosci_dodatkowe``."""
    if not get_settings().poczta_wiadomosci_dodatkowe:
        return
    koniec = wiadomosci.data(okres_do) if okres_do else ""
    await _wyslij(
        database,
        konto,
        f"wznowienie:{subskrypcja}:{koniec}",
        wiadomosci.KOD_PLAN_WZNOWIONY,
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


def _w_przyszlosci(chwila: datetime) -> bool:
    """Czy chwila jest później niż teraz; data bez strefy to czas UTC."""
    return (chwila if chwila.tzinfo else chwila.replace(tzinfo=UTC)) > datetime.now(UTC)


async def okres_rozliczeniowy(database: Database, konto: uuid.UUID) -> tuple[str, datetime | None]:
    """Klucz bieżącego okresu rozliczeniowego konta i jego koniec.

    Płatny plan: koniec okresu z subskrypcji, ale tylko przy statusie z uprawnieniami i dacie w przyszłości.
    Plan bez okresu (bezpłatny, przed pierwszym zakupem, anulowany, z datą już minioną):
    miesiąc kalendarzowy, bez daty końca.
    """
    async with database.session() as session:
        rekord = await session.scalar(select(Subskrypcja).where(Subskrypcja.uzytkownik == str(konto)))
    if (
        rekord is not None
        and rekord.status in STATUSY_UPRAWNIAJACE
        and rekord.okres_do is not None
        and _w_przyszlosci(rekord.okres_do)
    ):
        return rekord.okres_do.date().isoformat(), rekord.okres_do
    return datetime.now(UTC).strftime("%Y-%m"), None


async def dostep_konczy_sie(database: Database, konto: uuid.UUID, plan_kod: str) -> None:
    """Ostrzeżenie o wykorzystaniu progu dostępu; raz na okres rozliczeniowy, także po dokupieniu dostępu."""
    okres, koniec = await okres_rozliczeniowy(database, konto)
    await _wyslij(
        database,
        konto,
        f"dostep-konczy-sie:{konto}:{okres}",
        wiadomosci.KOD_DOSTEP_KONCZY_SIE,
        {"nazwa_planu": nazwa_planu(plan_kod), "do_kiedy": wiadomosci.data(koniec) if koniec else ""},
    )

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
