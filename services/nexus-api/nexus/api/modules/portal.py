# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/api/modules/portal.py
# Responsibility:   Implements portal.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Portal produktowy: treści (blog, baza wiedzy, dokumentacja, strony), formularz kontaktu i kanały SEO.

Część publiczna (lista i szczegóły opublikowanych treści, wyszukiwanie, Atom, mapa witryny,
``robots.txt``) działa bez logowania. Redagowanie treści wymaga sesji administratora
(``nexus.api.auth.require_admin``). Konta klientów prowadzi Nexus Home.
Ścieżki stron i model danych: ``docs/architecture/nexus/portal/README.md``.
"""

from __future__ import annotations

import logging
import uuid
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response, status
from pydantic import BaseModel, Field
from sqlalchemy import select

from nexus.api.auth import client_ip, require_admin, sprawdz_naglowek, token_hash, token_sesji
from nexus.config import Settings
from nexus.counter_attempts import LicznikProb
from nexus.db import ADMIN_OWNER, Database, UserSession, utcnow
from nexus.models.portal import RODZAJE, PortalContent, PortalMessage
from nexus.portal import content as tresc
from nexus.portal import kanaly, prerender, zgloszenia
from nexus.portal import mail_portal as poczta_portalu
from nexus.portal import repository as repozytorium
from nexus.portal.repository import BrakTresci, DaneTresci
from nexus.portal.settings import PortalSettings, portal_settings

logger = logging.getLogger(__name__)

MAX_TRESC = 400_000
CACHE_PUBLICZNY = "public, max-age=300"

publiczny = APIRouter(prefix="/api/portal", tags=["portal"])
kanal = APIRouter(tags=["portal"])
admin = APIRouter(prefix="/api/portal/admin", tags=["portal"], dependencies=[Depends(require_admin)])


class Seo(BaseModel):
    """Metadane SEO pozycji treści."""

    meta_title: str = Field("", max_length=200)
    meta_description: str = Field("", max_length=320)
    og_image: str = Field("", max_length=500)
    canonical: str = Field("", max_length=500)
    noindex: bool = False


class NowaTresc(BaseModel):
    """Dane nowej pozycji treści."""

    kind: str
    slug: str = Field("", max_length=160)
    title: str = Field(min_length=1, max_length=200)
    excerpt: str = Field("", max_length=400)
    body: str = Field("", max_length=MAX_TRESC)
    author: str = Field("", max_length=120)
    tags: list[str] = Field(default_factory=list)
    status: str = "szkic"
    seo: Seo = Field(default_factory=Seo)
    position: int = Field(0, ge=0, le=10_000)


class ZmianaTresci(BaseModel):
    """Zmiana pozycji treści – przesyłane są wyłącznie pola do zmiany."""

    kind: str | None = None
    slug: str | None = Field(None, max_length=160)
    title: str | None = Field(None, min_length=1, max_length=200)
    excerpt: str | None = Field(None, max_length=400)
    body: str | None = Field(None, max_length=MAX_TRESC)
    author: str | None = Field(None, max_length=120)
    tags: list[str] | None = None
    status: str | None = None
    seo: Seo | None = None
    position: int | None = Field(None, ge=0, le=10_000)


class Publikacja(BaseModel):
    """Zmiana statusu publikacji."""

    status: str


class Kontakt(BaseModel):
    """Wiadomość z formularza kontaktowego."""

    name: str = Field(min_length=2, max_length=120)
    email: str = Field(max_length=320)
    subject: str = Field("", max_length=200)
    message: str = Field(min_length=10, max_length=5000)
    # Pole-pułapka: ukryte w formularzu, więc wypełnia je tylko automat (zgłoszenie jest pomijane).
    strona: str = Field("", max_length=200)


class ObslugaZgloszenia(BaseModel):
    """Znacznik „odpowiedziano” i kategoria zgłoszenia nadawane w panelu administratora."""

    odpowiedziano: bool | None = None
    kategoria: str | None = Field(None, max_length=40)


def _ustawienia(request: Request) -> tuple[Settings, PortalSettings]:
    settings: Settings = request.app.state.settings
    return settings, portal_settings(settings)


def _baza(request: Request) -> Database:
    return request.app.state.database


def _limit(request: Request, nazwa: str, proby: int) -> LicznikProb:
    """Licznik nieudanych prób dla operacji ``nazwa``, wspólny dla replik (Valkey).

    Obiekt pamięta liczbę prób, z którą powstał: po zmianie zmiennej środowiskowej powstaje nowy,
    zgodnie z umową ``nexus.portal.settings``. Zliczenia leżą w Valkey, więc przeżywają restart.
    """
    liczniki: dict[str, tuple[int, LicznikProb]] | None = getattr(request.app.state, "portal_throttles", None)
    if liczniki is None:
        liczniki = {}
        request.app.state.portal_throttles = liczniki
    wpis = liczniki.get(nazwa)
    if wpis is None or wpis[0] != proby:
        wpis = (proby, LicznikProb(request.app.state.settings.redis_url, nazwa, proby))
        liczniki[nazwa] = wpis
    return wpis[1]


async def _sprawdz_limit(licznik: LicznikProb, adres: str) -> None:
    if await licznik.zablokowany(adres):
        raise HTTPException(
            status.HTTP_429_TOO_MANY_REQUESTS, "Zbyt wiele prób z tego adresu. Spróbuj za 15 minut."
        )


def _blad(error: Exception) -> HTTPException:
    return HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, str(error))


def _identyfikator(wartosc: str) -> uuid.UUID:
    """Identyfikator pozycji z adresu; zły format daje 404, nie błąd walidacji."""
    try:
        return uuid.UUID(wartosc)
    except ValueError as error:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Nie znaleziono pozycji.") from error


def _adres_zewnetrzny(wartosc: str) -> str:
    """Adres SEO: tylko ścieżka tej witryny albo pełny adres http(s)."""
    oczyszczony = wartosc.strip()
    if not oczyszczony:
        return ""
    if oczyszczony.startswith("/") and not oczyszczony.startswith("//"):
        return oczyszczony
    if oczyszczony.startswith(("http://", "https://")):
        return oczyszczony
    raise _blad(ValueError("Adres w metadanych SEO musi być ścieżką lub adresem http(s)."))


def _seo(wartosc: Seo) -> dict[str, Any]:
    return {
        "meta_title": wartosc.meta_title.strip(),
        "meta_description": wartosc.meta_description.strip(),
        "og_image": _adres_zewnetrzny(wartosc.og_image),
        "canonical": _adres_zewnetrzny(wartosc.canonical),
        "noindex": wartosc.noindex,
    }


def _dane(record: PortalContent | None, payload: NowaTresc | ZmianaTresci) -> DaneTresci:
    """Komplet pól pozycji: wartości z żądania uzupełnione stanem zapisanym w bazie."""

    def pole(nazwa: str, domyslna: Any) -> Any:
        wartosc = getattr(payload, nazwa, None)
        return domyslna if wartosc is None else wartosc

    rodzaj = tresc.sprawdz_rodzaj(pole("kind", record.kind if record else "blog"))
    tytul = str(pole("title", record.title if record else "")).strip()
    if not tytul:
        raise _blad(ValueError("Tytuł jest wymagany."))
    podany_slug = str(pole("slug", record.slug if record else "")).strip()
    tresc_wpisu = str(pole("body", record.body if record else ""))
    # Zajawka wyliczona automatycznie podąża za treścią; zajawka wpisana przez redaktora zostaje.
    poprzednia = record.excerpt if record else ""
    if record is not None and payload.excerpt is None and poprzednia == tresc.zajawka("", record.body):
        poprzednia = ""
    seo = payload.seo
    return DaneTresci(
        kind=rodzaj,
        slug=tresc.sprawdz_slug(podany_slug or tytul),
        title=tytul,
        excerpt=str(pole("excerpt", poprzednia)),
        body=tresc_wpisu,
        author=str(pole("author", record.author if record else "")).strip(),
        tags=tresc.znaczniki(pole("tags", list(record.tags or []) if record else [])),
        status=tresc.sprawdz_status(pole("status", record.status if record else "szkic")),
        seo=_seo(seo) if seo is not None else dict(record.seo or {}) if record else {},
        position=int(pole("position", record.position if record else 0)),
    )


# --- część publiczna ------------------------------------------------------------------------------


@publiczny.get("/contents")
async def lista_tresci(
    request: Request,
    typ: str = Query("", max_length=20),
    tag: str = Query("", max_length=40),
    q: str = Query("", max_length=200),
    strona: int = Query(1, ge=1, le=1000),
    na_stronie: int = Query(10, ge=1, le=repozytorium.MAX_NA_STRONIE),
) -> dict[str, Any]:
    """Opublikowane treści wybranego rodzaju (blog, wiedza, dokumentacja, strona)."""
    if typ and typ not in RODZAJE:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Nieznany rodzaj treści.")
    async with _baza(request).session() as session:
        return await repozytorium.lista(
            session, kind=typ or None, tag=tag, zapytanie=q, strona=strona, na_stronie=na_stronie
        )


@publiczny.get("/tags")
async def znaczniki_tresci(request: Request, typ: str = Query("", max_length=20)) -> list[dict[str, Any]]:
    """Znaczniki opublikowanych treści wraz z liczbą pozycji (od najczęstszego)."""
    async with _baza(request).session() as session:
        pozycje = await repozytorium.opublikowane_do_kanalu(session, kind=typ or None, limit=500)
    liczniki: dict[str, int] = {}
    for record in pozycje:
        for znacznik in record.tags or []:
            liczniki[znacznik] = liczniki.get(znacznik, 0) + 1
    uporzadkowane = sorted(liczniki.items(), key=lambda pozycja: (-pozycja[1], pozycja[0]))
    return [{"tag": nazwa, "count": ile} for nazwa, ile in uporzadkowane]


@publiczny.get("/search")
async def szukaj(
    request: Request,
    q: str = Query("", max_length=200),
    typ: str = Query("", max_length=20),
    limit: int = Query(20, ge=1, le=repozytorium.MAX_NA_STRONIE),
) -> dict[str, Any]:
    """Wyszukiwanie pełnotekstowe w opublikowanych treściach portalu."""
    rodzaje = [typ] if typ in RODZAJE else None
    async with _baza(request).session() as session:
        wyniki = await repozytorium.szukaj(session, q, rodzaje=rodzaje, limit=limit)
    return {"query": q, "items": wyniki, "total": len(wyniki)}


@publiczny.get("/contents/{rodzaj}/{slug}")
async def szczegoly_tresci(rodzaj: str, slug: str, request: Request) -> dict[str, Any]:
    """Opublikowana pozycja treści wraz z metadanymi SEO."""
    if rodzaj not in RODZAJE:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Nieznany rodzaj treści.")
    async with _baza(request).session() as session:
        try:
            record = await repozytorium.pobierz(session, rodzaj, tresc.slug(slug))
        except BrakTresci as error:
            raise HTTPException(status.HTTP_404_NOT_FOUND, str(error)) from error
        sasiednie = await repozytorium.lista(session, kind=rodzaj, na_stronie=5)
    powiazane = [pozycja for pozycja in sasiednie["items"] if pozycja["slug"] != record.slug][:4]
    return {**repozytorium.pelna(record), "related": powiazane}


@publiczny.post("/contact", status_code=status.HTTP_201_CREATED)
async def wyslij_kontakt(payload: Kontakt, request: Request) -> dict[str, bool]:
    """Przyjmuje wiadomość z formularza kontaktowego (zapis w bazie, odczyt w panelu)."""
    sprawdz_naglowek(request)
    _, portal = _ustawienia(request)
    licznik = _limit(request, "kontakt", portal.contact_attempts)
    adres_ip = client_ip(request)
    await _sprawdz_limit(licznik, adres_ip)
    if payload.strona.strip():
        # Automat dostaje tę samą odpowiedź co człowiek — bez zapisu i bez poczty, żeby nie
        # dowiedział się, po czym go rozpoznano. Próba liczy się do limitu adresu.
        await licznik.porazka(adres_ip)
        logger.info("Formularz kontaktowy: wypełnione pole-pułapka — zgłoszenie pominięte.")
        return {"ok": True}
    try:
        adres = tresc.sprawdz_adres_poczty(payload.email)
    except tresc.BladTresci as error:
        raise _blad(error) from error
    zgloszenie = PortalMessage(
        name=payload.name.strip(),
        email=adres,
        subject=payload.subject.strip(),
        body=payload.message.strip(),
    )
    async with _baza(request).session() as session:
        session.add(zgloszenie)
    # Formularz jest publiczny – limit liczy wszystkie zgłoszenia z jednego adresu.
    await licznik.porazka(adres_ip)
    # Powiadomienie zespołu i potwierdzenie dla nadawcy; zgłoszenie jest już zapisane, więc
    # kłopot z kolejką poczty nie odbiera nadawcy odpowiedzi „przyjęte”.
    try:
        await zgloszenia.po_zgloszeniu(request.app.state.settings, _baza(request), zgloszenie)
    except Exception:  # noqa: BLE001
        logger.exception("Wiadomości po zgłoszeniu %s nie trafiły do kolejki.", zgloszenie.id)
    return {"ok": True}


@kanal.api_route("/portal/atom.xml", methods=["GET", "HEAD"], include_in_schema=False)
async def kanal_atom(request: Request) -> Response:
    """Kanał Atom 1.0 z wpisami bloga."""
    _, portal = _ustawienia(request)
    async with _baza(request).session() as session:
        pozycje = await repozytorium.opublikowane_do_kanalu(session, kind="blog", limit=50)
    return Response(
        kanaly.atom(portal.base_url, pozycje),
        media_type="application/atom+xml; charset=utf-8",
        headers={"Cache-Control": CACHE_PUBLICZNY},
    )


@kanal.api_route("/portal/rss.xml", methods=["GET", "HEAD"], include_in_schema=False)
async def kanal_rss(request: Request) -> Response:
    """Zgodny adres kanału (ta sama treść Atom co ``/portal/atom.xml``)."""
    return await kanal_atom(request)


@kanal.api_route("/sitemap.xml", methods=["GET", "HEAD"], include_in_schema=False)
async def mapa_witryny(request: Request) -> Response:
    """Mapa witryny ze stałymi stronami portalu i opublikowanymi treściami."""
    _, portal = _ustawienia(request)
    async with _baza(request).session() as session:
        pozycje = await repozytorium.opublikowane_do_kanalu(session, limit=2000)
    return Response(
        kanaly.sitemap(portal.base_url, pozycje),
        media_type="application/xml; charset=utf-8",
        headers={"Cache-Control": CACHE_PUBLICZNY},
    )


@kanal.api_route("/llms.txt", methods=["GET", "HEAD"], include_in_schema=False)
async def llms(request: Request) -> Response:
    """Opis produktu i spis stron dla asystentów AI (llmstxt.org)."""
    _, portal = _ustawienia(request)
    async with _baza(request).session() as session:
        pozycje = await repozytorium.opublikowane_do_kanalu(session, limit=2000)
    return Response(
        kanaly.llms(portal.base_url, pozycje),
        media_type="text/markdown; charset=utf-8",
        headers={"Cache-Control": CACHE_PUBLICZNY},
    )


@kanal.api_route("/robots.txt", methods=["GET", "HEAD"], include_in_schema=False)
async def robots(request: Request) -> Response:
    """Reguły dla robotów wyszukiwarek."""
    _, portal = _ustawienia(request)
    return Response(
        kanaly.robots(portal.base_url, mapa=not kanaly.host_aplikacji(request.headers.get("host", ""))),
        media_type="text/plain; charset=utf-8",
        headers={"Cache-Control": CACHE_PUBLICZNY},
    )


# --- panel administratora -------------------------------------------------------------------------


@admin.get("/contents")
async def admin_lista(
    request: Request,
    typ: str = Query("", max_length=20),
    status_tresci: str = Query("", max_length=20, alias="status"),
    q: str = Query("", max_length=200),
    strona: int = Query(1, ge=1, le=1000),
    na_stronie: int = Query(20, ge=1, le=repozytorium.MAX_NA_STRONIE),
) -> dict[str, Any]:
    """Treści widziane przez redaktora – razem ze szkicami."""
    async with _baza(request).session() as session:
        wynik = await repozytorium.lista(
            session,
            kind=typ or None,
            tylko_opublikowane=False,
            zapytanie=q,
            strona=strona,
            na_stronie=na_stronie,
            # Filtr w zapytaniu, nie po stronicowaniu: inaczej strona i liczba pozycji kłamały.
            status=status_tresci,
        )
    return wynik


def _prerender_po_zapisie(
    request: Request, wpis: dict[str, Any], *, zmiana_widocznosci: bool = False
) -> None:
    """Odświeża w tle (po zatwierdzeniu zmiany w bazie) prerender pozycji i list jej rodzaju.

    Zmiana szkicu nie dotyka stron publicznych; publikacja, wycofanie i usunięcie
    (``zmiana_widocznosci``) zmieniają też listy, na których pozycja jest albo była widoczna.
    """
    opublikowana = wpis.get("status") == "opublikowany"
    if not opublikowana and not zmiana_widocznosci:
        return
    adresy = prerender.adresy_po_zmianie(str(wpis["kind"]), str(wpis["slug"]), opublikowana=opublikowana)
    prerender.zaplanuj(
        request.app.state.settings, prerender.baza_instancji(request.scope.get("server")), adresy
    )


@admin.post("/contents", status_code=status.HTTP_201_CREATED)
async def admin_utworz(payload: NowaTresc, request: Request) -> dict[str, Any]:
    """Zakłada pozycję treści (domyślnie jako szkic)."""
    async with _baza(request).session() as session:
        try:
            record = await repozytorium.utworz(session, _dane(None, payload))
        except tresc.BladTresci as error:
            raise _blad(error) from error
        wpis = repozytorium.pelna(record)
    _prerender_po_zapisie(request, wpis)
    return wpis


@admin.get("/contents/{identyfikator}")
async def admin_szczegoly(identyfikator: str, request: Request) -> dict[str, Any]:
    """Pozycja treści do edycji (również szkic)."""
    async with _baza(request).session() as session:
        try:
            record = await repozytorium.pobierz_po_id(session, _identyfikator(identyfikator))
        except BrakTresci as error:
            raise HTTPException(status.HTTP_404_NOT_FOUND, str(error)) from error
        return repozytorium.pelna(record)


@admin.patch("/contents/{identyfikator}")
async def admin_zmien(identyfikator: str, payload: ZmianaTresci, request: Request) -> dict[str, Any]:
    """Zapisuje zmiany pozycji treści."""
    async with _baza(request).session() as session:
        try:
            record = await repozytorium.pobierz_po_id(session, _identyfikator(identyfikator))
            record = await repozytorium.zmien(session, record, _dane(record, payload))
        except BrakTresci as error:
            raise HTTPException(status.HTTP_404_NOT_FOUND, str(error)) from error
        except tresc.BladTresci as error:
            raise _blad(error) from error
        wpis = repozytorium.pelna(record)
    _prerender_po_zapisie(request, wpis)
    return wpis


@admin.post("/contents/{identyfikator}/publication")
async def admin_publikacja(identyfikator: str, payload: Publikacja, request: Request) -> dict[str, Any]:
    """Publikuje pozycję albo wycofuje ją do szkicu."""
    async with _baza(request).session() as session:
        try:
            record = await repozytorium.pobierz_po_id(session, _identyfikator(identyfikator))
            record = await repozytorium.ustaw_status(session, record, tresc.sprawdz_status(payload.status))
        except BrakTresci as error:
            raise HTTPException(status.HTTP_404_NOT_FOUND, str(error)) from error
        except tresc.BladTresci as error:
            raise _blad(error) from error
        wpis = repozytorium.pelna(record)
    _prerender_po_zapisie(request, wpis, zmiana_widocznosci=True)
    return wpis


@admin.delete("/contents/{identyfikator}")
async def admin_usun(identyfikator: str, request: Request) -> dict[str, bool]:
    """Usuwa pozycję treści."""
    async with _baza(request).session() as session:
        try:
            record = await repozytorium.pobierz_po_id(session, _identyfikator(identyfikator))
            usuwana = {"kind": record.kind, "slug": record.slug, "status": record.status}
            await repozytorium.usun(session, record.id)
        except BrakTresci as error:
            raise HTTPException(status.HTTP_404_NOT_FOUND, str(error)) from error
    if usuwana["status"] == "opublikowany":
        _prerender_po_zapisie(request, usuwana | {"status": "usunięty"}, zmiana_widocznosci=True)
    return {"ok": True}


@admin.get("/messages")
async def admin_wiadomosci(request: Request, limit: int = Query(50, ge=1, le=200)) -> list[dict[str, Any]]:
    """Wiadomości z formularza kontaktowego (od najnowszej)."""
    async with _baza(request).session() as session:
        rekordy = (
            await session.scalars(
                select(PortalMessage).order_by(PortalMessage.created_at.desc()).limit(limit)
            )
        ).all()
    return [
        {
            "id": str(record.id),
            "name": record.name,
            "email": record.email,
            "subject": record.subject,
            "body": record.body,
            "handled": record.handled,
            "created_at": record.created_at.isoformat(),
            "odpowiedziano_at": record.odpowiedziano_at.isoformat() if record.odpowiedziano_at else None,
            "kategoria": record.kategoria,
        }
        for record in rekordy
    ]


@admin.patch("/messages/{identyfikator}")
async def admin_obsluz_wiadomosc(
    identyfikator: uuid.UUID, payload: ObslugaZgloszenia, request: Request
) -> dict[str, Any]:
    """Znacznik „odpowiedziano” (data ustawiana przez serwer) i kategoria zgłoszenia."""
    if payload.kategoria is not None and payload.kategoria not in ("", *zgloszenia.KATEGORIE):
        raise HTTPException(
            status.HTTP_422_UNPROCESSABLE_CONTENT,
            f"Nieznana kategoria. Dozwolone: {', '.join(zgloszenia.KATEGORIE)}.",
        )
    async with _baza(request).session() as session:
        record = await session.get(PortalMessage, identyfikator)
        if record is None:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "Nie ma takiego zgłoszenia.")
        if payload.odpowiedziano is not None:
            record.handled = payload.odpowiedziano
            if not payload.odpowiedziano:
                record.odpowiedziano_at = None
            elif record.odpowiedziano_at is None:
                record.odpowiedziano_at = utcnow()
        if payload.kategoria is not None:
            record.kategoria = payload.kategoria
        return {
            "id": str(record.id),
            "handled": record.handled,
            "odpowiedziano_at": record.odpowiedziano_at.isoformat() if record.odpowiedziano_at else None,
            "kategoria": record.kategoria,
        }


@publiczny.get("/state")
async def stan_portalu(request: Request) -> dict[str, Any]:
    """Stan portalu dla interfejsu: poczta i sesja administratora.

    Pole ``poczta_dziala`` mówi, czy wiadomości portalu naprawdę wychodzą. Bez tego
    interfejs obiecywał wiadomość, która nigdy nie przyszła: ekran mówił „wysłaliśmy
    odsyłacz, sprawdź skrzynkę”, a wiadomość trafiała do dziennika aplikacji. Najgorzej
    przy odzyskiwaniu hasła — tam człowiek czeka na coś, co nie nadejdzie, i nie ma jak
    się dowiedzieć dlaczego.
    """
    ustawienia, portal = _ustawienia(request)
    administrator = False
    token = token_sesji(request)
    if token:
        async with _baza(request).session() as session:
            record = await session.get(UserSession, token_hash(token))
        # Konto klienta też ma ważną sesję aplikacji, a panelu redakcyjnego
        # nie dostają — stan musi pytać o właściciela instalacji, nie o samo zalogowanie.
        administrator = (
            record is not None and record.expires_at >= utcnow() and record.owner_id == ADMIN_OWNER
        )
    from nexus.portal.settings import NADAWCA_SMTP

    # Ta sama reguła co poczta_portalu.nadawca: konto systemowe z własnego pliku albo skrzynka
    # właściciela. Sama skrzynka właściciela (dawny warunek) dawała „nie działa” przy działającej
    # poczcie systemowej, a ekran „Odzyskaj hasło” odsyłał wtedy klienta do pomocy.
    poczta_dziala = portal.mail_sender == NADAWCA_SMTP and bool(
        poczta_portalu.konto_wysylki(ustawienia, portal)
    )
    return {"admin": administrator, "poczta_dziala": poczta_dziala}


router = APIRouter()
for czesc in (publiczny, kanal, admin):
    router.include_router(czesc)

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
