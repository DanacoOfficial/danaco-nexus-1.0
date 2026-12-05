# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/mcp_server.py
# Responsibility:   Implements mcp_server.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Serwer MCP (stdio) udostępniający narzędzia Nexusa sesji Claude Code CLI.

Proces uruchamia CLI na czas jednego zadania (``--mcp-config``). Zadanie
i rozmowę wskazują zmienne ``DANACO_NEXUS_1_RUN_ID`` i ``DANACO_NEXUS_1_CONVERSATION_ID``.
Narzędzia działają w puli wątków; pliki wynikowe trafiają do magazynu,
a postęp – do zdarzeń zadania odczytywanych przez interfejs.
"""

from __future__ import annotations

import asyncio
import base64
import contextvars
import json
import logging
import os
import threading
import uuid
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from typing import Any

import mcp_types as types
from mcp.server.lowlevel import Server
from mcp.server.stdio import stdio_server

from nexus import __version__, slady
from nexus import audit as audyt
from nexus import likeness as wizerunek
from nexus import programs_server as programy_serwera
from nexus.agent.spaces import ZMIENNA_ZAKRESY_KLUCZA
from nexus.api import scopes as zakresy
from nexus.config import get_settings
from nexus.creative.browser import przegladarka
from nexus.db import ADMIN_OWNER, Conversation, Database, RunEvent
from nexus.events import EventBus
from nexus.events_sse import sprawdz_typ_zdarzenia
from nexus.file_service import FileService
from nexus.incognito import ODMOWA_WIEDZY, zapis_do_wiedzy
from nexus.logging_setup import configure_logging, ustaw_kontekst
from nexus.payments import publishing as publikacja
from nexus.pool_connections import ROLA_MCP, parametry_puli
from nexus.storage import create_storage
from nexus.tools import registry
from nexus.tools.base import ToolCancelled, ToolContext, ToolError

logger = logging.getLogger("nexus.mcp")

SERVER_NAME = "nexus"
PROGRESS_MIN_INTERVAL = 0.7
# Claude Code przekazuje identyfikator wywołania narzędzia w ``_meta`` żądania MCP – dzięki
# niemu postęp równoległych wywołań (np. kilku podagentów) trafia do właściwego elementu.
TOOL_USE_ID_META = "claudecode/toolUseId"


def _image_content(data: bytes) -> types.ImageContent:
    mime = "image/png" if data[:8] == b"\x89PNG\r\n\x1a\n" else "image/jpeg"
    return types.ImageContent(data=base64.standard_b64encode(data).decode("ascii"), mime_type=mime)


def _tool_use_id(params: types.CallToolRequestParams) -> str:
    """Identyfikator wywołania w sesji CLI (``_meta`` żądania), gdy klient go przekazuje."""
    meta = params.meta
    if hasattr(meta, "model_dump"):
        meta = meta.model_dump(by_alias=True)
    value = meta.get(TOOL_USE_ID_META) if isinstance(meta, dict) else None
    return value if isinstance(value, str) else ""


def _error(message: str) -> types.CallToolResult:
    return types.CallToolResult(content=[types.TextContent(text=f"Błąd: {message}")], is_error=True)


class ToolServer:
    """Obsługa żądań MCP dla jednego zadania agenta."""

    def __init__(self) -> None:
        self._settings = get_settings()
        self._database = Database(
            self._settings.database_url, **parametry_puli(self._settings, ROLA_MCP)
        )
        self._executor = ThreadPoolExecutor(max_workers=max(2, self._settings.tool_threads))
        self._run_id = uuid.UUID(os.environ["DANACO_NEXUS_1_RUN_ID"])
        self._rodzic = slady.kontekst_z_otoczenia(self._run_id)
        conversation = os.environ.get("DANACO_NEXUS_1_CONVERSATION_ID", "")
        self._conversation_id = uuid.UUID(conversation) if conversation else None
        wlasciciel = os.environ.get("DANACO_NEXUS_1_OWNER_ID", "")
        self._owner_id = uuid.UUID(wlasciciel) if wlasciciel else ADMIN_OWNER
        # Zakresy klucza urządzenia, którym zlecono przebieg; puste — bez ograniczenia narzędzi.
        self._zakresy_klucza = os.environ.get(ZMIENNA_ZAKRESY_KLUCZA, "")
        self._files = FileService(
            self._database, create_storage(self._settings), self._owner_id, self._settings
        )
        self._cancel = threading.Event()
        self._events = EventBus(self._settings.redis_url)
        self._incognito: bool | None = None

    async def incognito(self) -> bool:
        """Czy zadanie pracuje w rozmowie incognito (odczyt raz na proces serwera narzędzi)."""
        if self._incognito is None:
            rozmowa = None
            if self._conversation_id is not None:
                async with self._database.session() as session:
                    rozmowa = await session.get(Conversation, self._conversation_id)
            self._incognito = bool(rozmowa is not None and rozmowa.incognito)
        return self._incognito

    async def emit(self, event_type: str, data: dict[str, Any]) -> None:
        sprawdz_typ_zdarzenia(event_type)
        async with self._database.session() as session:
            session.add(RunEvent(run_id=self._run_id, type=event_type, data=data))
        await self._events.notify(self._run_id)

    @staticmethod
    def instrukcje() -> str:
        """Instrukcja serwera narzędzi: drzewo dziedzin programów i wykaz maszyn, bez wykazu programów.

        Trafia do modelu kanałem instrukcji serwera MCP, nie do instrukcji systemowej; wykaz
        programów dziedziny daje dopiero ``server_programs``, szczegóły maszyny ``srodowisko``
        z operacją ``wykaz``. Powstaje przy starcie procesu, czyli dla każdego zadania od nowa.
        """
        return programy_serwera.wiedza_dla_instrukcji()

    async def list_tools(self, _ctx: Any, _params: Any) -> types.ListToolsResult:
        return types.ListToolsResult(
            tools=[
                types.Tool(
                    name=definition["name"],
                    description=definition["description"],
                    input_schema=definition["input_schema"],
                )
                for definition in registry.definitions(dla_agenta=True)
                if zakresy.narzedzie_dozwolone(definition["name"], self._zakresy_klucza)
            ]
        )

    def _context(self, loop: asyncio.AbstractEventLoop, name: str, tool_use_id: str = "") -> ToolContext:
        last = [0.0]
        base = {"name": name, "tool_use_id": tool_use_id} if tool_use_id else {"name": name}

        def progress(text: str) -> None:
            now = loop.time()
            if now - last[0] >= PROGRESS_MIN_INTERVAL:
                last[0] = now
                asyncio.run_coroutine_threadsafe(
                    self.emit("tool.progress", {**base, "text": text}), loop
                ).result()

        # Pliki z magazynu obiektowego są pobierane do katalogu roboczego narzędzia, który kontekst
        # tworzy dopiero w konstruktorze — stąd odczyt katalogu przy pierwszym użyciu pliku.
        katalog: list[Path] = []

        context = ToolContext(
            self._settings,
            self._run_id,
            resolve_file=lambda file_id: asyncio.run_coroutine_threadsafe(
                self._files.resolve(file_id, katalog[0]), loop
            ).result(),
            cancel=self._cancel,
            progress=progress,
            mark_indexed=lambda file_id: asyncio.run_coroutine_threadsafe(
                self._files.mark_indexed(file_id), loop
            ).result(),
            owner_id=self._owner_id,
            opis_przed_uzyciem=True,
            zdarzenie=lambda typ, dane: asyncio.run_coroutine_threadsafe(
                self.emit(typ, {**base, **dane}), loop
            ).result(),
            zgoda_wizerunku=lambda: asyncio.run_coroutine_threadsafe(
                wizerunek.zgoda_aktualna(self._database, self._owner_id), loop
            ).result(),
            sprawdz_publikacje=lambda adres: asyncio.run_coroutine_threadsafe(
                publikacja.sprawdz_publikacje(self._settings, self._database, self._owner_id, adres), loop
            ).result(),
            audyt=lambda dzialanie, przedmiot, wynik, szczegoly: asyncio.run_coroutine_threadsafe(
                audyt.zapisz(
                    self._database,
                    dzialanie=dzialanie,
                    podmiot_rodzaj="agent",
                    podmiot_id=name,
                    owner_id=self._owner_id,
                    przedmiot=przedmiot,
                    wynik=wynik,
                    run_id=self._run_id,
                    szczegoly=szczegoly,
                ),
                loop,
            ).result(),
        )
        katalog.append(context.work_dir)
        return context

    async def call_tool(self, ctx: Any, params: types.CallToolRequestParams) -> types.CallToolResult:
        with slady.span(
            f"narzedzie {params.name}",
            rodzic=self._rodzic,
            atrybuty={"nexus.run_id": str(self._run_id), "nexus.narzedzie": params.name},
        ) as span:
            wynik = await self._wykonaj_narzedzie(params)
            if wynik.is_error:
                slady.oznacz_blad(span, "narzędzie zakończyło się błędem")
            return wynik

    async def _wykonaj_narzedzie(self, params: types.CallToolRequestParams) -> types.CallToolResult:
        loop = asyncio.get_running_loop()
        try:
            if not registry.dla_agenta(params.name):
                # Ukryte narzędzia zostały dla modułów okna; agent pracuje programami serwera.
                raise ToolError(
                    f"Narzędzie {params.name} nie jest dostępne. Użyj programu serwera przez run_program."
                )
            if not zakresy.narzedzie_dozwolone(params.name, self._zakresy_klucza):
                raise ToolError(
                    f"Narzędzie {params.name} wykracza poza zakres klucza urządzenia, "
                    "którym zlecono to zadanie."
                )
            tool = registry.get(params.name)
            arguments = tool.parse(params.arguments or {})
            if zapis_do_wiedzy(params.name, params.arguments) and await self.incognito():
                raise ToolError(ODMOWA_WIEDZY)
        except ToolError as error:
            return _error(str(error))
        context = self._context(loop, params.name, _tool_use_id(params))
        try:
            kontekst_watku = contextvars.copy_context()
            result = await loop.run_in_executor(
                self._executor, kontekst_watku.run, tool.handler, context, arguments
            )
            limit_plikow = self._settings.narzedzia_max_plikow_wyniku
            if limit_plikow > 0 and len(result.files) > limit_plikow:
                raise ToolError(
                    f"Narzędzie {params.name} zwróciło {len(result.files)} plików, a na jedno wywołanie "
                    f"wolno {limit_plikow}. Zawęź zakres albo podziel pracę na kilka wywołań."
                )
            files = await self._files.store_outputs(self._run_id, self._conversation_id, result.files)
        except ToolCancelled:
            return _error("zadanie anulowane przez użytkownika")
        except ToolError as error:
            return _error(str(error))
        except Exception:  # noqa: BLE001 - błąd narzędzia przekazywany modelowi
            # Treść wyjątku (ścieżki serwera, zapytania SQL, adresy usług) zostaje w dzienniku;
            # model i ekran klienta dostają zdanie i numer, po którym wpis da się znaleźć.
            numer = uuid.uuid4().hex[:8]
            logger.exception("Błąd narzędzia %s (zadanie %s, numer %s)", params.name, self._run_id, numer)
            return _error(
                "narzędzie nie zadziałało z powodu błędu po stronie serwera. Spróbuj innej drogi "
                f"albo powtórz później; numer zdarzenia {numer}."
            )
        finally:
            await loop.run_in_executor(self._executor, context.cleanup)
        payload = {"summary": result.summary, "result": result.data}
        if files:
            payload["output_files"] = [
                {"file_id": f["id"], "name": f["name"], "mime": f["mime"], "size_bytes": f["size"]}
                for f in files
            ]
        content: list[types.ContentBlock] = [
            types.TextContent(text=json.dumps(payload, ensure_ascii=False, default=str))
        ]
        content.extend(_image_content(image) for image in result.images)
        return types.CallToolResult(content=content)

    async def serve(self) -> None:
        server = Server(
            SERVER_NAME,
            version=__version__,
            instructions=self.instrukcje() or None,
            on_list_tools=self.list_tools,
            on_call_tool=self.call_tool,
        )
        try:
            async with stdio_server() as (read_stream, write_stream):
                await server.run(read_stream, write_stream, server.create_initialization_options())
        finally:
            self._cancel.set()
            self._executor.shutdown(wait=False, cancel_futures=True)
            # Okno przeglądarki agenta żyje przez całe zadanie (narzędzia browser_*);
            # bez tego zostałby po nim wiszący proces Chromium.
            przegladarka().zamknij()
            await self._events.close()
            await self._database.close()
            slady.zamknij()


def main() -> None:
    """Punkt wejścia serwera MCP."""
    settings = get_settings()
    # Jeden proces na zadanie agenta: plik dobowy zamiast rotacji, starsze pliki znikają po
    # DANACO_NEXUS_1_LOGS_MCP_DAYS dniach (retencja dzienników — decyzja właściciela).
    configure_logging(
        settings.logi_dir,
        "mcp",
        logging.WARNING,
        console=False,
        rotate=False,
        dni=settings.logi_mcp_dni,
        json_format=settings.dziennik_json,
    )
    # Proces żyje tyle, co zadanie agenta, więc kontekst dziennika jest jeden na cały proces.
    ustaw_kontekst(
        run_id=os.environ["DANACO_NEXUS_1_RUN_ID"],
        conversation_id=os.environ.get("DANACO_NEXUS_1_CONVERSATION_ID"),
    )
    slady.skonfiguruj(settings, "mcp")
    asyncio.run(ToolServer().serve())


if __name__ == "__main__":
    main()

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
