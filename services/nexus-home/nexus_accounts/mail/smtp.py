# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/nexus_accounts/mail/smtp.py
# Responsibility:   Implements smtp.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Konto SMTP poczty systemowej i wysyłka jednej wiadomości.

Plik konta ma format ``poczta-systemowa.json`` Nexusa: jedno konto
``{"login", "password", "smtp_host", "smtp_port", "smtp_security"}`` albo lista
``{"default": …, "accounts": […]}`` (wtedy konto domyślne). Plik jest czytany przy każdej wysyłce:
nowe hasło działa bez restartu usługi, a brak pliku nie zatrzymuje startu Home.

Gdy środowisko ma ``HTTPS_PROXY`` (proxy ruchu wychodzącego ``danaco-api-gateway``, decyzja D18), a serwera
SMTP nie ma w ``NO_PROXY``, połączenie idzie tunelem ``CONNECT`` proxy; TLS i logowanie bez zmian.
"""

from __future__ import annotations

import json
import smtplib
import socket
import ssl
import urllib.request
from dataclasses import dataclass, field
from email.message import EmailMessage
from pathlib import Path
from typing import Any
from urllib.parse import urlsplit

BEZPIECZENSTWO = ("ssl", "starttls")


class BladPoczty(RuntimeError):
    """Wiadomość nie wyszła (konfiguracja, połączenie, odmowa serwera)."""


class BrakKonfiguracji(BladPoczty):
    """Pliku konta nie ma albo nie zawiera loginu i hasła."""


@dataclass(frozen=True, slots=True)
class KontoSmtp:
    login: str
    haslo: str = field(repr=False)
    adres: str
    host: str
    port: int
    bezpieczenstwo: str


def _konto(wpis: Any) -> KontoSmtp:
    if not isinstance(wpis, dict) or not wpis.get("login") or not wpis.get("password"):
        raise BrakKonfiguracji("plik konta poczty nie zawiera loginu i hasła")
    bezpieczenstwo = str(wpis.get("smtp_security") or "ssl").lower()
    if bezpieczenstwo not in BEZPIECZENSTWO:
        raise BrakKonfiguracji("smtp_security musi mieć wartość 'ssl' albo 'starttls'")
    host = str(wpis.get("smtp_host") or wpis.get("imap_host") or "")
    if not host:
        raise BrakKonfiguracji("plik konta poczty nie podaje serwera SMTP (smtp_host)")
    login = str(wpis["login"])
    return KontoSmtp(
        login=login,
        haslo=str(wpis["password"]),
        adres=str(wpis.get("address") or login),
        host=host,
        port=int(wpis.get("smtp_port") or (465 if bezpieczenstwo == "ssl" else 587)),
        bezpieczenstwo=bezpieczenstwo,
    )


def wczytaj_konto(plik: Path) -> KontoSmtp:
    """Konto z pliku; ``BrakKonfiguracji``, gdy pliku nie ma, nie da się go czytać albo jest niepełny."""
    try:
        dane = json.loads(plik.read_text(encoding="utf-8"))
    except FileNotFoundError as blad:
        raise BrakKonfiguracji(f"brak pliku konta poczty {plik}") from blad
    except (OSError, ValueError) as blad:
        raise BrakKonfiguracji(
            f"nie można odczytać pliku konta poczty {plik} ({type(blad).__name__})"
        ) from blad
    if isinstance(dane, dict) and isinstance(dane.get("accounts"), list):
        konta = [_konto(wpis) for wpis in dane["accounts"]]
        if not konta:
            raise BrakKonfiguracji("plik konta poczty ma pustą listę kont")
        domyslne = str(dane.get("default") or "").lower()
        return next(
            (konto for konto in konta if domyslne in (konto.adres.lower(), konto.login.lower())), konta[0]
        )
    return _konto(dane)


def proxy_for_host(host: str) -> tuple[str, int] | None:
    """Adres proxy HTTP ze zmiennej ``HTTPS_PROXY`` albo ``None`` (brak zmiennej, host w ``NO_PROXY``)."""
    proxies = urllib.request.getproxies_environment()
    adres = proxies.get("https")
    if not adres or urllib.request.proxy_bypass_environment(host, proxies):
        return None
    czesci = urlsplit(adres if "://" in adres else f"http://{adres}")
    if czesci.scheme != "http" or not czesci.hostname:
        raise BrakKonfiguracji("HTTPS_PROXY musi mieć postać http://host:port")
    return czesci.hostname, czesci.port or 80


def open_tunnel(proxy: tuple[str, int], host: str, port: int, czas_s: float) -> socket.socket:
    """Gniazdo połączone z ``host:port`` przez tunel ``CONNECT`` proxy; odmowa proxy → ``OSError``."""
    gniazdo = socket.create_connection(proxy, czas_s)
    try:
        gniazdo.sendall(f"CONNECT {host}:{port} HTTP/1.1\r\nHost: {host}:{port}\r\n\r\n".encode("ascii"))
        naglowek = b""
        while not naglowek.endswith(b"\r\n\r\n"):
            bajt = gniazdo.recv(1)
            if not bajt or len(naglowek) > 8192:
                raise OSError("proxy nie odpowiedziało poprawnie na CONNECT")
            naglowek += bajt
        status = naglowek.split(b"\r\n", 1)[0].decode("latin-1")
        if status.split(" ")[1:2] != ["200"]:
            raise OSError(f"proxy odmówiło tunelu CONNECT ({status})")
    except BaseException:
        gniazdo.close()
        raise
    return gniazdo


class _SmtpViaProxy(smtplib.SMTP):
    def __init__(self, proxy: tuple[str, int], *args: Any, **kwargs: Any) -> None:
        self._proxy = proxy
        super().__init__(*args, **kwargs)

    def _get_socket(self, host: str, port: int, timeout: float) -> socket.socket:
        return open_tunnel(self._proxy, host, port, timeout)


class _SmtpSslViaProxy(smtplib.SMTP_SSL):
    def __init__(self, proxy: tuple[str, int], *args: Any, **kwargs: Any) -> None:
        self._proxy = proxy
        super().__init__(*args, **kwargs)

    def _get_socket(self, host: str, port: int, timeout: float) -> socket.socket:
        gniazdo = open_tunnel(self._proxy, host, port, timeout)
        return self.context.wrap_socket(gniazdo, server_hostname=self._host)


def _polacz(konto: KontoSmtp, czas_s: float, kontekst: ssl.SSLContext) -> smtplib.SMTP:
    proxy = proxy_for_host(konto.host)
    if konto.bezpieczenstwo == "ssl":
        if proxy:
            return _SmtpSslViaProxy(proxy, konto.host, konto.port, timeout=czas_s, context=kontekst)
        return smtplib.SMTP_SSL(konto.host, konto.port, timeout=czas_s, context=kontekst)
    if proxy:
        polaczenie: smtplib.SMTP = _SmtpViaProxy(proxy, konto.host, konto.port, timeout=czas_s)
    else:
        polaczenie = smtplib.SMTP(konto.host, konto.port, timeout=czas_s)
    try:
        polaczenie.starttls(context=kontekst)
    except BaseException:
        polaczenie.close()
        raise
    return polaczenie


def wyslij(
    konto: KontoSmtp,
    wiadomosc: EmailMessage,
    czas_s: float,
    kontekst: ssl.SSLContext | None = None,
) -> None:
    """Wysyła wiadomość przez SMTP z TLS (certyfikat sprawdzany) i logowaniem; błąd → ``BladPoczty``.

    Kopertę wyznacza adres konta: serwer poczty podpisuje DKIM i sprawdza SPF dla domeny konta.
    """
    kontekst = kontekst or ssl.create_default_context()
    try:
        with _polacz(konto, czas_s, kontekst) as polaczenie:
            polaczenie.login(konto.login, konto.haslo)
            polaczenie.send_message(wiadomosc, from_addr=konto.adres)
    except smtplib.SMTPAuthenticationError as blad:
        raise BladPoczty("serwer SMTP odrzucił login lub hasło") from blad
    except smtplib.SMTPRecipientsRefused as blad:
        raise BladPoczty("serwer SMTP odrzucił odbiorcę") from blad
    except (smtplib.SMTPException, OSError) as blad:
        raise BladPoczty(f"wysłanie nie powiodło się ({type(blad).__name__}: {blad})") from blad


def sprawdz_logowanie(konto: KontoSmtp, czas_s: float, kontekst: ssl.SSLContext | None = None) -> None:
    """Łączy się i loguje bez wysyłki (``nexus-home-cli poczta kontrola``); błąd → ``BladPoczty``."""
    kontekst = kontekst or ssl.create_default_context()
    try:
        with _polacz(konto, czas_s, kontekst) as polaczenie:
            polaczenie.login(konto.login, konto.haslo)
    except smtplib.SMTPAuthenticationError as blad:
        raise BladPoczty("serwer SMTP odrzucił login lub hasło") from blad
    except (smtplib.SMTPException, OSError) as blad:
        raise BladPoczty(f"brak połączenia z serwerem SMTP ({type(blad).__name__}: {blad})") from blad

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
