"""Kontrole płatności: zdarzenia webhooka Stripe, które nie doszły do końca."""

from __future__ import annotations

from nexus.config import Settings
from nexus.db import Database
from nexus.kontrole import LEKKA, Check, kontrola


@kontrola(LEKKA, kolejnosc=125)
async def check_zdarzenia_stripe(settings: Settings) -> Check:
    """Czy każde zdarzenie Stripe zostało przetworzone.

    Zdarzenie z błędem i osierocone (proces przerwany w trakcie) ponawia pętla procesu
    roboczego produkcji — to ostrzeżenie. Porzucone po wszystkich próbach to błąd: pieniądze
    mogły wpłynąć bez przydziału albo zmiany planu, a nic już tego samo nie naprawi.
    """
    from nexus.platnosci.zdarzenia import stan_dziennika

    database = Database(settings.database_url)
    try:
        stan = await stan_dziennika(database)
    except Exception as blad:  # noqa: BLE001 - brak bazy rozstrzyga kontrola „baza danych”
        opis = f"nie sprawdzono ({blad.__class__.__name__})"
        return Check("zdarzenia Stripe", True, opis, ostrzezenie=True)
    finally:
        await database.close()
    if stan["porzucone"]:
        return Check(
            "zdarzenia Stripe",
            False,
            f"{stan['porzucone']} porzuconych po wszystkich próbach — sprawdź platnosci_zdarzenia "
            "(kolumna blad) i dziennik API; po naprawie ustaw status „blad” i proby 0",
        )
    uwagi = []
    if stan["blad"]:
        uwagi.append(f"{stan['blad']} z błędem czeka na ponowienie")
    if stan["osierocone"]:
        uwagi.append(f"{stan['osierocone']} nieukończonych od ponad 15 min")
    if uwagi:
        return Check(
            "zdarzenia Stripe",
            True,
            "; ".join(uwagi) + " (ponawia proces roboczy produkcji)",
            ostrzezenie=True,
        )
    return Check("zdarzenia Stripe", True, "wszystkie przetworzone")


#: Tyle przypadków wypisuje alarm przydziału; resztę podaje liczbą.
POKAZ_PRZYPADKOW = 5


@kontrola(LEKKA, kolejnosc=126)
async def check_przydzialy_platnosci(settings: Settings) -> Check:
    """Opłacona faktura albo doładowanie bez przydziału w księdze dłużej niż godzinę — błąd.

    Klient zapłacił i nie ma dostępu. W kontroli cyklicznej błąd wywołuje powiadomienie zespołu
    (ten sam kanał co awarie serwera); alarm gaśnie sam po dopisaniu przydziału.
    """
    from nexus.platnosci.alarm_przydzialu import platnosci_bez_przydzialu

    database = Database(settings.database_url)
    try:
        braki = await platnosci_bez_przydzialu(database)
    except Exception as blad:  # noqa: BLE001 - brak bazy rozstrzyga kontrola „baza danych”
        opis = f"nie sprawdzono ({blad.__class__.__name__})"
        return Check("przydziały płatności", True, opis, ostrzezenie=True)
    finally:
        await database.close()
    if not braki:
        return Check("przydziały płatności", True, "0 płatności bez przydziału")
    przypadki = ", ".join(
        f"{brak.rodzaj} {brak.obiekt} (zdarzenie {brak.zdarzenie}, {brak.minut} min)"
        for brak in braki[:POKAZ_PRZYPADKOW]
    )
    reszta = f" i {len(braki) - POKAZ_PRZYPADKOW} innych" if len(braki) > POKAZ_PRZYPADKOW else ""
    return Check(
        "przydziały płatności",
        False,
        f"{len(braki)} płatności bez przydziału w księdze: {przypadki}{reszta} — sprawdź platnosci_zdarzenia",
    )
