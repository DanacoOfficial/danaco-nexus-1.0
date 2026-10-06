"""Moduł Płatności: cennik, zakup planu przez Stripe Checkout, portal rozliczeniowy,
faktury, kupony rabatowe i webhook Stripe.

Punkty zmieniające stan działają pod ochroną sesji i nagłówka aplikacji (CSRF).
Wyjątkiem jest ``POST /api/platnosci/webhook`` – wywołuje go Stripe, więc nie ma
tam sesji; jego jedynym uwierzytelnieniem jest podpis treści żądania, bez którego
odpowiedź to 400. Publiczny jest wyłącznie ``GET /api/platnosci/cennik``: katalog
planów i kwoty, czyli treść przeznaczona do publikacji w portalu.
"""

from __future__ import annotations

import logging
import uuid
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from typing import Any

from fastapi import APIRouter, BackgroundTasks, Depends, FastAPI, Header, HTTPException, Request, status
from pydantic import BaseModel, Field
from sqlalchemy import func, select

from nexus.api.auth import require_session
from nexus.chmura_konta import uzgodnij_limit_po_zmianie_planu
from nexus.config import get_settings
from nexus.db import Database, UserSession
from nexus.models.portal import PortalUser
from nexus.platnosci import grupy, kredyty, powiadomienia
from nexus.platnosci.grupy import PlanGrupyCzlonka, konto_rozliczeniowe, plan_grupy_czlonka
from nexus.platnosci.klient import BladStripe, KlientHttpStripe, KlientStripe
from nexus.platnosci.konfiguracja import (
    OKRESY,
    UstawieniaPlatnosci,
    adresy_powrotu,
    ustawienia_platnosci,
)
from nexus.platnosci.model import STATUS_PROBNA, Faktura, Plan, Subskrypcja
from nexus.platnosci.plany import KATALOG_WG_KODU, PlanKatalogu, do_kupienia, synchronizuj_plany
from nexus.platnosci.podpis import BladPodpisu, odczytaj_zdarzenie
from nexus.platnosci.stany import KOMUNIKAT_SPRZEDAZ_WYLACZONA, stan_czlonka_grupy, stan_sprzedazy
from nexus.platnosci.uprawnienia import limit_stron, limity_planu, limity_uzytkownika, opis_przestrzeni
from nexus.platnosci.uslugi import (
    MIEJSC_MIN,
    ZgodyKasy,
    faktura_do_zaplaty,
    faktury_uzytkownika,
    ma_platna_subskrypcje,
    odswiez_faktury,
    otworz_portal,
    podglad_zmiany_planu,
    probny_wykorzystany,
    rozpocznij_doladowanie,
    rozpocznij_rezygnacje,
    rozpocznij_zakup,
    sprawdz_kupon,
    subskrypcja_uzytkownika,
    zmien_plan_z_grupa,
    zsynchronizuj_po_powrocie,
)
from nexus.platnosci.zdarzenia import przyjmij_zdarzenie, wlasciciel_zdarzenia
from nexus.portal import zgody
from nexus.portal.ustawienia import portal_settings


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    """Przy starcie zapisuje katalog planów w bazie (nazwy, opisy, limity, kwoty)."""
    await synchronizuj_plany(app.state.database, ustawienia_platnosci())
    yield


router = APIRouter(prefix="/api/platnosci", tags=["platnosci"], lifespan=lifespan)

# Zdarzenie Stripe mieści się w dziesiątkach kilobajtów; megabajt to zapas, nie próg pracy.
MAX_WEBHOOK_BAJTOW = 1024 * 1024


class ZakupBody(BaseModel):
    """Żądanie zakupu: kod planu, okres rozliczeniowy, opcjonalny kupon i pola przed kasą."""

    plan: str = Field(min_length=1, max_length=30)
    okres: str = Field(max_length=10)
    kupon: str = Field("", max_length=64)
    # Pola przed kasą (S29), wymagane przy włączonym NEXUS_PORTAL_ZGODA_REGULAMINU: akceptacja
    # regulaminu i żądanie rozpoczęcia usługi przed upływem terminu odstąpienia.
    akceptacja_regulaminu: bool = False
    natychmiastowe_wykonanie: bool = False


class KuponBody(BaseModel):
    kod: str = Field(min_length=1, max_length=64)


class PowrotBody(BaseModel):
    sesja: str = Field(min_length=1, max_length=200)


class ZmianaPlanuBody(BaseModel):
    """Zmiana planu z Grupą: plan docelowy, okres i liczba osób (liczy się tylko dla Grupy)."""

    plan: str = Field(min_length=1, max_length=30)
    okres: str = Field("miesiac", max_length=10)
    miejsca: int = Field(MIEJSC_MIN, ge=1, le=100)


class PotwierdzenieZmianyBody(ZmianaPlanuBody):
    """Potwierdzenie zmiany z chwilą rozliczenia z podglądu — faktura zgodzi się z podglądem."""

    znacznik: int = Field(ge=0)


def _klient(request: Request) -> KlientStripe:
    """Klient Stripe: atrapa podstawiona w testach albo implementacja HTTP."""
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


def klucz_konta(sesja: UserSession) -> str:
    """Klucz subskrypcji: konto zalogowanego użytkownika, nie instalacja.

    Wcześniej subskrypcja była jedna na instalację (login właściciela), więc zakup
    jednego użytkownika obejmowałby wszystkich. Kluczem jest identyfikator konta —
    ten sam, po którym rozdzielone są rozmowy, pliki i kredyty.
    """
    return str(sesja.owner_id)


def _wymagaj_sprzedazy(ustawienia: UstawieniaPlatnosci) -> None:
    """Zatrzymuje operacje sprzedaży, dopóki nie ma klucza Stripe, z komunikatem dla użytkownika."""
    if not ustawienia.skonfigurowane:
        raise HTTPException(status.HTTP_409_CONFLICT, KOMUNIKAT_SPRZEDAZ_WYLACZONA)


def _adresy(request: Request) -> Any:
    return adresy_powrotu(ustawienia_platnosci(), request.app.state.settings.public_url)


def _plan_grupy_json(plan: PlanGrupyCzlonka | None) -> dict[str, Any] | None:
    """Plan Grupa członka: grupa, założyciel i koniec opłaconego okresu (``None`` poza nim).

    Stanu płatności założyciela ani jego rezygnacji członek nie dostaje — to rozliczenie
    założyciela; członkowi wystarczy wiedzieć, kto płaci i do kiedy plan jest opłacony.
    """
    if plan is None:
        return None
    pozycja = KATALOG_WG_KODU.get(plan.subskrypcja.plan_kod)
    return {
        "nazwa": plan.grupa,
        "zalozyciel": plan.zalozyciel,
        "zalozyciel_email": plan.zalozyciel_email,
        "plan": plan.subskrypcja.plan_kod,
        "nazwa_planu": pozycja.nazwa if pozycja else plan.subskrypcja.plan_kod,
        "okres_do": plan.subskrypcja.okres_do.isoformat() if plan.subskrypcja.okres_do else None,
    }


async def _subskrypcja_json(
    database: Database, subskrypcja: Subskrypcja, ustawienia: UstawieniaPlatnosci
) -> dict[str, Any]:
    """Subskrypcja, limity planu i stan sprzedaży wraz z komunikatem dla użytkownika.

    Limity to te, które serwer naprawdę stosuje: członek opłaconej grupy dostaje limity
    planu Grupa z subskrypcji założyciela, choć jego własny rekord to plan domyślny.
    Dlatego członek dostaje też własny stan (``czlonek_grupy``) i opis planu grupy w polu
    ``grupa``. Pozostałe pola opisują własną subskrypcję konta: od nich zależą rezygnacja,
    portal rozliczeniowy i zaległa faktura, a członek może mieć też własny, opłacony plan.
    """
    limity = await limity_uzytkownika(database, subskrypcja.uzytkownik)
    pozycja = KATALOG_WG_KODU.get(subskrypcja.plan_kod)
    zalegla = await faktura_do_zaplaty(database, subskrypcja.uzytkownik)
    grupowy = await plan_grupy_czlonka(database, subskrypcja.uzytkownik)
    if grupowy is not None:
        stan = stan_czlonka_grupy(
            grupowy.subskrypcja,
            grupowy.grupa,
            grupowy.opis_zalozyciela,
            opis_przestrzeni(limity.przestrzen_mb),
        )
    else:
        stan = stan_sprzedazy(subskrypcja, ustawienia.skonfigurowane, zalegla)
    return {
        "stan": stan.mapa(),
        "grupa": _plan_grupy_json(grupowy),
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
        # Okres próbny już wykorzystany (NEXUS_PROBNY_JEDEN_RAZ): ekran planów mówi o tym zamiast
        # obiecywać dni bez opłaty. Tu tylko dane lokalne — Stripe pyta się przy zakupie.
        "probny_wykorzystany": bool(
            get_settings().probny_jeden_raz and await probny_wykorzystany(database, subskrypcja)
        ),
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


def _probny_json(pozycja: PlanKatalogu) -> dict[str, int]:
    """Zakres okresu próbnego wzięty stamtąd, skąd bierze go egzekwowanie.

    Cennik obiecuje pełny zakres planu, a przez pierwsze dni serwer stosuje węższy
    (`limity_planu` ze statusem próbnym). Gdyby cennik przepisywał te liczby z katalogu
    po swojemu, rozjechałby się z tym, co naprawdę dopuszcza `api/files.py` — a użytkownik
    poznałby różnicę dopiero odpowiedzią 413.
    """
    if pozycja.okres_probny_dni <= 0:
        return dict.fromkeys(
            ("dni", "przestrzen_mb", "kredyty", "skrzynki", "wersjonowanie", "synchronizacja"), 0
        )
    limity = limity_planu(pozycja.kod, STATUS_PROBNA)
    return {
        "dni": pozycja.okres_probny_dni,
        "przestrzen_mb": limity.przestrzen_mb,
        "kredyty": pozycja.probny_kredyty,
        "skrzynki": limity.skrzynki,
        "wersjonowanie": int(limity.wersjonowanie),
        "synchronizacja": int(limity.synchronizacja),
    }


async def _cennik_json(request: Request) -> dict[str, Any]:
    """Cennik rozstrzygnięty przez serwer: plany, kwoty w groszach i możliwość zakupu.

    Jedna definicja obsługuje moduł Płatności i publiczny cennik portalu, więc obie
    powierzchnie pokazują te same nazwy, zakresy i kwoty.
    """
    ustawienia = ustawienia_platnosci()
    database: Database = request.app.state.database
    async with database.session() as session:
        rekordy = (await session.scalars(select(Plan).where(Plan.aktywny.is_(True)))).all()
    lista = []
    for rekord in sorted(rekordy, key=lambda pozycja: pozycja.kolejnosc):
        pozycja = KATALOG_WG_KODU.get(rekord.kod)
        if pozycja is None:
            continue
        lista.append(
            {
                "kod": rekord.kod,
                "nazwa": rekord.nazwa,
                "opis": rekord.opis,
                "bezplatny": pozycja.bezplatny,
                "znacznik": pozycja.znacznik,
                "zawartosc": list(pozycja.zawartosc),
                # Kredyty i dni próbne rozstrzygają decyzję o zakupie: kredyty mówią, ile
                # pracy obejmuje plan, a okres próbny — od kiedy naliczamy opłatę.
                "kredyty_okresowo": pozycja.kredyty_okresowo,
                "okres_probny_dni": pozycja.okres_probny_dni,
                # Zakres planu rozstrzyga serwer: witryna i aplikacja mają pokazywać te
                # liczby, a nie wpisywać własnych. Okres próbny to ten sam plan w węższym
                # zakresie, więc jedzie w osobnym polu obok docelowego.
                "przestrzen_mb": pozycja.przestrzen_mb,
                "skrzynki_poczty": pozycja.skrzynki_poczty,
                "wersjonowanie": pozycja.wersjonowanie,
                "synchronizacja": pozycja.synchronizacja,
                # Ile stron wolno mieć opublikowanych naraz (NEXUS_STRONY_LIMITY); -1 — bez limitu.
                "strony": limit_stron(pozycja.kod, False),
                "probny": _probny_json(pozycja),
                "limity": rekord.limity,
                "cena_miesiac_gr": rekord.cena_miesiac_gr,
                "cena_rok_gr": rekord.cena_rok_gr,
                # Grupa: do opłaty za plan dochodzi cena za każde miejsce (co najmniej MIEJSC_MIN).
                "oplata_za_miejsce": pozycja.oplata_za_miejsce,
                "cena_miejsca_miesiac_gr": ustawienia.kwoty_groszy.get("miejsca:miesiac", 0)
                if pozycja.oplata_za_miejsce
                else 0,
                "cena_miejsca_rok_gr": ustawienia.kwoty_groszy.get("miejsca:rok", 0)
                if pozycja.oplata_za_miejsce
                else 0,
                "miejsca_min": MIEJSC_MIN if pozycja.oplata_za_miejsce else 1,
                "do_kupienia": {
                    okres: do_kupienia(
                        pozycja,
                        okres,
                        ustawienia,
                        rekord.cena_miesiac_gr if okres == "miesiac" else rekord.cena_rok_gr,
                    )
                    for okres in OKRESY
                },
            }
        )
    return {
        "waluta": ustawienia.waluta,
        "sprzedaz_aktywna": ustawienia.skonfigurowane,
        "plany": lista,
        # Przedłużenie dostępu idzie wyłącznie kwotami z cennika — witryna podaje je stąd,
        # zamiast wpisywać własne.
        "doladowania_gr": list(kredyty.KWOTY_DOLADOWANIA_GR),
    }


#: Próg, od którego mówimy użytkownikowi, że dostęp się kończy (udział zużycia).
PROG_OSTRZEZENIA = kredyty.PROG_OSTRZEZENIA


async def _start_dostepny(database: Database, konto: uuid.UUID) -> bool:
    """Czy konto nie dostało jeszcze żadnego przydziału — start przyjdzie z pierwszym zadaniem.

    Przydział startowy dopisuje ``kredyty.sprawdz_przed_zleceniem`` dopiero przy pierwszym
    zleceniu, więc świeże konto ma saldo 0. Bez tego rozróżnienia nowy użytkownik widział
    „Dostęp w tym okresie się wyczerpał”, zanim zlecił cokolwiek.
    """
    async with database.session() as session:
        przydzialy = await session.scalar(
            select(func.count())
            .select_from(kredyty.RuchKredytow)
            .where(
                kredyty.RuchKredytow.owner_id == konto,
                kredyty.RuchKredytow.powod.in_(kredyty.POWODY_PRZYDZIALU),
                kredyty.RuchKredytow.zmiana > 0,
            )
        )
    return not przydzialy


@router.get("/kredyty")
async def kredyty_konta(request: Request, sesja: UserSession = Depends(require_session)) -> dict[str, Any]:
    """Stan wykorzystania dostępu — paskiem, bez liczb.

    Kredyt jest jednostką rozliczeniową między nami a dostawcą modelu, nie towarem dla
    użytkownika. Pokazywanie salda w sztukach zmuszałoby go do liczenia, ile „kosztuje”
    zdanie, i robiłoby z rozmowy licznik taksówki. Dlatego na zewnątrz idzie wyłącznie
    udział zużycia (0–1), z którego interfejs rysuje pasek, oraz stan słowny.

    Historia zmian zostaje, ale bez wartości: mówi, co się działo, a nie ile czego ubyło.
    """
    database: Database = request.app.state.database
    # W grupie pasek pokazuje wspólną pulę: to z niej schodzi praca każdego członka,
    # więc pokazywanie mu własnego, nietykanego konta byłoby wprowadzaniem w błąd.
    konto = await konto_rozliczeniowe(database, sesja.owner_id)
    biezace = await kredyty.stan(database, konto)
    udzial = kredyty.udzial_zuzycia(biezace)
    wyczerpane = biezace.saldo < kredyty.PROG_ZLECENIA
    # Konto bez żadnego przydziału dostanie start przy pierwszym zadaniu — nie jest „wyczerpane”.
    start_dostepny = wyczerpane and await _start_dostepny(database, konto)
    if start_dostepny:
        udzial, wyczerpane = 0.0, False
    stan = "wyczerpany" if wyczerpane else "konczy_sie" if udzial >= PROG_OSTRZEZENIA else "w_porzadku"
    historia = [
        {"powod": wpis["powod"], "opis": wpis["opis"], "kiedy": wpis["kiedy"]}
        for wpis in await kredyty.historia(database, konto, 30)
    ]
    return {
        "zuzycie": round(udzial, 4),
        "stan": stan,
        "wyczerpane": wyczerpane,
        # Świeże konto: dostęp startowy przyjdzie z pierwszym zadaniem (interfejs: „Zacznij od
        # pierwszego zadania” zamiast paska).
        "start_dostepny": start_dostepny,
        "historia": historia,
        # Członek opłaconej grupy: pasek pokazuje wspólny zakres, a przedłuża go założyciel,
        # więc interfejs nie proponuje członkowi ani przedłużenia, ani zmiany planu.
        "grupa": _plan_grupy_json(await plan_grupy_czlonka(database, sesja.owner_id)),
        # Pola zgodności dla okien, które nie zdążyły się jeszcze zaktualizować.
        # Aplikacja jest instalowana jako PWA i potrafi chodzić na wersji sprzed
        # wydania; bez tych pól stary kod sięga po `saldo`, nie znajduje go i gasi
        # cały ekran. Do usunięcia, gdy wszystkie okna będą po aktualizacji.
        "saldo": biezace.saldo,
        "przydzielone": biezace.przydzielone,
        "zuzyte": biezace.zuzyte,
        "doladowanie": {
            "minimum_gr": kredyty.MINIMUM_DOLADOWANIA_GR,
            "maksimum_gr": kredyty.MAKSIMUM_DOLADOWANIA_GR,
            "kwoty_szybkie_gr": list(kredyty.KWOTY_SZYBKIE_GR),
            "sprzedaz": ustawienia_platnosci().skonfigurowane,
        },
    }


class DoladowanieBody(BaseModel):
    """Kwota doładowania wpisana przez użytkownika (w groszach)."""

    kwota_gr: int = Field(ge=0, le=10_000_000)


@router.post("/doladowanie/checkout")
async def checkout_doladowania(
    payload: DoladowanieBody, request: Request, sesja: UserSession = Depends(require_session)
) -> dict[str, str]:
    """Rozpoczyna jednorazowe doładowanie dostępu kwotą podaną przez użytkownika."""
    _wymagaj_sprzedazy(ustawienia_platnosci())
    database: Database = request.app.state.database
    uzytkownik = klucz_konta(sesja)
    wynik = await _wywolaj(
        request,
        lambda klient: rozpocznij_doladowanie(
            database,
            klient,
            ustawienia_platnosci(),
            _adresy(request),
            uzytkownik,
            payload.kwota_gr,
        ),
    )
    return {"url": wynik.adres, "tryb": wynik.tryb}


@router.get("/cennik")
async def cennik(request: Request) -> dict[str, Any]:
    """Publiczny cennik dla portalu i strony produktu (bez danych konta)."""
    return await _cennik_json(request)


@router.get("/plany")
async def plany(request: Request, sesja: UserSession = Depends(require_session)) -> dict[str, Any]:
    """Cennik wraz z bieżącą subskrypcją konta i stanem sprzedaży."""
    database: Database = request.app.state.database
    dane = await _cennik_json(request)
    uzytkownik = klucz_konta(sesja)
    subskrypcja = await subskrypcja_uzytkownika(database, uzytkownik)
    dane["subskrypcja"] = await _subskrypcja_json(database, subskrypcja, ustawienia_platnosci())
    # Przejście na Grupę i z Grupy w aplikacji, z podglądem kosztu (NEXUS_PLATNOSCI_ZMIANA_GRUPY).
    dane["zmiana_grupy"] = ustawienia_platnosci().zmiana_grupy
    # Pola przed kasą: wymóg (przełącznik Z37), wersja regulaminu i brzmienie obu pól (S29).
    dane["zgody_kasy"] = zgody.opis_kasy(portal_settings(request.app.state.settings))
    return dane


@router.get("/subskrypcja")
async def subskrypcja(request: Request, sesja: UserSession = Depends(require_session)) -> dict[str, Any]:
    """Aktywna subskrypcja użytkownika wraz z limitami planu i stanem sprzedaży."""
    database: Database = request.app.state.database
    uzytkownik = klucz_konta(sesja)
    rekord = await subskrypcja_uzytkownika(database, uzytkownik)
    return await _subskrypcja_json(database, rekord, ustawienia_platnosci())


@router.post("/checkout")
async def checkout(
    payload: ZakupBody, request: Request, sesja: UserSession = Depends(require_session)
) -> dict[str, str]:
    """Rozpoczyna zakup planu albo — gdy plan już jest opłacony — jego zmianę w portalu.

    Przy włączonym wymogu akceptacji regulaminu (przełącznik Z37) zakup bez obu pól przed kasą
    kończy się odmową 400, a zakup z nimi zostawia dwa wpisy w rejestrze zgód i prowadzi do kasy
    Stripe, która zbiera akceptację regulaminu, NIP i adres nabywcy (S29).
    """
    _wymagaj_sprzedazy(ustawienia_platnosci())
    portal = portal_settings(request.app.state.settings)
    try:
        zgody.sprawdz_kase(portal, payload.akceptacja_regulaminu, payload.natychmiastowe_wykonanie)
    except zgody.BrakAkceptacji as blad:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, str(blad)) from blad
    kasa = ZgodyKasy(zgody.tresc_kasy_stripe(portal)) if portal.zgoda_regulaminu else None
    database: Database = request.app.state.database
    uzytkownik = klucz_konta(sesja)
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
            zgody_kasy=kasa,
        ),
    )
    if kasa is not None:
        await _zapisz_zgody_kasy(database, sesja.owner_id)
    return {"url": wynik.adres, "tryb": wynik.tryb, "plan": wynik.plan, "okres": wynik.okres}


async def _zapisz_zgody_kasy(database: Database, konto: uuid.UUID) -> None:
    """Oba pola sprzed kasy w rejestrze zgód: wersje dokumentów i dokładne brzmienie, które klient widział.

    Wpis powstaje dopiero wtedy, gdy Stripe przyjął sesję zakupu (albo zmiany planu), więc każdy
    odpowiada rozpoczętemu zakupowi. Konto właściciela instalacji nie jest kontem portalu — pomijane.
    """
    async with database.session() as session:
        if await session.get(PortalUser, konto) is None:
            return
        await zgody.zapisz(session, konto, "kasa")
        await zgody.zapisz(session, konto, "natychmiastowe-wykonanie", zgody.TRESC_WYKONANIA)


@router.post("/zmiana/podglad")
async def podglad_zmiany(
    payload: ZmianaPlanuBody, request: Request, sesja: UserSession = Depends(require_session)
) -> dict[str, Any]:
    """Koszt przejścia na plan Grupa albo z niego — z podglądu najbliższej faktury Stripe."""
    ustawienia = ustawienia_platnosci()
    _wymagaj_sprzedazy(ustawienia)
    database: Database = request.app.state.database
    podglad = await _wywolaj(
        request,
        lambda klient: podglad_zmiany_planu(
            database,
            klient,
            ustawienia,
            klucz_konta(sesja),
            payload.plan.strip().lower(),
            payload.okres.strip().lower(),
            payload.miejsca,
        ),
    )
    zmiana = podglad.zmiana
    odlaczani = await grupy.czlonkowie_do_odlaczenia(database, sesja.owner_id) if zmiana.z_grupy else []
    return {
        "plan": zmiana.pozycja.kod,
        "nazwa_planu": zmiana.pozycja.nazwa,
        "okres": zmiana.okres,
        "miejsca": zmiana.miejsca,
        "znacznik": podglad.znacznik,
        "kwota_zmiany_gr": podglad.kwota_zmiany_gr,
        "kwota_odnowienia_gr": podglad.kwota_odnowienia_gr,
        "kwota_faktury_gr": podglad.kwota_faktury_gr,
        "waluta": podglad.waluta,
        "data_rozliczenia": zmiana.okres_do.isoformat() if zmiana.okres_do else None,
        # Przejście z Grupy rozwiązuje grupę: tylu członków wróci do własnych planów.
        "odlaczeni_czlonkowie": len(odlaczani),
    }


@router.post("/zmiana")
async def zmiana_planu(
    payload: PotwierdzenieZmianyBody, request: Request, sesja: UserSession = Depends(require_session)
) -> dict[str, Any]:
    """Zmienia plan na Grupę albo z Grupy z rozliczeniem z podglądu; przy wyjściu z Grupy
    rozwiązuje grupę i powiadamia jej członków. Nowy stan planu przynosi webhook Stripe."""
    ustawienia = ustawienia_platnosci()
    _wymagaj_sprzedazy(ustawienia)
    database: Database = request.app.state.database
    zmiana = await _wywolaj(
        request,
        lambda klient: zmien_plan_z_grupa(
            database,
            klient,
            ustawienia,
            klucz_konta(sesja),
            payload.plan.strip().lower(),
            payload.okres.strip().lower(),
            payload.miejsca,
            payload.znacznik,
        ),
    )
    odlaczeni = 0
    if zmiana.z_grupy and not zmiana.pozycja.oplata_za_miejsce:
        odlaczeni = await _rozwiaz_grupe_po_zmianie(request, database, sesja.owner_id)
    return {
        "plan": zmiana.pozycja.kod,
        "nazwa_planu": zmiana.pozycja.nazwa,
        "okres": zmiana.okres,
        "miejsca": zmiana.miejsca,
        "odlaczeni_czlonkowie": odlaczeni,
    }


async def _rozwiaz_grupe_po_zmianie(request: Request, database: Database, zalozyciel: uuid.UUID) -> int:
    """Grupa założyciela, który zszedł z planu Grupa: rozwiązanie, wiadomości i limity chmury.

    Zmiana w Stripe już zaszła, więc błąd wiadomości albo chmury nie może cofnąć odpowiedzi —
    trafia do dziennika, a limit chmury dogoni plan przy najbliższym wejściu do chmury.
    """
    rozwiazana = await grupy.rozwiaz_po_zmianie_planu(database, zalozyciel)
    if rozwiazana is None:
        return 0
    for czlonek in rozwiazana.czlonkowie:
        await powiadomienia.grupa_opuszczona(
            database, rozwiazana.nazwa, rozwiazana.grupa_id, czlonek, rozwiazana=True
        )
        try:
            await uzgodnij_limit_po_zmianie_planu(request.app.state.settings, database, czlonek)
        except Exception:  # noqa: BLE001
            logging.getLogger(__name__).warning(
                "Nie udało się uzgodnić limitu chmury konta %s po rozwiązaniu grupy", czlonek, exc_info=True
            )
    return len(rozwiazana.czlonkowie)


@router.post("/portal")
async def portal(request: Request, sesja: UserSession = Depends(require_session)) -> dict[str, str]:
    """Adres portalu rozliczeniowego Stripe (metoda płatności, rezygnacja, faktury)."""
    _wymagaj_sprzedazy(ustawienia_platnosci())
    database: Database = request.app.state.database
    uzytkownik = klucz_konta(sesja)
    adres = await _wywolaj(
        request, lambda klient: otworz_portal(database, klient, _adresy(request), uzytkownik)
    )
    return {"url": adres}


@router.post("/rezygnacja")
async def rezygnacja(request: Request, sesja: UserSession = Depends(require_session)) -> dict[str, str]:
    """Adres portalu rozliczeniowego otwartego od razu na rezygnacji z planu."""
    _wymagaj_sprzedazy(ustawienia_platnosci())
    database: Database = request.app.state.database
    uzytkownik = klucz_konta(sesja)
    adres = await _wywolaj(
        request, lambda klient: rozpocznij_rezygnacje(database, klient, _adresy(request), uzytkownik)
    )
    return {"url": adres}


@router.post("/kupon")
async def kupon(
    payload: KuponBody, request: Request, sesja: UserSession = Depends(require_session)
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


@router.post("/powrot")
async def powrot(
    payload: PowrotBody, request: Request, sesja: UserSession = Depends(require_session)
) -> dict[str, Any]:
    """Uzgadnia stan po powrocie z Checkoutu, nie czekając na webhook."""
    database: Database = request.app.state.database
    uzytkownik = klucz_konta(sesja)
    rekord = await _wywolaj(
        request,
        lambda klient: zsynchronizuj_po_powrocie(
            database, klient, ustawienia_platnosci(), uzytkownik, payload.sesja
        ),
    )
    return await _subskrypcja_json(database, rekord, ustawienia_platnosci())


@router.get("/faktury")
async def faktury(
    request: Request, odswiez: bool = False, sesja: UserSession = Depends(require_session)
) -> list[dict[str, Any]]:
    """Faktury użytkownika; ``odswiez=1`` pobiera je najpierw ze Stripe."""
    database: Database = request.app.state.database
    uzytkownik = klucz_konta(sesja)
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


async def _uzgodnij_limit_chmury(request: Request, zdarzenie: dict[str, Any]) -> None:
    """Limit chmury idzie za planem; błąd chmury nie może cofać przyjęcia zdarzenia przez Stripe.

    Działa w tle, po odpowiedzi dla Stripe (``webhook``), więc wyjątek nie ma już komu wrócić.
    """
    if not str(zdarzenie.get("type", "")).startswith(("customer.subscription.", "checkout.")):
        return
    try:
        owner = await wlasciciel_zdarzenia(request.app.state.database, zdarzenie)
        if owner is not None:
            await uzgodnij_limit_po_zmianie_planu(
                request.app.state.settings, request.app.state.database, owner
            )
    except Exception:  # noqa: BLE001
        logging.getLogger(__name__).warning(
            "Nie udało się uzgodnić limitu chmury po zdarzeniu %s", zdarzenie.get("id"), exc_info=True
        )


@router.post("/webhook", include_in_schema=False)
async def webhook(
    request: Request, tasks: BackgroundTasks, stripe_signature: str = Header("")
) -> dict[str, Any]:
    """Webhook Stripe: weryfikacja podpisu, zapis zdarzenia, idempotentna zmiana stanu."""
    ustawienia = ustawienia_platnosci()
    ladunek = await _tresc_webhooka(request)
    try:
        zdarzenie = odczytaj_zdarzenie(ladunek, stripe_signature, ustawienia.sekret_webhooka)
    except BladPodpisu as blad:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, str(blad)) from blad
    try:
        wynik = await przyjmij_zdarzenie(request.app.state.database, ustawienia, zdarzenie)
    except Exception as blad:
        # Stripe ponawia doręczenie po odpowiedzi 500; zdarzenie jest już w dzienniku.
        raise HTTPException(
            status.HTTP_500_INTERNAL_SERVER_ERROR, "Nie udało się przetworzyć zdarzenia."
        ) from blad
    if wynik.get("obsluzone"):
        # occ dla założyciela i każdego członka grupy trwa sekundy, przy zawieszeniu minuty —
        # po przekroczeniu czasu Stripe uznaje doręczenie za nieudane. Uzgodnienie idzie w tle.
        tasks.add_task(_uzgodnij_limit_chmury, request, zdarzenie)
    return wynik
