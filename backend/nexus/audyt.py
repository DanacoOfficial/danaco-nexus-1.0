"""Zapis do dziennika audytowego (``audit_log``).

Zapis nie przerywa działania, które opisuje: błąd bazy trafia do dziennika serwera z poziomem
``ERROR`` i działanie toczy się dalej (odwrotnie niż przy braku zapisu, który blokowałby użytkownika).
Wyjątkiem jest wydanie i cofnięcie klucza — tam wywołujący zapisuje wpis w tej samej transakcji
(``wpis``).
"""

from __future__ import annotations

import logging
import uuid
from typing import Any

from nexus.db import Database
from nexus.models.audyt import WpisAudytu

logger = logging.getLogger(__name__)

WYNIKI = frozenset({"ok", "odmowa", "blad"})

# Ostrzeżenie trybu ostrzegawczego: klucz istniejący przed terminem i zakresem przekroczył jedno z nich, ale nie został
# odrzucony (przedmiot: ``termin`` albo ``zakres:<zakres>``). Poza listą dziewięciu działań z rozdziału 10.3.
KLUCZ_OSTRZEZENIE = "klucz_ostrzezenie"

# Działania z rozdziału 10.3 architektury docelowej.
KLUCZ_WYDANY = "klucz_wydany"
KLUCZ_COFNIETY = "klucz_cofniety"
POCZTA_WYSLANA = "poczta_wyslana"
WYDARZENIE_USUNIETE = "wydarzenie_usuniete"
POWERSHELL_WYKONANY = "powershell_wykonany"
STRONA_OPUBLIKOWANA = "strona_opublikowana"
STRONA_WYCOFANA = "strona_wycofana"
ROZMOWA_USUNIETA = "rozmowa_usunieta"
PROJEKT_USUNIETY = "projekt_usuniety"


def wpis(
    *,
    dzialanie: str,
    podmiot_rodzaj: str,
    podmiot_id: str = "",
    owner_id: uuid.UUID | None = None,
    przedmiot: str = "",
    wynik: str = "ok",
    adres: str = "",
    run_id: uuid.UUID | None = None,
    szczegoly: dict[str, Any] | None = None,
) -> WpisAudytu:
    """Obiekt wpisu do dodania w transakcji wywołującego."""
    if wynik not in WYNIKI:
        raise ValueError(f"Nieznany wynik wpisu audytu: {wynik}")
    return WpisAudytu(
        podmiot_rodzaj=podmiot_rodzaj[:20],
        podmiot_id=podmiot_id[:64],
        owner_id=owner_id,
        dzialanie=dzialanie[:60],
        przedmiot=przedmiot[:300],
        wynik=wynik,
        adres=adres[:64],
        run_id=run_id,
        szczegoly=szczegoly or {},
    )


async def zapisz(database: Database, **pola: Any) -> None:
    """Dopisuje wpis w osobnej transakcji; błąd zapisu jest odnotowany, ale nie przerywa działania."""
    try:
        nowy = wpis(**pola)
        async with database.session() as session:
            session.add(nowy)
    except Exception:  # noqa: BLE001 - audyt nie może zatrzymać opisywanego działania
        logger.exception("Nie zapisano wpisu audytu %s", pola.get("dzialanie", "?"))
