"""Logika skrzynek po stronie Nexusa: stan konta, założenie skrzynki i podpięcie w module Poczta.

Moduł nie zna HTTP — wołają go trasy (``nexus.api.modules.skrzynki``), dobowe uzgodnienie
w procesie roboczym i usuwanie konta. Odmowę dla użytkownika zgłasza ``BladSkrzynki`` z kodem
HTTP i komunikatem po polsku.

Skrzynka przysługuje wyłącznie przy opłaconym planie (``Limity.skrzynki`` > 0: plan płatny
w stanie uprawniającym, poza okresem próbnym) — bariera płatności jest najtańszym filtrem
antyspamowym (PLAN-USLUGI-POCZTY rozdz. 4.6). Hasło skrzynki generuje Nexus i zapisuje je tą
samą drogą co hasła kont dodanych ręcznie (plik kont modułu Poczta, prawa 600).
"""

from __future__ import annotations

import asyncio
import hashlib
import logging
import secrets
import string
import uuid
from datetime import datetime, timedelta
from typing import Any

from sqlalchemy import delete, select
from sqlalchemy.exc import IntegrityError

from nexus.config import Settings
from nexus.db import ADMIN_OWNER, Database, utcnow
from nexus.logging_setup import bez_adresow, maskuj_adres
from nexus.mail import ZRODLO_NEXUS, MailConfig, MailError, load_accounts, save_accounts
from nexus.models.konta_home import KontoHome
from nexus.platnosci.uprawnienia import Limity, limity_uzytkownika
from nexus.skrzynki.adresy import BladNazwy, alternatywy, nazwa_skrzynki, propozycja
from nexus.skrzynki.klient import ISTNIEJE, BladSerweraPoczty, KlientSerweraPoczty, KontoSerwera
from nexus.skrzynki.konfiguracja import UstawieniaSkrzynek
from nexus.skrzynki.model import (
    STAN_CZYNNA,
    STAN_USUWANA,
    STAN_WSTRZYMANA,
    STAN_ZAKLADANA,
    HasloAplikacji,
    NagrobekAdresu,
    Skrzynka,
)
from nexus.skrzynki.powitanie import dostarcz_powitanie

logger = logging.getLogger(__name__)

MB = 1024 * 1024
ALFABET_HASLA = string.ascii_letters + string.digits
DLUGOSC_HASLA = 40
KOMUNIKAT_NIEDOSTEPNE = "Skrzynki w domenie Nexusa nie są jeszcze dostępne na tym serwerze."
KOMUNIKAT_ZAMKNIETE = "Zakładanie skrzynek w domenie Nexusa jest jeszcze zamknięte — usługa jest w testach."

# Jedno zakładanie naraz dla konta: dwa równoległe żądania mogłyby przekroczyć limit planu.
_blokady: dict[uuid.UUID, asyncio.Lock] = {}


def do_dziennika(skrzynka: Skrzynka) -> str:
    """Skrzynka we wpisie dziennika: identyfikator rekordu i adres zamaskowany (``j***@domena``).

    Pełny adres to dane osobowe właściciela skrzynki; do odnalezienia rekordu wystarcza
    identyfikator (``poczta_skrzynki.id``).
    """
    return f"{skrzynka.id} ({maskuj_adres(skrzynka.adres)})"


class BladSkrzynki(Exception):
    """Odmowa albo błąd opisany dla użytkownika; ``status`` to kod odpowiedzi HTTP."""

    def __init__(self, komunikat: str, status: int = 400) -> None:
        super().__init__(komunikat)
        self.status = status


def nowe_haslo() -> str:
    """Hasło skrzynki: 40 liter i cyfr (ok. 238 bitów), bez znaków, które serwer mógłby wziąć
    za przedrostek skrótu hasła (``$``, ``{``, ``_``)."""
    return "".join(secrets.choice(ALFABET_HASLA) for _ in range(DLUGOSC_HASLA))


def liczba_skrzynek(liczba: int) -> str:
    """„1 skrzynkę”, „2 skrzynki”, „5 skrzynek” — forma do zdania „plan obejmuje …”."""
    if liczba == 1:
        return "1 skrzynkę"
    if liczba % 10 in (2, 3, 4) and liczba % 100 not in (12, 13, 14):
        return f"{liczba} skrzynki"
    return f"{liczba} skrzynek"


def powod_odmowy(limity: Limity, zalozone: int) -> str:
    """Dlaczego konto nie może założyć kolejnej skrzynki (pusty napis = może)."""
    if limity.skrzynki <= 0:
        if limity.probny:
            return (
                "Skrzynka w domenie Nexusa przysługuje przy opłaconym planie — w okresie próbnym "
                "i bez planu nie jest dostępna."
            )
        return f"Plan {limity.nazwa_planu} nie obejmuje skrzynki pocztowej."
    if zalozone >= limity.skrzynki:
        obejmuje = liczba_skrzynek(limity.skrzynki)
        return f"Plan {limity.nazwa_planu} obejmuje {obejmuje} — wszystkie są już założone."
    return ""


async def dane_konta(database: Database, owner: uuid.UUID) -> tuple[str, str]:
    """Adres e-mail i nazwa konta z pamięci kont Nexus Home (dla administratora instalacji puste)."""
    if owner == ADMIN_OWNER:
        return "", ""
    async with database.session() as session:
        konto = await session.get(KontoHome, owner)
    return (konto.email, konto.nazwa) if konto is not None else ("", "")


async def skrzynki_konta(database: Database, owner: uuid.UUID) -> list[Skrzynka]:
    """Skrzynki konta od najstarszej."""
    async with database.session() as session:
        wynik = await session.scalars(
            select(Skrzynka).where(Skrzynka.owner_id == owner).order_by(Skrzynka.utworzona_at, Skrzynka.adres)
        )
        return list(wynik.all())


async def skrzynka_konta(database: Database, identyfikator: uuid.UUID, owner: uuid.UUID) -> Skrzynka:
    """Skrzynka należąca do konta; cudza odpowiada tak samo jak nieistniejąca (404)."""
    async with database.session() as session:
        skrzynka = await session.get(Skrzynka, identyfikator)
    if skrzynka is None or skrzynka.owner_id != owner:
        raise BladSkrzynki("Nie znaleziono skrzynki.", 404)
    return skrzynka


async def hasla_konta(
    database: Database, owner: uuid.UUID, skrzynka: uuid.UUID | None = None
) -> list[HasloAplikacji]:
    """Hasła aplikacji skrzynek konta (albo jednej jego skrzynki) od najstarszego."""
    zapytanie = select(HasloAplikacji).where(HasloAplikacji.owner_id == owner)
    if skrzynka is not None:
        zapytanie = zapytanie.where(HasloAplikacji.skrzynka_id == skrzynka)
    async with database.session() as session:
        return list((await session.scalars(zapytanie.order_by(HasloAplikacji.utworzone_at))).all())


def _czas(wartosc: Any) -> str | None:
    return wartosc.isoformat() if wartosc is not None else None


def opis_hasla(haslo: HasloAplikacji) -> dict[str, Any]:
    """Hasło aplikacji w postaci dla interfejsu (bez treści — ta pada raz, przy założeniu)."""
    return {"id": str(haslo.id), "etykieta": haslo.etykieta, "utworzone_at": _czas(haslo.utworzone_at)}


def opis(
    skrzynka: Skrzynka, ustawienia: UstawieniaSkrzynek, hasla: list[HasloAplikacji] | None = None
) -> dict[str, Any]:
    """Skrzynka w postaci dla interfejsu — pełny adres zawsze razem z domeną."""
    usuniecie = (
        skrzynka.wstrzymana_at + timedelta(days=ustawienia.karencja_dni)
        if skrzynka.stan == STAN_WSTRZYMANA and skrzynka.wstrzymana_at is not None
        else None
    )
    return {
        "id": str(skrzynka.id),
        "adres": skrzynka.adres,
        "stan": skrzynka.stan,
        "utworzona_at": _czas(skrzynka.utworzona_at),
        "wstrzymana_at": _czas(skrzynka.wstrzymana_at),
        "usuniecie_at": _czas(usuniecie),
        "uzyte_bajty": int(skrzynka.uzyte_bajty or 0),
        "limit_bajtow": int(skrzynka.limit_bajtow or 0),
        "pomiar_at": _czas(skrzynka.pomiar_at),
        "eksport_zlecony_at": _czas(skrzynka.eksport_zlecony_at),
        "eksport_at": _czas(skrzynka.eksport_at),
        "eksport_plik_id": str(skrzynka.eksport_plik_id) if skrzynka.eksport_plik_id else None,
        "hasla_aplikacji": [opis_hasla(haslo) for haslo in hasla or [] if haslo.skrzynka_id == skrzynka.id],
    }


def zajmujace_limit(skrzynki: list[Skrzynka]) -> list[Skrzynka]:
    """Skrzynki liczone do limitu planu (usuwana już się nie liczy)."""
    return [skrzynka for skrzynka in skrzynki if skrzynka.stan != STAN_USUWANA]


async def stan_konta(
    settings: Settings, ustawienia: UstawieniaSkrzynek, database: Database, owner: uuid.UUID
) -> dict[str, Any]:
    """Skrzynki konta i to, czy może założyć kolejną (z powodem odmowy)."""
    skrzynki = await skrzynki_konta(database, owner)
    hasla = await hasla_konta(database, owner)
    email, nazwa_konta = await dane_konta(database, owner)
    otwarte = ustawienia.wlaczone and ustawienia.otwarte_dla(owner, email)
    wynik: dict[str, Any] = {
        "wlaczone": ustawienia.wlaczone,
        "dostepne": ustawienia.wlaczone and (otwarte or bool(skrzynki)),
        "mozna_zalozyc": False,
        "powod": "",
        "domena": ustawienia.domena,
        "limit": 0,
        "plan": "",
        "przestrzen_bajtow": 0,
        "propozycja": propozycja(nazwa_konta, email, ustawienia.domena),
        "serwer": {
            "host": ustawienia.serwer_poczty,
            "imap_port": ustawienia.imap_port,
            "smtp_port": ustawienia.smtp_port,
        },
        "skrzynki": [opis(skrzynka, ustawienia, hasla) for skrzynka in skrzynki],
    }
    if not ustawienia.wlaczone:
        wynik["powod"] = KOMUNIKAT_NIEDOSTEPNE
        return wynik
    if not otwarte:
        wynik["powod"] = KOMUNIKAT_ZAMKNIETE
        return wynik
    limity = await limity_uzytkownika(settings, owner)
    wynik.update(limit=limity.skrzynki, plan=limity.nazwa_planu, przestrzen_bajtow=limit_planu(limity))
    wynik["powod"] = powod_odmowy(limity, len(zajmujace_limit(skrzynki)))
    wynik["mozna_zalozyc"] = not wynik["powod"]
    return wynik


# --- lista nowych skrzynek ---


async def wyrownaj_liste_nowych(
    ustawienia: UstawieniaSkrzynek,
    database: Database,
    klient: KlientSerweraPoczty,
    skrzynka: Skrzynka,
    teraz: datetime,
) -> bool:
    """Wpis na liście ``nowe-skrzynki`` przez pierwsze ``nowe_godzin`` od założenia.

    Stalwart stosuje do adresów z tej listy niższy próg wysyłki (30 wiadomości na dobę,
    Załącznik C planu przeprowadzki): przejęte albo założone pod spam konto najwięcej szkody
    robi w pierwszych godzinach. Kluczem jest pełny adres (``authenticated_as`` w wyrażeniu
    limitu). Zwraca ``True``, gdy lista się zmieniła — wtedy trzeba wywołać ``przeladuj_listy``
    (raz po wszystkich zmianach); bez tego Stalwart zmiany nie stosuje.
    """
    nowa = (
        skrzynka.stan == STAN_CZYNNA
        and skrzynka.aktywna_od is not None
        and teraz < skrzynka.aktywna_od + timedelta(hours=ustawienia.nowe_godzin)
    )
    if nowa == skrzynka.na_liscie_nowych:
        return False
    if nowa:
        await klient.dodaj_do_listy(ustawienia.lista_nowych, skrzynka.adres)
    else:
        await klient.usun_z_listy(ustawienia.lista_nowych, skrzynka.adres)
    async with database.session() as session:
        rekord = await session.get(Skrzynka, skrzynka.id)
        if rekord is not None:
            rekord.na_liscie_nowych = nowa
    skrzynka.na_liscie_nowych = nowa
    return True


# --- limit miejsca ---


def limit_planu(limity: Limity) -> int:
    """Limit miejsca skrzynki w bajtach: cała przestrzeń planu, nie „przestrzeń minus pliki”.

    Obie strony nie mogą być twarde naraz. Blokowane są wysyłki plików (``zajete_miejsce``
    dolicza skrzynki), a poczta przychodząca dochodzi do pełnej przestrzeni planu — odrzucona
    wiadomość jest niewidoczna dla użytkownika i wygląda jak awaria (PLAN-USLUGI-POCZTY 4.5).
    """
    return max(0, limity.przestrzen_mb) * MB


async def zapisz_pomiar(database: Database, identyfikator: uuid.UUID, konto: KontoSerwera) -> None:
    """Zapisuje zajętość i limit skrzynki zmierzone na serwerze poczty."""
    async with database.session() as session:
        rekord = await session.get(Skrzynka, identyfikator)
        if rekord is not None:
            rekord.uzyte_bajty = konto.uzyte_bajty
            rekord.limit_bajtow = konto.limit_bajtow
            rekord.pomiar_at = utcnow()


async def odswiez_uzycie(database: Database, klient: KlientSerweraPoczty, owner: uuid.UUID) -> None:
    """Pobiera zajętość skrzynek konta z serwera poczty (przy otwarciu ekranu skrzynek).

    Brak odpowiedzi serwera nie jest błędem ekranu — zostaje poprzedni pomiar.
    """
    for skrzynka in await skrzynki_konta(database, owner):
        if skrzynka.stan not in (STAN_CZYNNA, STAN_WSTRZYMANA) or not skrzynka.stalwart_id:
            continue
        try:
            konto = await klient.konto(skrzynka.stalwart_id)
        except BladSerweraPoczty as blad:
            logger.warning("Nie zmierzono skrzynki %s: %s", do_dziennika(skrzynka), bez_adresow(blad))
            return
        if konto is not None:
            await zapisz_pomiar(database, skrzynka.id, konto)


def skrot_adresu(adres: str) -> str:
    """Skrót adresu w tabeli nagrobków (SHA-256 małych liter)."""
    return hashlib.sha256(adres.strip().lower().encode("utf-8")).hexdigest()


async def adres_zajety(database: Database, adres: str) -> bool:
    """Czy adres ma skrzynkę (w każdym stanie) albo miał ją kiedyś (nagrobek)."""
    async with database.session() as session:
        if (await session.scalar(select(Skrzynka.id).where(Skrzynka.adres == adres))) is not None:
            return True
        return (await session.get(NagrobekAdresu, skrot_adresu(adres))) is not None


async def sprawdz_nazwe(ustawienia: UstawieniaSkrzynek, database: Database, tekst: str) -> dict[str, Any]:
    """Czy nazwę da się wydać; przy zajętej — kilka wolnych wariantów."""
    try:
        nazwa = nazwa_skrzynki(tekst, ustawienia.domena)
    except BladNazwy as blad:
        return {"nazwa": "", "adres": "", "wolny": False, "powod": str(blad), "propozycje": []}
    adres = f"{nazwa}@{ustawienia.domena}"
    if not await adres_zajety(database, adres):
        return {"nazwa": nazwa, "adres": adres, "wolny": True, "powod": "", "propozycje": []}
    propozycje: list[str] = []
    for wariant in alternatywy(nazwa, ustawienia.domena):
        if not await adres_zajety(database, f"{wariant}@{ustawienia.domena}"):
            propozycje.append(wariant)
        if len(propozycje) == 3:
            break
    return {
        "nazwa": nazwa,
        "adres": adres,
        "wolny": False,
        "powod": f"Adres {adres} jest już zajęty.",
        "propozycje": propozycje,
    }


# --- podpięcie w module Poczta ---


def _konta_poczty(settings: Settings, owner: uuid.UUID) -> list[MailConfig]:
    try:
        return load_accounts(settings, owner)
    except MailError:
        return []


def podepnij_w_poczcie(
    settings: Settings, ustawienia: UstawieniaSkrzynek, owner: uuid.UUID, adres: str, haslo: str, nazwa: str
) -> MailConfig:
    """Zapisuje skrzynkę jako konto modułu Poczta — bez ręcznej konfiguracji IMAP/SMTP.

    Domyślna skrzynka konta się nie zmienia; skrzynka Nexusa jest domyślna tylko wtedy,
    gdy konto nie miało żadnej innej.
    """
    konta = [
        konto for konto in _konta_poczty(settings, owner) if adres not in (konto.id, konto.address.lower())
    ]
    nowe = MailConfig(
        login=adres,
        password=haslo,
        address=adres,
        name=nazwa,
        imap_host=ustawienia.serwer_poczty,
        imap_port=ustawienia.imap_port,
        smtp_host=ustawienia.serwer_poczty,
        smtp_port=ustawienia.smtp_port,
        smtp_security="ssl",
        id=adres,
        label=adres,
        zrodlo=ZRODLO_NEXUS,
    )
    konta.append(nowe)
    save_accounts(settings, konta, konta[0].id, owner)
    return nowe


def konto_poczty(settings: Settings, owner: uuid.UUID, adres: str) -> MailConfig | None:
    """Wpis skrzynki w pliku kont modułu Poczta (z hasłem) albo ``None``."""
    return next((konto for konto in _konta_poczty(settings, owner) if konto.id == adres), None)


def odepnij_z_poczty(settings: Settings, owner: uuid.UUID, adres: str) -> None:
    """Usuwa wpis skrzynki z pliku kont modułu Poczta (pozostałe konta zostają)."""
    konta = _konta_poczty(settings, owner)
    zostaja = [konto for konto in konta if adres not in (konto.id, konto.address.lower())]
    if len(zostaja) != len(konta):
        save_accounts(settings, zostaja, zostaja[0].id if zostaja else "", owner)


# --- założenie ---


async def _usun_wiersz(database: Database, identyfikator: uuid.UUID) -> None:
    async with database.session() as session:
        await session.execute(delete(Skrzynka).where(Skrzynka.id == identyfikator))


async def _po_nieudanym_zalozeniu(
    database: Database, skrzynka: Skrzynka, blad: BladSerweraPoczty
) -> BladSkrzynki:
    """Porządki po odmowie serwera poczty; zwraca błąd dla użytkownika."""
    if blad.polaczenie:
        # Nie wiadomo, czy konto powstało — rozstrzyga to dobowe uzgodnienie (stan „zakladana”).
        async with database.session() as session:
            rekord = await session.get(Skrzynka, skrzynka.id)
            if rekord is not None:
                rekord.blad = str(blad)[:500]
                rekord.updated_at = utcnow()
        return BladSkrzynki(
            "Serwer poczty nie odpowiedział. Nexus sam sprawdzi, czy skrzynka powstała, i dokończy "
            "albo cofnie jej założenie — zajrzyj tu za kilka minut.",
            503,
        )
    await _usun_wiersz(database, skrzynka.id)
    if blad.rodzaj in ISTNIEJE:
        return BladSkrzynki(f"Adres {skrzynka.adres} jest już zajęty. Wybierz inną nazwę.", 409)
    logger.warning(
        "Serwer poczty nie założył skrzynki %s: %s", do_dziennika(skrzynka), bez_adresow(blad)
    )
    return BladSkrzynki("Serwer poczty nie założył skrzynki. Spróbuj ponownie później.", 502)


async def zaloz(
    settings: Settings,
    ustawienia: UstawieniaSkrzynek,
    database: Database,
    klient: KlientSerweraPoczty,
    owner: uuid.UUID,
    tekst: str,
) -> Skrzynka:
    """Zakłada skrzynkę ``<tekst>@<domena>`` dla konta z opłaconym planem i podpina ją w Poczcie."""
    if not ustawienia.wlaczone:
        raise BladSkrzynki(KOMUNIKAT_NIEDOSTEPNE, 503)
    email, nazwa_konta = await dane_konta(database, owner)
    if not ustawienia.otwarte_dla(owner, email):
        raise BladSkrzynki(KOMUNIKAT_ZAMKNIETE, 403)
    try:
        nazwa = nazwa_skrzynki(tekst, ustawienia.domena)
    except BladNazwy as blad:
        raise BladSkrzynki(str(blad), 400) from blad
    adres = f"{nazwa}@{ustawienia.domena}"
    async with _blokady.setdefault(owner, asyncio.Lock()):
        limity = await limity_uzytkownika(settings, owner)
        powod = powod_odmowy(limity, len(zajmujace_limit(await skrzynki_konta(database, owner))))
        if powod:
            raise BladSkrzynki(powod, 402)
        if await adres_zajety(database, adres):
            raise BladSkrzynki(f"Adres {adres} jest już zajęty. Wybierz inną nazwę.", 409)
        skrzynka = Skrzynka(
            owner_id=owner, adres=adres, stan=STAN_ZAKLADANA, limit_bajtow=limit_planu(limity)
        )
        try:
            async with database.session() as session:
                session.add(skrzynka)
        except IntegrityError as blad:
            raise BladSkrzynki(f"Adres {adres} jest już zajęty. Wybierz inną nazwę.", 409) from blad
        haslo = nowe_haslo()
        try:
            stalwart_id = await klient.zaloz_konto(
                nazwa, ustawienia.domena, haslo, skrzynka.limit_bajtow, nazwa_konta
            )
        except BladSerweraPoczty as blad:
            odmowa = await _po_nieudanym_zalozeniu(database, skrzynka, blad)
            raise odmowa from blad
        try:
            konto = await asyncio.to_thread(
                podepnij_w_poczcie, settings, ustawienia, owner, adres, haslo, nazwa_konta
            )
        except (OSError, MailError) as blad:
            logger.error(
                "Skrzynka %s bez wpisu w module Poczta — cofam założenie: %s",
                do_dziennika(skrzynka),
                bez_adresow(blad),
            )
            try:
                await klient.usun_konto(stalwart_id)
            except BladSerweraPoczty as blad_serwera:
                # Konto zostało na serwerze i przyjmuje pocztę, a hasła nikt nie zna. Wiersz
                # „zakladana” zostaje, żeby uzgodnienie (``_dokoncz_zakladanie``) je skasowało.
                logger.error(
                    "Nie udało się cofnąć konta %s na serwerze poczty: %s",
                    do_dziennika(skrzynka),
                    bez_adresow(blad_serwera),
                )
                async with database.session() as session:
                    zostaje = await session.get(Skrzynka, skrzynka.id)
                    if zostaje is not None:
                        zostaje.blad = f"cofnięcie: {blad_serwera}"[:500]
                        zostaje.updated_at = utcnow()
            else:
                await _usun_wiersz(database, skrzynka.id)
            raise BladSkrzynki("Nie udało się zapisać skrzynki w module Poczta.", 500) from blad
        async with database.session() as session:
            rekord = await session.get(Skrzynka, skrzynka.id)
            assert rekord is not None
            teraz = utcnow()
            rekord.stan = STAN_CZYNNA
            rekord.stalwart_id = stalwart_id
            rekord.aktywna_od = teraz
            rekord.blad = ""
            rekord.updated_at = teraz
    try:
        await asyncio.to_thread(dostarcz_powitanie, settings, konto, ustawienia.karencja_dni)
    except (OSError, MailError) as blad:
        # Skrzynka działa; ten sam tekst o końcówce adresu pokazuje interfejs po założeniu.
        logger.warning("Skrzynka %s bez wiadomości powitalnej: %s", do_dziennika(rekord), bez_adresow(blad))
    try:
        if await wyrownaj_liste_nowych(ustawienia, database, klient, rekord, teraz):
            await klient.przeladuj_listy()
    except BladSerweraPoczty as blad:
        # Skrzynka działa; wpis na liście nowych dopisze uzgodnienie.
        logger.warning(
            "Skrzynka %s bez wpisu na liście nowych skrzynek: %s", do_dziennika(rekord), bez_adresow(blad)
        )
    logger.info("Założono skrzynkę %s dla konta %s.", do_dziennika(rekord), owner)
    return rekord


# --- hasła aplikacji ---


def _haslo_skrzynki(settings: Settings, owner: uuid.UUID, adres: str) -> str:
    """Hasło skrzynki z pliku kont modułu Poczta; bez niego nie da się działać w imieniu konta."""
    wpis = konto_poczty(settings, owner, adres)
    if wpis is None:
        raise BladSkrzynki(
            f"Skrzynka {adres} nie ma wpisu w module Poczta. Napisz do pomocy technicznej Nexusa.",
            409,
        )
    return wpis.password


async def utworz_haslo_aplikacji(
    settings: Settings,
    ustawienia: UstawieniaSkrzynek,
    database: Database,
    klient: KlientSerweraPoczty,
    owner: uuid.UUID,
    identyfikator: uuid.UUID,
    etykieta: str,
) -> tuple[HasloAplikacji, str]:
    """Nowe hasło aplikacji dla programu pocztowego; treść zwracana jest ten jeden raz.

    Każdy program dostaje osobne hasło z własną etykietą, więc zgubiony telefon odwołuje się
    bez zmiany hasła skrzynki i bez odcinania pozostałych programów (PLAN-USLUGI-POCZTY 4.4).
    """
    if not ustawienia.wlaczone:
        raise BladSkrzynki(KOMUNIKAT_NIEDOSTEPNE, 503)
    skrzynka = await skrzynka_konta(database, identyfikator, owner)
    if skrzynka.stan not in (STAN_CZYNNA, STAN_WSTRZYMANA):
        raise BladSkrzynki("Skrzynka nie jest gotowa do użycia.", 409)
    etykieta = " ".join(etykieta.split())[:100] or "Program pocztowy"
    if len(await hasla_konta(database, owner, skrzynka.id)) >= ustawienia.hasla_aplikacji:
        raise BladSkrzynki(
            f"Skrzynka może mieć najwyżej {ustawienia.hasla_aplikacji} haseł aplikacji. "
            "Odwołaj hasło programu, którego już nie używasz.",
            409,
        )
    haslo_skrzynki = await asyncio.to_thread(_haslo_skrzynki, settings, owner, skrzynka.adres)
    try:
        nowe = await klient.utworz_haslo_aplikacji(skrzynka.adres, haslo_skrzynki, etykieta)
    except BladSerweraPoczty as blad:
        logger.warning(
            "Serwer poczty nie założył hasła aplikacji dla %s: %s", do_dziennika(skrzynka), bez_adresow(blad)
        )
        raise BladSkrzynki(
            "Serwer poczty nie założył hasła aplikacji. Spróbuj ponownie później.", 502
        ) from blad
    rekord = HasloAplikacji(skrzynka_id=skrzynka.id, owner_id=owner, stalwart_id=nowe.id, etykieta=etykieta)
    async with database.session() as session:
        session.add(rekord)
    return rekord, nowe.haslo


async def odwolaj_haslo_aplikacji(
    settings: Settings,
    database: Database,
    klient: KlientSerweraPoczty,
    owner: uuid.UUID,
    identyfikator: uuid.UUID,
    haslo_id: uuid.UUID,
) -> None:
    """Odwołuje hasło aplikacji: program, który go używał, przestaje się logować."""
    skrzynka = await skrzynka_konta(database, identyfikator, owner)
    async with database.session() as session:
        rekord = await session.get(HasloAplikacji, haslo_id)
    if rekord is None or rekord.skrzynka_id != skrzynka.id or rekord.owner_id != owner:
        raise BladSkrzynki("Nie znaleziono hasła aplikacji.", 404)
    haslo_skrzynki = await asyncio.to_thread(_haslo_skrzynki, settings, owner, skrzynka.adres)
    try:
        await klient.odwolaj_haslo_aplikacji(skrzynka.adres, haslo_skrzynki, rekord.stalwart_id)
    except BladSerweraPoczty as blad:
        logger.warning(
            "Serwer poczty nie odwołał hasła aplikacji %s: %s", do_dziennika(skrzynka), bez_adresow(blad)
        )
        raise BladSkrzynki("Serwer poczty nie odwołał hasła. Spróbuj ponownie później.", 502) from blad
    async with database.session() as session:
        await session.execute(delete(HasloAplikacji).where(HasloAplikacji.id == rekord.id))


# --- usunięcie i nagrobki ---


async def oznacz_do_usuniecia(database: Database, identyfikator: uuid.UUID) -> Skrzynka | None:
    """Stan „usuwana” i nagrobek adresu w jednej transakcji — od tej chwili adres nie wróci.

    Dalsze kroki (serwer poczty, plik kont Poczty) wykonuje ``dokoncz_usuwanie``; gdy serwer
    nie odpowie, kończy je uzgodnienie.
    """
    async with database.session() as session:
        rekord = await session.get(Skrzynka, identyfikator)
        if rekord is None:
            return None
        rekord.stan = STAN_USUWANA
        rekord.updated_at = utcnow()
        if await session.get(NagrobekAdresu, skrot_adresu(rekord.adres)) is None:
            session.add(NagrobekAdresu(skrot=skrot_adresu(rekord.adres)))
    return rekord


async def dokoncz_usuwanie(
    settings: Settings,
    ustawienia: UstawieniaSkrzynek,
    database: Database,
    klient: KlientSerweraPoczty,
    skrzynka: Skrzynka,
) -> bool:
    """Kasuje konto i treść na serwerze, wpis w Poczcie, hasła aplikacji i wiersz skrzynki.

    Zwraca ``True``, gdy zmieniła się lista nowych skrzynek (trzeba ją przeładować).
    Błąd serwera poczty przerywa usuwanie — skrzynka zostaje „usuwana” do uzgodnienia.
    """
    stalwart_id = skrzynka.stalwart_id
    if not stalwart_id:
        nazwa, _, domena = skrzynka.adres.partition("@")
        znalezione = await klient.znajdz_konto(nazwa, domena)
        stalwart_id = znalezione.id if znalezione is not None else ""
    if stalwart_id:
        await klient.usun_konto(stalwart_id)
    lista = False
    if skrzynka.na_liscie_nowych:
        await klient.usun_z_listy(ustawienia.lista_nowych, skrzynka.adres)
        lista = True
    await asyncio.to_thread(odepnij_z_poczty, settings, skrzynka.owner_id, skrzynka.adres)
    async with database.session() as session:
        await session.execute(delete(HasloAplikacji).where(HasloAplikacji.skrzynka_id == skrzynka.id))
        await session.execute(delete(Skrzynka).where(Skrzynka.id == skrzynka.id))
    logger.info("Usunięto skrzynkę %s konta %s.", do_dziennika(skrzynka), skrzynka.owner_id)
    return lista


async def usun_teraz(
    settings: Settings,
    ustawienia: UstawieniaSkrzynek,
    database: Database,
    klient: KlientSerweraPoczty,
    skrzynka: Skrzynka,
) -> bool:
    """Oznacza skrzynkę do usunięcia i próbuje od razu dokończyć; ``True`` — usunięta cała."""
    rekord = await oznacz_do_usuniecia(database, skrzynka.id)
    if rekord is None:
        return True
    if not ustawienia.wlaczone:
        return False
    try:
        if await dokoncz_usuwanie(settings, ustawienia, database, klient, rekord):
            await klient.przeladuj_listy()
    except (BladSerweraPoczty, OSError, MailError) as blad:
        logger.warning(
            "Usuwanie skrzynki %s dokończy uzgodnienie: %s", do_dziennika(rekord), bez_adresow(blad)
        )
        async with database.session() as session:
            zapisany = await session.get(Skrzynka, rekord.id)
            if zapisany is not None:
                zapisany.blad = str(blad)[:500]
        return False
    return True


async def usun(
    settings: Settings,
    ustawienia: UstawieniaSkrzynek,
    database: Database,
    klient: KlientSerweraPoczty,
    owner: uuid.UUID,
    identyfikator: uuid.UUID,
    potwierdzenie: str,
) -> bool:
    """Usunięcie skrzynki na życzenie właściciela — natychmiast, razem z treścią.

    Potwierdzeniem jest pełny adres skrzynki wpisany przez użytkownika: pomyłka kasuje
    korespondencję bez możliwości odzyskania, a adres nie wraca już do puli.
    """
    skrzynka = await skrzynka_konta(database, identyfikator, owner)
    if potwierdzenie.strip().lower() != skrzynka.adres:
        raise BladSkrzynki(f"Aby usunąć skrzynkę, wpisz jej pełny adres: {skrzynka.adres}.", 400)
    return await usun_teraz(settings, ustawienia, database, klient, skrzynka)


async def usun_skrzynki_konta(
    settings: Settings,
    ustawienia: UstawieniaSkrzynek,
    database: Database,
    klient: KlientSerweraPoczty,
    owner: uuid.UUID,
) -> int:
    """Usuwa wszystkie skrzynki konta bez karencji (usunięcie konta portalu); zwraca ich liczbę."""
    skrzynki = await skrzynki_konta(database, owner)
    for skrzynka in skrzynki:
        await usun_teraz(settings, ustawienia, database, klient, skrzynka)
    return len(skrzynki)


# --- eksport ---


async def zlec_eksport(
    ustawienia: UstawieniaSkrzynek, database: Database, owner: uuid.UUID, identyfikator: uuid.UUID
) -> Skrzynka:
    """Zleca eksport korespondencji do plików konta; wykona go proces roboczy w kilka minut.

    Skrzynka do 2 GB nie zmieści się w czasie jednego żądania HTTP, dlatego trasa tylko
    zapisuje zlecenie (``nexus.skrzynki.uzgodnienie.wykonaj_zlecone_eksporty``).
    """
    if not ustawienia.wlaczone:
        raise BladSkrzynki(KOMUNIKAT_NIEDOSTEPNE, 503)
    skrzynka = await skrzynka_konta(database, identyfikator, owner)
    if skrzynka.stan not in (STAN_CZYNNA, STAN_WSTRZYMANA):
        raise BladSkrzynki("Tej skrzynki nie da się już wyeksportować.", 409)
    async with database.session() as session:
        rekord = await session.get(Skrzynka, skrzynka.id)
        assert rekord is not None
        rekord.eksport_zlecony_at = rekord.eksport_zlecony_at or utcnow()
        rekord.updated_at = utcnow()
    return rekord
