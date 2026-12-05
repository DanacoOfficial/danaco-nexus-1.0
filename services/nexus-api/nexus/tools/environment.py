# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/tools/environment.py
# Responsibility:   Implements environment.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Strefy środowisk: Windows 11, Android 15, Linux (Debian 13) i studio projektowe.

Maszyny stoją poza Nexusem: usługa ``environments-broker`` (konto techniczne z dostępem do Dockera
i KVM) trzyma w każdej strefie jeden wzorzec, stałą liczbę gniazd (maszyn) i kolejkę z priorytetami
(produkcja Nexusa przed pracą właściciela i agentów) — każda sesja startuje z czystego obrazu
wzorcowego na własnej warstwie różnicowej, a po końcu sesji warstwa i katalog wymiany znikają.
Program z katalogu programów, który projekt musi przerobić, trafia do maszyny operacją
``przeslij_program`` — katalog programów zostaje tylko do odczytu. Nexus łączy się z usługą
gniazdem uniksowym (``Settings.srodowiska_gniazdo``) z serwera
MCP, który działa poza piaskownicą — piaskownica nie dostaje ani tego gniazda, ani Dockera, ani KVM,
więc kod klienta nie ma drogi do roota serwera.

Tożsamość zadania (konto i rozmowa) bierze się ze zmiennych serwera MCP ustawionych przez runner,
nie z argumentów modelu: zadanie nie może podszyć się pod cudzą sesję. Projekt to katalog sesji
modułu Kod (``DANACO_NEXUS_1_DIRECTORY_PROJECT``) albo projekt konta wskazany nazwą. Projekt idzie do maszyny
archiwum tar bez dowiązań; wyniki wracają do ``wyniki-<strefa>/`` w projekcie po sprawdzeniu ścieżek.

Studio projektowe nie przyjmuje projektu archiwum: broker montuje katalog projektu klienta w piaskownicy
tylko do odczytu (``/projekt``), a katalog wskazuje wyłącznie serwer (``katalog_projektu``) — model podaje
nazwę projektu konta, nigdy ścieżkę. Broker ma trzy strefy studia (rodzaje piaskownic,
``design-studio-<rodzaj>``); strefę wybiera profil albo trwająca sesja zadania. Podgląd ekranu sesji
widzi klient w interfejsie (``nexus.api.modules.studio_preview``); model nie dostaje ścieżek gniazd ani
hasła podglądu. Arkusz podglądu (``arkusz``) wraca do modelu jako obraz z oceną maszynową, a render finalny
(``renderuj``) idzie przez kolejkę brokera poza gniazdem. Konto usługi Nexusa jest jedno dla wszystkich
klientów, ale broker odróżnia klienta po zadaniu (``nexus:<konto klienta>:<rozmowa>``) i pokazuje,
anuluje oraz wydaje wyniki tylko renderów tego klienta. Zgłoszenia projekt zapisuje dodatkowo w znacznikach
``renders/.zlecenia/<id>``, więc lista, anulowanie i pobranie obejmują tylko rendery tego projektu.
Gdy broker nie zapisał wyniku w ``renders/`` projektu, render czeka w strefie (``do_pobrania``), a
działanie ``pobierz`` zapisuje go w ``renders/render-<id>/`` tą samą walidacją archiwum co operacja
``pobierz``.
"""

from __future__ import annotations

import io
import json
import os
import re
import select
import shutil
import socket
import stat
import subprocess
import tarfile
import tempfile
import threading
import time
import uuid
from pathlib import Path, PurePosixPath
from typing import Any, Literal

from PIL import Image
from pydantic import Field

from nexus import programs_server as programy_serwera
from nexus.agent.spaces import ZMIENNA_KATALOG_PROJEKTU, projekt_konta
from nexus.tools.base import ToolContext, ToolError, ToolInput, ToolResult, image_preview, registry

#: Katalogi pomijane przy przesyłaniu projektu (zależności i pamięci podręczne — maszyna pobiera
#: własne, a ich kopia byłaby dla innego systemu).
POMIJANE = (".git", "node_modules", ".venv", "venv", "__pycache__", ".dart_tool", ".gradle", ".pnpm-store")
MAX_PROJEKT_B = 2 * 1024**3
MAX_WYNIKI_B = 2 * 1024**3
#: Zapas na nagłówki i dopełnienia archiwum tar ponad sumę rozmiarów plików wyników.
NADMIAR_ARCHIWUM_B = 64 * 1024**2
MAX_WYJSCIE = 8000
MAX_NAGLOWEK = 64 * 1024
ZAKAZANE_ZNAKI = re.compile(r'[\x00-\x1f<>:"|?*\\]')
CZAS_POLACZENIA_S = 10
ID_ARKUSZA = re.compile(r"[0-9]{8}-[0-9]{6}-[0-9a-f]{6}")
ID_RENDERU = re.compile(r"[0-9a-f]{12}")
KONTO_USLUGI = re.compile(r"[a-z_][a-z0-9_-]{0,31}")


class BladSrodowiska(ToolError):
    """Odpowiedź usługi stref z odmową albo błędem (opis dla modelu)."""


# --- protokół usługi ---------------------------------------------------------------------------


class _Polaczenie:
    """Jedno żądanie do usługi: nagłówek JSON (+ dane), odpowiedź jako ramki JSON (+ dane)."""

    def __init__(self, ctx: ToolContext) -> None:
        sciezka = ctx.settings.srodowiska_gniazdo
        if not sciezka:
            raise BladSrodowiska("Strefy środowisk są wyłączone w konfiguracji tej instalacji.")
        self.ctx = ctx
        self.gniazdo = socket.socket(socket.AF_UNIX, socket.SOCK_STREAM)
        self.gniazdo.settimeout(CZAS_POLACZENIA_S)
        try:
            self.gniazdo.connect(sciezka)
        except OSError as blad:
            self.gniazdo.close()
            raise BladSrodowiska(
                "Usługa stref środowisk nie odpowiada — powiedz użytkownikowi, że maszyny (Windows, Android, "
                "Linux) są chwilowo niedostępne po stronie serwera (to awaria, a nie brak Windows)."
            ) from blad
        self.gniazdo.setblocking(False)
        self.bufor = b""

    def wyslij(self, naglowek: dict[str, Any], plik: Path | None = None) -> None:
        if plik is not None:
            naglowek = {**naglowek, "rozmiar": plik.stat().st_size}
        self._sendall((json.dumps(naglowek, ensure_ascii=False) + "\n").encode("utf-8"))
        if plik is not None:
            with plik.open("rb") as zrodlo:
                while porcja := zrodlo.read(1024 * 1024):
                    self._sendall(porcja)

    def _sendall(self, dane: bytes) -> None:
        widok = memoryview(dane)
        while widok:
            self.ctx.check_cancelled()
            _, gotowe, _ = select.select([], [self.gniazdo], [], 1.0)
            if gotowe:
                wyslano = self.gniazdo.send(widok)
                widok = widok[wyslano:]

    def _porcja(self) -> bytes:
        while True:
            self.ctx.check_cancelled()
            gotowe, _, _ = select.select([self.gniazdo], [], [], 1.0)
            if gotowe:
                dane = self.gniazdo.recv(1024 * 1024)
                if not dane:
                    raise BladSrodowiska("Usługa stref zamknęła połączenie przed końcem odpowiedzi.")
                return dane

    def _wiersz(self) -> dict[str, Any]:
        while b"\n" not in self.bufor:
            if len(self.bufor) > MAX_NAGLOWEK:
                raise BladSrodowiska("Nieprawidłowa odpowiedź usługi stref.")
            self.bufor += self._porcja()
        wiersz, _, self.bufor = self.bufor.partition(b"\n")
        return json.loads(wiersz)

    def _dane(self, ile: int, cel: Any) -> None:
        while ile > 0:
            if not self.bufor:
                self.bufor = self._porcja()
            porcja, self.bufor = self.bufor[:ile], self.bufor[ile:]
            cel.write(porcja)
            ile -= len(porcja)

    def odpowiedz(self, cel_danych: Any = None, wyjscie: list[str] | None = None) -> dict[str, Any]:
        """Czyta ramki do końca; zwraca wynik albo zgłasza odmowę usługi jako błąd narzędzia."""
        try:
            while True:
                ramka = self._wiersz()
                typ = ramka.get("typ")
                if typ == "postep":
                    self.ctx.progress(str(ramka.get("tekst", ""))[:200])
                elif typ == "wyjscie" and wyjscie is not None:
                    tekst = str(ramka.get("tekst", ""))
                    wyjscie.append(tekst)
                    ostatni = tekst.strip().splitlines()[-1:] if tekst.strip() else []
                    if ostatni:
                        self.ctx.progress(ostatni[0][:200])
                elif typ == "dane":
                    self._dane(
                        int(ramka.get("rozmiar", 0)), cel_danych if cel_danych is not None else io.BytesIO()
                    )
                elif typ == "koniec":
                    if not ramka.get("ok"):
                        raise BladSrodowiska(str(ramka.get("blad") or "odmowa usługi stref"))
                    wynik = ramka.get("wynik")
                    return wynik if isinstance(wynik, dict) else {"wynik": wynik}
        finally:
            self.gniazdo.close()


def _zadanie(ctx: ToolContext) -> str:
    rozmowa = os.environ.get("DANACO_NEXUS_1_CONVERSATION_ID", "") or str(ctx.run_id)
    return f"nexus:{ctx.owner_id}:{rozmowa}"


def _zapytaj(
    ctx: ToolContext,
    naglowek: dict[str, Any],
    plik: Path | None = None,
    cel_danych: Any = None,
    wyjscie: list[str] | None = None,
) -> dict[str, Any]:
    polaczenie = _Polaczenie(ctx)
    polaczenie.wyslij({**naglowek, "zadanie": _zadanie(ctx)}, plik)
    return polaczenie.odpowiedz(cel_danych, wyjscie)


# --- projekt i wyniki ----------------------------------------------------------------------------


def katalog_projektu(ctx: ToolContext, nazwa: str) -> Path:
    """Projekt sesji modułu Kod albo projekt konta o podanej nazwie."""
    if nazwa:
        sciezka = projekt_konta(ctx.settings, nazwa, ctx.owner_id)
        if sciezka is None:
            raise ToolError(f"Projekt „{nazwa}” nie istnieje w module Kod.")
        return sciezka
    sesja = os.environ.get(ZMIENNA_KATALOG_PROJEKTU, "")
    if sesja and Path(sesja).is_dir():
        return Path(sesja)
    raise ToolError("Podaj `projekt` — nazwę projektu z modułu Kod (poza sesją Kod projekt nie jest znany).")


def spakuj_projekt(katalog: Path, archiwum: Path) -> tuple[int, int]:
    """Zwykłe pliki projektu do tar.gz: bez dowiązań, bez katalogów zależności i bez wyników stref."""
    plikow = bajtow = 0
    with tarfile.open(archiwum, "w:gz", compresslevel=3) as tar:
        for korzen, katalogi, nazwy in os.walk(katalog, followlinks=False):
            wzgledny = os.path.relpath(korzen, katalog)
            katalogi[:] = sorted(
                k
                for k in katalogi
                if k not in POMIJANE
                and not os.path.islink(os.path.join(korzen, k))
                and not (wzgledny == "." and k.startswith("wyniki-"))
                and not ZAKAZANE_ZNAKI.search(k)
            )
            for nazwa in sorted(nazwy):
                pelna = os.path.join(korzen, nazwa)
                opis = os.lstat(pelna)
                if not stat.S_ISREG(opis.st_mode) or ZAKAZANE_ZNAKI.search(nazwa):
                    continue
                bajtow += opis.st_size
                if bajtow > MAX_PROJEKT_B:
                    raise ToolError("Projekt przekracza 2 GB (bez zależności) — maszyna przyjmuje mniejsze.")
                plikow += 1
                info = tar.gettarinfo(pelna, arcname=os.path.relpath(pelna, katalog))
                info.uid = info.gid = 0
                info.uname = info.gname = ""
                with open(pelna, "rb", opener=lambda p, f: os.open(p, f | os.O_NOFOLLOW)) as zrodlo:
                    tar.addfile(info, zrodlo)
    return plikow, bajtow


def _wzgledna(nazwa: str) -> PurePosixPath:
    czesci = [c for c in nazwa.replace("\\", "/").split("/") if c not in ("", ".")]
    if not czesci or nazwa.startswith("/") or any(c == ".." or ZAKAZANE_ZNAKI.search(c) for c in czesci):
        raise ToolError(f"Archiwum wyników zawiera niedozwoloną ścieżkę: {nazwa!r}")
    return PurePosixPath(*czesci)


def rozpakuj_wyniki(archiwum: Path, cel: Path) -> list[str]:
    """Wyniki do ``cel`` (w projekcie): tylko zwykłe pliki i katalogi, bez wyjścia poza ``cel``."""
    if cel.is_symlink():
        raise ToolError(f"{cel.name} w projekcie jest dowiązaniem — wyników tam nie zapiszę.")
    cel.mkdir(exist_ok=True)
    zapisane: list[str] = []
    with tarfile.open(archiwum, "r:*") as tar:
        czlony = tar.getmembers()
        if sum(max(c.size, 0) for c in czlony) > MAX_WYNIKI_B:
            raise ToolError("Wyniki przekraczają 2 GB.")
        for czlon in czlony:
            wzgledna = _wzgledna(czlon.name)
            if not (czlon.isfile() or czlon.isdir()):
                raise ToolError(f"Archiwum wyników zawiera dowiązanie albo plik specjalny: {czlon.name!r}")
            docelowa = cel.joinpath(*wzgledna.parts)
            biezaca = cel
            for czesc in wzgledna.parts[:-1]:
                biezaca = biezaca / czesc
                if biezaca.is_symlink():
                    raise ToolError(f"Dowiązanie na ścieżce wyników: {biezaca.relative_to(cel)}")
                biezaca.mkdir(exist_ok=True)
            if czlon.isdir():
                if docelowa.is_symlink():
                    raise ToolError(f"Dowiązanie na ścieżce wyników: {wzgledna}")
                docelowa.mkdir(exist_ok=True)
                continue
            if docelowa.is_symlink():
                raise ToolError(f"Dowiązanie na ścieżce wyników: {wzgledna}")
            if docelowa.is_file():
                docelowa.unlink()
            zrodlo = tar.extractfile(czlon)
            if zrodlo is None:
                continue
            deskryptor = os.open(docelowa, os.O_WRONLY | os.O_CREAT | os.O_EXCL | os.O_NOFOLLOW, 0o664)
            with os.fdopen(deskryptor, "wb") as plik:
                while porcja := zrodlo.read(1024 * 1024):
                    plik.write(porcja)
            zapisane.append(str(wzgledna))
    return zapisane


def _zapisz_w_projekcie(katalog: Path, wzgledna: str, dane: bytes) -> str | None:
    """Zapis pliku (zrzut, dziennik) w ``wyniki-<strefa>/`` projektu; dowiązania przerywają zapis."""
    sciezka = katalog
    czesci = PurePosixPath(wzgledna).parts
    for czesc in czesci[:-1]:
        sciezka = sciezka / czesc
        if sciezka.is_symlink():
            return None
        sciezka.mkdir(exist_ok=True)
    plik = sciezka / czesci[-1]
    try:
        deskryptor = os.open(plik, os.O_WRONLY | os.O_CREAT | os.O_TRUNC | os.O_NOFOLLOW, 0o664)
    except OSError:
        return None
    with os.fdopen(deskryptor, "wb") as zapis:
        zapis.write(dane)
    return wzgledna


# --- narzędzie ---------------------------------------------------------------------------------


#: Katalog pracy w maszynie każdej strefy (projekt po ``przeslij``) i miejsce programów.
KATALOG_PRACY = {
    "windows": "C:\\praca",
    "linux": "~/praca",
    "android": "przesłane (wejscie/)",
    "design-studio": "/praca (projekt tylko do odczytu w /projekt)",
}
NAZWA_SYSTEMU = {
    "windows": "Windows",
    "android": "Android",
    "linux": "Linux",
    "design-studio": "Studio projektowe",
}

#: Nazwa strefy studia dla modelu; strefy brokera to ``design-studio-<rodzaj>`` (rodzaj piaskownicy).
STUDIO = "design-studio"
PREFIKS_STREF_STUDIA = STUDIO + "-"
#: Ile piaskownic studia klient ma naraz we wszystkich rozmowach (jedna na rodzaj, trzy rodzaje).
MAX_PIASKOWNIC_KLIENTA = 3


#: Operacje, które nie wchodzą na maszynę — dozwolone przed pobraniem instrukcji maszyny.
BEZ_WEJSCIA = frozenset({"stan", "wykaz", "instrukcja"})
MAX_INSTRUKCJI = 40_000

#: Maszyny, których instrukcję agent pobrał w danym zadaniu: identyfikator przebiegu → strefy. Serwer
#: narzędzi to jeden proces na zadanie, jak przy obowiązku opisu programów (``tools.programy``).
_POZNANE: dict[uuid.UUID, set[str]] = {}
_POZNANE_BLOKADA = threading.Lock()


def oznacz_poznana(run_id: uuid.UUID, strefa: str) -> None:
    with _POZNANE_BLOKADA:
        _POZNANE.setdefault(run_id, set()).add(strefa)


def poznane(run_id: uuid.UUID) -> frozenset[str]:
    with _POZNANE_BLOKADA:
        return frozenset(_POZNANE.get(run_id, ()))


class SrodowiskoInput(ToolInput):
    operacja: Literal[
        "stan",
        "wykaz",
        "instrukcja",
        "start",
        "przeslij",
        "przeslij_program",
        "polecenie",
        "pobierz",
        "ekran",
        "sterowanie",
        "instaluj",
        "uruchom",
        "dziennik",
        "ui",
        "zmien_profil",
        "podglad",
        "arkusz",
        "renderuj",
        "koniec",
    ] = Field(
        description="stan — strefa, gniazda, kolejka; wykaz — programy w systemie maszyny i czego brakuje, "
        "dostęp i limity; instrukcja — instrukcja pracy w maszynie (obowiązkowa w zadaniu przed start "
        "i każdą "
        "operacją poza stan, wykaz, instrukcja); start — sesja z czystego systemu (czeka w kolejce, "
        "gdy zajęte); przeslij — projekt (albo wskazane `sciezki` projektu) do maszyny; przeslij_program — "
        "program z katalogu programów serwera do maszyny (przeróbki programów tylko tam); polecenie — "
        "PowerShell (windows), bash (linux) albo powłoka urządzenia (android); pobierz — wyniki do "
        "wyniki-<strefa>/ w projekcie; ekran — zrzut ekranu (windows, android); sterowanie — dotyk, mysz, "
        "klawiatura; instaluj, uruchom, dziennik (logcat), ui (drzewo interfejsu) — android; "
        "zmien_profil — design-studio: inne narzędzie główne w tej samej piaskownicy; podglad — "
        "design-studio: potwierdza, że klient widzi ekran sesji w panelu Studio; arkusz — "
        "design-studio: bieżący arkusz podglądu pracy z oceną maszynową (obraz do obejrzenia); "
        "renderuj — design-studio: render finalny poza gniazdem (start, lista, anulowanie, pobranie; "
        "wynik w renders/ projektu); koniec — "
        "maszyna i wszystko w niej znika (zawsze na końcu pracy)."
    )
    strefa: Literal["windows", "android", "linux", "design-studio"] = Field(
        "windows",
        description="System: windows (Windows 11), android (emulator Android 15, Google APIs, "
        "bez Sklepu Play), linux (Debian 13, sudo, bez grafiki), design-studio (piaskownica z ekranem "
        "do projektów wizualnych).",
    )
    profil: Literal["", "telefon", "tablet", "grafika", "strony", "3d", "animacja", "wideo"] = Field(
        "",
        description="android, start: telefon (1080×2400, domyślnie) albo tablet (1600×2560). "
        "design-studio: grafika, strony, 3d, animacja albo wideo — start, zmien_profil, a przy kilku "
        "otwartych piaskownicach także polecenie, pobierz, ekran, sterowanie, arkusz, renderuj i koniec.",
    )
    projekt: str = Field(
        "",
        description="Nazwa projektu z modułu Kod (przeslij, pobierz; design-studio: start). "
        "W sesji Kod pomiń — to bieżący projekt.",
    )
    polecenie: str = Field(
        "",
        description='operacja polecenie: windows — PowerShell w C:\\praca (np. "dotnet build -c Release"); '
        "linux — bash w ~/praca (sudo bez hasła, apt działa); android — powłoka urządzenia "
        '(np. "am instrument -w pl.firma.app.test/androidx.test.runner.AndroidJUnitRunner"). Kod wyjścia '
        "wraca w wyniku.",
    )
    czas_s: int = Field(1800, ge=10, le=7200, description="Limit czasu polecenia w sekundach (do 7200).")
    pulpit: bool = Field(
        False,
        description="windows: true = uruchom w sesji pulpitu (program z oknem do testu interfejsu); wraca od "
        "razu, wyjście programu w .srodowisko\\<nazwa>.log w C:\\praca.",
    )
    sciezki: list[str] = Field(
        default_factory=list,
        description="pobierz: ścieżki wyników — windows i linux względem katalogu pracy, z * w nazwie "
        '(np. ["bin/Release/net10.0/publish", "*.msi"]); android — w urządzeniu (np. '
        '["/sdcard/Download/raport.txt", "/sdcard/Pictures/*"]). przeslij: zamiast całego projektu tylko '
        'te ścieżki projektu (np. ["build/app/outputs/flutter-apk/app-release.apk"]). '
        'design-studio, pobierz: ścieżki względem /praca piaskownicy (np. ["znak.svg", "eksport/*"]).',
    )
    zastap: bool = Field(
        False, description="przeslij: true = katalog pracy staje się dokładną kopią projektu (usuwa resztę)."
    )
    program: str = Field(
        "",
        description="przeslij_program: program z katalogu programów serwera — ścieżka (np. kod/bundletool) "
        "albo nazwa polecenia (np. scrcpy). Trafia do maszyny (linux: ~/programy/<nazwa>, "
        "windows: C:\\praca\\programy\\<nazwa>, android: /data/local/tmp/programy/<nazwa>); tam go "
        "przerabiasz i budujesz.",
    )
    plik: str = Field(
        "",
        description="android, instaluj: .apk albo .aab z przesłanych (ścieżka jak w projekcie). "
        "design-studio, renderuj start: plik albo katalog w /praca (.blend, .kdenlive, .mlt, katalog "
        "kompozycji HyperFrames).",
    )
    pakiet: str = Field("", description="android: pakiet aplikacji (uruchom, dziennik), np. pl.firma.app.")
    aktywnosc: str = Field("", description="android, uruchom: aktywność (domyślnie aktywność startowa).")
    linie: int = Field(500, ge=10, le=5000, description="android, dziennik: ile ostatnich wierszy logcat.")
    filtr: str = Field("", description='android, dziennik: filtr logcat, np. "flutter:V *:S".')
    akcje: list[dict[str, Any]] = Field(
        default_factory=list,
        description='sterowanie, po kolei: {"klik": [x, y]}, {"podwojny": [x, y]}, {"czekaj": 1.5}, '
        '{"klawisz": "enter"|"tab"|…}; windows: {"prawy": [x, y]}, {"ruch": [x, y]}, {"pisz": "ASCII"}, '
        '{"wklej": "dowolny tekst"} (przez schowek), klawisze "ctrl-a", "alt-f4"; '
        'android: {"dlugi": [x, y]}, {"przesun": {"od": [x, y], "do": [x, y], "ms": 300}}, '
        '{"pisz": "ASCII"}, klawisze "wstecz", "home", "enter", "del". Po akcjach wraca zrzut ekranu.',
    )
    czekaj_s: int = Field(
        900, ge=0, le=3600, description="start: ile czekać w kolejce, gdy wszystkie maszyny strefy są zajęte."
    )
    bez_obrazu: bool = Field(
        False,
        description="design-studio, arkusz: true = tylko opis i ocena arkusza, bez obrazu (nie czeka na "
        "trwające generowanie).",
    )
    dzialanie: Literal["start", "lista", "anuluj", "pobierz"] = Field(
        "start",
        description="design-studio, renderuj: start (domyślnie; wymaga `plik`), lista (rendery projektu "
        "z postępem), anuluj (wymaga `render`) albo pobierz (wymaga `render`: gotowy render, którego "
        "wyniki czekają w strefie — lista pokazuje `do_pobrania`; zapisuje je w renders/render-<id>/ "
        "projektu).",
    )
    render: str = Field(
        "",
        description="design-studio, renderuj z dzialanie=anuluj albo pobierz: identyfikator renderu.",
    )
    ustawienia_renderu: dict[str, str | int] = Field(
        default_factory=dict,
        description="design-studio, renderuj start: .blend — probki (1–8192), rozdzielczosc "
        '("1920x1080"), klatki ("1-120"); kompozycja HyperFrames — jakosc (draft, looks, delivery), '
        "format (mp4, webm, mov), fps; projekt .kdenlive/.mlt — crf.",
    )


OPIS = """Prawdziwe systemy do budowy i testów aplikacji, każdy jako jednorazowa maszyna (wykaz maszyn
z jednym zdaniem opisu jest w instrukcji serwera narzędzi):
• windows — Windows 11 do aplikacji .NET (WPF, WinForms, WinUI 3, MAUI-Windows), Electron, Python, Rust
i instalatorów MSI/NSIS. Windows jest dostępny — nigdy nie mów, że brak środowiska Windows.
• android — emulator Android 15 (API 35, Google APIs, bez Sklepu Play), profil telefon albo tablet:
instaluj APK/AAB (bundletool), uruchom, ekran, sterowanie (dotyk, przesunięcie, tekst, klawisze),
ui (drzewo interfejsu z punktami do kliknięcia), dziennik (logcat), polecenie (powłoka urządzenia,
np. am instrument). APK budujesz na serwerze (run_program: flutter build apk, gradle), przesyłasz
operacją przeslij ze `sciezki`, potem instaluj.
• linux — Debian 13 z narzędziami budowy, sudo bez hasła i internetem, bez grafiki.
• design-studio — piaskownica z ekranem do projektów wizualnych: profile grafika, strony, 3d, animacja,
wideo (start z `profil` i `projekt`). Projekt klienta jest w niej tylko do odczytu (/projekt), praca w /praca,
wyniki wracają operacją pobierz do wyniki-design-studio/. Klient widzi ekran sesji na żywo w panelu
Studio; profil w obrębie rodzaju piaskownicy zmienia operacja zmien_profil. Operacja arkusz zwraca obraz
arkusza podglądu pracy z oceną maszynową — obejrzyj go przed pobraniem wyniku (zapisuje się też w
wyniki-design-studio/arkusze/). Operacja renderuj zgłasza render finalny (.blend, kompozycja HyperFrames,
.kdenlive, .mlt) do kolejki poza piaskownicą: sesję można zakończyć przed jego końcem, postęp pokazuje
renderuj z dzialanie=lista, a gotowe pliki pojawiają się w renders/render-<id>/ projektu. Gdy lista pokazuje
gotowy render z `do_pobrania`, wyniki czekają w strefie ograniczony czas: pobierz je działaniem
renderuj z dzialanie=pobierz i `render`.
Co dokładnie jest w systemie maszyny i czego brakuje: operacja wykaz. Przed wejściem na maszynę
obowiązkowo operacja instrukcja dla tej strefy (raz w zadaniu) — bez niej start i dalsze operacje
są odrzucane. Kolejność: instrukcja → start → przeslij → polecenie / instaluj / uruchom → ekran /
sterowanie → pobierz → koniec.
Każda sesja startuje z czystego systemu (Android i Linux ok. 10 s, Windows ok. 20 s, studio poniżej 2 s)
i po końcu znika cała — czego nie pobierzesz, przepada. Strefa ma dwie maszyny i kolejkę: gdy obie
pracują, start czeka.
Programu z katalogu programów serwera nigdy nie zmieniasz na miejscu: gdy projekt wymaga przeróbki
programu (łatka, przebudowa, inna wersja), przeslij_program kopiuje go do maszyny i tam go zmieniasz."""


def spakuj_wybrane(katalog: Path, sciezki: list[str], archiwum: Path) -> tuple[int, int]:
    """Wskazane pliki i katalogi projektu (ścieżki względne) do tar.gz — bez dowiązań."""
    plikow = bajtow = 0
    with tarfile.open(archiwum, "w:gz", compresslevel=3) as tar:
        for tekst in sciezki:
            wzgledna = _wzgledna(tekst)
            pelna = katalog.joinpath(*wzgledna.parts)
            biezaca = katalog
            for czesc in wzgledna.parts:
                biezaca = biezaca / czesc
                if biezaca.is_symlink():
                    raise ToolError(f"Dowiązanie w ścieżce {tekst} — nie przesyłam.")
            if not pelna.exists():
                raise ToolError(f"Nie ma {tekst} w projekcie.")
            kandydaci = [pelna] if pelna.is_file() else sorted(p for p in pelna.rglob("*") if p.is_file())
            for plik in kandydaci:
                if plik.is_symlink() or not plik.is_file():
                    continue
                bajtow += plik.stat().st_size
                if bajtow > MAX_PROJEKT_B:
                    raise ToolError("Przesyłane pliki przekraczają 2 GB.")
                plikow += 1
                info = tar.gettarinfo(plik, arcname=str(plik.relative_to(katalog)))
                info.uid = info.gid = 0
                info.uname = info.gname = ""
                with open(plik, "rb", opener=lambda p, f: os.open(p, f | os.O_NOFOLLOW)) as zrodlo:
                    tar.addfile(info, zrodlo)
    return plikow, bajtow


def _ekran(
    ctx: ToolContext, args: SrodowiskoInput, baza: dict[str, Any], dane_wyniku: dict[str, Any]
) -> ToolResult:
    bufor = io.BytesIO()
    _zapytaj(ctx, {**baza, "op": "ekran"}, cel_danych=bufor)
    png = bufor.getvalue()
    try:
        obraz = Image.open(io.BytesIO(png))
        szerokosc, wysokosc = obraz.size
        podglad = image_preview(obraz)
    except OSError as blad:
        raise ToolError("Zrzut ekranu jest nieczytelny.") from blad
    projekt = _projekt_opcjonalny(ctx, args.projekt)
    zapis = None
    if projekt is not None:
        zapis = _zapisz_w_projekcie(
            projekt, f"wyniki-{args.strefa}/ekrany/ekran-{time.strftime('%Y%m%d-%H%M%S')}.png", png
        )
    return ToolResult(
        data={
            **dane_wyniku,
            "ekran": {"szerokosc": szerokosc, "wysokosc": wysokosc},
            "zrzut_w_projekcie": zapis,
        },
        summary=f"Zrzut ekranu {NAZWA_SYSTEMU[args.strefa]} {szerokosc}×{wysokosc}",
        images=[podglad],
    )


# --- studio projektowe -----------------------------------------------------------------------------

#: Pola wyniku sesji studia przekazywane modelowi; ścieżki serwera, hasło podglądu i konto zostają u serwera.
POLA_SESJI_STUDIA = (
    "start_s",
    "tryb",
    "gniazdo",
    "rodzaj",
    "profil",
    "profile",
    "katalog_pracy",
    "projekt_w_piaskownicy",
    "juz_trwala",
)
OPIS_PODGLADU = "Klient widzi ekran tej sesji na żywo w panelu Studio w interfejsie Nexusa."


def _strefy_studia(ctx: ToolContext) -> dict[str, dict[str, Any]]:
    """Strefy brokera będące rodzajami piaskownicy studia, z sesjami (profile i gniazda z usługi)."""
    wszystkie = _zapytaj(ctx, {"op": "strefy"})
    strefy = {
        nazwa: opis
        for nazwa, opis in wszystkie.items()
        if nazwa.startswith(PREFIKS_STREF_STUDIA) and isinstance(opis, dict)
    }
    if not strefy:
        raise BladSrodowiska("Usługa stref nie ma skonfigurowanego studia projektowego.")
    return strefy


def _sesje_zadania(strefy: dict[str, dict[str, Any]], zadanie: str) -> dict[str, dict[str, Any]]:
    """Piaskownice otwarte przez to zadanie (rozmowę): strefa → sesja."""
    wynik: dict[str, dict[str, Any]] = {}
    for nazwa, opis in strefy.items():
        for sesja in opis.get("sesje") or []:
            if isinstance(sesja, dict) and sesja.get("zadanie") == zadanie:
                wynik[nazwa] = sesja
    return wynik


def _strefa_profilu(strefy: dict[str, dict[str, Any]], profil: str) -> str:
    for nazwa, opis in strefy.items():
        if profil in (opis.get("profile") or []):
            return nazwa
    wszystkie = ", ".join(p for opis in strefy.values() for p in opis.get("profile") or [])
    raise ToolError(f"Studio projektowe nie ma profilu „{profil}”. Profile: {wszystkie}.")


def _strefa_studia(ctx: ToolContext, profil: str, strefy: dict[str, dict[str, Any]] | None = None) -> str:
    """Strefa brokera dla operacji: według profilu, a bez niego — jedyna piaskownica tej rozmowy."""
    strefy = strefy if strefy is not None else _strefy_studia(ctx)
    if profil:
        return _strefa_profilu(strefy, profil)
    moje = _sesje_zadania(strefy, _zadanie(ctx))
    if len(moje) == 1:
        return next(iter(moje))
    if not moje:
        raise ToolError("Nie masz otwartej piaskownicy studia — zacznij od start z `profil` i `projekt`.")
    profile = ", ".join(str(s.get("profil")) for s in moje.values())
    raise ToolError(
        f"Masz kilka piaskownic studia (profile: {profile}) — podaj `profil` tej, której dotyczy operacja."
    )


def _wynik_sesji_studia(wynik: dict[str, Any]) -> dict[str, Any]:
    dane = {k: wynik[k] for k in POLA_SESJI_STUDIA if k in wynik}
    dane["podglad"] = OPIS_PODGLADU
    return dane


def _stan_studia(ctx: ToolContext, _args: SrodowiskoInput) -> ToolResult:
    strefy = _strefy_studia(ctx)
    zadanie = _zadanie(ctx)
    wlasne = _sesje_zadania(strefy, zadanie)
    rodzaje = []
    for nazwa, opis in strefy.items():
        sesja = wlasne.get(nazwa)
        rodzaje.append(
            {
                "rodzaj": opis.get("rodzaj") or nazwa,
                "profile": opis.get("profile") or [],
                "gniazda": opis.get("gniazda"),
                "zajete": len(opis.get("sesje") or []),
                "w_kolejce": len(opis.get("kolejka") or []),
                "twoja_sesja": (
                    {k: sesja.get(k) for k in ("profil", "gniazdo", "gotowa", "trwa_s", "bezczynna_s")}
                    if sesja
                    else None
                ),
            }
        )
    return ToolResult(
        data={"piaskownice": rodzaje},
        summary=f"Studio projektowe: Twoje piaskownice {len(wlasne)}, zajęte gniazda "
        f"{sum(r['zajete'] for r in rodzaje)} z {sum(int(r['gniazda'] or 0) for r in rodzaje)}",
    )


def _start_studia(ctx: ToolContext, args: SrodowiskoInput) -> ToolResult:
    if not args.profil:
        raise ToolError("Podaj `profil` studia: grafika, strony, 3d, animacja albo wideo.")
    strefy = _strefy_studia(ctx)
    strefa = _strefa_profilu(strefy, args.profil)
    wlasne = _sesje_zadania(strefy, _zadanie(ctx))
    wlasciciel = f"nexus:{ctx.owner_id}:"
    sesji_klienta = {
        (nazwa, s.get("zadanie"))
        for nazwa, opis in strefy.items()
        for s in opis.get("sesje") or []
        if isinstance(s, dict) and str(s.get("zadanie", "")).startswith(wlasciciel)
    }
    if strefa not in wlasne and len(sesji_klienta) >= MAX_PIASKOWNIC_KLIENTA:
        raise ToolError(
            f"Masz już {MAX_PIASKOWNIC_KLIENTA} piaskownice studia (limit konta) — zakończ jedną (koniec)."
        )
    katalog = katalog_projektu(ctx, args.projekt)
    try:
        wynik = _zapytaj(
            ctx,
            {
                "strefa": strefa,
                "op": "start",
                "czekaj_s": args.czekaj_s,
                "profil": args.profil,
                "projekt": str(katalog),
            },
        )
    except BladSrodowiska as blad:
        if "poza katalogami" in str(blad):
            # Komunikat brokera wymienia ścieżki serwera, których model nie dostaje.
            raise ToolError(
                "Broker stref odmówił dostępu do projektu — projekt nie może być użyty w studiu."
            ) from blad
        raise
    return ToolResult(
        data={"strefa": STUDIO, **_wynik_sesji_studia(wynik)},
        summary=f"Studio ({args.profil}) gotowe za {wynik.get('start_s', '?')} s — projekt w /projekt",
    )


def _koniec_studia(ctx: ToolContext, args: SrodowiskoInput) -> ToolResult:
    strefy = _strefy_studia(ctx)
    if args.profil:
        cele = [_strefa_profilu(strefy, args.profil)]
    else:
        cele = list(_sesje_zadania(strefy, _zadanie(ctx)))
    for strefa in cele:
        _zapytaj(ctx, {"strefa": strefa, "op": "koniec"})
    return ToolResult(
        data={"zakonczono": len(cele)},
        summary=f"Zakończono piaskownice studia: {len(cele)} — ekran i pliki sesji usunięte"
        if cele
        else "Nie było otwartych piaskownic studia",
    )


def _zmien_profil_studia(ctx: ToolContext, args: SrodowiskoInput) -> ToolResult:
    if not args.profil:
        raise ToolError("Podaj `profil`, na który przełączasz piaskownicę.")
    strefy = _strefy_studia(ctx)
    strefa = _strefa_profilu(strefy, args.profil)
    if strefa not in _sesje_zadania(strefy, _zadanie(ctx)):
        raise ToolError(
            f"Profil „{args.profil}” należy do rodzaju piaskownicy, w którym nie masz sesji — "
            f"otwórz ją obok bieżącej: start z `profil`: {args.profil}."
        )
    wynik = _zapytaj(ctx, {"strefa": strefa, "op": "zmien-profil", "profil": args.profil})
    return ToolResult(
        data={"profil": wynik.get("profil"), "narzedzie": wynik.get("narzedzie")},
        summary=f"Profil piaskownicy: {args.profil}",
    )


def _podglad_studia(ctx: ToolContext, args: SrodowiskoInput) -> ToolResult:
    strefa = _strefa_studia(ctx, args.profil)
    wynik = _zapytaj(ctx, {"strefa": strefa, "op": "podglad"})
    return ToolResult(
        data={"profil": wynik.get("profil"), "rodzaj": wynik.get("rodzaj"), "podglad": OPIS_PODGLADU},
        summary="Podgląd ekranu sesji dostępny dla klienta w panelu Studio",
    )


# --- arkusz podglądu i render finalny studia -------------------------------------------------------

#: Pola opisu arkusza przekazywane modelowi.
POLA_ARKUSZA = (
    "arkusz_id",
    "czas",
    "profil",
    "zrodlo",
    "czas_generowania_s",
    "opoznienie_od_zapisu_s",
    "zrodlo_zmieniono",
    "ocena",
    "uzupelnienie",
    "pliki_dodatkowe",
)
#: Jak długo ``arkusz`` czeka na trwające generowanie (bez ``bez_obrazu``).
CZEKANIE_NA_ARKUSZ_S = 30
KATALOG_RENDEROW = "renders"
ZNACZNIKI_RENDEROW = f"{KATALOG_RENDEROW}/.zlecenia"
#: Rendery niezakończone jednego projektu; limit brokera liczy się na konto usługi wspólne dla klientów.
MAX_RENDEROW_PROJEKTU = 2
#: Pola opisu renderu zostające u serwera albo przepisywane osobno (ścieżki, konta).
POLA_RENDERU_SERWERA = ("konto", "rola", "wyniki", "komunikat", "katalog_wynikow", "konto_uslugi")
STANY_KONCOWE_RENDERU = ("gotowe", "blad", "anulowane", "przerwane")
USTAWIENIA_RENDERU = ("probki", "rozdzielczosc", "klatki", "jakosc", "format", "fps", "crf")
MAX_SCIEZKI_RENDERU = 500
SCIEZKA_SERWERA = re.compile(r"(?<![\w:/.~-])/(?:[\w.@+-]+/)+[\w.@+-]*")


def _arkusz_studia(ctx: ToolContext, args: SrodowiskoInput) -> ToolResult:
    baza = {"strefa": _strefa_studia(ctx, args.profil)}
    czekaj = 0 if args.bez_obrazu else CZEKANIE_NA_ARKUSZ_S
    bufor = io.BytesIO()
    wynik = _zapytaj(
        ctx,
        {**baza, "op": "arkusz", "tylko_stan": args.bez_obrazu, "czekaj_s": czekaj, "profil": args.profil},
        cel_danych=bufor,
    )
    identyfikator = str(wynik.get("arkusz_id"))
    if not ID_ARKUSZA.fullmatch(identyfikator):
        raise ToolError("Usługa zwróciła niepoprawny identyfikator arkusza.")
    dane: dict[str, Any] = {k: wynik[k] for k in POLA_ARKUSZA if k in wynik}
    if args.bez_obrazu:
        return ToolResult(data=dane, summary=f"Arkusz podglądu {identyfikator} (sam opis, bez obrazu)")
    png = bufor.getvalue()
    if not png:
        raise ToolError("Usługa nie przesłała obrazu arkusza.")
    try:
        obraz = Image.open(io.BytesIO(png))
        dane["obraz"] = {"szerokosc": obraz.size[0], "wysokosc": obraz.size[1]}
        podglad = image_preview(obraz)
    except OSError as blad:
        raise ToolError("Obraz arkusza jest nieczytelny.") from blad
    projekt = _projekt_opcjonalny(ctx, args.projekt)
    if projekt is not None:
        dane["arkusz_w_projekcie"] = _zapisz_w_projekcie(
            projekt, f"wyniki-{STUDIO}/arkusze/studio-arkusz-{identyfikator}.png", png
        )
    return ToolResult(
        data=dane, summary=f"Arkusz podglądu {identyfikator} (profil {wynik.get('profil')})", images=[podglad]
    )


def _zlecenia_projektu(projekt: Path) -> set[str]:
    """Identyfikatory renderów zgłoszonych z tego projektu (znaczniki w ``renders/.zlecenia``)."""
    katalog = projekt
    for czesc in PurePosixPath(ZNACZNIKI_RENDEROW).parts:
        katalog = katalog / czesc
        if katalog.is_symlink():
            return set()
    try:
        with os.scandir(katalog) as wpisy:
            return {
                w.name for w in wpisy if ID_RENDERU.fullmatch(w.name) and w.is_file(follow_symlinks=False)
            }
    except OSError:
        return set()


def _nadaj_zapis_uslugi(katalog: Path, konto: str) -> None:
    """ACL zapisu na katalogu wyników renderu dla konta usługi brokera (jak ``danaco-srodowisko``)."""
    subprocess.run(
        ["setfacl", "-m", f"u:{konto}:rwx", str(katalog)], check=True, capture_output=True, timeout=30
    )


def _wycofaj_render(ctx: ToolContext, strefa: str, identyfikator: str, powod: ToolError) -> ToolError:
    """Anuluje świeżo zgłoszony render, którego wyników nie da się oddać; zwraca błąd dla modelu."""
    if not ID_RENDERU.fullmatch(identyfikator):
        return powod
    try:
        _zapytaj(ctx, {"strefa": strefa, "op": "render-anuluj", "render": identyfikator})
    except ToolError as blad:
        return ToolError(
            f"{powod} Nie udało się też anulować renderu {identyfikator} ({blad}) — anuluj go ręcznie."
        )
    return ToolError(f"{powod} Render {identyfikator} anulowano.")


def _katalog_renders_projektu(projekt: Path) -> Path:
    """Katalog ``renders`` projektu (zakładany, gdy go nie ma); dowiązanie albo błąd zapisu przerywa."""
    oczekiwany = projekt / KATALOG_RENDEROW
    if oczekiwany.is_symlink():
        raise ToolError(f"{KATALOG_RENDEROW} w projekcie jest dowiązaniem — wyników tam nie zapiszę.")
    try:
        oczekiwany.mkdir(exist_ok=True)
    except OSError as blad:
        raise ToolError(
            f"Nie udało się przygotować katalogu {KATALOG_RENDEROW} w projekcie (zapis dla usługi renderu)."
        ) from blad
    return oczekiwany


def _przygotuj_wyniki_renderu(projekt: Path, wynik: dict[str, Any]) -> None:
    """Katalog ``renders`` projektu z zapisem dla konta usługi; błąd oznacza render bez drogi oddania."""
    katalog = Path(str(wynik.get("katalog_wynikow") or ""))
    konto = str(wynik.get("konto_uslugi") or "")
    if katalog.parent.resolve() != projekt.resolve() or katalog.name != KATALOG_RENDEROW:
        raise ToolError(
            "Render zgłoszono dla innego projektu niż ten, z którym otwarto piaskownicę — podaj ten sam "
            "`projekt`."
        )
    if not KONTO_USLUGI.fullmatch(konto):
        raise ToolError("Usługa podała niepoprawne konto zapisu wyników renderu.")
    oczekiwany = _katalog_renders_projektu(projekt)
    try:
        _nadaj_zapis_uslugi(oczekiwany, konto)
    except (OSError, subprocess.SubprocessError) as blad:
        raise ToolError(
            f"Nie udało się przygotować katalogu {KATALOG_RENDEROW} w projekcie (zapis dla usługi renderu)."
        ) from blad


def _bez_sciezek_serwera(tekst: str, projekt: Path) -> str:
    for korzen in sorted({str(projekt), str(projekt.resolve())}, key=len, reverse=True):
        tekst = tekst.replace(korzen + "/", "").replace(korzen, ".")
    return SCIEZKA_SERWERA.sub("…", tekst)


def _render_dla_modelu(render: dict[str, Any], projekt: Path) -> dict[str, Any]:
    """Opis renderu bez konta i ścieżek serwera: wyniki jako ścieżki względem projektu."""
    czysty = {k: v for k, v in render.items() if k not in POLA_RENDERU_SERWERA}
    if render.get("do_pobrania") and render.get("stan") == "gotowe":
        # Komunikat brokera wskazuje polecenie CLI i powód po stronie serwera; model dostaje działanie.
        czysty["komunikat"] = (
            "Render jest gotowy, ale broker nie zapisał wyników w projekcie — czekają w strefie"
            + (f" do {render['wygasa']}" if render.get("wygasa") else "")
            + ". Pobierz je do projektu: "
            + f"srodowisko(operacja='renderuj', strefa='{STUDIO}', dzialanie='pobierz', "
            + f"render='{render.get('id')}'); trafią do {KATALOG_RENDEROW}/render-{render.get('id')}/."
        )
    elif render.get("komunikat"):
        czysty["komunikat"] = _bez_sciezek_serwera(str(render["komunikat"]), projekt)
    if isinstance(render.get("wyniki"), list):
        wzgledne = [_bez_sciezek_serwera(str(p), projekt) for p in render["wyniki"]]
        czysty["wyniki"] = [p for p in wzgledne if p.startswith(f"{KATALOG_RENDEROW}/")][:200]
    return czysty


def _rendery_projektu(strefy: dict[str, dict[str, Any]], projekt: Path) -> list[tuple[str, dict[str, Any]]]:
    zlecone = _zlecenia_projektu(projekt)
    return [
        (nazwa, render)
        for nazwa, opis in strefy.items()
        for render in opis.get("rendery") or []
        if isinstance(render, dict) and render.get("id") in zlecone
    ]


def _renderuj_studia(ctx: ToolContext, args: SrodowiskoInput) -> ToolResult:
    projekt = katalog_projektu(ctx, args.projekt)
    strefy = _strefy_studia(ctx)
    if args.dzialanie == "lista":
        rendery = [_render_dla_modelu(r, projekt) for _, r in _rendery_projektu(strefy, projekt)]
        trwa = sum(1 for r in rendery if r.get("stan") not in STANY_KONCOWE_RENDERU)
        return ToolResult(
            data={"rendery": rendery},
            summary=f"Rendery projektu: {len(rendery)}, w toku albo w kolejce {trwa}",
        )
    if args.dzialanie == "anuluj":
        return _anuluj_render_projektu(ctx, args, strefy, projekt)
    if args.dzialanie == "pobierz":
        return _pobierz_render_projektu(ctx, args, strefy, projekt)
    surowa = args.plik.strip()
    if not surowa or len(surowa) > MAX_SCIEZKI_RENDERU:
        raise ToolError("Podaj `plik` — plik albo katalog w /praca do wyrenderowania.")
    nieznane = sorted(set(args.ustawienia_renderu) - set(USTAWIENIA_RENDERU))
    if nieznane:
        raise ToolError(
            f"Nieznane `ustawienia_renderu`: {', '.join(nieznane)}. "
            f"Dozwolone: {', '.join(USTAWIENIA_RENDERU)}."
        )
    strefa = _strefa_studia(ctx, args.profil, strefy)
    w_toku = [r for _, r in _rendery_projektu(strefy, projekt) if r.get("stan") not in STANY_KONCOWE_RENDERU]
    if len(w_toku) >= MAX_RENDEROW_PROJEKTU:
        raise ToolError(
            f"Projekt ma już {len(w_toku)} rendery w toku albo w kolejce (limit {MAX_RENDEROW_PROJEKTU}) — "
            "poczekaj na koniec (renderuj z dzialanie=lista) albo anuluj jeden."
        )
    wynik = _zapytaj(
        ctx,
        {
            "strefa": strefa,
            "op": "renderuj",
            "sciezka": surowa,
            "ustawienia": {k: str(v) for k, v in args.ustawienia_renderu.items()},
        },
    )
    identyfikator = str(wynik.get("id") or "")
    try:
        if not ID_RENDERU.fullmatch(identyfikator):
            raise ToolError("Usługa zwróciła niepoprawny identyfikator renderu.")
        _przygotuj_wyniki_renderu(projekt, wynik)
        if _zapisz_w_projekcie(projekt, f"{ZNACZNIKI_RENDEROW}/{identyfikator}", b"") is None:
            raise ToolError("Nie udało się zapisać zgłoszenia renderu w projekcie.")
    except ToolError as blad:
        raise _wycofaj_render(ctx, strefa, identyfikator, blad) from blad
    return ToolResult(
        data={
            "render": _render_dla_modelu(wynik, projekt),
            "wyniki_w_projekcie": f"{KATALOG_RENDEROW}/render-{identyfikator}/",
        },
        summary=f"Render {identyfikator} zgłoszony ({wynik.get('rodzaj')}), pozycja w kolejce "
        f"{wynik.get('pozycja_w_kolejce', '?')}",
    )


def _anuluj_render_projektu(
    ctx: ToolContext, args: SrodowiskoInput, strefy: dict[str, dict[str, Any]], projekt: Path
) -> ToolResult:
    identyfikator = args.render.strip().lower()
    if not ID_RENDERU.fullmatch(identyfikator):
        raise ToolError("Podaj `render` — identyfikator renderu z listy (12 znaków szesnastkowych).")
    znaleziony = next(
        (n for n, r in _rendery_projektu(strefy, projekt) if r.get("id") == identyfikator), None
    )
    if znaleziony is None:
        raise ToolError(f"Projekt nie ma renderu {identyfikator} w kolejce ani w stanie brokera.")
    wynik = _zapytaj(ctx, {"strefa": znaleziony, "op": "render-anuluj", "render": identyfikator})
    return ToolResult(
        data={"render": _render_dla_modelu(wynik, projekt)},
        summary=f"Render {identyfikator}: {wynik.get('stan')}",
    )


class _ZapisOgraniczony:
    """Cel danych z limitem: za duże archiwum przerywa pobieranie, zanim zapełni dysk zadania."""

    def __init__(self, plik: Any, limit: int) -> None:
        self.plik = plik
        self.limit = limit
        self.zapisano = 0

    def write(self, porcja: bytes) -> int:
        self.zapisano += len(porcja)
        if self.zapisano > self.limit:
            raise ToolError("Wyniki renderu przekraczają 2 GB — nie pobiorę ich do projektu.")
        return self.plik.write(porcja)


def _pobierz_render_projektu(
    ctx: ToolContext, args: SrodowiskoInput, strefy: dict[str, dict[str, Any]], projekt: Path
) -> ToolResult:
    """Wyniki renderu czekające w strefie (``do_pobrania``) do ``renders/render-<id>/`` projektu."""
    identyfikator = args.render.strip().lower()
    if not ID_RENDERU.fullmatch(identyfikator):
        raise ToolError("Podaj `render` — identyfikator renderu z listy (12 znaków szesnastkowych).")
    znaleziony = next(
        ((n, r) for n, r in _rendery_projektu(strefy, projekt) if r.get("id") == identyfikator), None
    )
    if znaleziony is None:
        raise ToolError(f"Projekt nie ma renderu {identyfikator} w kolejce ani w stanie brokera.")
    strefa, render = znaleziony
    stan = render.get("stan")
    if stan not in STANY_KONCOWE_RENDERU:
        raise ToolError(
            f"Render {identyfikator} jeszcze trwa (stan: {stan}) — pobrać można po stanie gotowe."
        )
    if stan != "gotowe":
        raise ToolError(f"Render {identyfikator} ma stan {stan} i nie ma wyników do pobrania.")
    if not render.get("do_pobrania"):
        raise ToolError(
            f"Wyniki renderu {identyfikator} są już w {KATALOG_RENDEROW}/render-{identyfikator}/ projektu "
            "(lub wygasły) — nie ma czego pobierać."
        )
    katalog_renderow = _katalog_renders_projektu(projekt)
    cel = katalog_renderow / f"render-{identyfikator}"
    istnial = os.path.lexists(cel)
    zapisane: list[str] = []
    with tempfile.TemporaryDirectory(dir=ctx.work_dir) as tmp:
        archiwum = Path(tmp) / "wyniki.tar"
        try:
            with archiwum.open("wb") as plik:
                _zapytaj(
                    ctx,
                    {"strefa": strefa, "op": "render-pobierz", "render": identyfikator},
                    cel_danych=_ZapisOgraniczony(plik, MAX_WYNIKI_B + NADMIAR_ARCHIWUM_B),
                )
            zapisane = rozpakuj_wyniki(archiwum, cel)
        except BladSrodowiska as blad:
            raise ToolError(_bez_sciezek_serwera(str(blad), projekt)) from blad
        except OSError as blad:
            raise ToolError(
                f"Nie udało się zapisać wyników w {KATALOG_RENDEROW}/render-{identyfikator}/ projektu "
                f"({blad.strerror or 'błąd zapisu'})."
            ) from blad
        except tarfile.TarError as blad:
            raise ToolError("Archiwum wyników z brokera jest nieczytelne.") from blad
        finally:
            if not zapisane and not istnial:
                shutil.rmtree(cel, ignore_errors=True)
    pliki = [f"{KATALOG_RENDEROW}/render-{identyfikator}/{p}" for p in zapisane]
    return ToolResult(
        data={
            "render": identyfikator,
            "wyniki_w_projekcie": f"{KATALOG_RENDEROW}/render-{identyfikator}/",
            "pliki": pliki[:200],
            "pliki_razem": len(pliki),
        },
        summary=f"Pobrano wyniki renderu {identyfikator}: {len(pliki)} plików do "
        f"{KATALOG_RENDEROW}/render-{identyfikator}/",
    )


@registry.register("srodowisko", OPIS, SrodowiskoInput)
def srodowisko(ctx: ToolContext, args: SrodowiskoInput) -> ToolResult:  # noqa: C901
    baza = {"strefa": args.strefa}
    op = args.operacja
    system = NAZWA_SYSTEMU[args.strefa]
    if op == "wykaz":
        wykaz = programy_serwera.wykaz_maszyny(args.strefa)
        if wykaz is None:
            raise ToolError(f"Nie ma wykazu maszyny {args.strefa} na tym serwerze.")
        return ToolResult(data=wykaz, summary=f"Wykaz maszyny {system} ({wykaz['system']})")
    if op == "instrukcja":
        id_, tresc = programy_serwera.instrukcja_maszyny(args.strefa)
        if not id_:
            raise ToolError(f"Nie ma instrukcji maszyny {args.strefa} na tym serwerze.")
        oznacz_poznana(ctx.run_id, args.strefa)
        dane = {"strefa": args.strefa, "instrukcja": id_, "tresc": tresc[:MAX_INSTRUKCJI]}
        if len(tresc) > MAX_INSTRUKCJI:
            dane["ucieto"] = f"instrukcja ma {len(tresc)} znaków; pokazano pierwsze {MAX_INSTRUKCJI}"
        return ToolResult(data=dane, summary=f"Instrukcja maszyny {system}")
    if op not in BEZ_WEJSCIA and args.strefa not in poznane(ctx.run_id):
        raise ToolError(
            "Najpierw pobierz instrukcję maszyny: "
            f"srodowisko(operacja='instrukcja', strefa='{args.strefa}'). "
            "Instrukcję maszyny pobierasz obowiązkowo w zadaniu przed wejściem na nią; potem ponów operację."
        )
    if op in ("instaluj", "uruchom", "dziennik", "ui") and args.strefa != "android":
        raise ToolError(f"Operacja {op} dotyczy strefy android.")
    if op in ("zmien_profil", "podglad", "arkusz", "renderuj") and args.strefa != STUDIO:
        raise ToolError(f"Operacja {op} dotyczy strefy {STUDIO}.")
    if args.strefa == STUDIO:
        if op in ("przeslij", "przeslij_program"):
            raise ToolError(
                "Studio nie przyjmuje plików operacją przeslij: projekt klienta jest w piaskownicy "
                "od startu (/projekt, tylko do odczytu), pracujesz w /praca, a wynik oddaje operacja pobierz."
            )
        przetworz = {
            "stan": _stan_studia,
            "start": _start_studia,
            "koniec": _koniec_studia,
            "zmien_profil": _zmien_profil_studia,
            "podglad": _podglad_studia,
            "arkusz": _arkusz_studia,
            "renderuj": _renderuj_studia,
        }.get(op)
        if przetworz is not None:
            return przetworz(ctx, args)
        baza = {"strefa": _strefa_studia(ctx, args.profil)}
    if op == "stan":
        wynik = _zapytaj(ctx, {**baza, "op": "stan"})
        return ToolResult(
            data=_bez_sciezek(wynik),
            summary=f"Strefa {args.strefa}: zajęte maszyny {len(wynik.get('sesje') or [])}"
            f" z {wynik.get('gniazda', 1)}",
        )
    if op == "start":
        wynik = _zapytaj(ctx, {**baza, "op": "start", "czekaj_s": args.czekaj_s, "profil": args.profil})
        dane = {**_bez_sciezek(wynik)}
        if args.strefa in ("windows", "linux"):
            dane["katalog_pracy"] = KATALOG_PRACY[args.strefa]
        return ToolResult(
            data=dane, summary=f"{system} gotowy ({wynik.get('start_s', '?')} s) — sesja z czystego wzorca"
        )
    if op == "koniec":
        wynik = _zapytaj(ctx, {**baza, "op": "koniec"})
        return ToolResult(data=wynik, summary="Sesja zakończona — maszyna i jej dane usunięte")
    if op == "przeslij":
        katalog = katalog_projektu(ctx, args.projekt)
        with tempfile.TemporaryDirectory(dir=ctx.work_dir) as tmp:
            archiwum = Path(tmp) / "projekt.tar.gz"
            if args.sciezki:
                plikow, bajtow = spakuj_wybrane(katalog, args.sciezki, archiwum)
            else:
                plikow, bajtow = spakuj_projekt(katalog, archiwum)
            ctx.progress(f"Przesyłam {plikow} plików ({bajtow // 1024} KB)")
            wynik = _zapytaj(ctx, {**baza, "op": "przeslij", "zastap": args.zastap}, plik=archiwum)
        return ToolResult(
            data={**wynik, "pominiete_katalogi": [] if args.sciezki else list(POMIJANE)},
            summary=f"Przesłano {wynik.get('plikow')} plików do {KATALOG_PRACY[args.strefa]}",
        )
    if op == "przeslij_program":
        if not args.program.strip():
            raise ToolError("Podaj `program` (np. kod/bundletool albo nazwę polecenia).")
        wynik = _zapytaj(ctx, {**baza, "op": "przeslij-program", "program": args.program})
        miejsce = wynik.get("w_maszynie") or wynik.get("w_urzadzeniu")
        return ToolResult(data=wynik, summary=f"Program {wynik.get('program')} w maszynie: {miejsce}")
    if op == "polecenie":
        if not args.polecenie.strip():
            raise ToolError("Podaj `polecenie`.")
        wyjscie: list[str] = []
        wynik = _zapytaj(
            ctx,
            {
                **baza,
                "op": "polecenie",
                "polecenie": args.polecenie,
                "czas_s": args.czas_s,
                "pulpit": args.pulpit,
            },
            wyjscie=wyjscie,
        )
        tekst = "".join(wyjscie)
        dane: dict[str, Any] = {**wynik}
        if len(tekst) > MAX_WYJSCIE:
            dane["wyjscie"] = "…" + tekst[-MAX_WYJSCIE:]
            dane["wyjscie_skrocone"] = True
        else:
            dane["wyjscie"] = tekst
        projekt = _projekt_opcjonalny(ctx, args.projekt)
        if projekt is not None and tekst:
            zapis = _zapisz_w_projekcie(
                projekt,
                f"wyniki-{args.strefa}/dzienniki/polecenie-{time.strftime('%Y%m%d-%H%M%S')}.log",
                tekst.encode(),
            )
            if zapis:
                dane["dziennik_w_projekcie"] = zapis
        kod = wynik.get("kod")
        return ToolResult(
            data=dane,
            summary="Uruchomione na pulpicie" if args.pulpit else f"Polecenie zakończone, kod {kod}",
        )
    if op == "pobierz":
        if not args.sciezki:
            raise ToolError("Podaj `sciezki` wyników.")
        katalog = katalog_projektu(ctx, args.projekt)
        with tempfile.TemporaryDirectory(dir=ctx.work_dir) as tmp:
            archiwum = Path(tmp) / "wyniki.tar.gz"
            with archiwum.open("wb") as plik:
                wynik = _zapytaj(ctx, {**baza, "op": "pobierz", "sciezki": args.sciezki}, cel_danych=plik)
            zapisane = rozpakuj_wyniki(archiwum, katalog / f"wyniki-{args.strefa}")
        return ToolResult(
            data={**wynik, "katalog_w_projekcie": f"wyniki-{args.strefa}", "pliki": zapisane[:200]},
            summary=f"Pobrano {len(zapisane)} plików do wyniki-{args.strefa}/",
        )
    if op == "ekran":
        return _ekran(ctx, args, baza, {})
    if op == "sterowanie":
        if not args.akcje:
            raise ToolError("Podaj `akcje` sterowania.")
        dane_wyniku = _zapytaj(ctx, {**baza, "op": "sterowanie", "akcje": args.akcje})
        time.sleep(0.7)
        return _ekran(ctx, args, baza, dane_wyniku)
    if op == "instaluj":
        if not args.plik.strip():
            raise ToolError("Podaj `plik` (.apk albo .aab z przesłanych).")
        wynik = _zapytaj(ctx, {**baza, "op": "instaluj", "plik": args.plik})
        return ToolResult(data=wynik, summary=f"Zainstalowano {wynik.get('pakiet') or args.plik}")
    if op == "uruchom":
        wynik = _zapytaj(ctx, {**baza, "op": "uruchom", "pakiet": args.pakiet, "aktywnosc": args.aktywnosc})
        time.sleep(1.5)
        return _ekran(ctx, args, baza, wynik)
    if op == "dziennik":
        wynik = _zapytaj(
            ctx, {**baza, "op": "dziennik", "pakiet": args.pakiet, "linie": args.linie, "filtr": args.filtr}
        )
        tekst = str(wynik.get("dziennik") or "")
        projekt = _projekt_opcjonalny(ctx, args.projekt)
        if projekt is not None and tekst:
            zapis = _zapisz_w_projekcie(
                projekt,
                f"wyniki-android/dzienniki/logcat-{time.strftime('%Y%m%d-%H%M%S')}.log",
                tekst.encode(),
            )
            wynik["dziennik_w_projekcie"] = zapis
        if len(tekst) > MAX_WYJSCIE:
            wynik["dziennik"] = "…" + tekst[-MAX_WYJSCIE:]
        return ToolResult(
            data=wynik,
            summary=f"logcat: {wynik.get('linii')} wierszy" + (", są awarie" if wynik.get("awarie") else ""),
        )
    if op == "ui":
        wynik = _zapytaj(ctx, {**baza, "op": "ui"})
        return ToolResult(data=wynik, summary=f"Drzewo interfejsu: {wynik.get('liczba')} elementów")
    raise ToolError(f"Nieznana operacja {op}.")


def _projekt_opcjonalny(ctx: ToolContext, nazwa: str) -> Path | None:
    try:
        return katalog_projektu(ctx, nazwa)
    except ToolError:
        return None


def _bez_sciezek(wynik: dict[str, Any]) -> dict[str, Any]:
    """Opis strefy dla modelu bez ścieżek serwera i bez cudzych identyfikatorów zadań."""
    czysty = {k: v for k, v in wynik.items() if k not in ("katalog", "migawki")}
    sesja = czysty.get("sesja")
    if isinstance(sesja, dict):
        czysty["sesja"] = {k: v for k, v in sesja.items() if k not in ("zadanie", "konto")}
    if isinstance(czysty.get("sesje"), list):
        czysty["sesje"] = [
            {k: v for k, v in s.items() if k not in ("zadanie", "konto")}
            for s in czysty["sesje"]
            if isinstance(s, dict)
        ]
    if isinstance(czysty.get("kolejka"), list):
        czysty["kolejka"] = len(czysty["kolejka"])
    return czysty

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
