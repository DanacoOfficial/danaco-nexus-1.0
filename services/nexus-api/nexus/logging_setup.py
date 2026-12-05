# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/logging_setup.py
# Responsibility:   Implements logging_setup.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Dziennik zdarzeń: konsola (journald) i plik, wpisy JSON bez pełnych adresów e-mail i tokenów."""

from __future__ import annotations

import contextvars
import json
import logging
import re
import time
import traceback
from collections.abc import Iterator, Mapping
from contextlib import contextmanager
from datetime import UTC, date, datetime
from logging.handlers import RotatingFileHandler
from pathlib import Path
from types import MappingProxyType

LOG_FORMAT = "%(asctime)s | %(levelname)-8s | %(name)s | %(message)s"
NOISY_LOGGERS = ("httpx", "httpcore", "urllib3", "PIL", "multipart", "qdrant_client")
LOGGERY_SERWERA = ("uvicorn", "uvicorn.error", "uvicorn.access")
POLA_KONTEKSTU = ("run_id", "conversation_id", "device_id", "request_id")
_kontekst: contextvars.ContextVar[Mapping[str, str]] = contextvars.ContextVar(
    "kontekst_dziennika", default=MappingProxyType({})
)

#: Domena kończy się literami (``pakiet@1.2.3`` nie jest adresem), a część lokalna nie ma znaków
#: adresu URL, więc ``?email=jan@firma.pl`` zachowuje nazwę parametru.
ADRES_EMAIL = re.compile(r"\w[\w.+'-]*@(?:[\w-]+\.)+(?:[^\W\d_]{2,}|xn--[\w-]+)\b")
_TOKEN_W_ADRESIE = re.compile(r"([?&](?:code|id_token_hint|refresh_token|access_token|token)=)[^&\s]*")


def maskuj_adres(adres: str) -> str:
    """``jan.kowalski@firma.pl`` → ``j***@firma.pl``; tekst bez części lokalnej albo domeny → ``***``."""
    lokalna, malpa, domena = (adres or "").strip().rpartition("@")
    if not malpa or not lokalna or not domena:
        return "***"
    return f"{lokalna[0]}***@{domena}"


def bez_adresow(tekst: object) -> str:
    return ADRES_EMAIL.sub(lambda trafienie: maskuj_adres(trafienie.group(0)), str(tekst))


def maskuj_tokeny(tekst: str) -> str:
    return _TOKEN_W_ADRESIE.sub(r"\1***", tekst)


def slad_bez_adresow(blad: BaseException) -> str:
    """Ślad wyjątku z zamaskowanymi adresami — zamiast ``logger.exception``."""
    return bez_adresow("".join(traceback.format_exception(blad)).rstrip())


class FormatBezAdresow(logging.Formatter):
    """Format tekstowy: adresy e-mail i poświadczenia w adresach (jak w formacie JSON) są maskowane."""

    def format(self, record: logging.LogRecord) -> str:
        return maskuj_tokeny(bez_adresow(super().format(record)))


def ustaw_kontekst(**pola: object) -> contextvars.Token[Mapping[str, str]]:
    """Dopisuje pola z ``POLA_KONTEKSTU`` do kontekstu zadania (wątki puli: ``copy_context().run``)."""
    nieznane = set(pola) - set(POLA_KONTEKSTU)
    if nieznane:
        raise ValueError(f"Nieznane pola kontekstu dziennika: {', '.join(sorted(nieznane))}")
    dodane = {nazwa: str(wartosc) for nazwa, wartosc in pola.items() if wartosc}
    return _kontekst.set(MappingProxyType({**_kontekst.get(), **dodane}))


def cofnij_kontekst(token: contextvars.Token[Mapping[str, str]]) -> None:
    _kontekst.reset(token)


@contextmanager
def kontekst_dziennika(**pola: object) -> Iterator[None]:
    token = ustaw_kontekst(**pola)
    try:
        yield
    finally:
        cofnij_kontekst(token)


def biezacy_kontekst() -> Mapping[str, str]:
    return _kontekst.get()


class FormatJson(logging.Formatter):
    """Wiersz JSON: czas, poziom, proces, modul, komunikat, pola kontekstu i ``trace_id``."""

    def __init__(self, proces: str) -> None:
        super().__init__()
        self._proces = proces

    def format(self, record: logging.LogRecord) -> str:
        from nexus import slady

        wpis: dict[str, object] = {
            "czas": datetime.fromtimestamp(record.created, UTC).isoformat(timespec="milliseconds"),
            "poziom": record.levelname.lower(),
            "proces": self._proces,
            "modul": record.name,
            "komunikat": maskuj_tokeny(bez_adresow(record.getMessage())),
        }
        kontekst = _kontekst.get()
        for pole in POLA_KONTEKSTU:
            wpis[pole] = kontekst.get(pole)
        if (trace_id := slady.identyfikator_sladu()) is not None:
            wpis["trace_id"] = trace_id
        if record.exc_info:
            wpis["wyjatek"] = maskuj_tokeny(bez_adresow(self.formatException(record.exc_info)))
        if record.stack_info:
            wpis["stos"] = maskuj_tokeny(bez_adresow(self.formatStack(record.stack_info)))
        return json.dumps(wpis, ensure_ascii=False)


def plik_dobowy(directory: Path, name: str, dni: int) -> Path:
    """Plik bieżącej doby ``<name>-RRRR-MM-DD.log``; starsze niż ``dni`` dni znikają.

    Serwer MCP działa w wielu procesach naraz, więc nie może rotować wspólnego pliku.
    """
    granica = time.time() - dni * 86_400
    for stary in directory.glob(f"{name}-*.log"):
        try:
            if stary.stat().st_mtime < granica:
                stary.unlink(missing_ok=True)
        except OSError:
            continue
    return directory / f"{name}-{date.today().isoformat()}.log"


def configure_logging(
    directory: Path,
    name: str,
    level: int = logging.INFO,
    console: bool = True,
    rotate: bool = True,
    dni: int = 0,
    json_format: bool = True,
) -> None:
    """Kieruje logi na standardowe wyjście błędów i do pliku; ``rotate=False`` dopisuje (serwer MCP)."""
    directory.mkdir(parents=True, exist_ok=True)
    formatter: logging.Formatter = FormatJson(name) if json_format else FormatBezAdresow(LOG_FORMAT)
    for nazwa in LOGGERY_SERWERA:
        serwer = logging.getLogger(nazwa)
        serwer.handlers.clear()
        serwer.propagate = True
    root = logging.getLogger()
    root.handlers.clear()
    if console:
        stream = logging.StreamHandler()
        stream.setFormatter(formatter)
        root.addHandler(stream)
    file_handler: logging.Handler = (
        RotatingFileHandler(
            directory / f"{name}.log", maxBytes=10 * 1024 * 1024, backupCount=5, encoding="utf-8"
        )
        if rotate
        else logging.FileHandler(
            plik_dobowy(directory, name, dni) if dni > 0 else directory / f"{name}.log", encoding="utf-8"
        )
    )
    file_handler.setFormatter(formatter)
    root.addHandler(file_handler)
    root.setLevel(level)
    for noisy in NOISY_LOGGERS:
        logging.getLogger(noisy).setLevel(logging.WARNING)


class FiltrTokenowWAdresach(logging.Filter):
    """Maskuje poświadczenia w adresach dziennika dostępu serwera (``uvicorn.access``)."""

    def filter(self, record: logging.LogRecord) -> bool:
        if isinstance(record.args, tuple):
            record.args = tuple(
                maskuj_tokeny(wartosc) if isinstance(wartosc, str) else wartosc for wartosc in record.args
            )
        return True


def maskuj_tokeny_w_dzienniku_dostepu() -> None:
    dziennik = logging.getLogger("uvicorn.access")
    if not any(isinstance(filtr, FiltrTokenowWAdresach) for filtr in dziennik.filters):
        dziennik.addFilter(FiltrTokenowWAdresach())

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
