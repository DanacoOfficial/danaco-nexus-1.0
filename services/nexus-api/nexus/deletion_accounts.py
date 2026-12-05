# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/deletion_accounts.py
# Responsibility:   Implements deletion_accounts.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Usunięcie danych konta w Nexusie: rozmowy, pliki, baza wiedzy, strony, projekty, chmura.

Konto istnieje w Nexus Home; Nexus trzyma dane pracy przypięte do ``sub``. Regulamin i polityka
prywatności mówią o przechowywaniu „do czasu usunięcia konta”, więc proces roboczy produkcji raz na dobę
pyta Home o każde znane konto (``uzgodnij_konta_z_home``) i usuwa dane konta, którego Home już nie zna.
Ręcznie to samo robi ``nexus-cli usun-dane-konta <sub>``. Konto właściciela instalacji nie da się tędy usunąć.

Zdarzenie Home „konto usunięte” (``api/modules/accounts_internal.py``) uruchamia to samo usunięcie od
razu, bez
czekania na dobowe uzgodnienie; razem z danymi znikają wpisy dziennika audytowego
konta
(``audyt.usun_wpisy_konta``). Zdarzenie „dane ponad plan do usunięcia” zostawia konto i usuwa
tylko
dane funkcji płatnych (``usun_dane_ponad_plan``).
"""

from __future__ import annotations

import asyncio
import logging
import shutil
import time
import uuid
from dataclasses import dataclass
from datetime import timedelta
from pathlib import Path
from typing import Any

import httpx
from sqlalchemy import delete, func, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from nexus import audit as audyt
from nexus import snapshots_session as migawki_sesji
from nexus.config import Settings
from nexus.db import (
    ADMIN_OWNER,
    Conversation,
    Database,
    DeviceToken,
    Message,
    Run,
    RunEvent,
    StoredFile,
    ToolCall,
    UserSession,
    utcnow,
)
from nexus.families_organizations import family as rodziny
from nexus.families_organizations import organizations as organizacje
from nexus.home import accounts as konta
from nexus.home import client as klient
from nexus.models.accounts_home import KontoHome, LogowanieHome, ObciazenieHome
from nexus.models.agents import AgentUzytkownika
from nexus.models.consents import Zgoda
from nexus.models.correspondence import (
    PRZECHOWYWANIE_KOLEJKI,
    STANY_KONCOWE,
    WiadomoscWKolejce,
)
from nexus.models.creative import STAN_ANULOWANE, STAN_OCZEKUJE, STAN_WYKONYWANE, ZadanieModulu
from nexus.models.files import KatalogPlikow
from nexus.models.funnel import ZdarzenieLejka, ZrodloWejscia
from nexus.models.office import PendingAction
from nexus.models.push import PushSubscription
from nexus.models.research import KnowledgeCollection, KnowledgeNote, KnowledgeSource, ResearchReport
from nexus.models.settings import UstawieniaKonta
from nexus.nexus_one import cloud as oidc_chmura
from nexus.storage import create_storage

logger = logging.getLogger(__name__)


class UsuniecieNiedozwolone(ValueError):
    """Konto, którego dane nie mogą zostać usunięte tą drogą."""


class PrzebiegiTrwaja(RuntimeError):
    """Zadania konta nie zatrzymały się w wyznaczonym czasie; dane zostają do ponownej próby."""


#: Jak często to samo konto jest sprawdzane w Home i ile kont sprawdza jeden bieg uzgodnienia.
SPRAWDZANIE_KONTA_CO = timedelta(hours=24)
KONT_NA_BIEG = 200
#: Odpowiedź Home o koncie, którego nie ma (usunięte albo nigdy nie istniało).
KONTO_NIEZNANE = "konto_nieznane"

#: Jak długo usunięcie konta czeka na zatrzymanie jego zadań (tyle samo co usunięcie rozmowy).
ZATRZYMANIE_PRZED_USUNIECIEM_S = 20.0
ZATRZYMANIE_CO_S = 0.5
AKTYWNE_PRZEBIEGI = ("queued", "running")


async def zatrzymaj_przebiegi_konta(database: Database, owner: uuid.UUID) -> bool:
    """Anuluje zadania konta z kolejki i zatrzymuje trwające; ``True``, gdy żadne już nie trwa.

    Bez tego usunięcie kasowało wiersze trwającego przebiegu, a agent pracował dalej do
    najbliższego sprawdzenia anulowania — jego zdarzenia i pliki trafiały do konta, którego nie ma.
    """
    rozmowy = select(Conversation.id).where(Conversation.owner_id == owner)
    async with database.session() as session:
        await session.execute(
            update(Run)
            .where(Run.conversation_id.in_(rozmowy), Run.status == "queued")
            .values(status="cancelled", error="Zadanie anulowane.")
        )
        await session.execute(
            update(Run)
            .where(Run.conversation_id.in_(rozmowy), Run.status == "running")
            .values(cancel_requested=True)
        )
        # Zadania modułów twórczych (proces ``media``) też nie mogą dopisywać wyników do konta, którego dane
        # znikają.
        await session.execute(
            update(ZadanieModulu)
            .where(ZadanieModulu.owner_id == owner, ZadanieModulu.status == STAN_OCZEKUJE)
            .values(status=STAN_ANULOWANE, error="Zadanie anulowane.", finished_at=utcnow())
        )
        await session.execute(
            update(ZadanieModulu)
            .where(ZadanieModulu.owner_id == owner, ZadanieModulu.status == STAN_WYKONYWANE)
            .values(cancel_requested=True)
        )
    koniec = time.monotonic() + ZATRZYMANIE_PRZED_USUNIECIEM_S
    while True:
        async with database.session() as session:
            trwajace = await session.scalar(
                select(func.count())
                .select_from(Run)
                .where(Run.conversation_id.in_(rozmowy), Run.status.in_(AKTYWNE_PRZEBIEGI))
            )
            trwajace_moduly = await session.scalar(
                select(func.count())
                .select_from(ZadanieModulu)
                .where(ZadanieModulu.owner_id == owner, ZadanieModulu.status == STAN_WYKONYWANE)
            )
            trwajace = int(trwajace or 0) + int(trwajace_moduly or 0)
        if not trwajace or time.monotonic() >= koniec:
            return not trwajace
        await asyncio.sleep(ZATRZYMANIE_CO_S)


async def _usun_rozmowy_konta(session: AsyncSession, owner: uuid.UUID) -> int:
    """Rozmowy konta z zadaniami, wywołaniami narzędzi, zdarzeniami, wiadomościami i raportami; zwraca ich
    liczbę.

    Pliki rozmów zostają (ich los rozstrzyga wołający), ale tracą powiązanie z rozmową.
    """
    ids = await session.scalars(select(Conversation.id).where(Conversation.owner_id == owner))
    rozmowy = list(ids.all())
    if not rozmowy:
        return 0
    przebiegi = list((await session.scalars(select(Run.id).where(Run.conversation_id.in_(rozmowy)))).all())
    if przebiegi:
        await session.execute(delete(ToolCall).where(ToolCall.run_id.in_(przebiegi)))
        await session.execute(delete(RunEvent).where(RunEvent.run_id.in_(przebiegi)))
        await session.execute(delete(Run).where(Run.id.in_(przebiegi)))
    await session.execute(
        update(StoredFile).where(StoredFile.conversation_id.in_(rozmowy)).values(conversation_id=None)
    )
    await session.execute(delete(Message).where(Message.conversation_id.in_(rozmowy)))
    await session.execute(delete(ResearchReport).where(ResearchReport.conversation_id.in_(rozmowy)))
    await session.execute(delete(Conversation).where(Conversation.id.in_(rozmowy)))
    return len(rozmowy)


async def _usun_wiedze_konta(session: AsyncSession, owner: uuid.UUID) -> int:
    """Kolekcje bazy wiedzy konta z notatkami i źródłami; zwraca liczbę kolekcji."""
    kolekcje = list(
        (
            await session.scalars(
                select(KnowledgeCollection.id).where(KnowledgeCollection.owner_id == owner)
            )
        ).all()
    )
    if kolekcje:
        await session.execute(delete(KnowledgeNote).where(KnowledgeNote.collection_id.in_(kolekcje)))
        await session.execute(delete(KnowledgeSource).where(KnowledgeSource.collection_id.in_(kolekcje)))
        await session.execute(delete(KnowledgeCollection).where(KnowledgeCollection.id.in_(kolekcje)))
    return len(kolekcje)


async def _usun_agentow_i_dzialania(session: AsyncSession, owner: uuid.UUID) -> None:
    """Agenci użytkownika i działania czekające na zatwierdzenie (część asystenta)."""
    await session.execute(delete(AgentUzytkownika).where(AgentUzytkownika.owner_id == owner))
    await session.execute(delete(PendingAction).where(PendingAction.owner_id == owner))


async def _usun_zadania_modulow(session: AsyncSession, owner: uuid.UUID) -> tuple[int, list[dict[str, Any]]]:
    """Zadania modułów twórczych konta (``module_jobs``); zwraca ich liczbę i pliki pomocnicze do skasowania
    z dysku.

    Pliki wyników zadań są zwykłymi plikami konta (``files``), więc znikają razem z nimi; pomocnicze spoza
    magazynu
    (np. maska gumki) usuwał dotąd proces ``media`` po zadaniu — usunięty wiersz zostawiłby je na dysku.
    """
    zadania = (await session.scalars(select(ZadanieModulu).where(ZadanieModulu.owner_id == owner))).all()
    pomocnicze = [dict(plik) for zadanie in zadania for plik in (zadanie.extra_files or [])]
    if zadania:
        await session.execute(delete(ZadanieModulu).where(ZadanieModulu.owner_id == owner))
    return len(zadania), pomocnicze


def _usun_pliki_pomocnicze(pliki: list[dict[str, Any]]) -> None:
    for plik in pliki:
        if plik.get("path"):
            Path(str(plik["path"])).unlink(missing_ok=True)


async def _usun_dane_asystenta_poza_baza(settings: Settings, magazyn: Any, owner: uuid.UUID) -> None:
    """Migawki sesji, indeks wektorowy, strony, projekty i pamięć budów konta (każdy krok osobno)."""
    await _krok("migawki sesji", asyncio.to_thread(migawki_sesji.usun_migawki_konta, magazyn, owner))
    await _krok("indeks wektorowy", _usun_z_indeksu(settings, owner))
    await _krok("strony", asyncio.to_thread(_usun_strony, settings, owner))
    await _krok("projekty", asyncio.to_thread(_usun_projekty, settings, owner))
    await _krok("pamięć budów", asyncio.to_thread(_usun_pamiec_budow, settings, owner))


async def usun_dane_konta(
    settings: Settings,
    database: Database,
    owner: uuid.UUID,
    transport: httpx.AsyncBaseTransport | None = None,
) -> dict[str, int]:
    """Usuwa wszystkie dane konta w Nexusie; zwraca liczby usuniętych pozycji.

    Baza jest czyszczona w jednej transakcji, razem z pamięcią konta Home, więc nieudane usuwanie
    nie zostawia sesji i kluczy konta, którego już nie ma. Pliki na dysku,
    indeks wektorowy, strony, projekty, poczta i chmura — po niej; błąd któregoś z tych kroków
    trafia do dziennika i nie cofa pozostałych, bo konto i tak przestało istnieć.
    """
    if owner == ADMIN_OWNER:
        raise UsuniecieNiedozwolone("Danych właściciela instalacji nie usuwa się z poziomu konta.")
    if not await zatrzymaj_przebiegi_konta(database, owner):
        raise PrzebiegiTrwaja("Zadania konta jeszcze się zatrzymują – usuń konto ponownie za chwilę.")
    wynik: dict[str, int] = {}
    pliki_na_dysku: list[StoredFile] = []
    async with database.session() as session:
        pliki_na_dysku = list(
            (await session.scalars(select(StoredFile).where(StoredFile.owner_id == owner))).all()
        )
        await session.execute(delete(StoredFile).where(StoredFile.owner_id == owner))
        rozmowy = await _usun_rozmowy_konta(session, owner)
        await session.execute(delete(KatalogPlikow).where(KatalogPlikow.owner_id == owner))
        kolekcje = await _usun_wiedze_konta(session, owner)
        await _usun_agentow_i_dzialania(session, owner)
        _, pliki_pomocnicze = await _usun_zadania_modulow(session, owner)
        # Niezaksięgowane obciążenia kredytów: konto w Home już nie istnieje, więc ponawianie nie ma sensu.
        await session.execute(delete(ObciazenieHome).where(ObciazenieHome.owner_id == owner))
        await session.execute(delete(UstawieniaKonta).where(UstawieniaKonta.owner_id == owner))
        # Rejestr zgód (między innymi zgoda na przetwarzanie wizerunku) znika razem z kontem.
        await session.execute(delete(Zgoda).where(Zgoda.owner_id == owner))
        await session.execute(delete(UserSession).where(UserSession.owner_id == owner))
        await session.execute(delete(DeviceToken).where(DeviceToken.owner_id == owner))
        await session.execute(delete(PushSubscription).where(PushSubscription.owner_id == owner))
        await session.execute(delete(WiadomoscWKolejce).where(WiadomoscWKolejce.konto == owner))
        await session.execute(delete(KontoHome).where(KontoHome.sub == owner))
        await session.execute(delete(ZrodloWejscia).where(ZrodloWejscia.konto_id == owner))
        await session.execute(delete(ZdarzenieLejka).where(ZdarzenieLejka.konto_id == owner))
        await oidc_chmura.oznacz_konto(session, owner)
        await rodziny.opusc_konto(session, owner)
        await organizacje.opusc_konto(session, owner)
        # Razem z kontem znikają wpisy jego dziennika audytowego (jedyna ścieżka usunięcia
        # wpisów).
        wpisy_audytu = await audyt.usun_wpisy_konta(session, owner)
        # Wpis bez konta i bez danych osobowych — tylko liczby, żeby operator widział, że usunięcie zaszło.
        # Powtórzone zdarzenie (nic już nie ma do usunięcia) nie dopisuje kolejnego wpisu.
        if rozmowy or pliki_na_dysku or kolekcje or wpisy_audytu:
            session.add(
                audyt.wpis(
                    dzialanie=audyt.KONTO_USUNIETE,
                    podmiot_rodzaj="system",
                    szczegoly={
                        "rozmowy": rozmowy,
                        "pliki": len(pliki_na_dysku),
                        "wpisy_audytu": wpisy_audytu,
                    },
                )
            )
        wynik.update(rozmowy=rozmowy, pliki=len(pliki_na_dysku), kolekcje=kolekcje, wpisy_audytu=wpisy_audytu)

    await _krok("pliki pomocnicze zadań", asyncio.to_thread(_usun_pliki_pomocnicze, pliki_pomocnicze))
    magazyn = create_storage(settings)
    for rekord in pliki_na_dysku:
        try:
            await asyncio.to_thread(magazyn.delete, rekord)
        except OSError as blad:
            logger.warning("Plik %s konta %s został na dysku: %s", rekord.id, owner, blad)
    await _usun_dane_asystenta_poza_baza(settings, magazyn, owner)
    await _krok("skrzynki", _usun_skrzynki(settings, database, owner))
    await _krok("poczta", asyncio.to_thread(_usun_poczte, settings, owner))
    await _krok("kalendarz", asyncio.to_thread(_usun_kalendarze, settings, owner))
    # Hasła aplikacji urządzeń Nexus One znikają przed kontem Nextcloud — także gdy jego usunięcie zawiedzie.
    await _krok("hasła chmury Nexus One", oidc_chmura.cofnij_oznaczone(settings, database, owner))
    await _krok("chmura", _usun_chmure(settings, owner, transport))
    logger.info("Usunięto dane konta %s: %s", owner, wynik)
    return wynik


async def _krok(nazwa: str, zadanie: Any) -> None:
    try:
        await zadanie
    except Exception as blad:  # noqa: BLE001 - jeden nieudany krok nie może zostawić reszty danych
        logger.warning("Usuwanie danych konta — krok „%s” nie powiódł się: %s", nazwa, blad)


@dataclass(frozen=True)
class PlanDocelowy:
    """Plan, na którym konto zostaje po 30 dniach bez opłaty: przydział przestrzeni i to, czy ma asystenta.

    Zdarzenie Home podaje limity planu ``free`` (``przestrzen_mb`` i ``zadania_rownolegle``); zero zadań naraz
    oznacza plan bez asystenta (umowa kont).
    """

    przestrzen_mb: int
    asystent: bool


async def usun_dane_ponad_plan(
    settings: Settings, database: Database, owner: uuid.UUID, plan: PlanDocelowy
) -> dict[str, int]:
    """Usuwa dane funkcji płatnych ponad ``plan`` (zwykle bezpłatny); konto, ustawienia i klucze zostają.

    Płatne w Nexusie są: asystent (usługa ``agent``: rozmowy, zadania, wiadomości, raporty, baza wiedzy z
    indeksem,
    agenci użytkownika, działania do zatwierdzenia, projekty, strony, migawki sesji) oraz przestrzeń plików
    ponad
    przydział planu. Gdy plan docelowy ma asystenta, zostaje. Pliki zostają od najstarszego do
    wysokości przydziału, reszta (nowsza) znika razem z miniaturami i fragmentami indeksu. Operacja jest
    idempotentna: powtórzenie niczego nie usuwa ponad to, co plan już pominął. Zdarzenie zostaje w dzienniku
    audytowym konta i w ``konta_home.dane_platne_usuniete_at``.
    """
    if owner == ADMIN_OWNER:
        raise UsuniecieNiedozwolone("Danych właściciela instalacji nie usuwa się z poziomu konta.")
    bez_asystenta = not plan.asystent
    if bez_asystenta and not await zatrzymaj_przebiegi_konta(database, owner):
        raise PrzebiegiTrwaja("Zadania konta jeszcze się zatrzymują – usuń dane ponownie za chwilę.")
    przydzial = max(0, plan.przestrzen_mb) * 1024 * 1024
    wynik = {"rozmowy": 0, "kolekcje": 0, "zadania_modulow": 0, "pliki": 0}
    do_usuniecia: list[StoredFile] = []
    pliki_pomocnicze: list[dict[str, Any]] = []
    async with database.session() as session:
        if bez_asystenta:
            wynik["rozmowy"] = await _usun_rozmowy_konta(session, owner)
            wynik["kolekcje"] = await _usun_wiedze_konta(session, owner)
            await _usun_agentow_i_dzialania(session, owner)
            wynik["zadania_modulow"], pliki_pomocnicze = await _usun_zadania_modulow(session, owner)
            # Indeks wektorowy konta znika w całości, więc pliki przestają być oznaczone jako zindeksowane.
            await session.execute(
                update(StoredFile).where(StoredFile.owner_id == owner).values(indexed=False)
            )
        pliki = (
            await session.scalars(
                select(StoredFile)
                .where(StoredFile.owner_id == owner)
                .order_by(StoredFile.created_at, StoredFile.id)
            )
        ).all()
        zajete = 0
        for rekord in pliki:
            if do_usuniecia or zajete + int(rekord.size or 0) > przydzial:
                do_usuniecia.append(rekord)
            else:
                zajete += int(rekord.size or 0)
        if do_usuniecia:
            await session.execute(delete(StoredFile).where(StoredFile.id.in_([r.id for r in do_usuniecia])))
        wynik["pliki"] = len(do_usuniecia)
        if any(wynik.values()):
            # Powtórzone zdarzenie niczego już nie usuwa, więc nie dopisuje też wpisu ani nie zmienia daty.
            await session.execute(
                update(KontoHome).where(KontoHome.sub == owner).values(dane_platne_usuniete_at=utcnow())
            )
            zakres = [
                nazwa for nazwa, jest in (("asystent", bez_asystenta), ("pliki", bool(do_usuniecia))) if jest
            ]
            session.add(
                audyt.wpis(
                    dzialanie=audyt.DANE_PLATNE_USUNIETE,
                    podmiot_rodzaj="system",
                    owner_id=owner,
                    przedmiot=",".join(zakres),
                    szczegoly={**wynik, "przestrzen_mb": plan.przestrzen_mb, "asystent": plan.asystent},
                )
            )

    magazyn = create_storage(settings)
    for rekord in do_usuniecia:
        try:
            await asyncio.to_thread(magazyn.delete, rekord)
        except OSError as blad:
            logger.warning("Plik %s konta %s został na dysku: %s", rekord.id, owner, blad)
    if bez_asystenta:
        await _krok("pliki pomocnicze zadań", asyncio.to_thread(_usun_pliki_pomocnicze, pliki_pomocnicze))
        await _usun_dane_asystenta_poza_baza(settings, magazyn, owner)
    else:
        for rekord in do_usuniecia:
            if rekord.indexed:
                await _krok("indeks pliku", _usun_plik_z_indeksu(settings, rekord.id))
    logger.info("Usunięto dane ponad plan konta %s: %s", owner, wynik)
    return wynik


async def _usun_plik_z_indeksu(settings: Settings, plik: uuid.UUID) -> None:
    from nexus.knowledge import baza_wiedzy

    await asyncio.to_thread(baza_wiedzy(settings).delete, plik)


async def _usun_z_indeksu(settings: Settings, owner: uuid.UUID) -> None:
    from nexus.knowledge import baza_wiedzy

    await asyncio.to_thread(baza_wiedzy(settings).usun_konto, owner)


def _usun_strony(settings: Settings, owner: uuid.UUID) -> None:
    from nexus.creative.pages import site_store

    magazyn = site_store(settings, owner)
    for strona in magazyn.list_sites():
        magazyn.delete_site(strona["address"])


def _usun_projekty(settings: Settings, owner: uuid.UUID) -> None:
    from nexus.agent.spaces import projekty_konta, zapomnij_projekt

    for katalog in projekty_konta(settings, owner):
        shutil.rmtree(katalog, ignore_errors=True)
        zapomnij_projekt(settings, katalog.name, owner)


def _usun_pamiec_budow(settings: Settings, owner: uuid.UUID) -> None:
    """Zależności budów konta z ``run_program`` (Gradle, pnpm, npm, Maven)."""
    from nexus.agent.sandbox import ZNACZNIK_ROZMIARU, katalog_pamieci_budow

    katalog = katalog_pamieci_budow(settings.cache_dir, owner)
    shutil.rmtree(katalog, ignore_errors=True)
    katalog.with_name(f"{katalog.name}{ZNACZNIK_ROZMIARU}").unlink(missing_ok=True)


async def _usun_skrzynki(settings: Settings, database: Database, owner: uuid.UUID) -> None:
    """Skrzynki w domenie Nexusa znikają od razu, bez 30 dni karencji — to wola użytkownika."""
    from nexus.mailboxes.client import KlientStalwart
    from nexus.mailboxes.configuration import ustawienia_skrzynek
    from nexus.mailboxes.services import usun_skrzynki_konta

    ustawienia = ustawienia_skrzynek()
    await usun_skrzynki_konta(settings, ustawienia, database, KlientStalwart(ustawienia), owner)


def _usun_poczte(settings: Settings, owner: uuid.UUID) -> None:
    from nexus.mail import config_path

    config_path(settings, owner).unlink(missing_ok=True)


def _usun_kalendarze(settings: Settings, owner: uuid.UUID) -> None:
    from nexus.calendar import CalendarClient, CalendarNotConfigured

    try:
        # Kalendarze w koncie technicznym (przedrostek konta); kalendarze we własnym koncie
        # Nextcloud znikają razem z nim w kroku „chmura”.
        klient = CalendarClient(settings, owner=owner, konto_techniczne=True)
    except CalendarNotConfigured:
        return
    with klient:
        klient.usun_kalendarze_konta()


async def _usun_chmure(
    settings: Settings, owner: uuid.UUID, transport: httpx.AsyncBaseTransport | None
) -> None:
    """Konto Nextcloud klienta (plan z synchronizacją) albo jego folder w koncie technicznym."""
    from urllib.parse import quote

    from nexus.cloud_accounts import konto_chmury, occ_uslugi, usun_haslo
    from nexus.tools.cloud import katalog_konta

    konto = konto_chmury(settings, owner)
    if konto is not None:
        kod, wyjscie = await occ_uslugi(settings)(["user:delete", konto.uid], {})
        if kod != 0 and "does not exist" not in wyjscie:
            raise RuntimeError(f"occ user:delete {konto.uid}: {wyjscie.strip()[-200:]}")
        usun_haslo(settings, konto.uid)
    try:
        token = settings.chmura_token_file.read_text(encoding="utf-8").strip()
    except OSError:
        return
    if not settings.chmura_url or not token:
        return
    adres = (
        f"{settings.chmura_url.rstrip('/')}/remote.php/dav/files/"
        f"{quote(settings.chmura_user)}{quote(katalog_konta(owner))}"
    )
    async with httpx.AsyncClient(auth=(settings.chmura_user, token), timeout=60, transport=transport) as http:
        odpowiedz = await http.request("DELETE", adres)
    if odpowiedz.status_code not in (204, 404):
        raise RuntimeError(f"folder chmury konta został ({odpowiedz.status_code})")


async def usun_osierocone_miniatury(settings: Settings, database: Database) -> int:
    """Kasuje miniatury plików, których nie ma już w bazie; zwraca ich liczbę.

    Zostały po usunięciach sprzed kasowania miniatur razem z plikiem albo powstały w trakcie
    usuwania pliku. Spis katalogu idzie przed zapytaniem do bazy: miniatura pliku dodanego
    w międzyczasie nie trafia do spisu, więc nie zniknie.
    """
    magazyn = create_storage(settings)
    miniatury = await asyncio.to_thread(magazyn.thumbnail_ids)
    if not miniatury:
        return 0
    async with database.session() as session:
        pliki = {identyfikator.hex for identyfikator in (await session.scalars(select(StoredFile.id))).all()}
    osierocone = [nazwa for nazwa in miniatury if nazwa not in pliki]
    for nazwa in osierocone:
        await asyncio.to_thread(magazyn.delete_thumbnail, uuid.UUID(hex=nazwa))
    return len(osierocone)


#: Jak długo zostaje historia zatwierdzonych i odrzuconych działań (szkiców maili, usunięć).
HISTORIA_DZIALAN_DNI = 30


async def sprzataj_przeterminowane(database: Database) -> dict[str, int]:
    """Kasuje wygasłe sesje aplikacji i logowania w toku, starą historię działań oczekujących i poczty.

    Polityka prywatności podaje dla sesji „do wygaśnięcia”, a dla działań do zatwierdzenia
    — czas do decyzji i 30 dni historii. Bez tego wpisy (w tym treść szkiców maili) zostawały
    w bazie na zawsze. Obsłużone wiadomości kolejki poczty (bez treści) znikają po ponad roku.
    """
    teraz = utcnow()
    async with database.session() as session:
        sesje = await session.execute(delete(UserSession).where(UserSession.expires_at < teraz))
        dzialania = await session.execute(
            delete(PendingAction).where(
                PendingAction.status.in_(("done", "cancelled")),
                PendingAction.updated_at < teraz - timedelta(days=HISTORIA_DZIALAN_DNI),
            )
        )
        poczta = await session.execute(
            delete(WiadomoscWKolejce).where(
                WiadomoscWKolejce.stan.in_(STANY_KONCOWE),
                WiadomoscWKolejce.utworzona_at < teraz - PRZECHOWYWANIE_KOLEJKI,
            )
        )
        logowania = await session.execute(delete(LogowanieHome).where(LogowanieHome.wygasa_at < teraz))
    return {
        "sesje": sesje.rowcount or 0,
        "dzialania": dzialania.rowcount or 0,
        "poczta": poczta.rowcount or 0,
        "logowania": logowania.rowcount or 0,
    }


async def _konta_do_sprawdzenia(
    settings: Settings, database: Database
) -> tuple[list[uuid.UUID], set[uuid.UUID]]:
    """Konta do zapytania Home: znane (dawno niesprawdzane) i przestrzenie z danymi bez wpisu konta.

    Zwraca listę do sprawdzenia i zbiór tych, które Nexus już kiedyś widział w Home (mają wpis).
    """
    granica = utcnow() - SPRAWDZANIE_KONTA_CO
    pomijane = {ADMIN_OWNER}
    if settings.admin_sub:
        pomijane.add(uuid.UUID(settings.admin_sub))
    async with database.session() as session:
        znane = set((await session.scalars(select(KontoHome.sub))).all())
        do_sprawdzenia = list(
            (
                await session.scalars(
                    select(KontoHome.sub)
                    .where(KontoHome.sprawdzono_at < granica)
                    .order_by(KontoHome.sprawdzono_at)
                )
            ).all()
        )
        for model in (Conversation, StoredFile):
            wlasciciele = (await session.scalars(select(model.owner_id).distinct())).all()
            do_sprawdzenia.extend(owner for owner in wlasciciele if owner not in znane)
    kolejka = list(dict.fromkeys(owner for owner in do_sprawdzenia if owner not in pomijane))
    return kolejka[:KONT_NA_BIEG], znane


async def uzgodnij_konta_z_home(settings: Settings, database: Database) -> int:
    """Usuwa dane kont, których Nexus Home już nie zna; zwraca liczbę kont z usuniętymi danymi.

    Usuwane są tylko konta, które Nexus wcześniej widział w Home (wpis w pamięci kont): przestrzeń
    z danymi bez takiego wpisu i nieznana w Home to konto sprzed przeniesienia do Home — zostaje
    i trafia do dziennika (przeniesienie albo ``nexus-cli usun-dane-konta`` decyduje operator).
    Gdy Home nie odpowiada, bieg kończy się bez zmian. Tylko produkcja (``DANACO_NEXUS_1_LOOPS_PRODUCTION``):
    przedsionek pyta własnego Home i uznałby konta produkcji za nieznane.
    """
    kolejka, znane = await _konta_do_sprawdzenia(settings, database)
    usuniete = 0
    for sub in kolejka:
        try:
            dane = await klient.dostep_konta(settings, sub)
        except klient.BladHome as blad:
            logger.warning("Uzgodnienie kont z Nexus Home przerwane: %s", blad)
            break
        if dane.get("powod") != KONTO_NIEZNANE:
            await konta.zapisz(database, sub, dane)
            continue
        if sub not in znane:
            logger.warning("Przestrzeń %s ma dane, a Nexus Home nie zna takiego konta — zostaje.", sub)
            continue
        try:
            await usun_dane_konta(settings, database, sub)
        except PrzebiegiTrwaja:
            logger.info("Konto %s usunięte w Home: zadanie jeszcze się zatrzymuje, usunięcie później.", sub)
            continue
        usuniete += 1
    if usuniete:
        logger.info("Usunięto dane %d kont usuniętych w Nexus Home.", usuniete)
    return usuniete

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
