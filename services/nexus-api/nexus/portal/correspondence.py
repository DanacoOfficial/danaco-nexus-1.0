# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/portal/correspondence.py
# Responsibility:   Implements correspondence.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Korespondencja stała: szablony wiadomości (Jinja2), stałe wspólne i złożenie wiadomości.

Szablony leżą w ``mail_templates/`` i są wynikiem generatora ``narzedzia/mail/build.py`` —
zmienia się je tam, nie w pakiecie. Każda wiadomość ma wersję HTML i tekstową, temat
z ``messages.json`` i zamknięty zestaw zmiennych: brak zmiennej albo zmienna spoza zestawu
to błąd, a nie pusty tekst w wysłanej wiadomości (``StrictUndefined``).
"""

from __future__ import annotations

import json
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path
from typing import Any

from jinja2 import Environment, FileSystemLoader, StrictUndefined, Template

from nexus.portal import formats_mail as formaty
from nexus.portal.kanaly import ADRES_PLATFORMY
from nexus.portal.settings import PortalSettings

KATALOG = Path(__file__).with_name("mail_templates")
#: Kod wiadomości (klucz w danych) → nazwa pliku szablonu bez rozszerzenia.
PLIKI_SZABLONOW = {
    "kontakt-potwierdzenie": "contact-confirmation",
    "kontakt-zespol": "contact-team",
    "strony-wycofanie": "pages-withdrawal",
}
#: Wersja i data regulaminu platformy w Nexus Home (https://danaco-nexus.pl/terms).
REGULAMIN_WERSJA = "1.3.1"
REGULAMIN_DATA = "7 października 2026"
#: Obrazy i kroje wiadomości: katalog wersjonowany, żeby zmiana znaku nie zmieniała wiadomości już wysłanych.
ZASOBY = "/brand/e-mail/v1"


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
# Temat i wersja tekstowa to zwykły tekst, nie HTML — zmiana znaków w nim (&amp; zamiast &) zepsułaby treść.
_TEKST = Environment(  # nosec B701
    loader=FileSystemLoader(KATALOG), autoescape=False, undefined=StrictUndefined, keep_trailing_newline=True
)


@lru_cache
def metadane() -> dict[str, dict[str, Any]]:
    """Opis wiadomości z ``messages.json``: temat, preheader, zmienne z przykładami."""
    dane = json.loads((KATALOG / "messages.json").read_text(encoding="utf-8"))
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
    app = portal.adres_aplikacji
    return {
        "zasoby": f"{baza}{ZASOBY}",
        "adres_portalu": baza,
        "link_aplikacji": f"{app}/",
        "link_konta": f"{app}/portal/konto",
        "link_planu": f"{app}/m/platnosci",
        "link_ustawien": f"{app}/m/ustawienia",
        "link_regulaminu": f"{ADRES_PLATFORMY}/terms",
        "link_prywatnosci": f"{ADRES_PLATFORMY}/privacy",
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
        tekst=_TEKST.get_template(f"{PLIKI_SZABLONOW.get(kod, kod)}.txt").render(tekst),
        html=_HTML.get_template(f"{PLIKI_SZABLONOW.get(kod, kod)}.html").render(html),
    )

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
