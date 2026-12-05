# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/nexus_home/payments/margin.py
# Responsibility:   Implements margin.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Tygodniowy raport marży planów z faktur i księgi kredytów (plan lejka S36, przeniesiony z Nexusa).

Wiersz na tydzień (od poniedziałku, czas polski) i plan:

* przychód — opłacone faktury (``platnosci_faktury``) brutto, VAT zawarty w kwocie, prowizja Stripe
  i przychód netto;
* praca — księga kredytów (``platnosci_kredyty_ruchy``): przydziały, zużycie przebiegów, konta z pracą
  i wykorzystanie przydziału w ostatnich czterech tygodniach;
* koszt modelu AI — koszt cennikowy przebiegów, który aplikacje zgłaszają przy obciążeniu
  (``szczegoly.uzycie.total_cost_usd``), po kursie i w części płaconej za zużycie, oraz stałe opłaty kont
  modelu AI rozdzielone na plany według udziału w koszcie cennikowym tygodnia;
* marża — przychód netto minus koszt modelu AI, kwotowo i w procentach przychodu netto.

Plan konta to plan jego subskrypcji; konta gości (dawne konta próbne) są pominięte. Czego baza nie wie,
to parametr (``nexus-home-cli marza --ustaw nazwa=wartość``): brak parametru, od którego zależy kwota,
daje pustą kwotę i wpis w raporcie zamiast marży policzonej na zerach.
"""

from __future__ import annotations

import html
from collections import defaultdict
from collections.abc import Callable
from dataclasses import dataclass
from datetime import date, datetime, timedelta
from decimal import ROUND_HALF_UP, Decimal, InvalidOperation
from typing import Any

from sqlalchemy import select

from nexus_home import account_directory
from nexus_home.db import Database, utcnow
from nexus_home.message_format import STREFA
from nexus_home.models.margin import ParametrMarzy
from nexus_home.move_plans import DOMENA_GOSCI
from nexus_home.payments.credits import RuchKredytow
from nexus_home.payments.model import Faktura, Subskrypcja
from nexus_home.payments.plans import STAWKA_VAT

TYGODNIE = 8
BEZ_PLANU = "bez planu"
#: Średnia długość miesiąca w dniach: stałe opłaty miesięczne → tydzień.
DNI_MIESIACA = Decimal("30.4375")


@dataclass(frozen=True)
class Parametr:
    opis: str
    #: Wartość, gdy parametru nie ustawiono; None — kwoty zależne od niego są puste.
    domyslna: Decimal | None
    maksimum: Decimal | None = None


PARAMETRY: dict[str, Parametr] = {
    "kurs_usd_pln": Parametr("kurs USD/PLN (NBP) do przeliczenia kosztu cennikowego modelu AI", None),
    "stawka_vat_proc": Parametr("VAT zawarty w kwotach faktur, %", Decimal(STAWKA_VAT), Decimal(100)),
    "prowizja_stripe_proc": Parametr("prowizja Stripe od opłaconej faktury, % kwoty", None, Decimal(100)),
    "prowizja_stripe_gr": Parametr("prowizja Stripe od opłaconej faktury, stała część w groszach", None),
    "koszt_api_udzial_proc": Parametr(
        "część kosztu cennikowego płacona za zużycie, % (klucz API = 100, konta subskrypcyjne = 0)",
        Decimal(0),
        Decimal(100),
    ),
    "koszt_kont_modelu_zl_miesiecznie": Parametr(
        "stałe opłaty kont modelu AI w zł miesięcznie, rozdzielane na plany według zużycia", None
    ),
}


# --- parametry ----------------------------------------------------------------------------------


def wartosc_parametru(nazwa: str, surowa: str) -> Decimal:
    """Liczba nieujemna (przecinek albo kropka) w granicach parametru; inaczej ``ValueError``."""
    if nazwa not in PARAMETRY:
        raise ValueError(f"Nie ma parametru {nazwa}. Parametry: {', '.join(PARAMETRY)}.")
    try:
        wartosc = Decimal(surowa.strip().replace(",", "."))
    except InvalidOperation:
        raise ValueError(f"{nazwa}: „{surowa}” nie jest liczbą.") from None
    maksimum = PARAMETRY[nazwa].maksimum
    if not wartosc.is_finite() or wartosc < 0 or (maksimum is not None and wartosc > maksimum):
        zakres = f"od 0 do {maksimum}" if maksimum is not None else "nieujemna"
        raise ValueError(f"{nazwa}: wartość {zakres}, a jest {surowa}.")
    return wartosc


async def ustaw_parametry(database: Database, zmiany: dict[str, Decimal | None]) -> None:
    """Zapisuje parametry; ``None`` usuwa parametr (wraca wartość domyślna albo brak)."""
    async with database.session() as session:
        for nazwa, wartosc in zmiany.items():
            rekord = await session.get(ParametrMarzy, nazwa)
            if wartosc is None:
                if rekord is not None:
                    await session.delete(rekord)
            elif rekord is None:
                session.add(ParametrMarzy(nazwa=nazwa, wartosc=str(wartosc), zmieniono_at=utcnow()))
            else:
                rekord.wartosc = str(wartosc)
                rekord.zmieniono_at = utcnow()


async def parametry(database: Database) -> dict[str, Decimal | None]:
    """Parametry w użyciu: zapisane, a bez zapisu — wartość domyślna (albo None)."""
    async with database.session() as session:
        zapisane = {
            rekord.nazwa: Decimal(rekord.wartosc) for rekord in await session.scalars(select(ParametrMarzy))
        }
    return {nazwa: zapisane.get(nazwa, parametr.domyslna) for nazwa, parametr in PARAMETRY.items()}


def brakujace(wartosci: dict[str, Decimal | None]) -> list[str]:
    return [nazwa for nazwa, wartosc in wartosci.items() if wartosc is None]


# --- zestawienie ----------------------------------------------------------------------------------


def tydzien(chwila: datetime) -> date:
    """Poniedziałek tygodnia (czas polski), do którego należy chwila."""
    dzien = chwila.astimezone(STREFA).date()
    return dzien - timedelta(days=dzien.weekday())


def _grosze(wartosc: Decimal) -> int:
    return int(wartosc.quantize(Decimal(1), rounding=ROUND_HALF_UP))


def _koszt_usd(szczegoly: dict[str, Any] | None) -> Decimal:
    uzycie = (szczegoly or {}).get("uzycie") or {}
    try:
        koszt = Decimal(str(uzycie.get("total_cost_usd") or 0))
    except InvalidOperation:
        return Decimal(0)
    return koszt if koszt.is_finite() and koszt > 0 else Decimal(0)


@dataclass
class _Tydzien:
    faktury: int = 0
    brutto_gr: int = 0
    przydzielone: int = 0
    zuzyte: int = 0
    koszt_usd: Decimal = Decimal(0)
    konta: set[str] | None = None


async def _dane(database: Database, od: date) -> dict[tuple[date, str], _Tydzien]:
    """Sumy tygodni od ``od`` — z trzema tygodniami wcześniej na wykorzystanie przydziału."""
    poczatek = datetime.combine(od - timedelta(days=21), datetime.min.time(), STREFA)
    async with database.session() as session:
        plany = {s.uzytkownik: s.plan_kod or BEZ_PLANU for s in await session.scalars(select(Subskrypcja))}
        goscie = await account_directory.identyfikatory_w_domenie(session, DOMENA_GOSCI)
        faktury = await session.scalars(
            select(Faktura).where(
                Faktura.status == "paid", Faktura.kwota_gr > 0, Faktura.oplacona_at >= poczatek
            )
        )
        ruchy = await session.scalars(select(RuchKredytow).where(RuchKredytow.created_at >= poczatek))
        tygodnie: dict[tuple[date, str], _Tydzien] = defaultdict(_Tydzien)
        for faktura in faktury:
            if faktura.uzytkownik in goscie or faktura.oplacona_at is None:
                continue
            wpis = tygodnie[(tydzien(faktura.oplacona_at), plany.get(faktura.uzytkownik, BEZ_PLANU))]
            wpis.faktury += 1
            wpis.brutto_gr += int(faktura.kwota_gr)
        for ruch in ruchy:
            konto = str(ruch.owner_id)
            if konto in goscie:
                continue
            wpis = tygodnie[(tydzien(ruch.created_at), plany.get(konto, BEZ_PLANU))]
            if ruch.zmiana > 0:
                wpis.przydzielone += int(ruch.zmiana)
            if ruch.powod == "przebieg":
                wpis.zuzyte -= int(ruch.zmiana)
                wpis.koszt_usd += _koszt_usd(ruch.szczegoly)
                wpis.konta = (wpis.konta or set()) | {konto}
    return tygodnie


def _wiersz(
    klucz: tuple[date, str],
    wpis: _Tydzien,
    koszt_tygodnia_usd: Decimal,
    wykorzystanie: Decimal | None,
    p: dict[str, Decimal | None],
) -> dict[str, Any]:
    vat, kurs, udzial = p["stawka_vat_proc"], p["kurs_usd_pln"], p["koszt_api_udzial_proc"]
    proc, stala, konta_zl = (
        p["prowizja_stripe_proc"],
        p["prowizja_stripe_gr"],
        p["koszt_kont_modelu_zl_miesiecznie"],
    )
    brutto = Decimal(wpis.brutto_gr)
    vat_gr = _grosze(brutto * vat / (100 + vat)) if vat is not None else None
    if not wpis.faktury:
        prowizja_gr: int | None = 0
    elif proc is None or stala is None:
        prowizja_gr = None
    else:
        prowizja_gr = _grosze(wpis.faktury * stala + brutto * proc / 100)
    netto_gr = None if vat_gr is None or prowizja_gr is None else wpis.brutto_gr - vat_gr - prowizja_gr
    cennikowy_gr = (
        0 if not wpis.koszt_usd else (None if kurs is None else _grosze(wpis.koszt_usd * kurs * 100))
    )
    if konta_zl is None:
        konta_gr = None
    else:
        udzial_tygodnia = wpis.koszt_usd / koszt_tygodnia_usd if koszt_tygodnia_usd else Decimal(0)
        konta_gr = _grosze(konta_zl * 100 * 7 / DNI_MIESIACA * udzial_tygodnia)
    if udzial == 0:
        za_zuzycie: int | None = 0
    else:
        za_zuzycie = None if cennikowy_gr is None or udzial is None else _grosze(cennikowy_gr * udzial / 100)
    koszt_modelu_gr = None if za_zuzycie is None or konta_gr is None else za_zuzycie + konta_gr
    marza_gr = None if netto_gr is None or koszt_modelu_gr is None else netto_gr - koszt_modelu_gr
    marza_proc = (
        (Decimal(100) * marza_gr / netto_gr).quantize(Decimal("0.1"))
        if marza_gr is not None and netto_gr
        else None
    )
    return {
        "tydzien": klucz[0],
        "plan": klucz[1],
        "faktury": wpis.faktury,
        "przychod_brutto_gr": wpis.brutto_gr,
        "vat_gr": vat_gr,
        "prowizja_stripe_gr": prowizja_gr,
        "przychod_netto_gr": netto_gr,
        "konta_z_praca": len(wpis.konta or ()),
        "kredyty_przydzielone": wpis.przydzielone,
        "kredyty_zuzyte": wpis.zuzyte,
        "wykorzystanie_4_tyg_proc": wykorzystanie,
        "koszt_cennikowy_usd": wpis.koszt_usd.quantize(Decimal("0.0001")),
        "koszt_cennikowy_gr": cennikowy_gr,
        "koszt_kont_gr": konta_gr,
        "koszt_modelu_gr": koszt_modelu_gr,
        "marza_gr": marza_gr,
        "marza_proc": marza_proc,
    }


async def zestawienie(
    database: Database, tygodnie: int = TYGODNIE, teraz: datetime | None = None
) -> list[dict[str, Any]]:
    """Wiersze z ostatnich ``tygodnie`` tygodni (z bieżącym), od najnowszego, plany alfabetycznie."""
    biezacy = tydzien(teraz or utcnow())
    od = biezacy - timedelta(weeks=max(tygodnie, 1) - 1)
    dane = await _dane(database, od)
    p = await parametry(database)
    koszt_tygodnia: dict[date, Decimal] = defaultdict(Decimal)
    for (dzien, _), wpis in dane.items():
        koszt_tygodnia[dzien] += wpis.koszt_usd
    wiersze = []
    for klucz in sorted((k for k in dane if k[0] >= od), key=lambda k: (-k[0].toordinal(), k[1])):
        poprzednie = ((klucz[0] - timedelta(weeks=n), klucz[1]) for n in range(4))
        okno = [dane[k] for k in poprzednie if k in dane]
        przydzielone = sum(wpis.przydzielone for wpis in okno)
        zuzyte = sum(wpis.zuzyte for wpis in okno)
        wykorzystanie = (
            (Decimal(100) * zuzyte / przydzielone).quantize(Decimal("0.1")) if przydzielone else None
        )
        wiersze.append(_wiersz(klucz, dane[klucz], koszt_tygodnia[klucz[0]], wykorzystanie, p))
    return wiersze


# --- raport ----------------------------------------------------------------------------------------


@dataclass(frozen=True)
class Raport:
    temat: str
    tekst: str
    html: str


def _zl(grosze: Any) -> str:
    if grosze is None:
        return "—"
    kwota = Decimal(grosze) / 100
    calosc = f"{abs(kwota):,.2f}".replace(",", " ").replace(".", ",")
    return f"{'−' if kwota < 0 else ''}{calosc} zł"


def _proc(wartosc: Any) -> str:
    return "—" if wartosc is None else f"{Decimal(wartosc):.1f}".replace(".", ",") + "%"


KOLUMNY: tuple[tuple[str, str, Callable[[Any], str]], ...] = (
    ("Tydzień od", "tydzien", lambda dzien: dzien.isoformat()),
    ("Plan", "plan", str),
    ("Faktury", "faktury", str),
    ("Przychód netto", "przychod_netto_gr", _zl),
    ("Koszt modelu AI", "koszt_modelu_gr", _zl),
    ("Marża", "marza_gr", _zl),
    ("Marża %", "marza_proc", _proc),
    ("Wykorzystanie 4 tyg.", "wykorzystanie_4_tyg_proc", _proc),
)


def raport(wiersze: list[dict[str, Any]], wartosci: dict[str, Decimal | None], tygodnie: int) -> Raport:
    """Wiadomość do właściciela: tabela tygodni i planów, braki parametrów, parametry w użyciu."""
    naglowki = [naglowek for naglowek, _, _ in KOLUMNY]
    tabela = [[forma(wiersz.get(klucz)) for _, klucz, forma in KOLUMNY] for wiersz in wiersze]
    temat = f"Marża planów — ostatnie {tygodnie} tygodni"
    uwagi = []
    if braki := brakujace(wartosci):
        uwagi.append(
            f"Brak parametrów: {', '.join(braki)} — kwoty od nich zależne są puste "
            "(nexus-home-cli marza --ustaw nazwa=wartość)."
        )
    if not wiersze:
        uwagi.append("W tym okresie nie ma faktur ani pracy na kontach klientów.")
    uzyte = "; ".join(f"{nazwa} = {'brak' if w is None else w}" for nazwa, w in wartosci.items())
    szerokosci = [max(len(komorka) for komorka in kolumna) for kolumna in zip(naglowki, *tabela, strict=True)]

    def wiersz_tekstu(komorki: list[str]) -> str:
        return "  ".join(k.ljust(s) for k, s in zip(komorki, szerokosci, strict=True)).rstrip()

    def wiersz_html(znacznik: str, komorki: list[str]) -> str:
        return "<tr>" + "".join(f"<{znacznik}>{html.escape(k)}</{znacznik}>" for k in komorki) + "</tr>"

    tekst = "\n".join(
        [
            temat,
            "",
            *uwagi,
            *([""] if uwagi else []),
            wiersz_tekstu(naglowki),
            *(wiersz_tekstu(komorki) for komorki in tabela),
            "",
            f"Parametry: {uzyte}",
            "Źródło: faktury i księga kredytów Nexus Home, bez kont gości.",
            "",
        ]
    )
    tresc_html = (
        f"<h1>{html.escape(temat)}</h1>"
        + "".join(f"<p>{html.escape(uwaga)}</p>" for uwaga in uwagi)
        + f"<table><thead>{wiersz_html('th', naglowki)}</thead><tbody>"
        + "".join(wiersz_html("td", komorki) for komorki in tabela)
        + f"</tbody></table><p>Parametry: {html.escape(uzyte)}</p>"
    )
    return Raport(temat=temat, tekst=tekst, html=tresc_html)

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
