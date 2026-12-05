# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/audit.py
# Responsibility:   Implements audit.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Zapis do dziennika audytowego (``audit_log``).

Zapis nie przerywa działania, które opisuje: błąd bazy trafia do dziennika serwera z poziomem
``ERROR`` i działanie toczy się dalej (odwrotnie niż przy braku zapisu, który blokowałby użytkownika).
Wyjątkiem jest wydanie i cofnięcie klucza — tam wywołujący zapisuje wpis w tej samej transakcji
(``wpis``).

Wpisów się nie zmienia ani nie usuwa; jedyny wyjątek to usunięcie konta: wpisy
usuwanego
konta znikają razem z jego danymi przez ``usun_wpisy_konta`` (wyzwalacz z rewizji ``0008``).
"""

from __future__ import annotations

import logging
import uuid
from typing import Any

from sqlalchemy import delete, text
from sqlalchemy.ext.asyncio import AsyncSession

from nexus.db import Database
from nexus.models.audit import WpisAudytu

logger = logging.getLogger(__name__)

WYNIKI = frozenset({"ok", "odmowa", "blad"})

# Ostrzeżenie trybu ostrzegawczego: klucz istniejący przed terminem i zakresem przekroczył jedno z nich, ale
# nie został
# odrzucony (przedmiot: ``termin`` albo ``zakres:<zakres>``). Poza listą dziewięciu działań z sekcji „Audyt”.
KLUCZ_OSTRZEZENIE = "klucz_ostrzezenie"

# Zdarzenia Home o koncie, poza listą dziewięciu działań z sekcji „Audyt”.
# ``konto_usuniete``
# zapisuje wpis systemowy bez konta i bez danych osobowych (same liczby); ``dane_platne_usuniete`` zostaje w
# dzienniku
# konta, które nadal istnieje (przedmiot: ``asystent`` i/albo ``pliki``).
KONTO_USUNIETE = "konto_usuniete"
DANE_PLATNE_USUNIETE = "dane_platne_usuniete"

# Zgoda na przetwarzanie wizerunku: udzielenie i wycofanie; poza listą działań z sekcji „Audyt”.
ZGODA_WIZERUNEK_UDZIELONA = "zgoda_wizerunek_udzielona"
ZGODA_WIZERUNEK_WYCOFANA = "zgoda_wizerunek_wycofana"

# Działania z sekcji „Audyt” architektury docelowej.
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


#: Zmienna transakcji PostgreSQL, którą wyzwalacz ``audit_log_bez_zmian`` czyta jako zgodę na usunięcie
# wpisów konta.
ZMIENNA_USUWANIA_KONTA = "nexus.usuwanie_konta"  # nazwa zmiennej sesji PostgreSQL z wyzwalacza rewizji 0008


async def usun_wpisy_konta(session: AsyncSession, owner: uuid.UUID) -> int:
    """Usuwa wszystkie wpisy dziennika audytowego konta; zwraca ich liczbę.

    Jedyna ścieżka usunięcia wpisów: wołana wyłącznie z usuwania danych konta (``nexus.deletion_accounts``) w
    tej samej
    transakcji co reszta danych. Na PostgreSQL ustawia na czas transakcji zmienną
    ``nexus.deletion_accounts`` na
    identyfikator konta — wyzwalacz dopuszcza wtedy ``DELETE`` wierszy tego konta i żadnych innych; zmienna
    znika
    po usunięciu (i tak ważna tylko do końca transakcji). Zwykły kod aplikacji nie ma innej drogi do
    usunięcia wpisu.
    """
    postgres = (await session.connection()).dialect.name == "postgresql"
    if postgres:
        await session.execute(
            text("SELECT set_config(:nazwa, :konto, true)"),
            {"nazwa": ZMIENNA_USUWANIA_KONTA, "konto": str(owner)},
        )
    wynik = await session.execute(delete(WpisAudytu).where(WpisAudytu.owner_id == owner))
    if postgres:
        await session.execute(text("SELECT set_config(:nazwa, '', true)"), {"nazwa": ZMIENNA_USUWANIA_KONTA})
    return int(wynik.rowcount or 0)

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
