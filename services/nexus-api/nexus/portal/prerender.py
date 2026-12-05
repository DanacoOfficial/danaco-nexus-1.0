# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/portal/prerender.py
# Responsibility:   Implements prerender.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Prerender stron portalu po publikacji materiału.

Wydanie zawiera prerender budowy (``<static>/prerender``), ale materiał opublikowany po
wydaniu (panel redaktora, ``nexus-cli materialy-portalu --opublikuj``) nie mógłby się w nim
znaleźć: katalog wydania jest tylko do odczytu, a strona bez prerenderu daje robotom pustą
powłokę. Ten moduł uruchamia ten sam skrypt, którym buduje się wydanie
(``frontend/scripts/prerender.ts``), i zapisuje wynik w katalogu danych
(``<data_dir>/prerender``). Serwer podaje stamtąd plik z pierwszeństwem przed prerenderem
budowy (``katalogi_prerenderu``).

Pliki z katalogu danych odwołują się do skryptów z nazwą z odciskiem, więc mają sens tylko
dla wydania, z którego powstały. Katalog niesie odcisk powłoki (``index.html``) wydania;
po wydaniu z inną powłoką jest pomijany, a najbliższy prerender czyści go i zapisuje od nowa.

Środowisko prerenderu (Node, ``dist-ssr``, ``node_modules``) leży obok źródeł wydania
(``zrodla/frontend``) albo w drzewie roboczym (``frontend``); korzeń wynika z ``static_dir``.
Bez któregoś elementu prerender
jest pomijany z ostrzeżeniem w dzienniku – publikacja materiału nigdy się przez to nie psuje.
"""

from __future__ import annotations

import asyncio
import hashlib
import logging
import os
import shutil
import weakref
from collections.abc import Sequence
from dataclasses import dataclass
from pathlib import Path

from nexus.config import Settings
from nexus.host_paths import host_dir
from nexus.repo_layout import CODE_ROOT

logger = logging.getLogger(__name__)

KATALOG = "prerender"
PLIK_ODCISKU = ".odcisk-powloki"
#: Node z programów serwera – usługa nie ma go w ``PATH``.
NODE_SERWERA = host_dir("DANACO_NEXUS_1_PROGRAMS_DIR") / "code/node/bin/node"
#: Ile trwa prerender całej mapy witryny (kilkadziesiąt adresów), a ile jednego adresu.
LIMIT_CALOSCI_S = 600.0
LIMIT_ADRESU_S = 180.0
#: Adres instancji, z której skrypt czyta dane (cennik, treści portalu, mapę witryny).
BAZA_DOMYSLNA = "http://127.0.0.1:8930"
ZMIENNA_BAZY = "DANACO_NEXUS_1_PRERENDER_DATABASE"

_KORZEN_KODU = CODE_ROOT


def katalogi_frontendu(static: Path) -> tuple[Path, ...]:
    """Miejsca, w których może leżeć środowisko prerenderu, od najbardziej prawdopodobnego.

    Korzeń wydania (albo repozytorium) wynika z ``static_dir`` (``<korzeń>/apps/nexus-web/dist``), a nie
    z położenia tego pliku: polecenie administracyjne uruchamia ``nexus`` z ``site-packages`` wydania,
    gdzie ``__file__`` nie leży obok ``zrodla``.
    """
    korzenie = (static.resolve().parent.parent.parent, _KORZEN_KODU)
    return tuple(
        dict.fromkeys(
            k / podkatalog for k in korzenie for podkatalog in ("zrodla/apps/nexus-web", "apps/nexus-web")
        )
    )


#: Sekcja adresu portalu dla rodzaju treści (odwrotność ``znaczniki.SEKCJE_TRESCI``).
SEKCJA_RODZAJU = {"blog": "blog", "wiedza": "wiedza", "dokumentacja": "dokumentacja", "strona": "s"}


@dataclass(frozen=True, slots=True)
class WynikPrerenderu:
    """Wynik jednego uruchomienia: ``pominiety`` – brakowało środowiska albo nie było czego robić."""

    ok: bool
    pominiety: bool
    komunikat: str
    zapisane: int = 0


def adres_tresci(rodzaj: str, slug: str) -> str:
    """Adres strony pozycji treści, na przykład ``/portal/blog/konto-probne``."""
    return f"/portal/{SEKCJA_RODZAJU.get(rodzaj, rodzaj)}/{slug}"


#: Strony z listą pozycji danego rodzaju (odnośniki do wpisów) – po publikacji, wycofaniu
#: albo usunięciu pozycji ich prerender też jest nieaktualny.
LISTY_RODZAJU: dict[str, tuple[str, ...]] = {
    "blog": ("/portal", "/portal/blog"),
    "wiedza": ("/portal/wiedza",),
    "dokumentacja": ("/portal/dokumentacja",),
}


def adresy_po_zmianie(rodzaj: str, slug: str, *, opublikowana: bool) -> list[str]:
    """Adresy do odświeżenia po zmianie pozycji: jej strona (gdy opublikowana) i listy rodzaju."""
    adresy = [adres_tresci(rodzaj, slug)] if opublikowana else []
    return adresy + list(LISTY_RODZAJU.get(rodzaj, ()))


def odcisk_powloki(static: Path) -> str | None:
    """Skrót ``index.html`` wydania albo ``None``, gdy pliku nie ma."""
    try:
        return hashlib.sha256((static / "index.html").read_bytes()).hexdigest()
    except OSError:
        return None


def katalog_danych(ustawienia: Settings) -> Path:
    """Katalog prerenderu po publikacji materiału."""
    return ustawienia.data_dir / KATALOG


def katalogi_prerenderu(ustawienia: Settings, static: Path) -> list[Path]:
    """Katalogi, z których serwer bierze prerender, od najważniejszego.

    Katalog danych liczy się tylko wtedy, gdy powstał z powłoki bieżącego wydania.
    """
    wynik: list[Path] = []
    katalog = katalog_danych(ustawienia)
    try:
        zapisany = (katalog / PLIK_ODCISKU).read_text(encoding="utf-8").strip()
    except OSError:
        zapisany = ""
    if zapisany and zapisany == odcisk_powloki(static):
        wynik.append(katalog)
    wynik.append(static / KATALOG)
    return wynik


def _node() -> Path | None:
    """Plik wykonywalny Node: zmienna ``DANACO_NEXUS_1_NODE``, ``PATH``, potem Node z programów serwera."""
    for kandydat in (os.environ.get("DANACO_NEXUS_1_NODE"), shutil.which("node"), str(NODE_SERWERA)):
        if kandydat and os.access(kandydat, os.X_OK):
            return Path(kandydat)
    return None


def _frontend(kandydaci: Sequence[Path]) -> Path | None:
    """Pierwszy katalog frontendu z kompletem: skryptem, pakietem ``dist-ssr`` i ``jsdom``."""
    for katalog in kandydaci:
        if (
            (katalog / "scripts" / "prerender.ts").is_file()
            and (katalog / "dist-ssr" / "entry-server.js").is_file()
            and (katalog / "node_modules" / "jsdom").is_dir()
        ):
            return katalog
    return None


def polecenie_prerenderu(
    node: Path, frontend: Path, static: Path, wyjscie: Path, baza: str, sciezki: Sequence[str]
) -> list[str]:
    """Wiersz polecenia skryptu prerenderu (całość mapy witryny albo wskazane adresy)."""
    wiersz = [
        str(node),
        str(frontend / "scripts" / "prerender.ts"),
        "--dist",
        str(static),
        "--ssr",
        str(frontend / "dist-ssr"),
        "--baza",
        baza,
        "--wyjscie",
        str(wyjscie),
    ]
    for sciezka in sciezki:
        wiersz += ["--sciezka", sciezka]
    return wiersz


_BLOKADY: weakref.WeakKeyDictionary[asyncio.AbstractEventLoop, asyncio.Lock] = weakref.WeakKeyDictionary()


def _blokada() -> asyncio.Lock:
    """Jedna blokada na pętlę zdarzeń: dwa prerendery naraz nie piszą do tego samego katalogu."""
    petla = asyncio.get_running_loop()
    if petla not in _BLOKADY:
        _BLOKADY[petla] = asyncio.Lock()
    return _BLOKADY[petla]


def _przygotuj_katalog(katalog: Path, odcisk: str) -> None:
    """Zakłada katalog wyniku; przy innym odcisku powłoki usuwa pliki z poprzedniego wydania."""
    plik = katalog / PLIK_ODCISKU
    try:
        aktualny = plik.read_text(encoding="utf-8").strip()
    except OSError:
        aktualny = ""
    if aktualny != odcisk:
        shutil.rmtree(katalog, ignore_errors=True)
    katalog.mkdir(parents=True, exist_ok=True)
    plik.write_text(odcisk + "\n", encoding="utf-8")


def _dziennik(ustawienia: Settings, tekst: str) -> None:
    """Dopisuje wyjście skryptu do ``<logi>/prerender.log`` (bez błędu, gdy katalog niezapisywalny)."""
    try:
        ustawienia.logi_dir.mkdir(parents=True, exist_ok=True)
        with (ustawienia.logi_dir / "prerender.log").open("a", encoding="utf-8") as plik:
            plik.write(tekst if tekst.endswith("\n") else tekst + "\n")
    except OSError:
        logger.debug("Dziennik prerenderu niezapisywalny", exc_info=True)


async def uruchom(
    ustawienia: Settings,
    baza: str,
    sciezki: Sequence[str] = (),
    *,
    polecenie: Sequence[str] | None = None,
    limit_s: float | None = None,
) -> WynikPrerenderu:
    """Uruchamia prerender (całej mapy witryny albo ``sciezki``) i zapisuje wynik w katalogu danych.

    ``polecenie`` zastępuje wiersz skryptu (próby z atrapą). Niepowodzenie nie rzuca wyjątku:
    wynik opisuje, co się stało, a szczegóły idą do dziennika.
    """
    static = ustawienia.static_dir
    odcisk = odcisk_powloki(static)
    if odcisk is None:
        return _pominiety(f"brak {static / 'index.html'} – wydanie bez zbudowanego interfejsu")
    wyjscie = katalog_danych(ustawienia)
    if polecenie is None:
        node = _node()
        if node is None:
            return _pominiety(
                "brak Node (DANACO_NEXUS_1_NODE, PATH ani DANACO_NEXUS_1_PROGRAMS_DIR/code/node)"
            )
        kandydaci = katalogi_frontendu(static)
        frontend = _frontend(kandydaci)
        if frontend is None:
            return _pominiety(
                "brak środowiska prerenderu (scripts/prerender.ts, dist-ssr, node_modules/jsdom) "
                "w " + ", ".join(str(katalog) for katalog in kandydaci)
            )
        polecenie = polecenie_prerenderu(node, frontend, static, wyjscie, baza, sciezki)
        cwd: Path | None = frontend
    else:
        cwd = None
    limit = limit_s if limit_s is not None else (LIMIT_ADRESU_S if sciezki else LIMIT_CALOSCI_S)
    async with _blokada():
        try:
            await asyncio.to_thread(_przygotuj_katalog, wyjscie, odcisk)
        except OSError as blad:
            return _pominiety(f"katalog {wyjscie} niezapisywalny: {blad}")
        return await _wykonaj(ustawienia, list(polecenie), cwd, limit)


def _pominiety(powod: str) -> WynikPrerenderu:
    logger.warning("Prerender pominięty: %s", powod)
    return WynikPrerenderu(ok=False, pominiety=True, komunikat=f"pominięty: {powod}")


async def _wykonaj(
    ustawienia: Settings, polecenie: list[str], cwd: Path | None, limit_s: float
) -> WynikPrerenderu:
    proces = await asyncio.create_subprocess_exec(
        *polecenie,
        cwd=cwd,
        stdin=asyncio.subprocess.DEVNULL,
        stdout=asyncio.subprocess.PIPE,
        stderr=asyncio.subprocess.STDOUT,
    )
    try:
        wyjscie, _ = await asyncio.wait_for(proces.communicate(), timeout=limit_s)
    except TimeoutError:
        proces.kill()
        await proces.wait()
        logger.error("Prerender przerwany po %.0f s", limit_s)
        return WynikPrerenderu(ok=False, pominiety=False, komunikat=f"przerwany po {limit_s:.0f} s")
    tekst = wyjscie.decode("utf-8", "replace")
    _dziennik(ustawienia, tekst)
    podsumowanie = next(
        (linia for linia in reversed(tekst.splitlines()) if linia.startswith("prerender: zapisano")), ""
    )
    zapisane = _liczba(podsumowanie, "zapisano")
    if proces.returncode != 0:
        logger.error("Prerender zakończony kodem %s: %s", proces.returncode, tekst[-800:])
        return WynikPrerenderu(
            ok=False,
            pominiety=False,
            komunikat=podsumowanie or f"kod wyjścia {proces.returncode}",
            zapisane=zapisane,
        )
    logger.info("Prerender: %s", podsumowanie or "gotowe")
    return WynikPrerenderu(ok=True, pominiety=False, komunikat=podsumowanie or "gotowe", zapisane=zapisane)


def _liczba(podsumowanie: str, slowo: str) -> int:
    czesci = podsumowanie.replace(",", " ").split()
    try:
        return int(czesci[czesci.index(slowo) + 1])
    except (ValueError, IndexError):
        return 0


def baza_instancji(server: tuple[str, int] | None = None) -> str | None:
    """Adres instancji, z której skrypt czyta dane: ``DANACO_NEXUS_1_PRERENDER_DATABASE`` albo adres serwera
    żądania.

    Adres z żądania (``scope["server"]``) przyjmowany tylko dla pętli zwrotnej – za serwerem
    testowym albo pod inną nazwą nie ma instancji, z którą skrypt mógłby rozmawiać.
    """
    jawna = os.environ.get(ZMIENNA_BAZY, "").strip().rstrip("/")
    if jawna:
        return jawna
    if server and server[0] in ("127.0.0.1", "::1", "localhost"):
        host = f"[{server[0]}]" if ":" in server[0] else server[0]
        return f"http://{host}:{server[1]}"
    return None


def baza_dla_polecenia() -> str:
    """Adres instancji dla polecenia administracyjnego (``DANACO_NEXUS_1_PRERENDER_DATABASE`` albo
    domyślny)."""
    return os.environ.get(ZMIENNA_BAZY, "").strip().rstrip("/") or BAZA_DOMYSLNA


_ZADANIA: set[asyncio.Task[None]] = set()


def zaplanuj(ustawienia: Settings, baza: str | None, sciezki: Sequence[str]) -> asyncio.Task[None] | None:
    """Uruchamia prerender w tle (żądanie nie czeka); ``None`` bez adresu instancji albo adresów."""
    if not sciezki:
        return None
    if baza is None:
        logger.warning("Prerender po publikacji pominięty: brak adresu instancji (%s)", ZMIENNA_BAZY)
        return None

    async def zadanie() -> None:
        try:
            await uruchom(ustawienia, baza, sciezki)
        except Exception:
            logger.exception("Prerender po publikacji zakończył się błędem")

    task = asyncio.get_running_loop().create_task(zadanie())
    _ZADANIA.add(task)
    task.add_done_callback(_ZADANIA.discard)
    return task

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
