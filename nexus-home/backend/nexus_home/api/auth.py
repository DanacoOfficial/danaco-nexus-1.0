"""Wspólne mechanizmy uwierzytelniania: Argon2, skróty tokenów, ochrona CSRF i limity prób."""

from __future__ import annotations

import hashlib
import ipaddress
import secrets
import time
from collections import deque
from collections.abc import Callable

from argon2 import PasswordHasher
from fastapi import Request

CSRF_HEADER = "x-nexus-request"
SAFE_METHODS = frozenset({"GET", "HEAD", "OPTIONS"})

hasher = PasswordHasher()
# Skrót dla loginu bez konta: czas odpowiedzi nie zdradza, czy adres jest zarejestrowany.
HASLO_ZASTEPCZE = hasher.hash(secrets.token_urlsafe(32))
ZA_DUZO_PROB = "Zbyt wiele nieudanych prób logowania. Spróbuj za 15 minut."


def token_hash(token: str) -> str:
    """Skrót tokenu sesji przechowywany w bazie."""
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


class LoginThrottle:
    """Limit nieudanych prób w oknie czasu dla klucza (adres IP albo login)."""

    def __init__(
        self, attempts: int, window_seconds: int = 900, zegar: Callable[[], float] = time.monotonic
    ) -> None:
        self._attempts = attempts
        self._window = window_seconds
        self._zegar = zegar
        self._failures: dict[str, deque[float]] = {}
        self._przeglad_po = zegar() + window_seconds

    def __len__(self) -> int:
        return len(self._failures)

    def _recent(self, key: str) -> deque[float] | None:
        entries = self._failures.get(key)
        if entries is None:
            return None
        cutoff = self._zegar() - self._window
        while entries and entries[0] < cutoff:
            entries.popleft()
        if not entries:
            del self._failures[key]
            return None
        return entries

    def _przejrzyj(self) -> None:
        teraz = self._zegar()
        if teraz < self._przeglad_po:
            return
        self._przeglad_po = teraz + self._window
        for key in list(self._failures):
            self._recent(key)

    def blocked(self, key: str) -> bool:
        entries = self._recent(key)
        return entries is not None and len(entries) >= self._attempts

    def failure(self, key: str) -> None:
        self._przejrzyj()
        entries = self._recent(key)
        if entries is None:
            entries = self._failures[key] = deque(maxlen=max(1, self._attempts))
        entries.append(self._zegar())

    def success(self, key: str) -> None:
        self._failures.pop(key, None)


# Odwrotne proxy (Caddy) stoi na tej samej maszynie, więc tylko z pętli zwrotnej nagłówek
# ``X-Forwarded-For`` może pochodzić od proxy.
SIECI_PROXY = tuple(ipaddress.ip_network(zapis) for zapis in ("127.0.0.0/8", "::1/128"))


def _proxy_zaufane(adres: str) -> bool:
    try:
        return any(ipaddress.ip_address(adres) in siec for siec in SIECI_PROXY)
    except ValueError:
        return False


def client_ip(request: Request) -> str:
    """Adres klienta odporny na podszycie nagłówkiem ``X-Forwarded-For``.

    Nagłówek liczy się wyłącznie w żądaniu z pętli zwrotnej i brany jest jego ostatni wpis –
    ten dopisuje proxy z adresu, który samo zobaczyło; wcześniejsze przysyła klient.
    """
    peer = request.client.host if request.client else ""
    if not _proxy_zaufane(peer):
        return peer or "?"
    wpisy = [wpis.strip() for wpis in request.headers.get("x-forwarded-for", "").split(",") if wpis.strip()]
    return wpisy[-1][:64] if wpisy else peer


def grupa_adresu(ip: str) -> str:
    """Adres licznika prób: IPv4 cały, IPv6 — sieć /64 (operator daje łączu całą sieć /64)."""
    try:
        adres = ipaddress.ip_address(ip)
    except ValueError:
        return ip
    if isinstance(adres, ipaddress.IPv6Address) and adres.ipv4_mapped is not None:
        return str(adres.ipv4_mapped)
    if isinstance(adres, ipaddress.IPv6Address):
        return str(ipaddress.IPv6Network(f"{adres}/64", strict=False))
    return str(adres)


def klucz_konta(login: str) -> str:
    """Klucz licznika prób dla loginu; liczy się każdy login, więc blokada nie zdradza, czy konto jest."""
    return login.strip().lower()[:320]
