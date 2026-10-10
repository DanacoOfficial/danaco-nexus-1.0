"""Wiersz polecenia programu Claude z miejsca Code CLI (``danaco-code-cli polecenie <projekt>/<miejsce>``).

Program, argumenty, zmienne środowiska i limit czasu pomocniczych funkcji modelu (szybkie pytanie
z rozszerzenia, tłumacz, kontrola kont) pochodzą z konfiguracji złożonej miejsca w ``danaco-config``:
instrukcja systemowa, model, narzędzia i ustawienia nie mają kopii w kodzie. Aplikacja dokłada tylko to,
co zależy od żądania: treść pytania, schemat wyniku, token konta i katalog konfiguracji Claude Code.
Gdy polecenia miejsca nie da się pobrać, funkcja nie startuje — nie ma drugiej, zapasowej konfiguracji.
"""

from __future__ import annotations

import json
import logging
import os
import re
import subprocess
import uuid
from collections.abc import Callable
from dataclasses import dataclass
from pathlib import Path
from typing import Any

from nexus.agent import konta
from nexus.config import Settings
from nexus.db import ADMIN_OWNER

logger = logging.getLogger(__name__)

CZAS_POLECENIA_S = 20
MAKS_POWODU = 300
ZMIENNA_KATALOGU_KONFIGURACJI = "CLAUDE_CONFIG_DIR"
#: Instrukcję i sesję zapewnia miejsce; argument o tej nazwie w poleceniu oznaczałby drugie źródło.
ARGUMENTY_PROGRAMU = ("--system-prompt", "--append-system-prompt", "--session-id", "--resume", "--continue")
#: Składanie ustawia ``RuntimeMaxSec`` jako limit czasu z miejsca plus ten zapas na zakończenie procesu.
ZAPAS_JEDNOSTKI_S = 30
WZOR_MIEJSCA = re.compile(r"^[a-z0-9][a-z0-9-]{0,62}/[a-z0-9][a-z0-9-]{0,62}$")
#: Wartość właściwości bywa listą ze spacjami (CapabilityBoundingSet=~CAP_A CAP_B), ale to jeden wiersz.
WZOR_WLASCIWOSCI = re.compile(r"^[A-Z][A-Za-z]{1,63}=[^\n]*$")
#: Klucz API i przełączniki innego dostawcy: subskrypcja Claude idzie wyłącznie tokenem konta.
ZMIENNE_BEZ_KLUCZA_API = (
    "ANTHROPIC_API_KEY",
    "ANTHROPIC_AUTH_TOKEN",
    "CLAUDE_CODE_USE_BEDROCK",
    "CLAUDE_CODE_USE_VERTEX",
)

Uruchomienie = Callable[..., "subprocess.CompletedProcess[bytes]"]


class BladMiejsca(RuntimeError):
    """Konfiguracja miejsca niedostępna lub niepoprawna; treść jest dla dziennika, nie dla użytkownika."""


@dataclass(frozen=True)
class PolecenieMiejsca:
    miejsce: str
    program: str
    argumenty: tuple[str, ...]
    zmienne: tuple[tuple[str, str], ...]
    jednostka: tuple[str, ...]

    @property
    def model(self) -> str:
        """Model z argumentów miejsca (pusty, gdy miejsce go nie podaje)."""
        if "--model" in self.argumenty:
            indeks = self.argumenty.index("--model") + 1
            return self.argumenty[indeks] if indeks < len(self.argumenty) else ""
        return ""

    @property
    def limit_czasu_s(self) -> int | None:
        """Limit wywołania: ``RuntimeMaxSec`` bez zapasu składania; ``None``, gdy miejsce go nie ustawia."""
        for wpis in self.jednostka:
            klucz, _, wartosc = wpis.partition("=")
            if klucz == "RuntimeMaxSec" and wartosc.isdigit():
                return max(int(wartosc) - ZAPAS_JEDNOSTKI_S, 1)
        return None

    def wiersz(self, *dodatkowe: str) -> list[str]:
        """Program z argumentami miejsca i argumentami żądania."""
        return [self.program, *self.argumenty, *dodatkowe]


def _blad_danych(miejsce: str, opis: str) -> BladMiejsca:
    return BladMiejsca(f"polecenie miejsca {miejsce} jest niepoprawne: {opis}")


def z_danych(dane: Any, miejsce: str) -> PolecenieMiejsca:
    """Sprawdza wynik ``danaco-code-cli polecenie`` i zwraca go jako ``PolecenieMiejsca``."""
    if not isinstance(dane, dict):
        raise _blad_danych(miejsce, "wynik nie jest obiektem JSON")
    program, argumenty, zmienne, jednostka = (
        dane.get(k) for k in ("program", "argumenty", "zmienne", "jednostka")
    )
    if not isinstance(program, str) or not os.path.isabs(program):
        raise _blad_danych(miejsce, "brak bezwzględnej ścieżki programu")
    if not isinstance(argumenty, list) or not all(isinstance(a, str) for a in argumenty):
        raise _blad_danych(miejsce, "argumenty nie są listą tekstów")
    if not isinstance(zmienne, dict) or not all(
        isinstance(k, str) and isinstance(v, str) for k, v in zmienne.items()
    ):
        raise _blad_danych(miejsce, "zmienne nie są słownikiem tekstów")
    if not isinstance(jednostka, list) or not all(
        isinstance(w, str) and WZOR_WLASCIWOSCI.match(w) for w in jednostka
    ):
        raise _blad_danych(miejsce, "właściwości jednostki nie mają postaci Nazwa=wartość")
    sporne = sorted(set(argumenty) & set(ARGUMENTY_PROGRAMU))
    if sporne:
        raise _blad_danych(miejsce, f"argumenty {', '.join(sporne)} nie mogą być w poleceniu miejsca")
    nieustawione = sorted(
        k for k, v in zmienne.items() if v.startswith("<") and k != ZMIENNA_KATALOGU_KONFIGURACJI
    )
    if nieustawione:
        raise _blad_danych(
            miejsce, f"zmienne bez wartości, których aplikacja nie ustawia: {', '.join(nieustawione)}"
        )
    if not os.access(program, os.X_OK):
        raise BladMiejsca(
            f"program Claude Code miejsca {miejsce} ({program}) nie istnieje albo nie jest wykonywalny"
        )
    return PolecenieMiejsca(
        miejsce, program, tuple(argumenty), tuple(sorted(zmienne.items())), tuple(jednostka)
    )


def _powod(tekst: str) -> str:
    wiersze = [w.strip() for w in tekst.splitlines() if w.strip()]
    return (wiersze[-1] if wiersze else "brak opisu błędu")[:MAKS_POWODU]


def wczytaj(code_cli: str, miejsce: str, uruchom: Uruchomienie = subprocess.run) -> PolecenieMiejsca:
    """Pobiera wiersz polecenia miejsca; każdy problem kończy się ``BladMiejsca`` z opisem dla dziennika."""
    if not WZOR_MIEJSCA.match(miejsce):
        raise _blad_danych(miejsce, "nazwa miejsca nie ma postaci projekt/miejsce")
    try:
        wynik = uruchom(
            [code_cli, "polecenie", miejsce],
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            stdin=subprocess.DEVNULL,
            timeout=CZAS_POLECENIA_S,
            env={"PATH": os.environ.get("PATH", "/usr/bin:/bin"), "LC_ALL": "C.UTF-8"},
            check=False,
        )
    except FileNotFoundError as blad:
        raise BladMiejsca(f"brak polecenia {code_cli}") from blad
    except subprocess.TimeoutExpired as blad:
        raise BladMiejsca(f"{code_cli} polecenie {miejsce}: przekroczony czas {CZAS_POLECENIA_S} s") from blad
    except OSError as blad:
        raise BladMiejsca(f"{code_cli} polecenie {miejsce}: {blad.strerror}") from blad
    if wynik.returncode != 0:
        powod = _powod(wynik.stderr.decode("utf-8", errors="replace"))
        raise BladMiejsca(f"{code_cli} polecenie {miejsce}: kod {wynik.returncode}: {powod}")
    try:
        dane = json.loads(wynik.stdout)
    except ValueError as blad:
        raise _blad_danych(miejsce, "wynik nie jest poprawnym JSON") from blad
    return z_danych(dane, miejsce)


def polecenie_funkcji(settings: Settings, miejsce: str) -> PolecenieMiejsca:
    """Polecenie miejsca funkcji; przyczynę niedostępności zapisuje w dzienniku i zgłasza wyjątek."""
    try:
        return wczytaj(settings.code_cli, miejsce)
    except BladMiejsca as blad:
        logger.warning("Konfiguracja Code CLI miejsca %s niedostępna: %s", miejsce, blad)
        raise


def srodowisko(
    settings: Settings,
    polecenie: PolecenieMiejsca,
    katalog: Path,
    konto: konta.Konto | None = None,
    wlasciciel: uuid.UUID = ADMIN_OWNER,
) -> dict[str, str]:
    """Środowisko procesu: zmienne miejsca, katalog konfiguracji konta Nexusa i token OAuth konta Claude.

    Bez ``konto`` token daje konto wybrane teraz (pierwsze bez przerwy po limicie), tak jak w pozostałych
    wywołaniach programu Claude. Klucz API nigdy nie trafia do procesu.
    """
    from nexus.agent.runner import katalog_konfiguracji_konta

    profil = settings.claude_profile_dir
    env = {k: v for k, v in os.environ.items() if k not in ZMIENNE_BEZ_KLUCZA_API}
    env.update(polecenie.zmienne)
    env[ZMIENNA_KATALOGU_KONFIGURACJI] = str(katalog_konfiguracji_konta(profil, wlasciciel))
    env["HOME"] = str(profil.parent)
    env["TMPDIR"] = str(katalog)
    wybrane = konto if konto is not None else konta.wybierz(profil)
    if wybrane is not None:
        env["CLAUDE_CODE_OAUTH_TOKEN"] = wybrane.token
    return env
