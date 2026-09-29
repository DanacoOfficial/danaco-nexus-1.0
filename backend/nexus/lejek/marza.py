"""Tygodniowy raport marży planów z księgi kredytów (plan lejka S36).

Widok ``lejek_marza_tygodniowa`` (PostgreSQL, pulpit S27) daje wiersz na tydzień i plan:

* przychód — faktury opłacone (``platnosci_faktury``: subskrypcje i doładowania), brutto, VAT
  zawarty w kwocie, prowizja Stripe i przychód netto;
* praca — z księgi kredytów (``platnosci_kredyty_ruchy``): kredyty przydzielone i zużyte, konta
  z pracą i wykorzystanie przydziału w ostatnich czterech tygodniach;
* koszt silnika — koszt cennikowy przebiegów zapisany w księdze przy każdym obciążeniu
  (``szczegoly.uzycie.total_cost_usd``) po kursie, w części faktycznie płaconej za zużycie, oraz
  stałe opłaty kont silnika rozdzielone na plany według udziału w koszcie cennikowym tygodnia;
* marża — przychód netto minus koszt silnika, kwotowo i w procentach przychodu netto.

Plan konta: subskrypcja, a bez niej plan z konta portalu. Konta testowe są wyłączone
(``konta_bez_testowych``). Tydzień zaczyna się w poniedziałek (czas polski).

Model kosztu nie jest rozstrzygnięty (S01 wykreślone), więc wszystko, czego baza nie wie, to
parametr w tabeli ``lejek_parametry_marzy`` (``nexus-cli lejek marza --ustaw nazwa=wartość``).
Brak parametru, od którego zależy kwota, daje w widoku NULL, a raport wymienia, czego brakuje —
zamiast pokazać marżę policzoną na zerach. Raport e-mailem do właściciela: ``--wyslij``
(adres ``NEXUS_LEJEK_RAPORT_MARZY_DO``, pocztą aplikacji; co poniedziałek — timer
``danaco-nexus-raport-marzy``, który włącza właściciel).
"""

from __future__ import annotations

import html
from collections.abc import Callable
from dataclasses import dataclass
from datetime import date
from decimal import Decimal, InvalidOperation
from typing import TYPE_CHECKING, Any

from sqlalchemy import select, text

from nexus.db import Database, utcnow
from nexus.models.lejek import ParametrMarzy

if TYPE_CHECKING:
    from nexus.portal.korespondencja import Wiadomosc

WIDOK = "lejek_marza_tygodniowa"
STREFA = "Europe/Warsaw"
#: Tygodni w raporcie e-mail i na pulpicie.
TYGODNIE = 8


@dataclass(frozen=True)
class Parametr:
    opis: str
    #: Wartość, gdy parametru nie ustawiono; None — kwoty zależne od niego są puste (NULL).
    domyslna: Decimal | None
    maksimum: Decimal | None = None


PARAMETRY: dict[str, Parametr] = {
    "kurs_usd_pln": Parametr("kurs USD/PLN (NBP) do przeliczenia kosztu cennikowego silnika", None),
    "stawka_vat_proc": Parametr(
        "VAT zawarty w kwotach faktur, % (brak = 0: spółka poza rejestrem podatników VAT, ceny końcowe)",
        Decimal(0),
        Decimal(100),
    ),
    "prowizja_stripe_proc": Parametr("prowizja Stripe od opłaconej faktury, % kwoty", None, Decimal(100)),
    "prowizja_stripe_gr": Parametr("prowizja Stripe od opłaconej faktury, stała część w groszach", None),
    "koszt_api_udzial_proc": Parametr(
        "część kosztu cennikowego płacona za zużycie, % (klucz API = 100, konta subskrypcyjne = 0)",
        Decimal(0),
        Decimal(100),
    ),
    "koszt_kont_silnika_zl_miesiecznie": Parametr(
        "stałe opłaty kont silnika w zł miesięcznie, rozdzielane na plany według zużycia", None
    ),
}


def _klucz(kolumna: str) -> str:
    """Identyfikator konta jak w ``nexus.lejek.widoki.klucz`` (32 znaki szesnastkowe)."""
    return f"replace(lower(cast({kolumna} AS VARCHAR(36))), '-', '')"


def _tydzien(kolumna: str) -> str:
    return f"CAST(date_trunc('week', {kolumna} AT TIME ZONE '{STREFA}') AS DATE)"


def _parametr(nazwa: str) -> str:
    wartosc = f"(SELECT CAST(p.wartosc AS NUMERIC) FROM lejek_parametry_marzy p WHERE p.nazwa = '{nazwa}')"
    domyslna = PARAMETRY[nazwa].domyslna
    return wartosc if domyslna is None else f"COALESCE({wartosc}, {domyslna})"


def widok_sql() -> str:
    """Zapytanie widoku ``lejek_marza_tygodniowa`` (PostgreSQL: FILTER, okna z zakresem dat)."""
    return (
        "WITH parametry AS (SELECT "
        f"{_parametr('kurs_usd_pln')} AS kurs, {_parametr('stawka_vat_proc')} AS vat, "
        f"{_parametr('prowizja_stripe_proc')} AS prowizja_proc, "
        f"{_parametr('prowizja_stripe_gr')} AS prowizja_stala, "
        f"{_parametr('koszt_api_udzial_proc')} AS udzial_api, "
        f"{_parametr('koszt_kont_silnika_zl_miesiecznie')} AS konta_zl), "
        "plany AS (SELECT k.konto, COALESCE(NULLIF(s.plan_kod, ''), NULLIF(k.plan, ''), 'bez planu') AS plan "
        "FROM konta_bez_testowych k "
        f"LEFT JOIN platnosci_subskrypcje s ON {_klucz('s.uzytkownik')} = k.konto), "
        f"przychod AS (SELECT {_tydzien('f.oplacona_at')} AS tydzien, p.plan, count(*) AS faktury, "
        "sum(f.kwota_gr) AS brutto_gr FROM platnosci_faktury f "
        f"JOIN plany p ON p.konto = {_klucz('f.uzytkownik')} "
        "WHERE f.status = 'paid' AND f.kwota_gr > 0 AND f.oplacona_at IS NOT NULL GROUP BY 1, 2), "
        f"ksiega AS (SELECT {_tydzien('r.created_at')} AS tydzien, p.plan, "
        "count(DISTINCT r.owner_id) FILTER (WHERE r.powod = 'przebieg') AS konta_z_praca, "
        "COALESCE(sum(r.zmiana) FILTER (WHERE r.zmiana > 0), 0) AS przydzielone, "
        "COALESCE(-sum(r.zmiana) FILTER (WHERE r.powod = 'przebieg'), 0) AS zuzyte, "
        "COALESCE(sum(CAST(r.szczegoly -> 'uzycie' ->> 'total_cost_usd' AS NUMERIC)) "
        "FILTER (WHERE r.powod = 'przebieg'), 0) AS koszt_usd "
        f"FROM platnosci_kredyty_ruchy r JOIN plany p ON p.konto = {_klucz('r.owner_id')} GROUP BY 1, 2), "
        "tygodnie AS (SELECT COALESCE(p.tydzien, q.tydzien) AS tydzien, COALESCE(p.plan, q.plan) AS plan, "
        "COALESCE(p.faktury, 0) AS faktury, COALESCE(p.brutto_gr, 0) AS brutto_gr, "
        "COALESCE(q.konta_z_praca, 0) AS konta_z_praca, COALESCE(q.przydzielone, 0) AS przydzielone, "
        "COALESCE(q.zuzyte, 0) AS zuzyte, COALESCE(q.koszt_usd, 0) AS koszt_usd "
        "FROM przychod p FULL OUTER JOIN ksiega q ON q.tydzien = p.tydzien AND q.plan = p.plan), "
        "wyliczenia AS (SELECT t.*, x.udzial_api, "
        "round(t.brutto_gr * x.vat / (100 + x.vat)) AS vat_gr, "
        "round(t.faktury * x.prowizja_stala + t.brutto_gr * x.prowizja_proc / 100) AS prowizja_gr, "
        "round(t.koszt_usd * x.kurs * 100) AS koszt_cennikowy_gr, "
        "round(x.konta_zl * 100 * 7 / 30.4375 * COALESCE(t.koszt_usd "
        "/ NULLIF(sum(t.koszt_usd) OVER (PARTITION BY t.tydzien), 0), 0)) AS koszt_kont_gr, "
        "round(100.0 * sum(t.zuzyte) OVER cztery / NULLIF(sum(t.przydzielone) OVER cztery, 0), 1) "
        "AS wykorzystanie_proc "
        "FROM tygodnie t CROSS JOIN parametry x WINDOW cztery AS (PARTITION BY t.plan ORDER BY t.tydzien "
        "RANGE BETWEEN INTERVAL '21 days' PRECEDING AND CURRENT ROW)), "
        "koszty AS (SELECT w.*, w.brutto_gr - w.vat_gr - w.prowizja_gr AS netto_gr, "
        "CASE WHEN w.udzial_api = 0 THEN 0 ELSE round(w.koszt_cennikowy_gr * w.udzial_api / 100) END "
        "+ w.koszt_kont_gr AS silnik_gr FROM wyliczenia w) "
        "SELECT tydzien, plan, faktury, brutto_gr AS przychod_brutto_gr, vat_gr, "
        "prowizja_gr AS prowizja_stripe_gr, netto_gr AS przychod_netto_gr, konta_z_praca, "
        "przydzielone AS kredyty_przydzielone, zuzyte AS kredyty_zuzyte, "
        "wykorzystanie_proc AS wykorzystanie_4_tyg_proc, round(koszt_usd, 4) AS koszt_cennikowy_usd, "
        "koszt_cennikowy_gr, koszt_kont_gr, silnik_gr AS koszt_silnika_gr, netto_gr - silnik_gr AS marza_gr, "
        "round(100.0 * (netto_gr - silnik_gr) / NULLIF(netto_gr, 0), 1) AS marza_proc "
        "FROM koszty"
    )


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
        rekordy = await session.scalars(select(ParametrMarzy))
        zapisane = {rekord.nazwa: Decimal(rekord.wartosc) for rekord in rekordy}
    return {nazwa: zapisane.get(nazwa, parametr.domyslna) for nazwa, parametr in PARAMETRY.items()}


def brakujace(wartosci: dict[str, Decimal | None]) -> list[str]:
    """Parametry bez wartości, a z nimi kwoty, których widok nie policzy."""
    return [nazwa for nazwa, wartosc in wartosci.items() if wartosc is None]


# --- zestawienie i raport -------------------------------------------------------------------------


async def zestawienie(database: Database, tygodnie: int = TYGODNIE) -> list[dict[str, Any]]:
    """Wiersze widoku z ostatnich ``tygodnie`` tygodni (z bieżącym), od najnowszego."""
    async with database.engine.connect() as polaczenie:
        if polaczenie.dialect.name != "postgresql":
            raise ValueError("Raport marży czyta widok pulpitu, który istnieje tylko w PostgreSQL.")
        wynik = await polaczenie.execute(
            text(
                f"SELECT * FROM {WIDOK} WHERE tydzien >= "
                f"CAST(date_trunc('week', now() AT TIME ZONE '{STREFA}') AS DATE) - CAST(:dni AS INTEGER) "
                "ORDER BY tydzien DESC, plan"
            ),
            {"dni": 7 * (max(tygodnie, 1) - 1)},
        )
        return [dict(wiersz._mapping) for wiersz in wynik]


def _zl(grosze: Any) -> str:
    if grosze is None:
        return "—"
    kwota = Decimal(grosze) / 100
    calosc = f"{abs(kwota):,.2f}".replace(",", " ").replace(".", ",")
    return f"{'−' if kwota < 0 else ''}{calosc} zł"


def _proc(wartosc: Any) -> str:
    return "—" if wartosc is None else f"{Decimal(wartosc):.1f}".replace(".", ",") + "%"


def _dzien(wartosc: Any) -> str:
    return wartosc.isoformat() if isinstance(wartosc, date) else str(wartosc)


KOLUMNY: tuple[tuple[str, str, Callable[[Any], str]], ...] = (
    ("Tydzień od", "tydzien", _dzien),
    ("Plan", "plan", str),
    ("Faktury", "faktury", str),
    ("Przychód netto", "przychod_netto_gr", _zl),
    ("Koszt silnika", "koszt_silnika_gr", _zl),
    ("Marża", "marza_gr", _zl),
    ("Marża %", "marza_proc", _proc),
    ("Wykorzystanie 4 tyg.", "wykorzystanie_4_tyg_proc", _proc),
)


def _wiersz_tekstu(komorki: list[str], szerokosci: list[int]) -> str:
    return "  ".join(komorka.ljust(szerokosc) for komorka, szerokosc in zip(komorki, szerokosci, strict=True))


def _wiersz_html(znacznik: str, komorki: list[str]) -> str:
    return "<tr>" + "".join(f"<{znacznik}>{html.escape(k)}</{znacznik}>" for k in komorki) + "</tr>"


def raport(wiersze: list[dict[str, Any]], wartosci: dict[str, Decimal | None], tygodnie: int) -> Wiadomosc:
    """Wiadomość do właściciela: tabela tygodni i planów, braki parametrów, parametry w użyciu."""
    from nexus.portal import korespondencja

    naglowki = [naglowek for naglowek, _, _ in KOLUMNY]
    tabela = [[forma(wiersz.get(klucz)) for _, klucz, forma in KOLUMNY] for wiersz in wiersze]
    temat = f"Marża planów — ostatnie {tygodnie} tygodni"
    uwagi = []
    if braki := brakujace(wartosci):
        uwagi.append(
            f"Brak parametrów: {', '.join(braki)} — kwoty od nich zależne są puste "
            "(nexus-cli lejek marza --ustaw nazwa=wartość)."
        )
    if not wiersze:
        uwagi.append("W tym okresie nie ma faktur ani pracy na kontach klientów.")
    uzyte = "; ".join(
        f"{nazwa} = {'brak' if wartosc is None else wartosc}" for nazwa, wartosc in wartosci.items()
    )
    szerokosci = [max(len(komorka) for komorka in kolumna) for kolumna in zip(naglowki, *tabela, strict=True)]
    tekst = "\n".join(
        [
            temat,
            "",
            *uwagi,
            *([""] if uwagi else []),
            _wiersz_tekstu(naglowki, szerokosci),
            *(_wiersz_tekstu(komorki, szerokosci) for komorki in tabela),
            "",
            f"Parametry: {uzyte}",
            f"Źródło: widok {WIDOK} (pulpit „Lejek sprzedażowy”), bez kont testowych.",
            "",
        ]
    )
    tresc_html = (
        f"<h1>{html.escape(temat)}</h1>"
        + "".join(f"<p>{html.escape(uwaga)}</p>" for uwaga in uwagi)
        + f"<table><thead>{_wiersz_html('th', naglowki)}</thead><tbody>"
        + "".join(_wiersz_html("td", komorki) for komorki in tabela)
        + f"</tbody></table><p>Parametry: {html.escape(uzyte)}</p>"
    )
    return korespondencja.Wiadomosc(kod="raport-marzy", temat=temat, tekst=tekst, html=tresc_html)
