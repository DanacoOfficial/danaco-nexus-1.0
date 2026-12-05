# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/api/files.py
# Responsibility:   Implements files.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""API plików: przesyłanie, pobieranie, miniatury."""

from __future__ import annotations

import asyncio
import hashlib
import io
import json
import os
import shutil
import subprocess
import tempfile
import uuid
from collections.abc import AsyncIterator
from pathlib import Path
from typing import Any
from urllib.parse import quote

import pymupdf
from fastapi import APIRouter, Depends, File, Form, HTTPException, Request, UploadFile, status
from fastapi.responses import FileResponse, JSONResponse, Response
from starlette.background import BackgroundTask

from nexus.api.auth import require_session, wlasciciel
from nexus.api.conversations import file_payload
from nexus.db import ADMIN_OWNER, Conversation, Database, StoredFile
from nexus.file_service import blokada_przestrzeni as _blokada_przestrzeni
from nexus.file_service import zajete_miejsce
from nexus.funnel.events import zapisz_zdarzenie
from nexus.payments.permissions import komunikat_braku_miejsca, limity_uzytkownika, opis_przestrzeni
from nexus.storage import FileStorage, guess_mime, safe_filename
from nexus.tools.common import open_image

router = APIRouter(prefix="/api/files", tags=["files"], dependencies=[Depends(require_session)])

THUMBNAIL_SIDE = 320
INLINE_MIME_PREFIXES = ("image/", "application/pdf", "text/plain", "audio/", "video/")
# Dokumenty, które przeglądarka wykonuje jak stronę (skrypt, odsyłacz zewnętrzny), nigdy
# nie wyświetlają się w oknie aplikacji — idą wyłącznie jako pobranie.
INLINE_ZABRONIONE = frozenset({"image/svg+xml", "image/svg", "text/html", "text/xml", "application/xml"})


#: Granice archiwum ZIP z zaznaczonych plików (Pliki i Chmura): liczba pozycji i suma rozmiarów.
ZIP_MAX_POZYCJI = 500
ZIP_MAX_BAJTOW = 1024 * 1024 * 1024


def nazwa_w_archiwum(nazwa: str, uzyte: set[str]) -> str:
    """Nazwa pozycji w ZIP bez kolizji: ``a.txt``, ``a (2).txt`` (wielkość liter bez znaczenia)."""
    stem, rozszerzenie = os.path.splitext(nazwa)
    kandydat, numer = nazwa, 1
    while kandydat.lower() in uzyte:
        numer += 1
        kandydat = f"{stem} ({numer}){rozszerzenie}"
    uzyte.add(kandydat.lower())
    return kandydat


def typ_nosnika(mime: str) -> str:
    """Sam typ nośnika, bez parametrów: ``image/svg+xml; charset=utf-8`` → ``image/svg+xml``."""
    return mime.split(";", 1)[0].strip().lower()


def _content_disposition(name: str, inline: bool) -> str:
    """Nagłówek Content-Disposition z nazwą w UTF-8 (RFC 6266 / RFC 5987)."""
    ascii_name = name.encode("ascii", "replace").decode("ascii").replace('"', "")
    kind = "inline" if inline else "attachment"
    return f"{kind}; filename=\"{ascii_name}\"; filename*=UTF-8''{quote(name)}"


async def _record(request: Request, file_id: uuid.UUID, owner: uuid.UUID) -> StoredFile:
    """Plik należący do ``owner``; cudzy plik daje 404 jak nieistniejący."""
    database: Database = request.app.state.database
    async with database.session() as session:
        record = await session.get(StoredFile, file_id)
    if record is None or record.owner_id != owner:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Nie znaleziono pliku.")
    return record


async def _sha_bez_zmian(request: Request, record: StoredFile) -> bool:
    """Czy rekord nadal ma tę samą sumę SHA-256 (nie nadpisano treści w międzyczasie)."""
    database: Database = request.app.state.database
    async with database.session() as session:
        aktualny = await session.get(StoredFile, record.id)
    return aktualny is not None and aktualny.sha256 == record.sha256


@router.post("", status_code=status.HTTP_201_CREATED)
async def upload(
    request: Request,
    file: UploadFile = File(...),
    conversation_id: uuid.UUID | None = Form(None),
    owner: uuid.UUID = Depends(wlasciciel),
) -> dict[str, Any]:
    """Przesyła plik (opcjonalnie od razu przypisany do rozmowy)."""
    settings = request.app.state.settings
    storage: FileStorage = request.app.state.storage
    database: Database = request.app.state.database
    if conversation_id is not None:
        async with database.session() as session:
            rozmowa = await session.get(Conversation, conversation_id)
            if rozmowa is None or rozmowa.owner_id != owner:
                raise HTTPException(status.HTTP_404_NOT_FOUND, "Nie znaleziono rozmowy.")
    # Przestrzeń rozstrzyga plan konta z Nexus Home, nie jedna wartość dla wszystkich.
    limity = await limity_uzytkownika(request.app.state.settings, owner)
    limit = limity.przestrzen_mb * 1024 * 1024
    zajete = await zajete_miejsce(database, owner)
    if limit > 0 and zajete >= limit:
        raise HTTPException(status.HTTP_413_CONTENT_TOO_LARGE, komunikat_braku_miejsca(limity, zajete))
    name = safe_filename(file.filename or "plik")
    zadeklarowany = typ_nosnika(file.content_type or "")
    # Zapis urywa się na granicy wolnego miejsca, a nie dopiero limitu jednego pliku: samo
    # „czy konto jest pełne” przepuszczało plik nawet 2 GB ponad przestrzeń planu.
    limit_pliku = settings.upload_limit_mb * 1024 * 1024
    limit_zapisu = min(limit_pliku, limit - zajete) if limit > 0 else limit_pliku
    try:
        file_id, relative, size, digest = await asyncio.to_thread(
            storage.save_stream, file.file, name, limit_zapisu
        )
    except ValueError as error:
        if limit_zapisu < limit_pliku:
            powod = komunikat_braku_miejsca(limity, zajete, name)
        else:
            powod = (
                "Plik jest za duży: jeden plik może mieć najwyżej "
                f"{opis_przestrzeni(settings.upload_limit_mb)}."
            )
        raise HTTPException(status.HTTP_413_CONTENT_TOO_LARGE, powod) from error
    finally:
        await file.close()
    record = StoredFile(
        id=file_id,
        conversation_id=conversation_id,
        owner_id=owner,
        origin="upload",
        name=name,
        # Rodzaj zapisujemy bez parametrów podanych przez klienta: w bazie ma zostać sam
        # typ nośnika, bo po nim rozstrzyga się podgląd, miniatura i konwersje.
        mime=zadeklarowany
        if zadeklarowany and not zadeklarowany.startswith("application/octet")
        else guess_mime(name),
        size=size,
        sha256=digest,
        storage_path=relative,
        meta={},
    )
    try:
        async with _blokada_przestrzeni(owner):
            if limit > 0:
                zajete = await zajete_miejsce(database, owner)
                if zajete + size > limit:
                    raise HTTPException(
                        status.HTTP_413_CONTENT_TOO_LARGE, komunikat_braku_miejsca(limity, zajete, name)
                    )
            async with database.session() as session:
                session.add(record)
    except BaseException:
        # Plik bez rekordu w bazie nie może zostać na dysku: nikt go już nie zobaczy ani nie usunie.
        await asyncio.to_thread(storage.delete, record)
        raise
    return file_payload(record)


def _naglowki_wersji(znacznik: str) -> dict[str, str]:
    """Pobranie i miniatura z ``ETag``: plik bywa nadpisany (``PUT /tresc``), więc przeglądarka
    sprawdza znacznik przy każdym użyciu (``no-cache``) i dostaje 304, gdy treść się nie zmieniła."""
    return {"Cache-Control": "private, no-cache", "ETag": znacznik}


def _bez_zmian(request: Request, znacznik: str) -> bool:
    """Czy ``If-None-Match`` wskazuje bieżącą wersję (wtedy odpowiedź 304 bez treści)."""
    naglowek = request.headers.get("if-none-match") or ""
    return any(
        czesc.strip().removeprefix("W/") in (znacznik, "*") for czesc in naglowek.split(",") if czesc.strip()
    )


@router.get("/{file_id}/download")
async def download(
    file_id: uuid.UUID,
    request: Request,
    inline: bool = False,
    owner: uuid.UUID = Depends(wlasciciel),
) -> Response:
    """Pobiera plik (``inline=1`` – wyświetlenie w przeglądarce, gdy to bezpieczne)."""
    record = await _record(request, file_id, owner)
    storage: FileStorage = request.app.state.storage
    # Rodzaj pliku rozstrzyga sam typ nośnika: z parametrem (``; charset=utf-8``) porównanie
    # z pełną wartością przepuszczało dokument SVG do wyświetlenia w domenie aplikacji.
    typ = typ_nosnika(record.mime)
    show_inline = inline and typ.startswith(INLINE_MIME_PREFIXES) and typ not in INLINE_ZABRONIONE
    if not inline and record.origin == "result" and owner != ADMIN_OWNER:
        # Pobrany wynik pracy to krok aktywacji w lejku. Zapis jest jednorazowy
        # na konto i nie może zatrzymać pobrania — błąd trafia tylko do dziennika.
        await zapisz_zdarzenie(request.app.state.database, owner, "plik_wynikowy_pobrany")
    znacznik = f'"{record.sha256}"'
    if _bez_zmian(request, znacznik):
        return Response(status_code=status.HTTP_304_NOT_MODIFIED, headers=_naglowki_wersji(znacznik))
    headers = {
        "Content-Disposition": _content_disposition(record.name, show_inline),
        "X-Content-Type-Options": "nosniff",
        **_naglowki_wersji(znacznik),
    }
    if show_inline:
        # Podgląd PDF i TXT w ramce okna podglądu (ta sama domena) – jak w cloud.py; bez
        # ``inline`` zostaje globalny zakaz osadzania (DENY).
        headers["X-Frame-Options"] = "SAMEORIGIN"
        headers["Content-Security-Policy"] = "frame-ancestors 'self'"
    return await _odpowiedz_plikiem(
        storage, record, typ if show_inline else "application/octet-stream", headers
    )


async def _odpowiedz_plikiem(
    storage: FileStorage, record: StoredFile, media_type: str, headers: dict[str, str]
) -> FileResponse:
    """Odpowiedź z plikiem z magazynu; kopia pobrana z magazynu obiektowego znika po wysłaniu."""
    try:
        lokalny = await asyncio.to_thread(storage.fetch, record)
    except FileNotFoundError as blad:
        raise HTTPException(status.HTTP_410_GONE, "Plik nie jest już dostępny.") from blad
    return FileResponse(
        lokalny.path, media_type=media_type, headers=headers, background=BackgroundTask(lokalny.release)
    )


# --- treść pliku: odczyt i zapis (nadpisanie) -------------------------------------------

#: Największy plik tekstowy, który można zapisać przez ``PUT /tresc`` – i największy, którego
#: treść wraca w odpowiedzi 412 jako ``wersja_serwera``.
LIMIT_TEKSTU_B = 5 * 1024 * 1024
_TYPY_TEKSTOWE = frozenset(
    {
        "application/json", "application/xml", "application/javascript", "application/x-yaml",
        "application/yaml", "application/toml", "application/x-sh", "image/svg+xml",
    }
)
_ROZSZERZENIA_TEKSTOWE = frozenset(
    {".txt", ".md", ".json", ".html", ".htm", ".css", ".js", ".ts", ".py", ".yaml", ".yml",
     ".xml", ".csv", ".toml", ".ini", ".sh", ".svg", ".tsx", ".jsx", ".sql"}
)
# Sygnatury obrazów przyjmowanych do edycji bajtowej (EdytorObrazu).
_SYGNATURY_OBRAZOW = (
    (b"\x89PNG\r\n\x1a\n", "image/png"),
    (b"\xff\xd8\xff", "image/jpeg"),
)
_FORMATY_OBRAZOW = {"image/png": "PNG", "image/jpeg": "JPEG"}


def plik_tekstowy(mime: str, name: str) -> bool:
    """Czy plik jest tekstowy (edytowalny w oknie jako tekst): po typie nośnika albo rozszerzeniu."""
    typ = typ_nosnika(mime)
    return (
        typ.startswith("text/")
        or typ in _TYPY_TEKSTOWE
        or Path(name).suffix.lower() in _ROZSZERZENIA_TEKSTOWE
    )


def _obraz_edytowalny(mime: str) -> bool:
    return typ_nosnika(mime) in ("image/png", "image/jpeg")


def znacznik_if_match(wartosc: str | None) -> str | None:
    """Sam sha256 z nagłówka ``If-Match: "<sha256>"`` (także ``W/"..."``); brak → ``None``."""
    if wartosc is None or not wartosc.strip():
        return None
    tekst = wartosc.strip()
    if tekst.startswith(("W/", "w/")):
        tekst = tekst[2:]
    return tekst.strip('"').lower()


def _wersja_serwera(storage: FileStorage, record: StoredFile) -> str | None:
    """Treść pliku tekstowego (≤ 5 MB) do widoku różnic przy konflikcie; inaczej ``None``."""
    if not plik_tekstowy(record.mime, record.name) or record.size > LIMIT_TEKSTU_B:
        return None
    try:
        return storage.read_bytes(record).decode("utf-8", errors="replace")
    except OSError:
        return None


def _konflikt(storage: FileStorage, record: StoredFile) -> JSONResponse:
    return JSONResponse(
        {"wersja_serwera": _wersja_serwera(storage, record), "sha256": record.sha256},
        status_code=status.HTTP_412_PRECONDITION_FAILED,
        headers={"ETag": f'"{record.sha256}"', "Cache-Control": "no-store"},
    )


@router.get("/{file_id}/content")
async def tresc(
    file_id: uuid.UUID, request: Request, owner: uuid.UUID = Depends(wlasciciel)
) -> FileResponse:
    """Surowe bajty pliku do edycji, z ``ETag: "<sha256>"`` (znacznik dla ``If-Match``)."""
    record = await _record(request, file_id, owner)
    return await _odpowiedz_plikiem(
        request.app.state.storage,
        record,
        "application/octet-stream",
        {
            "Content-Disposition": _content_disposition(record.name, False),
            "X-Content-Type-Options": "nosniff",
            "Cache-Control": "no-store",
            "ETag": f'"{record.sha256}"',
        },
    )


async def _kawalki_zapisu(
    request: Request, json_tresc: bool, limit_wejscia: int, za_duzy: HTTPException
) -> AsyncIterator[bytes]:
    """Bajty do zapisu: surowe ciało albo treść z koperty ``{"tresc": "..."}`` (UTF-8)."""
    if not json_tresc:
        async for kawalek in request.stream():
            yield kawalek
        return
    surowe = bytearray()
    async for kawalek in request.stream():
        surowe += kawalek
        if len(surowe) > limit_wejscia:
            raise za_duzy
    try:
        dane = json.loads(bytes(surowe))
        tresc = dane["tresc"]
        if not isinstance(tresc, str):
            raise TypeError
        bajty = tresc.encode("utf-8")
    except (ValueError, KeyError, TypeError) as blad:
        raise HTTPException(
            status.HTTP_422_UNPROCESSABLE_CONTENT, 'Ciało zapisu musi być JSON-em {"tresc": "…"}.'
        ) from blad
    yield bajty


@router.put("/{file_id}/content")
async def zapisz_tresc(
    file_id: uuid.UUID, request: Request, owner: uuid.UUID = Depends(wlasciciel)
) -> Response:
    """Nadpisuje treść pliku (bez nowej wersji), pod kontrolą ``If-Match``.

    Zapis jest atomowy (plik tymczasowy i ``os.replace``) i przebiega pod blokadą przestrzeni
    konta – tą samą, co wysyłka pliku – więc dwa zapisy nie zmieszczą się razem ponad limit.
    """
    oczekiwany = znacznik_if_match(request.headers.get("if-match"))
    if oczekiwany is None:
        raise HTTPException(
            status.HTTP_428_PRECONDITION_REQUIRED,
            "Zapis wymaga nagłówka If-Match z aktualnym znacznikiem pliku.",
        )
    settings = request.app.state.settings
    storage: FileStorage = request.app.state.storage
    database: Database = request.app.state.database
    record = await _record(request, file_id, owner)
    tekstowy = plik_tekstowy(record.mime, record.name)
    if not tekstowy and not _obraz_edytowalny(record.mime):
        raise HTTPException(
            status.HTTP_415_UNSUPPORTED_MEDIA_TYPE, "Tego rodzaju pliku nie można edytować w oknie."
        )
    if not await asyncio.to_thread(storage.exists, record):
        raise HTTPException(status.HTTP_410_GONE, "Plik nie jest już dostępny.")
    if record.sha256.lower() != oczekiwany:
        return _konflikt(storage, record)

    limit_pliku = LIMIT_TEKSTU_B if tekstowy else settings.upload_limit_mb * 1024 * 1024
    tresc_limit_txt = "5 MB" if tekstowy else opis_przestrzeni(settings.upload_limit_mb)
    za_duzy = HTTPException(
        status.HTTP_413_CONTENT_TOO_LARGE,
        f"Plik jest za duży: zapisać można najwyżej {tresc_limit_txt}.",
    )
    json_tresc = typ_nosnika(request.headers.get("content-type", "")) == "application/json"
    if json_tresc and not tekstowy:
        raise HTTPException(
            status.HTTP_415_UNSUPPORTED_MEDIA_TYPE, "Treść obrazu przesyła się jako surowe bajty."
        )
    deklarowana = request.headers.get("content-length")
    # Koperta JSON może być większa od treści (znaki sterujące zapisane jako \uXXXX), więc
    # jej limit jest luźniejszy; właściwy limit liczy się na zakodowanej treści.
    limit_wejscia = limit_pliku * 6 + 1024 if json_tresc else limit_pliku
    if deklarowana and deklarowana.isdigit() and int(deklarowana) > limit_wejscia:
        raise za_duzy
    tymczasowa = storage.temporary_path(record)
    skrot = hashlib.sha256()
    rozmiar = 0
    poczatek = b""
    try:
        with tymczasowa.open("wb") as wyjscie:
            async for kawalek in _kawalki_zapisu(request, json_tresc, limit_wejscia, za_duzy):
                rozmiar += len(kawalek)
                if rozmiar > limit_pliku:
                    raise za_duzy
                if len(poczatek) < 16:
                    poczatek += kawalek[: 16 - len(poczatek)]
                skrot.update(kawalek)
                wyjscie.write(kawalek)
        nowy_mime = record.mime
        if not tekstowy:
            nowy_mime = next(
                (typ for sygnatura, typ in _SYGNATURY_OBRAZOW if poczatek.startswith(sygnatura)), ""
            )
            if not nowy_mime:
                raise HTTPException(
                    status.HTTP_415_UNSUPPORTED_MEDIA_TYPE, "Treść nie jest obrazem PNG ani JPEG."
                )
            # Nazwa i ścieżka na dysku niosą rozszerzenie formatu; zmiana samego typu dałaby
            # plik „.png” z treścią JPEG. Edytor zapisuje zawsze w formacie oryginału.
            if nowy_mime != typ_nosnika(record.mime):
                format_pliku = _FORMATY_OBRAZOW[typ_nosnika(record.mime)]
                raise HTTPException(
                    status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
                    f"Plik jest obrazem {format_pliku}, a przesłano {_FORMATY_OBRAZOW[nowy_mime]}. "
                    f"Zapisz obraz w formacie {format_pliku}.",
                )
        limity = await limity_uzytkownika(request.app.state.settings, owner)
        limit = limity.przestrzen_mb * 1024 * 1024
        async with _blokada_przestrzeni(owner):
            async with database.session() as sesja:
                aktualny = await sesja.get(StoredFile, file_id)
                if aktualny is None or aktualny.owner_id != owner:
                    raise HTTPException(status.HTTP_404_NOT_FOUND, "Nie znaleziono pliku.")
                if aktualny.sha256.lower() != oczekiwany:
                    tymczasowa.unlink(missing_ok=True)
                    return _konflikt(storage, aktualny)
                if limit > 0:
                    zajete = await zajete_miejsce(database, owner) - aktualny.size
                    if zajete + rozmiar > limit:
                        raise HTTPException(
                            status.HTTP_413_CONTENT_TOO_LARGE,
                            komunikat_braku_miejsca(limity, zajete, aktualny.name),
                        )
                poprzedni = (aktualny.size, aktualny.sha256, aktualny.mime)
                aktualny.size = rozmiar
                aktualny.sha256 = skrot.hexdigest()
                aktualny.mime = nowy_mime
                nowy_sha = aktualny.sha256
            # Treść na dysku zmienia się dopiero po zatwierdzeniu rekordu: nieudany zapis w bazie nie
            # zostawia nowej treści pod starym znacznikiem (ETag, rozmiar w przestrzeni konta).
            try:
                await asyncio.to_thread(storage.replace_content, record, tymczasowa)
            except OSError:
                async with database.session() as sesja:
                    zapisany = await sesja.get(StoredFile, file_id)
                    if zapisany is not None and zapisany.sha256 == nowy_sha:
                        zapisany.size, zapisany.sha256, zapisany.mime = poprzedni
                raise
    finally:
        tymczasowa.unlink(missing_ok=True)
    await asyncio.to_thread(storage.delete_thumbnail, file_id)
    return JSONResponse(
        {"sha256": nowy_sha, "rozmiar": rozmiar},
        headers={"ETag": f'"{nowy_sha}"', "Cache-Control": "no-store"},
    )


#: Ile sekund od początku bierzemy na miniaturę filmu. Pierwsza klatka bywa czarna
#: (zaciemnienie, plansza), więc sięgamy głębiej — a przy krótszym pliku ffmpeg i tak
#: odda ostatnią klatkę.
MINIATURA_FILMU_S = "00:00:01"


def _klatka_filmu(path: Path) -> Path | None:
    """Klatka wyjęta z filmu do pliku tymczasowego — albo ``None``, gdy się nie udało."""
    klatka = Path(tempfile.mkdtemp()) / "klatka.jpg"
    try:
        wynik = subprocess.run(
            ["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-ss", MINIATURA_FILMU_S,
             "-i", str(path), "-frames:v", "1", "-q:v", "3", str(klatka)],
            capture_output=True,
            timeout=30,
            check=False,
        )
    except (OSError, subprocess.SubprocessError):
        return None
    if wynik.returncode != 0 or not klatka.is_file() or klatka.stat().st_size == 0:
        return None
    return klatka


def _thumbnail(path: Path, mime: str) -> bytes | None:
    tymczasowa: Path | None = None
    try:
        if mime.startswith("video/"):
            # Film bez miniatury to w wykazie plików szary prostokąt; w storyboardzie
            # montażu (Studio → Montaż) po takim ujęciu nie widać, co w nim jest.
            tymczasowa = _klatka_filmu(path)
            if tymczasowa is None:
                return None
            image = open_image(tymczasowa)
        elif mime == "application/pdf" or path.suffix.lower() == ".pdf":
            with pymupdf.open(path) as document:
                page = document[0]
                scale = THUMBNAIL_SIDE * 2 / max(page.rect.width, page.rect.height)
                pixmap = page.get_pixmap(matrix=pymupdf.Matrix(scale, scale), alpha=False)
                from PIL import Image

                image = Image.frombytes("RGB", (pixmap.width, pixmap.height), pixmap.samples)
        elif mime.startswith("image/"):
            image = open_image(path)
        else:
            return None
        image = image.convert("RGB")
        image.thumbnail((THUMBNAIL_SIDE * 2, THUMBNAIL_SIDE * 2))
        buffer = io.BytesIO()
        image.save(buffer, format="JPEG", quality=80)
        data = buffer.getvalue()
        return data
    except Exception:  # noqa: BLE001 - brak miniatury nie jest błędem
        return None
    finally:
        if tymczasowa is not None:
            shutil.rmtree(tymczasowa.parent, ignore_errors=True)


@router.get("/{file_id}/thumbnail")
async def thumbnail(
    file_id: uuid.UUID, request: Request, owner: uuid.UUID = Depends(wlasciciel)
) -> Response:
    """Miniatura obrazu, klatki filmu albo pierwszej strony PDF (JPEG, z pamięci podręcznej)."""
    record = await _record(request, file_id, owner)
    znacznik = f'"{record.sha256}-miniatura"'
    if _bez_zmian(request, znacznik):
        return Response(status_code=status.HTTP_304_NOT_MODIFIED, headers=_naglowki_wersji(znacznik))
    storage: FileStorage = request.app.state.storage
    data = await asyncio.to_thread(storage.read_thumbnail, record.id)
    if data is None:
        try:
            lokalny = await asyncio.to_thread(storage.fetch, record)
        except FileNotFoundError:
            data = None
        else:
            try:
                data = await asyncio.to_thread(_thumbnail, lokalny.path, record.mime)
            finally:
                await asyncio.to_thread(lokalny.release)
            if data is not None:
                # Plik mógł zostać nadpisany w trakcie generowania; miniatury ze starej treści nie zapisujemy.
                if await _sha_bez_zmian(request, record):
                    await asyncio.to_thread(storage.write_thumbnail, record.id, data)
    if data is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Brak miniatury dla tego pliku.")
    return Response(data, media_type="image/jpeg", headers=_naglowki_wersji(znacznik))

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
