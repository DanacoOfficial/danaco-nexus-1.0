# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/families_organizations/organizations.py
# Responsibility:   Implements organizations.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Organizacje: administratorzy, członkowie, zaproszenia i zasady Chromium wspólne dla profili członków.

Administrator zakłada organizację, zaprasza kodem (7 dni) i ustawia zasady z katalogu
``nexus.nexus_one.catalog_rules``. Członek widzi zasady, które go dotyczą, ale ich nie zmienia. Organizacja ma
pierwszeństwo przed rodziną w ``nexus.nexus_one.rules``; dlatego konto dziecka pod nadzorem nie zakłada
organizacji i do niej nie dołącza.
"""

from __future__ import annotations

import uuid
from typing import Any

from sqlalchemy import delete, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from nexus.db import Database, utcnow
from nexus.families_organizations import family as rodziny
from nexus.families_organizations import invitations as zaproszenia
from nexus.families_organizations import log as dziennik
from nexus.families_organizations.errors import BladNadzoru, brak_uprawnien, konflikt, nie_znaleziono
from nexus.families_organizations.family import NAJDLUZSZA_NAZWA, Tozsamosc
from nexus.models.families_organizations import (
    CzlonekOrganizacji,
    Organizacja,
    ZaproszenieDoOrganizacji,
    ZasadyOrganizacji,
)
from nexus.nexus_one.catalog_rules import BladZasad, sprawdz_zasady

ROLA_ADMINISTRATOR = "administrator"
ROLA_CZLONEK = "czlonek"
ROLE = (ROLA_ADMINISTRATOR, ROLA_CZLONEK)
KOMUNIKAT_DZIECKO = (
    "To konto jest dzieckiem w rodzinie. Organizacja ma pierwszeństwo przed rodziną, więc rodzic musi "
    "najpierw zdjąć nadzór."
)


def _nazwa(wartosc: Any) -> str:
    tekst = wartosc.strip() if isinstance(wartosc, str) else ""
    if not tekst or len(tekst) > NAJDLUZSZA_NAZWA:
        komunikat = "Podaj nazwę organizacji (do 120 znaków)."
        raise BladNadzoru(422, "bledne_dane", komunikat, {"nazwa": komunikat})
    return tekst


async def _czlonek(session: AsyncSession, konto: uuid.UUID) -> CzlonekOrganizacji | None:
    return await session.get(CzlonekOrganizacji, konto)


async def _administrator(session: AsyncSession, konto: uuid.UUID) -> CzlonekOrganizacji:
    czlonek = await _czlonek(session, konto)
    if czlonek is None:
        raise nie_znaleziono("Organizacja")
    if czlonek.rola != ROLA_ADMINISTRATOR:
        raise brak_uprawnien("Tę operację może wykonać tylko administrator organizacji.")
    return czlonek


def _widok_czlonka(czlonek: CzlonekOrganizacji) -> dict[str, Any]:
    return {
        "konto_id": str(czlonek.konto_id),
        "email": czlonek.email,
        "nazwa": czlonek.nazwa,
        "rola": czlonek.rola,
        "dolaczyl_at": czlonek.dolaczyl_at.isoformat(),
    }


async def _liczba_administratorow(session: AsyncSession, organizacja_id: uuid.UUID) -> int:
    return int(
        await session.scalar(
            select(func.count())
            .select_from(CzlonekOrganizacji)
            .where(
                CzlonekOrganizacji.organizacja_id == organizacja_id,
                CzlonekOrganizacji.rola == ROLA_ADMINISTRATOR,
            )
        )
        or 0
    )


async def stan(database: Database, tozsamosc: Tozsamosc) -> dict[str, Any]:
    """Organizacja konta z perspektywy jego roli albo ``{"organizacja": None}``."""
    async with database.session() as session:
        moj = await _czlonek(session, tozsamosc.konto)
        if moj is None:
            return {"organizacja": None}
        if tozsamosc.email:
            moj.email = tozsamosc.email[:320]
        if tozsamosc.nazwa:
            moj.nazwa = tozsamosc.nazwa[:200]
        organizacja = await session.get(Organizacja, moj.organizacja_id)
        zasady = await session.get(ZasadyOrganizacji, moj.organizacja_id)
        widok: dict[str, Any] = {
            "id": str(moj.organizacja_id),
            "nazwa": organizacja.nazwa if organizacja else "",
            "moja_rola": moj.rola,
            "zasady": dict(zasady.zasady) if zasady else {},
        }
        if moj.rola == ROLA_ADMINISTRATOR:
            czlonkowie = (
                await session.scalars(
                    select(CzlonekOrganizacji)
                    .where(CzlonekOrganizacji.organizacja_id == moj.organizacja_id)
                    .order_by(CzlonekOrganizacji.dolaczyl_at)
                )
            ).all()
            aktywne = await session.scalar(
                select(func.count())
                .select_from(ZaproszenieDoOrganizacji)
                .where(
                    ZaproszenieDoOrganizacji.organizacja_id == moj.organizacja_id,
                    ZaproszenieDoOrganizacji.wygasa_at > utcnow(),
                )
            )
            widok["czlonkowie"] = [_widok_czlonka(czlonek) for czlonek in czlonkowie]
            widok["zaproszenia_aktywne"] = int(aktywne or 0)
        return {"organizacja": widok}


async def utworz(database: Database, tozsamosc: Tozsamosc, nazwa: Any) -> dict[str, Any]:
    nazwa_organizacji = _nazwa(nazwa)
    async with database.session() as session:
        if await _czlonek(session, tozsamosc.konto) is not None:
            raise konflikt("juz_w_organizacji", "To konto należy już do organizacji.")
        if await rodziny.jest_dzieckiem(session, tozsamosc.konto):
            raise konflikt("dziecko_pod_nadzorem", KOMUNIKAT_DZIECKO)
        organizacja = Organizacja(nazwa=nazwa_organizacji)
        session.add(organizacja)
        await session.flush()
        session.add(
            ZasadyOrganizacji(organizacja_id=organizacja.id, zasady={}, zmienil_konto=tozsamosc.konto)
        )
        session.add(
            CzlonekOrganizacji(
                konto_id=tozsamosc.konto,
                organizacja_id=organizacja.id,
                rola=ROLA_ADMINISTRATOR,
                email=tozsamosc.email[:320],
                nazwa=tozsamosc.nazwa[:200],
            )
        )
        dziennik.zapisz(session, organizacja.id, tozsamosc.konto, "organizacja_utworzona")
    return await stan(database, tozsamosc)


async def zmien_nazwe(database: Database, administrator: uuid.UUID, nazwa: Any) -> None:
    nowa = _nazwa(nazwa)
    async with database.session() as session:
        czlonek = await _administrator(session, administrator)
        organizacja = await session.get(Organizacja, czlonek.organizacja_id)
        if organizacja is not None:
            organizacja.nazwa = nowa
        dziennik.zapisz(session, czlonek.organizacja_id, administrator, "organizacja_nazwa")


async def zaproszenie(database: Database, administrator: uuid.UUID, rola: Any) -> dict[str, str]:
    if rola not in ROLE:
        komunikat = "Wybierz rolę: administrator albo członek."
        raise BladNadzoru(422, "bledne_dane", komunikat, {"rola": komunikat})
    async with database.session() as session:
        czlonek = await _administrator(session, administrator)
        teraz = utcnow()
        await session.execute(
            delete(ZaproszenieDoOrganizacji).where(ZaproszenieDoOrganizacji.wygasa_at <= teraz)
        )
        aktywne = await session.scalar(
            select(func.count())
            .select_from(ZaproszenieDoOrganizacji)
            .where(ZaproszenieDoOrganizacji.organizacja_id == czlonek.organizacja_id)
        )
        if int(aktywne or 0) >= zaproszenia.NAJWIECEJ_AKTYWNYCH:
            raise BladNadzoru(
                429,
                "za_duzo_zaproszen",
                "Masz za dużo niewykorzystanych zaproszeń. Odwołaj stare i spróbuj ponownie.",
            )
        kod = zaproszenia.nowy_kod()
        wygasa = teraz + zaproszenia.WAZNOSC_ORGANIZACJI
        session.add(
            ZaproszenieDoOrganizacji(
                kod_hash=zaproszenia.skrot_kodu(kod),
                organizacja_id=czlonek.organizacja_id,
                rola=rola,
                utworzyl_konto=administrator,
                wygasa_at=wygasa,
            )
        )
        dziennik.zapisz(session, czlonek.organizacja_id, administrator, "organizacja_zaproszenie", rola=rola)
    return {"kod": kod, "rola": rola, "wygasa_at": wygasa.isoformat()}


async def odwolaj_zaproszenia(database: Database, administrator: uuid.UUID) -> None:
    async with database.session() as session:
        czlonek = await _administrator(session, administrator)
        await session.execute(
            delete(ZaproszenieDoOrganizacji).where(
                ZaproszenieDoOrganizacji.organizacja_id == czlonek.organizacja_id
            )
        )
        dziennik.zapisz(session, czlonek.organizacja_id, administrator, "organizacja_zaproszenia_odwolane")


async def dolacz(database: Database, tozsamosc: Tozsamosc, kod: Any) -> dict[str, Any]:
    if not isinstance(kod, str) or not 6 <= len(zaproszenia.normalizuj_kod(kod)) <= 32:
        raise BladNadzoru(422, "bledne_dane", "Wpisz kod zaproszenia.", {"kod": "Wpisz kod zaproszenia."})
    async with database.session() as session:
        if await _czlonek(session, tozsamosc.konto) is not None:
            raise konflikt("juz_w_organizacji", "To konto należy już do organizacji.")
        if await rodziny.jest_dzieckiem(session, tozsamosc.konto):
            raise konflikt("dziecko_pod_nadzorem", KOMUNIKAT_DZIECKO)
        wynik = await session.execute(
            delete(ZaproszenieDoOrganizacji)
            .where(
                ZaproszenieDoOrganizacji.kod_hash == zaproszenia.skrot_kodu(kod),
                ZaproszenieDoOrganizacji.wygasa_at > utcnow(),
            )
            .returning(
                ZaproszenieDoOrganizacji.organizacja_id,
                ZaproszenieDoOrganizacji.rola,
                ZaproszenieDoOrganizacji.utworzyl_konto,
            )
        )
        wiersz = wynik.first()
        if wiersz is None:
            raise nie_znaleziono("Zaproszenie")
        organizacja_id, rola, zapraszajacy = wiersz
        session.add(
            CzlonekOrganizacji(
                konto_id=tozsamosc.konto,
                organizacja_id=organizacja_id,
                rola=rola,
                email=tozsamosc.email[:320],
                nazwa=tozsamosc.nazwa[:200],
            )
        )
        dziennik.zapisz(
            session, organizacja_id, tozsamosc.konto, "organizacja_dolaczenie", zapraszajacy, rola=rola
        )
    return await stan(database, tozsamosc)


async def ustaw_zasady(database: Database, administrator: uuid.UUID, zasady: Any) -> dict[str, Any]:
    try:
        sprawdzone = sprawdz_zasady(zasady)
    except BladZasad as blad:
        raise BladNadzoru(422, "bledne_zasady", "Popraw zaznaczone zasady.", dict(blad.bledy)) from blad
    async with database.session() as session:
        czlonek = await _administrator(session, administrator)
        wiersz = await session.get(ZasadyOrganizacji, czlonek.organizacja_id)
        if wiersz is None:
            wiersz = ZasadyOrganizacji(organizacja_id=czlonek.organizacja_id)
            session.add(wiersz)
        wiersz.zasady = sprawdzone
        wiersz.zmieniono_at = utcnow()
        wiersz.zmienil_konto = administrator
        dziennik.zapisz(
            session, czlonek.organizacja_id, administrator, "organizacja_zasady", zasady=sorted(sprawdzone)
        )
    return sprawdzone


async def zmien_role(database: Database, administrator: uuid.UUID, czlonek_id: uuid.UUID, rola: Any) -> None:
    if rola not in ROLE:
        komunikat = "Wybierz rolę: administrator albo członek."
        raise BladNadzoru(422, "bledne_dane", komunikat, {"rola": komunikat})
    async with database.session() as session:
        admin = await _administrator(session, administrator)
        czlonek = await _czlonek(session, czlonek_id)
        if czlonek is None or czlonek.organizacja_id != admin.organizacja_id:
            raise nie_znaleziono("Członek organizacji")
        if czlonek.rola == ROLA_ADMINISTRATOR and rola != ROLA_ADMINISTRATOR:
            if await _liczba_administratorow(session, admin.organizacja_id) <= 1:
                raise konflikt(
                    "ostatni_administrator", "Organizacja musi mieć co najmniej jednego administratora."
                )
        czlonek.rola = rola
        dziennik.zapisz(
            session, admin.organizacja_id, administrator, "organizacja_rola", czlonek_id, rola=rola
        )


async def _usun_pusta_organizacje(session: AsyncSession, organizacja_id: uuid.UUID) -> None:
    pozostali = await session.scalar(
        select(func.count())
        .select_from(CzlonekOrganizacji)
        .where(CzlonekOrganizacji.organizacja_id == organizacja_id)
    )
    if pozostali:
        return
    await session.execute(
        delete(ZaproszenieDoOrganizacji).where(ZaproszenieDoOrganizacji.organizacja_id == organizacja_id)
    )
    await session.execute(delete(ZasadyOrganizacji).where(ZasadyOrganizacji.organizacja_id == organizacja_id))
    await session.execute(delete(Organizacja).where(Organizacja.id == organizacja_id))


async def usun_czlonka(database: Database, kto: uuid.UUID, czlonek_id: uuid.UUID) -> None:
    """Administrator usuwa członka, a każdy sam opuszcza organizację; ostatni administrator zostaje."""
    async with database.session() as session:
        wykonujacy = await _czlonek(session, kto)
        if wykonujacy is None:
            raise nie_znaleziono("Organizacja")
        czlonek = await _czlonek(session, czlonek_id)
        if czlonek is None or czlonek.organizacja_id != wykonujacy.organizacja_id:
            raise nie_znaleziono("Członek organizacji")
        if czlonek_id != kto and wykonujacy.rola != ROLA_ADMINISTRATOR:
            raise brak_uprawnien("Innych członków może usuwać tylko administrator organizacji.")
        if czlonek.rola == ROLA_ADMINISTRATOR:
            administratorzy = await _liczba_administratorow(session, czlonek.organizacja_id)
            pozostali = await session.scalar(
                select(func.count())
                .select_from(CzlonekOrganizacji)
                .where(CzlonekOrganizacji.organizacja_id == czlonek.organizacja_id)
            )
            if administratorzy <= 1 and int(pozostali or 0) > 1:
                raise konflikt(
                    "ostatni_administrator",
                    "Jesteś jedynym administratorem. Najpierw wskaż innego albo usuń organizację.",
                )
        await session.execute(delete(CzlonekOrganizacji).where(CzlonekOrganizacji.konto_id == czlonek_id))
        dziennik.zapisz(session, wykonujacy.organizacja_id, kto, "organizacja_usuniecie_czlonka", czlonek_id)
        await session.flush()
        await _usun_pusta_organizacje(session, wykonujacy.organizacja_id)


async def usun_organizacje(database: Database, administrator: uuid.UUID) -> None:
    """Rozwiązuje organizację; profile członków wracają do zwykłych przy najbliższym odświeżeniu zasad."""
    async with database.session() as session:
        czlonek = await _administrator(session, administrator)
        organizacja_id = czlonek.organizacja_id
        await session.execute(
            delete(CzlonekOrganizacji).where(CzlonekOrganizacji.organizacja_id == organizacja_id)
        )
        await _usun_pusta_organizacje(session, organizacja_id)
        dziennik.zapisz(session, organizacja_id, administrator, "organizacja_usunieta")


async def profil(database: Database, konto: uuid.UUID) -> dict[str, Any] | None:
    """``{"organization": {"id", "name"}, "policies": {…}}`` organizacji konta albo ``None``."""
    async with database.session() as session:
        czlonek = await _czlonek(session, konto)
        if czlonek is None:
            return None
        organizacja = await session.get(Organizacja, czlonek.organizacja_id)
        if organizacja is None:
            return None
        zasady = await session.get(ZasadyOrganizacji, czlonek.organizacja_id)
        return {
            "organization": {"id": str(organizacja.id), "name": organizacja.nazwa},
            "policies": dict(zasady.zasady) if zasady else {},
        }


async def opusc_konto(session: AsyncSession, konto: uuid.UUID) -> None:
    """Usunięcie konta w Home: członkostwo znika, a organizacja bez członków razem z zasadami.

    Gdy konto było ostatnim administratorem, a w organizacji zostają inni członkowie, administratorem
    zostaje członek o najdłuższym stażu (wpis w dzienniku nadzoru zapisuje jego konto, bo zdarzenia
    usuwanego konta są kasowane).
    """
    czlonek = await _czlonek(session, konto)
    await session.execute(
        delete(ZaproszenieDoOrganizacji).where(ZaproszenieDoOrganizacji.utworzyl_konto == konto)
    )
    awansowany: CzlonekOrganizacji | None = None
    if czlonek is not None:
        organizacja_id = czlonek.organizacja_id
        if czlonek.rola == ROLA_ADMINISTRATOR and await _liczba_administratorow(session, organizacja_id) <= 1:
            awansowany = await session.scalar(
                select(CzlonekOrganizacji)
                .where(
                    CzlonekOrganizacji.organizacja_id == organizacja_id,
                    CzlonekOrganizacji.konto_id != konto,
                )
                .order_by(CzlonekOrganizacji.dolaczyl_at, CzlonekOrganizacji.konto_id)
                .limit(1)
            )
            if awansowany is not None:
                awansowany.rola = ROLA_ADMINISTRATOR
        await session.execute(delete(CzlonekOrganizacji).where(CzlonekOrganizacji.konto_id == konto))
        await session.flush()
        await _usun_pusta_organizacje(session, organizacja_id)
    await dziennik.usun_konto(session, konto)
    if czlonek is not None and awansowany is not None:
        dziennik.zapisz(
            session,
            czlonek.organizacja_id,
            awansowany.konto_id,
            "organizacja_rola",
            awansowany.konto_id,
            rola=ROLA_ADMINISTRATOR,
            powod="usuniecie_konta_ostatniego_administratora",
        )

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
