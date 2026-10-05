"""Usunięcie danych konta klienta: rozmowy, pliki, baza wiedzy, strony, projekty, chmura.

Konto portalu jest kontem aplikacji. Samo skasowanie konta (logowanie, sesje portalu) zostawiało
na serwerze rozmowy, pliki i przestrzeń w chmurze, do których nikt już nie miał dostępu, a sesja
aplikacji działała dalej do wygaśnięcia. Regulamin i polityka prywatności mówią o przechowywaniu
„do czasu usunięcia konta”, a konto próbne ma znikać po dwóch dniach razem z rozmowami i plikami.

Zostają dane rozliczeniowe (subskrypcje powiązane ze Stripe, faktury) — obowiązek przechowywania
dokumentów księgowych jest niezależny od konta. Rekord subskrypcji bez identyfikatorów Stripe
(konto nigdy nie kupowało) nie jest takim dokumentem i znika razem z kontem — inaczej zostawał
osierocony (na produkcji ok. 20 rekordów „osobisty/brak” po skasowanych kontach próbnych).
Konto właściciela instalacji nie da się tędy usunąć.

Sprzątanie kont próbnych pomija konto z klientem Stripe albo subskrypcją uprawniającą: konto
próbne może kupić plan, a skasowanie konta płacącego klienta zabrałoby mu opłaconą usługę.
Takie konto zostaje, trafia do dziennika i do diagnostyki (``kontrole/konta_probne.py``).
"""

from __future__ import annotations

import asyncio
import logging
import shutil
import time
import uuid
from datetime import timedelta
from typing import Any

import httpx
from sqlalchemy import delete, func, select, update

from nexus import nexus_one_sync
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
from nexus.models.agenci import AgentUzytkownika
from nexus.models.biuro import PendingAction
from nexus.models.grupy import CzlonekGrupy, Grupa, ZaproszenieGrupy
from nexus.models.korespondencja import (
    PRZECHOWYWANIE_KOLEJKI,
    STANY_KONCOWE,
    ZNANE_URZADZENIE,
    UrzadzenieLogowania,
    WiadomoscWKolejce,
)
from nexus.models.pliki import KatalogPlikow
from nexus.models.push import PushSubscription
from nexus.models.research import KnowledgeCollection, KnowledgeNote, KnowledgeSource, ResearchReport
from nexus.models.ustawienia import UstawieniaKonta
from nexus.oidc import chmura as oidc_chmura
from nexus.oidc import serwis as oidc
from nexus.platnosci.model import STATUSY_UPRAWNIAJACE, Subskrypcja
from nexus.storage import FileStorage, katalog_miniatur

logger = logging.getLogger(__name__)


#: Rekord subskrypcji bez klienta i bez subskrypcji Stripe — nie jest dokumentem rozliczeniowym.
BEZ_STRIPE = (Subskrypcja.stripe_customer_id == "", Subskrypcja.stripe_subscription_id == "")


class UsuniecieNiedozwolone(ValueError):
    """Konto, którego dane nie mogą zostać usunięte tą drogą."""


class PrzebiegiTrwaja(RuntimeError):
    """Zadania konta nie zatrzymały się w wyznaczonym czasie; dane zostają do ponownej próby."""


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
    koniec = time.monotonic() + ZATRZYMANIE_PRZED_USUNIECIEM_S
    while True:
        async with database.session() as session:
            trwajace = await session.scalar(
                select(func.count())
                .select_from(Run)
                .where(Run.conversation_id.in_(rozmowy), Run.status.in_(AKTYWNE_PRZEBIEGI))
            )
        if not trwajace or time.monotonic() >= koniec:
            return not trwajace
        await asyncio.sleep(ZATRZYMANIE_CO_S)


async def usun_dane_konta(
    settings: Settings,
    database: Database,
    owner: uuid.UUID,
    transport: httpx.AsyncBaseTransport | None = None,
    z_kontem: bool = False,
) -> dict[str, int]:
    """Usuwa wszystkie dane konta poza rozliczeniowymi; zwraca liczby usuniętych pozycji.

    Baza jest czyszczona w jednej transakcji — z ``z_kontem`` razem z rekordem konta portalu,
    więc nieudane usuwanie nie zostawia sesji i kluczy konta, którego już nie ma. Pliki na dysku,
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
        rozmowy = list(
            (await session.scalars(select(Conversation.id).where(Conversation.owner_id == owner))).all()
        )
        przebiegi = (
            list((await session.scalars(select(Run.id).where(Run.conversation_id.in_(rozmowy)))).all())
            if rozmowy
            else []
        )
        if przebiegi:
            await session.execute(delete(ToolCall).where(ToolCall.run_id.in_(przebiegi)))
            await session.execute(delete(RunEvent).where(RunEvent.run_id.in_(przebiegi)))
            await session.execute(delete(Run).where(Run.id.in_(przebiegi)))
        pliki_na_dysku = list(
            (await session.scalars(select(StoredFile).where(StoredFile.owner_id == owner))).all()
        )
        await session.execute(delete(StoredFile).where(StoredFile.owner_id == owner))
        if rozmowy:
            await session.execute(delete(Message).where(Message.conversation_id.in_(rozmowy)))
            await session.execute(delete(ResearchReport).where(ResearchReport.conversation_id.in_(rozmowy)))
            await session.execute(delete(Conversation).where(Conversation.id.in_(rozmowy)))
        await session.execute(delete(KatalogPlikow).where(KatalogPlikow.owner_id == owner))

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

        grupy = list((await session.scalars(select(Grupa.id).where(Grupa.zalozyciel_id == owner))).all())
        if grupy:
            await session.execute(delete(ZaproszenieGrupy).where(ZaproszenieGrupy.grupa_id.in_(grupy)))
            await session.execute(delete(CzlonekGrupy).where(CzlonekGrupy.grupa_id.in_(grupy)))
            await session.execute(delete(Grupa).where(Grupa.id.in_(grupy)))
        await session.execute(delete(CzlonekGrupy).where(CzlonekGrupy.uzytkownik_id == owner))

        await session.execute(delete(AgentUzytkownika).where(AgentUzytkownika.owner_id == owner))
        await session.execute(delete(UstawieniaKonta).where(UstawieniaKonta.owner_id == owner))
        await session.execute(delete(UserSession).where(UserSession.owner_id == owner))
        await session.execute(delete(DeviceToken).where(DeviceToken.owner_id == owner))
        await oidc.usun_konto(session, owner)
        await session.execute(delete(PushSubscription).where(PushSubscription.owner_id == owner))
        await session.execute(delete(PendingAction).where(PendingAction.owner_id == owner))
        await session.execute(delete(WiadomoscWKolejce).where(WiadomoscWKolejce.konto == owner))
        await session.execute(delete(UrzadzenieLogowania).where(UrzadzenieLogowania.owner_id == owner))
        subskrypcje = await session.execute(
            delete(Subskrypcja).where(Subskrypcja.uzytkownik == str(owner), *BEZ_STRIPE)
        )
        if z_kontem:
            from nexus.models.portal import PortalUser
            from nexus.portal.konta import usun_konto

            rekord = await session.get(PortalUser, owner)
            if rekord is not None:
                await usun_konto(session, rekord)
        wynik.update(
            rozmowy=len(rozmowy),
            pliki=len(pliki_na_dysku),
            kolekcje=len(kolekcje),
            subskrypcje=subskrypcje.rowcount or 0,
        )

    magazyn = FileStorage(settings.files_dir, katalog_miniatur(settings.cache_dir))
    for rekord in pliki_na_dysku:
        try:
            magazyn.delete(rekord)
        except OSError as blad:
            logger.warning("Plik %s konta %s został na dysku: %s", rekord.id, owner, blad)

    await _krok("indeks wektorowy", _usun_z_indeksu(settings, owner))
    await _krok("strony", asyncio.to_thread(_usun_strony, settings, owner))
    await _krok("projekty", asyncio.to_thread(_usun_projekty, settings, owner))
    await _krok("pamięć budów", asyncio.to_thread(_usun_pamiec_budow, settings, owner))
    await _krok("skrzynki", _usun_skrzynki(settings, database, owner))
    await _krok("poczta", asyncio.to_thread(_usun_poczte, settings, owner))
    await _krok("kalendarz", asyncio.to_thread(_usun_kalendarze, settings, owner))
    # Hasła aplikacji urządzeń Nexus One znikają przed kontem Nextcloud — także gdy jego usunięcie zawiedzie.
    await _krok("hasła chmury Nexus One", oidc_chmura.cofnij_oznaczone(settings, database, owner))
    await _krok("chmura", _usun_chmure(settings, owner, transport))
    await _krok("Sync Nexus One", nexus_one_sync.zglos_usuniecie(settings, database, owner, transport))
    logger.info("Usunięto dane konta %s: %s", owner, wynik)
    return wynik


async def _krok(nazwa: str, zadanie: Any) -> None:
    try:
        await zadanie
    except Exception as blad:  # noqa: BLE001 - jeden nieudany krok nie może zostawić reszty danych
        logger.warning("Usuwanie danych konta — krok „%s” nie powiódł się: %s", nazwa, blad)


async def _usun_z_indeksu(settings: Settings, owner: uuid.UUID) -> None:
    from nexus.knowledge import KnowledgeBase

    baza = KnowledgeBase(
        settings.qdrant_url,
        settings.qdrant_collection,
        settings.embedding_model,
        settings.cache_dir / "fastembed",
    )
    await asyncio.to_thread(baza.usun_konto, owner)


def _usun_strony(settings: Settings, owner: uuid.UUID) -> None:
    from nexus.tworczy.strony import site_store

    magazyn = site_store(settings, owner)
    for strona in magazyn.list_sites():
        magazyn.delete_site(strona["address"])


def _usun_projekty(settings: Settings, owner: uuid.UUID) -> None:
    from nexus.agent.przestrzenie import projekty_konta, zapomnij_projekt

    for katalog in projekty_konta(settings, owner):
        shutil.rmtree(katalog, ignore_errors=True)
        zapomnij_projekt(settings, katalog.name, owner)


def _usun_pamiec_budow(settings: Settings, owner: uuid.UUID) -> None:
    """Zależności budów konta z ``run_program`` (Gradle, pnpm, npm, Maven)."""
    from nexus.agent.piaskownica import katalog_pamieci_budow

    shutil.rmtree(katalog_pamieci_budow(settings.cache_dir, owner), ignore_errors=True)


async def _usun_skrzynki(settings: Settings, database: Database, owner: uuid.UUID) -> None:
    """Skrzynki w domenie Nexusa znikają od razu, bez 30 dni karencji — to wola użytkownika."""
    from nexus.skrzynki.klient import KlientStalwart
    from nexus.skrzynki.konfiguracja import ustawienia_skrzynek
    from nexus.skrzynki.uslugi import usun_skrzynki_konta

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

    from nexus.chmura_konta import konto_chmury, occ_uslugi, usun_haslo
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
    katalog = katalog_miniatur(settings.cache_dir)
    miniatury = {sciezka.stem: sciezka for sciezka in katalog.glob("*.jpg")}
    if not miniatury:
        return 0
    async with database.session() as session:
        pliki = {identyfikator.hex for identyfikator in (await session.scalars(select(StoredFile.id))).all()}
    osierocone = [sciezka for nazwa, sciezka in miniatury.items() if nazwa not in pliki]
    for sciezka in osierocone:
        sciezka.unlink(missing_ok=True)
    return len(osierocone)


#: Jak długo zostaje historia zatwierdzonych i odrzuconych działań (szkiców maili, usunięć).
HISTORIA_DZIALAN_DNI = 30


async def sprzataj_przeterminowane(database: Database) -> dict[str, int]:
    """Kasuje wygasłe sesje aplikacji, starą historię działań oczekujących i poczty.

    Polityka prywatności podaje dla sesji „do wygaśnięcia”, a dla działań do zatwierdzenia
    — czas do decyzji i 30 dni historii. Bez tego wpisy (w tym treść szkiców maili) zostawały
    w bazie na zawsze. Obsłużone wiadomości kolejki poczty (bez treści) znikają po ponad roku,
    znane urządzenia logowania — po 90 dniach nieużywania.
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
        urzadzenia = await session.execute(
            delete(UrzadzenieLogowania).where(UrzadzenieLogowania.ostatnie_at < teraz - ZNANE_URZADZENIE)
        )
        aplikacje = await oidc.sprzataj(session, teraz)
    return {
        "sesje": sesje.rowcount or 0,
        "dzialania": dzialania.rowcount or 0,
        "poczta": poczta.rowcount or 0,
        "urzadzenia": urzadzenia.rowcount or 0,
        "oidc": aplikacje,
    }


async def _wygasle_konta_probne(database: Database) -> list[Any]:
    """Konta próbne (plan próbny, adres techniczny gościa) starsze niż ich czas życia."""
    from nexus.api.auth import GOSC_DNI, GOSC_DOMENA, GOSC_PLAN
    from nexus.models.portal import PortalUser

    granica = utcnow() - timedelta(days=GOSC_DNI)
    async with database.session() as session:
        return list(
            (
                await session.scalars(
                    select(PortalUser).where(
                        PortalUser.plan == GOSC_PLAN,
                        PortalUser.email.endswith(f"@{GOSC_DOMENA}"),
                        PortalUser.created_at < granica,
                    )
                )
            ).all()
        )


async def z_platnoscia(database: Database, konta: list[uuid.UUID]) -> set[uuid.UUID]:
    """Konta z klientem Stripe albo subskrypcją uprawniającą — sprzątanie kont próbnych ich nie kasuje."""
    if not konta:
        return set()
    async with database.session() as session:
        rekordy = (
            await session.scalars(
                select(Subskrypcja).where(Subskrypcja.uzytkownik.in_([str(konto) for konto in konta]))
            )
        ).all()
    return {
        uuid.UUID(rekord.uzytkownik)
        for rekord in rekordy
        if rekord.stripe_customer_id or rekord.stripe_subscription_id or rekord.status in STATUSY_UPRAWNIAJACE
    }


async def konta_probne_z_platnoscia(database: Database) -> list[uuid.UUID]:
    """Wygasłe konta próbne, które zostają, bo mają płatność (diagnostyka, dziennik)."""
    konta = [konto.id for konto in await _wygasle_konta_probne(database)]
    zostaja = await z_platnoscia(database, konta)
    return [konto for konto in konta if konto in zostaja]


async def osierocone_subskrypcje(database: Database) -> list[Subskrypcja]:
    """Rekordy subskrypcji bez konta portalu i bez identyfikatorów Stripe.

    Zostawiają je konta skasowane przed zmianą, która usuwa rekord razem z kontem. Pominięte:
    właściciel instalacji, rekordy kluczowane loginem (nie identyfikatorem konta) i subskrypcje
    uprawniające — niczego, co może dotyczyć płatności, to czyszczenie nie rusza.
    """
    from nexus.models.portal import PortalUser

    async with database.session() as session:
        rekordy = list((await session.scalars(select(Subskrypcja).where(*BEZ_STRIPE))).all())
        konta = set((await session.scalars(select(PortalUser.id))).all())
    osierocone: list[Subskrypcja] = []
    for rekord in rekordy:
        try:
            konto = uuid.UUID(rekord.uzytkownik)
        except ValueError:
            continue
        if konto == ADMIN_OWNER or konto in konta or rekord.status in STATUSY_UPRAWNIAJACE:
            continue
        osierocone.append(rekord)
    return osierocone


async def usun_osierocone_subskrypcje(database: Database) -> int:
    """Usuwa rekordy z ``osierocone_subskrypcje``; zwraca ich liczbę (polecenie administracyjne)."""
    rekordy = await osierocone_subskrypcje(database)
    if not rekordy:
        return 0
    async with database.session() as session:
        # Warunek bez Stripe powtórzony w usuwaniu: rekord, który w międzyczasie dostał klienta
        # Stripe (zakup w trakcie czyszczenia), zostaje.
        wynik = await session.execute(
            delete(Subskrypcja).where(Subskrypcja.id.in_([rekord.id for rekord in rekordy]), *BEZ_STRIPE)
        )
    liczba = wynik.rowcount or 0
    logger.info("Usunięto osierocone rekordy subskrypcji bez Stripe: %d", liczba)
    return liczba


async def usun_wygasle_konta_probne(settings: Settings, database: Database) -> int:
    """Usuwa konta próbne starsze niż ich czas życia — razem z rozmowami i plikami.

    Konto próbne ma sesję na ``GOSC_DNI`` dni i nie da się do niego wrócić po jej wygaśnięciu
    (hasło jest losowe i nigdzie nie ujawnione), a portal obiecuje, że rozmowy i pliki znikają
    razem z nim. Usuwane jest wyłącznie konto z planem próbnym i adresem technicznym gościa —
    i nie to, które ma klienta Stripe albo subskrypcję uprawniającą (zostaje, wpis w dzienniku).
    """
    konta = await _wygasle_konta_probne(database)
    z_oplata = await z_platnoscia(database, [konto.id for konto in konta])
    if z_oplata:
        logger.warning(
            "Wygasłe konta próbne z klientem Stripe albo opłaconym planem zostają (%d): %s",
            len(z_oplata),
            ", ".join(sorted(str(konto) for konto in z_oplata)),
        )
    usuniete = 0
    for konto in konta:
        if konto.id in z_oplata:
            continue
        async with database.session() as session:
            aktywna = await session.scalar(
                select(UserSession.token_hash)
                .where(UserSession.owner_id == konto.id, UserSession.expires_at > utcnow())
                .limit(1)
            )
        if aktywna is not None:
            continue
        try:
            await usun_dane_konta(settings, database, konto.id, z_kontem=True)
        except PrzebiegiTrwaja:
            logger.info("Konto próbne %s: zadanie jeszcze się zatrzymuje, usunięcie później.", konto.id)
            continue
        usuniete += 1
    if usuniete:
        logger.info("Usunięto %d wygasłych kont próbnych.", usuniete)
    return usuniete
