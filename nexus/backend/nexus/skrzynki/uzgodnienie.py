"""Uzgodnienie skrzynek ze stanem subskrypcji i z serwerem poczty — gwarancja cyklu życia.

Webhooków Stripe dla Nexusa jeszcze nie ma, a nawet gdy będą, zdarzenia się gubią; ten bieg
nie. Raz na dobę (``NEXUS_SKRZYNKI_UZGODNIENIE_CO_GODZIN``) proces roboczy przechodzi przez
wszystkie skrzynki i dla każdej:

- skrzynkę „zakladana” (odpowiedź serwera nie dotarła) dokańcza albo cofa;
- skrzynkę „usuwana” dokańcza (konto na serwerze, wpis w Poczcie, hasła aplikacji);
- liczy uprawnienie z planu (``Limity.skrzynki``; przy mniejszym planie czynne zostają
  najstarsze skrzynki) — bez uprawnienia wstrzymuje, z uprawnieniem wznawia;
- ustawia limit miejsca planu i zapisuje zajętość zmierzoną na serwerze;
- po 30 dniach wstrzymania eksportuje korespondencję do plików konta i kasuje skrzynkę
  (nieudany eksport ponawia do ``zapas_eksportu_dni``, potem kasuje bez niego);
- prowadzi listę ``nowe-skrzynki`` (niższy próg wysyłki przez pierwsze 72 h) i przeładowuje
  listy Stalwarta (``Action/ReloadLookupStores``) raz na bieg, gdy lista się zmieniła (także
  gdy zmiana mogła zajść przed błędem skrzynki) albo ma wpisy — bez przeładowania Stalwart
  zmiany listy nie stosuje.

Co kilka minut, niezależnie od doby, wykonuje eksporty zlecone przez użytkowników.
Każdy krok jest idempotentny: błąd jednej skrzynki trafia do jej pola ``blad`` i nie
zatrzymuje pozostałych, a następny bieg zaczyna od stanu w bazie i na serwerze.
"""

from __future__ import annotations

import asyncio
import logging
import time
import uuid
from collections import Counter, defaultdict
from datetime import datetime, timedelta

from sqlalchemy import delete, select

from nexus.config import Settings
from nexus.db import Database, utcnow
from nexus.logging_setup import bez_adresow
from nexus.mail import MailError
from nexus.platnosci.uprawnienia import Limity, limity_uzytkownika
from nexus.skrzynki import uslugi
from nexus.skrzynki.eksport import eksportuj
from nexus.skrzynki.klient import BladSerweraPoczty, KlientSerweraPoczty, KlientStalwart
from nexus.skrzynki.konfiguracja import UstawieniaSkrzynek, ustawienia_skrzynek
from nexus.skrzynki.model import STAN_CZYNNA, STAN_USUWANA, STAN_WSTRZYMANA, STAN_ZAKLADANA, Skrzynka

logger = logging.getLogger(__name__)

#: Po takim czasie skrzynka „zakladana” nie jest już w trakcie zakładania, tylko po awarii.
ZAKLADANIE_TRWA = timedelta(minutes=15)
#: Co ile proces roboczy zagląda do skrzynek (zlecone eksporty; uzgodnienie raz na dobę).
PRACA_CO_SEKUND = 300.0

# ValueError: adres, który nie nadaje się na klucz listy nowych skrzynek (KlientStalwart) — błąd
# jednej skrzynki, nie całego biegu.
_BLEDY = (BladSerweraPoczty, uslugi.BladSkrzynki, MailError, OSError, ValueError)


async def _zapisz(database: Database, identyfikator: uuid.UUID, **pola: object) -> None:
    async with database.session() as session:
        rekord = await session.get(Skrzynka, identyfikator)
        if rekord is None:
            return
        for nazwa, wartosc in pola.items():
            setattr(rekord, nazwa, wartosc)
        rekord.updated_at = utcnow()


async def eksportuj_skrzynke(settings: Settings, database: Database, skrzynka: Skrzynka) -> uuid.UUID:
    """Archiwum skrzynki w plikach konta (hasło skrzynki z pliku kont modułu Poczta)."""
    konto = await asyncio.to_thread(uslugi.konto_poczty, settings, skrzynka.owner_id, skrzynka.adres)
    if konto is None:
        raise uslugi.BladSkrzynki(f"Skrzynka {skrzynka.adres} nie ma wpisu w module Poczta.", 409)
    plik = await eksportuj(settings, database, skrzynka, konto)
    logger.info("Wyeksportowano skrzynkę %s do pliku %s.", uslugi.do_dziennika(skrzynka), plik)
    return plik


async def _dokoncz_zakladanie(
    settings: Settings,
    ustawienia: UstawieniaSkrzynek,
    database: Database,
    klient: KlientSerweraPoczty,
    skrzynka: Skrzynka,
    teraz: datetime,
    wynik: Counter[str],
) -> bool:
    """Skrzynka po zgubionej odpowiedzi serwera: dokończ, gdy jest i konto, i hasło; inaczej cofnij.

    Konto na serwerze bez wpisu w Poczcie ma hasło, którego nikt nie zna — nie da się do
    niego zalogować, a przyjmowałoby pocztę. Takie konto jest kasowane, a adres (nigdy
    niewydany użytkownikowi) wraca do puli.
    """
    if teraz - skrzynka.utworzona_at < ZAKLADANIE_TRWA:
        return False
    nazwa, _, domena = skrzynka.adres.partition("@")
    konto = await klient.znajdz_konto(nazwa, domena)
    wpis = await asyncio.to_thread(uslugi.konto_poczty, settings, skrzynka.owner_id, skrzynka.adres)
    if konto is not None and wpis is not None:
        await _zapisz(
            database, skrzynka.id, stan=STAN_CZYNNA, stalwart_id=konto.id, aktywna_od=teraz, blad=""
        )
        skrzynka.stan, skrzynka.stalwart_id, skrzynka.aktywna_od = STAN_CZYNNA, konto.id, teraz
        wynik["dokonczone"] += 1
        return await uslugi.wyrownaj_liste_nowych(ustawienia, database, klient, skrzynka, teraz)
    if konto is not None:
        await klient.usun_konto(konto.id)
    if wpis is not None:
        await asyncio.to_thread(uslugi.odepnij_z_poczty, settings, skrzynka.owner_id, skrzynka.adres)
    async with database.session() as session:
        await session.execute(delete(Skrzynka).where(Skrzynka.id == skrzynka.id))
    logger.warning("Cofnięto niedokończone założenie skrzynki %s.", uslugi.do_dziennika(skrzynka))
    wynik["cofniete"] += 1
    return False


async def _uzgodnij_skrzynke(
    settings: Settings,
    ustawienia: UstawieniaSkrzynek,
    database: Database,
    klient: KlientSerweraPoczty,
    skrzynka: Skrzynka,
    limity: Limity,
    uprawniona: bool,
    teraz: datetime,
    wynik: Counter[str],
) -> bool:
    """Jedna czynna albo wstrzymana skrzynka; ``True``, gdy zmieniła się lista nowych skrzynek."""
    konto = await klient.konto(skrzynka.stalwart_id)
    if konto is None:
        # Nie kasujemy niczego na podstawie braku — to wymaga decyzji człowieka.
        raise uslugi.BladSkrzynki(f"Konta skrzynki {skrzynka.adres} nie ma na serwerze poczty.", 502)
    stan, wstrzymana_at = skrzynka.stan, skrzynka.wstrzymana_at
    if uprawniona:
        if stan == STAN_WSTRZYMANA or konto.wstrzymane:
            await klient.wznow(skrzynka.stalwart_id)
            if stan == STAN_WSTRZYMANA:
                wynik["wznowione"] += 1
            stan, wstrzymana_at = STAN_CZYNNA, None
        limit = uslugi.limit_planu(limity)
        if konto.limit_bajtow != limit:
            await klient.ustaw_limit(skrzynka.stalwart_id, limit)
            wynik["limity"] += 1
    else:
        if stan == STAN_CZYNNA or not konto.wstrzymane:
            await klient.wstrzymaj(skrzynka.stalwart_id)
            if stan == STAN_CZYNNA:
                wynik["wstrzymane"] += 1
                logger.info(
                    "Wstrzymano skrzynkę %s — plan konta jej nie obejmuje.", uslugi.do_dziennika(skrzynka)
                )
            stan, wstrzymana_at = STAN_WSTRZYMANA, wstrzymana_at or teraz
        limit = konto.limit_bajtow
    await _zapisz(
        database,
        skrzynka.id,
        stan=stan,
        wstrzymana_at=wstrzymana_at,
        limit_bajtow=limit,
        uzyte_bajty=konto.uzyte_bajty,
        pomiar_at=teraz,
        blad="",
    )
    skrzynka.stan, skrzynka.wstrzymana_at = stan, wstrzymana_at
    lista = await uslugi.wyrownaj_liste_nowych(ustawienia, database, klient, skrzynka, teraz)
    if stan == STAN_WSTRZYMANA and wstrzymana_at is not None:
        karencja = wstrzymana_at + timedelta(days=ustawienia.karencja_dni)
        if teraz >= karencja:
            skasowana = await _po_karencji(
                settings, ustawienia, database, klient, skrzynka, karencja, teraz, wynik
            )
            return lista or skasowana
    return lista


async def _po_karencji(
    settings: Settings,
    ustawienia: UstawieniaSkrzynek,
    database: Database,
    klient: KlientSerweraPoczty,
    skrzynka: Skrzynka,
    karencja: datetime,
    teraz: datetime,
    wynik: Counter[str],
) -> bool:
    """Eksport korespondencji do plików konta, potem skasowanie skrzynki (adres zostaje w nagrobkach)."""
    assert skrzynka.wstrzymana_at is not None
    wyeksportowana = skrzynka.eksport_at is not None and skrzynka.eksport_at >= skrzynka.wstrzymana_at
    if not wyeksportowana:
        try:
            await eksportuj_skrzynke(settings, database, skrzynka)
            wynik["eksporty"] += 1
        except _BLEDY as blad:
            if teraz < karencja + timedelta(days=ustawienia.zapas_eksportu_dni):
                raise
            logger.error(
                "Skrzynka %s: eksport się nie udał, kasuję po terminie: %s",
                uslugi.do_dziennika(skrzynka),
                bez_adresow(blad),
            )
    rekord = await uslugi.oznacz_do_usuniecia(database, skrzynka.id)
    if rekord is None:
        return False
    lista = await uslugi.dokoncz_usuwanie(settings, ustawienia, database, klient, rekord)
    wynik["skasowane"] += 1
    return lista


async def uzgodnij(
    settings: Settings,
    ustawienia: UstawieniaSkrzynek,
    database: Database,
    klient: KlientSerweraPoczty,
    teraz: datetime | None = None,
) -> dict[str, int]:
    """Jeden bieg uzgodnienia wszystkich skrzynek; zwraca liczniki zmian i błędów."""
    if not ustawienia.wlaczone:
        return {}
    teraz = teraz or utcnow()
    wynik: Counter[str] = Counter()
    async with database.session() as session:
        skrzynki = list(
            (
                await session.scalars(
                    select(Skrzynka).order_by(Skrzynka.owner_id, Skrzynka.utworzona_at, Skrzynka.adres)
                )
            ).all()
        )
    limity_kont: dict[uuid.UUID, Limity] = {}
    uzyte_miejsca: defaultdict[uuid.UUID, int] = defaultdict(int)
    przeladuj = False
    for skrzynka in skrzynki:
        byla_na_liscie = skrzynka.na_liscie_nowych
        try:
            if skrzynka.stan == STAN_USUWANA:
                przeladuj |= await uslugi.dokoncz_usuwanie(settings, ustawienia, database, klient, skrzynka)
                wynik["usuniete"] += 1
                continue
            if skrzynka.stan == STAN_ZAKLADANA:
                przeladuj |= await _dokoncz_zakladanie(
                    settings, ustawienia, database, klient, skrzynka, teraz, wynik
                )
                continue
            owner = skrzynka.owner_id
            if owner not in limity_kont:
                limity_kont[owner] = await limity_uzytkownika(database, str(owner))
            # Plan obejmuje N skrzynek: czynne zostają najstarsze, reszta czeka na wyższy plan.
            uprawniona = uzyte_miejsca[owner] < limity_kont[owner].skrzynki
            uzyte_miejsca[owner] += 1
            przeladuj |= await _uzgodnij_skrzynke(
                settings, ustawienia, database, klient, skrzynka, limity_kont[owner], uprawniona, teraz, wynik
            )
        except _BLEDY as blad:
            logger.warning("Uzgodnienie skrzynki %s: %s", uslugi.do_dziennika(skrzynka), bez_adresow(blad))
            await _zapisz(database, skrzynka.id, blad=str(blad)[:500])
            wynik["bledy"] += 1
            # Błąd po zdjęciu adresu z listy (np. eksport po karencji) gubi wynik „lista się
            # zmieniła”; Stalwart stosuje zmianę listy dopiero po przeładowaniu.
            przeladuj |= byla_na_liscie
    # Przeładowanie także przy niezmienionej liście, gdy ma wpisy: przeładowanie po zmianie
    # w trakcie zakładania mogło się nie udać, a lista Stalwarta żyje w pamięci.
    if przeladuj or any(skrzynka.na_liscie_nowych for skrzynka in skrzynki):
        try:
            await klient.przeladuj_listy()
        except BladSerweraPoczty as blad:
            logger.warning("Nie przeładowano list wyszukiwania serwera poczty: %s", bez_adresow(blad))
            wynik["bledy"] += 1
    return dict(wynik)


async def wykonaj_zlecone_eksporty(settings: Settings, database: Database) -> int:
    """Eksporty zlecone przez użytkowników (``eksport_zlecony_at``); zwraca liczbę udanych."""
    async with database.session() as session:
        zlecone = list(
            (
                await session.scalars(
                    select(Skrzynka)
                    .where(
                        Skrzynka.eksport_zlecony_at.is_not(None),
                        Skrzynka.stan.in_((STAN_CZYNNA, STAN_WSTRZYMANA)),
                    )
                    .order_by(Skrzynka.eksport_zlecony_at)
                )
            ).all()
        )
    udane = 0
    for skrzynka in zlecone:
        try:
            await eksportuj_skrzynke(settings, database, skrzynka)
            udane += 1
        except _BLEDY as blad:
            logger.warning(
                "Zlecony eksport skrzynki %s nie powiódł się: %s",
                uslugi.do_dziennika(skrzynka),
                bez_adresow(blad),
            )
            await _zapisz(database, skrzynka.id, eksport_zlecony_at=None, blad=f"eksport: {blad}"[:500])
    return udane


class PracaSkrzynek:
    """Okresowa praca modułu skrzynek w procesie roboczym (bez ustawień Stalwarta — nic)."""

    def __init__(
        self,
        settings: Settings,
        database: Database,
        ustawienia: UstawieniaSkrzynek | None = None,
        klient: KlientSerweraPoczty | None = None,
    ) -> None:
        self._settings = settings
        self._database = database
        self._ustawienia = ustawienia or ustawienia_skrzynek()
        self._klient = klient
        self._ostatnie_uzgodnienie: float | None = None

    async def krok(self) -> None:
        """Zlecone eksporty, a raz na ``uzgodnienie_co_godzin`` — pełne uzgodnienie."""
        if not self._ustawienia.wlaczone:
            return
        klient = self._klient = self._klient or KlientStalwart(self._ustawienia)
        if await wykonaj_zlecone_eksporty(self._settings, self._database):
            logger.info("Wykonano zlecone eksporty skrzynek.")
        co_ile = max(1, self._ustawienia.uzgodnienie_co_godzin) * 3600
        if self._ostatnie_uzgodnienie is not None and time.monotonic() - self._ostatnie_uzgodnienie < co_ile:
            return
        self._ostatnie_uzgodnienie = time.monotonic()
        wynik = await uzgodnij(self._settings, self._ustawienia, self._database, klient)
        if wynik:
            logger.info("Uzgodnienie skrzynek: %s", wynik)
