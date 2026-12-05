# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/nexus_home/api/payments.py
# Responsibility:   Implements payments.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Plany i płatności konta: cennik, zakup planu przez Stripe Checkout, portal rozliczeniowy,
faktury, kupony rabatowe, kredyty i webhook Stripe.

Punkty zmieniające stan działają pod ochroną sesji konta i nagłówka aplikacji (CSRF).
Wyjątkiem jest ``POST /api/account/payments/webhook`` – wywołuje go Stripe, więc nie ma
tam sesji; jego jedynym uwierzytelnieniem jest podpis treści żądania, bez którego
odpowiedź to 400. Publiczny jest wyłącznie ``GET /api/account/payments/pricing``: katalog planów
i kwoty, czyli treść przeznaczona do publikacji na stronach platformy.
"""

from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Depends, Header, HTTPException, Request, status
from pydantic import BaseModel, Field

from nexus_home import account_directory
from nexus_home.account_directory import APLIKACJE, KontoKlienta, wymagaj_konta, wymagaj_zgod_przy_zakupie
from nexus_home.db import Database
from nexus_home.payments import credits as kredyty
from nexus_home.payments.client import BladStripe, KlientHttpStripe, KlientStripe
from nexus_home.payments.configuration import (
    OKRESY,
    UstawieniaPlatnosci,
    adresy_powrotu,
    ustawienia_platnosci,
)
from nexus_home.payments.events import przyjmij_zdarzenie
from nexus_home.payments.model import Faktura, Subskrypcja
from nexus_home.payments.permissions import limity_uzytkownika
from nexus_home.payments.plans import (
    KATALOG,
    KATALOG_WG_KODU,
    USLUGA_AGENT,
    brutto,
    do_kupienia,
)
from nexus_home.payments.services import (
    faktura_do_zaplaty,
    faktury_uzytkownika,
    ma_platna_subskrypcje,
    odswiez_faktury,
    otworz_portal,
    rozpocznij_doladowanie,
    rozpocznij_rezygnacje,
    rozpocznij_zakup,
    sprawdz_kupon,
    subskrypcja_uzytkownika,
    zsynchronizuj_po_powrocie,
)
from nexus_home.payments.signature import BladPodpisu, odczytaj_zdarzenie
from nexus_home.payments.states import KOMUNIKAT_SPRZEDAZ_WYLACZONA, stan_sprzedazy

router = APIRouter(prefix="/api/account/payments", tags=["platnosci"])

# Zdarzenie Stripe mieści się w dziesiątkach kilobajtów; megabajt to zapas, nie próg pracy.
MAX_WEBHOOK_BAJTOW = 1024 * 1024


class ZakupBody(BaseModel):
    """Żądanie zakupu: kod planu, okres rozliczeniowy i opcjonalny kupon."""

    plan: str = Field(min_length=1, max_length=30)
    okres: str = Field(max_length=10)
    kupon: str = Field("", max_length=64)
    # Zgody przed kasą: regulamin z polityką prywatności oraz żądanie rozpoczęcia usługi przed upływem
    # terminu na odstąpienie. Trzecie potwierdzenie to kwota brutto z ekranu przed kasą:
    # ``kwota_brutto_gr`` (jeśli podana) musi równać się kwocie liczonej przez serwer. Bez wszystkich trzech
    # zakup się nie zaczyna.
    zgoda_regulamin: bool = False
    zgoda_natychmiastowe: bool = False
    zgoda_kwota_brutto: bool = False
    kwota_brutto_gr: int | None = Field(default=None, ge=0, le=100_000_000)


class KuponBody(BaseModel):
    kod: str = Field(min_length=1, max_length=64)


class PowrotBody(BaseModel):
    sesja: str = Field(min_length=1, max_length=200)


def _klient(request: Request) -> KlientStripe:
    """Klient Stripe: mock podstawiony w testach albo implementacja HTTP."""
    podstawiony = getattr(request.app.state, "platnosci_klient", None)
    if podstawiony is not None:
        return podstawiony
    try:
        return KlientHttpStripe(ustawienia_platnosci())
    except BladStripe as blad:
        raise HTTPException(blad.status, str(blad)) from blad


async def _wywolaj(request: Request, operacja: Any) -> Any:
    """Wykonuje operację na kliencie Stripe i zamienia błędy na odpowiedzi HTTP."""
    klient = _klient(request)
    wlasny = getattr(request.app.state, "platnosci_klient", None) is None
    try:
        return await operacja(klient)
    except BladStripe as blad:
        raise HTTPException(blad.status, str(blad)) from blad
    finally:
        if wlasny:
            await klient.zamknij()


async def zakoncz_subskrypcje(request: Request, identyfikator: str) -> None:
    """Kończy subskrypcję w Stripe natychmiast (usunięcie konta); błąd Stripe to wyjątek HTTP 4xx/5xx.

    Subskrypcja już zakończona w Stripe (stary status w bazie, webhook jeszcze nie doszedł) nie blokuje
    usunięcia konta: nie ma czego kończyć.
    """

    async def zakoncz(klient: KlientStripe) -> None:
        aktualna = await klient.pobierz_subskrypcje(identyfikator)
        if aktualna.get("status") != "canceled":
            await klient.anuluj_subskrypcje(identyfikator)

    await _wywolaj(request, zakoncz)


def klucz_konta(konto: KontoKlienta) -> str:
    """Klucz subskrypcji: identyfikator konta — ten sam, po którym rozdzielone są kredyty."""
    return str(konto.id)


async def _zapisz_zgody_zakupu(
    database: Database, konto: KontoKlienta, kwota_brutto_gr: int | None = None
) -> None:
    await account_directory.zapisz_zgody_zakupu(database, konto.id, kwota_brutto_gr)


def _wymagaj_sprzedazy(ustawienia: UstawieniaPlatnosci) -> None:
    """Zatrzymuje operacje sprzedaży, dopóki nie ma klucza Stripe, z komunikatem dla użytkownika."""
    if not ustawienia.skonfigurowane:
        raise HTTPException(status.HTTP_409_CONFLICT, KOMUNIKAT_SPRZEDAZ_WYLACZONA)


def _adresy(request: Request) -> Any:
    return adresy_powrotu(ustawienia_platnosci(), request.app.state.settings.public_url)


async def _subskrypcja_json(
    database: Database, subskrypcja: Subskrypcja, ustawienia: UstawieniaPlatnosci
) -> dict[str, Any]:
    """Subskrypcja, limity planu i stan sprzedaży wraz z komunikatem dla użytkownika."""
    limity = await limity_uzytkownika(database, subskrypcja.uzytkownik)
    pozycja = KATALOG_WG_KODU.get(subskrypcja.plan_kod)
    zalegla = await faktura_do_zaplaty(database, subskrypcja.uzytkownik)
    return {
        "stan": stan_sprzedazy(subskrypcja, ustawienia.skonfigurowane, zalegla).mapa(),
        "faktura_do_zaplaty": _faktura_json(zalegla) if zalegla is not None else None,
        "plan": subskrypcja.plan_kod,
        "nazwa_planu": pozycja.nazwa if pozycja else subskrypcja.plan_kod,
        "status": subskrypcja.status,
        "okres": subskrypcja.okres,
        "okres_od": subskrypcja.okres_od.isoformat() if subskrypcja.okres_od else None,
        "okres_do": subskrypcja.okres_do.isoformat() if subskrypcja.okres_do else None,
        "anuluj_na_koniec": subskrypcja.anuluj_na_koniec,
        "ma_konto_stripe": bool(subskrypcja.stripe_customer_id),
        "ma_platny_plan": ma_platna_subskrypcje(subskrypcja),
        "uslugi": list(limity.uslugi),
        "krotnosc_agenta": limity.krotnosc_agenta,
        "limity": limity.mapa(),
    }


def _faktura_json(faktura: Faktura) -> dict[str, Any]:
    return {
        "id": str(faktura.id),
        "numer": faktura.numer,
        "kwota_gr": faktura.kwota_gr,
        "waluta": faktura.waluta,
        "status": faktura.status,
        "pdf_url": faktura.pdf_url,
        "strona_url": faktura.strona_url,
        "wystawiona_at": faktura.wystawiona_at.isoformat() if faktura.wystawiona_at else None,
        "oplacona_at": faktura.oplacona_at.isoformat() if faktura.oplacona_at else None,
    }


def _cennik_json() -> dict[str, Any]:
    """Cennik rozstrzygnięty przez serwer w kształcie z umowy planów (07.10.2026).

    Jedna definicja obsługuje ekran planów konta i publiczny cennik stron, więc obie
    powierzchnie pokazują te same nazwy, zakresy i kwoty. Kwoty ``cena_*_gr`` i ``doladowania_gr`` są netto;
    kwoty ``*_brutto_gr`` (VAT ze stawki z konfiguracji) pobiera kasa.
    """
    ustawienia = ustawienia_platnosci()
    lista = []
    for pozycja in sorted(KATALOG, key=lambda plan: plan.kolejnosc):
        lista.append(
            {
                "kod": pozycja.kod,
                "nazwa": pozycja.nazwa,
                "opis": pozycja.opis,
                "bezplatny": pozycja.bezplatny,
                "znacznik": pozycja.znacznik,
                "zawartosc": list(pozycja.zawartosc),
                "kolejnosc": pozycja.kolejnosc,
                # Każda aplikacja w każdym planie, także bezpłatnym (umowa planów).
                "aplikacje": list(APLIKACJE),
                "uslugi": list(pozycja.uslugi),
                "krotnosc_agenta": pozycja.krotnosc_agenta,
                "kredyty_okresowo": pozycja.kredyty_okresowo,
                "przestrzen_mb": pozycja.przestrzen_mb,
                "limity": dict(pozycja.limity),
                "cena_miesiac_gr": pozycja.cena_miesiac_gr,
                "cena_rok_gr": pozycja.cena_rok_gr,
                "cena_miesiac_brutto_gr": brutto(pozycja.cena_miesiac_gr, ustawienia.stawka_vat),
                "cena_rok_brutto_gr": brutto(pozycja.cena_rok_gr, ustawienia.stawka_vat),
                "stawka_vat": ustawienia.stawka_vat,
                "do_kupienia": {okres: do_kupienia(pozycja, okres, ustawienia) for okres in OKRESY},
            }
        )
    return {
        "waluta": ustawienia.waluta,
        "sprzedaz_aktywna": ustawienia.skonfigurowane,
        "plany": lista,
        # Przedłużenie dostępu idzie wyłącznie kwotami z cennika — strony podają je stąd.
        "doladowania_gr": list(kredyty.KWOTY_DOLADOWANIA_GR),
        "doladowania_brutto_gr": [
            brutto(kwota, ustawienia.stawka_vat) for kwota in kredyty.KWOTY_DOLADOWANIA_GR
        ],
        "stawka_vat": ustawienia.stawka_vat,
    }


#: Próg, od którego mówimy użytkownikowi, że dostęp się kończy (udział zużycia).
PROG_OSTRZEZENIA = kredyty.PROG_OSTRZEZENIA


@router.get("/credits")
async def kredyty_konta(request: Request, konto: KontoKlienta = Depends(wymagaj_konta)) -> dict[str, Any]:
    """Stan wykorzystania dostępu — paskiem, bez liczb.

    Kredyt jest jednostką rozliczeniową między nami a dostawcą modelu, nie towarem dla
    użytkownika. Pokazywanie salda w sztukach zmuszałoby go do liczenia, ile „kosztuje”
    zdanie, i robiłoby z rozmowy licznik taksówki. Dlatego na zewnątrz idzie wyłącznie
    udział zużycia (0–1), z którego interfejs rysuje pasek, oraz stan słowny.

    Historia zmian zostaje, ale bez wartości: mówi, co się działo, a nie ile czego ubyło.
    """
    database: Database = request.app.state.database
    biezace = await kredyty.stan(database, konto.id)
    udzial = kredyty.udzial_zuzycia(biezace)
    # Konto, które nigdy nie dostało przydziału (plan bez asystenta), nie ma czego wyczerpać.
    wyczerpane = biezace.przydzielone > 0 and biezace.saldo < kredyty.PROG_ZLECENIA
    stan = "wyczerpany" if wyczerpane else "konczy_sie" if udzial >= PROG_OSTRZEZENIA else "w_porzadku"
    historia = [
        {"powod": wpis["powod"], "opis": wpis["opis"], "kiedy": wpis["kiedy"]}
        for wpis in await kredyty.historia(database, konto.id, 30)
    ]
    limity = await limity_uzytkownika(database, klucz_konta(konto))
    return {
        "zuzycie": round(udzial, 4),
        "stan": stan,
        "wyczerpane": wyczerpane,
        "historia": historia,
        "doladowanie": {
            "minimum_gr": kredyty.MINIMUM_DOLADOWANIA_GR,
            "maksimum_gr": kredyty.MAKSIMUM_DOLADOWANIA_GR,
            "kwoty_szybkie_gr": list(kredyty.KWOTY_SZYBKIE_GR),
            "sprzedaz": ustawienia_platnosci().skonfigurowane,
            # Przedłużenie dotyczy pracy asystenta — tylko w planach z asystentem Nexus.
            "dostepne": USLUGA_AGENT in limity.uslugi,
        },
    }


class DoladowanieBody(BaseModel):
    """Kwota doładowania wpisana przez użytkownika (w groszach)."""

    kwota_gr: int = Field(ge=0, le=10_000_000)
    zgoda_regulamin: bool = False
    zgoda_natychmiastowe: bool = False
    zgoda_kwota_brutto: bool = False
    kwota_brutto_gr: int | None = Field(default=None, ge=0, le=100_000_000)


@router.post("/top-up/checkout")
async def checkout_doladowania(
    payload: DoladowanieBody, request: Request, konto: KontoKlienta = Depends(wymagaj_konta)
) -> dict[str, str]:
    """Rozpoczyna jednorazowe doładowanie dostępu kwotą podaną przez użytkownika."""
    _wymagaj_sprzedazy(ustawienia_platnosci())
    wymagaj_zgod_przy_zakupie(
        payload.zgoda_regulamin, payload.zgoda_natychmiastowe, payload.zgoda_kwota_brutto
    )
    database: Database = request.app.state.database
    uzytkownik = klucz_konta(konto)
    await _zapisz_zgody_zakupu(database, konto, payload.kwota_brutto_gr)
    wynik = await _wywolaj(
        request,
        lambda klient: rozpocznij_doladowanie(
            database,
            klient,
            ustawienia_platnosci(),
            _adresy(request),
            uzytkownik,
            payload.kwota_gr,
            payload.kwota_brutto_gr,
        ),
    )
    return {"url": wynik.adres, "tryb": wynik.tryb}


@router.get("/pricing")
async def cennik() -> dict[str, Any]:
    """Publiczny cennik platformy dla stron i aplikacji (bez danych konta)."""
    return _cennik_json()


@router.get("/plans")
async def plany(request: Request, konto: KontoKlienta = Depends(wymagaj_konta)) -> dict[str, Any]:
    """Cennik wraz z bieżącą subskrypcją konta i stanem sprzedaży."""
    database: Database = request.app.state.database
    dane = _cennik_json()
    uzytkownik = klucz_konta(konto)
    subskrypcja = await subskrypcja_uzytkownika(database, uzytkownik)
    dane["subskrypcja"] = await _subskrypcja_json(database, subskrypcja, ustawienia_platnosci())
    return dane


@router.get("/subscription")
async def subskrypcja(request: Request, konto: KontoKlienta = Depends(wymagaj_konta)) -> dict[str, Any]:
    """Aktywna subskrypcja użytkownika wraz z limitami planu i stanem sprzedaży."""
    database: Database = request.app.state.database
    uzytkownik = klucz_konta(konto)
    rekord = await subskrypcja_uzytkownika(database, uzytkownik)
    return await _subskrypcja_json(database, rekord, ustawienia_platnosci())


@router.post("/checkout")
async def checkout(
    payload: ZakupBody, request: Request, konto: KontoKlienta = Depends(wymagaj_konta)
) -> dict[str, str]:
    """Rozpoczyna zakup planu albo — gdy plan już jest opłacony — jego zmianę w portalu.

    Plan dotyczy całego konta.
    """
    _wymagaj_sprzedazy(ustawienia_platnosci())
    wymagaj_zgod_przy_zakupie(
        payload.zgoda_regulamin, payload.zgoda_natychmiastowe, payload.zgoda_kwota_brutto
    )
    database: Database = request.app.state.database
    uzytkownik = klucz_konta(konto)
    await _zapisz_zgody_zakupu(database, konto, payload.kwota_brutto_gr)
    wynik = await _wywolaj(
        request,
        lambda klient: rozpocznij_zakup(
            database,
            klient,
            ustawienia_platnosci(),
            _adresy(request),
            uzytkownik,
            payload.plan.strip().lower(),
            payload.okres.strip().lower(),
            payload.kupon,
            payload.kwota_brutto_gr,
        ),
    )
    return {"url": wynik.adres, "tryb": wynik.tryb, "plan": wynik.plan, "okres": wynik.okres}


@router.post("/portal")
async def portal(request: Request, konto: KontoKlienta = Depends(wymagaj_konta)) -> dict[str, str]:
    """Adres portalu rozliczeniowego Stripe (metoda płatności, rezygnacja, faktury)."""
    _wymagaj_sprzedazy(ustawienia_platnosci())
    database: Database = request.app.state.database
    uzytkownik = klucz_konta(konto)
    adres = await _wywolaj(
        request, lambda klient: otworz_portal(database, klient, _adresy(request), uzytkownik)
    )
    return {"url": adres}


@router.post("/cancellation")
async def rezygnacja(request: Request, konto: KontoKlienta = Depends(wymagaj_konta)) -> dict[str, str]:
    """Adres portalu rozliczeniowego otwartego od razu na rezygnacji z planu."""
    _wymagaj_sprzedazy(ustawienia_platnosci())
    database: Database = request.app.state.database
    uzytkownik = klucz_konta(konto)
    adres = await _wywolaj(
        request, lambda klient: rozpocznij_rezygnacje(database, klient, _adresy(request), uzytkownik)
    )
    return {"url": adres}


@router.post("/coupon")
async def kupon(
    payload: KuponBody, request: Request, konto: KontoKlienta = Depends(wymagaj_konta)
) -> dict[str, Any]:
    """Sprawdza kod rabatowy w Stripe przed zakupem."""
    _wymagaj_sprzedazy(ustawienia_platnosci())
    database: Database = request.app.state.database
    rekord = await _wywolaj(request, lambda klient: sprawdz_kupon(database, klient, payload.kod))
    return {
        "kod": rekord.kod,
        "rabat_procent": rekord.rabat_procent,
        "rabat_gr": rekord.rabat_gr,
        "waluta": rekord.waluta,
        "opis": rekord.opis,
        "wygasa_at": rekord.wygasa_at.isoformat() if rekord.wygasa_at else None,
    }


@router.post("/return")
async def powrot(
    payload: PowrotBody, request: Request, konto: KontoKlienta = Depends(wymagaj_konta)
) -> dict[str, Any]:
    """Uzgadnia stan po powrocie z Checkoutu, nie czekając na webhook."""
    database: Database = request.app.state.database
    uzytkownik = klucz_konta(konto)
    rekord = await _wywolaj(
        request,
        lambda klient: zsynchronizuj_po_powrocie(
            database, klient, ustawienia_platnosci(), uzytkownik, payload.sesja
        ),
    )
    return await _subskrypcja_json(database, rekord, ustawienia_platnosci())


@router.get("/invoices")
async def faktury(
    request: Request, odswiez: bool = False, konto: KontoKlienta = Depends(wymagaj_konta)
) -> list[dict[str, Any]]:
    """Faktury użytkownika; ``odswiez=1`` pobiera je najpierw ze Stripe."""
    database: Database = request.app.state.database
    uzytkownik = klucz_konta(konto)
    if odswiez:
        rekordy = await _wywolaj(request, lambda klient: odswiez_faktury(database, klient, uzytkownik))
    else:
        rekordy = await faktury_uzytkownika(database, uzytkownik)
    return [_faktura_json(rekord) for rekord in rekordy]


async def _tresc_webhooka(request: Request) -> bytes:
    """Treść żądania webhooka czytana strumieniem, z twardym ograniczeniem rozmiaru.

    Punkt jest publiczny, a podpis da się sprawdzić dopiero na całej treści. Bez tego limitu
    każdy mógłby wprowadzić do pamięci procesu API żądanie tej wielkości, jaką dopuszcza
    odwrotne proxy, i to bez żadnego uwierzytelnienia.
    """
    bufor = bytearray()
    async for kawalek in request.stream():
        bufor.extend(kawalek)
        if len(bufor) > MAX_WEBHOOK_BAJTOW:
            raise HTTPException(
                status.HTTP_413_CONTENT_TOO_LARGE, "Treść zdarzenia webhooka przekracza limit."
            )
    return bytes(bufor)


@router.post("/webhook", include_in_schema=False)
async def webhook(request: Request, stripe_signature: str = Header("")) -> dict[str, Any]:
    """Webhook Stripe: weryfikacja podpisu, zapis zdarzenia, idempotentna zmiana stanu."""
    ustawienia = ustawienia_platnosci()
    ladunek = await _tresc_webhooka(request)
    try:
        zdarzenie = odczytaj_zdarzenie(ladunek, stripe_signature, ustawienia.sekret_webhooka)
    except BladPodpisu as blad:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, str(blad)) from blad
    try:
        return await przyjmij_zdarzenie(request.app.state.database, ustawienia, zdarzenie)
    except Exception as blad:
        # Stripe ponawia doręczenie po odpowiedzi 500; zdarzenie jest już w dzienniku.
        raise HTTPException(
            status.HTTP_500_INTERNAL_SERVER_ERROR, "Nie udało się przetworzyć zdarzenia."
        ) from blad

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
