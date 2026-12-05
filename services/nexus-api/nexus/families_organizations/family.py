# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/families_organizations/family.py
# Responsibility:   Implements family.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Rodziny: rodzice, dzieci, zaproszenia i zasady profilu dziecka.

Rodzic zakłada rodzinę i zaprasza kodem (15 minut): dziecko wpisuje kod na swoim koncie, drugi rodzic też.
Dziecko nie może opuścić rodziny ani zdjąć nadzoru — robi to wyłącznie rodzic. Z ustawień rodzica powstają
zasady Chromium profilu dziecka (``zasady_chromium``); konto pod nadzorem nie może założyć ani dołączyć do
organizacji, bo organizacja ma pierwszeństwo przed rodziną i byłaby drogą ucieczki spod nadzoru.
"""

from __future__ import annotations

import re
import uuid
from dataclasses import dataclass
from typing import Any

from sqlalchemy import delete, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from nexus.db import Database, utcnow
from nexus.families_organizations import invitations as zaproszenia
from nexus.families_organizations import log as dziennik
from nexus.families_organizations.errors import BladNadzoru, brak_uprawnien, konflikt, nie_znaleziono
from nexus.families_organizations.hosts import NAJWIECEJ_HOSTOW, normalizuj_hosty
from nexus.models.families_organizations import (
    CzlonekOrganizacji,
    CzlonekRodziny,
    Rodzina,
    ZaproszenieDoRodziny,
    ZasadyDziecka,
)

ROLA_RODZIC = "rodzic"
ROLA_DZIECKO = "dziecko"
TRYBY_FILTRA = ("blocklist", "allowlist")
NAJDLUZSZA_NAZWA = 120
# Strony Nexus One otwierane w karcie (nowa karta, powitanie, ustawienia); w trybie „tylko wskazane strony”
# dziecko ma je zawsze, bo bez nich przeglądarka nie ma nawet strony startowej.
# Godziny dostępu dziecka: najwięcej okien i postać godziny zgodne z parserem przeglądarki Nexus One
# (ADR-0060).
NAJWIECEJ_OKIEN_DOSTEPU = 28
_GODZINA = re.compile(r"^([01][0-9]|2[0-4]):([0-5][0-9])$")
STRONY_WEWNETRZNE_NEXUS_ONE = ("chrome://nexus-newtab", "chrome://nexus-settings", "chrome://nexus-welcome")


@dataclass(frozen=True)
class Tozsamosc:
    """Konto wykonujące operację: ``sub`` Home oraz e-mail i nazwa do wyświetlania innym członkom."""

    konto: uuid.UUID
    email: str = ""
    nazwa: str = ""


def _nazwa(wartosc: Any, pole: str = "nazwa") -> str:
    tekst = wartosc.strip() if isinstance(wartosc, str) else ""
    if not tekst or len(tekst) > NAJDLUZSZA_NAZWA:
        raise BladNadzoru(
            422, "bledne_dane", "Podaj nazwę (do 120 znaków).", {pole: "Podaj nazwę (do 120 znaków)."}
        )
    return tekst


async def _czlonek(session: AsyncSession, konto: uuid.UUID) -> CzlonekRodziny | None:
    return await session.get(CzlonekRodziny, konto)


async def _rodzic(session: AsyncSession, konto: uuid.UUID) -> CzlonekRodziny:
    czlonek = await _czlonek(session, konto)
    if czlonek is None:
        raise nie_znaleziono("Rodzina")
    if czlonek.rola != ROLA_RODZIC:
        raise brak_uprawnien("Tę operację może wykonać tylko rodzic.")
    return czlonek


def _ustawienia(zasady: ZasadyDziecka) -> dict[str, Any]:
    return {
        "tryb_filtra": zasady.tryb_filtra,
        "hosty_dozwolone": list(zasady.hosty_dozwolone),
        "hosty_blokowane": list(zasady.hosty_blokowane),
        "bezpieczne_wyszukiwanie": zasady.bezpieczne_wyszukiwanie,
        "blokada_incognito": zasady.blokada_incognito,
        "godziny_dostepu": (
            [dict(okno) for okno in zasady.godziny_dostepu] if zasady.godziny_dostepu else None
        ),
        "zmieniono_at": zasady.zmieniono_at.isoformat(),
    }


def _minuty(godzina: Any) -> int | None:
    """Godzina ``HH:MM`` jako minuty od północy (``24:00`` to koniec doby) albo ``None``, gdy zapis błędny."""
    dopasowanie = _GODZINA.match(godzina) if isinstance(godzina, str) else None
    if dopasowanie is None:
        return None
    minuty = int(dopasowanie.group(1)) * 60 + int(dopasowanie.group(2))
    return minuty if minuty <= 24 * 60 else None


def sprawdz_godziny_dostepu(wartosc: Any) -> list[dict[str, Any]] | None:
    """Okna godzin dostępu dziecka w postaci z ADR-0060 albo ``None`` (bez limitu).

    ``None`` i pusta lista oznaczają brak limitu. Okno ma niepusty zbiór dni ISO (1 poniedziałek … 7
    niedziela, liczby całkowite bez powtórzeń), godzinę ``od`` wcześniejszą niż ``do`` w formacie ``HH:MM``
    (``do`` może być ``24:00``); okien jest najwyżej ``NAJWIECEJ_OKIEN_DOSTEPU``. Przeglądarka stosuje je
    w czasie lokalnym.
    """
    if wartosc is None or wartosc == []:
        return None
    blad = BladNadzoru(
        422,
        "bledne_dane",
        "Popraw godziny dostępu.",
        {"godziny_dostepu": "Podaj dni (1–7) oraz godziny od–do w formacie GG:MM, najwyżej 28 okien."},
    )
    if not isinstance(wartosc, list) or len(wartosc) > NAJWIECEJ_OKIEN_DOSTEPU:
        raise blad
    okna: list[dict[str, Any]] = []
    for okno in wartosc:
        if not isinstance(okno, dict):
            raise blad
        dni = okno.get("days")
        if (
            not isinstance(dni, list)
            or not dni
            or len(dni) > 7
            or any(
                isinstance(dzien, bool) or not isinstance(dzien, int) or not 1 <= dzien <= 7 for dzien in dni
            )
            or len(set(dni)) != len(dni)
        ):
            raise blad
        od, do = _minuty(okno.get("from")), _minuty(okno.get("to"))
        if od is None or do is None or od >= 24 * 60 or do <= od:
            raise blad
        okna.append({"days": sorted(dni), "from": okno["from"], "to": okno["to"]})
    return okna


def _widok_czlonka(czlonek: CzlonekRodziny) -> dict[str, Any]:
    return {
        "konto_id": str(czlonek.konto_id),
        "email": czlonek.email,
        "nazwa": czlonek.nazwa,
        "rola": czlonek.rola,
        "dolaczyl_at": czlonek.dolaczyl_at.isoformat(),
    }


async def _odswiez_dane(session: AsyncSession, czlonek: CzlonekRodziny, tozsamosc: Tozsamosc) -> None:
    if tozsamosc.email:
        czlonek.email = tozsamosc.email[:320]
    if tozsamosc.nazwa:
        czlonek.nazwa = tozsamosc.nazwa[:200]


async def stan(database: Database, tozsamosc: Tozsamosc) -> dict[str, Any]:
    """Rodzina konta z perspektywy jego roli albo ``{"rodzina": None}``."""
    async with database.session() as session:
        moj = await _czlonek(session, tozsamosc.konto)
        if moj is None:
            return {"rodzina": None}
        await _odswiez_dane(session, moj, tozsamosc)
        rodzina = await session.get(Rodzina, moj.rodzina_id)
        czlonkowie = list(
            (
                await session.scalars(
                    select(CzlonekRodziny)
                    .where(CzlonekRodziny.rodzina_id == moj.rodzina_id)
                    .order_by(CzlonekRodziny.dolaczyl_at)
                )
            ).all()
        )
        ustawienia = {
            zasady.konto_id: zasady
            for zasady in (
                await session.scalars(select(ZasadyDziecka).where(ZasadyDziecka.rodzina_id == moj.rodzina_id))
            ).all()
        }
        widok: dict[str, Any] = {
            "id": str(moj.rodzina_id),
            "nazwa": rodzina.nazwa if rodzina else "",
            "moja_rola": moj.rola,
        }
        if moj.rola == ROLA_RODZIC:
            aktywne = await session.scalar(
                select(func.count())
                .select_from(ZaproszenieDoRodziny)
                .where(
                    ZaproszenieDoRodziny.rodzina_id == moj.rodzina_id,
                    ZaproszenieDoRodziny.wygasa_at > utcnow(),
                )
            )
            widok["czlonkowie"] = [_widok_czlonka(czlonek) for czlonek in czlonkowie]
            widok["ustawienia_dzieci"] = {
                str(konto): _ustawienia(zasady) for konto, zasady in ustawienia.items()
            }
            widok["zaproszenia_aktywne"] = int(aktywne or 0)
        else:
            widok["czlonkowie"] = [_widok_czlonka(c) for c in czlonkowie if c.rola == ROLA_RODZIC]
            moje = ustawienia.get(tozsamosc.konto)
            widok["ustawienia"] = _ustawienia(moje) if moje else None
        return {"rodzina": widok}


async def utworz(database: Database, tozsamosc: Tozsamosc, nazwa: Any) -> dict[str, Any]:
    """Zakłada rodzinę, a konto zakładające zostaje jej rodzicem."""
    nazwa_rodziny = _nazwa(nazwa)
    async with database.session() as session:
        if await _czlonek(session, tozsamosc.konto) is not None:
            raise konflikt("juz_w_rodzinie", "To konto należy już do rodziny.")
        rodzina = Rodzina(nazwa=nazwa_rodziny)
        session.add(rodzina)
        await session.flush()
        session.add(
            CzlonekRodziny(
                konto_id=tozsamosc.konto,
                rodzina_id=rodzina.id,
                rola=ROLA_RODZIC,
                email=tozsamosc.email[:320],
                nazwa=tozsamosc.nazwa[:200],
            )
        )
        dziennik.zapisz(session, rodzina.id, tozsamosc.konto, "rodzina_utworzona")
    return await stan(database, tozsamosc)


async def zaproszenie(database: Database, rodzic: uuid.UUID, rola: Any) -> dict[str, str]:
    """Nowy kod zaproszenia dziecka albo drugiego rodzica; kod widać tylko w tej odpowiedzi."""
    if rola not in (ROLA_DZIECKO, ROLA_RODZIC):
        raise BladNadzoru(
            422, "bledne_dane", "Wybierz, kogo zapraszasz: dziecko albo rodzica.", {"rola": "Nieznana rola."}
        )
    async with database.session() as session:
        czlonek = await _rodzic(session, rodzic)
        teraz = utcnow()
        await session.execute(delete(ZaproszenieDoRodziny).where(ZaproszenieDoRodziny.wygasa_at <= teraz))
        aktywne = await session.scalar(
            select(func.count())
            .select_from(ZaproszenieDoRodziny)
            .where(ZaproszenieDoRodziny.rodzina_id == czlonek.rodzina_id)
        )
        if int(aktywne or 0) >= zaproszenia.NAJWIECEJ_AKTYWNYCH:
            raise BladNadzoru(
                429,
                "za_duzo_zaproszen",
                "Masz za dużo niewykorzystanych zaproszeń. Odwołaj stare i spróbuj ponownie.",
            )
        kod = zaproszenia.nowy_kod()
        wygasa = teraz + zaproszenia.WAZNOSC_RODZINY
        session.add(
            ZaproszenieDoRodziny(
                kod_hash=zaproszenia.skrot_kodu(kod),
                rodzina_id=czlonek.rodzina_id,
                rola=rola,
                utworzyl_konto=rodzic,
                wygasa_at=wygasa,
            )
        )
        dziennik.zapisz(session, czlonek.rodzina_id, rodzic, "rodzina_zaproszenie", rola=rola)
    return {"kod": kod, "rola": rola, "wygasa_at": wygasa.isoformat()}


async def odwolaj_zaproszenia(database: Database, rodzic: uuid.UUID) -> None:
    async with database.session() as session:
        czlonek = await _rodzic(session, rodzic)
        await session.execute(
            delete(ZaproszenieDoRodziny).where(ZaproszenieDoRodziny.rodzina_id == czlonek.rodzina_id)
        )
        dziennik.zapisz(session, czlonek.rodzina_id, rodzic, "rodzina_zaproszenia_odwolane")


async def dolacz(database: Database, tozsamosc: Tozsamosc, kod: Any) -> dict[str, Any]:
    """Przyjmuje kod zaproszenia; rola wynika z zaproszenia. Zły albo wygasły kod daje to samo 404."""
    if not isinstance(kod, str) or not 6 <= len(zaproszenia.normalizuj_kod(kod)) <= 32:
        raise BladNadzoru(422, "bledne_dane", "Wpisz kod zaproszenia.", {"kod": "Wpisz kod zaproszenia."})
    async with database.session() as session:
        if await _czlonek(session, tozsamosc.konto) is not None:
            raise konflikt("juz_w_rodzinie", "To konto należy już do rodziny.")
        wynik = await session.execute(
            delete(ZaproszenieDoRodziny)
            .where(
                ZaproszenieDoRodziny.kod_hash == zaproszenia.skrot_kodu(kod),
                ZaproszenieDoRodziny.wygasa_at > utcnow(),
            )
            .returning(
                ZaproszenieDoRodziny.rodzina_id,
                ZaproszenieDoRodziny.rola,
                ZaproszenieDoRodziny.utworzyl_konto,
            )
        )
        wiersz = wynik.first()
        if wiersz is None:
            raise nie_znaleziono("Zaproszenie")
        rodzina_id, rola, zapraszajacy = wiersz
        if rola == ROLA_DZIECKO:
            if await session.get(CzlonekOrganizacji, tozsamosc.konto) is not None:
                raise konflikt(
                    "konto_w_organizacji",
                    "To konto należy do organizacji, której zasady mają pierwszeństwo. Opuść organizację, "
                    "zanim dołączysz do rodziny jako dziecko.",
                )
        session.add(
            CzlonekRodziny(
                konto_id=tozsamosc.konto,
                rodzina_id=rodzina_id,
                rola=rola,
                email=tozsamosc.email[:320],
                nazwa=tozsamosc.nazwa[:200],
            )
        )
        if rola == ROLA_DZIECKO:
            session.add(
                ZasadyDziecka(konto_id=tozsamosc.konto, rodzina_id=rodzina_id, zmienil_konto=zapraszajacy)
            )
        dziennik.zapisz(session, rodzina_id, tozsamosc.konto, "rodzina_dolaczenie", zapraszajacy, rola=rola)
    return await stan(database, tozsamosc)


def _sprawdz_ustawienia(dane: Any) -> dict[str, Any]:
    if not isinstance(dane, dict):
        raise BladNadzoru(422, "bledne_dane", "Ustawienia dziecka mają niepoprawną postać.")
    bledy: dict[str, str] = {}
    tryb = dane.get("tryb_filtra")
    if tryb not in TRYBY_FILTRA:
        bledy["tryb_filtra"] = "Wybierz: blokuj wskazane strony albo zezwalaj tylko na wskazane."
    listy: dict[str, list[str]] = {}
    for pole in ("hosty_dozwolone", "hosty_blokowane"):
        wartosci = dane.get(pole, [])
        if not isinstance(wartosci, list) or len(wartosci) > NAJWIECEJ_HOSTOW:
            bledy[pole] = f"Lista może mieć najwyżej {NAJWIECEJ_HOSTOW} stron."
            continue
        hosty, bledy_hostow = normalizuj_hosty(wartosci, pole)
        listy[pole] = hosty
        bledy.update(bledy_hostow)
    if tryb == "allowlist" and not listy.get("hosty_dozwolone") and "hosty_dozwolone" not in bledy:
        bledy["hosty_dozwolone"] = "Dodaj co najmniej jedną stronę, inaczej dziecko nie otworzy żadnej."
    for pole in ("bezpieczne_wyszukiwanie", "blokada_incognito"):
        if not isinstance(dane.get(pole), bool):
            bledy[pole] = "Wartość musi być tak albo nie."
    godziny: dict[str, Any] = {}
    if "godziny_dostepu" in dane:
        # Brak pola zostawia godziny bez zmian (starszy panel ich nie zna); ``null`` albo ``[]`` zdejmuje
        # limit.
        try:
            godziny["godziny_dostepu"] = sprawdz_godziny_dostepu(dane["godziny_dostepu"])
        except BladNadzoru as blad:
            bledy.update(blad.pola)
    if bledy:
        raise BladNadzoru(422, "bledne_dane", "Popraw zaznaczone pola.", bledy)
    return {
        "tryb_filtra": tryb,
        **listy,
        "bezpieczne_wyszukiwanie": dane["bezpieczne_wyszukiwanie"],
        "blokada_incognito": dane["blokada_incognito"],
        **godziny,
    }


async def ustaw_zasady_dziecka(
    database: Database, rodzic: uuid.UUID, dziecko: uuid.UUID, dane: Any
) -> dict[str, Any]:
    ustawienia = _sprawdz_ustawienia(dane)
    async with database.session() as session:
        czlonek = await _rodzic(session, rodzic)
        zasady = await session.get(ZasadyDziecka, dziecko)
        if zasady is None or zasady.rodzina_id != czlonek.rodzina_id:
            raise nie_znaleziono("Dziecko")
        zasady.tryb_filtra = ustawienia["tryb_filtra"]
        zasady.hosty_dozwolone = ustawienia["hosty_dozwolone"]
        zasady.hosty_blokowane = ustawienia["hosty_blokowane"]
        zasady.bezpieczne_wyszukiwanie = ustawienia["bezpieczne_wyszukiwanie"]
        zasady.blokada_incognito = ustawienia["blokada_incognito"]
        if "godziny_dostepu" in ustawienia:
            zasady.godziny_dostepu = ustawienia["godziny_dostepu"]
        zasady.zmieniono_at = utcnow()
        zasady.zmienil_konto = rodzic
        dziennik.zapisz(
            session,
            czlonek.rodzina_id,
            rodzic,
            "rodzina_zasady_dziecka",
            dziecko,
            tryb=zasady.tryb_filtra,
            dozwolone=len(zasady.hosty_dozwolone),
            blokowane=len(zasady.hosty_blokowane),
            okna_dostepu=len(zasady.godziny_dostepu or []),
        )
        return _ustawienia(zasady)


async def _usun_pusta_rodzine(session: AsyncSession, rodzina_id: uuid.UUID) -> None:
    pozostali = await session.scalar(
        select(func.count()).select_from(CzlonekRodziny).where(CzlonekRodziny.rodzina_id == rodzina_id)
    )
    if pozostali:
        return
    await session.execute(delete(ZaproszenieDoRodziny).where(ZaproszenieDoRodziny.rodzina_id == rodzina_id))
    await session.execute(delete(ZasadyDziecka).where(ZasadyDziecka.rodzina_id == rodzina_id))
    await session.execute(delete(Rodzina).where(Rodzina.id == rodzina_id))


async def usun_czlonka(database: Database, kto: uuid.UUID, czlonek_id: uuid.UUID) -> None:
    """Rodzic zdejmuje nadzór z dziecka albo sam opuszcza rodzinę (ostatni rodzic dopiero bez dzieci)."""
    async with database.session() as session:
        rodzic = await _rodzic(session, kto)
        czlonek = await _czlonek(session, czlonek_id)
        if czlonek is None or czlonek.rodzina_id != rodzic.rodzina_id:
            raise nie_znaleziono("Członek rodziny")
        if czlonek_id == kto:
            inni_rodzice = await session.scalar(
                select(func.count())
                .select_from(CzlonekRodziny)
                .where(
                    CzlonekRodziny.rodzina_id == rodzic.rodzina_id,
                    CzlonekRodziny.rola == ROLA_RODZIC,
                    CzlonekRodziny.konto_id != kto,
                )
            )
            dzieci = await session.scalar(
                select(func.count())
                .select_from(CzlonekRodziny)
                .where(CzlonekRodziny.rodzina_id == rodzic.rodzina_id, CzlonekRodziny.rola == ROLA_DZIECKO)
            )
            if not inni_rodzice and dzieci:
                raise konflikt(
                    "ostatni_rodzic",
                    "Jesteś jedynym rodzicem. Najpierw zdejmij nadzór z dzieci albo zaproś drugiego rodzica.",
                )
        elif czlonek.rola != ROLA_DZIECKO:
            raise brak_uprawnien("Rodzica może usunąć z rodziny tylko on sam.")
        await session.execute(delete(ZasadyDziecka).where(ZasadyDziecka.konto_id == czlonek_id))
        await session.execute(delete(CzlonekRodziny).where(CzlonekRodziny.konto_id == czlonek_id))
        dziennik.zapisz(
            session, rodzic.rodzina_id, kto, "rodzina_usuniecie_czlonka", czlonek_id, rola=czlonek.rola
        )
        await session.flush()
        await _usun_pusta_rodzine(session, rodzic.rodzina_id)


async def zasady_chromium(database: Database, konto: uuid.UUID) -> dict[str, Any] | None:
    """Zasady Chromium profilu dziecka albo ``None``, gdy konto nie jest dzieckiem pod nadzorem."""
    async with database.session() as session:
        zasady = await session.get(ZasadyDziecka, konto)
        if zasady is None:
            return None
        wynik: dict[str, Any] = {"DeveloperToolsAvailability": 2}
        if zasady.tryb_filtra == "allowlist":
            wynik["URLBlocklist"] = ["*"]
            wynik["URLAllowlist"] = [*STRONY_WEWNETRZNE_NEXUS_ONE, *zasady.hosty_dozwolone]
        elif zasady.hosty_blokowane:
            wynik["URLBlocklist"] = list(zasady.hosty_blokowane)
        if zasady.bezpieczne_wyszukiwanie:
            wynik["ForceGoogleSafeSearch"] = True
            wynik["ForceYouTubeRestrict"] = 2
        if zasady.blokada_incognito:
            wynik["IncognitoModeAvailability"] = 1
        return wynik


async def godziny_dostepu(database: Database, konto: uuid.UUID) -> list[dict[str, Any]] | None:
    """Okna godzin dostępu dziecka (``access_windows`` w ``zasady-profilu``) albo ``None`` — bez limitu."""
    async with database.session() as session:
        zasady = await session.get(ZasadyDziecka, konto)
        if zasady is None or not zasady.godziny_dostepu:
            return None
        return [dict(okno) for okno in zasady.godziny_dostepu]


async def jest_dzieckiem(session: AsyncSession, konto: uuid.UUID) -> bool:
    czlonek = await _czlonek(session, konto)
    return czlonek is not None and czlonek.rola == ROLA_DZIECKO


async def opusc_konto(session: AsyncSession, konto: uuid.UUID) -> None:
    """Usunięcie konta w Home: członkostwo znika, a po ostatnim rodzicu rodzina i nadzór nad dziećmi.

    Dziecko usuwa się samo razem z kontem; nadzór nad dziećmi bez żadnego rodzica nie miałby kto zdjąć.
    """
    czlonek = await _czlonek(session, konto)
    if czlonek is not None:
        rodzina_id = czlonek.rodzina_id
        await session.execute(delete(ZasadyDziecka).where(ZasadyDziecka.konto_id == konto))
        await session.execute(delete(CzlonekRodziny).where(CzlonekRodziny.konto_id == konto))
        if czlonek.rola == ROLA_RODZIC:
            pozostali_rodzice = await session.scalar(
                select(func.count())
                .select_from(CzlonekRodziny)
                .where(CzlonekRodziny.rodzina_id == rodzina_id, CzlonekRodziny.rola == ROLA_RODZIC)
            )
            if not pozostali_rodzice:
                await session.execute(delete(ZasadyDziecka).where(ZasadyDziecka.rodzina_id == rodzina_id))
                await session.execute(delete(CzlonekRodziny).where(CzlonekRodziny.rodzina_id == rodzina_id))
        await session.flush()
        await _usun_pusta_rodzine(session, rodzina_id)
    await session.execute(delete(ZaproszenieDoRodziny).where(ZaproszenieDoRodziny.utworzyl_konto == konto))
    await dziennik.usun_konto(session, konto)

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
