"""Grupa konta: skład grupy, zaproszenia, przekazanie roli założyciela.

* ``GET  /api/konto/grupa``                 — moja grupa: skład, miejsca, zaproszenia, moja rola;
* ``POST /api/konto/grupa``                 — założenie grupy (tylko na planie grupowym);
* ``POST /api/konto/grupa/zaproszenia``     — zaproszenie adresu e-mail (zwraca odsyłacz);
* ``POST /api/konto/grupa/podglad``         — podgląd zaproszenia dla konta, na którego adres je wystawiono;
* ``POST /api/konto/grupa/przyjmij``        — przyjęcie zaproszenia tokenem z odsyłacza;
* ``DELETE /api/konto/grupa/czlonkowie/{id}`` — usunięcie członka albo własne wyjście;
* ``POST /api/konto/grupa/zalozyciel``      — przekazanie roli założyciela;
* ``DELETE /api/konto/grupa``               — rozwiązanie grupy.

Wszystko pod sesją konta i nagłówkiem aplikacji, jak reszta punktów zmieniających stan.
Rachunek trzyma się jednej zasady: praca członka schodzi z puli założyciela
(`platnosci.grupy.konto_rozliczeniowe`). Zaproszony dostaje odsyłacz od założyciela, który
widzi go w odpowiedzi na zaproszenie.
"""

from __future__ import annotations

import uuid
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Request, status
from pydantic import BaseModel, Field

from nexus_home.db import Database
from nexus_home.konta import wymagaj_konta
from nexus_home.models.grupy import Grupa
from nexus_home.models.konta import PortalUser
from nexus_home.platnosci import grupy as uslugi

router = APIRouter(prefix="/api/konto/grupa", tags=["grupa"])


class ZalozenieBody(BaseModel):
    nazwa: str = Field("", max_length=120)


class ZaproszenieBody(BaseModel):
    email: str = Field(min_length=3, max_length=320)


class PrzyjecieBody(BaseModel):
    token: str = Field(min_length=10, max_length=200)


class ZalozycielBody(BaseModel):
    uzytkownik_id: uuid.UUID


def _baza(request: Request) -> Database:
    return request.app.state.database


async def _moja_grupa(database: Database, konto: PortalUser) -> Grupa:
    grupa = await uslugi.grupa_uzytkownika(database, konto.id)
    if grupa is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Nie należysz do żadnej grupy.")
    return grupa


def _odmowa(blad: uslugi.BladGrupy) -> HTTPException:
    """Powód odmowy idzie do użytkownika bez zmian — mówi, co zrobić dalej."""
    return HTTPException(status.HTTP_400_BAD_REQUEST, str(blad))


async def _opis(database: Database, grupa: Grupa, ja: uuid.UUID) -> dict[str, Any]:
    skl = await uslugi.czlonkowie(database, grupa.id)
    zaproszenia = await uslugi.zaproszenia_oczekujace(database, grupa.id)
    return {
        "id": str(grupa.id),
        "nazwa": grupa.nazwa,
        "jestem_zalozycielem": grupa.zalozyciel_id == ja,
        "miejsca": await uslugi.miejsca_grupy(database, grupa.zalozyciel_id),
        "czlonkowie": [
            {
                "uzytkownik_id": str(pozycja.uzytkownik_id),
                "email": pozycja.email,
                "nazwa": pozycja.nazwa,
                "rola": pozycja.rola,
                "to_ja": pozycja.uzytkownik_id == ja,
            }
            for pozycja in skl
        ],
        "zaproszenia": [
            {"email": pozycja.email, "wygasa": pozycja.wygasa_at.isoformat()}
            for pozycja in zaproszenia
        ],
    }


@router.get("")
async def moja_grupa(request: Request, konto: PortalUser = Depends(wymagaj_konta)) -> dict[str, Any]:
    """Grupa, do której należy konto — albo pusta odpowiedź, gdy do żadnej nie należy."""
    database = _baza(request)
    grupa = await uslugi.grupa_uzytkownika(database, konto.id)
    if grupa is None:
        return {"grupa": None, "miejsca": uslugi.miejsca_planu(uslugi.PLAN_GRUPY)}
    return {"grupa": await _opis(database, grupa, konto.id)}


@router.post("", status_code=status.HTTP_201_CREATED)
async def zaloz_grupe(
    payload: ZalozenieBody, request: Request, konto: PortalUser = Depends(wymagaj_konta)
) -> dict[str, Any]:
    database = _baza(request)
    try:
        grupa = await uslugi.zaloz(database, konto.id, payload.nazwa)
    except uslugi.BladGrupy as blad:
        raise _odmowa(blad) from blad
    return {"grupa": await _opis(database, grupa, konto.id)}


@router.post("/zaproszenia", status_code=status.HTTP_201_CREATED)
async def zapros_do_grupy(
    payload: ZaproszenieBody, request: Request, konto: PortalUser = Depends(wymagaj_konta)
) -> dict[str, Any]:
    """Tworzy zaproszenie i zwraca odsyłacz, który zapraszający przekazuje zaproszonemu."""
    database = _baza(request)
    grupa = await _moja_grupa(database, konto)
    try:
        token = await uslugi.zapros(database, grupa, konto.id, payload.email)
    except uslugi.BladGrupy as blad:
        raise _odmowa(blad) from blad
    return {
        "odsylacz": uslugi.odsylacz_zaproszenia(token, request.app.state.settings.public_url),
        "grupa": await _opis(database, grupa, konto.id),
    }


@router.post("/podglad")
async def podglad_zaproszenia(
    payload: PrzyjecieBody, request: Request, konto: PortalUser = Depends(wymagaj_konta)
) -> dict[str, Any]:
    """Co zaproszony zobaczy na karcie zaproszenia, zanim je przyjmie.

    Token idzie w treści żądania, jak przy przyjęciu, a nie w adresie — nie trafia do
    dziennika dostępu. Odmowa ma te same powody co przyjęcie i nie zawiera danych grupy.
    """
    try:
        podglad = await uslugi.podglad_zaproszenia(_baza(request), payload.token, konto.id)
    except uslugi.BladGrupy as blad:
        raise _odmowa(blad) from blad
    return {
        "zaproszenie": {
            "grupa": podglad.grupa,
            "zalozyciel": podglad.zalozyciel,
            "zalozyciel_email": podglad.zalozyciel_email,
            "email": podglad.email,
            "wygasa": podglad.wygasa_at.isoformat(),
        }
    }


@router.post("/przyjmij")
async def przyjmij_zaproszenie(
    payload: PrzyjecieBody, request: Request, konto: PortalUser = Depends(wymagaj_konta)
) -> dict[str, Any]:
    database = _baza(request)
    try:
        grupa = await uslugi.przyjmij(database, payload.token, konto.id)
    except uslugi.BladGrupy as blad:
        raise _odmowa(blad) from blad
    return {"grupa": await _opis(database, grupa, konto.id)}


@router.delete("/czlonkowie/{uzytkownik_id}")
async def usun_z_grupy(
    uzytkownik_id: uuid.UUID, request: Request, konto: PortalUser = Depends(wymagaj_konta)
) -> dict[str, Any]:
    database = _baza(request)
    grupa = await _moja_grupa(database, konto)
    try:
        await uslugi.usun_czlonka(database, grupa, konto.id, uzytkownik_id)
    except uslugi.BladGrupy as blad:
        raise _odmowa(blad) from blad
    if uzytkownik_id == konto.id:
        return {"grupa": None}
    return {"grupa": await _opis(database, grupa, konto.id)}


@router.post("/zalozyciel")
async def przekaz_role(
    payload: ZalozycielBody, request: Request, konto: PortalUser = Depends(wymagaj_konta)
) -> dict[str, Any]:
    database = _baza(request)
    grupa = await _moja_grupa(database, konto)
    try:
        await uslugi.przekaz_zalozyciela(database, grupa, konto.id, payload.uzytkownik_id)
    except uslugi.BladGrupy as blad:
        raise _odmowa(blad) from blad
    odswiezona = await uslugi.grupa_uzytkownika(database, konto.id)
    return {"grupa": await _opis(database, odswiezona, konto.id) if odswiezona else None}


@router.delete("")
async def rozwiaz_grupe(request: Request, konto: PortalUser = Depends(wymagaj_konta)) -> dict[str, Any]:
    database = _baza(request)
    grupa = await _moja_grupa(database, konto)
    try:
        await uslugi.rozwiaz(database, grupa, konto.id)
    except uslugi.BladGrupy as blad:
        raise _odmowa(blad) from blad
    return {"grupa": None}
