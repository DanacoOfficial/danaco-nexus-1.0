# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/api/modules/files.py
# Responsibility:   Implements files.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Moduł Pliki: jedna przestrzeń konta na pliki własne i wytworzone przez agenta.

Zastępuje podział na „chmurę” i „bazę wiedzy” jako osobne ekrany. Użytkownik widzi swoje
pliki w jednym miejscu, układa je we własne katalogi i projekty, wyszukuje i filtruje.
Skąd plik pochodzi — z wgrania, z rozmowy czy z pracy narzędzia — jest cechą pliku,
a nie osobnym światem.
"""

from __future__ import annotations

import asyncio
import logging
import tempfile
import uuid
import zipfile
from collections.abc import Sequence
from pathlib import Path
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field
from sqlalchemy import delete, func, or_, select, update
from starlette.background import BackgroundTask

from nexus.api.auth import require_session, wlasciciel
from nexus.api.conversations import file_payload
from nexus.api.files import (
    ZIP_MAX_BAJTOW,
    ZIP_MAX_POZYCJI,
    _content_disposition,
    nazwa_w_archiwum,
    zajete_miejsce,
)
from nexus.db import Database, StoredFile, utcnow
from nexus.incognito import bez_incognito
from nexus.models.files import RODZAJE, KatalogPlikow
from nexus.payments.permissions import limity_uzytkownika, opis_przestrzeni
from nexus.storage import FileStorage, safe_filename

router = APIRouter(prefix="/api/storage", tags=["pliki"], dependencies=[Depends(require_session)])
logger = logging.getLogger(__name__)

# Rodzaje treści rozpoznawane na pierwszy rzut oka — po nich filtruje pasek nad listą.
RODZAJE_TRESCI: dict[str, tuple[str, ...]] = {
    "zdjecia": ("image/",),
    "dokumenty": ("application/pdf", "application/vnd", "application/msword", "text/"),
    "nagrania": ("audio/", "video/"),
    "archiwa": ("application/zip", "application/x-tar", "application/gzip", "application/x-7z"),
}


class KatalogBody(BaseModel):
    """Nowy katalog albo projekt użytkownika."""

    nazwa: str = Field(min_length=1, max_length=160)
    opis: str = Field("", max_length=2000)
    rodzaj: str = Field("katalog", max_length=20)
    kolor: str = Field("", max_length=20)
    parent_id: uuid.UUID | None = None


class KatalogPatch(BaseModel):
    """Zmiana katalogu: nazwa, opis, kolor, przypięcie albo przeniesienie."""

    nazwa: str | None = Field(None, min_length=1, max_length=160)
    opis: str | None = Field(None, max_length=2000)
    kolor: str | None = Field(None, max_length=20)
    przypiety: bool | None = None
    parent_id: uuid.UUID | None = None


class PrzypiszBody(BaseModel):
    """Przeniesienie plików do katalogu (``katalog_id`` puste = wyjęcie z katalogu)."""

    pliki: list[uuid.UUID] = Field(min_length=1, max_length=500)
    katalog_id: uuid.UUID | None = None


class IdentyfikatoryBody(BaseModel):
    """Zaznaczone pliki: pobranie ZIP i usunięcie zbiorcze."""

    ids: list[uuid.UUID] = Field(min_length=1, max_length=ZIP_MAX_POZYCJI)


class TytulBody(BaseModel):
    """Własna nazwa pliku nadana przez użytkownika."""

    tytul: str = Field("", max_length=300)


def _database(request: Request) -> Database:
    return request.app.state.database


def _katalog_payload(rekord: KatalogPlikow, plikow: int = 0) -> dict[str, Any]:
    return {
        "id": str(rekord.id),
        "parent_id": str(rekord.parent_id) if rekord.parent_id else None,
        "nazwa": rekord.nazwa,
        "opis": rekord.opis,
        "rodzaj": rekord.rodzaj,
        "kolor": rekord.kolor,
        "przypiety": rekord.przypiety,
        "plikow": plikow,
        "updated_at": rekord.updated_at.isoformat(),
    }


async def _katalog(database: Database, katalog_id: uuid.UUID, owner: uuid.UUID) -> KatalogPlikow:
    """Katalog należący do konta; cudzy daje 404 jak nieistniejący."""
    async with database.session() as session:
        rekord = await session.get(KatalogPlikow, katalog_id)
    if rekord is None or rekord.owner_id != owner:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Nie znaleziono katalogu.")
    return rekord


@router.get("/directories")
async def lista_katalogow(
    request: Request, owner: uuid.UUID = Depends(wlasciciel)
) -> list[dict[str, Any]]:
    """Katalogi i projekty konta wraz z liczbą plików w każdym."""
    async with _database(request).session() as session:
        rekordy = (
            await session.scalars(
                select(KatalogPlikow)
                .where(KatalogPlikow.owner_id == owner)
                .order_by(KatalogPlikow.przypiety.desc(), KatalogPlikow.nazwa)
            )
        ).all()
        liczby = dict(
            (
                await session.execute(
                    select(StoredFile.katalog_id, func.count())
                    .where(StoredFile.owner_id == owner, StoredFile.katalog_id.is_not(None), bez_incognito())
                    .group_by(StoredFile.katalog_id)
                )
            ).all()
        )
    return [_katalog_payload(rekord, int(liczby.get(rekord.id, 0))) for rekord in rekordy]


@router.post("/directories", status_code=status.HTTP_201_CREATED)
async def utworz_katalog(
    payload: KatalogBody, request: Request, owner: uuid.UUID = Depends(wlasciciel)
) -> dict[str, Any]:
    """Zakłada katalog albo projekt w przestrzeni konta."""
    database = _database(request)
    if payload.parent_id is not None:
        await _katalog(database, payload.parent_id, owner)
    rodzaj = payload.rodzaj.strip().lower()
    if rodzaj not in RODZAJE:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, f"Nieznany rodzaj: {payload.rodzaj}.")
    rekord = KatalogPlikow(
        owner_id=owner,
        parent_id=payload.parent_id,
        nazwa=" ".join(payload.nazwa.split()),
        opis=payload.opis.strip(),
        rodzaj=rodzaj,
        kolor=payload.kolor.strip(),
    )
    async with database.session() as session:
        session.add(rekord)
    return _katalog_payload(rekord)


@router.patch("/directories/{katalog_id}")
async def zmien_katalog(
    katalog_id: uuid.UUID,
    payload: KatalogPatch,
    request: Request,
    owner: uuid.UUID = Depends(wlasciciel),
) -> dict[str, Any]:
    """Zmienia nazwę, opis, kolor, przypięcie albo katalog nadrzędny."""
    database = _database(request)
    await _katalog(database, katalog_id, owner)
    if payload.parent_id is not None:
        if payload.parent_id == katalog_id:
            raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, "Katalog nie może być swoim rodzicem.")
        await _katalog(database, payload.parent_id, owner)
        # Przeniesienie do własnego podkatalogu zrobiłoby z drzewa pętlę bez korzenia.
        async with database.session() as session:
            przodek: uuid.UUID | None = payload.parent_id
            while przodek is not None:
                if przodek == katalog_id:
                    raise HTTPException(
                        status.HTTP_422_UNPROCESSABLE_CONTENT,
                        "Katalogu nie można przenieść do jego podkatalogu.",
                    )
                przodek = await session.scalar(
                    select(KatalogPlikow.parent_id).where(KatalogPlikow.id == przodek)
                )
    async with database.session() as session:
        rekord = await session.get(KatalogPlikow, katalog_id)
        assert rekord is not None
        if payload.nazwa is not None:
            rekord.nazwa = " ".join(payload.nazwa.split())
        if payload.opis is not None:
            rekord.opis = payload.opis.strip()
        if payload.kolor is not None:
            rekord.kolor = payload.kolor.strip()
        if payload.przypiety is not None:
            rekord.przypiety = payload.przypiety
        if payload.parent_id is not None:
            rekord.parent_id = payload.parent_id
        rekord.updated_at = utcnow()
    return _katalog_payload(rekord)


@router.delete("/directories/{katalog_id}")
async def usun_katalog(
    katalog_id: uuid.UUID,
    request: Request,
    owner: uuid.UUID = Depends(wlasciciel),
    z_plikami: bool = Query(False, description="Usuń też pliki z katalogu"),
) -> dict[str, Any]:
    """Usuwa katalog. Pliki domyślnie zostają — wracają do widoku „Wszystkie”.

    Kasowanie plików razem z katalogiem musi być wyborem, nie skutkiem ubocznym
    porządkowania: katalog jest etykietą, a nie pudełkiem, w którym plik istnieje.
    """
    database = _database(request)
    await _katalog(database, katalog_id, owner)
    storage: FileStorage = request.app.state.storage
    pliki: Sequence[StoredFile] = []
    if z_plikami:
        async with database.session() as session:
            pliki = (
                await session.scalars(
                    select(StoredFile).where(
                        StoredFile.katalog_id == katalog_id, StoredFile.owner_id == owner
                    )
                )
            ).all()
        await _usun_z_bazy_wiedzy(request, pliki)
    async with database.session() as session:
        if z_plikami:
            await session.execute(
                delete(StoredFile).where(
                    StoredFile.id.in_([plik.id for plik in pliki]), StoredFile.owner_id == owner
                )
            )
        else:
            await session.execute(
                update(StoredFile)
                .where(StoredFile.katalog_id == katalog_id, StoredFile.owner_id == owner)
                .values(katalog_id=None)
            )
        await session.execute(
            delete(KatalogPlikow).where(
                KatalogPlikow.id == katalog_id, KatalogPlikow.owner_id == owner
            )
        )
    for plik in pliki:
        await asyncio.to_thread(storage.delete, plik)
    return {"ok": True, "usuniete_pliki": len(pliki)}


def _opis_pliku(rekord: StoredFile) -> dict[str, Any]:
    """Pozycja pliku w wykazie: ten sam kształt na liście i przy pobraniu pojedynczego pliku."""
    return {
        **file_payload(rekord),
        "katalog_id": str(rekord.katalog_id) if rekord.katalog_id else None,
        "tytul": rekord.tytul,
    }


@router.get("")
async def lista_plikow(
    request: Request,
    owner: uuid.UUID = Depends(wlasciciel),
    katalog_id: uuid.UUID | None = None,
    rodzaj: str = Query("", description="zdjecia, dokumenty, nagrania, archiwa"),
    q: str = Query("", max_length=200),
    bez_katalogu: bool = False,
    limit: int = Query(200, ge=1, le=1000),
) -> dict[str, Any]:
    """Pliki konta z filtrem katalogu, rodzaju treści i wyszukiwaniem po nazwie."""
    database = _database(request)
    if katalog_id is not None:
        await _katalog(database, katalog_id, owner)
    # Pliki rozmów incognito żyją tylko w tych rozmowach i znikają razem z nimi.
    zapytanie = select(StoredFile).where(StoredFile.owner_id == owner, bez_incognito())
    if katalog_id is not None:
        zapytanie = zapytanie.where(StoredFile.katalog_id == katalog_id)
    elif bez_katalogu:
        zapytanie = zapytanie.where(StoredFile.katalog_id.is_(None))
    przedrostki = RODZAJE_TRESCI.get(rodzaj.strip().lower())
    if przedrostki:
        zapytanie = zapytanie.where(or_(*(StoredFile.mime.startswith(p) for p in przedrostki)))
    szukane = q.strip()
    if szukane:
        # `%` i `_` są w LIKE znakami wieloznacznymi. Bez zasłonięcia ich szukanie
        # „50%” oddawało wszystkie pliki, a „raport_2026” trafiał też w „raport-2026”.
        wzorzec = "%" + szukane.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_") + "%"
        zapytanie = zapytanie.where(
            or_(
                StoredFile.name.ilike(wzorzec, escape="\\"),
                StoredFile.tytul.ilike(wzorzec, escape="\\"),
            )
        )
    async with database.session() as session:
        rekordy = (
            await session.scalars(zapytanie.order_by(StoredFile.created_at.desc()).limit(limit))
        ).all()
    # Ta sama zajętość, którą sprawdza wysyłka — razem ze skrzynkami poczty. Pasek liczący
    # same pliki pokazywał wolne miejsce, którego wysyłka już nie przyjmowała.
    zajete = await zajete_miejsce(database, owner)
    limity = await limity_uzytkownika(request.app.state.settings, owner)
    return {
        "pliki": [
            _opis_pliku(rekord) for rekord in rekordy
        ],
        "przestrzen": {
            "zajete": zajete,
            "limit": limity.przestrzen_mb * 1024 * 1024,
            "opis_limitu": opis_przestrzeni(limity.przestrzen_mb),
            "plan": limity.nazwa_planu,
        },
    }


@router.get("/{file_id}")
async def pobierz_opis_pliku(
    file_id: uuid.UUID, request: Request, owner: uuid.UUID = Depends(wlasciciel)
) -> dict[str, Any]:
    """Metadane jednego pliku konta – ten sam kształt co pozycja listy.

    Lista oddaje tylko najnowsze pliki (domyślnie 200, najwyżej 1000), więc odnośnik do starszego pliku
    (``?plik=``) potrzebuje pobrania wprost. Cudzy i nieistniejący plik odpowiadają tak samo (404).
    """
    async with _database(request).session() as session:
        rekord = await session.get(StoredFile, file_id)
    if rekord is None or rekord.owner_id != owner:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Nie znaleziono pliku.")
    return _opis_pliku(rekord)


@router.post("/assign")
async def przypisz_do_katalogu(
    payload: PrzypiszBody, request: Request, owner: uuid.UUID = Depends(wlasciciel)
) -> dict[str, Any]:
    """Przenosi wskazane pliki do katalogu albo wyjmuje je z katalogu."""
    database = _database(request)
    if payload.katalog_id is not None:
        await _katalog(database, payload.katalog_id, owner)
    async with database.session() as session:
        wynik = await session.execute(
            update(StoredFile)
            .where(StoredFile.id.in_(payload.pliki), StoredFile.owner_id == owner)
            .values(katalog_id=payload.katalog_id)
        )
    return {"ok": True, "przeniesione": int(wynik.rowcount or 0)}


@router.patch("/{file_id}")
async def zmien_tytul(
    file_id: uuid.UUID,
    payload: TytulBody,
    request: Request,
    owner: uuid.UUID = Depends(wlasciciel),
) -> dict[str, Any]:
    """Nadaje plikowi własną nazwę; nazwa z dysku zostaje bez zmian.

    Nazwa pliku bywa nieczytelna („scan_0012.pdf”), ale zmiana jej na dysku zerwałaby
    odwołania w rozmowach, w których ten plik już wystąpił.
    """
    database = _database(request)
    async with database.session() as session:
        rekord = await session.get(StoredFile, file_id)
        if rekord is None or rekord.owner_id != owner:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "Nie znaleziono pliku.")
        rekord.tytul = " ".join(payload.tytul.split())[:300]
    return {**file_payload(rekord), "tytul": rekord.tytul}


@router.delete("/{file_id}")
async def usun_plik(
    file_id: uuid.UUID, request: Request, owner: uuid.UUID = Depends(wlasciciel)
) -> dict[str, bool]:
    """Usuwa plik konta wraz z jego zawartością na dysku i fragmentami w bazie wiedzy."""
    database = _database(request)
    storage: FileStorage = request.app.state.storage
    async with database.session() as session:
        rekord = await session.get(StoredFile, file_id)
    if rekord is None or rekord.owner_id != owner:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Nie znaleziono pliku.")
    await _usun_z_bazy_wiedzy(request, [rekord])
    async with database.session() as session:
        await session.execute(
            delete(StoredFile).where(StoredFile.id == file_id, StoredFile.owner_id == owner)
        )
    await asyncio.to_thread(storage.delete, rekord)
    return {"ok": True}


async def _usun_z_bazy_wiedzy(request: Request, rekordy: Sequence[StoredFile]) -> None:
    """Usuwa z bazy wiedzy fragmenty zaindeksowanych plików, zanim zniknie sam plik.

    Fragmenty w Qdrancie niosą ``owner_id`` konta, więc agent dalej cytowałby treść usuniętego
    dokumentu. Gdy baza wiedzy nie odpowiada, plik zostaje (503), a usunięcie można ponowić.
    """
    indeksowane = [rekord.id for rekord in rekordy if rekord.indexed]
    if not indeksowane:
        return
    wiedza = request.app.state.knowledge
    try:
        await asyncio.to_thread(lambda: [wiedza.delete(file_id) for file_id in indeksowane])
    except Exception as blad:  # noqa: BLE001 - klient Qdrant zgłasza błędy połączenia różnymi klasami
        logger.warning("Baza wiedzy nie usunęła fragmentów plików %s: %s", indeksowane, blad)
        raise HTTPException(
            status.HTTP_503_SERVICE_UNAVAILABLE,
            "Nie udało się usunąć treści pliku z bazy wiedzy. Plik został — spróbuj za chwilę.",
        ) from blad


def _zapisz_zip(sciezka: Path, pozycje: list[tuple[StoredFile, str]], storage: FileStorage) -> None:
    with zipfile.ZipFile(sciezka, "w", zipfile.ZIP_DEFLATED) as archiwum:
        for rekord, nazwa in pozycje:
            with storage.fetch(rekord) as zrodlo:
                archiwum.write(zrodlo, nazwa)


@router.post("/zip")
async def pobierz_zip(
    payload: IdentyfikatoryBody, request: Request, owner: uuid.UUID = Depends(wlasciciel)
) -> FileResponse:
    """Archiwum ZIP z zaznaczonych plików konta.

    Cudze i nieistniejące identyfikatory są pomijane jak nieistniejące (bez wskazania, które
    z nich do kogoś należą); gdy nie zostaje żaden plik – 404. Nazwy w archiwum nie kolidują
    (``a.txt``, ``a (2).txt``), a suma rozmiarów jest ograniczona.
    """
    database = _database(request)
    storage: FileStorage = request.app.state.storage
    identyfikatory = list(dict.fromkeys(payload.ids))
    async with database.session() as session:
        rekordy = (
            await session.scalars(
                select(StoredFile).where(StoredFile.id.in_(identyfikatory), StoredFile.owner_id == owner)
            )
        ).all()
    kolejnosc = {identyfikator: numer for numer, identyfikator in enumerate(identyfikatory)}
    rekordy = sorted(rekordy, key=lambda rekord: kolejnosc[rekord.id])
    dostepne = [rekord for rekord in rekordy if await asyncio.to_thread(storage.exists, rekord)]
    if not dostepne:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Nie znaleziono zaznaczonych plików.")
    if sum(rekord.size for rekord in dostepne) > ZIP_MAX_BAJTOW:
        najwiecej = opis_przestrzeni(ZIP_MAX_BAJTOW // (1024 * 1024))
        raise HTTPException(
            status.HTTP_413_CONTENT_TOO_LARGE,
            f"Zaznaczone pliki są za duże na jedno archiwum (najwyżej {najwiecej}). "
            "Pobierz je w mniejszych partiach.",
        )
    uzyte: set[str] = set()
    pozycje = [(rekord, nazwa_w_archiwum(safe_filename(rekord.name), uzyte)) for rekord in dostepne]
    katalog = request.app.state.settings.cache_dir / "zip"
    katalog.mkdir(parents=True, exist_ok=True)
    uchwyt = tempfile.NamedTemporaryFile(dir=katalog, suffix=".zip", delete=False)  # noqa: SIM115
    uchwyt.close()
    tymczasowy = Path(uchwyt.name)
    try:
        await asyncio.to_thread(_zapisz_zip, tymczasowy, pozycje, storage)
    except BaseException:
        tymczasowy.unlink(missing_ok=True)
        raise
    return FileResponse(
        tymczasowy,
        media_type="application/zip",
        headers={
            "Content-Disposition": _content_disposition("Pliki Nexus.zip", False),
            "X-Content-Type-Options": "nosniff",
            "Cache-Control": "no-store",
        },
        background=BackgroundTask(tymczasowy.unlink, missing_ok=True),
    )


@router.post("/delete")
async def usun_pliki(
    payload: IdentyfikatoryBody, request: Request, owner: uuid.UUID = Depends(wlasciciel)
) -> dict[str, Any]:
    """Usuwa zaznaczone pliki konta z dysku i z bazy wiedzy (cudze i brakujące pomija)."""
    database = _database(request)
    storage: FileStorage = request.app.state.storage
    async with database.session() as session:
        rekordy = (
            await session.scalars(
                select(StoredFile).where(StoredFile.id.in_(set(payload.ids)), StoredFile.owner_id == owner)
            )
        ).all()
    await _usun_z_bazy_wiedzy(request, rekordy)
    async with database.session() as session:
        await session.execute(
            delete(StoredFile).where(
                StoredFile.id.in_([rekord.id for rekord in rekordy]), StoredFile.owner_id == owner
            )
        )
    for rekord in rekordy:
        await asyncio.to_thread(storage.delete, rekord)
    return {"ok": True, "usuniete": len(rekordy)}

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
