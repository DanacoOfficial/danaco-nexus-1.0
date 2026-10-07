"""Skrzynki w domenie Nexusa w module Poczta: ``/api/poczta/skrzynki``.

Każda trasa działa na koncie z sesji (``wlasciciel``); skrzynka innego konta odpowiada 404
tak samo jak nieistniejąca. Bez ustawień serwera poczty (``NEXUS_SKRZYNKI_*``) trasy mówią,
że skrzynek nie ma, i niczego nie zakładają. Logika leży w ``nexus.skrzynki.uslugi``.
"""

from __future__ import annotations

import uuid
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from pydantic import BaseModel, Field

from nexus.api.auth import require_session, wlasciciel
from nexus.db import Database
from nexus.skrzynki import uslugi
from nexus.skrzynki.klient import KlientSerweraPoczty, KlientStalwart
from nexus.skrzynki.konfiguracja import UstawieniaSkrzynek, ustawienia_skrzynek

router = APIRouter(prefix="/api/poczta/skrzynki", tags=["poczta"], dependencies=[Depends(require_session)])


def _ustawienia(request: Request) -> UstawieniaSkrzynek:
    return getattr(request.app.state, "ustawienia_skrzynek", None) or ustawienia_skrzynek()


def _klient(request: Request, ustawienia: UstawieniaSkrzynek) -> KlientSerweraPoczty:
    """Jeden klient na aplikację (pamięta ścieżkę API i identyfikator domeny)."""
    klient = getattr(request.app.state, "klient_serwera_poczty", None)
    if klient is None:
        klient = KlientStalwart(ustawienia)
        request.app.state.klient_serwera_poczty = klient
    return klient


def _baza(request: Request) -> Database:
    return request.app.state.database


def _odmowa(blad: uslugi.BladSkrzynki) -> HTTPException:
    return HTTPException(blad.status, str(blad))


class NowaSkrzynka(BaseModel):
    """Nazwa przed ``@`` (pełny adres z domeną Nexusa też przejdzie)."""

    nazwa: str = Field(min_length=1, max_length=320)


@router.get("")
async def stan(
    request: Request, odswiez: bool = False, owner: uuid.UUID = Depends(wlasciciel)
) -> dict[str, Any]:
    """Skrzynki konta i to, czy może założyć kolejną; ``odswiez`` mierzy zajętość na serwerze."""
    ustawienia = _ustawienia(request)
    if odswiez and ustawienia.wlaczone:
        await uslugi.odswiez_uzycie(_baza(request), _klient(request, ustawienia), owner)
    return await uslugi.stan_konta(request.app.state.settings, ustawienia, _baza(request), owner)


@router.get("/sprawdz")
async def sprawdz(
    request: Request, nazwa: str = Query(max_length=320), owner: uuid.UUID = Depends(wlasciciel)
) -> dict[str, Any]:
    """Czy nazwę da się wydać — dla podglądu adresu przy zakładaniu skrzynki."""
    ustawienia = _ustawienia(request)
    email, _ = await uslugi.dane_konta(_baza(request), owner)
    if not ustawienia.wlaczone or not ustawienia.otwarte_dla(owner, email):
        raise HTTPException(status.HTTP_403_FORBIDDEN, uslugi.KOMUNIKAT_ZAMKNIETE)
    return await uslugi.sprawdz_nazwe(ustawienia, _baza(request), nazwa)


@router.post("", status_code=status.HTTP_201_CREATED)
async def zaloz(
    payload: NowaSkrzynka, request: Request, owner: uuid.UUID = Depends(wlasciciel)
) -> dict[str, Any]:
    """Zakłada skrzynkę dla konta z opłaconym planem; od razu działa w module Poczta."""
    ustawienia = _ustawienia(request)
    try:
        skrzynka = await uslugi.zaloz(
            request.app.state.settings,
            ustawienia,
            _baza(request),
            _klient(request, ustawienia),
            owner,
            payload.nazwa,
        )
    except uslugi.BladSkrzynki as blad:
        raise _odmowa(blad) from blad
    return {"skrzynka": uslugi.opis(skrzynka, ustawienia)}


class NoweHaslo(BaseModel):
    """Etykieta hasła aplikacji, np. „Thunderbird w domu”, „Telefon”."""

    etykieta: str = Field(default="", max_length=100)


@router.post("/{identyfikator}/hasla", status_code=status.HTTP_201_CREATED)
async def nowe_haslo(
    identyfikator: uuid.UUID, payload: NoweHaslo, request: Request, owner: uuid.UUID = Depends(wlasciciel)
) -> dict[str, Any]:
    """Hasło aplikacji dla programu pocztowego — treść pokazywana jest tylko w tej odpowiedzi."""
    ustawienia = _ustawienia(request)
    try:
        rekord, haslo = await uslugi.utworz_haslo_aplikacji(
            request.app.state.settings,
            ustawienia,
            _baza(request),
            _klient(request, ustawienia),
            owner,
            identyfikator,
            payload.etykieta,
        )
        skrzynka = await uslugi.skrzynka_konta(_baza(request), identyfikator, owner)
    except uslugi.BladSkrzynki as blad:
        raise _odmowa(blad) from blad
    return {
        "haslo": uslugi.opis_hasla(rekord),
        "tajne": haslo,
        "login": skrzynka.adres,
        "serwer": {
            "host": ustawienia.serwer_poczty,
            "imap_port": ustawienia.imap_port,
            "smtp_port": ustawienia.smtp_port,
        },
    }


@router.delete("/{identyfikator}/hasla/{haslo_id}")
async def odwolaj_haslo(
    identyfikator: uuid.UUID, haslo_id: uuid.UUID, request: Request, owner: uuid.UUID = Depends(wlasciciel)
) -> dict[str, bool]:
    """Odwołuje hasło aplikacji skrzynki konta."""
    ustawienia = _ustawienia(request)
    try:
        await uslugi.odwolaj_haslo_aplikacji(
            request.app.state.settings,
            _baza(request),
            _klient(request, ustawienia),
            owner,
            identyfikator,
            haslo_id,
        )
    except uslugi.BladSkrzynki as blad:
        raise _odmowa(blad) from blad
    return {"ok": True}


class Potwierdzenie(BaseModel):
    """Pełny adres skrzynki przepisany przez użytkownika."""

    adres: str = Field(min_length=1, max_length=320)


@router.post("/{identyfikator}/usun")
async def usun(
    identyfikator: uuid.UUID, payload: Potwierdzenie, request: Request, owner: uuid.UUID = Depends(wlasciciel)
) -> dict[str, bool]:
    """Usuwa skrzynkę konta razem z treścią; adres nie wraca do puli."""
    ustawienia = _ustawienia(request)
    try:
        zakonczone = await uslugi.usun(
            request.app.state.settings,
            ustawienia,
            _baza(request),
            _klient(request, ustawienia),
            owner,
            identyfikator,
            payload.adres,
        )
    except uslugi.BladSkrzynki as blad:
        raise _odmowa(blad) from blad
    return {"ok": True, "zakonczone": zakonczone}


@router.post("/{identyfikator}/eksport", status_code=status.HTTP_202_ACCEPTED)
async def eksport(
    identyfikator: uuid.UUID, request: Request, owner: uuid.UUID = Depends(wlasciciel)
) -> dict[str, Any]:
    """Zleca eksport korespondencji do plików konta (archiwum ZIP z wiadomościami)."""
    ustawienia = _ustawienia(request)
    try:
        skrzynka = await uslugi.zlec_eksport(ustawienia, _baza(request), owner, identyfikator)
    except uslugi.BladSkrzynki as blad:
        raise _odmowa(blad) from blad
    return {"skrzynka": uslugi.opis(skrzynka, ustawienia)}
