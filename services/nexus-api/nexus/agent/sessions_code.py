# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/agent/sessions_code.py
# Responsibility:   Implements sessions_code.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Sesje Kodu w jednym projekcie: wspólne drzewo z blokadą albo osobne drzewo robocze.

Dwie sesje agenta w tym samym katalogu nadpisywałyby sobie pliki, więc użytkownik wybiera przy
zakładaniu drugiej sesji jeden z dwóch trybów:

* ``wspolne`` – „jedna sesja na jednej gałęzi”: wszystkie sesje pracują w katalogu projektu,
  a zapis jest zablokowany, dopóki trwa przebieg innej sesji (``blokujaca_sesja``);
* ``drzewo`` – „nowe drzewo robocze”: sesja dostaje ``git worktree`` w ``<projekt>/.nexus-sesje/<id>``
  i gałąź ``nexus/sesja-<skrót>``; wynik wraca do gałęzi projektu przez ``scal``.

Metadane rozmowy (``Conversation.meta``): ``tryb``, ``galaz``, ``galaz_bazowa`` i ``drzewo`` –
ścieżka drzewa *względna* wobec katalogu projektu (serwer nie wystawia klientowi swoich ścieżek).
"""

from __future__ import annotations

import asyncio
import contextlib
import os
import re
import shutil
import stat
import uuid
from collections.abc import Mapping
from pathlib import Path
from typing import Any

from sqlalchemy import select

from nexus.agent import sandbox as piaskownica
from nexus.agent.spaces import WorkspaceError, safe_path
from nexus.config import Settings
from nexus.db import Conversation, Database, Run

KATALOG_SESJI = ".nexus-sesje"
PREFIKS_GALEZI = "nexus/sesja-"
TRYBY = ("wspolne", "drzewo")
ACTIVE_STATUSES = ("queued", "running")
LIMIT_CZASU_GITA_S = 60

#: Otwarcie katalogu projektu bez podążania za dowiązaniem (ostatni człon ścieżki).
FLAGI_KATALOGU = os.O_RDONLY | os.O_DIRECTORY | os.O_NOFOLLOW | os.O_CLOEXEC
#: Deskryptor samej ścieżki katalogu dla ``bwrap --bind-fd``.
FLAGI_MONTOWANIA = os.O_PATH | os.O_DIRECTORY | os.O_NOFOLLOW | os.O_CLOEXEC

#: Klucze konfiguracji repozytorium, którymi git uruchamia zewnętrzne programy albo dołącza inne
#: pliki konfiguracji. Haki i ``core.fsmonitor`` wyłącza ``BEZPIECZNY_GIT``.
RYZYKOWNA_KONFIGURACJA = re.compile(
    r"^(filter\.|include\.|includeif\.|credential\.|gpg\.|uploadpack\.|"
    r"merge\..+\.driver$|diff\.external$|diff\..+\.(command|textconv)$|"
    r"core\.(sshcommand|pager|editor|askpass|gitproxy|alternaterefscommand)$|sequence\.editor$)"
)

#: Git w projekcie, w którym agent ma prawo zapisu, nie może uruchamiać jego haków i pomocników:
#: to kod napisany przez sesję. Pozostałe mechanizmy (filtry, sterowniki scalania i różnic)
#: zamyka piaskownica w ``uruchom_git``.
BEZPIECZNY_GIT = (
    "-c",
    "core.quotepath=off",
    "-c",
    "core.hooksPath=/dev/null",
    "-c",
    "core.fsmonitor=false",
    "-c",
    "commit.gpgsign=false",
)

_zamki: dict[str, asyncio.Lock] = {}


class SesjaError(ValueError):
    """Operacja na sesji Kodu niemożliwa; komunikat jest po polsku i trafia do klienta."""


class LimitCzasuGita(SesjaError):
    """Polecenie git nie skończyło się w wyznaczonym czasie."""


def zamek_projektu(root: Path) -> asyncio.Lock:
    """Jeden zamek na projekt: równoległe ``worktree add`` i ``merge`` zderzałyby się na ``index.lock``."""
    return _zamki.setdefault(str(root.resolve()), asyncio.Lock())


def galaz_sesji(identyfikator: uuid.UUID) -> str:
    return f"{PREFIKS_GALEZI}{identyfikator.hex[:8]}"


def drzewo_sesji(identyfikator: uuid.UUID) -> str:
    """Ścieżka drzewa sesji względem katalogu projektu."""
    return f"{KATALOG_SESJI}/{identyfikator}"


def sciezka_drzewa(root: Path, meta: Mapping[str, Any] | None) -> Path | None:
    """Katalog drzewa roboczego sesji z metadanych rozmowy; ``None`` dla sesji we wspólnym drzewie.

    Ścieżka idzie przez ``safe_path`` i musi leżeć w ``.nexus-sesje`` – uszkodzone albo podmienione
    metadane nie wskażą agentowi katalogu spoza projektu.
    """
    wzgledna = str((meta or {}).get("drzewo") or "")
    if not wzgledna:
        return None
    if not wzgledna.startswith(f"{KATALOG_SESJI}/"):
        raise SesjaError("Metadane sesji wskazują niepoprawne drzewo robocze.")
    try:
        cel = safe_path(root, wzgledna)
    except WorkspaceError as blad:
        raise SesjaError("Metadane sesji wskazują niepoprawne drzewo robocze.") from blad
    if not cel.is_dir():
        raise SesjaError("Drzewo robocze tej sesji nie istnieje. Załóż nową sesję.")
    return cel


def ma_repozytorium(root: Path) -> bool:
    """Czy ``.git`` projektu jest zwykłym katalogiem (dowiązanie wskazywałoby poza projekt)."""
    git_dir = root / ".git"
    return git_dir.is_dir() and not git_dir.is_symlink()


def katalog_git(root: Path) -> Path:
    """Katalog ``.git`` projektu dla sesji z osobnym drzewem; dowiązanie (podłożone z terminala) to błąd."""
    git_dir = root.resolve() / ".git"
    if not ma_repozytorium(git_dir.parent):
        raise SesjaError("Repozytorium projektu jest uszkodzone: .git musi być katalogiem w projekcie.")
    return git_dir


def otworz_katalog(root: Path, wzgledna: str) -> int:
    """Deskryptor ``O_PATH`` katalogu w projekcie, otwieranego człon po członie bez dowiązań.

    ``bwrap --bind-fd`` montuje dokładnie otwarty katalog: podmiana ścieżki dowiązaniem między
    sprawdzeniem a startem piaskownicy nie zmienia tego, co trafi do zapisu.
    """
    czlony = Path(wzgledna).parts
    if not czlony or any(czlon in ("", ".", "..", "/") for czlon in czlony):
        raise SesjaError("Metadane sesji wskazują niepoprawne drzewo robocze.")
    deskryptor = os.open(root.resolve(), FLAGI_MONTOWANIA)
    try:
        for czlon in czlony:
            nastepny = os.open(czlon, FLAGI_MONTOWANIA, dir_fd=deskryptor)
            os.close(deskryptor)
            deskryptor = nastepny
    except BaseException as blad:
        os.close(deskryptor)
        if isinstance(blad, OSError):
            raise SesjaError(
                "Katalog sesji w projekcie został zmieniony (dowiązanie albo brak katalogu). "
                "Załóż nową sesję."
            ) from blad
        raise
    return deskryptor


def otworz_katalogi_sesji(git_dir: Path, drzewo: Path) -> tuple[tuple[int, Path], ...]:
    """Deskryptory ``.git`` projektu i drzewa sesji z ich ścieżkami w piaskownicy."""
    projekt = git_dir.parent
    git_fd = otworz_katalog(projekt, ".git")
    try:
        drzewo_fd = otworz_katalog(projekt, str(drzewo.relative_to(projekt)))
    except BaseException:
        os.close(git_fd)
        raise
    return ((git_fd, git_dir), (drzewo_fd, drzewo))


def zamknij_katalogi(katalogi: tuple[tuple[int, Path], ...]) -> None:
    for deskryptor, _ in katalogi:
        os.close(deskryptor)


def czytaj_head(root: Path) -> str:
    """Treść ``.git/HEAD`` bez podążania za dowiązaniami — inaczej serwer oddałby początek cudzego pliku."""
    try:
        git_fd = os.open(root / ".git", FLAGI_KATALOGU)
    except OSError:
        return ""
    try:
        plik_fd = os.open("HEAD", os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK | os.O_CLOEXEC, dir_fd=git_fd)
    except OSError:
        return ""
    finally:
        os.close(git_fd)
    with os.fdopen(plik_fd, "rb") as plik:
        if not stat.S_ISREG(os.fstat(plik.fileno()).st_mode):
            return ""
        return plik.read(256).decode("utf-8", "replace").strip()


def srodowisko_gita(settings: Settings) -> dict[str, str]:
    """Środowisko gita budowane od zera: bez konfiguracji serwera i bez konfiguracji systemu i konta."""
    return piaskownica.srodowisko(
        {
            "GIT_CONFIG_NOSYSTEM": "1",
            "GIT_CONFIG_GLOBAL": "/dev/null",
            "GIT_ATTR_NOSYSTEM": "1",
            "GIT_TERMINAL_PROMPT": "0",
            "GIT_ASKPASS": "",
            "SSH_ASKPASS": "",
            "GIT_AUTHOR_NAME": settings.kod_git_name,
            "GIT_AUTHOR_EMAIL": settings.kod_git_email,
            "GIT_COMMITTER_NAME": settings.kod_git_name,
            "GIT_COMMITTER_EMAIL": settings.kod_git_email,
            "LC_ALL": "C.UTF-8",
        }
    )


async def _wynik(proces: asyncio.subprocess.Process, limit_s: float) -> tuple[bytes, bytes]:
    try:
        return await asyncio.wait_for(proces.communicate(), limit_s)
    except TimeoutError:
        proces.kill()
        await proces.wait()
        raise LimitCzasuGita("Polecenie git przekroczyło limit czasu.") from None


async def _sprawdz_konfiguracje(cwd: Path, zmienne: dict[str, str]) -> None:
    """Bez piaskownicy: odmowa pracy na repozytorium, którego konfiguracja uruchamia programy."""
    proces = await asyncio.create_subprocess_exec(
        "git",
        "config",
        "--list",
        "--null",
        cwd=cwd,
        env=zmienne,
        stdin=asyncio.subprocess.DEVNULL,
        stdout=asyncio.subprocess.PIPE,
        stderr=asyncio.subprocess.DEVNULL,
    )
    wyjscie, _ = await _wynik(proces, LIMIT_CZASU_GITA_S)
    for wpis in wyjscie.decode("utf-8", "replace").split("\x00"):
        klucz = wpis.split("\n", 1)[0].strip().lower()
        if klucz and RYZYKOWNA_KONFIGURACJA.match(klucz):
            raise SesjaError(
                f"Ustawienie repozytorium „{klucz}” uruchamia zewnętrzny program, więc Nexus nie wykona "
                "na tym projekcie polecenia git. Usuń je z pliku .git/config i spróbuj ponownie."
            )


async def uruchom_git(
    settings: Settings, projekt: Path, cwd: Path, *argumenty: str, limit_s: float = LIMIT_CZASU_GITA_S
) -> tuple[int, bytes, bytes]:
    """Git na repozytorium projektu; zwraca kod wyjścia, stdout i stderr.

    Konfigurację, atrybuty i metadane repozytorium pisze sesja agenta albo terminal konta, więc
    git serwera wykonuje się w piaskownicy: widzi wyłącznie katalog ``projekt`` (do zapisu)
    i łańcuch narzędzi, bez sieci i bez środowiska serwera. Bez piaskownicy (instalacja bez
    ``bwrap``) repozytorium z konfiguracją uruchamiającą programy jest odrzucane.
    """
    polecenie = ["git", *BEZPIECZNY_GIT, *argumenty]
    zmienne = srodowisko_gita(settings)
    if settings.agent_piaskownica and piaskownica.dostepna():
        await piaskownica.przygotuj_sekrety()
        polecenie = piaskownica.polecenie(
            piaskownica.znajdz_bwrap(), polecenie, cwd=cwd, zapis=(projekt,), srodowisko_procesu=zmienne
        )
        zmienne = piaskownica.srodowisko_bwrap()
    else:
        await _sprawdz_konfiguracje(cwd, zmienne)
    proces = await asyncio.create_subprocess_exec(
        *polecenie,
        cwd=cwd,
        env=zmienne,
        stdin=asyncio.subprocess.DEVNULL,
        stdout=asyncio.subprocess.PIPE,
        stderr=asyncio.subprocess.PIPE,
    )
    wyjscie, bledy = await _wynik(proces, limit_s)
    return proces.returncode or 0, wyjscie, bledy


async def git(
    settings: Settings, cwd: Path, *argumenty: str, projekt: Path | None = None
) -> tuple[int, str, str]:
    """Git na repozytorium projektu (``uruchom_git``); ``projekt`` — gdy ``cwd`` to drzewo sesji."""
    kod, wyjscie, bledy = await uruchom_git(settings, projekt or cwd, cwd, *argumenty)
    return kod, wyjscie.decode("utf-8", "replace"), bledy.decode("utf-8", "replace").strip()


async def galaz_projektu(settings: Settings, root: Path) -> str:
    """Bieżąca gałąź katalogu projektu; błąd, gdy projekt nie ma gałęzi z commitem."""
    if not ma_repozytorium(root):
        raise SesjaError("Projekt nie ma repozytorium git – osobne drzewo robocze wymaga git.")
    kod, wyjscie, _ = await git(settings, root, "symbolic-ref", "--short", "-q", "HEAD")
    galaz = wyjscie.strip()
    if kod != 0 or not galaz:
        raise SesjaError("Projekt nie jest na żadnej gałęzi – przełącz się na gałąź i spróbuj ponownie.")
    kod, _, _ = await git(settings, root, "rev-parse", "--verify", "-q", "HEAD")
    if kod != 0:
        raise SesjaError("Projekt nie ma jeszcze żadnego commitu – zatwierdź zmiany i spróbuj ponownie.")
    return galaz


def _wyklucz_katalog_sesji(root: Path) -> None:
    """Dopisuje ``.nexus-sesje/`` do ``.git/info/exclude``; każdy człon otwierany bez dowiązań."""
    wpis = f"{KATALOG_SESJI}/"
    try:
        git_fd = os.open(root / ".git", FLAGI_KATALOGU)
        try:
            with contextlib.suppress(FileExistsError):
                os.mkdir("info", 0o755, dir_fd=git_fd)
            info_fd = os.open("info", FLAGI_KATALOGU, dir_fd=git_fd)
        finally:
            os.close(git_fd)
        try:
            plik_fd = os.open(
                "exclude", os.O_RDWR | os.O_CREAT | os.O_NOFOLLOW | os.O_CLOEXEC, 0o644, dir_fd=info_fd
            )
        finally:
            os.close(info_fd)
        with os.fdopen(plik_fd, "r+", encoding="utf-8") as plik:
            if not stat.S_ISREG(os.fstat(plik.fileno()).st_mode):
                raise SesjaError("Repozytorium projektu jest uszkodzone: .git/info/exclude nie jest plikiem.")
            tresc = plik.read()
            if wpis not in tresc.splitlines():
                plik.write(("" if not tresc or tresc.endswith("\n") else "\n") + wpis + "\n")
    except OSError as blad:
        raise SesjaError(
            "Repozytorium projektu jest uszkodzone: nie da się zapisać .git/info/exclude."
        ) from blad


async def utworz_drzewo(settings: Settings, root: Path, identyfikator: uuid.UUID) -> dict[str, str]:
    """``git worktree add`` z nową gałęzią sesji, startującą z bieżącego commitu projektu.

    Zmiany niezatwierdzone we wspólnym drzewie nie wchodzą do nowego drzewa – zaczyna ono od
    ostatniego commitu gałęzi projektu.
    """
    async with zamek_projektu(root):
        baza = await galaz_projektu(settings, root)
        await asyncio.to_thread(_wyklucz_katalog_sesji, root)
        galaz = galaz_sesji(identyfikator)
        wzgledna = drzewo_sesji(identyfikator)
        (root / KATALOG_SESJI).mkdir(exist_ok=True)
        kod, _, blad = await git(settings, root, "worktree", "add", "-b", galaz, wzgledna, "HEAD")
        if kod != 0:
            raise SesjaError(f"Nie udało się założyć drzewa roboczego: {blad[-200:] or 'błąd git'}")
    return {"galaz": galaz, "drzewo": wzgledna, "galaz_bazowa": baza}


async def usun_drzewo(settings: Settings, root: Path, meta: Mapping[str, Any] | None) -> None:
    """Usuwa drzewo robocze sesji i jej gałąź; brak drzewa albo gałęzi nie jest błędem."""
    wzgledna = str((meta or {}).get("drzewo") or "")
    galaz = str((meta or {}).get("galaz") or "")
    if not wzgledna.startswith(f"{KATALOG_SESJI}/") or not root.is_dir():
        return
    async with zamek_projektu(root):
        try:
            cel = safe_path(root, wzgledna)
        except WorkspaceError:
            return
        if ma_repozytorium(root):
            await git(settings, root, "worktree", "remove", "--force", str(cel))
        if cel.exists():
            await asyncio.to_thread(shutil.rmtree, cel, True)
        if ma_repozytorium(root):
            await git(settings, root, "worktree", "prune")
            if galaz.startswith(PREFIKS_GALEZI):
                await git(settings, root, "branch", "-D", galaz)


async def scal(settings: Settings, root: Path, meta: Mapping[str, Any], tytul: str) -> dict[str, Any]:
    """Scala gałąź sesji do gałęzi projektu (``merge --no-ff``); przy konflikcie przerywa i podaje pliki.

    Niezatwierdzone zmiany w drzewie sesji są najpierw zatwierdzane, żeby scalenie objęło
    wszystko, co sesja zrobiła.
    """
    cel = sciezka_drzewa(root, meta)
    galaz = str(meta.get("galaz") or "")
    if cel is None or not galaz.startswith(PREFIKS_GALEZI):
        raise SesjaError("Ta sesja pracuje we wspólnym drzewie – nie ma czego scalać.")
    async with zamek_projektu(root):
        baza = await galaz_projektu(settings, root)
        oczekiwana = str(meta.get("galaz_bazowa") or baza)
        if baza != oczekiwana:
            raise SesjaError(
                f"Projekt jest teraz na gałęzi „{baza}”, a sesja została założona z „{oczekiwana}”. "
                f"Przełącz projekt na „{oczekiwana}” i spróbuj ponownie."
            )
        _, stan, _ = await git(settings, cel, "status", "--porcelain", projekt=root)
        if stan.strip():
            await git(settings, cel, "add", "-A", projekt=root)
            kod, _, blad = await git(
                settings, cel, "commit", "-q", "-m", f"Zmiany sesji „{tytul}”", projekt=root
            )
            if kod != 0:
                raise SesjaError(f"Nie udało się zatwierdzić zmian sesji: {blad[-200:] or 'błąd git'}")
        kod, _, blad = await git(settings, root, "merge", "--no-ff", "-m", f"Scalenie sesji „{tytul}”", galaz)
        if kod == 0:
            return {"scalono": True, "konflikty": [], "galaz": galaz, "galaz_bazowa": baza}
        _, lista, _ = await git(settings, root, "diff", "--name-only", "--diff-filter=U", "-z")
        konflikty = [sciezka for sciezka in lista.split("\x00") if sciezka]
        await git(settings, root, "merge", "--abort")
        wynik: dict[str, Any] = {
            "scalono": False,
            "konflikty": konflikty,
            "galaz": galaz,
            "galaz_bazowa": baza,
        }
        if not konflikty:
            wynik["komunikat"] = (
                "Scalenie się nie powiodło – zmiany w katalogu projektu kolidują ze scalanymi plikami. "
                "Zatwierdź je albo cofnij i spróbuj ponownie."
            )
        return wynik


async def blokujaca_sesja(
    database: Database, owner: uuid.UUID, workspace: str, pomin: uuid.UUID | None = None
) -> Conversation | None:
    """Sesja z trwającym przebiegiem, która pisze do wspólnego drzewa projektu (albo ``None``).

    Sesje z osobnym drzewem nie blokują – piszą gdzie indziej.
    """
    async with database.session() as session:
        zapytanie = (
            select(Conversation)
            .join(Run, Run.conversation_id == Conversation.id)
            .where(Conversation.owner_id == owner, Run.status.in_(ACTIVE_STATUSES))
            .order_by(Conversation.updated_at.desc())
        )
        rozmowy = (await session.scalars(zapytanie)).unique().all()
    for rozmowa in rozmowy:
        meta = rozmowa.meta or {}
        if rozmowa.id == pomin or meta.get("workspace") != workspace or meta.get("mode") != "code":
            continue
        if not meta.get("drzewo"):
            return rozmowa
    return None


def komunikat_blokady(rozmowa: Conversation) -> str:
    return f"W projekcie pracuje sesja „{rozmowa.title}”. Zmiany będą możliwe po zakończeniu jej przebiegu."

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
