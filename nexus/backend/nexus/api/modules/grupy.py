"""Moduł Grupa: skład grupy, zaproszenia, przekazanie roli założyciela.

Plan „Grupa” dawało się kupić, ale nie dawało się nikogo do grupy dodać — cennik obiecywał
mechanikę, której nie było. Te punkty ją udostępniają:

* ``GET  /api/grupa``                 — moja grupa: skład, miejsca, zaproszenia, moja rola;
* ``POST /api/grupa``                 — założenie grupy (tylko na planie grupowym);
* ``POST /api/grupa/zaproszenia``     — zaproszenie adresu e-mail (zwraca odsyłacz);
* ``POST /api/grupa/podglad``         — podgląd zaproszenia dla konta, na którego adres je wystawiono;
* ``POST /api/grupa/przyjmij``        — przyjęcie zaproszenia tokenem z odsyłacza;
* ``DELETE /api/grupa/czlonkowie/{id}`` — usunięcie członka albo własne wyjście;
* ``POST /api/grupa/zalozyciel``      — przekazanie roli założyciela;
* ``DELETE /api/grupa``               — rozwiązanie grupy.

Wszystko pod sesją i nagłówkiem aplikacji, jak reszta punktów zmieniających stan.
Rachunek trzyma się jednej zasady: praca członka schodzi z puli założyciela
(`platnosci.grupy.konto_rozliczeniowe`). Zaproszenie, odłączenie, rozwiązanie grupy
i przekazanie roli dają wiadomość e-mail przez kolejkę poczty (`platnosci.powiadomienia`).
"""

from __future__ import annotations

import logging
import uuid
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Request, status
from pydantic import BaseModel, Field

from nexus.api.auth import require_session
from nexus.chmura_konta import uzgodnij_limit_po_zmianie_planu
from nexus.db import Database, UserSession
from nexus.models.grupy import ROLA_ZALOZYCIEL, Grupa
from nexus.platnosci import grupy as uslugi
from nexus.platnosci import powiadomienia
from nexus.portal.ustawienia import portal_settings

router = APIRouter(prefix="/api/grupa", tags=["grupa"])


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


async def _moja_grupa(database: Database, sesja: UserSession) -> Grupa:
    grupa = await uslugi.grupa_uzytkownika(database, sesja.owner_id)
    if grupa is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Nie należysz do żadnej grupy.")
    return grupa


async def _uzgodnij_chmure(request: Request, konta: list[uuid.UUID]) -> None:
    """Limity konta zmieniają się z przynależnością do grupy — także w jego Nextcloudzie.

    Błąd chmury nie cofa zmiany w grupie: limit dogoni plan przy najbliższym wejściu do chmury.
    """
    for konto in konta:
        try:
            await uzgodnij_limit_po_zmianie_planu(request.app.state.settings, _baza(request), konto)
        except Exception:  # noqa: BLE001
            logging.getLogger(__name__).warning(
                "Nie udało się uzgodnić limitu chmury konta %s", konto, exc_info=True
            )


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
async def moja_grupa(request: Request, sesja: UserSession = Depends(require_session)) -> dict[str, Any]:
    """Grupa, do której należy konto — albo pusta odpowiedź, gdy do żadnej nie należy."""
    database = _baza(request)
    grupa = await uslugi.grupa_uzytkownika(database, sesja.owner_id)
    if grupa is None:
        return {"grupa": None, "miejsca": uslugi.miejsca_planu(uslugi.PLAN_GRUPY)}
    return {"grupa": await _opis(database, grupa, sesja.owner_id)}


@router.post("", status_code=status.HTTP_201_CREATED)
async def zaloz_grupe(
    payload: ZalozenieBody, request: Request, sesja: UserSession = Depends(require_session)
) -> dict[str, Any]:
    database = _baza(request)
    try:
        grupa = await uslugi.zaloz(database, sesja.owner_id, payload.nazwa)
    except uslugi.BladGrupy as blad:
        raise _odmowa(blad) from blad
    return {"grupa": await _opis(database, grupa, sesja.owner_id)}


@router.post("/zaproszenia", status_code=status.HTTP_201_CREATED)
async def zapros_do_grupy(
    payload: ZaproszenieBody, request: Request, sesja: UserSession = Depends(require_session)
) -> dict[str, Any]:
    """Tworzy zaproszenie, kolejkuje wiadomość na zaproszony adres i zwraca odsyłacz.

    Odsyłacz wraca też do interfejsu: bez skonfigurowanej poczty wiadomość trafia wyłącznie
    do dziennika, a wtedy zaproszenie przepadałoby bez śladu. Kto zaprasza, ten widzi odsyłacz
    i może go przekazać sam.
    """
    database = _baza(request)
    grupa = await _moja_grupa(database, sesja)
    try:
        token = await uslugi.zapros(database, grupa, sesja.owner_id, payload.email)
    except uslugi.BladGrupy as blad:
        raise _odmowa(blad) from blad
    # Wiadomość niesie ten sam odsyłacz, który wraca do interfejsu — z adresem bazowym portalu.
    await powiadomienia.zaproszenie_do_grupy(
        database,
        grupa,
        sesja.owner_id,
        payload.email.strip().lower(),
        token,
        uslugi.odsylacz_zaproszenia(token, portal_settings(request.app.state.settings).base_url),
    )
    return {
        "odsylacz": uslugi.odsylacz_zaproszenia(token),
        "grupa": await _opis(database, grupa, sesja.owner_id),
    }


@router.post("/podglad")
async def podglad_zaproszenia(
    payload: PrzyjecieBody, request: Request, sesja: UserSession = Depends(require_session)
) -> dict[str, Any]:
    """Co zaproszony zobaczy na karcie zaproszenia, zanim je przyjmie.

    Token idzie w treści żądania, jak przy przyjęciu, a nie w adresie — nie trafia do
    dziennika dostępu. Odmowa ma te same powody co przyjęcie i nie zawiera danych grupy.
    """
    try:
        podglad = await uslugi.podglad_zaproszenia(_baza(request), payload.token, sesja.owner_id)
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
    payload: PrzyjecieBody, request: Request, sesja: UserSession = Depends(require_session)
) -> dict[str, Any]:
    database = _baza(request)
    try:
        grupa = await uslugi.przyjmij(database, payload.token, sesja.owner_id)
    except uslugi.BladGrupy as blad:
        raise _odmowa(blad) from blad
    await _uzgodnij_chmure(request, [sesja.owner_id])
    return {"grupa": await _opis(database, grupa, sesja.owner_id)}


@router.delete("/czlonkowie/{uzytkownik_id}")
async def usun_z_grupy(
    uzytkownik_id: uuid.UUID, request: Request, sesja: UserSession = Depends(require_session)
) -> dict[str, Any]:
    database = _baza(request)
    grupa = await _moja_grupa(database, sesja)
    try:
        await uslugi.usun_czlonka(database, grupa, sesja.owner_id, uzytkownik_id)
    except uslugi.BladGrupy as blad:
        raise _odmowa(blad) from blad
    await _uzgodnij_chmure(request, [uzytkownik_id])
    if uzytkownik_id == sesja.owner_id:
        return {"grupa": None}
    await powiadomienia.grupa_opuszczona(database, grupa.nazwa, grupa.id, uzytkownik_id, rozwiazana=False)
    return {"grupa": await _opis(database, grupa, sesja.owner_id)}


@router.post("/zalozyciel")
async def przekaz_role(
    payload: ZalozycielBody, request: Request, sesja: UserSession = Depends(require_session)
) -> dict[str, Any]:
    database = _baza(request)
    grupa = await _moja_grupa(database, sesja)
    try:
        await uslugi.przekaz_zalozyciela(database, grupa, sesja.owner_id, payload.uzytkownik_id)
    except uslugi.BladGrupy as blad:
        raise _odmowa(blad) from blad
    await powiadomienia.grupa_nowy_zalozyciel(database, grupa, sesja.owner_id, payload.uzytkownik_id)
    # Limity wszystkich członków idą teraz za subskrypcją nowego założyciela.
    await _uzgodnij_chmure(request, [c.uzytkownik_id for c in await uslugi.czlonkowie(database, grupa.id)])
    odswiezona = await uslugi.grupa_uzytkownika(database, sesja.owner_id)
    return {"grupa": await _opis(database, odswiezona, sesja.owner_id) if odswiezona else None}


@router.delete("")
async def rozwiaz_grupe(request: Request, sesja: UserSession = Depends(require_session)) -> dict[str, Any]:
    database = _baza(request)
    grupa = await _moja_grupa(database, sesja)
    czlonkowie = [c.uzytkownik_id for c in await uslugi.czlonkowie(database, grupa.id)]
    try:
        await uslugi.rozwiaz(database, grupa, sesja.owner_id)
    except uslugi.BladGrupy as blad:
        raise _odmowa(blad) from blad
    await _uzgodnij_chmure(request, [c for c in czlonkowie if c != sesja.owner_id])
    for czlonek in czlonkowie:
        if czlonek != sesja.owner_id:
            await powiadomienia.grupa_opuszczona(database, grupa.nazwa, grupa.id, czlonek, rozwiazana=True)
    return {"grupa": None}


__all__ = ["ROLA_ZALOZYCIEL", "router"]
