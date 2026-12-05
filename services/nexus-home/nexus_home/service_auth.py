# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/nexus_home/service_auth.py
# Responsibility:   Implements service_auth.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Wewnętrzne API między Nexus Home a programem kont (P1 krok 4e): podpis HMAC-SHA256 kluczem usługi.

Klucz leży w pliku ``Settings.internal_key_file`` (ta sama treść w obu programach, co najmniej 32 bajty).
Nagłówek ``X-Nexus-Podpis: <czas unix>.<hmac>`` obejmuje czas, metodę, ścieżkę z zapytaniem i skrót treści;
podpis starszy albo nowszy o ``WINDOW_S`` sekund jest odrzucany. Klucz nie przechodzi przez sieć. Trasy leżą
pod ``/wewnetrzne/…``, której Caddy nie przekazuje na zewnątrz; bez pliku klucza odpowiadają 404.
"""

from __future__ import annotations

import hashlib
import hmac
import time
from collections.abc import Generator
from pathlib import Path
from typing import Any

import httpx
from fastapi import HTTPException, Request, status

SIGNATURE_HEADER = "X-Nexus-Podpis"
WINDOW_S = 300
MIN_KEY_LENGTH = 32
BAD_SIGNATURE = "Nieprawidłowy podpis usługi."


class ServiceError(RuntimeError):
    """Drugi program nie odpowiedział albo odpowiedział błędem."""


def load_key(path: Path | None) -> bytes | None:
    """Klucz z pliku albo ``None``, gdy pliku nie ma lub klucz jest krótszy niż 32 bajty."""
    if path is None:
        return None
    try:
        key = path.read_bytes().strip()
    except OSError:
        return None
    return key if len(key) >= MIN_KEY_LENGTH else None


def sign(key: bytes, method: str, path: str, body: bytes, timestamp: int | None = None) -> str:
    moment = int(time.time()) if timestamp is None else timestamp
    message = f"{moment}\n{method.upper()}\n{path}\n{hashlib.sha256(body).hexdigest()}"
    return f"{moment}.{hmac.new(key, message.encode(), hashlib.sha256).hexdigest()}"


def signature_valid(
    key: bytes, method: str, path: str, body: bytes, header: str, now: float | None = None
) -> bool:
    moment, _, _ = header.partition(".")
    if not moment.isdigit() or abs((time.time() if now is None else now) - int(moment)) > WINDOW_S:
        return False
    return hmac.compare_digest(sign(key, method, path, body, int(moment)), header)


def _request_path(request: Request) -> str:
    path = request.scope.get("raw_path", request.url.path.encode()).decode()
    query = request.scope.get("query_string", b"").decode()
    return f"{path}?{query}" if query else path


async def require_signature(request: Request) -> None:
    """Zależność tras ``/wewnetrzne/…``: 404 bez klucza (API wyłączone), 401 przy złym podpisie."""
    key = load_key(request.app.state.settings.internal_key_file)
    if key is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND)
    body = await request.body()
    if not signature_valid(
        key, request.method, _request_path(request), body, request.headers.get(SIGNATURE_HEADER, "")
    ):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, BAD_SIGNATURE)


class _SignRequest(httpx.Auth):
    requires_request_body = True

    def __init__(self, key: bytes) -> None:
        self._key = key

    def auth_flow(self, request: httpx.Request) -> Generator[httpx.Request, httpx.Response, None]:
        request.headers[SIGNATURE_HEADER] = sign(
            self._key, request.method, request.url.raw_path.decode(), request.content
        )
        yield request


class InternalClient:
    """Klient wewnętrznego API drugiego programu (pętla zwrotna, bez proxy z otoczenia)."""

    def __init__(
        self,
        base_url: str,
        key: bytes,
        transport: httpx.AsyncBaseTransport | None = None,
        timeout_s: float = 10.0,
    ) -> None:
        self._client = httpx.AsyncClient(
            base_url=base_url.rstrip("/"),
            auth=_SignRequest(key),
            transport=transport,
            timeout=timeout_s,
            trust_env=False,
        )

    async def request(
        self,
        method: str,
        path: str,
        *,
        json: Any = None,
        params: dict[str, Any] | None = None,
        headers: dict[str, str] | None = None,
    ) -> httpx.Response:
        try:
            return await self._client.request(method, path, json=json, params=params, headers=headers)
        except httpx.HTTPError as error:
            raise ServiceError(f"{method} {path}: {error.__class__.__name__}") from error

    async def call(
        self, method: str, path: str, *, json: Any = None, params: dict[str, Any] | None = None
    ) -> Any:
        """Treść JSON odpowiedzi 2xx; ``ServiceError`` przy innym kodzie albo błędzie połączenia."""
        response = await self.request(method, path, json=json, params=params)
        if not response.is_success:
            raise ServiceError(f"{method} {path}: HTTP {response.status_code}")
        return response.json()

    async def close(self) -> None:
        await self._client.aclose()


def client_from_settings(
    base_url: str, key_file: Path | None, transport: Any = None
) -> InternalClient | None:
    """Klient, gdy adres i klucz są ustawione; inaczej ``None`` (jeden proces, wspólna baza)."""
    key = load_key(key_file)
    if not base_url or key is None:
        return None
    return InternalClient(base_url, key, transport)

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
