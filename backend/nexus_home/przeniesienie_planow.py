"""Przejście bazy Nexus Home na plany platformy z 07.10.2026 (``nexus-home-cli plany-platformy``).

Kolejno, w jednej transakcji: dawne kody planów w subskrypcjach i kontach dostają odpowiedniki
(``plany.DAWNE_PLANY``: osobisty → premium, pro → professional, zespol → professional), subskrypcje
w okresie próbnym stają się aktywne, konta próbne gości bez płatności znikają razem z księgą kredytów,
a tabele grup i kolumna miejsc subskrypcji — usunięte. Bez ``wykonaj`` transakcja jest wycofywana
na końcu, więc wynik pokazuje, co by się stało, niczego nie zmieniając. Ponowne uruchomienie po
wykonaniu niczego już nie znajduje.

Polecenie uruchamia się po wdrożeniu nowej wersji, a przed startem API: nowy model subskrypcji nie
ma kolumny miejsc, a w PostgreSQL ta kolumna jest NOT NULL bez wartości domyślnej.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any

from sqlalchemy import delete, inspect, select, text, update
from sqlalchemy.ext.asyncio import AsyncSession

from nexus_home.db import Database
from nexus_home.konta import usun_konto
from nexus_home.models.konta import PortalUser
from nexus_home.platnosci.kredyty import RuchKredytow, SaldoKredytow
from nexus_home.platnosci.model import STATUS_AKTYWNA, STATUSY_UPRAWNIAJACE, Subskrypcja
from nexus_home.platnosci.plany import DAWNE_PLANY

#: Oznaczenia kont próbnych gości („Wypróbuj”), zakładanych do 07.10.2026 przez witrynę Nexusa.
PLAN_GOSCIA = "probny"
DOMENA_GOSCI = "goscie.danaco-nexus.local"
STATUS_PROBNY = "probna"
#: Tabele grup w kolejności usuwania (najpierw zależne).
TABELE_GRUP = ("grupy_zaproszenia", "grupy_czlonkowie", "grupy")
KOLUMNA_MIEJSC = ("platnosci_subskrypcje", "miejsca")


@dataclass
class WynikPrzeniesienia:
    """Liczby zmian — bez danych kont."""

    subskrypcje: dict[str, int] = field(default_factory=dict)
    konta: dict[str, int] = field(default_factory=dict)
    probne_na_aktywne: int = 0
    goscie_usunieci: int = 0
    goscie_z_platnoscia: int = 0
    tabele_grup: dict[str, int] = field(default_factory=dict)
    kolumna_miejsc: bool = False


def _schemat(polaczenie: Any) -> dict[str, set[str]]:
    inspektor = inspect(polaczenie)
    tabele = inspektor.get_table_names()
    return {tabela: {k["name"] for k in inspektor.get_columns(tabela)} for tabela in tabele}


async def _zmien_kody(session: AsyncSession, wynik: WynikPrzeniesienia) -> None:
    for dawny, nowy in DAWNE_PLANY.items():
        zmiana = await session.execute(
            update(Subskrypcja).where(Subskrypcja.plan_kod == dawny).values(plan_kod=nowy)
        )
        if zmiana.rowcount:
            wynik.subskrypcje[f"{dawny} → {nowy}"] = zmiana.rowcount
        zmiana = await session.execute(update(PortalUser).where(PortalUser.plan == dawny).values(plan=nowy))
        if zmiana.rowcount:
            wynik.konta[f"{dawny} → {nowy}"] = zmiana.rowcount
    zmiana = await session.execute(
        update(Subskrypcja).where(Subskrypcja.status == STATUS_PROBNY).values(status=STATUS_AKTYWNA)
    )
    wynik.probne_na_aktywne = zmiana.rowcount or 0


async def _usun_gosci(session: AsyncSession, wynik: WynikPrzeniesienia) -> None:
    """Konta próbne bez płatności znikają; z klientem Stripe albo opłaconym planem zostają."""
    goscie = (
        await session.scalars(
            select(PortalUser).where(
                PortalUser.plan == PLAN_GOSCIA, PortalUser.email.endswith(f"@{DOMENA_GOSCI}")
            )
        )
    ).all()
    for konto in goscie:
        subskrypcje = (
            await session.scalars(select(Subskrypcja).where(Subskrypcja.uzytkownik == str(konto.id)))
        ).all()
        if any(
            r.stripe_customer_id or r.stripe_subscription_id or r.status in STATUSY_UPRAWNIAJACE
            for r in subskrypcje
        ):
            wynik.goscie_z_platnoscia += 1
            continue
        for rekord in subskrypcje:
            await session.delete(rekord)
        await session.execute(delete(RuchKredytow).where(RuchKredytow.owner_id == konto.id))
        await session.execute(delete(SaldoKredytow).where(SaldoKredytow.owner_id == konto.id))
        await usun_konto(session, konto)
        wynik.goscie_usunieci += 1


async def _usun_grupy_i_miejsca(session: AsyncSession, wynik: WynikPrzeniesienia) -> None:
    polaczenie = await session.connection()
    schemat = await polaczenie.run_sync(_schemat)
    for tabela in TABELE_GRUP:
        if tabela not in schemat:
            continue
        wiersze = await session.execute(text(f"SELECT COUNT(*) FROM {tabela}"))
        wynik.tabele_grup[tabela] = int(wiersze.scalar_one())
        await session.execute(text(f"DROP TABLE {tabela}"))
    tabela, kolumna = KOLUMNA_MIEJSC
    if kolumna in schemat.get(tabela, set()):
        await session.execute(text(f"ALTER TABLE {tabela} DROP COLUMN {kolumna}"))
        wynik.kolumna_miejsc = True


async def przenies_plany(database: Database, wykonaj: bool) -> WynikPrzeniesienia:
    """Przenosi bazę na nowe plany; bez ``wykonaj`` wycofuje wszystko na końcu (tryb próbny)."""
    wynik = WynikPrzeniesienia()
    async with database.sessions() as session:
        try:
            await _zmien_kody(session, wynik)
            await _usun_gosci(session, wynik)
            await _usun_grupy_i_miejsca(session, wynik)
        except BaseException:
            await session.rollback()
            raise
        if wykonaj:
            await session.commit()
        else:
            await session.rollback()
    return wynik


def opis_wyniku(wynik: WynikPrzeniesienia, wykonaj: bool) -> str:
    """Zestawienie zmian dla wiersza poleceń."""

    def zmiany(mapa: dict[str, int]) -> str:
        return ", ".join(f"{klucz}: {ile}" for klucz, ile in mapa.items()) or "brak"

    grupy = ", ".join(f"{tabela} ({ile} wierszy)" for tabela, ile in wynik.tabele_grup.items()) or "brak"
    wiersze = [
        f"Subskrypcje: {zmiany(wynik.subskrypcje)}.",
        f"Konta (pole planu): {zmiany(wynik.konta)}.",
        f"Subskrypcje w okresie próbnym przestawione na aktywne: {wynik.probne_na_aktywne}.",
        f"Konta próbne gości usunięte: {wynik.goscie_usunieci}; zostawione z płatnością: "
        f"{wynik.goscie_z_platnoscia}.",
        f"Tabele grup usunięte: {grupy}.",
        f"Kolumna miejsc subskrypcji usunięta: {'tak' if wynik.kolumna_miejsc else 'nie było jej'}.",
    ]
    if not wykonaj:
        wiersze.append("Tryb próbny: nic nie zostało zapisane. Zapis: --wykonaj.")
    return "\n".join(wiersze)
