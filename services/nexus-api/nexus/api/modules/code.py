# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/api/modules/code.py
# Responsibility:   Implements code.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Moduł Kod: przestrzenie projektów (git), podgląd plików, zmiany i historia, rozmowy w trybie ``code``.

Projekty leżą w ``<data_dir>/kod/<nazwa>``. Rozmowa programistyczna to zwykła rozmowa
z ``meta = {"mode": "code", "workspace": <nazwa>}`` – agent pracuje wtedy
w katalogu projektu z narzędziami Read/Write/Edit/Glob/Grep/Bash.
"""

from __future__ import annotations

import asyncio
import hashlib
import hmac
import ipaddress
import os
import re
import shlex
import shutil
import stat
import tempfile
import threading
import time
import uuid
import zipfile
from collections import defaultdict, deque
from datetime import UTC, datetime
from pathlib import Path, PurePosixPath
from typing import Any, Literal
from urllib.parse import urlsplit

from fastapi import APIRouter, Depends, File, Header, HTTPException, Query, Request, UploadFile, status
from fastapi.responses import FileResponse, JSONResponse, RedirectResponse, Response
from pydantic import BaseModel, Field
from sqlalchemy import select
from starlette.background import BackgroundTask

from nexus import audit as audyt
from nexus.agent import sessions_code as sesje_kodu
from nexus.agent.proxy_network import Lacze
from nexus.agent.runner import piaskownica_wlaczona, siec_hosta
from nexus.agent.sandbox import PAMIEC_SERWERA, przygotuj_sekrety, srodowisko_programow, znajdz_bwrap
from nexus.agent.sandbox import polecenie as polecenie_piaskownicy
from nexus.agent.sandbox import srodowisko as srodowisko_piaskownicy
from nexus.agent.spaces import (
    WorkspaceError,
    WykazNieczytelny,
    klucz_projektu,
    projekt_konta,
    projekty_konta,
    safe_path,
    valid_project_name,
    zapomnij_projekt,
    zarezerwuj_projekt,
)
from nexus.api.auth import audytuj, require_session, wlasciciel
from nexus.api.modules.pages import SITE_CSP, PlikZDeskryptora, _not_found, _site_response
from nexus.config import Settings
from nexus.db import ADMIN_OWNER, Conversation, Database, Run
from nexus.research import web

api = APIRouter(prefix="/api/kod", tags=["kod"], dependencies=[Depends(require_session)])
#: Trasy bez sesji aplikacji (podgląd w ramce z piaskownicy nie niesie ciasteczek)
#: – dostęp daje podpisany adres.
publiczny = APIRouter(prefix="/api/kod", tags=["kod"])
router = APIRouter()

GIT_TIMEOUT_S = 30
MAX_TREE_ENTRIES = 2000
MAX_DIFF_BYTES = 2 * 1024 * 1024
LOG_LIMIT = 200
COMMIT_PATTERN = re.compile(r"[0-9a-fA-F]{4,64}")
ACTIVE_STATUSES = ("queued", "running")
SKIPPED_DIRS = frozenset({".git", sesje_kodu.KATALOG_SESJI})
#: Największy plik zapisywany z okna (nadpisanie, bez nowej wersji).
MAX_ZAPIS_BAJTOW = 5 * 1024 * 1024
#: Katalogi, w których operacje na plikach są zabronione: repozytorium i drzewa robocze sesji.
KATALOGI_ZASTRZEZONE = (".git", ".nexus-sesje")


class NewProject(BaseModel):
    name: str = Field("", max_length=64)
    repo_url: str = Field("", max_length=500, description="Adres https repozytorium do sklonowania.")


class NewConversation(BaseModel):
    title: str | None = Field(None, max_length=200)
    tryb: Literal["wspolne", "drzewo"] = Field(
        "wspolne",
        description=(
            "wspolne – wspólne drzewo projektu (z blokadą zapisu); drzewo – osobne drzewo robocze i gałąź."
        ),
    )


class NowyWpis(BaseModel):
    """Nowy plik albo katalog w projekcie."""

    sciezka: str = Field(min_length=1, max_length=1024)
    katalog: bool = False


class PrzeniesienieWpisu(BaseModel):
    """Zmiana nazwy albo przeniesienie pliku lub katalogu w obrębie projektu."""

    z: str = Field(min_length=1, max_length=1024)
    na: str = Field(min_length=1, max_length=1024)


class ZapisPliku(BaseModel):
    """Nowa treść pliku tekstowego (zapis z okna przeglądarki)."""

    tresc: str


def _settings(request: Request) -> Settings:
    return request.app.state.settings


def _database(request: Request) -> Database:
    return request.app.state.database


async def _project(request: Request, name: str) -> Path:
    """Projekt konta, które wykonuje żądanie; cudzy jest jak nieistniejący.

    Projekt to miejsce, w którym agent i terminal uruchamiają programy na serwerze, więc
    sama ważna sesja nie wystarcza — konto klienta dostaje taką samą sesję
    jak właściciel instalacji.
    """
    owner = (await require_session(request)).owner_id
    try:
        path = projekt_konta(_settings(request), name, owner)
    except WorkspaceError as blad:
        # Uszkodzony wykaz właścicieli: lepiej odmówić obsługi, niż zgadywać, czyj to
        # projekt. Odmowa jest chwilowa i mówi, co się stało — 500 z tropieniem stosu nie.
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, str(blad)) from blad
    if path is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Nie znaleziono projektu.")
    return path


def _inside(root: Path, relative: str) -> Path:
    try:
        return safe_path(root, relative)
    except WorkspaceError as error:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, str(error)) from error


def _relative(root: Path, path: Path) -> str:
    return path.relative_to(root.resolve()).as_posix()


# ``safe_path`` sprawdza ścieżkę, ale terminal konta może potem podmienić jej człon na dowiązanie
# poza projekt. Operacje API otwierają więc ścieżkę człon po członie od katalogu projektu
# (``dir_fd`` i ``O_NOFOLLOW``): podmieniony człon kończy się błędem zamiast wyjściem poza projekt.
_PODMIENIONA = "Ścieżka zmieniła się w trakcie operacji — spróbuj ponownie."


def _czlony(root: Path, path: Path) -> list[str]:
    return list(path.relative_to(root.resolve()).parts)


def _otworz_katalog(root: Path, czlony: list[str], utworz: bool = False) -> int:
    """Deskryptor katalogu ``root/czlony`` bez podążania za dowiązaniami; ``utworz`` zakłada brakujące."""
    fd = os.open(root.resolve(), os.O_RDONLY | os.O_DIRECTORY)
    try:
        for czlon in czlony:
            if utworz:
                try:
                    os.mkdir(czlon, 0o755, dir_fd=fd)
                except FileExistsError:
                    pass
            nastepny = os.open(czlon, os.O_RDONLY | os.O_DIRECTORY | os.O_NOFOLLOW, dir_fd=fd)
            os.close(fd)
            fd = nastepny
    except BaseException:
        os.close(fd)
        raise
    return fd


def _otworz_plik(root: Path, path: Path) -> int:
    """Deskryptor zwykłego pliku projektu do odczytu; dowiązanie albo katalog dają ``OSError``."""
    *katalogi, nazwa = _czlony(root, path)
    katalog = _otworz_katalog(root, katalogi)
    try:
        fd = os.open(nazwa, os.O_RDONLY | os.O_NOFOLLOW, dir_fd=katalog)
    finally:
        os.close(katalog)
    if not stat.S_ISREG(os.fstat(fd).st_mode):
        os.close(fd)
        raise IsADirectoryError(nazwa)
    return fd


def validate_clone_url(url: str, resolve: web.Resolver | None = None) -> str:
    """Adres repozytorium: tylko https, bez danych logowania, bez adresów lokalnych.

    Odrzuca też nietypowe zapisy liczbowe adresów IPv4 („127.1”, „0x7f.1”, „2130706433”),
    które system zamienia na adres lokalny. Z ``resolve`` nazwa hosta jest dodatkowo rozwiązywana
    (blokujące zapytanie DNS) i każdy jej adres musi być publiczny; bez ``resolve`` sprawdzana jest
    sama składnia adresu. Rozwiązanie nazwy jest potrzebne tam, gdzie git łączy się z siecią hosta
    (bez piaskownicy albo z siecią hosta); w piaskownicy z proxy sieci odfiltrowuje je proxy.
    """
    url = url.strip()
    parts = urlsplit(url)
    if parts.scheme != "https" or not parts.hostname:
        raise WorkspaceError("Adres repozytorium musi zaczynać się od https://.")
    if "@" in parts.netloc or parts.username or parts.password:
        raise WorkspaceError("Adres nie może zawierać danych logowania (tylko repozytoria publiczne).")
    if parts.query or parts.fragment:
        raise WorkspaceError("Adres repozytorium nie może zawierać parametrów.")
    host = parts.hostname.lower()
    if host == "localhost" or host.endswith(".localhost") or host.endswith(".local"):
        raise WorkspaceError("Adres lokalny jest niedozwolony.")
    if web.is_numeric_host(host):
        raise WorkspaceError("Adres lokalny jest niedozwolony.")
    try:
        ipaddress.ip_address(host)
    except ValueError:
        pass
    else:
        if not web.is_public_ip(host):
            raise WorkspaceError("Adres lokalny jest niedozwolony.")
    if resolve is not None:
        try:
            web.check_url(url, resolve)
        except web.BlockedAddressError as error:
            raise WorkspaceError("Adres lokalny jest niedozwolony.") from error
        except web.FetchError as error:
            raise WorkspaceError("Nie można rozwiązać adresu repozytorium.") from error
    return url


def remove_tree(path: Path, missing_ok: bool = False) -> None:
    """Usuwa katalog projektu, także pliki tylko do odczytu (obiekty git)."""

    def writable(function: Any, target: str, _error: BaseException) -> None:
        os.chmod(target, stat.S_IWRITE | stat.S_IREAD)
        function(target)

    if missing_ok and not path.exists():
        return
    shutil.rmtree(path, onexc=writable)


def name_from_url(url: str) -> str:
    """Nazwa projektu z adresu repozytorium (ostatni człon bez ``.git``)."""
    tail = urlsplit(url).path.rstrip("/").rsplit("/", 1)[-1]
    tail = tail.removesuffix(".git")
    return re.sub(r"[^A-Za-z0-9._-]", "-", tail).strip(".-")[:64]


async def run_git(
    settings: Settings, cwd: Path, *args: str, timeout: float = GIT_TIMEOUT_S, check: bool = True
) -> tuple[int, bytes, str]:
    """Git na repozytorium projektu ``cwd`` (``sesje_kodu.uruchom_git``); kod wyjścia, stdout, stderr."""
    try:
        code, stdout, stderr = await sesje_kodu.uruchom_git(settings, cwd, cwd, *args, limit_s=timeout)
    except sesje_kodu.LimitCzasuGita as blad:
        raise HTTPException(status.HTTP_504_GATEWAY_TIMEOUT, str(blad)) from None
    except sesje_kodu.SesjaError as blad:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, str(blad)) from blad
    message = stderr.decode("utf-8", "replace").strip()
    if check and code != 0:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, f"git: {message[-400:] or 'błąd'}")
    return code, stdout, message


async def _has_head(settings: Settings, root: Path) -> bool:
    code, _, _ = await run_git(settings, root, "rev-parse", "--verify", "-q", "HEAD", check=False)
    return code == 0


def _branch(root: Path) -> str:
    head = sesje_kodu.czytaj_head(root)
    return head.removeprefix("ref: refs/heads/") if head.startswith("ref: ") else head[:12]


def _project_payload(path: Path) -> dict[str, Any]:
    return {
        "name": path.name,
        "git": (path / ".git").is_dir(),
        "branch": _branch(path),
        "modified": datetime.fromtimestamp(path.stat().st_mtime, UTC).isoformat(),
    }


async def _workspace_conversations(
    database: Database, name: str, owner: uuid.UUID | None = None
) -> list[Conversation]:
    async with database.session() as session:
        zapytanie = select(Conversation).order_by(Conversation.updated_at.desc()).limit(2000)
        if owner is not None:
            zapytanie = zapytanie.where(Conversation.owner_id == owner)
        rows = (await session.scalars(zapytanie)).all()
    return [row for row in rows if (row.meta or {}).get("workspace") == name]


# --- projekty ---------------------------------------------------------------------------------


@api.get("/projects")
async def list_projects(request: Request, owner: uuid.UUID = Depends(wlasciciel)) -> list[dict[str, Any]]:
    """Projekty konta w przestrzeni modułu Kod (od ostatnio zmienianego)."""
    projects = [_project_payload(path) for path in projekty_konta(_settings(request), owner)]
    return sorted(projects, key=lambda item: item["modified"], reverse=True)


@api.post("/projects", status_code=status.HTTP_201_CREATED)
async def create_project(
    payload: NewProject, request: Request, owner: uuid.UUID = Depends(wlasciciel)
) -> dict[str, Any]:
    """Tworzy projekt (``git init``) albo klonuje repozytorium publiczne (https)."""
    settings = _settings(request)
    try:
        url = payload.repo_url.strip()
        if url:
            _wymagaj_piaskownicy_do_klonu(settings, owner)
            # Git na sieci hosta (bez piaskownicy albo z siecią hosta) łączy się sam, więc nazwę
            # sprawdzamy tu, w wątku (DNS blokuje); w piaskownicy z proxy sieci robi to proxy.
            resolver = web.system_resolve if _klon_na_sieci_hosta(settings) else None
            url = await asyncio.to_thread(validate_clone_url, url, resolver)
        name = payload.name.strip() or (name_from_url(url) if url else "")
        if not valid_project_name(name):
            raise WorkspaceError(
                "Niepoprawna nazwa projektu (litery, cyfry, kropka, podkreślnik, myślnik)."
            )
    except WorkspaceError as error:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, str(error)) from error
    # Nazwa jest unikalna w obrębie konta: to samo imię może nosić projekt innego konta,
    # a komunikat o zajętości dotyczy wyłącznie własnych projektów.
    try:
        path = zarezerwuj_projekt(settings, name, owner)
    except WykazNieczytelny as error:
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, str(error)) from error
    except WorkspaceError as error:
        raise HTTPException(status.HTTP_409_CONFLICT, str(error)) from error
    try:
        if url:
            await _klonuj(settings, path, url, owner)
        else:
            await run_git(settings, path, "init", "-q", "-b", "main")
            (path / "README.md").write_text(f"# {name}\n", encoding="utf-8")
            await run_git(settings, path, "add", "README.md")
            await run_git(settings, path, "commit", "-q", "-m", "Początek projektu")
    except BaseException:
        remove_tree(path, missing_ok=True)
        zapomnij_projekt(settings, name, owner)
        raise
    return _project_payload(path)


@api.delete("/projects/{name}")
async def delete_project(
    name: str, request: Request, owner: uuid.UUID = Depends(wlasciciel)
) -> dict[str, bool]:
    """Usuwa katalog projektu (rozmowy zostają w historii)."""
    path = await _project(request, name)
    database = _database(request)
    conversations = {row.id for row in await _workspace_conversations(database, name, owner)}
    if conversations:
        async with database.session() as session:
            busy = (
                await session.scalars(
                    select(Run.id).where(
                        Run.conversation_id.in_(conversations), Run.status.in_(ACTIVE_STATUSES)
                    )
                )
            ).first()
        if busy:
            raise HTTPException(status.HTTP_409_CONFLICT, "W projekcie trwa zadanie – najpierw je zatrzymaj.")
    await asyncio.to_thread(remove_tree, path)
    zapomnij_projekt(_settings(request), name, owner)
    await audytuj(request, audyt.PROJEKT_USUNIETY, owner, name)
    return {"ok": True}


# --- pliki ------------------------------------------------------------------------------------


@api.get("/projects/{name}/tree")
async def list_directory(name: str, request: Request, sciezka: str = "") -> dict[str, Any]:
    """Zawartość katalogu projektu (katalogi najpierw); ``.git`` jest pomijany."""
    root = await _project(request, name)
    directory = _inside(root, sciezka)
    if not directory.is_dir():
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Nie znaleziono katalogu.")
    entries = []
    for entry in sorted(directory.iterdir(), key=lambda item: (not item.is_dir(), item.name.lower())):
        if entry.name in SKIPPED_DIRS:
            continue
        if len(entries) >= MAX_TREE_ENTRIES:
            break
        try:
            resolved = entry.resolve()
        except OSError:
            continue
        if not resolved.is_relative_to(root.resolve()):
            continue
        is_dir = entry.is_dir()
        entries.append(
            {
                "name": entry.name,
                "path": _relative(root, entry.parent.resolve() / entry.name),
                "type": "dir" if is_dir else "file",
                "size": 0 if is_dir else entry.stat().st_size,
            }
        )
    return {"path": _relative(root, directory) if directory != root.resolve() else "", "entries": entries}


@api.get("/projects/{name}/file")
async def read_file(name: str, request: Request, sciezka: str = Query(..., min_length=1)) -> dict[str, Any]:
    """Treść pliku tekstowego do podglądu (duże pliki są skracane, binarne – tylko opis)."""
    root = await _project(request, name)
    path = _inside(root, sciezka)
    limit = _settings(request).kod_file_preview_kb * 1024
    try:
        fd = _otworz_plik(root, path)
    except OSError:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Nie znaleziono pliku.") from None
    with os.fdopen(fd, "rb") as handle:
        size = os.fstat(handle.fileno()).st_size
        data = handle.read(limit)
        # Skrót całego pliku (nie tylko pokazanego początku) – wartość dla nagłówka If-Match.
        # Pliki większe niż limit zapisu nie są edytowane w oknie, więc ich skrótu nie liczymy.
        skrot = await asyncio.to_thread(_sha256_pliku, handle) if size <= MAX_ZAPIS_BAJTOW else ""
    binary = b"\x00" in data[:8192]
    return {
        "path": _relative(root, path),
        "size": size,
        "binary": binary,
        "truncated": size > limit,
        "text": "" if binary else data.decode("utf-8", "replace"),
        "sha256": skrot,
    }


def _sha256_pliku(uchwyt: Any) -> str:
    uchwyt.seek(0)
    skrot = hashlib.sha256()
    for kawalek in iter(lambda: uchwyt.read(1024 * 1024), b""):
        skrot.update(kawalek)
    return skrot.hexdigest()


def _zastrzezona(root: Path, path: Path) -> bool:
    """Czy ścieżka leży w ``.git`` albo w drzewach roboczych sesji (dowolny człon ścieżki)."""
    try:
        czesci = path.relative_to(root.resolve()).parts
    except ValueError:
        return True
    return any(czesc.lower() in KATALOGI_ZASTRZEZONE for czesc in czesci)


def _dozwolona_sciezka(root: Path, relative: str) -> Path:
    """Ścieżka w projekcie (przez ``_inside``) spoza ``.git`` i ``.nexus-sesje``."""
    path = _inside(root, relative)
    if _zastrzezona(root, path):
        raise HTTPException(
            status.HTTP_403_FORBIDDEN, "Ten katalog jest zastrzeżony i nie można go zmieniać."
        )
    if path == root.resolve():
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Wskaż plik lub katalog wewnątrz projektu.")
    return path


async def _sesja_piszaca_we_wspolnym_drzewie(
    database: Database, name: str, owner: uuid.UUID
) -> Conversation | None:
    """Sesja z trwającym przebiegiem, która pracuje w drzewie projektu (nie w osobnym drzewie)."""
    return await sesje_kodu.blokujaca_sesja(database, owner, name)


def _komunikat_pracy_sesji(rozmowa: Conversation) -> str:
    return sesje_kodu.komunikat_blokady(rozmowa)


_zamek_zapisu = threading.Lock()


def _porownaj_i_zapisz(
    root: Path, path: Path, dane: bytes, oczekiwany: str | None
) -> tuple[str, bytes | None]:
    """Zapis atomowy z kontrolą wersji: plik tymczasowy w tym samym katalogu i ``rename``.

    Zwraca ``("ok", None)`` po zapisie albo ``("konflikt", bajty_serwera)``. Sprawdzenie
    i podmiana idą pod jednym zamkiem, więc dwa równoległe zapisy z tym samym ``If-Match``
    nie przejdą oba.
    """
    *czlony, nazwa = _czlony(root, path)
    with _zamek_zapisu:
        try:
            katalog = _otworz_katalog(root, czlony, utworz=True)
        except OSError:
            raise HTTPException(status.HTTP_400_BAD_REQUEST, _PODMIENIONA) from None
        try:
            return _porownaj_i_zapisz_w(katalog, nazwa, dane, oczekiwany)
        finally:
            os.close(katalog)


def _porownaj_i_zapisz_w(
    katalog: int, nazwa: str, dane: bytes, oczekiwany: str | None
) -> tuple[str, bytes | None]:
    aktualne: bytes | None = None
    tryb = 0o644
    try:
        opis = os.stat(nazwa, dir_fd=katalog, follow_symlinks=False)
    except FileNotFoundError:
        opis = None
    if opis is not None:
        if not stat.S_ISREG(opis.st_mode):
            raise HTTPException(status.HTTP_400_BAD_REQUEST, "Ścieżka nie wskazuje zwykłego pliku.")
        with os.fdopen(os.open(nazwa, os.O_RDONLY | os.O_NOFOLLOW, dir_fd=katalog), "rb") as plik:
            aktualne = plik.read()
        tryb = stat.S_IMODE(opis.st_mode)
    if aktualne is None:
        if oczekiwany:
            return "konflikt", b""
    elif not oczekiwany or hashlib.sha256(aktualne).hexdigest() != oczekiwany:
        return "konflikt", aktualne
    elif b"\x00" in aktualne[:8192]:
        raise HTTPException(
            status.HTTP_415_UNSUPPORTED_MEDIA_TYPE, "Plik binarny nie jest edytowany jako tekst."
        )
    tymczasowy = f".nexus-zapis-{uuid.uuid4().hex}"
    flagi = os.O_WRONLY | os.O_CREAT | os.O_EXCL | os.O_NOFOLLOW
    uchwyt = os.open(tymczasowy, flagi, 0o600, dir_fd=katalog)
    try:
        with os.fdopen(uchwyt, "wb") as plik:
            plik.write(dane)
            plik.flush()
            os.fchmod(plik.fileno(), tryb)
            os.fsync(plik.fileno())
        os.replace(tymczasowy, nazwa, src_dir_fd=katalog, dst_dir_fd=katalog)
    except BaseException:
        try:
            os.unlink(tymczasowy, dir_fd=katalog)
        except FileNotFoundError:
            pass
        raise
    return "ok", None


def _wartosc_if_match(naglowek: str | None) -> str | None:
    """Skrót z nagłówka ``If-Match`` (bez cudzysłowów i przedrostka ``W/``)."""
    if not naglowek:
        return None
    wartosc = naglowek.strip()
    wartosc = wartosc.removeprefix("W/").strip('"')
    return wartosc.lower() or None


@api.put("/projects/{name}/file")
async def write_file(
    name: str,
    payload: ZapisPliku,
    request: Request,
    sciezka: str = Query(..., min_length=1),
    if_match: str | None = Header(None, alias="If-Match"),
    owner: uuid.UUID = Depends(wlasciciel),
) -> Any:
    """Nadpisuje plik tekstowy projektu (bez nowej wersji).

    ``If-Match`` niesie skrót wersji, którą użytkownik edytował (pole ``sha256`` z odczytu).
    Brak nagłówka oznacza utworzenie pliku – tylko gdy jeszcze nie istnieje. Zmiana pliku
    w tle daje 412 z wersją serwera, a trwający przebieg agenta w projekcie – 409.
    """
    root = await _project(request, name)
    path = _dozwolona_sciezka(root, sciezka)
    dane = payload.tresc.encode("utf-8")
    if len(dane) > MAX_ZAPIS_BAJTOW:
        raise HTTPException(
            status.HTTP_413_CONTENT_TOO_LARGE, "Plik jest większy niż 5 MB – nie da się go zapisać z okna."
        )
    blokujaca = await _sesja_piszaca_we_wspolnym_drzewie(_database(request), name, owner)
    if blokujaca is not None:
        raise HTTPException(status.HTTP_409_CONFLICT, _komunikat_pracy_sesji(blokujaca))
    wynik, serwerowe = await asyncio.to_thread(
        _porownaj_i_zapisz, root, path, dane, _wartosc_if_match(if_match)
    )
    if wynik == "konflikt":
        assert serwerowe is not None
        return JSONResponse(
            status_code=status.HTTP_412_PRECONDITION_FAILED,
            content={
                "wersja_serwera": serwerowe.decode("utf-8", "replace"),
                "sha256": hashlib.sha256(serwerowe).hexdigest() if serwerowe else "",
            },
        )
    return {"sha256": hashlib.sha256(dane).hexdigest(), "rozmiar": len(dane)}


@api.get("/projects/{name}/download")
async def download_file(name: str, request: Request, sciezka: str = Query(..., min_length=1)) -> FileResponse:
    """Pobranie pojedynczego pliku projektu."""
    root = await _project(request, name)
    path = _inside(root, sciezka)
    try:
        fd = _otworz_plik(root, path)
    except OSError:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Nie znaleziono pliku.") from None
    return PlikZDeskryptora(fd, filename=path.name, media_type="application/octet-stream")


def _write_zip(root: Path, target: Path, include_git: bool) -> None:
    base = root.resolve()
    with zipfile.ZipFile(target, "w", zipfile.ZIP_DEFLATED, compresslevel=6) as archive:
        for current, directories, files in os.walk(base):
            directories[:] = [
                item
                for item in directories
                if item != sesje_kodu.KATALOG_SESJI and (include_git or item not in SKIPPED_DIRS)
            ]
            for file_name in files:
                path = Path(current) / file_name
                if path.is_symlink():
                    continue
                archive.write(path, Path(base.name) / path.relative_to(base))


@api.get("/projects/{name}/zip")
async def download_zip(name: str, request: Request, git: bool = False) -> FileResponse:
    """Cały projekt jako archiwum ZIP (``git=1`` – razem z historią ``.git``)."""
    root = await _project(request, name)
    work = _settings(request).work_dir
    work.mkdir(parents=True, exist_ok=True)
    handle, temporary = tempfile.mkstemp(prefix="kod-", suffix=".zip", dir=work)
    os.close(handle)
    target = Path(temporary)
    try:
        await asyncio.to_thread(_write_zip, root, target, git)
    except BaseException:
        target.unlink(missing_ok=True)
        raise
    return FileResponse(
        target,
        filename=f"{root.name}.zip",
        media_type="application/zip",
        background=BackgroundTask(target.unlink, missing_ok=True),
    )


# --- git --------------------------------------------------------------------------------------


def parse_status(output: bytes) -> tuple[str, list[dict[str, str]]]:
    """Wynik ``git status --porcelain=v1 -b -z``: gałąź i lista zmian."""
    parts = output.decode("utf-8", "replace").split("\x00")
    branch = ""
    changes: list[dict[str, str]] = []
    index = 0
    while index < len(parts):
        entry = parts[index]
        index += 1
        if not entry:
            continue
        if entry.startswith("## "):
            branch = entry[3:].split("...", 1)[0].removeprefix("No commits yet on ")
            continue
        code, path = entry[:2], entry[3:]
        item = {"path": path, "index": code[0], "worktree": code[1]}
        if "R" in code or "C" in code:
            item["from"] = parts[index] if index < len(parts) else ""
            index += 1
        changes.append(item)
    return branch, changes


@api.get("/projects/{name}/git/status")
async def git_status(name: str, request: Request) -> dict[str, Any]:
    """Gałąź i zmienione pliki (indeks i katalog roboczy)."""
    root = await _project(request, name)
    if not (root / ".git").is_dir():
        return {"git": False, "branch": "", "changes": []}
    _, output, _ = await run_git(
        _settings(request), root, "status", "--porcelain=v1", "-b", "-z", "--untracked-files=all"
    )
    branch, changes = parse_status(output)
    return {"git": True, "branch": branch, "changes": changes}


def _limited(output: bytes) -> dict[str, Any]:
    truncated = len(output) > MAX_DIFF_BYTES
    return {"diff": output[:MAX_DIFF_BYTES].decode("utf-8", "replace"), "truncated": truncated}


@api.get("/projects/{name}/git/diff")
async def git_diff(name: str, request: Request, sciezka: str = "") -> dict[str, Any]:
    """Różnice katalogu roboczego względem ostatniego commitu (całość albo jeden plik)."""
    root = await _project(request, name)
    settings = _settings(request)
    target: list[str] = []
    if sciezka:
        path = _inside(root, sciezka)
        relative = _relative(root, path)
        target = ["--", relative]
        _, tracked, _ = await run_git(settings, root, "ls-files", "--", relative)
        if path.is_file() and not tracked.strip():
            # Nowy, nieśledzony plik: różnica względem pustego pliku.
            _, output, _ = await run_git(
                settings, root, "diff", "--no-index", "--", "/dev/null", relative, check=False
            )
            return _limited(output)
    base = ["HEAD"] if await _has_head(settings, root) else ["--cached"]
    _, output, _ = await run_git(settings, root, "diff", *base, *target)
    return _limited(output)


@api.get("/projects/{name}/git/log")
async def git_log(
    name: str, request: Request, limit: int = Query(100, ge=1, le=LOG_LIMIT)
) -> list[dict[str, str]]:
    """Historia commitów (od najnowszego)."""
    root = await _project(request, name)
    settings = _settings(request)
    if not (root / ".git").is_dir() or not await _has_head(settings, root):
        return []
    _, output, _ = await run_git(
        settings, root, "log", f"-n{limit}", "--pretty=format:%H%x1f%an%x1f%aI%x1f%s%x1e"
    )
    commits = []
    for record in output.decode("utf-8", "replace").split("\x1e"):
        fields = record.strip("\n").split("\x1f")
        if len(fields) == 4:
            commits.append({"hash": fields[0], "author": fields[1], "date": fields[2], "subject": fields[3]})
    return commits


@api.get("/projects/{name}/git/commit/{commit}")
async def git_show(name: str, commit: str, request: Request) -> dict[str, Any]:
    """Zmiany wprowadzone przez jeden commit."""
    root = await _project(request, name)
    if not COMMIT_PATTERN.fullmatch(commit):
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Niepoprawny identyfikator commitu.")
    _, output, _ = await run_git(
        _settings(request), root, "show", "--stat", "--patch", "--format=fuller", commit
    )
    return _limited(output)


# --- rozmowy ----------------------------------------------------------------------------------


def _opis_rozmowy(row: Conversation) -> dict[str, Any]:
    meta = row.meta or {}
    return {
        "id": str(row.id),
        "title": row.title,
        "updated_at": row.updated_at.isoformat(),
        "tryb": "drzewo" if meta.get("drzewo") else "wspolne",
        "galaz": str(meta.get("galaz") or ""),
        "drzewo": str(meta.get("drzewo") or ""),
    }


@api.get("/projects/{name}/conversations")
async def list_conversations(
    name: str, request: Request, owner: uuid.UUID = Depends(wlasciciel)
) -> list[dict[str, Any]]:
    """Rozmowy programistyczne projektu (wyłącznie rozmowy tego konta)."""
    await _project(request, name)
    rows = await _workspace_conversations(_database(request), name, owner)
    return [_opis_rozmowy(row) for row in rows]


@api.post("/projects/{name}/conversations", status_code=status.HTTP_201_CREATED)
async def create_conversation(
    name: str, payload: NewConversation, request: Request, owner: uuid.UUID = Depends(wlasciciel)
) -> dict[str, Any]:
    """Nowa rozmowa z agentem w trybie ``code`` dla projektu.

    ``tryb="drzewo"`` zakłada osobne drzewo robocze (``git worktree``) i gałąź sesji;
    ``tryb="wspolne"`` – sesja pracuje w katalogu projektu, a zapis jest blokowany na czas
    przebiegu innej sesji.
    """
    root = await _project(request, name)
    settings = _settings(request)
    identyfikator = uuid.uuid4()
    meta: dict[str, Any] = {"mode": "code", "workspace": name, "tryb": payload.tryb}
    try:
        if payload.tryb == "drzewo":
            meta.update(await sesje_kodu.utworz_drzewo(settings, root, identyfikator))
        else:
            meta["galaz"] = _branch(root)
    except sesje_kodu.SesjaError as blad:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, str(blad)) from blad
    conversation = Conversation(
        id=identyfikator,
        owner_id=owner,
        title=(payload.title or "").strip() or f"Kod: {name}",
        meta=meta,
    )
    try:
        async with _database(request).session() as session:
            session.add(conversation)
    except BaseException:
        await sesje_kodu.usun_drzewo(settings, root, meta)
        raise
    return _opis_rozmowy(conversation)


@api.post("/projects/{name}/conversations/{conversation_id}/merge")
async def merge_conversation(
    name: str, conversation_id: uuid.UUID, request: Request, owner: uuid.UUID = Depends(wlasciciel)
) -> dict[str, Any]:
    """Scala gałąź sesji z osobnym drzewem do gałęzi projektu (``merge --no-ff``).

    Odpowiedź: ``{scalono, konflikty}``. Przy konflikcie scalenie jest przerwane, projekt
    zostaje bez zmian, a ``konflikty`` wymienia pliki do rozstrzygnięcia w sesji.
    """
    root = await _project(request, name)
    database = _database(request)
    rozmowy = {row.id: row for row in await _workspace_conversations(database, name, owner)}
    rozmowa = rozmowy.get(conversation_id)
    if rozmowa is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Nie znaleziono sesji.")
    if not (rozmowa.meta or {}).get("drzewo"):
        raise HTTPException(
            status.HTTP_400_BAD_REQUEST, "Ta sesja pracuje we wspólnym drzewie – nie ma czego scalać."
        )
    async with database.session() as session:
        trwa = (
            await session.scalars(
                select(Run.id).where(Run.conversation_id == conversation_id, Run.status.in_(ACTIVE_STATUSES))
            )
        ).first()
    if trwa:
        raise HTTPException(status.HTTP_409_CONFLICT, "W tej sesji trwa przebieg – poczekaj na jego koniec.")
    await _wolne_drzewo(request, name, owner)
    try:
        return await sesje_kodu.scal(_settings(request), root, rozmowa.meta or {}, rozmowa.title)
    except sesje_kodu.SesjaError as blad:
        raise HTTPException(status.HTTP_409_CONFLICT, str(blad)) from blad


# --- Terminal pomocniczy projektu ----------------------------------------------------
#
# Moduł Kod pokazywał pliki, zmiany i historię, ale nie dawał uruchomić niczego ręcznie:
# żeby zobaczyć wynik testów, trzeba było prosić o to agenta i czytać jego relację.
# Ten punkt końcowy wykonuje polecenie w katalogu projektu i oddaje surowe wyjście.
#
# Nie jest to powłoka i celowo nią nie jest. Polecenie wykonujemy listą argumentów, bez
# interpretacji przez `sh`, a pierwszy człon musi należeć do wykazu poniżej. Dzięki temu
# nie ma tu ani `rm -rf /`, ani `curl … | sh`, ani podstawień `$(…)` — a to, po co ludzie
# naprawdę sięgają w projekcie (testy, budowa, git, zależności), działa.

#: Programy, które wolno uruchomić w projekcie. Wykaz jest zamknięty i sprawdzany na
#: pierwszym członie polecenia; wszystko spoza niego jest odrzucane z nazwą programu.
DOZWOLONE_PROGRAMY = frozenset(
    {
        "cargo",
        "cat",
        "echo",
        "eslint",
        "find",
        "gh",
        "git",
        "go",
        "grep",
        "head",
        "ls",
        "make",
        "mypy",
        "node",
        "npm",
        "npx",
        "pnpm",
        "pytest",
        "python",
        "python3",
        "ruff",
        "rustc",
        "sed",
        "sort",
        "tail",
        "tsc",
        "uniq",
        "uv",
        "wc",
    }
)

#: Operatory powłoki łączące polecenia albo przekierowujące wyjście: potok, przekierowania,
#: średnik i `&` (także `&&`). Sprawdzane wyłącznie poza cudzysłowami.
OPERATORY_POWLOKI = frozenset("|<>;&")
#: Pozostałe znaki o znaczeniu w powłoce: podstawienia, grupowanie i podział wiersza.
#: Także sprawdzane wyłącznie poza cudzysłowami, bo w cudzysłowie trafiają do programu
#: dosłownie (`python3 -c "print(2+2)"`, `node -e "console.log(1)"`).
ZNAKI_PODSTAWIEN = frozenset("`$(){}\n")


def _znak_powloki_poza_cudzyslowem(tresc: str) -> str | None:
    """Pierwszy znak powłoki spoza cudzysłowów i spoza znaku ucieczki; ``None`` gdy go nie ma.

    Nie uruchamiamy powłoki, więc nawias czy `$` w cudzysłowie to zwykły argument programu.
    Znaczenie ma tylko tekst, który powłoka by zinterpretowała — czyli poza cudzysłowami.
    """
    cudzyslow = ""
    ucieczka = False
    for znak in tresc:
        if ucieczka:
            ucieczka = False
        elif znak == "\\" and cudzyslow != "'":
            ucieczka = True
        elif cudzyslow:
            if znak == cudzyslow:
                cudzyslow = ""
        elif znak in "'\"":
            cudzyslow = znak
        elif znak in OPERATORY_POWLOKI or znak in ZNAKI_PODSTAWIEN:
            return znak
    return None


#: Ile wyjścia oddajemy. Dłuższe i tak nie zmieści się w oknie, a wciągnięte do rozmowy
#: zjadłoby kontekst agenta.
LIMIT_WYJSCIA = 40_000

#: Limit czasu jednego polecenia. Budowa i testy bywają długie, ale nie bez końca.
LIMIT_CZASU_S = 600
#: Ile poleceń wolno wykonać na jednym koncie w oknie czasu.
#:
#: Każde polecenie to proces w piaskownicy, a te potrafią zająć rdzeń na kilka minut
#: (`pytest`, `npm install`, `cargo build`). Bez ograniczenia jedno konto trzymało
#: serwer w pętli tak długo, jak chciało. Limit jest hojny — ma zatrzymać zalew, a nie
#: przeszkadzać w pracy.
POLECEN_NA_OKNO = 60
OKNO_POLECEN_S = 300


class Polecenie(BaseModel):
    """Polecenie do wykonania w katalogu projektu."""

    polecenie: str = Field(min_length=1, max_length=2_000)


def _poza_projektem(katalog: Path, argument: str) -> bool:
    """Czy argument wskazuje plik spoza projektu (ścieżka bezwzględna, ``..``, katalog domowy).

    Wykaz programów pilnował, *co* wolno uruchomić, ale nie *na czym*: ``cat /etc/hostname``
    czytał dowolny plik prawami procesu API. Ścieżki sprawdzamy tą samą funkcją, co podgląd
    plików projektu.
    """
    wartosc = argument.split("=", 1)[1] if argument.startswith("-") and "=" in argument else argument
    if not wartosc or wartosc.startswith("-"):
        return False
    if wartosc.startswith("~"):
        return True
    if "/" not in wartosc and wartosc != "..":
        return False
    try:
        safe_path(katalog, wartosc)
    except WorkspaceError:
        return True
    return False


def _rozbierz(tresc: str, katalog: Path) -> list[str]:
    """Dzieli polecenie na argumenty i sprawdza, czy wolno je wykonać."""
    znak = _znak_powloki_poza_cudzyslowem(tresc)
    if znak in OPERATORY_POWLOKI:
        raise HTTPException(
            status.HTTP_422_UNPROCESSABLE_ENTITY,
            "Potoki, przekierowania i łączenie poleceń nie są obsługiwane. "
            "Uruchom jedno polecenie naraz.",
        )
    if znak is not None:
        raise HTTPException(
            status.HTTP_422_UNPROCESSABLE_ENTITY,
            "Podstawienia, nawiasy i nawiasy klamrowe poza cudzysłowem nie są obsługiwane. "
            "Ujmij argument w cudzysłów albo uruchom jedno proste polecenie.",
        )
    try:
        czesci = shlex.split(tresc)
    except ValueError as blad:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Niedomknięty cudzysłów.") from blad
    if not czesci:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Polecenie jest puste.")
    # Wykaz sprawdzamy po samej nazwie, ale wtedy `./git` albo `/tmp/git` z katalogu projektu
    # przechodziłby jako „git” i uruchamiał cudzy plik. Program podaje się nazwą — ścieżkę
    # rozwiązuje PATH piaskownicy, czyli łańcuch narzędzi serwera.
    nazwa = czesci[0]
    if "/" in nazwa:
        raise HTTPException(
            status.HTTP_422_UNPROCESSABLE_ENTITY,
            "Program podaje się samą nazwą (np. „git”), bez ścieżki.",
        )
    if nazwa not in DOZWOLONE_PROGRAMY:
        dozwolone = ", ".join(sorted(DOZWOLONE_PROGRAMY))
        raise HTTPException(
            status.HTTP_422_UNPROCESSABLE_ENTITY,
            f"Program „{nazwa}” nie jest tu dostępny. Wolno uruchomić: {dozwolone}.",
        )
    for argument in czesci[1:]:
        if _poza_projektem(katalog, argument):
            raise HTTPException(
                status.HTTP_422_UNPROCESSABLE_ENTITY,
                f"Argument „{argument}” wskazuje poza projekt. Terminal pracuje wyłącznie "
                "na plikach projektu.",
            )
    return czesci


#: Klonowanie tylko przez https, bez podmodułów i bez pomocnika haseł (repozytoria publiczne).
OPCJE_KLONU = (
    "-c",
    "core.quotepath=off",
    "-c",
    "protocol.allow=never",
    "-c",
    "protocol.https.allow=always",
    "-c",
    "credential.helper=",
    "clone",
    "--no-recurse-submodules",
)
#: Git bez pytań o hasło (terminal nie istnieje) i z przewidywalnym językiem komunikatów.
ZMIENNE_GITA = {"GIT_TERMINAL_PROMPT": "0", "GIT_ASKPASS": "", "SSH_ASKPASS": "", "LC_ALL": "C.UTF-8"}


def _klon_na_sieci_hosta(settings: Settings) -> bool:
    """Czy git klonujący repozytorium widzi sieć hosta (bez piaskownicy albo z jej siecią hosta)."""
    return not piaskownica_wlaczona(settings) or siec_hosta(settings)


def _wymagaj_piaskownicy_do_klonu(settings: Settings, owner: uuid.UUID) -> None:
    """Bez piaskownicy klon może zlecić tylko właściciel instalacji (jak terminal i agent).

    Git w procesie API ma sieć hosta (pętla zwrotna, sieć wewnętrzna) i pełny dysk serwera,
    a treść błędu wraca do klienta, więc konto klienta nie dostanie go tędy.
    """
    if not piaskownica_wlaczona(settings) and owner != ADMIN_OWNER:
        raise HTTPException(
            status.HTTP_503_SERVICE_UNAVAILABLE,
            "Klonowanie repozytorium jest chwilowo niedostępne (brak piaskownicy na serwerze).",
        )


async def _klonuj(settings: Settings, path: Path, url: str, owner: uuid.UUID) -> None:
    """``git clone`` repozytorium do nowego katalogu projektu — w piaskownicy, gdy działa.

    Klon w procesie API miał jego pełne środowisko (adres bazy, ścieżki kluczy, adresy usług)
    i sieć hosta, a zawartość repozytorium (hooki, filtry, konfiguracja) pochodzi od obcych.
    W piaskownicy git widzi tylko katalog projektu, czyste środowisko i sieć przez proxy.
    Bez piaskownicy (instalacja bez ``bwrap``) klon idzie w procesie API, ale tylko dla właściciela
    instalacji; konto klienta dostaje odmowę (503).
    """
    _wymagaj_piaskownicy_do_klonu(settings, owner)
    if not piaskownica_wlaczona(settings):
        # run_git dokłada core.quotepath sam, więc bez pierwszej pary opcji. Przekierowania HTTP
        # wyłączone: adres sprawdzony przed klonem nie może po cichu wskazać innego hosta.
        await run_git(
            settings,
            settings.kod_dir,
            "-c",
            "http.followRedirects=false",
            *OPCJE_KLONU[2:],
            "--",
            url,
            str(path),
            timeout=settings.kod_clone_timeout_s,
        )
        return
    path.mkdir(exist_ok=True)
    await przygotuj_sekrety()
    argumenty, srodowisko, lacze = _w_piaskownicy(
        settings, path, ["git", *OPCJE_KLONU, "--", url, "."], dodatkowe=ZMIENNE_GITA
    )
    try:
        if lacze is not None:
            lacze.otworz()
        proces = await asyncio.create_subprocess_exec(
            *argumenty,
            cwd=path,
            env=srodowisko,
            stdin=asyncio.subprocess.DEVNULL,
            stdout=asyncio.subprocess.PIPE,
            stderr=asyncio.subprocess.PIPE,
        )
        try:
            _, bledy = await asyncio.wait_for(proces.communicate(), settings.kod_clone_timeout_s)
        except TimeoutError:
            proces.kill()
            await proces.wait()
            raise HTTPException(
                status.HTTP_504_GATEWAY_TIMEOUT, "Polecenie git przekroczyło limit czasu."
            ) from None
    finally:
        if lacze is not None:
            lacze.zamknij()
    if proces.returncode != 0:
        komunikat = bledy.decode("utf-8", "replace").strip()
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, f"git: {komunikat[-400:] or 'błąd'}")


def _w_piaskownicy(
    settings: Settings, katalog: Path, czesci: list[str], dodatkowe: dict[str, str] | None = None
) -> tuple[list[str], dict[str, str], Lacze | None]:
    """Polecenie, środowisko procesu i łącze sieci: ta sama piaskownica, w której pracuje agent.

    Program z wykazu nadal wykonuje dowolny kod (``python``, ``make``, ``npm``), więc
    o granicy nie rozstrzyga wykaz, tylko przestrzeń montowań: widać projekt, łańcuch
    narzędzi i katalog domowy zadania, nie widać kodu Nexusa ani cudzych projektów. Sieci
    hosta też nie ma: ``npm install`` czy ``git clone`` idą przez proxy, jak proces CLI
    agenta i ``run_program``, a usługi na pętli zwrotnej serwera są poza zasięgiem. Łącze
    (``None`` przy sieci hosta) otwiera i zamyka wywołujący.
    """
    dom = settings.work_dir / f"terminal-{klucz_projektu(settings, katalog)}"
    dom.mkdir(parents=True, exist_ok=True)
    # Położenia SDK z /etc/environment z zapisem w katalogu domowym projektu (trwałym, więc
    # zależności npm i pnpm zostają między poleceniami); PATH, HOME i TMPDIR — jak dotąd.
    czyste = {
        **srodowisko_programow(dom),
        **srodowisko_piaskownicy(dom=str(dom)),
        **(dodatkowe or {}),
    }
    lacze = None if siec_hosta(settings) else Lacze()
    try:
        argumenty = polecenie_piaskownicy(
            znajdz_bwrap(),
            czesci,
            cwd=katalog,
            zapis=(katalog, dom),
            odczyt=(PAMIEC_SERWERA,),
            srodowisko_procesu=czyste,
            siec=lacze is None,
            proxy=lacze,
        )
    except BaseException:
        if lacze is not None:
            lacze.zamknij()
        raise
    # Środowisko budowane od zera. Poprzednio szło tu całe `os.environ` procesu roboczego:
    # adres bazy, ścieżki do plików z kluczem aplikacji Home i hasłem chmury, adresy usług
    # wewnętrznych. `node -p process.env` z konta klienta wypisywał to jednym poleceniem.
    return argumenty, czyste, lacze


#: Ostatnie uruchomienia poleceń na konto (czas jednostajny, nie zegar ścienny).
_uruchomienia: dict[str, deque[float]] = defaultdict(deque)


def _przepustnica(owner: uuid.UUID) -> None:
    """Odmawia, gdy konto wykonało już za dużo poleceń w oknie czasu."""
    wpisy = _uruchomienia[str(owner)]
    prog = time.monotonic() - OKNO_POLECEN_S
    while wpisy and wpisy[0] < prog:
        wpisy.popleft()
    if len(wpisy) >= POLECEN_NA_OKNO:
        raise HTTPException(
            status.HTTP_429_TOO_MANY_REQUESTS,
            "Za dużo poleceń naraz. Odczekaj chwilę i spróbuj ponownie.",
        )
    wpisy.append(time.monotonic())


@api.post("/projects/{name}/command")
async def uruchom_polecenie(
    name: str, payload: Polecenie, request: Request, owner: uuid.UUID = Depends(wlasciciel)
) -> dict[str, Any]:
    """Wykonuje polecenie w katalogu projektu (w piaskownicy) i oddaje jego wyjście."""
    _przepustnica(owner)
    katalog = await _project(request, name)
    settings = _settings(request)
    czesci = _rozbierz(payload.polecenie.strip(), katalog)
    lacze: Lacze | None = None
    if piaskownica_wlaczona(settings):
        # Pierwsze przeszukanie łańcucha po starcie API w wątku, nie w pętli zdarzeń (P1).
        await przygotuj_sekrety()
        argumenty, srodowisko, lacze = _w_piaskownicy(settings, katalog, czesci)
    elif owner == ADMIN_OWNER:
        argumenty, srodowisko = czesci, dict(os.environ)
    else:
        # Bez piaskownicy polecenie widziałoby cały dysk serwera. Właściciel instalacji
        # ma do niego dostęp tak czy inaczej; konto klienta – nie i nie dostanie go tędy.
        raise HTTPException(
            status.HTTP_503_SERVICE_UNAVAILABLE,
            "Terminal projektu jest chwilowo niedostępny (brak piaskownicy na serwerze).",
        )

    async def bieg() -> tuple[int, str]:
        proces = await asyncio.create_subprocess_exec(
            *argumenty,
            cwd=katalog,
            env=srodowisko,
            stdout=asyncio.subprocess.PIPE,
            stderr=asyncio.subprocess.STDOUT,
        )
        try:
            surowe, _ = await asyncio.wait_for(proces.communicate(), timeout=LIMIT_CZASU_S)
        except TimeoutError:
            proces.kill()
            await proces.wait()
            raise
        return proces.returncode or 0, surowe.decode("utf-8", "replace")

    try:
        if lacze is not None:
            # Proxy słucha, zanim w piaskownicy ruszy przekaźnik.
            lacze.otworz()
        kod, wyjscie = await bieg()
    except TimeoutError:
        raise HTTPException(
            status.HTTP_504_GATEWAY_TIMEOUT,
            f"Polecenie przekroczyło {LIMIT_CZASU_S // 60} minut i zostało przerwane.",
        ) from None
    except FileNotFoundError:
        raise HTTPException(
            status.HTTP_422_UNPROCESSABLE_ENTITY,
            f"Nie ma programu „{czesci[0]}” na tym serwerze.",
        ) from None
    finally:
        if lacze is not None:
            lacze.zamknij()

    obciete = len(wyjscie) > LIMIT_WYJSCIA
    return {
        "kod": kod,
        "wyjscie": wyjscie[-LIMIT_WYJSCIA:] if obciete else wyjscie,
        "obciete": obciete,
        "polecenie": " ".join(czesci),
    }


# --- operacje na plikach projektu (przeglądarka plików, 8.4) --------------------------------------

#: Ile wyników wyszukiwania oddajemy i ile czasu ma na nie git.
SZUKAJ_LIMIT_WYNIKOW = 200
SZUKAJ_LIMIT_CZASU_S = 10
SZUKAJ_MAX_TEKST = 300
#: Ile plików naraz przyjmuje wgrywanie.
WGRAJ_MAX_PLIKOW = 50


def _wpis(root: Path, relative: str) -> Path:
    """Ścieżka wpisu do zmiany nazwy lub usunięcia: końcowe dowiązanie zostaje dowiązaniem.

    ``safe_path`` rozwiązuje dowiązania, więc usunięcie „dowiązania” skasowałoby to, na co
    wskazuje. Katalog nadrzędny rozwiązujemy i sprawdzamy, a ostatni człon zostawiamy dosłownie.
    """
    pure = PurePosixPath(relative.replace("\\", "/").rstrip("/"))
    if not pure.name or pure.name in {".", ".."}:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Wskaż plik lub katalog wewnątrz projektu.")
    rodzic = _inside(root, pure.parent.as_posix())
    wpis = rodzic / pure.name
    if _zastrzezona(root, wpis):
        raise HTTPException(
            status.HTTP_403_FORBIDDEN, "Ten katalog jest zastrzeżony i nie można go zmieniać."
        )
    return wpis


async def _wolne_drzewo(request: Request, name: str, owner: uuid.UUID) -> None:
    """409, gdy w projekcie trwa przebieg agenta piszący do wspólnego drzewa."""
    blokujaca = await _sesja_piszaca_we_wspolnym_drzewie(_database(request), name, owner)
    if blokujaca is not None:
        raise HTTPException(status.HTTP_409_CONFLICT, _komunikat_pracy_sesji(blokujaca))


def _bezpieczna_nazwa(nazwa: str | None) -> str:
    """Sama nazwa pliku z wgrywania (bez katalogów, znaków sterujących i ukrytych nazw ``.git``)."""
    czysta = re.sub(r"[\x00-\x1f\x7f]", "", (nazwa or "").replace("\\", "/").rsplit("/", 1)[-1]).strip()
    if not czysta or czysta in {".", ".."} or len(czysta) > 255:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Niepoprawna nazwa pliku.")
    return czysta


@api.post("/projects/{name}/files", status_code=status.HTTP_201_CREATED)
async def create_entry(
    name: str, payload: NowyWpis, request: Request, owner: uuid.UUID = Depends(wlasciciel)
) -> dict[str, Any]:
    """Tworzy pusty plik albo katalog (nie nadpisuje istniejącego)."""
    root = await _project(request, name)
    path = _dozwolona_sciezka(root, payload.sciezka)
    await _wolne_drzewo(request, name, owner)
    if path.exists() or path.is_symlink():
        raise HTTPException(status.HTTP_409_CONFLICT, "Taki plik lub katalog już istnieje.")

    def utworz() -> None:
        *czlony, nazwa = _czlony(root, path)
        katalog = _otworz_katalog(root, czlony, utworz=True)
        try:
            if payload.katalog:
                os.mkdir(nazwa, 0o755, dir_fd=katalog)
            else:
                flagi = os.O_WRONLY | os.O_CREAT | os.O_EXCL | os.O_NOFOLLOW
                os.close(os.open(nazwa, flagi, 0o644, dir_fd=katalog))
        finally:
            os.close(katalog)

    try:
        await asyncio.to_thread(utworz)
    except FileExistsError:
        raise HTTPException(status.HTTP_409_CONFLICT, "Taki plik lub katalog już istnieje.") from None
    except (NotADirectoryError, OSError):
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Nie można utworzyć wpisu w tym miejscu.") from None
    return {"sciezka": _relative(root, path), "katalog": payload.katalog}


@api.post("/projects/{name}/files/upload", status_code=status.HTTP_201_CREATED)
async def upload_files(
    name: str,
    request: Request,
    katalog: str = "",
    pliki: list[UploadFile] = File(...),  # noqa: B008
    owner: uuid.UUID = Depends(wlasciciel),
) -> list[dict[str, Any]]:
    """Wgrywa pliki do katalogu projektu (bez nadpisywania istniejących)."""
    root = await _project(request, name)
    cel = root.resolve() if not katalog.strip("/") else _dozwolona_sciezka(root, katalog)
    if _zastrzezona(root, cel):
        raise HTTPException(
            status.HTTP_403_FORBIDDEN, "Ten katalog jest zastrzeżony i nie można go zmieniać."
        )
    if not cel.is_dir():
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Nie znaleziono katalogu.")
    if not pliki or len(pliki) > WGRAJ_MAX_PLIKOW:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, f"Wgraj od 1 do {WGRAJ_MAX_PLIKOW} plików naraz.")
    await _wolne_drzewo(request, name, owner)
    przyjete: list[tuple[str, bytes]] = []
    for plik in pliki:
        nazwa = _bezpieczna_nazwa(plik.filename)
        if nazwa.lower() in KATALOGI_ZASTRZEZONE:
            raise HTTPException(status.HTTP_403_FORBIDDEN, "Ta nazwa jest zastrzeżona i nie można jej użyć.")
        dane = await plik.read(MAX_ZAPIS_BAJTOW + 1)
        if len(dane) > MAX_ZAPIS_BAJTOW:
            raise HTTPException(
                status.HTTP_413_CONTENT_TOO_LARGE, f"Plik „{nazwa}” jest większy niż 5 MB."
            )
        zajeta = any(nazwa == wczesniej for wczesniej, _ in przyjete)
        if zajeta or (cel / nazwa).exists() or (cel / nazwa).is_symlink():
            raise HTTPException(status.HTTP_409_CONFLICT, f"Plik „{nazwa}” już istnieje w tym katalogu.")
        przyjete.append((nazwa, dane))

    def zapisz_wszystkie() -> None:
        katalog = _otworz_katalog(root, _czlony(root, cel))
        try:
            for nazwa, dane in przyjete:
                flagi = os.O_WRONLY | os.O_CREAT | os.O_EXCL | os.O_NOFOLLOW
                with os.fdopen(os.open(nazwa, flagi, 0o644, dir_fd=katalog), "wb") as uchwyt:
                    uchwyt.write(dane)
        finally:
            os.close(katalog)

    try:
        await asyncio.to_thread(zapisz_wszystkie)
    except FileExistsError:
        raise HTTPException(status.HTTP_409_CONFLICT, "Plik o tej nazwie już istnieje.") from None
    except OSError:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, _PODMIENIONA) from None
    return [
        {"sciezka": _relative(root, cel / nazwa), "rozmiar": len(dane)} for nazwa, dane in przyjete
    ]


@api.patch("/projects/{name}/files")
async def move_entry(
    name: str, payload: PrzeniesienieWpisu, request: Request, owner: uuid.UUID = Depends(wlasciciel)
) -> dict[str, str]:
    """Zmienia nazwę albo przenosi plik lub katalog w obrębie projektu."""
    root = await _project(request, name)
    zrodlo = _wpis(root, payload.z)
    cel = _wpis(root, payload.na)
    await _wolne_drzewo(request, name, owner)
    if not (zrodlo.exists() or zrodlo.is_symlink()):
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Nie znaleziono pliku ani katalogu.")
    if cel.exists() or cel.is_symlink():
        raise HTTPException(status.HTTP_409_CONFLICT, "Miejsce docelowe jest już zajęte.")
    if zrodlo.is_dir() and not zrodlo.is_symlink() and cel.is_relative_to(zrodlo):
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Nie można przenieść katalogu do jego wnętrza.")

    def przenies() -> None:
        *czlony_z, nazwa_z = _czlony(root, zrodlo)
        *czlony_na, nazwa_na = _czlony(root, cel)
        katalog_z = _otworz_katalog(root, czlony_z)
        try:
            katalog_na = _otworz_katalog(root, czlony_na, utworz=True)
            try:
                os.rename(nazwa_z, nazwa_na, src_dir_fd=katalog_z, dst_dir_fd=katalog_na)
            finally:
                os.close(katalog_na)
        finally:
            os.close(katalog_z)

    try:
        await asyncio.to_thread(przenies)
    except OSError:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Nie można przenieść tego wpisu.") from None
    baza = root.resolve()
    return {"z": zrodlo.relative_to(baza).as_posix(), "na": cel.relative_to(baza).as_posix()}


@api.delete("/projects/{name}/files")
async def delete_entry(
    name: str,
    request: Request,
    sciezka: str = Query(..., min_length=1),
    owner: uuid.UUID = Depends(wlasciciel),
) -> dict[str, bool]:
    """Usuwa plik albo katalog projektu (bezpowrotnie; dowiązanie – samo dowiązanie)."""
    root = await _project(request, name)
    wpis = _wpis(root, sciezka)
    await _wolne_drzewo(request, name, owner)
    if not (wpis.exists() or wpis.is_symlink()):
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Nie znaleziono pliku ani katalogu.")

    def usun() -> None:
        *czlony, nazwa = _czlony(root, wpis)
        katalog = _otworz_katalog(root, czlony)
        try:
            if stat.S_ISDIR(os.stat(nazwa, dir_fd=katalog, follow_symlinks=False).st_mode):
                # ``rmtree`` z ``dir_fd`` nie wchodzi w dowiązania podłożone w trakcie usuwania.
                shutil.rmtree(nazwa, dir_fd=katalog)
            else:
                os.unlink(nazwa, dir_fd=katalog)
        finally:
            os.close(katalog)

    try:
        await asyncio.to_thread(usun)
    except FileNotFoundError:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Nie znaleziono pliku ani katalogu.") from None
    except OSError:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, _PODMIENIONA) from None
    return {"ok": True}


@api.get("/projects/{name}/search")
async def search_files(
    name: str, request: Request, q: str = Query(..., min_length=1, max_length=200)
) -> list[dict[str, Any]]:
    """Szuka tekstu w plikach projektu (``git grep`` bez wyrażeń regularnych, z limitem wyników)."""
    root = await _project(request, name)
    if not (root / ".git").is_dir():
        return []
    kod, wyjscie, _ = await run_git(
        _settings(request),
        root,
        "grep",
        "-n",
        "-I",
        "-z",
        "--fixed-strings",
        "--untracked",
        "--max-count=50",
        "-e",
        q,
        "--",
        ".",
        ":(exclude).nexus-sesje",
        timeout=SZUKAJ_LIMIT_CZASU_S,
        check=False,
    )
    if kod not in (0, 1):
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Nie udało się przeszukać projektu.")
    wyniki: list[dict[str, Any]] = []
    for wiersz in wyjscie.decode("utf-8", "replace").split("\n"):
        czesci = wiersz.split("\x00", 2)
        if len(czesci) != 3 or not czesci[1].isdigit():
            continue
        wyniki.append({"sciezka": czesci[0], "wiersz": int(czesci[1]), "tekst": czesci[2][:SZUKAJ_MAX_TEKST]})
        if len(wyniki) >= SZUKAJ_LIMIT_WYNIKOW:
            break
    return wyniki


# --- podgląd plików projektu (strona w ramce) -----------------------------------------------------
#
# Plik projektu podajemy tak, jak strony użytkownika: przez ``strony._site_response`` z nagłówkiem
# ``SITE_CSP`` (``sandbox``, więc dokument nie ma pochodzenia aplikacji i nie sięga do jej ciasteczek).
# Ścieżki względne w HTML działają, bo podgląd to katalog: ``…/preview/index.html`` ładuje
# ``…/podglad/style.css``. Ramka w piaskownicy nie wysyła ciasteczek sesji, więc dla niej służy
# adres z podpisem (``GET …/podglad-adres``), a ta sama treść jest też pod adresem z sesją.

PODGLAD_WAZNOSC_S = 3600


def _klucz_podgladu(settings: Settings) -> bytes:
    """Klucz podpisu adresów podglądu (plik 600 w katalogu projektów, tworzony raz)."""
    sciezka = settings.kod_dir / ".klucz-podgladu"
    try:
        return sciezka.read_bytes()
    except FileNotFoundError:
        settings.kod_dir.mkdir(parents=True, exist_ok=True)
        klucz = os.urandom(32)
        try:
            uchwyt = os.open(sciezka, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
        except FileExistsError:
            return sciezka.read_bytes()
        with os.fdopen(uchwyt, "wb") as plik:
            plik.write(klucz)
        return klucz


def _podpis_podgladu(settings: Settings, owner: uuid.UUID, name: str, wygasa: int) -> str:
    tresc = f"{owner}:{name}:{wygasa}".encode()
    return hmac.new(_klucz_podgladu(settings), tresc, hashlib.sha256).hexdigest()[:40]


def token_podgladu(settings: Settings, owner: uuid.UUID, name: str, teraz: float | None = None) -> str:
    """Podpisany token podglądu projektu: ``<wygasa>.<konto>.<podpis>``."""
    wygasa = int((teraz or time.time()) + PODGLAD_WAZNOSC_S)
    return f"{wygasa}.{owner}.{_podpis_podgladu(settings, owner, name, wygasa)}"


def _wlasciciel_z_tokenu(settings: Settings, name: str, token: str) -> uuid.UUID | None:
    wygasa_tekst, _, reszta = token.partition(".")
    konto_tekst, _, podpis = reszta.partition(".")
    if not wygasa_tekst.isdigit() or int(wygasa_tekst) < time.time():
        return None
    try:
        owner = uuid.UUID(konto_tekst)
    except ValueError:
        return None
    oczekiwany = _podpis_podgladu(settings, owner, name, int(wygasa_tekst))
    return owner if hmac.compare_digest(podpis, oczekiwany) else None


def _plik_srodowiskowy(root: Path, path: Path) -> bool:
    """Czy ścieżka wskazuje plik ``.env`` albo ``.env.*`` (dowolny człon ścieżki w projekcie)."""
    try:
        czesci = path.relative_to(root.resolve()).parts
    except ValueError:
        return True
    return any(czesc.lower() == ".env" or czesc.lower().startswith(".env.") for czesc in czesci)


def _odpowiedz_podgladu(
    root: Path, sciezka: str, przekierowanie: str, narzedzia: bool = False, bez_sekretow: bool = False
) -> Response:
    """Plik projektu z nagłówkami ``SITE_CSP``; katalog podaje swój ``index.html``.

    ``narzedzia`` (``?narzedzia=1``) wstrzykuje do HTML skrypt narzędzi inspekcji podglądu WWW.
    ``bez_sekretow`` (adres z podpisem, dostępny bez sesji) nie podaje plików ``.env`` i ``.env.*``.
    """
    try:
        cel = safe_path(root, sciezka)
    except WorkspaceError:
        return _not_found()
    if _zastrzezona(root, cel) and cel != root.resolve():
        return _not_found()
    if bez_sekretow and _plik_srodowiskowy(root, cel):
        return _not_found()
    if cel.is_dir():
        if sciezka and not sciezka.endswith("/"):
            cel_przekierowania = przekierowanie + "/" + ("?narzedzia=1" if narzedzia else "")
            return RedirectResponse(cel_przekierowania, status_code=status.HTTP_308_PERMANENT_REDIRECT)
        cel = cel / "index.html"
    try:
        fd = _otworz_plik(root, cel)
    except (OSError, ValueError):
        return _not_found()
    return _site_response(cel, cache="no-store", narzedzia=narzedzia, fd=fd)


@api.get("/projects/{name}/preview-address")
async def adres_podgladu(
    name: str, request: Request, owner: uuid.UUID = Depends(wlasciciel)
) -> dict[str, Any]:
    """Adres podglądu do ramki: katalog projektu pod podpisanym tokenem (ważny godzinę)."""
    await _project(request, name)
    token = token_podgladu(_settings(request), owner, name)
    return {"adres": f"/api/kod/preview/{token}/{name}/", "wygasa_za_s": PODGLAD_WAZNOSC_S}


@api.get("/projects/{name}/preview/{sciezka:path}", include_in_schema=False)
async def podglad_pliku(name: str, sciezka: str, request: Request, narzedzia: int = 0) -> Response:
    """Plik projektu jako strona w piaskownicy (``SITE_CSP``), dla sesji aplikacji."""
    root = await _project(request, name)
    return await asyncio.to_thread(
        _odpowiedz_podgladu, root, sciezka, f"/api/kod/projects/{name}/preview/{sciezka}", narzedzia == 1
    )


@publiczny.get("/preview/{token}/{name}/{sciezka:path}", include_in_schema=False)
async def podglad_pliku_z_tokenem(
    token: str, name: str, sciezka: str, request: Request, narzedzia: int = 0
) -> Response:
    """Ten sam podgląd pod adresem z podpisem – dla ramki, która nie niesie ciasteczek."""
    settings = _settings(request)
    owner = _wlasciciel_z_tokenu(settings, name, token)
    root = None
    if owner is not None:
        try:
            root = projekt_konta(settings, name, owner)
        except WorkspaceError:
            root = None
    if root is None:
        return Response(
            "Podgląd wygasł – odśwież stronę modułu.",
            status_code=status.HTTP_403_FORBIDDEN,
            media_type="text/plain; charset=utf-8",
            headers={"Content-Security-Policy": SITE_CSP},
        )
    return await asyncio.to_thread(
        _odpowiedz_podgladu,
        root,
        sciezka,
        f"/api/kod/preview/{token}/{name}/{sciezka}",
        narzedzia == 1,
        True,
    )


router.include_router(api)
router.include_router(publiczny)

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
