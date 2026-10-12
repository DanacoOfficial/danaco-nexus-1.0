"""Czynności administratora na kontach klientów: ``nexus-home-cli konto pokaz|blokuj|odblokuj|plan``.

Blokada kończy sesje przeglądarki i logowania aplikacji (refresh tokeny), a odrzucenie dostępu reszta
systemu dostaje od razu: ``konta.konto_sesji``, ``/api/dostep/*`` i ``/oauth/*`` pytają o ``active``.
Każda czynność zostawia wpis w ``administracja_czynnosci``. Plan ``bez_limitu`` nadaje się wyłącznie
kontom bez subskrypcji Stripe, bo odnawiana subskrypcja nadpisałaby go przy kolejnym zdarzeniu.
"""

from __future__ import annotations

import getpass
import os
import uuid
from typing import Any

from sqlalchemy import delete, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from nexus_home import dziennik_bezpieczenstwa, plany_reczne
from nexus_home.db import Database, utcnow
from nexus_home.dwuetapowe import uslugi as dwuetapowe
from nexus_home.models.administracja import CzynnoscAdministratora
from nexus_home.models.konta import PortalPasswordReset, PortalSession, PortalUser
from nexus_home.models.oidc import OidcUrzadzenie
from nexus_home.oidc.serwis import uniewaznij_konto, urzadzenia_konta
from nexus_home.platnosci import kredyty
from nexus_home.platnosci.model import STATUS_AKTYWNA, STATUS_BRAK, STATUSY_UPRAWNIAJACE, Subskrypcja
from nexus_home.platnosci.plany import PLAN_BEZ_LIMITU, PLAN_DOMYSLNY, PLANY_RECZNE
from nexus_home.platnosci.uprawnienia import limity_uzytkownika
from nexus_home.poczta import kolejka, wiadomosci

CZYNNOSC_BLOKADA = "blokada"
CZYNNOSC_ODBLOKOWANIE = "odblokowanie"
CZYNNOSC_PLAN = "plan"
CZYNNOSC_DRUGI_SKLADNIK = "drugi_skladnik_wylaczony"
OSTATNIE_CZYNNOSCI = 5


class BladAdministracji(ValueError):
    """Czynność niemożliwa albo bez sensu dla wskazanego konta."""


def wykonawca() -> str:
    """Konto systemowe, które uruchomiło polecenie (przed ``sudo`` — to, które sudo wywołało)."""
    return os.environ.get("SUDO_USER") or getpass.getuser()


async def _konto(session: AsyncSession, email: str) -> PortalUser:
    konto = await session.scalar(select(PortalUser).where(PortalUser.email == email.strip().lower()))
    if konto is None:
        raise BladAdministracji(f"Nie ma konta o adresie {email.strip().lower()}.")
    return konto


def _wpis(session: AsyncSession, konto: uuid.UUID, czynnosc: str, szczegoly: dict[str, Any]) -> None:
    session.add(
        CzynnoscAdministratora(
            konto_id=konto, czynnosc=czynnosc, wykonawca=wykonawca()[:80], szczegoly=szczegoly
        )
    )


def _powiadom(session: AsyncSession, konto: PortalUser, kod: str) -> None:
    """Wiadomość do właściciela konta o blokadzie albo odblokowaniu; powodu czynności w niej nie ma.

    Wychodzi zawsze (decyzja właściciela 39); przełącznik ``NEXUS_HOME_POCZTA_WIADOMOSCI_DODATKOWE``
    dotyczy już tylko wiadomości „plan wznowiony” i „nowe logowanie” (domyślnie włączone, decyzja 62).
    """
    kolejka.zakolejkuj(
        session,
        kod,
        konto.email,
        {"email": konto.email, "imie": wiadomosci.imie(konto.name), "czas": wiadomosci.data_czas(utcnow())},
        konto_id=konto.id,
    )


async def blokuj(database: Database, email: str, powod: str) -> str:
    """Blokuje konto i kończy jego sesje oraz logowania aplikacji."""
    async with database.session() as session:
        konto = await _konto(session, email)
        if not konto.active:
            raise BladAdministracji("Konto jest już zablokowane.")
        konto.active = False
        konto.updated_at = utcnow()
        sesje = (
            await session.execute(delete(PortalSession).where(PortalSession.user_id == konto.id))
        ).rowcount
        await session.execute(delete(PortalPasswordReset).where(PortalPasswordReset.user_id == konto.id))
        rodziny = await uniewaznij_konto(session, konto.id, "blokada")
        _wpis(
            session, konto.id, CZYNNOSC_BLOKADA, {"powod": powod, "sesje": sesje, "rodziny_tokenow": rodziny}
        )
        dziennik_bezpieczenstwa.zapisz(session, konto.id, dziennik_bezpieczenstwa.KONTO_ZABLOKOWANE)
        _powiadom(session, konto, wiadomosci.KOD_KONTO_ZABLOKOWANE)
    return f"Konto zablokowane. Zakończone sesje przeglądarki: {sesje}, logowania aplikacji: {rodziny}."


async def odblokuj(database: Database, email: str, powod: str) -> str:
    async with database.session() as session:
        konto = await _konto(session, email)
        if konto.active:
            raise BladAdministracji("Konto nie jest zablokowane.")
        konto.active = True
        konto.updated_at = utcnow()
        _wpis(session, konto.id, CZYNNOSC_ODBLOKOWANIE, {"powod": powod})
        dziennik_bezpieczenstwa.zapisz(session, konto.id, dziennik_bezpieczenstwa.KONTO_ODBLOKOWANE)
        _powiadom(session, konto, wiadomosci.KOD_KONTO_ODBLOKOWANE)
    return "Konto odblokowane. Klient zaloguje się jak zwykle."


async def wylacz_drugi_skladnik(database: Database, email: str, powod: str) -> str:
    """Zdejmuje drugi składnik konta (aplikację uwierzytelniającą, kody zapasowe, klucze dostępu) klientowi,
    który stracił telefon i kody. Kończy też jego sesje i logowania aplikacji, bo ktoś mógł je przejąć."""
    async with database.session() as session:
        konto = await _konto(session, email)
        stan = await dwuetapowe.stan(session, konto.id)
        if not stan["totp_wlaczone"] and not stan["kluczy_dostepu"]:
            raise BladAdministracji("Konto nie ma drugiego składnika.")
        await dwuetapowe.usun_dane_konta(session, konto.id)
        sesje = (
            await session.execute(delete(PortalSession).where(PortalSession.user_id == konto.id))
        ).rowcount
        rodziny = await uniewaznij_konto(session, konto.id, "drugi_skladnik")
        _wpis(
            session,
            konto.id,
            CZYNNOSC_DRUGI_SKLADNIK,
            {"powod": powod, "klucze_dostepu": stan["kluczy_dostepu"], "totp": stan["totp_wlaczone"]},
        )
        dziennik_bezpieczenstwa.zapisz(
            session,
            konto.id,
            dziennik_bezpieczenstwa.MFA_WYLACZONE,
            szczegoly={"przez": "administrator"},
        )
    return (
        "Drugi składnik wyłączony. Zakończone sesje przeglądarki: "
        f"{sesje}, logowania aplikacji: {rodziny}. Klient zaloguje się hasłem i włączy go od nowa."
    )


async def nadaj_plan(database: Database, email: str, *, cofnij: bool, plan: str = PLAN_BEZ_LIMITU.kod) -> str:
    """Nadaje plan ręczny (``bez_limitu`` albo ``pro_goscinny``) albo (``cofnij``) przywraca plan bezpłatny.

    Plany ręczne nie mają subskrypcji Stripe ani płatności i nie wygasają (decyzje 36 i 57).
    """
    pozycja = PLANY_RECZNE.get(plan)
    if pozycja is None:
        raise BladAdministracji(f"Plan {plan} nie jest planem nadawanym ręcznie: {', '.join(PLANY_RECZNE)}.")
    async with database.session() as session:
        konto = await _konto(session, email)
        klucz = str(konto.id)
        subskrypcja = await session.scalar(
            select(Subskrypcja).where(Subskrypcja.uzytkownik == klucz).with_for_update()
        )
        if (
            subskrypcja is not None
            and subskrypcja.stripe_subscription_id
            and (subskrypcja.status in STATUSY_UPRAWNIAJACE)
        ):
            raise BladAdministracji(
                "Konto ma subskrypcję Stripe. Najpierw zrezygnuj z niej w rozliczeniach, potem zmień plan."
            )
        if subskrypcja is None:
            subskrypcja = Subskrypcja(uzytkownik=klucz, plan_kod=PLAN_DOMYSLNY, status=STATUS_BRAK)
            session.add(subskrypcja)
        if cofnij:
            if subskrypcja.plan_kod != pozycja.kod:
                raise BladAdministracji(f"Konto nie ma planu {pozycja.kod}.")
            subskrypcja.plan_kod, subskrypcja.status = PLAN_DOMYSLNY, STATUS_BRAK
        else:
            subskrypcja.plan_kod, subskrypcja.status, subskrypcja.okres = (
                pozycja.kod,
                STATUS_AKTYWNA,
                "",
            )
            # Plan ręczny nie kończy się z powodu braku opłaty: odliczanie zachowania danych go nie dotyczy.
            subskrypcja.wygasla_at = subskrypcja.dane_usuniete_at = None
        subskrypcja.updated_at = utcnow()
        _wpis(session, konto.id, CZYNNOSC_PLAN, {"plan": subskrypcja.plan_kod})
        konto_id = konto.id
    if cofnij:
        return (
            f"Plan {PLAN_DOMYSLNY} przywrócony. Saldo kredytów zostaje bez zmian — jeśli ma zniknąć, "
            "skoryguj je osobno."
        )
    saldo = await plany_reczne.przydziel(database, konto_id, pozycja)
    return f"Plan {pozycja.kod} nadany; saldo kredytów: {saldo}."


async def pokaz(database: Database, email: str) -> str:
    """Stan konta dla administratora: dane, plan, powiązania ze Stripe, urządzenia i ostatnie czynności."""
    async with database.session() as session:
        konto = await _konto(session, email)
        subskrypcja = await session.scalar(select(Subskrypcja).where(Subskrypcja.uzytkownik == str(konto.id)))
        czynnosci = (
            await session.scalars(
                select(CzynnoscAdministratora)
                .where(CzynnoscAdministratora.konto_id == konto.id)
                .order_by(CzynnoscAdministratora.created_at.desc())
                .limit(OSTATNIE_CZYNNOSCI)
            )
        ).all()
        sesje = int(
            await session.scalar(
                select(func.count()).select_from(PortalSession).where(PortalSession.user_id == konto.id)
            )
            or 0
        )
        wszystkie_urzadzenia = int(
            await session.scalar(
                select(func.count()).select_from(OidcUrzadzenie).where(OidcUrzadzenie.owner_id == konto.id)
            )
            or 0
        )
        drugi = await dwuetapowe.stan(session, konto.id)
    limity = await limity_uzytkownika(database, str(konto.id))
    zalogowane = len(await urzadzenia_konta(database, konto.id))
    saldo = await kredyty.stan(database, konto.id)
    tak_nie = {True: "tak", False: "nie"}
    logowanie = f"{konto.last_login_at:%Y-%m-%d %H:%M}" if konto.last_login_at else "brak"
    stan_subskrypcji = subskrypcja.status if subskrypcja else STATUS_BRAK
    wiersze = [
        f"Konto: {konto.id}",
        f"Adres: {konto.email} ({'potwierdzony' if konto.email_confirmed_at else 'niepotwierdzony'})",
        f"Nazwa: {konto.name or '-'}; firma: {konto.company or '-'}; NIP: {konto.nip or '-'}",
        f"Aktywne: {tak_nie[konto.active]}",
        f"Drugi składnik: aplikacja {tak_nie[bool(drugi['totp_wlaczone'])]}, "
        f"klucze dostępu {drugi['kluczy_dostepu']}",
        f"Założone: {konto.created_at:%Y-%m-%d %H:%M}; ostatnie logowanie: {logowanie}",
        f"Plan: {limity.nazwa_planu} ({limity.plan}); stan subskrypcji: {stan_subskrypcji}",
        f"Stripe: klient {tak_nie[bool(subskrypcja and subskrypcja.stripe_customer_id)]}, "
        f"subskrypcja {tak_nie[bool(subskrypcja and subskrypcja.stripe_subscription_id)]}",
        f"Kredyty: saldo {saldo.saldo}, przydzielone {saldo.przydzielone}, zużyte {saldo.zuzyte}",
        f"Sesje przeglądarki: {sesje}; aplikacje zalogowane: {zalogowane} "
        f"(wszystkich wpisów: {wszystkie_urzadzenia})",
    ]
    wiersze += [
        f"Czynność: {c.created_at:%Y-%m-%d %H:%M} {c.czynnosc} ({c.wykonawca}) {c.szczegoly}"
        for c in czynnosci
    ]
    return "\n".join(wiersze)
