"""Korespondencja stała: szablony wiadomości (Jinja2), stałe wspólne i złożenie wiadomości.

Szablony leżą w ``szablony_poczty/`` i są wynikiem generatora ``tools/poczta/build.py`` —
zmienia się je tam, nie w pakiecie. Każda wiadomość ma wersję HTML i tekstową, temat
z ``wiadomosci.json`` i zamknięty zestaw zmiennych: brak zmiennej albo zmienna spoza zestawu
to błąd, a nie pusty tekst w wysłanej wiadomości (``StrictUndefined``).
"""

from __future__ import annotations

import json
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path
from typing import Any

from jinja2 import Environment, FileSystemLoader, StrictUndefined, Template

from nexus.portal import formaty_poczty as formaty
from nexus.portal.ustawienia import PortalSettings

KATALOG = Path(__file__).with_name("szablony_poczty")
#: Wersje i daty dokumentów prawnych z ``WERSJE`` w ``frontend/src/portal/tresc-prawna.ts`` —
#: plik tworzy ``node tools/dokumenty/wersje.mjs``, więc strona, poczta i rejestr zgód mają jedno źródło.
DOKUMENTY_PRAWNE: dict[str, Any] = json.loads(
    Path(__file__).with_name("dokumenty_prawne.json").read_text(encoding="utf-8")
)
REGULAMIN_WERSJA: str = DOKUMENTY_PRAWNE["regulamin"]["wersja"]
REGULAMIN_DATA: str = DOKUMENTY_PRAWNE["regulamin"]["obowiazujeOd"]
#: Obrazy i kroje wiadomości: katalog wersjonowany, żeby zmiana znaku nie zmieniała wiadomości już wysłanych.
ZASOBY = "/marka/e-mail/v1"


class BladSzablonu(ValueError):
    """Nieznana wiadomość albo zmienne niezgodne z jej szablonem."""


@dataclass(frozen=True)
class Wiadomosc:
    """Wiadomość gotowa do wysłania: kod, temat, wersja tekstowa i HTML."""

    kod: str
    temat: str
    tekst: str
    html: str


_HTML = Environment(
    loader=FileSystemLoader(KATALOG), autoescape=True, undefined=StrictUndefined, keep_trailing_newline=True
)
_TEKST = Environment(
    loader=FileSystemLoader(KATALOG), autoescape=False, undefined=StrictUndefined, keep_trailing_newline=True
)


@lru_cache
def metadane() -> dict[str, dict[str, Any]]:
    """Opis wiadomości z ``wiadomosci.json``: temat, preheader, zmienne z przykładami."""
    dane = json.loads((KATALOG / "wiadomosci.json").read_text(encoding="utf-8"))
    return {pozycja["kod"]: pozycja for pozycja in dane["wiadomosci"]}


def kody() -> tuple[str, ...]:
    """Kody wiadomości, które Nexus wysyła."""
    return tuple(metadane())


@lru_cache
def _temat(kod: str) -> Template:
    return _TEKST.from_string(metadane()[kod]["temat"])


def wspolne(portal: PortalSettings) -> dict[str, str]:
    """Zmienne z konfiguracji, wspólne dla wszystkich wiadomości."""
    baza = portal.base_url
    return {
        "zasoby": f"{baza}{ZASOBY}",
        "adres_portalu": baza,
        "link_aplikacji": f"{baza}/",
        "link_konta": f"{baza}/portal/konto",
        "link_planu": f"{baza}/m/platnosci",
        "link_ustawien": f"{baza}/m/ustawienia",
        "link_regulaminu": f"{baza}/portal/regulamin",
        "link_prywatnosci": f"{baza}/portal/prywatnosc",
        "email_pomocy": portal.email_pomocy,
        "firma_nazwa": portal.firma_nazwa,
        "firma_adres": portal.firma_adres,
        "firma_rejestr": portal.firma_rejestr,
        "regulamin_wersja": REGULAMIN_WERSJA,
        "regulamin_data": REGULAMIN_DATA,
    }


def sprawdz_zmienne(kod: str, zmienne: dict[str, Any]) -> None:
    """Zmienne muszą odpowiadać dokładnie tym, które opisuje szablon wiadomości."""
    opis = metadane().get(kod)
    if opis is None:
        raise BladSzablonu(f"Nieznana wiadomość: {kod}.")
    wymagane = set(opis["zmienne"])
    brak = sorted(wymagane - set(zmienne))
    nadmiar = sorted(set(zmienne) - wymagane)
    if brak or nadmiar:
        raise BladSzablonu(f"Wiadomość {kod}: brak zmiennych {brak}, zbędne {nadmiar}.")


def zbuduj(kod: str, portal: PortalSettings, **zmienne: Any) -> Wiadomosc:
    """Wiadomość ``kod`` z danymi zdarzenia i konfiguracji portalu."""
    sprawdz_zmienne(kod, zmienne)
    kontekst = {**wspolne(portal), **zmienne}
    html = {nazwa: formaty.do_html(wartosc) for nazwa, wartosc in kontekst.items()}
    tekst = {nazwa: formaty.do_tekstu(wartosc) for nazwa, wartosc in kontekst.items()}
    return Wiadomosc(
        kod=kod,
        temat=" ".join(_temat(kod).render(tekst).split()),
        tekst=_TEKST.get_template(f"{kod}.txt").render(tekst),
        html=_HTML.get_template(f"{kod}.html").render(html),
    )
