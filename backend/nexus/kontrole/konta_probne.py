"""Kontrola kont próbnych, które sprzątanie zostawia, bo mają płatność."""

from __future__ import annotations

from nexus.config import Settings
from nexus.db import Database
from nexus.kontrole import LEKKA, Check, kontrola

#: Tyle identyfikatorów kont wypisuje kontrola; resztę podaje liczbą.
POKAZ_KONT = 5


@kontrola(LEKKA, kolejnosc=128)
async def check_konta_probne_z_platnoscia(settings: Settings) -> Check:
    """Wygasłe konta próbne z klientem Stripe albo opłaconym planem — ostrzeżenie.

    Konto próbne może kupić plan, więc sprzątanie takiego konta nie kasuje (straciłoby opłaconą
    usługę). Zostaje jednak kontem bez hasła i z adresem technicznym — właściciel decyduje,
    czy przenieść je na zwykłe konto klienta, czy zwrócić płatność.
    """
    from nexus.usuwanie_konta import konta_probne_z_platnoscia

    database = Database(settings.database_url)
    try:
        konta = await konta_probne_z_platnoscia(database)
    except Exception as blad:  # noqa: BLE001 - brak bazy rozstrzyga kontrola „baza danych”
        return Check("konta próbne z płatnością", True, f"nie sprawdzono ({blad.__class__.__name__})", True)
    finally:
        await database.close()
    if not konta:
        return Check("konta próbne z płatnością", True, "brak — sprzątanie kont próbnych nie ma wyjątków")
    lista = ", ".join(str(konto) for konto in konta[:POKAZ_KONT])
    reszta = f" i {len(konta) - POKAZ_KONT} innych" if len(konta) > POKAZ_KONT else ""
    return Check(
        "konta próbne z płatnością",
        True,
        f"{len(konta)} wygasłych kont próbnych zostaje (klient Stripe albo opłacony plan): {lista}{reszta} "
        "— przenieś je na zwykłe konto klienta albo zwróć płatność",
        ostrzezenie=True,
    )
