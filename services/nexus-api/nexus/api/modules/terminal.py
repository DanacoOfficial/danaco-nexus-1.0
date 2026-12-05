# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/api/modules/terminal.py
# Responsibility:   Implements terminal.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Terminal powłoki: ``bash`` w piaskownicy przez WebSocket.

Punkt ``WS /api/terminal/projects/{nazwa}`` daje przeglądarce prawdziwą powłokę interaktywną
(``cd``, potoki, przekierowania, ``python3``, ``npm install`` z wyjściem na bieżąco, ``Ctrl+C``)
w katalogu projektu modułu Kod. Protokół jest wiążący dla klienta (``frontend/src/terminal``):

* klient → serwer: ramka binarna = bajty wejścia; tekst JSON ``{"typ":"rozmiar","kolumny":C,
  "wiersze":R}`` albo ``{"typ":"ping"}``;
* serwer → klient: ramka binarna = wyjście PTY; JSON ``gotowe`` (pierwsza ramka: sesja i limity),
  ``pong``, ``koniec`` (``kod``, ``powod``: ``wyjscie`` | ``bezczynnosc`` | ``zamkniete``)
  i ``blad`` (``kod``, ``komunikat`` po polsku);
* kody zamknięcia: 4401 brak sesji, 4403 zły ``Origin`` albo brak dostępu, 4404 brak projektu
  albo wygasła sesja terminala, 4408 bezczynność, 4429 limit terminali, 4409 połączenie przejęte
  przez inną kartę (ponowne dołączenie tej samej sesji), 1011 terminal niedostępny na serwerze.

Granice bezpieczeństwa (każda działa niezależnie od pozostałych):

1. **Sesja i ``Origin``.** WebSocket nie przechodzi przez ``require_session`` (to zależność HTTP),
   więc ciasteczko sesji aplikacji sprawdzamy ręcznie, a nagłówek ``Origin`` musi wskazywać adres
   publiczny aplikacji albo jej własny ``Host`` — bez tego dowolna strona w przeglądarce
   zalogowanego użytkownika otworzyłaby mu powłokę (przejęcie przez WebSocket między witrynami).
   Brak ``Origin`` też jest odmową: przeglądarka wysyła go zawsze.
2. **Projekt.** Tylko konto, które posiada projekt (``projekt_konta``); cudzy projekt jest jak
   nieistniejący (4404), więc nie da się sprawdzić, jakie projekty istnieją.
3. **Piaskownica.** Ta sama co u agenta (``nexus.agent.sandbox.polecenie``): katalog projektu do
   zapisu (oraz trwała pamięć zależności budów konta), reszta systemu tylko do odczytu, kod Nexusa,
   dane innych kont i klucze serwera (poza kluczami darmowych API) w ogóle niewidoczne, pliki
   z sekretami łańcucha narzędzi zasłonięte, środowisko zbudowane od zera (zmienne
   ``/etc/environment`` bez sekretów), sieć wyłącznie przez proxy sieci. Gdy piaskownica
   albo ``systemd-run`` nie działają, terminal odmawia — powłoka nigdy nie startuje bez izolacji,
   także dla właściciela instalacji.
4. **Limity.** Zakres systemd (``systemd-run --user --scope``): pamięć, CPU, liczba procesów;
   bezczynność (brak wejścia) kończy sesję; najwyżej 2 terminale na konto (Professional i Ultra AI: 4).

Sesje żyją w pamięci procesu API (jeden proces ``uvicorn``, bez ``--workers``): po zerwaniu
połączenia powłoka działa jeszcze 60 s i można do niej wrócić (``?sesja=``), dostając ostatnie
64 KiB wyjścia. Dziennik zdarzeń zawiera wyłącznie: konto, projekt, sesję, czas i powód — nigdy
treści poleceń ani wyjścia.
"""

from __future__ import annotations

import asyncio
import contextlib
import fcntl
import json
import logging
import os
import signal
import struct
import subprocess
import tempfile
import termios
import threading
import time
import uuid
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any
from urllib.parse import urlsplit

from fastapi import APIRouter, Depends, Query, WebSocket
from starlette.websockets import WebSocketDisconnect, WebSocketState

from nexus.agent.proxy_network import Lacze
from nexus.agent.runner import piaskownica_wlaczona, siec_hosta
from nexus.agent.sandbox import (
    PAMIEC_SERWERA,
    TOOLCHAIN,
    bazelrc,
    nakladka_chrome,
    pamiec_budow,
    przygotuj_sekrety,
    srodowisko,
    srodowisko_programow,
    ustawienia_gradle,
    usun_drzewo,
    zapis_sdk,
    znajdz_bwrap,
)
from nexus.agent.sandbox import polecenie as polecenie_piaskownicy
from nexus.agent.spaces import WorkspaceError, projekt_konta
from nexus.api.auth import require_session, token_hash
from nexus.config import Settings
from nexus.db import UserSession, utcnow
from nexus.home import sessions as sesje
from nexus.host_paths import host_dir

logger = logging.getLogger("nexus.terminal")

# Bez zależności routera: ``require_session`` bierze ``Request`` i nie działa na WebSockecie.
# Trasa HTTP (``/polecenia``) dostaje zależność sama.
router = APIRouter(prefix="/api/terminal", tags=["terminal"])

# --- protokół ------------------------------------------------------------------------------
ZAMKNIECIE_BRAK_SESJI = 4401
ZAMKNIECIE_BRAK_DOSTEPU = 4403
ZAMKNIECIE_BRAK_PROJEKTU = 4404
ZAMKNIECIE_BEZCZYNNOSC = 4408
ZAMKNIECIE_PRZEJETE = 4409
ZAMKNIECIE_LIMIT = 4429
ZAMKNIECIE_NIEDOSTEPNY = 1011
ZAMKNIECIE_NORMALNE = 1000

#: Ile ostatniego wyjścia serwer pamięta do ponownego dołączenia.
BUFOR_WYJSCIA_B = 64 * 1024
#: Wyjście oczekujące na wolnego klienta: powyżej progu czytanie z PTY jest wstrzymane
#: (proces zwalnia zamiast rosnąć pamięć serwera), wznowione po zejściu poniżej dolnego progu.
OCZEKUJACE_MAX_B = 1024 * 1024
OCZEKUJACE_WZNOW_B = 256 * 1024
KAWALEK_WYJSCIA_B = 32 * 1024
#: Wejście nieodebrane jeszcze przez powłokę (pełny bufor PTY); nadmiar jest odrzucany.
WEJSCIE_MAX_B = 1024 * 1024
RAMKA_STERUJACA_MAX_B = 4096
KOLUMNY_MAX = 1000
WIERSZE_MAX = 500
CZAS_SIGHUP_S = 2.0

#: Node przed systemem: ``npm`` (``#!/usr/bin/env node``) musi dostać Node z tego samego katalogu.
PATH_NODE = (f"{host_dir("DANACO_NEXUS_1_PROGRAMS_DIR")}/code/node/bin",)
PATH_SYSTEMOWY = ("/usr/local/bin", "/usr/bin", "/bin")
#: Nakładki serwera (na przykład ``rm`` przenoszący do kosza hosta, niewidocznego
#: w piaskownicy) idą za systemem: w powłoce projektu działają zwykłe programy, nakładki tylko dla
#: brakujących nazw.
PATH_NAKLADKI = (f"{host_dir("DANACO_NEXUS_1_PROGRAMS_DIR")}/bin",)
#: Nazwy spoza wykazu poleceń klienta (tożsamość produktu: bez nazw silnika AI w interfejsie).
POLECENIA_UKRYTE = frozenset({"claude"})
KATALOG_DOMOWY = ".terminal"

BASHRC = r"""# Powłoka terminala Nexusa. Ten plik możesz zmienić – zostanie, dopóki go nie usuniesz.
export HISTFILE="$HOME/.bash_history" HISTSIZE=5000 HISTCONTROL=ignoredups
__nexus_katalog() {
  local w="${PWD#"$DANACO_NEXUS_1_DIRECTORY"}"
  [ "$w" = "$PWD" ] && w="$PWD"
  printf '%s%s' "$DANACO_NEXUS_1_PROJECT" "$w"
}
PS1='\[\e[1;32m\]$(__nexus_katalog)\[\e[0m\]\$ '
alias ls='ls --color=auto'
alias ll='ls -alF'
alias grep='grep --color=auto'
"""
BASH_PROFILE = '[ -f "$HOME/.bashrc" ] && . "$HOME/.bashrc"\n'

KOMUNIKATY = {
    "BRAK_SESJI": "Sesja wygasła. Zaloguj się ponownie.",
    "ORIGIN": "Połączenie odrzucone: nieprawidłowe źródło żądania.",
    "BRAK_PROJEKTU": "Nie znaleziono projektu.",
    "SESJA_NIEZNANA": "Sesja terminala wygasła. Otwórz nowy terminal.",
    "NIEDOSTEPNY": "Terminal jest chwilowo niedostępny na tym serwerze. Spróbuj ponownie później.",
    "BLAD_URUCHOMIENIA": "Nie udało się uruchomić terminala. Spróbuj ponownie za chwilę.",
    "PRZEJETA": "Ta sesja terminala została otwarta w innej karcie.",
    "RAMKA": "Nieprawidłowa ramka sterująca terminala.",
    "WEJSCIE_PRZEPELNIONE": "Powłoka nie nadąża z odbiorem wejścia. Część wklejonego tekstu pominięto.",
    "WEWNETRZNY": "Terminal przerwał pracę z powodu błędu serwera.",
}


# --- środowisko systemd --------------------------------------------------------------------
def _srodowisko_systemd() -> dict[str, str]:
    """Zmienne, których ``systemd-run --user`` potrzebuje, żeby znaleźć menedżera sesji konta.

    Reszta środowiska procesu API zostaje za progiem (``PATH`` i dwie zmienne systemd); wewnątrz
    zakresu ``env -i`` czyści je jeszcze przed ``bwrap``.
    """
    srodowisko_procesu = {"PATH": "/usr/bin:/bin"}
    katalog = os.environ.get("XDG_RUNTIME_DIR") or f"/run/user/{os.getuid()}"
    if Path(katalog).is_dir():
        srodowisko_procesu["XDG_RUNTIME_DIR"] = katalog
    if "DBUS_SESSION_BUS_ADDRESS" in os.environ:
        srodowisko_procesu["DBUS_SESSION_BUS_ADDRESS"] = os.environ["DBUS_SESSION_BUS_ADDRESS"]
    return srodowisko_procesu


_systemd_stan: tuple[bool, float] | None = None
#: Po niepowodzeniu kontrola powtarza się najwcześniej po tym czasie (menedżer sesji mógł ruszyć).
SYSTEMD_PONOWNIE_S = 60.0


def _sprawdz_systemd() -> bool:
    try:
        wynik = subprocess.run(  # noqa: S603 - stała lista argumentów
            ["/usr/bin/systemd-run", "--user", "--scope", "--quiet", "--collect", "--", "/usr/bin/true"],
            env=_srodowisko_systemd(),
            capture_output=True,
            timeout=15,
            check=False,
        )
    except (OSError, subprocess.SubprocessError):
        return False
    if wynik.returncode != 0:
        logger.warning(
            "Terminal: systemd-run --user --scope nie działa (%s) – terminal odmawia.",
            wynik.stderr.decode("utf-8", "replace").strip()[:200],
        )
    return wynik.returncode == 0


def systemd_dostepny() -> bool:
    """Czy zakres systemd konta (limity zasobów) da się założyć; wynik pamiętany (błąd 60 s)."""
    global _systemd_stan
    stan = _systemd_stan
    if stan is not None and (stan[0] or time.monotonic() - stan[1] < SYSTEMD_PONOWNIE_S):
        return stan[0]
    dostepny = _sprawdz_systemd()
    _systemd_stan = (dostepny, time.monotonic())
    return dostepny


def terminal_dostepny(settings: Settings) -> bool:
    """Piaskownica (``bwrap``) i limity (``systemd-run``) gotowe — inaczej terminal odmawia."""
    return piaskownica_wlaczona(settings) and systemd_dostepny()


# --- sesja terminala -----------------------------------------------------------------------
@dataclass(eq=False)
class Polaczenie:
    """Jedno połączenie WebSocket przeglądarki z sesją; wysyłki serializuje blokada."""

    websocket: WebSocket
    blokada: asyncio.Lock = field(default_factory=asyncio.Lock)
    pompa: asyncio.Task[None] | None = None
    zamkniete: bool = False

    async def json(self, ramka: dict[str, Any]) -> bool:
        return await self._wyslij(text=json.dumps(ramka, ensure_ascii=False))

    async def bajty(self, dane: bytes) -> bool:
        return await self._wyslij(data=dane)

    async def _wyslij(self, *, text: str | None = None, data: bytes | None = None) -> bool:
        if self.zamkniete:
            return False
        try:
            async with self.blokada:
                if text is not None:
                    await self.websocket.send_text(text)
                else:
                    await self.websocket.send_bytes(data or b"")
        except Exception:  # noqa: BLE001 - klient odszedł; sesja zostaje na czas wznowienia
            self.zamkniete = True
            return False
        return True

    async def zamknij(self, kod: int) -> None:
        if self.zamkniete:
            return
        self.zamkniete = True
        with contextlib.suppress(Exception):
            await self.websocket.close(code=kod)


@dataclass(eq=False)
class Potomek:
    """Proces powłoki: ``Popen`` z wątkiem czekającym na jego koniec i oczekiwaniem w pętli zdarzeń."""

    popen: subprocess.Popen[bytes]
    pid: int = 0
    _koniec: asyncio.Future[int] = field(init=False)

    def __post_init__(self) -> None:
        self.pid = self.popen.pid
        petla = asyncio.get_running_loop()
        self._koniec = petla.create_future()
        threading.Thread(target=self._czekaj, args=(petla,), daemon=True, name=f"terminal-{self.pid}").start()

    def _czekaj(self, petla: asyncio.AbstractEventLoop) -> None:
        kod = self.popen.wait()
        with contextlib.suppress(RuntimeError):  # pętla już zamknięta
            petla.call_soon_threadsafe(self._ustaw, kod)

    def _ustaw(self, kod: int) -> None:
        if not self._koniec.done():
            self._koniec.set_result(kod)

    @property
    def returncode(self) -> int | None:
        return self.popen.returncode

    async def wait(self) -> int:
        return await asyncio.shield(self._koniec)


@dataclass(eq=False)
class Sesja:
    """Powłoka w piaskownicy z jej PTY, buforem wyjścia i zegarami; żyje w pamięci procesu API."""

    id: str
    owner: uuid.UUID
    projekt: str
    settings: Settings
    start: float = field(default_factory=time.monotonic)
    ostatnie_wejscie: float = field(default_factory=time.monotonic)
    master: int = -1
    proces: Potomek | None = None
    lacze: Lacze | None = None
    #: Puste miejsca na zapis SDK tej sesji (``zapis_sdk``), poza projektem; znikają z sesją.
    kopie: Path | None = None
    jednostka: str = ""
    bufor: bytearray = field(default_factory=bytearray)
    oczekujace: bytearray = field(default_factory=bytearray)
    zapis: bytearray = field(default_factory=bytearray)
    zdarzenie: asyncio.Event = field(default_factory=asyncio.Event)
    klient: Polaczenie | None = None
    czytanie_wstrzymane: bool = False
    zamykana: bool = False
    zadania: list[asyncio.Task[None]] = field(default_factory=list)
    sierota: asyncio.Task[None] | None = None

    # --- start ---
    async def uruchom(self, katalog: Path) -> None:
        """Zakłada PTY i startuje ``bash --login`` w piaskownicy w zakresie systemd."""
        settings = self.settings
        await przygotuj_sekrety()
        # Położenia SDK z /etc/environment z zapisem w domu powłoki, a zależności budów w trwałej
        # pamięci konta — ta sama, której używa run_program (audyt zapisu programów).
        pamiec = await asyncio.to_thread(pamiec_budow, settings.cache_dir, self.owner)
        dom = katalog / KATALOG_DOMOWY
        _przygotuj_dom(dom, ustawienia_bazela=bazelrc(pamiec))
        zmienne = srodowisko()
        zmienne.update(srodowisko_programow(dom, pamiec=pamiec))
        zmienne.update(
            PATH=sciezka_programow(),
            HOME=str(dom),
            TMPDIR="/tmp",
            TERM="xterm-256color",
            COLORTERM="truecolor",
            LANG=zmienne.get("LANG") or "C.UTF-8",
            DANACO_NEXUS_1_PROJECT=self.projekt,
            DANACO_NEXUS_1_DIRECTORY=str(katalog.resolve()),
        )
        master, podrzedny = os.openpty()
        try:
            # Kopie w katalogu roboczym serwera, nie w projekcie: projekt jest zapisywalny
            # z powłoki, a dowiązanie podłożone w nim skierowałoby kopiowanie poza niego.
            settings.work_dir.mkdir(parents=True, exist_ok=True)
            self.kopie = Path(tempfile.mkdtemp(prefix="terminal-sdk-", dir=settings.work_dir))
            zmienne.update(nakladka_chrome(self.kopie / "bin"))
            self.lacze = None if siec_hosta(settings) else Lacze()
            if self.lacze is not None:
                # Gradle bierze przekaźnik sieci z gradle.properties (proxy_sieci.WLASCIWOSCI_JAVY).
                ustawienia_gradle(Path(zmienne["GRADLE_USER_HOME"]))
            _rozmiar_pty(master, 24, 80)
            os.set_blocking(master, False)
            argumenty = polecenie_piaskownicy(
                znajdz_bwrap(),
                ["/usr/bin/bash", "--login"],
                cwd=katalog,
                zapis=(katalog, pamiec),
                # Wspólne pamięci serwera (modele, zależności Gradle i Mavena) — jak w run_program.
                odczyt=(PAMIEC_SERWERA, self.kopie),
                srodowisko_procesu=zmienne,
                siec=self.lacze is None,
                proxy=self.lacze,
                pliki=zapis_sdk(self.kopie),
            )
            self.jednostka = f"nexus-terminal-{self.id.replace('-', '')}"
            polecenie = [
                "/usr/bin/systemd-run",
                "--user",
                "--scope",
                "--quiet",
                "--collect",
                f"--unit={self.jednostka}",
                f"--property=MemoryMax={settings.terminal_pamiec}",
                "--property=MemorySwapMax=0",
                f"--property=CPUQuota={settings.terminal_cpu}",
                f"--property=TasksMax={settings.terminal_procesy}",
                "--",
                # Czyste środowisko dla ``bwrap``: jego /proc/1/environ jest czytelny w piaskownicy.
                "/usr/bin/env",
                "-i",
                "PATH=/usr/bin:/bin",
                *argumenty,
            ]
            if self.lacze is not None:
                # Proxy słucha, zanim w piaskownicy ruszy przekaźnik.
                self.lacze.otworz()
            # ``subprocess.Popen``, nie ``asyncio.create_subprocess_exec``: pod ``uvloop`` (uvicorn[standard])
            # ``preexec_fn`` biegnie, zanim strumienie zostaną podpięte do PTY, i ``TIOCSCTTY`` się nie udaje.
            self.proces = Potomek(
                subprocess.Popen(  # noqa: S603 - stała lista argumentów, bez powłoki
                    polecenie,
                    stdin=podrzedny,
                    stdout=podrzedny,
                    stderr=podrzedny,
                    cwd="/",
                    env=_srodowisko_systemd(),
                    start_new_session=True,
                    # Po ``setsid``: PTY staje się terminalem sterującym powłoki (kontrola zadań, Ctrl+C).
                    preexec_fn=_terminal_sterujacy,  # noqa: PLW1509
                )
            )
        except BaseException:
            os.close(master)
            self._sprzatnij_lacze()
            self._sprzatnij_kopie()
            raise
        finally:
            os.close(podrzedny)
        self.master = master
        asyncio.get_running_loop().add_reader(master, self._odczyt)
        self.zadania = [
            asyncio.create_task(self._czekaj_na_koniec()),
            asyncio.create_task(self._pilnuj_bezczynnosci()),
        ]
        logger.info("Terminal start: konto=%s projekt=%s sesja=%s", self.owner, self.projekt, self.id)

    # --- wyjście z PTY ---
    def _odczyt(self) -> None:
        try:
            dane = os.read(self.master, 65536)
        except BlockingIOError:
            return
        except OSError:
            dane = b""  # EIO: nikt nie trzyma już końcówki podrzędnej
        if not dane:
            self._przestan_czytac()
            return
        self.bufor += dane
        if len(self.bufor) > BUFOR_WYJSCIA_B:
            del self.bufor[: len(self.bufor) - BUFOR_WYJSCIA_B]
        if self.klient is not None:
            self.oczekujace += dane
            self.zdarzenie.set()
            if len(self.oczekujace) > OCZEKUJACE_MAX_B:
                self._przestan_czytac(wstrzymanie=True)

    def _przestan_czytac(self, *, wstrzymanie: bool = False) -> None:
        with contextlib.suppress(Exception):
            asyncio.get_running_loop().remove_reader(self.master)
        self.czytanie_wstrzymane = wstrzymanie

    def _wznow_czytanie(self) -> None:
        if self.czytanie_wstrzymane and not self.zamykana and self.master >= 0:
            self.czytanie_wstrzymane = False
            asyncio.get_running_loop().add_reader(self.master, self._odczyt)

    def _dociagnij(self) -> None:
        """Odczytuje to, co powłoka zdążyła jeszcze zapisać (po jej zakończeniu)."""
        while self.master >= 0:
            try:
                dane = os.read(self.master, 65536)
            except OSError:
                return
            if not dane:
                return
            self.bufor += dane
            if self.klient is not None:
                self.oczekujace += dane
        del self.bufor[: max(0, len(self.bufor) - BUFOR_WYJSCIA_B)]

    async def _pompa(self, polaczenie: Polaczenie) -> None:
        """Przekazuje wyjście PTY do klienta na bieżąco, w kolejności."""
        while not polaczenie.zamkniete:
            await self.zdarzenie.wait()
            self.zdarzenie.clear()
            while self.oczekujace and not polaczenie.zamkniete:
                if not await self._wyslij_kawalek(polaczenie):
                    return
                if len(self.oczekujace) < OCZEKUJACE_WZNOW_B:
                    self._wznow_czytanie()

    async def _wyslij_kawalek(self, polaczenie: Polaczenie) -> bool:
        """Wysyła kawałek oczekującego wyjścia; fałsz, gdy nie ma komu (połączenie zamknięte)."""
        async with polaczenie.blokada:
            if polaczenie.zamkniete:
                return False
            if not self.oczekujace:
                return True
            kawalek = bytes(self.oczekujace[:KAWALEK_WYJSCIA_B])
            del self.oczekujace[:KAWALEK_WYJSCIA_B]
            try:
                await polaczenie.websocket.send_bytes(kawalek)
            except Exception:  # noqa: BLE001 - klient odszedł
                polaczenie.zamkniete = True
                return False
        return True

    # --- klient ---
    def dolacz(self, polaczenie: Polaczenie) -> tuple[Polaczenie | None, bytes]:
        """Podpina połączenie i oddaje: poprzednie (do rozłączenia) oraz zapis ostatniego wyjścia.

        Bez ``await``: zapis wyjścia i przejęcie kolejki dzieją się w jednym kroku pętli zdarzeń,
        więc nic nie ginie ani nie dubluje się między odtworzeniem a bieżącym strumieniem.
        Kolejność ramek dla klienta: ``gotowe``, zapis, potem strumień (``uruchom_pompe``).
        """
        poprzednie = self.klient
        if self.sierota is not None:
            self.sierota.cancel()
            self.sierota = None
        if poprzednie is not None and poprzednie.pompa is not None:
            poprzednie.pompa.cancel()
        self.klient = polaczenie
        self.oczekujace.clear()
        self.zdarzenie.clear()
        self._wznow_czytanie()
        return poprzednie, bytes(self.bufor)

    def uruchom_pompe(self, polaczenie: Polaczenie) -> None:
        """Startuje bieżące przekazywanie wyjścia — po ``gotowe`` i odtworzeniu zapisu, nie wcześniej.

        Wyjście, które przyszło od ``dolacz``, czeka w ``oczekujace`` i wychodzi w kolejności, za zapisem.
        """
        if self.klient is polaczenie and polaczenie.pompa is None:
            polaczenie.pompa = asyncio.create_task(self._pompa(polaczenie))

    def odlacz(self, polaczenie: Polaczenie) -> None:
        """Klient zniknął bez zamknięcia 1000: powłoka żyje jeszcze ``terminal_wznowienie_s``."""
        if self.klient is not polaczenie:
            return
        self.klient = None
        if polaczenie.pompa is not None:
            polaczenie.pompa.cancel()
        self.oczekujace.clear()
        self._wznow_czytanie()
        if not self.zamykana and self.sierota is None:
            self.sierota = asyncio.create_task(self._zamknij_po_czasie())

    async def _zamknij_po_czasie(self) -> None:
        await asyncio.sleep(self.settings.terminal_wznowienie_s)
        self.sierota = None
        await self.zakoncz("zamkniete")

    # --- wejście ---
    def wpisz(self, dane: bytes) -> bool:
        """Przekazuje bajty do powłoki; fałsz, gdy jej bufor wejścia jest pełny."""
        if self.zamykana or self.master < 0:
            return True
        self.ostatnie_wejscie = time.monotonic()
        if self.zapis:
            if len(self.zapis) + len(dane) > WEJSCIE_MAX_B:
                return False
            self.zapis += dane
            return True
        try:
            zapisano = os.write(self.master, dane)
        except BlockingIOError:
            zapisano = 0
        except OSError:
            return True
        if zapisano < len(dane):
            self.zapis += dane[zapisano:]
            asyncio.get_running_loop().add_writer(self.master, self._zapisz_reszte)
        return True

    def _zapisz_reszte(self) -> None:
        try:
            zapisano = os.write(self.master, bytes(self.zapis))
        except BlockingIOError:
            return
        except OSError:
            zapisano = len(self.zapis)
        del self.zapis[:zapisano]
        if not self.zapis:
            asyncio.get_running_loop().remove_writer(self.master)

    def rozmiar(self, kolumny: int, wiersze: int) -> None:
        if not self.zamykana and self.master >= 0:
            _rozmiar_pty(self.master, wiersze, kolumny)

    # --- zegary i koniec ---
    async def _pilnuj_bezczynnosci(self) -> None:
        while True:
            zostalo = self.ostatnie_wejscie + self.settings.terminal_bezczynnosc_s - time.monotonic()
            if zostalo <= 0:
                await self.zakoncz("bezczynnosc")
                return
            await asyncio.sleep(zostalo)

    async def _czekaj_na_koniec(self) -> None:
        assert self.proces is not None
        kod = await self.proces.wait()
        # Zabity sygnałem: konwencja powłoki 128 + numer sygnału.
        await self.zakoncz("wyjscie", 128 - kod if kod < 0 else kod)

    def _sygnal_grupie(self, numer: signal.Signals) -> None:
        proces = self.proces
        if proces is not None and proces.returncode is None:
            with contextlib.suppress(ProcessLookupError, PermissionError):
                os.killpg(proces.pid, numer)

    async def _zatrzymaj_zakres(self) -> None:
        """Zakres systemd zatrzymany jawnie: nie zostaje w nim żaden proces potomny."""
        if not self.jednostka:
            return
        with contextlib.suppress(Exception):
            zatrzymanie = await asyncio.create_subprocess_exec(
                "/usr/bin/systemctl",
                "--user",
                "stop",
                f"{self.jednostka}.scope",
                env=_srodowisko_systemd(),
                stdin=asyncio.subprocess.DEVNULL,
                stdout=asyncio.subprocess.DEVNULL,
                stderr=asyncio.subprocess.DEVNULL,
            )
            await asyncio.wait_for(zatrzymanie.wait(), 10)

    def _sprzatnij_lacze(self) -> None:
        if self.lacze is not None:
            self.lacze.zamknij()

    def _sprzatnij_kopie(self) -> None:
        if self.kopie is not None:
            usun_drzewo(self.kopie)
            self.kopie = None

    async def zakoncz(self, powod: str, kod: int | None = None) -> None:
        """Kończy sesję (idempotentnie): zabija proces, informuje klienta, sprząta zasoby.

        Sprzątanie idzie w osobnym zadaniu: anulowanie obsługi połączenia (zamknięcie serwera,
        przerwane żądanie) nie może zostawić żywej powłoki, zakresu systemd ani łącza sieci.
        """
        if self.zamykana:
            return
        self.zamykana = True
        _sesje.pop(self.id, None)
        for zadanie in (*self.zadania, self.sierota):
            if zadanie is not None and zadanie is not asyncio.current_task():
                zadanie.cancel()
        self.sierota = None
        sprzatanie = asyncio.create_task(self._zakoncz(powod, kod))
        _sprzatania.add(sprzatanie)
        sprzatanie.add_done_callback(_sprzatania.discard)
        await asyncio.shield(sprzatanie)

    async def _zakoncz(self, powod: str, kod: int | None) -> None:
        proces = self.proces
        if proces is not None and proces.returncode is None:
            # Zamknięcie karty kończy proces od razu: SIGHUP, po chwili SIGKILL całej grupy.
            self._sygnal_grupie(signal.SIGHUP)
            try:
                await asyncio.wait_for(proces.wait(), CZAS_SIGHUP_S)
            except TimeoutError:
                self._sygnal_grupie(signal.SIGKILL)
                with contextlib.suppress(Exception):
                    await asyncio.wait_for(proces.wait(), CZAS_SIGHUP_S)
            if kod is None and proces.returncode is not None:
                kod = 128 - proces.returncode if proces.returncode < 0 else proces.returncode
        self._dociagnij()
        klient = self.klient
        if klient is not None:
            await self._pozegnaj(klient, powod, kod)
            self.klient = None
        if self.master >= 0:
            with contextlib.suppress(Exception):
                loop = asyncio.get_running_loop()
                loop.remove_reader(self.master)
                loop.remove_writer(self.master)
            with contextlib.suppress(OSError):
                os.close(self.master)
            self.master = -1
        await self._zatrzymaj_zakres()
        self._sprzatnij_lacze()
        self._sprzatnij_kopie()
        logger.info(
            "Terminal koniec: konto=%s projekt=%s sesja=%s czas=%.1fs powod=%s kod=%s",
            self.owner,
            self.projekt,
            self.id,
            time.monotonic() - self.start,
            powod,
            kod,
        )

    async def _pozegnaj(self, klient: Polaczenie, powod: str, kod: int | None) -> None:
        """Dosyła resztę wyjścia, ramkę ``koniec`` i zamyka połączenie właściwym kodem."""
        if klient.pompa is not None and klient.pompa is not asyncio.current_task():
            klient.pompa.cancel()
        while self.oczekujace and await self._wyslij_kawalek(klient):
            pass
        await klient.json({"typ": "koniec", "kod": kod, "powod": powod})
        await klient.zamknij(ZAMKNIECIE_BEZCZYNNOSC if powod == "bezczynnosc" else ZAMKNIECIE_NORMALNE)


#: Trwające sprzątania sesji (silne odwołania, żeby zadania nie zniknęły przed końcem).
_sprzatania: set[asyncio.Task[None]] = set()
#: Sesje żywe (także odłączone, w oknie wznowienia) — podstawa limitu terminali na konto.
_sesje: dict[str, Sesja] = {}


# --- pomocnicze ----------------------------------------------------------------------------
def _terminal_sterujacy() -> None:
    """Krok potomka po ``setsid``: PTY jako terminal sterujący i domyślna obsługa sygnałów.

    Proces API uruchomiony w tle (``&`` w skrypcie) dziedziczy zignorowane ``SIGINT``, a powłoka
    przekazuje takie ustawienie programom — wtedy ``Ctrl+C`` niczego by nie przerywał.
    """
    # Uwaga: ``preexec_fn`` w procesie z wątkami (aiosqlite, ``to_thread``) ma znane ryzyko zakleszczenia
    # po ``fork``; ciało jest ograniczone do wywołań systemowych bez blokad i alokacji obiektów Pythona
    # poza tym, co niezbędne. Zamiennik (``setsid -c``) nie potrafi przywrócić zignorowanych sygnałów.
    fcntl.ioctl(0, termios.TIOCSCTTY, 0)
    for numer in (
        signal.SIGINT,
        signal.SIGQUIT,
        signal.SIGTERM,
        signal.SIGHUP,
        signal.SIGTSTP,
        signal.SIGPIPE,
    ):
        signal.signal(numer, signal.SIG_DFL)
    signal.pthread_sigmask(signal.SIG_SETMASK, ())


def _rozmiar_pty(master: int, wiersze: int, kolumny: int) -> None:
    fcntl.ioctl(master, termios.TIOCSWINSZ, struct.pack("HHHH", wiersze, kolumny, 0, 0))


def sciezka_programow() -> str:
    """``PATH`` powłoki: Node łańcucha narzędzi, system, pozostałe katalogi
    ``<DANACO_NEXUS_1_PROGRAMS_DIR>/…``
    z ``PATH`` serwera, na końcu nakładki serwera. System wygrywa z łańcuchem narzędzi celowo:
    ``python3`` ze środowisk wirtualnych serwera (tylko do odczytu) nie zasłania systemowego.

    Z ``PATH`` serwera wchodzą wyłącznie katalogi łańcucha narzędzi — to jedyne, co piaskownica
    montuje poza ``/usr``; ścieżki środowisk wirtualnych i katalogów serwera zostają za progiem.
    """
    z_serwera = [
        wpis
        for wpis in os.environ.get("PATH", "").split(":")
        if wpis.startswith(f"{TOOLCHAIN}/") and wpis not in PATH_NAKLADKI and Path(wpis).is_dir()
    ]
    return ":".join(dict.fromkeys((*PATH_NODE, *PATH_SYSTEMOWY, *z_serwera, *PATH_NAKLADKI)))


def _przygotuj_dom(dom: Path, *, ustawienia_bazela: str = "") -> None:
    """Katalog domowy powłoki w projekcie: ukryty, ignorowany przez git, z prostym ``.bashrc``.

    Pliki konfiguracji powstają tylko wtedy, gdy ich nie ma — zmiany użytkownika zostają.
    Zapis robi proces API poza piaskownicą, a projekt jest zapisywalny z terminala: dowiązanie
    w miejscu ``.terminal`` jest usuwane, a pliki powstają przez deskryptor katalogu z
    ``O_NOFOLLOW``/``O_EXCL`` — podłożone dowiązanie nie skieruje zapisu poza projekt.
    """
    if dom.is_symlink():
        dom.unlink()
    dom.mkdir(exist_ok=True)
    katalog = os.open(dom, os.O_RDONLY | os.O_DIRECTORY | os.O_NOFOLLOW)
    try:
        for nazwa, tresc in (
            (".gitignore", "*\n"),
            (".bash_profile", BASH_PROFILE),
            (".bashrc", BASHRC),
            # Katalog wyjściowy Bazela poza projektem (``piaskownica.bazelrc``).
            *(((".bazelrc", ustawienia_bazela),) if ustawienia_bazela else ()),
        ):
            try:
                plik = os.open(
                    nazwa, os.O_WRONLY | os.O_CREAT | os.O_EXCL | os.O_NOFOLLOW, 0o644, dir_fd=katalog
                )
            except FileExistsError:
                continue  # plik użytkownika (albo dowiązanie) zostaje nietknięty
            with os.fdopen(plik, "w", encoding="utf-8") as strumien:
                strumien.write(tresc)
    finally:
        os.close(katalog)


def _origin_dozwolony(websocket: WebSocket, settings: Settings) -> bool:
    """``Origin`` musi wskazywać adres publiczny aplikacji albo jej własny ``Host``."""
    origin = websocket.headers.get("origin", "")
    czesci = urlsplit(origin)
    if czesci.scheme not in {"http", "https"} or not czesci.netloc:
        return False
    if settings.public_url:
        publiczny = urlsplit(settings.public_url)
        if publiczny.scheme == czesci.scheme and publiczny.netloc.lower() == czesci.netloc.lower():
            return True
    host = websocket.headers.get("host", "").lower()
    return bool(host) and host == czesci.netloc.lower()


async def _konto(websocket: WebSocket, settings: Settings) -> uuid.UUID | None:
    """Konto z ciasteczka sesji aplikacji (tak jak ``require_session``, bez klucza urządzenia)."""
    token = websocket.cookies.get(settings.cookie_name, "")
    if not token:
        return None
    database = websocket.app.state.database
    async with database.session() as sesja:
        rekord = await sesja.get(UserSession, token_hash(token))
    if rekord is None or rekord.expires_at < utcnow():
        return None
    if not await sesje.sprawdz(settings, database, rekord):
        return None
    return rekord.owner_id


#: Plany z większą liczbą terminali (``terminal_terminale_pro``); właściciel instalacji ma zwykły limit.
PLANY_Z_WIEKSZA_LICZBA_TERMINALI = frozenset({"professional", "ultra"})


async def _limit_terminali(websocket: WebSocket, settings: Settings, owner: uuid.UUID) -> int:
    """Terminali na konto: Professional i Ultra AI mają ``terminal_terminale_pro``, pozostałe (także
    właściciel instalacji bez planu) ``terminal_terminale``."""
    from nexus.payments.permissions import limity_uzytkownika

    try:
        limity = await limity_uzytkownika(settings, owner)
    except Exception:  # noqa: BLE001 - błąd odczytu planu nie może dać większego limitu
        logger.exception("Terminal: nie udało się odczytać planu konta %s.", owner)
        return settings.terminal_terminale
    if limity.plan in PLANY_Z_WIEKSZA_LICZBA_TERMINALI:
        return settings.terminal_terminale_pro
    return settings.terminal_terminale


async def _odmow(polaczenie: Polaczenie, zamkniecie: int, kod: str, komunikat: str = "") -> None:
    await polaczenie.json({"typ": "blad", "kod": kod, "komunikat": komunikat or KOMUNIKATY[kod]})
    await polaczenie.zamknij(zamkniecie)


def _rozmiar_z_ramki(ramka: dict[str, Any]) -> tuple[int, int] | None:
    kolumny, wiersze = ramka.get("kolumny"), ramka.get("wiersze")
    if not all(isinstance(wartosc, int) and not isinstance(wartosc, bool) for wartosc in (kolumny, wiersze)):
        return None
    if not (1 <= kolumny <= KOLUMNY_MAX and 1 <= wiersze <= WIERSZE_MAX):
        return None
    return kolumny, wiersze


async def _obsluz_ramke_tekstowa(sesja: Sesja, polaczenie: Polaczenie, tekst: str) -> None:
    try:
        ramka = json.loads(tekst) if len(tekst) <= RAMKA_STERUJACA_MAX_B else None
    except ValueError:
        ramka = None
    if not isinstance(ramka, dict):
        await polaczenie.json({"typ": "blad", "kod": "RAMKA", "komunikat": KOMUNIKATY["RAMKA"]})
        return
    typ = ramka.get("typ")
    if typ == "ping":
        await polaczenie.json({"typ": "pong"})
    elif typ == "rozmiar":
        rozmiar = _rozmiar_z_ramki(ramka)
        if rozmiar is None:
            await polaczenie.json({"typ": "blad", "kod": "RAMKA", "komunikat": KOMUNIKATY["RAMKA"]})
        else:
            sesja.rozmiar(*rozmiar)
    else:
        await polaczenie.json({"typ": "blad", "kod": "RAMKA", "komunikat": KOMUNIKATY["RAMKA"]})


async def _petla_wejscia(sesja: Sesja, polaczenie: Polaczenie) -> int | None:
    """Odbiera ramki klienta; zwraca kod zamknięcia z jego strony albo ``None``, gdy sesja się skończyła."""
    websocket = polaczenie.websocket
    while not polaczenie.zamkniete and not sesja.zamykana:
        wiadomosc = await websocket.receive()
        if wiadomosc["type"] == "websocket.disconnect":
            return int(wiadomosc.get("code") or ZAMKNIECIE_NORMALNE)
        if wiadomosc.get("bytes") is not None:
            if not sesja.wpisz(wiadomosc["bytes"]):
                await polaczenie.json(
                    {
                        "typ": "blad",
                        "kod": "WEJSCIE_PRZEPELNIONE",
                        "komunikat": KOMUNIKATY["WEJSCIE_PRZEPELNIONE"],
                    }
                )
        elif wiadomosc.get("text") is not None:
            await _obsluz_ramke_tekstowa(sesja, polaczenie, wiadomosc["text"])
    return None


def _limity_ramki(settings: Settings, limit_terminali: int) -> dict[str, int]:
    return {"terminale": limit_terminali, "bezczynnosc_s": settings.terminal_bezczynnosc_s}


# --- punkty końcowe ------------------------------------------------------------------------
@router.websocket("/projects/{nazwa}")
async def terminal_projektu(
    websocket: WebSocket, nazwa: str, dolacz: str = Query("", alias="sesja", max_length=64)
) -> None:
    """Powłoka w piaskownicy w katalogu projektu; ``?sesja=<uuid>`` wraca do istniejącej."""
    settings: Settings = websocket.app.state.settings
    # Najpierw ``accept``: odmowa przed nim to HTTP 403 przy uzgadnianiu i przeglądarka nie widzi kodu.
    await websocket.accept()
    polaczenie = Polaczenie(websocket)
    owner = await _konto(websocket, settings)
    if owner is None:
        return await _odmow(polaczenie, ZAMKNIECIE_BRAK_SESJI, "BRAK_SESJI")
    if not _origin_dozwolony(websocket, settings):
        return await _odmow(polaczenie, ZAMKNIECIE_BRAK_DOSTEPU, "ORIGIN")
    try:
        katalog = projekt_konta(settings, nazwa, owner)
    except WorkspaceError:
        katalog = None
    if katalog is None:
        return await _odmow(polaczenie, ZAMKNIECIE_BRAK_PROJEKTU, "BRAK_PROJEKTU")

    limit = await _limit_terminali(websocket, settings, owner)
    sesja: Sesja | None = None
    if dolacz:
        try:
            identyfikator = str(uuid.UUID(dolacz))
        except ValueError:
            identyfikator = ""
        sesja = _sesje.get(identyfikator)
        if sesja is None or sesja.owner != owner or sesja.projekt != nazwa:
            return await _odmow(polaczenie, ZAMKNIECIE_BRAK_PROJEKTU, "SESJA_NIEZNANA")
    else:
        # Sprawdzenie ``systemd-run`` uruchamia proces (do 15 s przy pierwszym wywołaniu): poza pętlą.
        if not await asyncio.to_thread(terminal_dostepny, settings):
            return await _odmow(polaczenie, ZAMKNIECIE_NIEDOSTEPNY, "NIEDOSTEPNY")
        if sum(1 for inna in _sesje.values() if inna.owner == owner) >= limit:
            komunikat = f"Masz już {limit} otwarte terminale – to najwięcej, na co pozwala Twój plan."
            if limit < settings.terminal_terminale_pro:
                komunikat += (
                    " Zamknij jeden z nich albo przejdź na plan Professional"
                    f" ({settings.terminal_terminale_pro})."
                )
            else:
                komunikat += " Zamknij jeden z nich i spróbuj ponownie."
            return await _odmow(polaczenie, ZAMKNIECIE_LIMIT, "LIMIT_TERMINALI", komunikat)
        sesja = Sesja(id=str(uuid.uuid4()), owner=owner, projekt=nazwa, settings=settings)
        _sesje[sesja.id] = sesja  # miejsce zajęte przed pierwszym ``await``: równoległe otwarcia się liczą
        try:
            await sesja.uruchom(katalog)
        except Exception:
            _sesje.pop(sesja.id, None)
            logger.exception("Terminal: nie udało się uruchomić powłoki (konto=%s projekt=%s).", owner, nazwa)
            return await _odmow(polaczenie, ZAMKNIECIE_NIEDOSTEPNY, "BLAD_URUCHOMIENIA")

    poprzednie, zapis = sesja.dolacz(polaczenie)
    if poprzednie is not None:
        await _odmow(poprzednie, ZAMKNIECIE_PRZEJETE, "PRZEJETA")
    await polaczenie.json({"typ": "gotowe", "sesja": sesja.id, "limity": _limity_ramki(settings, limit)})
    if zapis:
        await polaczenie.bajty(zapis)
    sesja.uruchom_pompe(polaczenie)
    try:
        kod = await _petla_wejscia(sesja, polaczenie)
    except WebSocketDisconnect as rozlaczenie:
        kod = rozlaczenie.code
    except Exception:
        logger.exception("Terminal: błąd obsługi połączenia (sesja=%s).", sesja.id)
        await polaczenie.json({"typ": "blad", "kod": "WEWNETRZNY", "komunikat": KOMUNIKATY["WEWNETRZNY"]})
        kod = None
    if kod is None:
        sesja.odlacz(polaczenie)
        if websocket.client_state == WebSocketState.CONNECTED:
            await polaczenie.zamknij(ZAMKNIECIE_NIEDOSTEPNY)
    elif kod == ZAMKNIECIE_NORMALNE and sesja.klient is polaczenie:
        # Zamknięcie karty: proces kończy się od razu.
        polaczenie.zamkniete = True
        await sesja.zakoncz("zamkniete")
    else:
        sesja.odlacz(polaczenie)


#: Programy z ``sciezka_programow()``; w piaskownicy katalogi te są tylko do odczytu.
_programy: tuple[float, list[str]] | None = None
PROGRAMY_WAZNOSC_S = 600.0


def programy_piaskownicy() -> list[str]:
    """Nazwy programów widocznych na ``PATH`` powłoki (wykonywalne pliki zwykłe), bez powtórzeń."""
    global _programy
    if _programy is not None and time.monotonic() - _programy[0] < PROGRAMY_WAZNOSC_S:
        return _programy[1]
    nazwy: set[str] = set()
    for katalog in sciezka_programow().split(":"):
        try:
            with os.scandir(katalog) as wpisy:
                for wpis in wpisy:
                    if (
                        wpis.name.startswith(".")
                        or wpis.name in POLECENIA_UKRYTE
                        or not os.access(wpis.path, os.X_OK)
                    ):
                        continue
                    with contextlib.suppress(OSError):
                        if wpis.is_file():  # dowiązania do plików też (bash, python3)
                            nazwy.add(wpis.name)
        except OSError:
            continue
    lista = sorted(nazwy)
    _programy = (time.monotonic(), lista)
    return lista


@router.get("/commands", dependencies=[Depends(require_session)])
async def polecenia() -> dict[str, list[str]]:
    """Programy dostępne w powłoce piaskownicy (dla wykazu poleceń w kliencie)."""
    return {"polecenia": await asyncio.to_thread(programy_piaskownicy)}


__all__ = ["router", "terminal_dostepny", "systemd_dostepny", "programy_piaskownicy"]

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
