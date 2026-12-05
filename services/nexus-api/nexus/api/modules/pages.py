# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/api/modules/pages.py
# Responsibility:   Implements pages.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Twórca stron: zarządzanie stronami, podgląd szkicu i publikacja pod ``/s/<adres>/``.

Strony użytkownika są serwowane z osobną, restrykcyjną polityką CSP z dyrektywą ``sandbox``:
dokument dostaje nieprzezroczyste pochodzenie, więc jego skrypty nie mają dostępu do ciasteczek,
magazynu ani API aplikacji. Podgląd szkicu działa przez podpisany, wygasający adres
``/api/pages/<adres>/podglad/<token>/…`` wydawany wyłącznie zalogowanemu użytkownikowi
(osadzony w interfejsie w ramce ``iframe sandbox`` bez ``allow-same-origin``).
"""

from __future__ import annotations

import asyncio
import base64
import hashlib
import hmac
import os
import re
import secrets
import time
import unicodedata
import uuid
from pathlib import Path
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Request, status
from fastapi.responses import FileResponse, RedirectResponse, Response
from pydantic import BaseModel, Field

from nexus import audit as audyt
from nexus.api.auth import audytuj, require_session, wlasciciel
from nexus.creative.pages import SiteError, SiteStore, check_address, site_store
from nexus.db import Conversation, Database
from nexus.payments import publishing as publikacja
from nexus.payments.permissions import LimitPrzekroczony
from nexus.storage import guess_mime

PREVIEW_TTL_SECONDS = 12 * 3600
SITE_CSP = (
    "sandbox allow-scripts allow-forms allow-popups allow-popups-to-escape-sandbox allow-modals "
    "allow-downloads; default-src 'self' https: data: blob:; "
    "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://unpkg.com https://cdn.jsdelivr.net "
    "https://cdnjs.cloudflare.com https://esm.sh https://cdn.tailwindcss.com; "
    "style-src 'self' 'unsafe-inline' https:; img-src 'self' https: data: blob:; "
    "font-src 'self' https: data:; media-src 'self' https: data: blob:; connect-src https:; "
    "frame-src https:; worker-src 'none'; "
    "object-src 'none'; base-uri 'self'; form-action https:; frame-ancestors 'self'"
)
TEXT_TYPES = {
    ".html": "text/html; charset=utf-8",
    ".htm": "text/html; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".mjs": "text/javascript; charset=utf-8",
    ".json": "application/json",
    ".svg": "image/svg+xml",
    ".txt": "text/plain; charset=utf-8",
    ".md": "text/plain; charset=utf-8",
    ".xml": "application/xml",
    ".csv": "text/plain; charset=utf-8",
    ".webmanifest": "application/manifest+json",
}
TRANSLITERATION = str.maketrans("ąćęłńóśźżĄĆĘŁŃÓŚŹŻ", "acelnoszzACELNOSZZ")

api = APIRouter(prefix="/api/pages", tags=["strony"], dependencies=[Depends(require_session)])
public = APIRouter(tags=["strony"])


class NewSite(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    address: str | None = Field(None, max_length=48)
    description: str = Field("", max_length=4000)


class SiteUpdate(BaseModel):
    title: str | None = Field(None, min_length=1, max_length=200)
    description: str | None = Field(None, max_length=4000)


class VersionNote(BaseModel):
    note: str = Field("", max_length=300)


def slugify(text: str) -> str:
    """Adres strony z tytułu: ``Kawiarnia Pod Lipą`` → ``kawiarnia-pod-lipa``."""
    value = unicodedata.normalize("NFKD", text.translate(TRANSLITERATION))
    value = value.encode("ascii", "ignore").decode("ascii").lower()
    value = re.sub(r"[^a-z0-9]+", "-", value).strip("-")[:48].strip("-")
    return value or "strona"


def _store(request: Request, owner: uuid.UUID | None = None) -> SiteStore:
    """Magazyn stron zawężony do konta żądania; bez konta — wyłącznie serwowanie publikacji."""
    return site_store(request.app.state.settings, owner)


def _error(error: SiteError) -> HTTPException:
    missing = "nie istnieje" in str(error)
    return HTTPException(status.HTTP_404_NOT_FOUND if missing else 422, str(error))


def _preview_key(store: SiteStore) -> bytes:
    """Klucz podpisu adresów podglądu (plik 600 w katalogu stron, tworzony raz)."""
    path = store.root / ".klucz"
    try:
        return path.read_bytes()
    except FileNotFoundError:
        store.root.mkdir(parents=True, exist_ok=True)
        key = secrets.token_bytes(32)
        try:
            descriptor = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
        except FileExistsError:
            return path.read_bytes()
        with os.fdopen(descriptor, "wb") as handle:
            handle.write(key)
        return key


def _signature(key: bytes, address: str, expires: int) -> str:
    digest = hmac.new(key, f"{address}:{expires}".encode(), hashlib.sha256).digest()
    return base64.urlsafe_b64encode(digest[:24]).decode("ascii")


def preview_token(store: SiteStore, address: str, now: float | None = None) -> str:
    """Podpisany token podglądu szkicu ważny ``PREVIEW_TTL_SECONDS``."""
    expires = int((now or time.time()) + PREVIEW_TTL_SECONDS)
    return f"{expires}.{_signature(_preview_key(store), address, expires)}"


def check_preview_token(store: SiteStore, address: str, token: str, now: float | None = None) -> bool:
    """Czy token podglądu jest ważny dla tej strony."""
    expires_text, _, signature = token.partition(".")
    if not expires_text.isdigit() or int(expires_text) < (now or time.time()):
        return False
    return hmac.compare_digest(signature, _signature(_preview_key(store), address, int(expires_text)))


def _site_payload(store: SiteStore, meta: dict[str, Any]) -> dict[str, Any]:
    address = meta["address"]
    return {
        "address": address,
        "title": meta.get("title", address),
        "description": meta.get("description", ""),
        "created_at": meta.get("created_at"),
        "updated_at": meta.get("updated_at"),
        "published_at": meta.get("published_at"),
        "published_version": meta.get("published_version"),
        "publish_request": meta.get("publish_request"),
        # Termin wycofania publikacji ponad limit planu (``platnosci.publikacja``), zwykle brak.
        "wycofanie_po": meta.get("wycofanie_po"),
        "conversation_id": meta.get("conversation_id"),
        "versions": list(reversed(meta.get("versions", []))),
        "public_url": f"/s/{address}/",
    }


async def _new_conversation(request: Request, address: str, title: str) -> str:
    database: Database = request.app.state.database
    conversation = Conversation(
        owner_id=(await require_session(request)).owner_id,
        title=f"Strona: {title}"[:200],
        meta={"mode": "strona", "site": address},
    )
    async with database.session() as session:
        session.add(conversation)
    return str(conversation.id)


# Opisy branż po polsku: katalog presetów podaje nazwy techniczne („law-firm”), a w module
# Strony ma stać nazwa, którą człowiek rozpozna. Presety spoza wykazu pokazujemy pod ich
# własną nazwą — nowy preset na serwerze pojawia się na liście bez zmiany w kodzie.
NAZWY_PRESETOW: dict[str, str] = {
    "agency": "Agencja i studio",
    "ecommerce-showcase": "Sklep i katalog produktów",
    "education": "Szkoła, kursy i szkolenia",
    "institution": "Instytucja publiczna",
    "law-firm": "Kancelaria prawna",
    "legal-portal": "Portal prawny",
    "local-services": "Usługi lokalne",
    "medical": "Gabinet i przychodnia",
    "personal-brand": "Marka osobista i portfolio",
    "real-estate": "Nieruchomości",
    "restaurant": "Restauracja i gastronomia",
    "saas": "Produkt cyfrowy i SaaS",
}


@api.get("/kit")
async def kit_catalog(_: None = Depends(require_session)) -> dict[str, Any]:
    """Presety i motywy zestawu Danaco Web Kit — do wyboru przy zakładaniu strony.

    Moduł Strony pokazywał wyłącznie pusty formularz „tytuł i opis”, choć na serwerze stoi
    zestaw z presetami branżowymi i motywami. Lista jest tylko do odczytu: samą witrynę
    z presetu albo szablonu buduje agent w rozmowie strony (run_program z plikami strony).
    Pozycje podają ``sciezka`` — katalog na tym serwerze (układ programów rozstrzyga
    ``sciezki_programow``), który aplikacja wpisuje agentowi do polecenia.
    """
    from nexus.tools import kit_www

    if not kit_www.KIT.is_dir():
        return {"dostepny": False, "presety": [], "motywy": [], "szablony": []}
    presety = [
        {
            "preset": pozycja["preset"],
            "nazwa": NAZWY_PRESETOW.get(pozycja["preset"], pozycja["preset"].replace("-", " ")),
            "opis": pozycja["opis"],
            "sciezka": str(kit_www.KIT / "presets" / pozycja["preset"]),
        }
        for pozycja in await asyncio.to_thread(kit_www._presety)
    ]
    motywy = await asyncio.to_thread(kit_www._lista_katalogow, kit_www.KIT / "themes")
    # Kolekcja szablonów otwartych: pokazujemy wyłącznie te z gotową, zbudowaną witryną —
    # z nich agent układa stronę od ręki (pliki ``witryna/`` przez run_program).
    kolekcja = await asyncio.to_thread(kit_www._kolekcja)
    szablony = [
        {
            "id": pozycja["id"],
            "nazwa": pozycja["nazwa"],
            "charakter": pozycja.get("charakter") or [],
            "podstrony": pozycja.get("liczba_stron") or 0,
            "licencja": pozycja.get("licencja") or "",
            "sciezka": str(kit_www.KOLEKCJA / "szablony" / pozycja["id"]),
        }
        for pozycja in kolekcja["szablony"]
        if pozycja.get("gotowa_witryna") and pozycja.get("id")
    ]
    return {"dostepny": True, "presety": presety, "motywy": motywy, "szablony": szablony}


@api.get("/_publication")
async def publication_state(request: Request, owner: uuid.UUID = Depends(wlasciciel)) -> dict[str, Any]:
    """Ile stron konto może mieć opublikowanych naraz i ile ma (``limit`` = null — bez limitu).

    Podkreślnik w ścieżce: adres strony go nie dopuszcza, więc trasa nie zasłania strony
    o adresie „publikacja” (``GET /api/pages/{adres}``).
    """
    return await publikacja.stan_publikacji(request.app.state.settings, request.app.state.database, owner)


@api.get("")
async def list_sites(request: Request, owner: uuid.UUID = Depends(wlasciciel)) -> list[dict[str, Any]]:
    """Strony użytkownika (od ostatnio zmienianej)."""
    store = _store(request, owner)
    return [_site_payload(store, meta) for meta in await asyncio.to_thread(store.list_sites)]


@api.post("", status_code=status.HTTP_201_CREATED)
async def create_site(
    payload: NewSite, request: Request, owner: uuid.UUID = Depends(wlasciciel)
) -> dict[str, Any]:
    """Zakłada stronę (z rozmową w trybie ``strona``); adres powstaje z tytułu, gdy go nie podano."""
    store = _store(request, owner)
    try:
        if payload.address:
            address = check_address(payload.address)
        else:
            base = slugify(payload.title)
            address, counter = base, 2
            while store.exists(address) or store.draft_dir(address).exists():
                address = f"{base[:44]}-{counter}"
                counter += 1
        meta = await asyncio.to_thread(store.create, address, payload.title, payload.description)
    except SiteError as error:
        exists = "już istnieje" in str(error)
        raise HTTPException(status.HTTP_409_CONFLICT if exists else 422, str(error)) from error
    conversation_id = await _new_conversation(request, address, meta["title"])
    meta = store.update_meta(address, conversation_id=conversation_id)
    return _site_payload(store, meta)


@api.get("/{address}")
async def get_site(address: str, request: Request, owner: uuid.UUID = Depends(wlasciciel)) -> dict[str, Any]:
    """Strona z listą plików szkicu i adresem podglądu."""
    store = _store(request, owner)
    try:
        meta = store.meta(address)
        files = await asyncio.to_thread(store.list_files, address)
    except SiteError as error:
        raise _error(error) from error
    token = preview_token(store, meta["address"])
    return {
        **_site_payload(store, meta),
        "files": files,
        "preview_url": f"/api/pages/{meta['address']}/preview/{token}/",
    }


@api.patch("/{address}")
async def update_site(
    address: str, payload: SiteUpdate, request: Request, owner: uuid.UUID = Depends(wlasciciel)
) -> dict[str, Any]:
    """Zmienia tytuł lub opis strony."""
    store = _store(request, owner)
    values = {key: value.strip() for key, value in payload.model_dump(exclude_none=True).items()}
    try:
        meta = store.update_meta(address, **values)
    except SiteError as error:
        raise _error(error) from error
    return _site_payload(store, meta)


@api.delete("/{address}")
async def delete_site(
    address: str, request: Request, owner: uuid.UUID = Depends(wlasciciel)
) -> dict[str, bool]:
    """Usuwa stronę (szkic, wersje i publikację). Rozmowa zostaje w historii."""
    store = _store(request, owner)
    try:
        await asyncio.to_thread(store.delete_site, address)
    except SiteError as error:
        raise _error(error) from error
    return {"ok": True}


@api.post("/{address}/conversation")
async def site_conversation(
    address: str, request: Request, owner: uuid.UUID = Depends(wlasciciel)
) -> dict[str, str]:
    """Rozmowa edycji strony – istniejąca albo nowa, gdy poprzednią usunięto."""
    store = _store(request, owner)
    try:
        meta = store.meta(address)
    except SiteError as error:
        raise _error(error) from error
    current = meta.get("conversation_id")
    if current:
        database: Database = request.app.state.database
        async with database.session() as session:
            if await session.get(Conversation, uuid.UUID(current)) is not None:
                return {"conversation_id": current}
    conversation_id = await _new_conversation(request, meta["address"], meta.get("title", address))
    store.update_meta(address, conversation_id=conversation_id)
    return {"conversation_id": conversation_id}


@api.get("/{address}/files/{path:path}")
async def read_site_file(
    address: str, path: str, request: Request, owner: uuid.UUID = Depends(wlasciciel)
) -> dict[str, str]:
    """Treść pliku tekstowego szkicu (podgląd kodu)."""
    try:
        content = await asyncio.to_thread(_store(request, owner).read_text, address, path)
    except SiteError as error:
        raise _error(error) from error
    return {"path": path, "content": content}


@api.post("/{address}/versions", status_code=status.HTTP_201_CREATED)
async def save_version(
    address: str, payload: VersionNote, request: Request, owner: uuid.UUID = Depends(wlasciciel)
) -> dict[str, Any]:
    """Zapisuje bieżący szkic jako wersję."""
    try:
        return await asyncio.to_thread(_store(request, owner).snapshot, address, payload.note)
    except SiteError as error:
        raise _error(error) from error


@api.post("/{address}/versions/{version_id}/restore")
async def restore_version(
    address: str, version_id: str, request: Request, owner: uuid.UUID = Depends(wlasciciel)
) -> dict[str, Any]:
    """Przywraca szkic z wersji (bieżący stan zostaje zapisany jako wersja)."""
    store = _store(request, owner)
    try:
        meta = await asyncio.to_thread(store.restore, address, version_id)
    except SiteError as error:
        raise _error(error) from error
    return _site_payload(store, meta)


@api.post("/{address}/publish")
async def publish_site(
    address: str, request: Request, owner: uuid.UUID = Depends(wlasciciel)
) -> dict[str, Any]:
    """Publikuje bieżący szkic pod ``/s/<adres>/`` (akcja użytkownika potwierdzona w interfejsie).

    Przy włączonej kontroli planu (``DANACO_NEXUS_1_PAGES_LIMITS``) publikacja ponad limit dostaje 402.
    """
    store = _store(request, owner)
    try:
        store.meta(address)
        await publikacja.sprawdz_publikacje(
            request.app.state.settings, request.app.state.database, owner, address
        )
        meta = await asyncio.to_thread(store.publish, address)
    except SiteError as error:
        raise _error(error) from error
    except LimitPrzekroczony as error:
        await audytuj(request, audyt.STRONA_OPUBLIKOWANA, owner, address, wynik="odmowa")
        raise HTTPException(status.HTTP_402_PAYMENT_REQUIRED, str(error)) from error
    await audytuj(request, audyt.STRONA_OPUBLIKOWANA, owner, address)
    return _site_payload(store, meta)


@api.post("/{address}/withdraw")
async def unpublish_site(
    address: str, request: Request, owner: uuid.UUID = Depends(wlasciciel)
) -> dict[str, Any]:
    """Wycofuje publikację strony."""
    store = _store(request, owner)
    try:
        meta = await asyncio.to_thread(store.unpublish, address)
    except SiteError as error:
        raise _error(error) from error
    await audytuj(request, audyt.STRONA_WYCOFANA, owner, address)
    return _site_payload(store, meta)


@api.post("/{address}/reject-publications")
async def reject_publish_request(
    address: str, request: Request, owner: uuid.UUID = Depends(wlasciciel)
) -> dict[str, Any]:
    """Odrzuca prośbę asystenta o publikację."""
    store = _store(request, owner)
    try:
        meta = store.update_meta(address, publish_request=None)
    except SiteError as error:
        raise _error(error) from error
    return _site_payload(store, meta)


# --- serwowanie stron (bez sesji aplikacji) ------------------------------------------------------


NARZEDZIA_PODGLADU = "/preview/tools.js"
_ZNACZNIK_HEAD = re.compile(r"<head(?:\s[^>]*)?>", re.IGNORECASE)
_ZNACZNIK_HTML = re.compile(r"<html(?:\s[^>]*)?>", re.IGNORECASE)


_SKRYPT_WLASNY = re.compile(
    r"<script\b(?P<atrybuty>[^>]*?(?<![\w-])src\s*=\s*[\"'](?![a-z][a-z0-9+.-]*:|//)[^\"']*[\"'][^>]*)>",
    re.IGNORECASE,
)


def _skrypt_z_cors(trafienie: re.Match[str]) -> str:
    if re.search(r"\bcrossorigin\b", trafienie["atrybuty"], re.IGNORECASE):
        return trafienie[0]
    return f'<script{trafienie["atrybuty"]} crossorigin="anonymous">'


def _z_narzedziami(kod: str) -> str:
    """Wstawia skrypt narzędzi inspekcji na początek `<head>`, by złapał błędy dalszych skryptów.

    Dokument w piaskownicy ma pochodzenie „null”, więc skrypty z tego samego serwera są dla
    przeglądarki obce i ich błędy tracą plik i wiersz („Script error.”). Własnym skryptom
    (adres względny) dopisujemy `crossorigin="anonymous"` – pliki strony niosą CORS.
    """
    kod = _SKRYPT_WLASNY.sub(_skrypt_z_cors, kod)
    znacznik = f'<script src="{NARZEDZIA_PODGLADU}"></script>'
    for wzorzec in (_ZNACZNIK_HEAD, _ZNACZNIK_HTML):
        trafienie = wzorzec.search(kod)
        if trafienie:
            return kod[: trafienie.end()] + znacznik + kod[trafienie.end() :]
    return znacznik + kod


class PlikZDeskryptora(FileResponse):
    """Plik wysyłany z otwartego deskryptora (``/proc/self/fd``): podmiana ścieżki go nie zmieni."""

    def __init__(self, fd: int, **ustawienia: Any) -> None:
        self._fd = fd
        super().__init__(f"/proc/self/fd/{fd}", **ustawienia)

    async def __call__(self, scope: Any, receive: Any, send: Any) -> None:
        try:
            await super().__call__(scope, receive, send)
        finally:
            os.close(self._fd)


def _site_response(
    path: Path,
    status_code: int = 200,
    cache: str = "no-cache",
    narzedzia: bool = False,
    fd: int | None = None,
) -> Response:
    """Odpowiedź z plikiem strony.

    `narzedzia=True` (wyłącznie tryb podglądu, nigdy strona opublikowana) wstrzykuje do
    dokumentów HTML skrypt narzędzi inspekcji. Nagłówki, w tym `SITE_CSP` z piaskownicą bez
    `allow-same-origin`, pozostają takie same: skrypt jest własny (`script-src 'self'`).
    `fd` — otwarty deskryptor pliku `path`: odpowiedź czyta z niego i go zamyka.
    """
    media_type = TEXT_TYPES.get(path.suffix.lower()) or guess_mime(path.name)
    headers = {
        "Content-Security-Policy": SITE_CSP,
        "X-Frame-Options": "SAMEORIGIN",
        "Cache-Control": cache,
        "Referrer-Policy": "no-referrer",
        "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
        "Cross-Origin-Opener-Policy": "same-origin",
        # Dokument w piaskownicy ma pochodzenie „null”: skrypty modułowe, czcionki i fetch
        # własnych plików strony wymagają CORS. Treść strony nie zależy od ciasteczek.
        "Access-Control-Allow-Origin": "*",
    }
    if narzedzia and path.suffix.lower() in (".html", ".htm"):
        if fd is None:
            dane = path.read_bytes()
        else:
            with os.fdopen(fd, "rb") as plik:
                dane = plik.read()
        return Response(
            _z_narzedziami(dane.decode("utf-8", errors="replace")),
            status_code=status_code,
            media_type=media_type,
            headers={**headers, "Cache-Control": "no-store"},
        )
    if fd is not None:
        return PlikZDeskryptora(fd, status_code=status_code, media_type=media_type, headers=headers)
    return FileResponse(path, status_code=status_code, media_type=media_type, headers=headers)


def _not_found() -> Response:
    return Response(
        "Nie znaleziono strony.",
        status_code=status.HTTP_404_NOT_FOUND,
        media_type="text/plain; charset=utf-8",
        headers={"Content-Security-Policy": SITE_CSP, "Cache-Control": "no-cache"},
    )


def _katalog_bez_kreski(store: SiteStore, address: str, path: str, published: bool) -> bool:
    """Czy adres wskazuje katalog podstrony, a w adresie brakuje kreski na końcu.

    Witryny w układzie katalogowym mają odsyłacze bez kreski („/cennik”). Pod takim
    adresem przeglądarka bierze ostatni człon za plik i liczy ścieżki względne od katalogu
    wyżej — podstrona otwiera się bez stylów i bez menu. Przekierowanie na adres z kreską
    ustawia właściwy punkt odniesienia raz dla wszystkich takich witryn.
    """
    if not path or path.endswith("/") or "." in path.rsplit("/", 1)[-1]:
        return False
    try:
        base = store.published_dir(address) if published else store.draft_dir(address)
        katalog = (base / path).resolve()
    except (SiteError, OSError):
        return False
    return (
        katalog.is_dir()
        and katalog.is_relative_to(base.resolve())
        and (katalog / "index.html").is_file()
    )


def _serve(
    store: SiteStore, address: str, path: str, published: bool, narzedzia: bool = False
) -> Response:
    try:
        address = check_address(address)
    except SiteError:
        return _not_found()
    if published and not store.published_dir(address).is_dir():
        return _not_found()
    cache = "public, max-age=300" if published else "no-store"
    if published and _katalog_bez_kreski(store, address, path, published):
        return RedirectResponse(
            f"/s/{address}/{path}/", status_code=status.HTTP_308_PERMANENT_REDIRECT
        )
    found = store.resolve(address, path, published=published)
    if found is not None:
        return _site_response(found, cache=cache, narzedzia=narzedzia and not published)
    missing_page = store.resolve(address, "404.html", published=published)
    if missing_page is not None:
        return _site_response(
            missing_page, status.HTTP_404_NOT_FOUND, cache=cache, narzedzia=narzedzia and not published
        )
    return _not_found()


@public.get("/s/{address}", include_in_schema=False)
async def published_root(address: str) -> Response:
    return RedirectResponse(f"/s/{address}/", status_code=status.HTTP_308_PERMANENT_REDIRECT)


@public.get("/s/{address}/{path:path}", include_in_schema=False)
async def published_file(address: str, path: str, request: Request) -> Response:
    """Opublikowana strona (publiczna)."""
    return await asyncio.to_thread(_serve, _store(request), address, path, True)


@public.get("/api/pages/{address}/preview/{token}/{path:path}", include_in_schema=False)
async def preview_file(
    address: str, token: str, path: str, request: Request, narzedzia: int = 0
) -> Response:
    """Szkic strony – tylko z ważnym tokenem wydanym zalogowanemu użytkownikowi.

    `?narzedzia=1` wstrzykuje skrypt narzędzi inspekcji (podgląd WWW w oknie aplikacji).
    """
    store = _store(request)
    if not check_preview_token(store, address.lower(), token):
        return Response(
            "Podgląd wygasł – odśwież stronę modułu.",
            status_code=status.HTTP_403_FORBIDDEN,
            media_type="text/plain; charset=utf-8",
        )
    return await asyncio.to_thread(_serve, store, address, path, False, narzedzia == 1)


router = APIRouter()
router.include_router(api)
router.include_router(public)

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
