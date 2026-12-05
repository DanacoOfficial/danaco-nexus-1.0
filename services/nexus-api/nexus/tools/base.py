# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/tools/base.py
# Responsibility:   Implements base.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Szkielet narzędzi agenta: kontekst wykonania, wynik, rejestr.

Każde narzędzie deklaruje model wejścia (pydantic), z którego powstaje
schemat JSON przekazywany do Claude, oraz funkcję wykonującą pracę
synchronicznie (w wątku puli). Pliki są wskazywane identyfikatorami;
narzędzie nigdy nie przyjmuje ścieżek z zewnątrz.
"""

from __future__ import annotations

import io
import logging
import os
import shutil
import signal
import subprocess
import tempfile
import threading
import uuid
from collections.abc import Callable
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

from PIL import Image
from pydantic import BaseModel, ConfigDict, ValidationError

from nexus.config import Settings

logger = logging.getLogger(__name__)

PREVIEW_MAX_SIDE = 1280
PREVIEW_MAX_IMAGES = 6
MAX_TEXT_RESULT = 60_000


class ToolError(Exception):
    """Błąd narzędzia opisany dla modelu (zwracany jako ``is_error``)."""


class ToolCancelled(Exception):
    """Zadanie anulowane przez użytkownika."""


class ToolInput(BaseModel):
    """Bazowy model wejścia narzędzia (bez pól nadmiarowych)."""

    model_config = ConfigDict(extra="forbid")


@dataclass(slots=True)
class FileRef:
    """Plik dostępny dla narzędzia."""

    id: uuid.UUID
    name: str
    mime: str
    size: int
    path: Path
    meta: dict[str, Any] = field(default_factory=dict)

    @property
    def suffix(self) -> str:
        """Rozszerzenie nazwy pliku (małe litery)."""
        return Path(self.name).suffix.lower()


@dataclass(slots=True)
class OutputFile:
    """Plik wynikowy przygotowany przez narzędzie (jeszcze poza magazynem)."""

    path: Path
    name: str
    description: str = ""
    # Dodatkowe metadane rekordu pliku (na przykład ``wizerunek`` dla wyników programów twarzy).
    meta: dict[str, Any] = field(default_factory=dict)


@dataclass(slots=True)
class ToolResult:
    """Wynik narzędzia: dane dla modelu, podglądy obrazów i pliki wynikowe."""

    data: dict[str, Any] | str
    summary: str
    images: list[bytes] = field(default_factory=list)
    files: list[OutputFile] = field(default_factory=list)


def _sciezka_z_argumentu(argument: str) -> Path | None:
    """Istniejąca bezwzględna ścieżka z argumentu programu (``/plik`` albo ``--opcja=/plik``)."""
    kandydat = argument.split("=", 1)[1] if argument.startswith("-") and "=" in argument else argument
    if not kandydat.startswith("/"):
        return None
    sciezka = Path(kandydat)
    return sciezka if sciezka.exists() else None


class ToolContext:
    """Środowisko wykonania narzędzia w ramach jednego przebiegu agenta."""

    def __init__(
        self,
        settings: Settings,
        run_id: uuid.UUID,
        resolve_file: Callable[[uuid.UUID], FileRef],
        cancel: threading.Event,
        progress: Callable[[str], None],
        *,
        owner_id: uuid.UUID,
        mark_indexed: Callable[[uuid.UUID], None] | None = None,
        zdarzenie: Callable[[str, dict[str, Any]], None] | None = None,
        sprawdz_publikacje: Callable[[str], None] | None = None,
        audyt: Callable[[str, str, str, dict[str, Any]], None] | None = None,
        opis_przed_uzyciem: bool = False,
        zgoda_wizerunku: Callable[[], bool] | None = None,
    ) -> None:
        self.settings = settings
        # Agent w rozmowie uruchamia program dopiero po pobraniu jego opisu w tym zadaniu
        # (``tools.programy``). Moduły okna i zadania w tle wołają programy same, bez modelu.
        self.opis_przed_uzyciem = opis_przed_uzyciem
        self.run_id = run_id
        # Konto, w którego przestrzeni pracuje narzędzie: skrzynka pocztowa, chmura
        # i baza wiedzy należą do konta użytkownika, nie do serwera — wskazywane zawsze jawnie.
        self.owner_id = owner_id
        self._resolve_file = resolve_file
        self.cancel = cancel
        self._progress = progress
        self._mark_indexed = mark_indexed
        self._zdarzenie = zdarzenie
        # Kontrola limitu publikacji stron planu konta (``platnosci.publikacja``); podaje ją
        # serwer MCP, który ma bazę danych. Bez niej (testy, moduły okna) kontroli nie ma tutaj —
        # i tak wykonuje ją trasa publikacji.
        self._sprawdz_publikacje = sprawdz_publikacje
        # Zapis do dziennika audytowego (``nexus.audit``) podaje serwer MCP, który ma bazę danych;
        # moduły okna i testy go nie mają, więc zapis jest wtedy pominięty.
        self._audyt = audyt
        # Czy konto ma zgodę na programy twarzy (``nexus.likeness``); podaje ją serwer MCP, który ma bazę.
        # Bez niej (moduły okna, testy) programy twarzy nie są wołane przez agenta, więc kontroli nie ma.
        self._zgoda_wizerunku = zgoda_wizerunku
        settings.work_dir.mkdir(parents=True, exist_ok=True)
        self.work_dir = Path(tempfile.mkdtemp(prefix=f"run_{run_id.hex[:8]}_", dir=settings.work_dir))

    def file(self, file_id: str) -> FileRef:
        """Plik rozmowy o podanym identyfikatorze."""
        try:
            parsed = uuid.UUID(str(file_id))
        except ValueError as error:
            raise ToolError(f"Nieprawidłowy identyfikator pliku: {file_id}") from error
        return self._resolve_file(parsed)

    def output_path(self, name: str) -> Path:
        """Ścieżka nowego pliku wynikowego w katalogu roboczym przebiegu."""
        directory = Path(tempfile.mkdtemp(dir=self.work_dir))
        return directory / name

    def progress(self, message: str) -> None:
        """Przekazuje do interfejsu krótki komunikat o postępie."""
        self._progress(message)

    def zglos(self, typ: str, dane: dict[str, Any]) -> bool:
        """Zdarzenie przebiegu dla okna rozmowy (na przykład prośba o zaznaczenie); ``False`` poza rozmową."""
        if self._zdarzenie is None:
            return False
        self._zdarzenie(typ, dane)
        return True

    def sprawdz_publikacje(self, adres: str) -> None:
        """Czy plan konta pozwala opublikować stronę; ponad limit — ``LimitPrzekroczony``."""
        if self._sprawdz_publikacje is not None:
            self._sprawdz_publikacje(adres)

    def zgoda_na_wizerunek(self) -> bool:
        """Czy konto ma aktualną zgodę na programy przetwarzające twarze (rejestr zgód)."""
        if self._zgoda_wizerunku is None:
            return not self.opis_przed_uzyciem
        return self._zgoda_wizerunku()

    def zapisz_audyt(
        self, dzialanie: str, przedmiot: str = "", wynik: str = "ok", szczegoly: dict[str, Any] | None = None
    ) -> None:
        """Dopisuje do dziennika audytowego działanie wykonane przez agenta w tym przebiegu."""
        if self._audyt is not None:
            self._audyt(dzialanie, przedmiot, wynik, szczegoly or {})

    def mark_indexed(self, file_id: uuid.UUID) -> None:
        """Odnotowuje zaindeksowanie pliku w bazie wiedzy."""
        if self._mark_indexed is not None:
            self._mark_indexed(file_id)

    def check_cancelled(self) -> None:
        """Przerywa pracę, gdy użytkownik anulował zadanie."""
        if self.cancel.is_set():
            raise ToolCancelled

    def _limity_prlimit(self, timeout: int) -> list[str]:
        """Argumenty ``prlimit`` z limitami zasobów jednego wywołania (puste, gdy brak programu)."""
        ustawienia = self.settings
        limity = [
            "--core=0:0",
            f"--cpu={max(1, timeout) * max(1, ustawienia.narzedzia_cpu_mnoznik)}",
            f"--fsize={ustawienia.narzedzia_limit_pliku_mb * 1024 * 1024}",
            f"--nofile={ustawienia.narzedzia_limit_plikow}",
        ]
        if ustawienia.narzedzia_limit_pamieci_mb > 0:
            limity.append(f"--as={ustawienia.narzedzia_limit_pamieci_mb * 1024 * 1024}")
        return limity

    def _ogranicz(
        self,
        executable: str,
        arguments: list[str],
        timeout: int,
        cwd: Path | None,
        env: dict[str, str] | None,
    ) -> tuple[list[str], dict[str, str] | None]:
        """Polecenie z limitami zasobów (``prlimit``) i, gdy włączona, izolacją plikową (``bwrap``).

        Polecenie już zamknięte w ``bwrap`` przez wywołującego dostaje tylko limity z zewnątrz —
        limity dziedziczy cały proces potomny. Izolacja pokazuje programowi łańcuch narzędzi
        i ``/usr`` tylko do odczytu, katalog roboczy przebiegu do zapisu oraz istniejące pliki i
        katalogi wskazane w argumentach, tylko do odczytu; reszty dysku serwera program nie widzi.
        """
        from nexus.agent import sandbox as piaskownica

        wywolanie = [executable, *arguments]
        if shutil.which(executable) is None:
            # Brak programu zgłasza ``Popen`` (FileNotFoundError) czytelnym komunikatem dla modelu.
            return wywolanie, env
        if Path(piaskownica.PRLIMIT).is_file():
            wywolanie = [piaskownica.PRLIMIT, *self._limity_prlimit(timeout), "--", *wywolanie]
        gotowe = Path(executable).name == "bwrap"
        if self.settings.narzedzia_izolacja != "wlaczona" or gotowe:
            return wywolanie, env
        if not piaskownica.dostepna():
            raise ToolError(
                "Narzędzie nie zostało uruchomione: izolacja programów jest włączona, a piaskownica (bwrap) "
                "nie działa na tym serwerze. Zgłoś to administratorowi "
                "(kontrola „izolacja narzędzi” w nexus-cli doctor)."
            )
        katalog = (cwd or self.work_dir).resolve()
        wejscia = tuple(
            dict.fromkeys(
                sciezka
                for sciezka in (_sciezka_z_argumentu(argument) for argument in arguments)
                if sciezka is not None
                and sciezka.resolve() != Path("/")
                and not sciezka.resolve().is_relative_to(self.work_dir.resolve())
            )
        )
        obce_cwd = () if katalog.is_relative_to(self.work_dir.resolve()) else (katalog,)
        zapis = (self.work_dir.resolve(),)
        polecenie = piaskownica.polecenie(
            piaskownica.znajdz_bwrap(),
            wywolanie,
            cwd=katalog,
            zapis=zapis,
            odczyt=obce_cwd,
            siec=self.settings.narzedzia_siec,
            srodowisko_procesu=piaskownica.srodowisko({**(env or {})}, dom=str(zapis[0])),
            pliki_tylko_odczyt=wejscia,
        )
        return polecenie, piaskownica.srodowisko_bwrap()

    def run_command(
        self,
        arguments: list[str],
        timeout: int = 600,
        cwd: Path | None = None,
        env: dict[str, str] | None = None,
        accepted_codes: tuple[int, ...] = (0,),
        wejscie: str | None = None,
    ) -> subprocess.CompletedProcess[str]:
        """Uruchamia program zewnętrzny (bez powłoki) z limitem czasu.

        Proces jest przerywany także po anulowaniu zadania — razem z procesami, które
        uruchomił: nakładka ``danaco-*`` to skrypt, a model liczy jej proces potomny
        (``sd-cli``, ``ace-synth``). ``accepted_codes`` to kody wyjścia, które nie są
        błędem — programy kontrolne zwracają np. 2, gdy raport ma uwagi, a plik powstał.
        ``wejscie`` trafia na standardowe wejście programu (treść spoza argumentów procesu).
        """
        self.check_cancelled()
        executable = shutil.which(arguments[0]) or arguments[0]
        uruchomienie, env = self._ogranicz(executable, arguments[1:], timeout, cwd, env)
        try:
            process = subprocess.Popen(
                uruchomienie,
                stdin=subprocess.PIPE if wejscie is not None else None,
                stdout=subprocess.PIPE,
                stderr=subprocess.PIPE,
                text=True,
                cwd=cwd,
                env=env,
                encoding="utf-8",
                errors="replace",
                # Własna grupa procesów: przerwanie trafia też do potomków programu.
                start_new_session=True,
            )
        except FileNotFoundError as error:
            brak = "katalogu roboczego" if cwd is not None and error.filename == str(cwd) else "programu"
            raise ToolError(f"Nie można uruchomić {arguments[0]}: brak {brak} na serwerze.") from None
        waited = 0.0
        # Wejście przekazuje tylko pierwsze ``communicate``; ponowienie po limicie czasu go nie przyjmuje.
        do_wyslania = wejscie
        while True:
            try:
                stdout, stderr = process.communicate(do_wyslania, timeout=1.0)
                break
            except subprocess.TimeoutExpired:
                do_wyslania = None
                waited += 1.0
                if self.cancel.is_set() or waited >= timeout:
                    # Sam ``process.kill()`` zostawiał potomka przy życiu: 12 GB modelu liczyło
                    # dalej, a kolejka ciężkich modeli wpuszczała już następne zlecenie.
                    try:
                        os.killpg(process.pid, signal.SIGKILL)
                    except ProcessLookupError:
                        pass
                    process.communicate()
                    if self.cancel.is_set():
                        raise ToolCancelled from None
                    raise ToolError(f"Program {arguments[0]} przekroczył limit czasu {timeout} s.") from None
        result = subprocess.CompletedProcess(arguments, process.returncode, stdout, stderr)
        if result.returncode not in accepted_codes:
            tail = (stderr or stdout or "").strip()[-1500:]
            raise ToolError(f"Program {arguments[0]} zakończył się błędem ({result.returncode}): {tail}")
        return result

    def cleanup(self) -> None:
        """Usuwa katalog roboczy przebiegu."""
        shutil.rmtree(self.work_dir, ignore_errors=True)


ToolHandler = Callable[[ToolContext, Any], ToolResult]


@dataclass(slots=True)
class Tool:
    """Definicja narzędzia."""

    name: str
    description: str
    input_model: type[ToolInput]
    handler: ToolHandler

    def definition(self) -> dict[str, Any]:
        """Definicja narzędzia (nazwa, opis, schemat JSON parametrów)."""
        return {
            "name": self.name,
            "description": self.description,
            "input_schema": clean_schema(self.input_model.model_json_schema()),
        }

    def parse(self, raw: Any) -> ToolInput:
        """Waliduje wejście (przy strumieniowaniu wejścia API go nie sprawdza)."""
        if not isinstance(raw, dict):
            raise ToolError("Wejście narzędzia musi być obiektem JSON.")
        try:
            return self.input_model.model_validate(raw)
        except ValidationError as error:
            details = "; ".join(
                f"{'.'.join(str(p) for p in item['loc'])}: {item['msg']}" for item in error.errors()[:8]
            )
            raise ToolError(f"Nieprawidłowe parametry narzędzia: {details}") from error


def clean_schema(schema: dict[str, Any]) -> dict[str, Any]:
    """Usuwa ze schematu pydantic pola nieistotne dla modelu (tytuły)."""
    if isinstance(schema, dict):
        return {key: clean_schema(value) for key, value in schema.items() if key != "title"}
    if isinstance(schema, list):
        return [clean_schema(item) for item in schema]  # type: ignore[return-value]
    return schema


class ToolRegistry:
    """Zbiór narzędzi w stałej kolejności (stabilny prefiks pamięci podręcznej)."""

    def __init__(self) -> None:
        self._tools: dict[str, Tool] = {}
        self._ukryte: frozenset[str] = frozenset()

    def ukryj_przed_agentem(self, nazwy: frozenset[str]) -> None:
        """Narzędzia, których agent nie widzi ani nie wywołuje (``nexus.tools.UKRYTE_PRZED_AGENTEM``).

        Zostają w rejestrze dla modułów okna i pokazu dla gości, które wołają je wprost.
        """
        nieznane = sorted(nazwy - set(self._tools))
        if nieznane:
            raise ValueError(f"Nieznane narzędzia do ukrycia: {', '.join(nieznane)}")
        self._ukryte = nazwy

    def dla_agenta(self, name: str) -> bool:
        """Czy agent widzi narzędzie i może je wywołać."""
        return name in self._tools and name not in self._ukryte

    def agent_names(self) -> list[str]:
        """Nazwy narzędzi agenta (bez ukrytych)."""
        return sorted(name for name in self._tools if name not in self._ukryte)

    def register(
        self, name: str, description: str, input_model: type[ToolInput]
    ) -> Callable[[ToolHandler], ToolHandler]:
        """Dekorator rejestrujący funkcję jako narzędzie."""

        def decorator(handler: ToolHandler) -> ToolHandler:
            if name in self._tools:
                raise ValueError(f"Narzędzie {name} jest już zarejestrowane.")
            self._tools[name] = Tool(name, description.strip(), input_model, handler)
            return handler

        return decorator

    def get(self, name: str) -> Tool:
        """Narzędzie o podanej nazwie."""
        tool = self._tools.get(name)
        if tool is None:
            raise ToolError(f"Nieznane narzędzie: {name}")
        return tool

    def names(self) -> list[str]:
        """Nazwy narzędzi."""
        return sorted(self._tools)

    def definitions(self, dla_agenta: bool = False) -> list[dict[str, Any]]:
        """Definicje narzędzi posortowane po nazwie; ``dla_agenta`` pomija ukryte."""
        nazwy = self.agent_names() if dla_agenta else sorted(self._tools)
        return [self._tools[name].definition() for name in nazwy]


registry = ToolRegistry()


def image_preview(image: Image.Image, max_side: int = PREVIEW_MAX_SIDE) -> bytes:
    """Podgląd obrazu w formacie JPEG dla modelu."""
    preview = image.copy()
    if preview.mode not in ("RGB", "L"):
        preview = preview.convert("RGB")
    preview.thumbnail((max_side, max_side), Image.Resampling.LANCZOS)
    buffer = io.BytesIO()
    preview.save(buffer, format="JPEG", quality=82, optimize=True)
    return buffer.getvalue()


def truncate_text(text: str, limit: int = MAX_TEXT_RESULT) -> tuple[str, bool]:
    """Skraca długi tekst wyniku; zwraca tekst i informację o skróceniu."""
    if len(text) <= limit:
        return text, False
    return text[:limit], True

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
