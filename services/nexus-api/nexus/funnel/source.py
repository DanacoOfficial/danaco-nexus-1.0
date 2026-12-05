# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/funnel/source.py
# Responsibility:   Implements source.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Źródło pierwszego wejścia konta: parametry kampanii, strona wejścia i domena odsyłająca.

Interfejs wysyła je po pierwszym logowaniu (``POST /api/funnel/source``),
biorąc je z adresu, pod którym ktoś wszedł do aplikacji — bez zapisu w przeglądarce.
Serwer przyjmuje wyłącznie znane pola i wyłącznie w bezpiecznej postaci: parametry kampanii
z ograniczonego zestawu znaków, ścieżkę bez zapytania i samą domenę odsyłającą (bez ścieżki,
bez adresów IP, bez własnej witryny). Pierwszy zapis konta jest ostateczny. Całość działa
tylko przy włączonym ``DANACO_NEXUS_1_FUNNEL_SOURCE_INPUTS`` — do wejścia w życie polityki 1.4.
Konwencję parametrów opisuje dokumentacja/funnel/utm.md.
"""

from __future__ import annotations

import ipaddress
import re
import uuid
from collections.abc import Mapping
from typing import Any
from urllib.parse import urlsplit

from sqlalchemy.exc import IntegrityError

from nexus.db import Database
from nexus.funnel.settings import UstawieniaLejka
from nexus.models.funnel import ZrodloWejscia

POLA_UTM = ("utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term")
#: Własne domeny: przejście między nimi to nawigacja, a nie źródło wejścia.
WLASNE_DOMENY = ("danaco-nexus.pl",)
_ZNAKI_UTM = re.compile(r"[^a-z0-9._~+\- ]")
_ZNAKI_SCIEZKI = re.compile(r"^/[A-Za-z0-9/._~\-]*$")
_ZNAKI_WEZWANIA = re.compile(r"[^a-z0-9_\-]")


def _utm(wartosc: Any) -> str:
    if not isinstance(wartosc, str):
        return ""
    return re.sub(r"\s+", " ", _ZNAKI_UTM.sub("", wartosc.strip().lower()))[:100].strip()


def _strona(wartosc: Any) -> str:
    if not isinstance(wartosc, str):
        return ""
    sciezka = wartosc.split("?", 1)[0].split("#", 1)[0][:200]
    return sciezka if _ZNAKI_SCIEZKI.match(sciezka) else ""


def _domena(wartosc: Any) -> str:
    """Sama nazwa hosta z adresu odsyłającego; pusto dla IP, własnej witryny i śmieci."""
    if not isinstance(wartosc, str) or not wartosc.strip():
        return ""
    tekst = wartosc.strip()
    try:
        host = urlsplit(tekst if "//" in tekst else f"//{tekst}").hostname or ""
    except ValueError:
        return ""
    host = host.lower().rstrip(".")
    if not host or len(host) > 253 or not re.fullmatch(r"[a-z0-9.\-]+", host):
        return ""
    try:
        ipaddress.ip_address(host)
        return ""
    except ValueError:
        pass
    if any(host == domena or host.endswith(f".{domena}") for domena in WLASNE_DOMENY):
        return ""
    return host


def normalizuj(dane: Mapping[str, Any]) -> dict[str, str]:
    """Pola źródła wejścia w bezpiecznej postaci; puste pola pomija."""
    wynik = {pole: _utm(dane.get(pole)) for pole in POLA_UTM}
    wynik["strona_wejscia"] = _strona(dane.get("strona"))
    wynik["domena_odsylajaca"] = _domena(dane.get("odsylajacy"))
    wezwanie = dane.get("z")
    wynik["wezwanie"] = (
        _ZNAKI_WEZWANIA.sub("", wezwanie.strip().lower())[:60] if isinstance(wezwanie, str) else ""
    )
    return {pole: wartosc for pole, wartosc in wynik.items() if wartosc}


async def zapisz_zrodlo(
    database: Database,
    konto: uuid.UUID,
    dane: Mapping[str, Any],
    ustawienia: UstawieniaLejka | None = None,
) -> bool:
    """Zapisuje źródło pierwszego wejścia konta; ``False`` przy wyłączonym zapisie, braku danych
    albo gdy konto ma już źródło."""
    if not (ustawienia or UstawieniaLejka()).zrodlo_wejscia:
        return False
    pola = normalizuj(dane)
    # Sama strona wejścia bez kampanii i odsyłacza też się liczy (wejście wprost); bez żadnego
    # pola nie ma czego zapisać.
    if not pola:
        return False
    try:
        async with database.session() as session:
            if await session.get(ZrodloWejscia, konto) is not None:
                return False
            session.add(ZrodloWejscia(konto_id=konto, **pola))
    except IntegrityError:
        # Równoległe wywołanie tego samego konta (ponowiony sygnał z przeglądarki) zapisało źródło
        # pierwsze — pierwszy zapis jest ostateczny. Jedynym ograniczeniem tabeli jest klucz konta.
        return False
    return True

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
