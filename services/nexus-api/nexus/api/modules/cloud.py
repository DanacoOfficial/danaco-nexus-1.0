# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/api/modules/cloud.py
# Responsibility:   Implements cloud.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Moduł Cloud: przeglądarka plików chmury osobistej (Nextcloud) w aplikacji Nexusa.

Nexus pośredniczy w dostępie do chmury hasłem aplikacji konta właściciela –
przeglądarka nie łączy się z Nextcloud bezpośrednio. Duże pliki przesyłane są
kawałkami (przeglądarka → Nexus → chunked upload v2 Nextcloud).
"""

from __future__ import annotations

import asyncio
import hashlib
import logging
import re
import secrets
import tempfile
import uuid
import zipfile
from collections.abc import AsyncIterator
from datetime import date
from pathlib import Path, PurePosixPath
from typing import Any

import httpx
import segno
from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from fastapi.responses import FileResponse, JSONResponse, Response, StreamingResponse
from pydantic import BaseModel, Field
from starlette.background import BackgroundTask

from nexus.api import conversations
from nexus.api.auth import oidc_zakres, require_session
from nexus.api.conversations import file_payload
from nexus.api.files import (
    INLINE_MIME_PREFIXES,
    INLINE_ZABRONIONE,
    LIMIT_TEKSTU_B,
    ZIP_MAX_BAJTOW,
    ZIP_MAX_POZYCJI,
    _content_disposition,
    nazwa_w_archiwum,
    plik_tekstowy,
    typ_nosnika,
    zajete_miejsce,
)
from nexus.cloud_accounts import BladKontaChmury, KontoChmury, konto_wedlug_planu
from nexus.cloud_service import CloudError, CloudService, check_name, clean_path
from nexus.config import Settings
from nexus.db import ADMIN_OWNER, Conversation, Database, StoredFile
from nexus.home.service import wymagaj_uslugi
from nexus.payments.permissions import Limity, komunikat_braku_miejsca, limity_uzytkownika
from nexus.storage import FileStorage, guess_mime, safe_filename

_dziennik = logging.getLogger(__name__)

# Treść wyjątku httpx potrafi nieść adres i port usługi chmury. Do rozmowy wraca jedno
# zdanie o tym, co się stało; szczegół zostaje w dzienniku serwera.
BRAK_POLACZENIA = "Chmura nie odpowiedziała. Spróbuj ponownie za chwilę."

router = APIRouter(
    prefix="/api/cloud",
    tags=["cloud"],
    dependencies=[Depends(oidc_zakres("nexus.cloud")), Depends(require_session), Depends(wymagaj_uslugi)],
)

MAX_CHUNK_BYTES = 100 * 1024 * 1024
MAX_TO_CONVERSATION = 20
PREVIEW_SIZES = (64, 128, 256, 512, 1024)
DEFAULT_PUBLIC_CLOUD = "https://cloud.danaco-nexus.pl"


def _settings(request: Request) -> Settings:
    return request.app.state.settings


async def _service(request: Request) -> CloudService:
    """Klient chmury zawężony do przestrzeni konta, które wykonuje to żądanie.

    Instalacja ma w Nextcloud jedno konto techniczne, więc rozdział robi ścieżka:
    ``/Konta/<owner>``. Folder zakładamy przy pierwszym wejściu — inaczej pierwsze
    listowanie kończyłoby się błędem 404 zamiast pustym katalogiem.
    """
    sesja = await require_session(request)
    transport = getattr(request.app.state, "cloud_transport", None)
    try:
        konto = await _konto_chmury(request, sesja.owner_id, transport)
        service = CloudService(_settings(request), transport=transport, owner=sesja.owner_id, konto=konto)
    except CloudError as error:
        raise HTTPException(error.status, str(error)) from error
    try:
        await service.przygotuj_przestrzen()
    except CloudError as error:
        await service.close()
        raise HTTPException(error.status, str(error)) from error
    except httpx.HTTPError as error:
        await service.close()
        _dziennik.warning("chmura nie odpowiedziała: %s", error)
        raise HTTPException(status.HTTP_502_BAD_GATEWAY, BRAK_POLACZENIA) from error
    return service


async def _konto_chmury(
    request: Request, owner: uuid.UUID, transport: Any, odswiez: bool = False
) -> KontoChmury | None:
    """Własne konto Nextcloud konta klienta: istniejące albo zakładane, gdy plan je obejmuje.

    Konto zostaje także po zmianie planu na niższy — pliki są w nim i nie mogą zniknąć.
    ``odswiez`` ponawia ustawienie limitu przestrzeni (ekran synchronizacji).
    """
    try:
        return await konto_wedlug_planu(
            _settings(request), request.app.state.database, owner, transport, odswiez=odswiez
        )
    except (BladKontaChmury, httpx.HTTPError, OSError) as blad:
        _dziennik.warning("konto chmury %s: %s", owner, blad)
        raise CloudError(502, "Nie udało się przygotować Twojej chmury. Spróbuj za chwilę.") from blad


async def _call(request: Request, operation: Any) -> Any:
    """Wykonuje operację na kliencie chmury, zamienia błędy na odpowiedzi HTTP."""
    service = await _service(request)
    try:
        return await operation(service)
    except CloudError as error:
        raise HTTPException(error.status, str(error)) from error
    except httpx.HTTPError as error:
        _dziennik.warning("chmura nie odpowiedziała: %s", error)
        raise HTTPException(status.HTTP_502_BAD_GATEWAY, BRAK_POLACZENIA) from error
    finally:
        await service.close()


def _length(request: Request) -> int | None:
    value = request.headers.get("content-length")
    return int(value) if value and value.isdigit() else None


class PathBody(BaseModel):
    path: str = Field(max_length=4000)


class RenameBody(BaseModel):
    path: str = Field(max_length=4000)
    name: str = Field(min_length=1, max_length=250)


class MoveBody(BaseModel):
    paths: list[str] = Field(min_length=1, max_length=500)
    destination: str = Field(max_length=4000, description="Folder docelowy.")
    copy_only: bool = Field(False, alias="copy")
    overwrite: bool = False

    model_config = {"populate_by_name": True}


class PathsBody(BaseModel):
    paths: list[str] = Field(min_length=1, max_length=500)


class FavoriteBody(BaseModel):
    path: str = Field(max_length=4000)
    favorite: bool


class VersionBody(BaseModel):
    path: str = Field(max_length=4000)
    version: str = Field(max_length=30)


class TrashRestoreBody(BaseModel):
    id: str = Field(max_length=500)


class ShareCreate(BaseModel):
    path: str = Field(max_length=4000)
    password: str | None = Field(None, max_length=200)
    expires: date | None = None
    allow_edit: bool = Field(
        False, description="Może edytować: plik — zapis nowej wersji przez link, folder — także wgrywanie."
    )
    allow_upload: bool = Field(False, description="Dawna nazwa allow_edit (działa tak samo).")
    label: str = Field("", max_length=250)


class ShareUpdate(BaseModel):
    password: str | None = Field(None, max_length=200, description="'' usuwa hasło.")
    expires: date | None = None
    clear_expiration: bool = False
    label: str | None = Field(None, max_length=250)
    allow_edit: bool | None = Field(None, description="Przełącza link między podglądem a edycją.")


class UploadStart(BaseModel):
    path: str = Field(max_length=4000)


class UploadFinish(BaseModel):
    path: str = Field(max_length=4000)
    size: int = Field(ge=0)
    mtime: int | None = Field(None, ge=0)


class ToConversation(BaseModel):
    paths: list[str] = Field(min_length=1, max_length=MAX_TO_CONVERSATION)
    conversation_id: uuid.UUID | None = None
    text: str = Field("", max_length=20_000)
    send: bool = Field(True, description="Od razu wyślij wiadomość z plikami do asystenta.")
    tylko_pliki: bool = Field(
        False,
        description=(
            "Tylko zaimportuj pliki na konto: bez wysyłki, a bez conversation_id także bez zakładania "
            "rozmowy. Pliki dopina do rozmowy pierwsza wiadomość, jak przy wgraniu z dysku."
        ),
    )


# --- przeglądanie ---


@router.get("/lista")
async def list_folder(request: Request, path: str = "/") -> dict[str, Any]:
    """Zawartość folderu."""
    return await _call(request, lambda cloud: cloud.list(path))


@router.get("/info")
async def info(request: Request, path: str) -> dict[str, Any]:
    """Opis jednego pliku lub folderu."""
    return await _call(request, lambda cloud: cloud.stat(path))


@router.get("/miejsce")
async def quota(request: Request) -> dict[str, Any]:
    """Zajęte i wolne miejsce w chmurze."""
    return await _call(request, lambda cloud: cloud.quota())


@router.get("/szukaj")
async def search(request: Request, q: str = Query(min_length=2, max_length=200)) -> list[dict[str, Any]]:
    """Wyszukiwanie po nazwie w całej chmurze."""
    return await _call(request, lambda cloud: cloud.search(q))


@router.get("/ulubione")
async def favorites(request: Request) -> list[dict[str, Any]]:
    """Ulubione pliki i foldery."""
    return await _call(request, lambda cloud: cloud.favorites())


@router.post("/ulubione")
async def set_favorite(payload: FavoriteBody, request: Request) -> dict[str, bool]:
    """Dodaje do ulubionych albo z nich usuwa."""
    await _call(request, lambda cloud: cloud.set_favorite(payload.path, payload.favorite))
    return {"ok": True, "favorite": payload.favorite}


# --- pobieranie i podgląd ---


async def _stream(request: Request, path: str, inline: bool, version: str | None = None) -> StreamingResponse:
    service = await _service(request)
    try:
        version_url = await service.version_url(path, version) if version else None
        response = await service.open_download(path, version_url)
    except CloudError as error:
        await service.close()
        raise HTTPException(error.status, str(error)) from error
    except httpx.HTTPError as error:
        await service.close()
        _dziennik.warning("chmura nie odpowiedziała: %s", error)
        raise HTTPException(status.HTTP_502_BAD_GATEWAY, BRAK_POLACZENIA) from error

    async def cleanup() -> None:
        await response.aclose()
        await service.close()

    name = PurePosixPath(clean_path(path)).name or "plik"
    if version:
        stem, dot, suffix = name.rpartition(".")
        name = f"{stem} (wersja){dot}{suffix}" if dot else f"{name} (wersja)"
    mime = typ_nosnika(response.headers.get("content-type") or guess_mime(name))
    show_inline = inline and mime.startswith(INLINE_MIME_PREFIXES) and mime not in INLINE_ZABRONIONE
    headers = {
        "Content-Disposition": _content_disposition(name, show_inline),
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, no-store",
    }
    if show_inline:
        # Podgląd PDF w ramce okna podglądu (ta sama domena); pozostałe strony nie mogą osadzać plików.
        headers["X-Frame-Options"] = "SAMEORIGIN"
        headers["Content-Security-Policy"] = "frame-ancestors 'self'"
    if response.headers.get("content-length"):
        headers["Content-Length"] = response.headers["content-length"]
    if response.headers.get("etag"):
        # Znacznik z WebDAV – klient odsyła go w ``If-Match`` przy zapisie (``PUT /plik``).
        headers["ETag"] = response.headers["etag"]
    return StreamingResponse(
        response.aiter_bytes(),
        media_type=mime if show_inline else "application/octet-stream",
        headers=headers,
        background=BackgroundTask(cleanup),
    )


@router.get("/pobierz")
async def download(request: Request, path: str, inline: bool = False) -> StreamingResponse:
    """Pobiera plik strumieniowo (``inline=1`` – podgląd w przeglądarce, gdy bezpieczny)."""
    return await _stream(request, path, inline)


async def _pozycje_zip(cloud: CloudService, sciezki: list[str]) -> list[tuple[str, str, bool]]:
    """Pliki i foldery do archiwum: ``(ścieżka w chmurze, nazwa w ZIP, czy folder)``.

    Foldery są rozwijane rekurencyjnie. Liczba pozycji i suma rozmiarów mają granice
    (``ZIP_MAX_POZYCJI``, ``ZIP_MAX_BAJTOW``), sprawdzane przed pobraniem pierwszego bajtu.
    """
    uzyte: set[str] = set()
    pozycje: list[tuple[str, str, bool]] = []
    suma = 0

    def dolicz(rozmiar: int | None) -> None:
        nonlocal suma
        suma += rozmiar or 0
        if len(pozycje) > ZIP_MAX_POZYCJI or suma > ZIP_MAX_BAJTOW:
            raise CloudError(
                413,
                "Zaznaczone elementy są za duże na jedno archiwum "
                f"(najwyżej {ZIP_MAX_POZYCJI} pozycji i 1 GB). Pobierz je w mniejszych partiach.",
            )

    async def rozwin(sciezka: str, nazwa: str) -> None:
        wpis = await cloud.stat(sciezka)
        if wpis["type"] != "folder":
            pozycje.append((sciezka, nazwa, False))
            dolicz(wpis.get("size"))
            return
        pozycje.append((sciezka, nazwa, True))
        dolicz(0)
        for dziecko in (await cloud.list(sciezka))["entries"]:
            await rozwin(dziecko["path"], f"{nazwa}/{dziecko['name']}")

    for surowa in sciezki:
        sciezka = clean_path(surowa)
        nazwa = nazwa_w_archiwum(PurePosixPath(sciezka).name or "Chmura", uzyte)
        await rozwin(sciezka, nazwa)
    return pozycje


@router.post("/zip", response_model=None)
async def zip_zaznaczonych(payload: PathsBody, request: Request) -> Response:
    """Archiwum ZIP z zaznaczonych plików i folderów chmury (foldery z zawartością)."""
    katalog = _settings(request).cache_dir / "zip"
    katalog.mkdir(parents=True, exist_ok=True)

    async def run(cloud: CloudService) -> Response:
        pozycje = await _pozycje_zip(cloud, payload.paths)
        uchwyt = tempfile.NamedTemporaryFile(dir=katalog, suffix=".zip", delete=False)  # noqa: SIM115
        uchwyt.close()
        tymczasowy = Path(uchwyt.name)
        try:
            with zipfile.ZipFile(tymczasowy, "w", zipfile.ZIP_DEFLATED) as archiwum:
                for sciezka, nazwa, folder in pozycje:
                    if folder:
                        archiwum.writestr(f"{nazwa}/", b"")
                        continue
                    odpowiedz = await cloud.open_download(sciezka)
                    try:
                        with archiwum.open(nazwa, "w", force_zip64=True) as wyjscie:
                            async for kawalek in odpowiedz.aiter_bytes():
                                wyjscie.write(kawalek)
                    finally:
                        await odpowiedz.aclose()
        except BaseException:
            tymczasowy.unlink(missing_ok=True)
            raise
        return FileResponse(
            tymczasowy,
            media_type="application/zip",
            headers={
                "Content-Disposition": _content_disposition("Chmura.zip", False),
                "X-Content-Type-Options": "nosniff",
                "Cache-Control": "private, no-store",
            },
            background=BackgroundTask(tymczasowy.unlink, missing_ok=True),
        )

    return await _call(request, run)


@router.get("/miniatura")
async def thumbnail(
    request: Request, path: str, fileid: int | None = Query(default=None, ge=1), size: int = 256
) -> Response:
    """Miniatura pliku generowana przez chmurę.

    Numer pliku bierze się ze ścieżki w przestrzeni konta: podgląd Nextcloud działa na koncie
    technicznym, więc sam ``fileid`` od klienta pokazywał miniatury plików innych kont.
    """
    size = min(PREVIEW_SIZES, key=lambda candidate: abs(candidate - size))

    async def run(cloud: CloudService) -> tuple[bytes, str] | None:
        entry = await cloud.stat(path)
        if entry["fileid"] is None or (fileid is not None and entry["fileid"] != fileid):
            return None
        return await cloud.preview(entry["fileid"], size)

    result = await _call(request, run)
    if result is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Brak miniatury.")
    data, mime = result
    return Response(data, media_type=mime, headers={"Cache-Control": "private, max-age=3600"})


# --- zmiany ---


@router.post("/folder", status_code=status.HTTP_201_CREATED)
async def create_folder(payload: PathBody, request: Request) -> dict[str, Any]:
    """Tworzy folder."""
    return await _call(request, lambda cloud: cloud.mkdir(payload.path))


@router.post("/zmien-nazwe")
async def rename(payload: RenameBody, request: Request) -> dict[str, Any]:
    """Zmienia nazwę pliku lub folderu."""
    name = _checked(check_name, payload.name)
    source = _checked(clean_path, payload.path)
    target = str(PurePosixPath(source).parent / name)

    async def run(cloud: CloudService) -> dict[str, Any]:
        await cloud.move(source, target)
        return await cloud.stat(target)

    return await _call(request, run)


def _checked(function: Any, value: str) -> str:
    try:
        return function(value)
    except CloudError as error:
        raise HTTPException(error.status, str(error)) from error


@router.post("/przenies")
async def move(payload: MoveBody, request: Request) -> dict[str, Any]:
    """Przenosi (albo kopiuje) pliki i foldery do wskazanego folderu."""
    destination = _checked(clean_path, payload.destination)

    async def run(cloud: CloudService) -> dict[str, Any]:
        done = []
        for raw in payload.paths:
            source = clean_path(raw)
            target = str(PurePosixPath(destination) / PurePosixPath(source).name)
            if payload.copy_only:
                await cloud.copy(source, target, payload.overwrite)
            else:
                await cloud.move(source, target, payload.overwrite)
            done.append(target)
        return {"ok": True, "paths": done}

    return await _call(request, run)


@router.post("/usun")
async def delete(payload: PathsBody, request: Request) -> dict[str, Any]:
    """Przenosi pliki i foldery do kosza chmury."""

    async def run(cloud: CloudService) -> dict[str, Any]:
        for path in payload.paths:
            await cloud.delete(path)
        return {"ok": True, "deleted": len(payload.paths)}

    return await _call(request, run)


@router.get("/kosz")
async def trash(request: Request) -> list[dict[str, Any]]:
    """Zawartość kosza."""
    return await _call(request, lambda cloud: cloud.trash())


@router.post("/kosz/przywroc")
async def restore_trash(payload: TrashRestoreBody, request: Request) -> dict[str, bool]:
    """Przywraca element z kosza na dawne miejsce."""
    await _call(request, lambda cloud: cloud.restore_trash(payload.id))
    return {"ok": True}


# --- wersje ---


@router.get("/wersje")
async def versions(request: Request, path: str) -> list[dict[str, Any]]:
    """Poprzednie wersje pliku."""
    return await _call(request, lambda cloud: cloud.versions(path))


@router.get("/wersje/pobierz")
async def download_version(request: Request, path: str, version: str) -> StreamingResponse:
    """Pobiera poprzednią wersję pliku."""
    return await _stream(request, path, inline=False, version=version)


@router.post("/wersje/przywroc")
async def restore_version(payload: VersionBody, request: Request) -> dict[str, Any]:
    """Przywraca poprzednią wersję (bieżąca zostaje zachowana jako wersja)."""

    async def run(cloud: CloudService) -> dict[str, Any]:
        await cloud.restore_version(payload.path, payload.version)
        return await cloud.stat(payload.path)

    return await _call(request, run)


# --- udostępnianie ---


@router.get("/udostepnienia")
async def shares(request: Request, path: str) -> list[dict[str, Any]]:
    """Linki publiczne do pliku lub folderu."""
    return await _call(request, lambda cloud: cloud.shares(path))


@router.post("/udostepnienia", status_code=status.HTTP_201_CREATED)
async def create_share(payload: ShareCreate, request: Request) -> dict[str, Any]:
    """Tworzy link publiczny (opcjonalnie z hasłem i datą wygaśnięcia)."""
    if payload.expires and payload.expires <= date.today():
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, "Data wygaśnięcia musi być w przyszłości.")
    return await _call(
        request,
        lambda cloud: cloud.create_share(
            payload.path,
            payload.password or None,
            payload.expires,
            payload.allow_upload,
            payload.label,
            allow_edit=payload.allow_edit,
        ),
    )


@router.patch("/udostepnienia/{share_id}")
async def update_share(share_id: str, payload: ShareUpdate, request: Request) -> dict[str, Any]:
    """Zmienia hasło, datę wygaśnięcia, etykietę linku albo prawo edycji."""
    expires: date | str | None = "" if payload.clear_expiration else payload.expires
    if isinstance(expires, date) and expires <= date.today():
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, "Data wygaśnięcia musi być w przyszłości.")
    return await _call(
        request,
        lambda cloud: cloud.update_share(
            share_id, payload.password, expires, payload.label, allow_edit=payload.allow_edit
        ),
    )


@router.delete("/udostepnienia/{share_id}")
async def delete_share(share_id: str, request: Request) -> dict[str, bool]:
    """Usuwa link publiczny."""
    await _call(request, lambda cloud: cloud.delete_share(share_id))
    return {"ok": True}


# --- przesyłanie ---


def _body(request: Request) -> AsyncIterator[bytes]:
    return request.stream()


def _znacznik(etag: str) -> str:
    """ETag w postaci nagłówka: WebDAV zwraca go w cudzysłowie, opis pliku – bez."""
    etag = etag.strip()
    return etag if not etag or etag.startswith(('"', "W/")) else f'"{etag}"'


async def _wersja_chmury(cloud: CloudService, path: str, wpis: dict[str, Any]) -> str | None:
    """Treść pliku tekstowego z chmury (≤ 5 MB) do widoku różnic; inaczej ``None``."""
    rozmiar = wpis.get("size")
    if not plik_tekstowy(wpis.get("mime") or "", wpis.get("name") or "") or (
        rozmiar is not None and rozmiar > LIMIT_TEKSTU_B
    ):
        return None
    odpowiedz = await cloud.open_download(path)
    try:
        czesci: list[bytes] = []
        wczytane = 0
        async for kawalek in odpowiedz.aiter_bytes():
            wczytane += len(kawalek)
            if wczytane > LIMIT_TEKSTU_B:
                return None
            czesci.append(kawalek)
    finally:
        await odpowiedz.aclose()
    return b"".join(czesci).decode("utf-8", errors="replace")


_SHA256 = re.compile(r'^"?([0-9a-fA-F]{64})"?$')


async def _konflikt(cloud: CloudService, sciezka: str, sha256: str | None = None) -> JSONResponse:
    """Odpowiedź 412: aktualny stan pliku w chmurze (tekst do widoku różnic, skrót, ETag)."""
    wpis = await cloud.stat(sciezka)
    znacznik = _znacznik(wpis.get("etag") or "")
    return JSONResponse(
        {"wersja_serwera": await _wersja_chmury(cloud, sciezka, wpis), "sha256": sha256, "etag": znacznik},
        status_code=status.HTTP_412_PRECONDITION_FAILED,
        headers={"ETag": znacznik, "Cache-Control": "no-store"},
    )


async def _skrot_z_chmury(cloud: CloudService, path: str) -> str:
    """SHA-256 bieżącej zawartości pliku w chmurze (liczony strumieniowo)."""
    odpowiedz = await cloud.open_download(path)
    skrot = hashlib.sha256()
    try:
        async for kawalek in odpowiedz.aiter_bytes():
            skrot.update(kawalek)
    finally:
        await odpowiedz.aclose()
    return skrot.hexdigest()


@router.put("/plik", response_model=None)
async def upload_file(request: Request, path: str) -> Response:
    """Zapisuje mały plik jednym żądaniem (treść żądania = zawartość pliku).

    Bez ``If-Match`` plik jest nadpisywany bez sprawdzania (Nextcloud zachowuje poprzednią
    wersję). Z ``If-Match`` zapis jest warunkowy: gdy plik zmienił się w chmurze,
    odpowiedź to 412 z aktualną wersją (``wersja_serwera``, ``sha256`` i ``etag``).
    Znacznik może być ETagiem WebDAV (z nagłówka ``ETag`` przy pobraniu) albo skrótem
    SHA-256 wczytanej treści (tak zapisuje wspólny podgląd plików); w drugim przypadku
    serwer porównuje skrót z bieżącą zawartością, a sam zapis warunkuje ETagiem odczytanym
    przed porównaniem, więc zmiana w trakcie też kończy się 412.
    """
    length = _length(request)
    if length is not None and length > MAX_CHUNK_BYTES:
        raise HTTPException(status.HTTP_413_CONTENT_TOO_LARGE, "Duże pliki przesyłaj kawałkami.")
    warunek = (request.headers.get("if-match") or "").strip()

    async def run(cloud: CloudService) -> Response:
        if not warunek:
            await cloud.put(path, _body(request), length)
        else:
            sciezka = clean_path(path)
            check_name(PurePosixPath(sciezka).name)
            znacznik = warunek
            skrot = _SHA256.match(warunek)
            if skrot:
                znacznik = _znacznik((await cloud.stat(sciezka)).get("etag") or "")
                aktualny = await _skrot_z_chmury(cloud, sciezka)
                if aktualny != skrot.group(1).lower():
                    return await _konflikt(cloud, sciezka, aktualny)
            naglowki = {"If-Match": znacznik} if znacznik else {}
            if length is not None:
                naglowki["Content-Length"] = str(length)
            odpowiedz = await cloud.http.put(cloud.url(sciezka), content=_body(request), headers=naglowki)
            if odpowiedz.status_code == 412:
                return await _konflikt(cloud, sciezka)
            cloud._check(odpowiedz, "zapis", sciezka)
        wpis = await cloud.stat(path)
        naglowki_odp = {"Cache-Control": "no-store"}
        if wpis.get("etag"):
            naglowki_odp["ETag"] = _znacznik(wpis["etag"])
        return JSONResponse(wpis, headers=naglowki_odp)

    return await _call(request, run)


@router.post("/przesylanie", status_code=status.HTTP_201_CREATED)
async def upload_start(payload: UploadStart, request: Request) -> dict[str, str]:
    """Rozpoczyna przesyłanie kawałkami; zwraca identyfikator przesyłania."""
    upload_id = f"nexus-{secrets.token_hex(12)}"
    await _call(request, lambda cloud: cloud.upload_start(upload_id, payload.path))
    return {"upload_id": upload_id}


@router.put("/przesylanie/{upload_id}/{number}")
async def upload_chunk(upload_id: str, number: int, request: Request, path: str) -> dict[str, bool]:
    """Przyjmuje kawałek pliku (numeracja od 1) i przekazuje go do chmury."""
    length = _length(request)
    if length is None:
        raise HTTPException(status.HTTP_411_LENGTH_REQUIRED, "Brak nagłówka Content-Length.")
    if length > MAX_CHUNK_BYTES:
        raise HTTPException(status.HTTP_413_CONTENT_TOO_LARGE, "Kawałek jest za duży (najwyżej 100 MB).")
    await _call(request, lambda cloud: cloud.upload_chunk(upload_id, number, path, _body(request), length))
    return {"ok": True}


@router.post("/przesylanie/{upload_id}/zakoncz")
async def upload_finish(upload_id: str, payload: UploadFinish, request: Request) -> dict[str, Any]:
    """Składa przesłane kawałki w plik."""
    return await _call(
        request, lambda cloud: cloud.upload_finish(upload_id, payload.path, payload.size, payload.mtime)
    )


@router.delete("/przesylanie/{upload_id}")
async def upload_abort(upload_id: str, request: Request) -> dict[str, bool]:
    """Anuluje przesyłanie i usuwa przesłane kawałki."""
    await _call(request, lambda cloud: cloud.upload_abort(upload_id))
    return {"ok": True}


# --- plik z chmury do rozmowy ---


async def _przestrzen_konta(settings: Settings, owner: uuid.UUID) -> tuple[int, Limity]:
    """Przydział przestrzeni planu konta w bajtach i limity, z których wynika (komunikat)."""
    limity = await limity_uzytkownika(settings, owner)
    return limity.przestrzen_mb * 1024 * 1024, limity


async def _import(
    request: Request,
    cloud: CloudService,
    path: str,
    conversation_id: uuid.UUID | None,
    *,
    przydzial: int,
    zajete: int,
    limity: Limity,
) -> StoredFile:
    settings = _settings(request)
    storage: FileStorage = request.app.state.storage
    entry = await cloud.stat(path)
    if entry["type"] != "file":
        raise CloudError(400, f"{entry['name']} jest folderem – wybierz pliki.")
    limit = settings.upload_limit_mb * 1024 * 1024
    if (entry["size"] or 0) > limit:
        raise CloudError(413, f"{entry['name']} przekracza limit {settings.upload_limit_mb} MB.")
    # Plik z chmury zajmuje magazyn Nexusa tak samo jak wgrany z dysku, więc liczy się
    # do przydziału planu. Bez tego import omijał limit przestrzeni.
    if przydzial > 0 and zajete + (entry["size"] or 0) > przydzial:
        raise CloudError(413, komunikat_braku_miejsca(limity, zajete, entry["name"]))
    name = safe_filename(entry["name"])
    settings.work_dir.mkdir(parents=True, exist_ok=True)
    directory = Path(tempfile.mkdtemp(prefix="chmura_", dir=settings.work_dir))
    target = directory / name
    try:
        response = await cloud.open_download(entry["path"])
        written = 0
        try:
            with target.open("wb") as handle:
                async for chunk in response.aiter_bytes():
                    written += len(chunk)
                    if written > limit:
                        raise CloudError(
                            413, f"{entry['name']} przekracza limit {settings.upload_limit_mb} MB."
                        )
                    await asyncio.to_thread(handle.write, chunk)
        finally:
            await response.aclose()
        file_id, relative, size, digest = await asyncio.to_thread(storage.import_file, target, name)
    finally:
        await asyncio.to_thread(lambda: [p.unlink(missing_ok=True) for p in directory.iterdir()])
        directory.rmdir()
    return StoredFile(
        id=file_id,
        conversation_id=conversation_id,
        origin="cloud",
        name=name,
        mime=guess_mime(name),
        size=size,
        sha256=digest,
        storage_path=relative,
        meta={"description": f"Z chmury: {entry['path']}", "cloud_path": entry["path"]},
    )


@router.post("/do-rozmowy")
async def to_conversation(payload: ToConversation, request: Request) -> dict[str, Any]:
    """Dołącza pliki z chmury do rozmowy (nowej albo wskazanej) i opcjonalnie wysyła wiadomość.

    Z ``tylko_pliki=true`` i bez ``conversation_id`` rozmowa nie powstaje: pliki są importowane jako
    pliki konta bez rozmowy, tak jak wgrane z dysku przed pierwszą wiadomością, a przypina je
    do rozmowy wysłanie wiadomości z ich identyfikatorami. Pozostałe wywołania działają jak dotąd
    (bez ``conversation_id`` powstaje nowa rozmowa).
    """
    database: Database = request.app.state.database
    wlasciciel_konta = (await require_session(request)).owner_id
    if payload.conversation_id is not None:
        async with database.session() as session:
            rozmowa = await session.get(Conversation, payload.conversation_id)
        # Cudza rozmowa odpowiada tak samo jak nieistniejąca: sam identyfikator nie może
        # wystarczyć do dołożenia plików do rozmowy innego konta.
        if rozmowa is None or rozmowa.owner_id != wlasciciel_konta:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "Nie znaleziono rozmowy.")

    async def run(cloud: CloudService) -> list[StoredFile]:
        przydzial, limity = await _przestrzen_konta(request.app.state.settings, wlasciciel_konta)
        zajete = await zajete_miejsce(database, wlasciciel_konta)
        pobrane: list[StoredFile] = []
        for path in payload.paths:
            rekord = await _import(
                request,
                cloud,
                path,
                payload.conversation_id,
                przydzial=przydzial,
                zajete=zajete,
                limity=limity,
            )
            zajete += rekord.size
            pobrane.append(rekord)
        return pobrane

    records = await _call(request, run)
    conversation_id = payload.conversation_id
    if conversation_id is None and not payload.tylko_pliki:
        created = await conversations.create_conversation(
            conversations.CreateConversation(), request, wlasciciel_konta
        )
        conversation_id = uuid.UUID(created["id"])
    async with database.session() as session:
        for record in records:
            record.conversation_id = conversation_id
            # Bez tego plik z przestrzeni klienta zapisywał się na koncie domyślnym
            # (właściciela instalacji) i trafiał do cudzego wykazu plików.
            record.owner_id = wlasciciel_konta
            session.add(record)
    run_id = None
    if payload.send and not payload.tylko_pliki:
        names = ", ".join(record.name for record in records)
        text = (
            payload.text.strip() or f"Przeanalizuj plik{'i' if len(records) > 1 else ''} z chmury: {names}."
        )
        result = await conversations.send_message(
            conversation_id,
            conversations.SendMessage(text=text, file_ids=[record.id for record in records]),
            request,
            wlasciciel_konta,
        )
        run_id = result["run_id"]
    return {
        "conversation_id": str(conversation_id) if conversation_id else None,
        "run_id": run_id,
        "files": [file_payload(record) for record in records],
    }


# --- synchronizacja ---


@router.get("/synchronizacja")
async def sync_info(request: Request) -> dict[str, Any]:
    """Adres serwera dla aplikacji Nextcloud (Windows, Android, iOS) z kodem QR.

    Tylko dla właściciela instalacji: konto Nextcloud jest jedno i należy do niego. Klient
    dostawał tu login ``admin``, którym nie zaloguje się i którego nie powinien znać.
    """
    owner = (await require_session(request)).owner_id
    uzytkownik = _settings(request).chmura_user
    if owner != ADMIN_OWNER:
        try:
            konto = await _konto_chmury(
                request, owner, getattr(request.app.state, "cloud_transport", None), odswiez=True
            )
        except CloudError as blad:
            raise HTTPException(blad.status, str(blad)) from blad
        if konto is None:
            raise HTTPException(
                status.HTTP_403_FORBIDDEN,
                "Synchronizacja z komputerem i telefonem jest w planach Professional i Ultra AI. "
                "Plan zmienisz w module Twój plan.",
            )
        uzytkownik = konto.uid
    settings = _settings(request)
    server = (settings.chmura_public_url or DEFAULT_PUBLIC_CLOUD).rstrip("/")
    qr = segno.make(server, error="m")
    return {
        "server_url": server,
        "user": uzytkownik,
        "qr": qr.svg_data_uri(scale=6, border=2, dark="#111113", light="#ffffff"),
        "webdav_url": f"{server}/remote.php/dav/files/{uzytkownik}/",
        "clients": {
            "windows": "https://nextcloud.com/install/#install-clients",
            "android": "https://play.google.com/store/apps/details?id=com.nextcloud.client",
            "android_fdroid": "https://f-droid.org/packages/com.nextcloud.client/",
            "ios": "https://apps.apple.com/app/nextcloud/id1125420102",
        },
    }

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
