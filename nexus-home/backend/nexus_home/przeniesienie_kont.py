"""Przeniesienie kont z bazy Nexusa do bazy Nexus Home.

Przenoszone są konta (bez kont próbnych gości), ich zgody, subskrypcje, grupy (z członkami
i zaproszeniami), saldo i księga kredytów oraz logowania aplikacji (urządzenia, rodziny i refresh
tokeny OIDC) — przy tych samych kluczach podpisu i wystawcy zalogowane urządzenia działają dalej.
Grupa przechodzi, gdy przechodzi jej założyciel; członek — gdy przechodzi jego konto. Baza Nexusa
jest tylko czytana. Zapis w bazie Nexus Home idzie w jednej transakcji; wiersz o istniejącym kluczu
jest pomijany, więc ponowne uruchomienie niczego nie powiela. Konto o tym samym adresie, a innym
identyfikatorze, i członek, który w Nexus Home należy już do innej grupy, przerywają całość.
"""

from __future__ import annotations

import uuid
from collections.abc import Callable, Iterable
from dataclasses import dataclass
from typing import Any

from sqlalchemy import Table, inspect, select
from sqlalchemy.ext.asyncio import AsyncConnection

from nexus_home.db import Base, Database

DOMENA_GOSCI = "goscie.danaco-nexus.local"
TABELE = (
    "portal_users",
    "portal_zgody",
    "platnosci_subskrypcje",
    "grupy",
    "grupy_czlonkowie",
    "grupy_zaproszenia",
    "platnosci_kredyty",
    "platnosci_kredyty_ruchy",
    "oidc_urzadzenia",
    "oidc_rodziny",
    "oidc_refresh",
)


class BladPrzeniesienia(Exception):
    """Dane źródła kolidują z kontami Nexus Home; nic nie zostało zapisane."""


@dataclass
class WynikTabeli:
    w_zrodle: int = 0
    przeniesione: int = 0
    istniejace: int = 0
    pominiete: int = 0


def _tabela(nazwa: str) -> Table:
    return Base.metadata.tables[nazwa]


async def _kolumny_zrodla(polaczenie: AsyncConnection, nazwa: str) -> set[str]:
    def odczyt(synchroniczne: Any) -> set[str]:
        inspektor = inspect(synchroniczne)
        if not inspektor.has_table(nazwa):
            return set()
        return {kolumna["name"] for kolumna in inspektor.get_columns(nazwa)}

    return await polaczenie.run_sync(odczyt)


async def _wiersze(polaczenie: AsyncConnection, nazwa: str) -> list[dict[str, Any]]:
    tabela = _tabela(nazwa)
    wspolne = [
        kolumna for kolumna in tabela.columns if kolumna.name in await _kolumny_zrodla(polaczenie, nazwa)
    ]
    if not wspolne:
        return []
    wynik = await polaczenie.execute(select(*wspolne))
    return [dict(wiersz._mapping) for wiersz in wynik]


def _klucz(tabela: Table, wiersz: dict[str, Any]) -> tuple[Any, ...]:
    return tuple(wiersz[kolumna.name] for kolumna in tabela.primary_key.columns)


async def _zapisz(
    polaczenie: AsyncConnection,
    nazwa: str,
    wiersze: list[dict[str, Any]],
    wynik: WynikTabeli,
    unikalne: Iterable[str] = (),
) -> None:
    tabela = _tabela(nazwa)
    istniejace = {
        _klucz(tabela, dict(w._mapping)) for w in await polaczenie.execute(select(*tabela.primary_key))
    }
    for kolumna in unikalne:
        zajete = {
            w[0]: w[1]
            for w in await polaczenie.execute(select(tabela.c[kolumna], *tabela.primary_key.columns))
        }
        for wiersz in wiersze:
            # Pusta wartość nie zajmuje miejsca w indeksie unikalnym (np. ruch kredytów bez obiektu Stripe).
            if wiersz[kolumna] is None:
                continue
            wlasciciel = zajete.get(wiersz[kolumna])
            if wlasciciel is not None and (wlasciciel,) != _klucz(tabela, wiersz):
                raise BladPrzeniesienia(
                    f"{nazwa}: wartość kolumny {kolumna} wiersza {_klucz(tabela, wiersz)[0]} "
                    "jest już zajęta przez inny wiersz w bazie Nexus Home."
                )
    nowe = [wiersz for wiersz in wiersze if _klucz(tabela, wiersz) not in istniejace]
    if nowe:
        await polaczenie.execute(tabela.insert(), nowe)
    wynik.przeniesione += len(nowe)
    wynik.istniejace += len(wiersze) - len(nowe)


def _filtr(
    wiersze: list[dict[str, Any]], wynik: WynikTabeli, warunek: Callable[[dict[str, Any]], bool]
) -> list[dict[str, Any]]:
    wybrane = [wiersz for wiersz in wiersze if warunek(wiersz)]
    wynik.w_zrodle += len(wiersze)
    wynik.pominiete += len(wiersze) - len(wybrane)
    return wybrane


async def przenies_konta(zrodlo: Database, cel: Database, proba: bool) -> dict[str, WynikTabeli]:
    """Przenosi konta ze ``zrodlo`` (baza Nexusa) do ``cel``; ``proba`` wycofuje zapis na końcu.

    ``create_schema`` celu rejestruje też wszystkie tabele modeli, z których korzysta odczyt źródła.
    """
    await cel.create_schema()
    wyniki = {nazwa: WynikTabeli() for nazwa in TABELE}
    async with zrodlo.engine.connect() as odczyt:
        if odczyt.dialect.name == "postgresql":
            await odczyt.exec_driver_sql("SET TRANSACTION READ ONLY")
        dane = {nazwa: await _wiersze(odczyt, nazwa) for nazwa in TABELE}
        await odczyt.rollback()

    konta = _filtr(
        dane["portal_users"],
        wyniki["portal_users"],
        lambda w: not str(w["email"]).lower().endswith("@" + DOMENA_GOSCI),
    )
    identyfikatory: set[uuid.UUID] = {wiersz["id"] for wiersz in konta}
    zgody = _filtr(dane["portal_zgody"], wyniki["portal_zgody"], lambda w: w["user_id"] in identyfikatory)
    nazwy_kont = {str(identyfikator) for identyfikator in identyfikatory}
    subskrypcje = _filtr(
        dane["platnosci_subskrypcje"],
        wyniki["platnosci_subskrypcje"],
        lambda w: w["uzytkownik"] in nazwy_kont,
    )
    grupy = _filtr(dane["grupy"], wyniki["grupy"], lambda w: w["zalozyciel_id"] in identyfikatory)
    numery_grup = {wiersz["id"] for wiersz in grupy}
    czlonkowie = _filtr(
        dane["grupy_czlonkowie"],
        wyniki["grupy_czlonkowie"],
        lambda w: w["grupa_id"] in numery_grup and w["uzytkownik_id"] in identyfikatory,
    )
    zaproszenia = _filtr(
        dane["grupy_zaproszenia"], wyniki["grupy_zaproszenia"], lambda w: w["grupa_id"] in numery_grup
    )
    salda = _filtr(
        dane["platnosci_kredyty"], wyniki["platnosci_kredyty"], lambda w: w["owner_id"] in identyfikatory
    )
    ruchy = _filtr(
        dane["platnosci_kredyty_ruchy"],
        wyniki["platnosci_kredyty_ruchy"],
        lambda w: w["owner_id"] in identyfikatory,
    )
    urzadzenia = _filtr(
        dane["oidc_urzadzenia"], wyniki["oidc_urzadzenia"], lambda w: w["owner_id"] in identyfikatory
    )
    numery_urzadzen = {wiersz["id"] for wiersz in urzadzenia}
    rodziny = _filtr(
        dane["oidc_rodziny"],
        wyniki["oidc_rodziny"],
        lambda w: w["owner_id"] in identyfikatory and w["urzadzenie_id"] in numery_urzadzen,
    )
    numery_rodzin = {wiersz["id"] for wiersz in rodziny}
    refresh = _filtr(dane["oidc_refresh"], wyniki["oidc_refresh"], lambda w: w["rodzina_id"] in numery_rodzin)

    async with cel.engine.connect() as zapis:
        transakcja = await zapis.begin()
        try:
            await _zapisz(zapis, "portal_users", konta, wyniki["portal_users"], unikalne=("email",))
            await _zapisz(zapis, "portal_zgody", zgody, wyniki["portal_zgody"])
            await _zapisz(
                zapis,
                "platnosci_subskrypcje",
                subskrypcje,
                wyniki["platnosci_subskrypcje"],
                unikalne=("uzytkownik",),
            )
            await _zapisz(zapis, "grupy", grupy, wyniki["grupy"])
            await _zapisz(
                zapis, "grupy_czlonkowie", czlonkowie, wyniki["grupy_czlonkowie"], unikalne=("uzytkownik_id",)
            )
            await _zapisz(zapis, "grupy_zaproszenia", zaproszenia, wyniki["grupy_zaproszenia"])
            await _zapisz(zapis, "platnosci_kredyty", salda, wyniki["platnosci_kredyty"])
            await _zapisz(
                zapis,
                "platnosci_kredyty_ruchy",
                ruchy,
                wyniki["platnosci_kredyty_ruchy"],
                unikalne=("klucz_stripe",),
            )
            await _zapisz(zapis, "oidc_urzadzenia", urzadzenia, wyniki["oidc_urzadzenia"])
            await _zapisz(zapis, "oidc_rodziny", rodziny, wyniki["oidc_rodziny"])
            await _zapisz(zapis, "oidc_refresh", refresh, wyniki["oidc_refresh"])
        except BaseException:
            await transakcja.rollback()
            raise
        if proba:
            await transakcja.rollback()
        else:
            await transakcja.commit()
    return wyniki


def opis_wyniku(wyniki: dict[str, WynikTabeli], proba: bool) -> str:
    """Zestawienie liczb dla każdej tabeli — bez treści wierszy."""
    wiersze = [
        f"{nazwa}: w źródle {wynik.w_zrodle}, przeniesione {wynik.przeniesione}, "
        f"już były {wynik.istniejace}, pominięte {wynik.pominiete}"
        for nazwa, wynik in wyniki.items()
    ]
    if proba:
        wiersze.append("Próba: nic nie zostało zapisane.")
    return "\n".join(wiersze)
