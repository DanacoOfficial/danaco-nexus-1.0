# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/nexus_home/payments/prices_stripe.py
# Responsibility:   Implements prices_stripe.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Ceny brutto planów w Stripe i przeniesienie subskrypcji z cen netto z ``automatic_tax``.

Polecenie ``nexus-home-cli subskrypcje-brutto`` (bez ``--wykonaj`` tylko pokazuje, co by zrobiło) i skrypt
``deploy/stripe-zaloz-produkty.py`` (same ceny) korzystają z tego modułu, więc zakładanie cen ma jedno
miejsce. Zasady:

* Kwoty cen brutto to netto z katalogu planów plus VAT ze stawki z konfiguracji. Klucze wyszukiwania mają
  przyrostek ``_brutto`` (``KLUCZE_CEN``), więc nie dotykają cen netto Nexus 2.0 na wspólnym koncie Stripe.
* Subskrypcje do przeniesienia bierze się z bazy Nexus Home (konta z płatnym planem i identyfikatorem
  subskrypcji), nigdy z listy subskrypcji Stripe po cenie: wspólne konto ma subskrypcje innych produktów.
* Przeniesienie zmienia cenę pozycji na cenę brutto tego samego planu i okresu, wyłącza ``automatic_tax``
  i nie nalicza proporcji (``proration_behavior=none``). Okres rozliczeniowy zostaje ten sam: cena ma ten
  sam interwał, więc Stripe nie przesuwa terminu odnowienia; wynik jest sprawdzany po zmianie.
* Polecenie jest idempotentne: subskrypcja na cenie brutto bez podatku jest pomijana; żądanie do Stripe
  niesie klucz idempotencji z identyfikatorów subskrypcji i ceny.
* Dziennik: wpis ``ceny_brutto`` w ``administracja_czynnosci`` na każde przeniesione konto (identyfikatory
  subskrypcji i cen, bez adresów i nazwisk); wynik polecenia podaje tylko liczby i identyfikatory Stripe.
"""

from __future__ import annotations

import logging
import uuid
from collections.abc import Callable, Mapping
from dataclasses import dataclass, field
from typing import Any
from urllib.parse import quote

import httpx
from sqlalchemy import select

from nexus_home.admin_actions import wykonawca
from nexus_home.db import Database
from nexus_home.models.administration import CzynnoscAdministratora
from nexus_home.payments.client import BladStripe, KlientHttpStripe
from nexus_home.payments.configuration import KLUCZE_CEN, OKRESY, UstawieniaPlatnosci
from nexus_home.payments.model import STATUSY_UPRAWNIAJACE, Subskrypcja
from nexus_home.payments.plans import KATALOG, brutto, pozycja_katalogu

logger = logging.getLogger(__name__)

ZNACZNIK = "danaco-nexus"
CZYNNOSC_CENY_BRUTTO = "ceny_brutto"
CZYNNOSC_CENY_NETTO_PRZYWROCONE = "ceny_brutto_cofniete"
INTERWALY = {"miesiac": "month", "rok": "year"}
OKRESY_Z_INTERWALU = {interwal: okres for okres, interwal in INTERWALY.items()}
#: Stany subskrypcji w Stripe, które jeszcze naliczają opłaty i dlatego wymagają przeniesienia.
STATUSY_STRIPE_AKTYWNE = frozenset({"active", "trialing", "past_due"})


class KlientCenStripe(KlientHttpStripe):
    """Operacje administracyjne na produktach, cenach i subskrypcjach, których nie potrzebuje sprzedaż."""

    async def _strony(self, sciezka: str, parametry: Mapping[str, Any]) -> list[dict[str, Any]]:
        """Wszystkie strony listy Stripe (kursor ``starting_after``)."""
        wynik: list[dict[str, Any]] = []
        po = ""
        while True:
            zapytanie: dict[str, Any] = {**parametry, "limit": 100}
            if po:
                zapytanie["starting_after"] = po
            odpowiedz = await self._zadanie("GET", sciezka, zapytanie)
            dane = [dict(pozycja) for pozycja in odpowiedz.get("data", [])]
            wynik.extend(dane)
            if not odpowiedz.get("has_more") or not dane:
                return wynik
            po = str(dane[-1]["id"])

    async def produkty_aktywne(self) -> list[dict[str, Any]]:
        return await self._strony("/products", {"active": True})

    async def utworz_produkt(self, nazwa: str, opis: str, kod: str) -> dict[str, Any]:
        dane = {"name": nazwa, "description": opis, "metadata": {"nexus": ZNACZNIK, "kod": kod}}
        return await self._zadanie("POST", "/products", dane)

    async def utworz_cene(
        self, produkt: str, kwota_gr: int, waluta: str, interwal: str, klucz: str
    ) -> dict[str, Any]:
        """Cena cykliczna; klucz wyszukiwania przechodzi ze starej ceny (``transfer_lookup_key``)."""
        dane = {
            "product": produkt,
            "currency": waluta,
            "unit_amount": kwota_gr,
            "recurring": {"interval": interwal},
            "lookup_key": klucz,
            "transfer_lookup_key": True,
            "metadata": {"nexus": ZNACZNIK},
        }
        return await self._zadanie("POST", "/prices", dane)

    async def pobierz_cene(self, identyfikator: str) -> dict[str, Any]:
        return await self._zadanie("GET", f"/prices/{quote(identyfikator, safe='')}")

    async def zmien_subskrypcje(
        self,
        identyfikator: str,
        pozycja: str,
        cena: str,
        klucz_idempotencji: str,
        podatek: bool = False,
    ) -> dict[str, Any]:
        """Cena pozycji na ``cena``, ``automatic_tax`` na ``podatek`` (domyślnie wyłączony), bez proporcji."""
        dane = {
            "items": [{"id": pozycja, "price": cena}],
            "proration_behavior": "none",
            "automatic_tax": {"enabled": podatek},
        }
        sciezka = f"/subscriptions/{quote(identyfikator, safe='')}"
        return await self._zadanie("POST", sciezka, dane, klucz_idempotencji=klucz_idempotencji)

    async def wylacz_podatek(self, identyfikator: str, klucz_idempotencji: str) -> dict[str, Any]:
        """Wyłącza ``automatic_tax`` subskrypcji, która jest już na cenie brutto."""
        dane = {"automatic_tax": {"enabled": False}}
        sciezka = f"/subscriptions/{quote(identyfikator, safe='')}"
        return await self._zadanie("POST", sciezka, dane, klucz_idempotencji=klucz_idempotencji)


@dataclass
class WynikCen:
    """Ceny brutto planów: istniejące, założone i czekające na założenie (klucz wyszukiwania → cena)."""

    ceny: dict[tuple[str, str], dict[str, Any] | None] = field(default_factory=dict)
    jest: int = 0
    zalozone: int = 0
    do_zalozenia: int = 0


Wypisz = Callable[[str], None]


def klucze_zgodne_z_konfiguracja(ustawienia: UstawieniaPlatnosci) -> bool:
    """Czy Home szuka cen pod domyślnymi kluczami ``_brutto`` (zmienna ``…_CENY`` mogłaby je zastąpić)."""
    return ustawienia.cennik == KLUCZE_CEN


async def zapewnij_ceny_brutto(
    klient: KlientCenStripe, ustawienia: UstawieniaPlatnosci, wykonaj: bool, wypisz: Wypisz
) -> WynikCen:
    """Zakłada brakujące produkty i ceny brutto planów płatnych; ceny netto Nexus 2.0 zostają nietknięte.

    Cena z kluczem, który istnieje z właściwą kwotą, zostaje. Przy innej kwocie powstaje nowa cena
    i przejmuje klucz, a stara zostaje przy tych, którzy już płacą. Doładowania nie mają cen w Stripe
    (kwotę składa kasa w locie), więc nie ma tu czego zakładać.
    """
    wynik = WynikCen()
    produkty = await klient.produkty_aktywne()
    for plan in KATALOG:
        if plan.bezplatny:
            continue
        produkt = next(
            (
                p
                for p in produkty
                if (p.get("metadata") or {}).get("nexus") == ZNACZNIK
                and (p.get("metadata") or {}).get("kod") == plan.kod
            ),
            None,
        )
        if produkt is not None:
            wypisz(f"  produkt {plan.kod}: jest ({produkt['id']})")
        elif wykonaj:
            produkt = await klient.utworz_produkt(f"Danaco Nexus — {plan.nazwa}", plan.opis, plan.kod)
            wypisz(f"  produkt {plan.kod}: założony ({produkt['id']})")
        else:
            wypisz(f"  produkt {plan.kod}: DO ZAŁOŻENIA — Danaco Nexus — {plan.nazwa}")
        for okres in OKRESY:
            klucz = KLUCZE_CEN[f"{plan.kod}:{okres}"]
            kwota = brutto(plan.cena_gr(okres), ustawienia.stawka_vat)
            istniejaca = await klient.znajdz_cene(klucz)
            if istniejaca is not None and istniejaca.get("unit_amount") == kwota:
                wypisz(f"    {klucz}: jest ({istniejaca['id']})")
                wynik.jest += 1
                wynik.ceny[(plan.kod, okres)] = istniejaca
                continue
            zmiana = f" (dotąd {istniejaca['unit_amount'] / 100:.2f} zł)" if istniejaca else ""
            if not wykonaj or produkt is None:
                wypisz(f"    {klucz}: DO ZAŁOŻENIA — {kwota / 100:.2f} zł brutto{zmiana}")
                wynik.do_zalozenia += 1
                wynik.ceny[(plan.kod, okres)] = None
                continue
            cena = await klient.utworz_cene(
                str(produkt["id"]), kwota, ustawienia.waluta, INTERWALY[okres], klucz
            )
            wypisz(f"    {klucz}: założona ({cena['id']}, {kwota / 100:.2f} zł brutto){zmiana}")
            wynik.zalozone += 1
            wynik.ceny[(plan.kod, okres)] = cena
    return wynik


@dataclass
class WynikPrzeniesienia:
    """Podział subskrypcji z bazy Home po sprawdzeniu w Stripe; wartości to identyfikatory subskrypcji."""

    do_przeniesienia: list[str] = field(default_factory=list)
    przeniesione: list[str] = field(default_factory=list)
    juz_brutto: list[str] = field(default_factory=list)
    wymaga_reki: dict[str, str] = field(default_factory=dict)
    bledy: dict[str, str] = field(default_factory=dict)

    @property
    def wszystkich(self) -> int:
        return (
            len(self.do_przeniesienia)
            + len(self.przeniesione)
            + len(self.juz_brutto)
            + len(self.wymaga_reki)
            + len(self.bledy)
        )


def _identyfikator(obiekt: Any) -> str:
    """Identyfikator pola Stripe, które bywa napisem albo obiektem."""
    if isinstance(obiekt, dict):
        return str(obiekt.get("id") or "")
    return str(obiekt or "")


def _koniec_okresu(subskrypcja: Mapping[str, Any]) -> int:
    """Koniec bieżącego okresu: z subskrypcji albo z jej pierwszej pozycji (od API „basil” tylko tam)."""
    koniec = subskrypcja.get("current_period_end")
    if koniec:
        return int(koniec)
    pozycje = (subskrypcja.get("items") or {}).get("data") or []
    return int((pozycje[0] or {}).get("current_period_end") or 0) if pozycje else 0


def _podatek_wlaczony(subskrypcja: Mapping[str, Any]) -> bool:
    return bool((subskrypcja.get("automatic_tax") or {}).get("enabled"))


def _ocen(
    subskrypcja: Mapping[str, Any],
    plan: str,
    ustawienia: UstawieniaPlatnosci,
    docelowe: Mapping[tuple[str, str], Any],
) -> tuple[str, str, str, str]:
    """Rozstrzygnięcie dla jednej subskrypcji: ``(stan, powód, pozycja, cena docelowa)``.

    Stany: ``przenies`` (zmień cenę i wyłącz podatek), ``podatek`` (cena już brutto, wyłącz podatek),
    ``brutto`` (nic do zrobienia), ``reka`` (nietypowa subskrypcja, powód w drugim polu), ``czeka``
    (cena brutto jeszcze nie istnieje: w trybie próbnym przed założeniem cen to też „do przeniesienia”).
    """
    if subskrypcja.get("status") not in STATUSY_STRIPE_AKTYWNE:
        return "brutto", "", "", ""
    if subskrypcja.get("schedule"):
        return "reka", "subskrypcja ma harmonogram Stripe", "", ""
    pozycje = (subskrypcja.get("items") or {}).get("data") or []
    if len(pozycje) != 1:
        return "reka", f"liczba pozycji: {len(pozycje)} zamiast 1", "", ""
    pozycja = pozycje[0] or {}
    cena = pozycja.get("price") or {}
    cykl = cena.get("recurring") or {}
    okres = OKRESY_Z_INTERWALU.get(str(cykl.get("interval") or ""))
    if okres is None or int(cykl.get("interval_count") or 1) != 1:
        return "reka", "okres rozliczeniowy inny niż miesiąc albo rok", "", ""
    katalog = pozycja_katalogu(plan)
    if katalog is None or katalog.bezplatny or katalog.wewnetrzny:
        return "reka", f"plan {plan} nie ma ceny w Stripe", "", ""
    netto = katalog.cena_gr(okres)
    docelowa_kwota = brutto(netto, ustawienia.stawka_vat)
    if cena.get("currency") != ustawienia.waluta or cena.get("unit_amount") not in (netto, docelowa_kwota):
        return "reka", "kwota albo waluta ceny nie pasuje do cennika planu", "", ""
    docelowa = docelowe.get((plan, okres))
    if docelowa is None:
        return "czeka", "cena brutto planu jeszcze nie istnieje", str(pozycja.get("id") or ""), ""
    cena_docelowa = str(docelowa["id"])
    if _identyfikator(cena) == cena_docelowa:
        if _podatek_wlaczony(subskrypcja):
            return "podatek", "", str(pozycja.get("id") or ""), cena_docelowa
        return "brutto", "", "", ""
    return "przenies", "", str(pozycja.get("id") or ""), cena_docelowa


async def przenies_subskrypcje(
    database: Database,
    klient: KlientCenStripe,
    ustawienia: UstawieniaPlatnosci,
    ceny: WynikCen,
    wykonaj: bool,
) -> WynikPrzeniesienia:
    """Przenosi subskrypcje kont Home z cen netto z ``automatic_tax`` na ceny brutto bez podatku."""
    async with database.session() as session:
        rekordy = (
            await session.execute(
                select(Subskrypcja.uzytkownik, Subskrypcja.plan_kod, Subskrypcja.stripe_subscription_id)
                .where(Subskrypcja.stripe_subscription_id != "")
                .where(Subskrypcja.status.in_(STATUSY_UPRAWNIAJACE))
                .order_by(Subskrypcja.created_at)
            )
        ).all()
    wynik = WynikPrzeniesienia()
    for uzytkownik, plan, identyfikator in rekordy:
        try:
            aktualna = await klient.pobierz_subskrypcje(identyfikator)
        except BladStripe as blad:
            wynik.bledy[identyfikator] = f"nie udało się pobrać ze Stripe ({blad})"
            continue
        stan, powod, pozycja, docelowa = _ocen(aktualna, plan, ustawienia, ceny.ceny)
        if stan == "brutto":
            wynik.juz_brutto.append(identyfikator)
        elif stan == "reka" or (stan == "czeka" and wykonaj):
            wynik.wymaga_reki[identyfikator] = powod
        elif not wykonaj:
            wynik.do_przeniesienia.append(identyfikator)
        else:
            try:
                await _przenies_jedna(database, klient, uzytkownik, aktualna, stan, pozycja, docelowa)
            except (BladStripe, ValueError) as blad:
                wynik.bledy[identyfikator] = str(blad)
            else:
                wynik.przeniesione.append(identyfikator)
    return wynik


async def _przenies_jedna(
    database: Database,
    klient: KlientCenStripe,
    uzytkownik: str,
    przed: Mapping[str, Any],
    stan: str,
    pozycja: str,
    docelowa: str,
) -> None:
    identyfikator = str(przed["id"])
    klucz = f"nexus-home-brutto-{identyfikator}-{docelowa}"
    if stan == "podatek":
        po = await klient.wylacz_podatek(identyfikator, klucz)
    else:
        po = await klient.zmien_subskrypcje(identyfikator, pozycja, docelowa, klucz)
    pozycje_po = (po.get("items") or {}).get("data") or []
    cena_po = _identyfikator((pozycje_po[0] or {}).get("price")) if pozycje_po else ""
    if cena_po != docelowa or _podatek_wlaczony(po):
        raise ValueError(f"Stripe nie zastosował zmiany (cena {cena_po or 'brak'}, podatek automatyczny)")
    if _koniec_okresu(po) != _koniec_okresu(przed):
        raise ValueError("okres rozliczeniowy zmienił się po przeniesieniu — sprawdź subskrypcję w Stripe")
    cena_przed = _identyfikator(((przed.get("items") or {}).get("data") or [{}])[0].get("price"))
    try:
        konto = uuid.UUID(uzytkownik)
    except ValueError:
        return
    async with database.session() as session:
        session.add(
            CzynnoscAdministratora(
                konto_id=konto,
                czynnosc=CZYNNOSC_CENY_BRUTTO,
                wykonawca=wykonawca()[:80],
                szczegoly={
                    "subskrypcja": identyfikator,
                    "cena_przed": cena_przed,
                    "cena_po": docelowa,
                    "podatek_przed": _podatek_wlaczony(przed),
                },
            )
        )


def _stan_pozycji(subskrypcja: Mapping[str, Any]) -> tuple[str, str]:
    """Identyfikatory pierwszej pozycji i jej ceny (puste, gdy subskrypcja nie ma pozycji)."""
    pozycje = (subskrypcja.get("items") or {}).get("data") or []
    if not pozycje:
        return "", ""
    return str(pozycje[0].get("id") or ""), _identyfikator(pozycje[0].get("price"))


async def _wpisy_przeniesienia(database: Database) -> dict[str, tuple[uuid.UUID, dict[str, Any]]]:
    """Dziennik przeniesień: dla każdej subskrypcji najstarszy wpis, czyli stan sprzed pierwszej zmiany."""
    async with database.session() as session:
        wpisy = (
            await session.scalars(
                select(CzynnoscAdministratora)
                .where(CzynnoscAdministratora.czynnosc == CZYNNOSC_CENY_BRUTTO)
                .order_by(CzynnoscAdministratora.created_at)
            )
        ).all()
    wynik: dict[str, tuple[uuid.UUID, dict[str, Any]]] = {}
    for wpis in wpisy:
        identyfikator = str((wpis.szczegoly or {}).get("subskrypcja") or "")
        if identyfikator and identyfikator not in wynik:
            wynik[identyfikator] = (wpis.konto_id, dict(wpis.szczegoly))
    return wynik


async def cofnij_przeniesienie(
    database: Database, klient: KlientCenStripe, wykonaj: bool
) -> WynikPrzeniesienia:
    """Przywraca subskrypcje z dziennika na cenę sprzed przeniesienia i dawny ``automatic_tax``.

    Dotyczy wyłącznie subskrypcji, które mają wpis ``ceny_brutto`` w ``administracja_czynnosci``. Subskrypcja,
    która już ma zapamiętaną cenę i ustawienie podatku, jest pomijana (idempotencja); cena zmieniona
    od przeniesienia, harmonogram, kilka pozycji albo nieaktywna dawna cena to „do ręcznego sprawdzenia”.
    Wpisy sprzed pola ``podatek_przed`` przyjmują, że podatek był włączony (po to była zmiana).
    """
    wynik = WynikPrzeniesienia()
    for identyfikator, (konto, szczegoly) in (await _wpisy_przeniesienia(database)).items():
        cena_netto = str(szczegoly.get("cena_przed") or "")
        cena_brutto = str(szczegoly.get("cena_po") or "")
        podatek = bool(szczegoly.get("podatek_przed", True))
        try:
            aktualna = await klient.pobierz_subskrypcje(identyfikator)
        except BladStripe as blad:
            wynik.bledy[identyfikator] = f"nie udało się pobrać ze Stripe ({blad})"
            continue
        pozycja, cena_teraz = _stan_pozycji(aktualna)
        if aktualna.get("status") not in STATUSY_STRIPE_AKTYWNE:
            wynik.juz_brutto.append(identyfikator)
        elif aktualna.get("schedule") or len((aktualna.get("items") or {}).get("data") or []) != 1:
            wynik.wymaga_reki[identyfikator] = "subskrypcja ma harmonogram albo kilka pozycji"
        elif cena_teraz == cena_netto and _podatek_wlaczony(aktualna) == podatek:
            wynik.juz_brutto.append(identyfikator)
        elif cena_teraz not in (cena_netto, cena_brutto):
            wynik.wymaga_reki[identyfikator] = "cena zmieniona od przeniesienia, nie cofam"
        elif not wykonaj:
            wynik.do_przeniesienia.append(identyfikator)
        else:
            try:
                await _cofnij_jedna(
                    database, klient, konto, aktualna, pozycja, cena_netto, cena_brutto, podatek
                )
            except (BladStripe, ValueError) as blad:
                wynik.bledy[identyfikator] = str(blad)
            else:
                wynik.przeniesione.append(identyfikator)
    return wynik


async def _cofnij_jedna(
    database: Database,
    klient: KlientCenStripe,
    konto: uuid.UUID,
    przed: Mapping[str, Any],
    pozycja: str,
    cena_netto: str,
    cena_brutto: str,
    podatek: bool,
) -> None:
    identyfikator = str(przed["id"])
    if not bool((await klient.pobierz_cene(cena_netto)).get("active")):
        raise ValueError(f"dawna cena {cena_netto} jest nieaktywna w Stripe — przywróć ją albo zmień ręcznie")
    klucz = f"nexus-home-brutto-cofnij-{identyfikator}-{cena_netto}"
    po = await klient.zmien_subskrypcje(identyfikator, pozycja, cena_netto, klucz, podatek)
    _, cena_po = _stan_pozycji(po)
    if cena_po != cena_netto or _podatek_wlaczony(po) != podatek:
        raise ValueError(f"Stripe nie zastosował cofnięcia (cena {cena_po or 'brak'})")
    if _koniec_okresu(po) != _koniec_okresu(przed):
        raise ValueError("okres rozliczeniowy zmienił się po cofnięciu — sprawdź subskrypcję w Stripe")
    async with database.session() as session:
        session.add(
            CzynnoscAdministratora(
                konto_id=konto,
                czynnosc=CZYNNOSC_CENY_NETTO_PRZYWROCONE,
                wykonawca=wykonawca()[:80],
                szczegoly={
                    "subskrypcja": identyfikator,
                    "cena_z": cena_brutto,
                    "cena_na": cena_netto,
                    "podatek": podatek,
                },
            )
        )


def opis_przeniesienia(wynik: WynikPrzeniesienia, wykonaj: bool) -> list[str]:
    """Podsumowanie dla administratora: liczby i identyfikatory Stripe, bez danych kont."""
    wiersze = [f"Subskrypcje kont Home z płatnym planem: {wynik.wszystkich}."]
    if wykonaj:
        wiersze.append(f"  przeniesione na cenę brutto bez Stripe Tax: {len(wynik.przeniesione)}")
        wiersze += [f"    {identyfikator}" for identyfikator in wynik.przeniesione]
    else:
        wiersze.append(f"  do przeniesienia na cenę brutto bez Stripe Tax: {len(wynik.do_przeniesienia)}")
        wiersze += [f"    {identyfikator}" for identyfikator in wynik.do_przeniesienia]
    wiersze.append(f"  już na cenie brutto bez Stripe Tax albo nieaktywne w Stripe: {len(wynik.juz_brutto)}")
    wiersze.append(f"  do ręcznego sprawdzenia: {len(wynik.wymaga_reki)}")
    wiersze += [f"    {identyfikator}: {powod}" for identyfikator, powod in wynik.wymaga_reki.items()]
    wiersze.append(f"  błędy: {len(wynik.bledy)}")
    wiersze += [f"    {identyfikator}: {powod}" for identyfikator, powod in wynik.bledy.items()]
    return wiersze


def opis_cofniecia(wynik: WynikPrzeniesienia, wykonaj: bool) -> list[str]:
    """Podsumowanie cofnięcia: liczby i identyfikatory Stripe, bez danych kont."""
    wiersze = [f"Subskrypcje z dziennika przeniesień: {wynik.wszystkich}."]
    if wykonaj:
        wiersze.append(f"  przywrócone na dawną cenę i ustawienie podatku: {len(wynik.przeniesione)}")
        wiersze += [f"    {identyfikator}" for identyfikator in wynik.przeniesione]
    else:
        wiersze.append(f"  do przywrócenia na dawną cenę i ustawienie podatku: {len(wynik.do_przeniesienia)}")
        wiersze += [f"    {identyfikator}" for identyfikator in wynik.do_przeniesienia]
    wiersze.append(f"  już w dawnym stanie albo nieaktywne w Stripe: {len(wynik.juz_brutto)}")
    wiersze.append(f"  do ręcznego sprawdzenia: {len(wynik.wymaga_reki)}")
    wiersze += [f"    {identyfikator}: {powod}" for identyfikator, powod in wynik.wymaga_reki.items()]
    wiersze.append(f"  błędy: {len(wynik.bledy)}")
    wiersze += [f"    {identyfikator}: {powod}" for identyfikator, powod in wynik.bledy.items()]
    return wiersze


async def cofnij_na_ceny_netto(
    database: Database,
    ustawienia: UstawieniaPlatnosci,
    wykonaj: bool,
    wypisz: Wypisz,
    transport: httpx.AsyncBaseTransport | None = None,
) -> int:
    """Polecenie powrotu: cofa przeniesienie z dziennika; kod 1, gdy coś wymaga uwagi administratora."""
    if not ustawienia.skonfigurowane:
        raise BladStripe("Brak klucza Stripe: ustaw DANACO_NEXUS_1_HOME_PAYMENTS_STRIPE_KEY_FILE.", 503)
    klient = KlientCenStripe(ustawienia, transport)
    try:
        tryb = "testowy" if ustawienia.tryb_probny else "prawdziwy"
        wypisz(f"Konto Stripe: tryb {tryb}{'' if wykonaj else ' — tryb próbny, nic nie zmieniam'}")
        wynik = await cofnij_przeniesienie(database, klient, wykonaj)
    finally:
        await klient.zamknij()
    for wiersz in opis_cofniecia(wynik, wykonaj):
        wypisz(wiersz)
    if not wykonaj:
        wypisz("Tryb próbny: żadnej zmiany nie wykonano. Ponów z --cofnij --wykonaj.")
    return 1 if wynik.wymaga_reki or wynik.bledy else 0


async def przenies_na_ceny_brutto(
    database: Database,
    ustawienia: UstawieniaPlatnosci,
    wykonaj: bool,
    wypisz: Wypisz,
    transport: httpx.AsyncBaseTransport | None = None,
) -> int:
    """Zakłada brakujące ceny brutto i przenosi subskrypcje; kod 1, gdy coś wymaga uwagi administratora."""
    if not ustawienia.skonfigurowane:
        raise BladStripe("Brak klucza Stripe: ustaw DANACO_NEXUS_1_HOME_PAYMENTS_STRIPE_KEY_FILE.", 503)
    klient = KlientCenStripe(ustawienia, transport)
    try:
        tryb = "testowy" if ustawienia.tryb_probny else "prawdziwy"
        wypisz(f"Konto Stripe: tryb {tryb}{'' if wykonaj else ' — tryb próbny, nic nie zmieniam'}")
        if not klucze_zgodne_z_konfiguracja(ustawienia):
            wypisz(
                "UWAGA: DANACO_NEXUS_1_HOME_PAYMENTS_PRICES zmienia klucze cen planów; przeniesienie używa "
                "domyślnych "
                "kluczy z przyrostkiem _brutto, więc sprawdź, czy Home szuka tych samych cen."
            )
        wypisz(f"Ceny planów (brutto, VAT {ustawienia.stawka_vat}% dodany do kwot netto z katalogu):")
        ceny = await zapewnij_ceny_brutto(klient, ustawienia, wykonaj, wypisz)
        wynik = await przenies_subskrypcje(database, klient, ustawienia, ceny, wykonaj)
    finally:
        await klient.zamknij()
    for wiersz in opis_przeniesienia(wynik, wykonaj):
        wypisz(wiersz)
    if not wykonaj:
        wypisz("Tryb próbny: żadnej zmiany nie wykonano. Ponów z --wykonaj.")
    return 1 if wynik.wymaga_reki or wynik.bledy else 0

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
