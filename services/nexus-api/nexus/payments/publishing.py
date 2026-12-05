# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/payments/publishing.py
# Responsibility:   Implements publishing.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Publikacja stron klientów według planu: ile stron konto może mieć opublikowanych naraz.

Kontrolę włącza ``DANACO_NEXUS_1_PAGES_LIMITS`` (``Limity.strony``, ``uprawnienia.limit_stron``); bez
wpisu publikacja działa jak dotąd, bez limitu. Konto bez
opłaconego planu nie publikuje (klucz „probny”, domyślnie 0) — strona zostaje szkicem
z podglądem. Wartości ustala właściciel.

Sprawdzenie jest w jednym miejscu (``sprawdz_publikacje``). Woła je trasa publikacji
(``api/modules/pages.py``, odmowa 402) i — wcześniej, żeby agent nie zapowiadał publikacji,
której użytkownik i tak nie zatwierdzi — narzędzie ``site_publish``. Aktualizacja strony już
opublikowanej nie zajmuje nowego miejsca.

Publikacje ponad limit po wygaśnięciu albo zmianie planu wycofuje ``wycofaj_ponad_limit``,
pętla procesu roboczego tylko na produkcji (``DANACO_NEXUS_1_LOOPS_PRODUCTION``). Zostają strony
najstarsze (według założenia). Pozostałe dostają w metadanych datę
wycofania po karencji (``wycofanie_po``, ``DANACO_NEXUS_1_PAGES_GRACE_DAYS``), którą pokazuje moduł
Strony, a właściciel — wiadomość (szablon ``strony-wycofanie``, gdy jest w korespondencji).
Po powrocie planu albo wycofaniu innej strony data znika.
"""

from __future__ import annotations

import asyncio
import logging
import uuid
from collections import Counter, defaultdict
from datetime import UTC, datetime, timedelta
from typing import Any

from nexus.config import Settings, get_settings
from nexus.creative.pages import SiteStore, check_address, site_store, wlasciciel_strony
from nexus.db import ADMIN_OWNER, Database
from nexus.home import client as klient
from nexus.payments.permissions import STRONY_BEZ_LIMITU, LimitPrzekroczony, Limity, limity_uzytkownika
from nexus.payments.pitfalls import odczytaj_pulapy

logger = logging.getLogger(__name__)

#: Szablon wiadomości o zapowiedzianym wycofaniu publikacji (korespondencja stała, tor treści).
KOD_WYCOFANIA = "strony-wycofanie"
#: Pole metadanych strony z terminem wycofania publikacji ponad limit (ISO 8601, UTC).
POLE_WYCOFANIA = "wycofanie_po"


def kontrola_wlaczona() -> bool:
    """Czy ``DANACO_NEXUS_1_PAGES_LIMITS`` ma choć jeden poprawny wpis."""
    return bool(odczytaj_pulapy(get_settings().strony_limity, "DANACO_NEXUS_1_PAGES_LIMITS"))


def _liczba_stron(liczba: int) -> str:
    """„1 stronę”, „3 strony”, „5 stron” (biernik)."""
    if liczba == 1:
        return "1 stronę"
    if liczba % 10 in (2, 3, 4) and liczba % 100 not in (12, 13, 14):
        return f"{liczba} strony"
    return f"{liczba} stron"


class PublikacjaPonadLimit(LimitPrzekroczony):
    """Publikacja wykracza poza plan konta (402); komunikat dla użytkownika i dla agenta."""

    def __init__(self, limity: Limity, opublikowanych: int) -> None:
        super().__init__("strony", limity.strony, opublikowanych + 1, limity.nazwa_planu)
        if limity.probny:
            komunikat = (
                "Publikacja stron jest dostępna w opłaconym planie. Bez niego strona "
                "zostaje szkicem z podglądem."
            )
        elif limity.strony <= 0:
            komunikat = f"Plan {limity.nazwa_planu} nie obejmuje publikacji stron. Wybierz wyższy plan."
        else:
            komunikat = (
                f"Plan {limity.nazwa_planu} pozwala opublikować naraz {_liczba_stron(limity.strony)}. "
                "Wycofaj publikację innej strony albo przejdź na wyższy plan."
            )
        self.args = (komunikat,)


def opublikowane(store: SiteStore) -> list[dict[str, Any]]:
    """Opublikowane strony magazynu od najstarszej (data założenia, potem adres).

    Kolejność rozstrzyga, które publikacje zostają przy niższym planie: najstarsze strony,
    jak najstarsze skrzynki pocztowe. Data publikacji zmienia się przy każdej aktualizacji,
    więc nie nadaje się na podstawę.
    """
    strony = [meta for meta in store.list_sites() if meta.get("published_at")]
    return sorted(strony, key=lambda meta: (str(meta.get("created_at") or ""), str(meta.get("address"))))


def w_limicie(strony: list[dict[str, Any]], limit: int) -> list[dict[str, Any]]:
    """Strony, które mieszczą się w limicie (bez limitu — wszystkie)."""
    return list(strony) if limit == STRONY_BEZ_LIMITU else strony[: max(0, limit)]


async def sprawdz_publikacje(settings: Settings, database: Database, owner: uuid.UUID, adres: str) -> None:
    """Czy konto może opublikować stronę ``adres``; ponad limit planu — ``PublikacjaPonadLimit``.

    Nowa publikacja potrzebuje wolnego miejsca w limicie. Aktualizacja strony już opublikowanej
    przechodzi, gdy strona mieści się w limicie (po obniżeniu planu — gdy nie czeka na wycofanie).
    Właściciel instalacji limitu nie ma.
    """
    if owner == ADMIN_OWNER:
        return
    limity = await limity_uzytkownika(settings, owner)
    if limity.strony == STRONY_BEZ_LIMITU:
        return
    adres = check_address(adres)
    strony = await asyncio.to_thread(opublikowane, site_store(settings, owner))
    if any(meta.get("address") == adres for meta in w_limicie(strony, limity.strony)):
        return
    if all(meta.get("address") != adres for meta in strony) and len(strony) < limity.strony:
        return
    raise PublikacjaPonadLimit(limity, len(strony))


async def stan_publikacji(settings: Settings, database: Database, owner: uuid.UUID) -> dict[str, Any]:
    """Limit i liczba opublikowanych stron konta dla modułu Strony (``limit`` = None — bez limitu)."""
    strony = await asyncio.to_thread(opublikowane, site_store(settings, owner))
    if owner == ADMIN_OWNER:
        return {"limit": None, "opublikowane": len(strony), "probny": False}
    limity = await limity_uzytkownika(settings, owner)
    limit = None if limity.strony == STRONY_BEZ_LIMITU else limity.strony
    return {"limit": limit, "opublikowane": len(strony), "probny": limity.probny}


def _zmienne(dostepne: dict[str, Any]) -> dict[str, Any] | None:
    """Zmienne szablonu wiadomości o wycofaniu; ``None``, gdy szablonu nie ma albo żąda nieznanej."""
    from nexus.portal import correspondence as korespondencja

    opis = korespondencja.metadane().get(KOD_WYCOFANIA)
    if opis is None:
        logger.info("Brak szablonu %s — zapowiedź wycofania tylko w module Strony.", KOD_WYCOFANIA)
        return None
    brak = [nazwa for nazwa in opis["zmienne"] if nazwa not in dostepne]
    if brak:
        logger.error("Szablon %s żąda nieznanych zmiennych: %s — wiadomość pominięta.", KOD_WYCOFANIA, brak)
        return None
    return {nazwa: dostepne[nazwa] for nazwa in opis["zmienne"]}


async def _powiadom(
    database: Database, owner: uuid.UUID, limity: Limity, adresy: list[str], termin: datetime
) -> bool:
    """Wiadomość do właściciela o zapowiedzianym wycofaniu (raz na termin); ``True`` — w kolejce."""
    from nexus.home import accounts as konta
    from nexus.portal import formats_mail as formaty
    from nexus.portal import queue_mail as kolejka_poczty
    from nexus.portal.settings import portal_settings

    kto = await konta.pobierz(database, owner)
    if kto is None or not kto.email:
        return False
    zmienne = _zmienne(
        {
            "email": kto.email,
            "imie": formaty.imie(kto.nazwa),
            "plan": limity.nazwa_planu,
            "limit": max(0, limity.strony),
            "strony": ", ".join(f"/s/{adres}/" for adres in adresy),
            "kiedy": formaty.data(termin),
            "link_stron": f"{portal_settings(get_settings()).adres_aplikacji}/m/strony",
        }
    )
    if zmienne is None:
        return False
    klucz = f"{KOD_WYCOFANIA}:{owner}:{termin.date().isoformat()}"
    return await kolejka_poczty.zakolejkuj(database, KOD_WYCOFANIA, kto.email, zmienne, klucz, owner)


async def wycofaj_ponad_limit(
    settings: Settings, database: Database, teraz: datetime | None = None
) -> dict[str, int]:
    """Krok pętli produkcyjnej: publikacje ponad limit planu — zapowiedź, po karencji wycofanie.

    Bez kontroli (``DANACO_NEXUS_1_PAGES_LIMITS`` puste) krok nic nie robi. Zwraca liczby: zapowiedziane,
    wycofane, odwolane (data wycofania zdjęta, bo strona znów mieści się w limicie).
    """
    if not kontrola_wlaczona():
        return {}
    teraz = teraz or datetime.now(UTC)
    karencja = timedelta(days=max(0, settings.strony_karencja_dni))
    wg_konta: dict[uuid.UUID, list[dict[str, Any]]] = defaultdict(list)
    for meta in await asyncio.to_thread(opublikowane, site_store(settings)):
        wg_konta[wlasciciel_strony(meta)].append(meta)
    wynik: Counter[str] = Counter()
    for owner, strony in wg_konta.items():
        if owner == ADMIN_OWNER:
            continue
        try:
            limity = await limity_uzytkownika(settings, owner)
        except klient.BladHome as blad:
            logger.warning("Limity konta %s niedostępne w Nexus Home (%s) — konto pominięte.", owner, blad)
            continue
        store = site_store(settings, owner)
        zostaja = w_limicie(strony, limity.strony)
        adresy_zostaja = {meta["address"] for meta in zostaja}
        zapowiedziane: list[str] = []
        termin_nowy = teraz + karencja
        for meta in strony:
            adres = meta["address"]
            termin = meta.get(POLE_WYCOFANIA)
            if adres in adresy_zostaja:
                if termin:
                    await asyncio.to_thread(store.update_meta, adres, **{POLE_WYCOFANIA: None})
                    wynik["odwolane"] += 1
                continue
            if not termin:
                wartosc = termin_nowy.isoformat(timespec="seconds")
                await asyncio.to_thread(store.update_meta, adres, **{POLE_WYCOFANIA: wartosc})
                zapowiedziane.append(adres)
                wynik["zapowiedziane"] += 1
            elif datetime.fromisoformat(str(termin)) <= teraz:
                await asyncio.to_thread(store.unpublish, adres)
                wynik["wycofane"] += 1
                logger.info(
                    "Wycofano publikację strony %s konta %s — ponad limit planu %s.",
                    adres,
                    owner,
                    limity.nazwa_planu,
                )
        if zapowiedziane:
            logger.info(
                "Konto %s: publikacje ponad limit planu %s (%s) — wycofanie po %s.",
                owner,
                limity.nazwa_planu,
                ", ".join(zapowiedziane),
                termin_nowy.date().isoformat(),
            )
            try:
                if await _powiadom(database, owner, limity, zapowiedziane, termin_nowy):
                    wynik["wiadomosci"] += 1
            except Exception as blad:  # noqa: BLE001 - brak wiadomości nie wstrzymuje zapowiedzi w module
                logger.warning(
                    "Konto %s: wiadomość o wycofaniu stron nie trafiła do kolejki: %s", owner, blad
                )
    return dict(wynik)

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
