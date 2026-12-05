# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/mail.py
# Responsibility:   Implements mail.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Poczta e-mail: IMAP (odczyt, wyszukiwanie, szkice) i SMTP (wysyłanie).

Poświadczenia leżą w pliku ``poczta_config_file`` (JSON zapisywany przez
``deploy/zapisz-poczte.sh``, prawa 600): lista kont ``{"default": id, "accounts": [...]}``
albo – w starszym formacie – jedno konto. Każde konto może mieć podpis HTML
(``signature_html``) dołączany do wysyłanych wiadomości. Operacje są synchroniczne (imaplib,
smtplib) – API wywołuje je w wątku (``asyncio.to_thread``), narzędzia agenta
działają w wątku puli. Połączenia wyłącznie szyfrowane (TLS / STARTTLS),
z weryfikacją certyfikatu, i wyłącznie z serwerami o adresach publicznych na portach poczty
(``sprawdz_serwer``). SMTP na portach 465 i 587 idzie tunelem ``CONNECT`` proxy ruchu wychodzącego bramy
(``HTTPS_PROXY``, decyzja D18), gdy serwer nie jest w ``NO_PROXY``; IMAP i port 25 łączą się bezpośrednio
(proxy przepuszcza tylko porty grupy ``smtp``).

Sprawdzenie konfiguracji: ``python -m nexus.mail sprawdz``.
"""

from __future__ import annotations

import base64
import email
import html as html_lib
import imaplib
import ipaddress
import json
import os
import re
import smtplib
import socket
import ssl
import sys
import time
import urllib.parse
import urllib.request
import uuid
from dataclasses import dataclass, field
from datetime import date, datetime
from email.headerregistry import Address
from email.message import EmailMessage, Message
from email.parser import BytesHeaderParser
from email.policy import default as default_policy
from email.utils import format_datetime, formataddr, getaddresses, make_msgid, parsedate_to_datetime
from html.parser import HTMLParser
from pathlib import Path
from typing import Any

from nexus.config import Settings
from nexus.db import ADMIN_OWNER

MAX_LIST = 200
#: Ile najnowszych trafień sprawdzamy po stronie klienta, gdy nadawcy nie da się przekazać serwerowi.
MAX_FILTR_NADAWCY = 1000
MAX_TEXT = 200_000
MAX_HTML = 1_500_000
HEADER_FIELDS = "FROM TO CC SUBJECT DATE MESSAGE-ID CONTENT-TYPE"
SPECIAL_USE = ("\\Drafts", "\\Sent", "\\Trash", "\\Junk", "\\Archive", "\\Flagged", "\\All")
FALLBACK_NAMES = {
    "\\Drafts": ("drafts", "szkice", "draft", "robocze", "kopie robocze"),
    "\\Sent": ("sent", "wysłane", "sent items", "sent messages", "elementy wysłane"),
    "\\Trash": ("trash", "kosz", "deleted items", "deleted messages"),
    "\\Junk": ("junk", "spam", "junk e-mail"),
}
FOLDER_NAMES_PL = {
    "INBOX": "Odebrane",
    "\\Drafts": "Szkice",
    "\\Sent": "Wysłane",
    "\\Trash": "Kosz",
    "\\Junk": "Spam",
    "\\Archive": "Archiwum",
}
LIST_LINE = re.compile(rb'^\((?P<flags>[^)]*)\)\s+(?P<delim>"(?:[^"\\]|\\.)*"|NIL)\s+(?P<name>.+)$')
#: Porty, z którymi Nexus łączy się w imieniu użytkownika: IMAP (993, 143) i SMTP (465, 587, 25).
PORTY_POCZTY = (993, 143, 465, 587, 25)
IMAP_STARTTLS = 143


#: ``MailConfig.zrodlo`` skrzynki w domenie Nexusa — nie odłącza się jej jak konta dodanego ręcznie.
ZRODLO_NEXUS = "nexus"


class MailError(Exception):
    """Błąd poczty opisany dla użytkownika."""


class MailNotConfigured(MailError):
    """Brak pliku z poświadczeniami poczty."""


class UnknownAccount(MailError):
    """Nie ma konta o podanym adresie."""


@dataclass(slots=True)
class MailConfig:
    """Konto pocztowe."""

    login: str
    password: str = field(repr=False)
    address: str
    name: str = ""
    imap_host: str = "mail.danaco-group.pl"
    imap_port: int = 993
    smtp_host: str = "mail.danaco-group.pl"
    smtp_port: int = 465
    smtp_security: str = "ssl"
    id: str = ""
    label: str = ""
    signature_html: str = field(default="", repr=False)
    # Skąd pochodzi konto: puste — dodane ręcznie w module Poczta, ``ZRODLO_NEXUS`` — skrzynka
    # w domenie Nexusa z poświadczeniami wygenerowanymi przez serwer (``nexus.mailboxes``).
    zrodlo: str = ""

    @property
    def sender(self) -> str:
        """Nadawca w nagłówku From."""
        return formataddr((self.name, self.address)) if self.name else self.address


def config_path(settings: Settings, owner: uuid.UUID | None = None) -> Path:
    """Plik kont pocztowych danego konta użytkownika.

    Skrzynka należy do konta, nie do serwera: gdyby plik był jeden, każdy zalogowany
    czytałby cudzą pocztę. Konto administratora zostaje przy pliku sprzed podziału,
    żeby nie stracić ustawień; pozostałe mają ``<konto>.json`` w katalogu kont pocztowych
    (``Settings.poczta_konta_dir``, domyślnie ``poczta/`` obok pliku administratora).
    """
    path = Path(settings.poczta_config_file)
    if not path.is_absolute():
        path = settings.data_dir / path
    if owner is None or owner == ADMIN_OWNER:
        return path
    return settings.poczta_konta_dir / f"{owner}.json"


SETUP_HINT = "Poczta nie jest jeszcze podłączona. Dodaj konto w module Poczta → Ustawienia."


def _account(raw: Any) -> MailConfig:
    """Konto z wpisu pliku konfiguracji."""
    if not isinstance(raw, dict) or not raw.get("login") or not raw.get("password"):
        raise MailNotConfigured("Plik konfiguracji poczty nie zawiera loginu i hasła.")
    security = str(raw.get("smtp_security") or "ssl").lower()
    if security not in ("ssl", "starttls"):
        raise MailNotConfigured("smtp_security musi mieć wartość 'ssl' albo 'starttls'.")
    login = str(raw["login"])
    address = str(raw.get("address") or login)
    return MailConfig(
        login=login,
        password=str(raw["password"]),
        address=address,
        name=str(raw.get("name") or ""),
        imap_host=str(raw.get("imap_host") or "mail.danaco-group.pl"),
        imap_port=int(raw.get("imap_port") or 993),
        smtp_host=str(raw.get("smtp_host") or raw.get("imap_host") or "mail.danaco-group.pl"),
        smtp_port=int(raw.get("smtp_port") or (465 if security == "ssl" else 587)),
        smtp_security=security,
        id=str(raw.get("id") or address).lower(),
        label=str(raw.get("label") or address),
        signature_html=str(raw.get("signature_html") or ""),
        zrodlo=str(raw.get("zrodlo") or ""),
    )


def load_accounts(
    settings: Settings, owner: uuid.UUID | None = None, path: Path | None = None
) -> list[MailConfig]:
    """Wszystkie konta z pliku (pierwsze – domyślne); brak lub błąd pliku: ``MailNotConfigured``.

    ``path`` wskazuje plik spoza skrzynek kont użytkowników — tak czyta się konto systemowe
    poczty portalu (``nexus.portal.mail_portal``), którego moduł Poczta nie pokazuje.
    """
    path = path or config_path(settings, owner)
    try:
        raw = json.loads(path.read_text(encoding="utf-8"))
    except FileNotFoundError as error:
        raise MailNotConfigured(SETUP_HINT) from error
    except (OSError, ValueError) as error:
        raise MailNotConfigured(f"Nie można odczytać konfiguracji poczty: {error}") from error
    if isinstance(raw, dict) and isinstance(raw.get("accounts"), list):
        accounts = [_account(entry) for entry in raw["accounts"]]
        if not accounts:
            raise MailNotConfigured(SETUP_HINT)
        default = str(raw.get("default") or "").lower()
        accounts.sort(key=lambda account: account.id != default)
        return accounts
    return [_account(raw)]


def find_account(accounts: list[MailConfig], account: str | None) -> MailConfig:
    """Konto o identyfikatorze lub adresie ``account`` (puste – domyślne)."""
    wanted = (account or "").strip().lower()
    if not wanted:
        return accounts[0]
    for config in accounts:
        if wanted in (config.id, config.address.lower(), config.login.lower()):
            return config
    names = ", ".join(config.address for config in accounts)
    raise UnknownAccount(f"Nie ma konta {account}. Dostępne konta: {names}.")


def load_config(
    settings: Settings,
    account: str | None = None,
    owner: uuid.UUID | None = None,
    path: Path | None = None,
) -> MailConfig:
    """Konto ``account`` (identyfikator lub adres; puste – domyślne)."""
    return find_account(load_accounts(settings, owner, path), account)


def is_configured(settings: Settings, owner: uuid.UUID | None = None, path: Path | None = None) -> bool:
    """Czy da się wczytać choć jedno konto.

    Sam plik nie wystarcza: pusty albo wyczyszczony plik (``{}``) zostaje po odłączeniu
    konta i wtedy poczta ma być zgłoszona jako niepodłączona, a nie jako zepsuta.
    """
    try:
        return bool(load_accounts(settings, owner, path))
    except MailError:
        return False


def _zapis_konta(config: MailConfig) -> dict[str, Any]:
    """Konto w postaci zapisywanej do pliku (z hasłem)."""
    dane = {
        "id": config.id,
        "login": config.login,
        "password": config.password,
        "address": config.address,
        "name": config.name,
        "label": config.label,
        "imap_host": config.imap_host,
        "imap_port": config.imap_port,
        "smtp_host": config.smtp_host,
        "smtp_port": config.smtp_port,
        "smtp_security": config.smtp_security,
        "signature_html": config.signature_html,
    }
    if config.zrodlo:
        dane["zrodlo"] = config.zrodlo
    return dane


def save_accounts(
    settings: Settings, accounts: list[MailConfig], default: str = "", owner: uuid.UUID | None = None
) -> None:
    """Zapisuje konta do pliku konfiguracji z prawami 600.

    Plik zawiera hasła skrzynek, więc powstaje od razu z prawami właściciela i jest
    podmieniany atomowo — przerwany zapis nie zostawia połowy konfiguracji.
    """
    path = config_path(settings, owner)
    path.parent.mkdir(parents=True, exist_ok=True)
    domyslne = default or (accounts[0].id if accounts else "")
    tresc = json.dumps(
        {"default": domyslne, "accounts": [_zapis_konta(konto) for konto in accounts]},
        ensure_ascii=False,
        indent=2,
    )
    tymczasowy = path.with_suffix(path.suffix + ".nowy")
    deskryptor = os.open(tymczasowy, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    try:
        with os.fdopen(deskryptor, "w", encoding="utf-8") as plik:
            plik.write(tresc)
            plik.flush()
            os.fsync(plik.fileno())
    except BaseException:
        tymczasowy.unlink(missing_ok=True)
        raise
    os.replace(tymczasowy, path)
    os.chmod(path, 0o600)


def account_from_dict(raw: dict[str, Any]) -> MailConfig:
    """Konto z danych formularza (ta sama walidacja co przy odczycie pliku)."""
    return _account(raw)


# --- zmodyfikowane UTF-7 (RFC 3501) dla nazw folderów, gdy serwer nie obsługuje UTF8=ACCEPT ---


def utf7_decode(name: str) -> str:
    """Dekoduje nazwę folderu IMAP w zmodyfikowanym UTF-7."""

    def replace(match: re.Match[str]) -> str:
        chunk = match.group(1)
        if not chunk:
            return "&"
        data = chunk.replace(",", "/")
        data += "=" * (-len(data) % 4)
        return base64.b64decode(data).decode("utf-16-be")

    return re.sub(r"&([A-Za-z0-9+,]*)-", replace, name)


def utf7_encode(name: str) -> str:
    """Koduje nazwę folderu IMAP w zmodyfikowanym UTF-7."""
    result: list[str] = []
    buffer: list[str] = []

    def flush() -> None:
        if buffer:
            encoded = base64.b64encode("".join(buffer).encode("utf-16-be")).decode("ascii")
            result.append("&" + encoded.rstrip("=").replace("/", ",") + "-")
            buffer.clear()

    for char in name:
        if 0x20 <= ord(char) <= 0x7E:
            flush()
            result.append("&-" if char == "&" else char)
        else:
            buffer.append(char)
    flush()
    return "".join(result)


def quote_imap(value: str) -> str:
    """Łańcuch w cudzysłowie IMAP."""
    return '"' + value.replace("\\", "\\\\").replace('"', '\\"') + '"'


def _unquote(value: bytes) -> str:
    text = value.decode("utf-8", "replace").strip()
    if len(text) >= 2 and text[0] == '"' and text[-1] == '"':
        text = re.sub(r"\\(.)", r"\1", text[1:-1])
    return text


def kryteria_wyszukiwania(
    kryteria: list[str], text: str, sender: str, utf8: bool
) -> tuple[list[str], str | None, str]:
    """Kryteria IMAP SEARCH dla frazy i nadawcy: ``(kryteria, literał, nadawca_po_stronie_klienta)``.

    Nadawca spoza ASCII bez ``UTF8=ACCEPT`` nie może iść jako zwykły łańcuch, a ``_search`` przekazuje
    serwerowi najwyżej jeden literał (ostatni argument polecenia). Bez frazy tym literałem jest więc
    ``FROM`` (z ``CHARSET UTF-8``); z frazą literał zajmuje ``TEXT``, a nadawcę filtruje klient.
    Fraza nigdy nie jest sklejana z nadawcą: ``TEXT`` dopasowuje całą frazę jako ciągły ciąg.
    """
    wynik = list(kryteria)
    literal: str | None = None
    nadawca_klienta = ""
    if sender:
        if sender.isascii() or utf8:
            wynik += ["FROM", quote_imap(sender)]
        elif text:
            nadawca_klienta = sender
        else:
            wynik.append("FROM")
            literal = sender
    if text:
        wynik.append("TEXT")
        literal = text
    return wynik, literal, nadawca_klienta


def filtruj_nadawce(messages: list[dict[str, Any]], sender: str) -> list[dict[str, Any]]:
    """Wiadomości, których nagłówek From (nazwa lub adres, bez rozróżniania wielkości liter) zawiera frazę."""
    wzorzec = sender.casefold()
    return [
        message
        for message in messages
        if any(wzorzec in f"{adres['name']} {adres['email']}".casefold() for adres in message["from"])
    ]


def _address_list(value: Any) -> list[dict[str, str]]:
    if not value:
        return []
    try:
        pairs = getaddresses([str(value)])
    except (TypeError, ValueError, IndexError):
        return [{"name": "", "email": str(value)}]
    return [{"name": name, "email": addr} for name, addr in pairs if addr or name]


def _date_iso(value: Any) -> str | None:
    if not value:
        return None
    try:
        return parsedate_to_datetime(str(value)).astimezone().isoformat(timespec="minutes")
    except (TypeError, ValueError, IndexError):
        return None


class _TextExtractor(HTMLParser):
    """Tekst z HTML (bez skryptów i stylów) – dla agenta i podglądu."""

    SKIP = frozenset({"script", "style", "head", "title"})
    BREAK = frozenset({"br", "p", "div", "tr", "li", "h1", "h2", "h3", "h4", "table", "blockquote"})

    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.parts: list[str] = []
        self._skip = 0

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        if tag in self.SKIP:
            self._skip += 1
        elif tag in self.BREAK:
            self.parts.append("\n")

    def handle_endtag(self, tag: str) -> None:
        if tag in self.SKIP and self._skip:
            self._skip -= 1
        elif tag in self.BREAK:
            self.parts.append("\n")

    def handle_data(self, data: str) -> None:
        if not self._skip:
            self.parts.append(data)


def html_to_text(html: str) -> str:
    """Tekst czytelny dla człowieka z treści HTML."""
    parser = _TextExtractor()
    try:
        parser.feed(html)
        parser.close()
    except Exception:  # noqa: BLE001 - uszkodzony HTML: zwracamy to, co udało się odczytać
        pass
    text = "".join(parser.parts)
    text = re.sub(r"[ \t\r\f\v]+", " ", text)
    return re.sub(r"\n\s*\n\s*\n+", "\n\n", text).strip()


def _leaf_parts(message: Message) -> list[Message]:
    return [part for part in message.walk() if not part.is_multipart()]


def _part_info(index: int, part: Message) -> dict[str, Any]:
    payload = part.get_payload(decode=True) or b""
    content_id = (part.get("Content-ID") or "").strip().strip("<>")
    return {
        "index": index,
        "name": part.get_filename() or (f"zalacznik-{index}" if not content_id else f"obraz-{index}"),
        "mime": part.get_content_type(),
        "size": len(payload),
        "content_id": content_id or None,
        "inline": (part.get_content_disposition() or "") != "attachment",
    }


def parse_message(raw: bytes) -> dict[str, Any]:
    """Nagłówki, treść (tekst i HTML) oraz lista załączników wiadomości."""
    message = email.message_from_bytes(raw, policy=default_policy)
    assert isinstance(message, EmailMessage)
    text_part = message.get_body(preferencelist=("plain",))
    html_part = message.get_body(preferencelist=("html",))
    text = _content(text_part) if text_part is not None else ""
    html = _content(html_part) if html_part is not None else ""
    if not text and html:
        text = html_to_text(html)
    body_parts = {id(text_part), id(html_part)}
    attachments = [
        _part_info(index, part)
        for index, part in enumerate(_leaf_parts(message))
        if id(part) not in body_parts
        and (part.get_filename() or part.get("Content-ID") or part.get_content_disposition() == "attachment")
    ]
    return {
        "subject": str(message.get("Subject") or ""),
        "from": _address_list(message.get("From")),
        "to": _address_list(message.get("To")),
        "cc": _address_list(message.get("Cc")),
        "reply_to": _address_list(message.get("Reply-To")),
        "date": _date_iso(message.get("Date")),
        "message_id": str(message.get("Message-ID") or "").strip(),
        "references": str(message.get("References") or "").strip(),
        "text": text[:MAX_TEXT],
        "html": html[:MAX_HTML],
        "attachments": attachments,
    }


def _content(part: Message) -> str:
    try:
        content = part.get_content()  # type: ignore[attr-defined]
    except (LookupError, UnicodeDecodeError, AttributeError):
        payload = part.get_payload(decode=True) or b""
        content = payload.decode("utf-8", "replace")
    return content if isinstance(content, str) else ""


def attachment_part(raw: bytes, index: int) -> tuple[str, str, bytes]:
    """Nazwa, typ MIME i zawartość części ``index`` (numeracja jak w ``parse_message``)."""
    message = email.message_from_bytes(raw, policy=default_policy)
    parts = _leaf_parts(message)
    if not 0 <= index < len(parts):
        raise MailError("Nie ma takiego załącznika.")
    info = _part_info(index, parts[index])
    return info["name"], info["mime"], parts[index].get_payload(decode=True) or b""


def _fetch_items(response: list[Any]) -> list[tuple[bytes, bytes]]:
    """Pary (opis odpowiedzi FETCH, dane literału) z wyniku imaplib."""
    items: list[tuple[bytes, bytes]] = []
    for index, entry in enumerate(response):
        if isinstance(entry, tuple):
            trailer = response[index + 1] if index + 1 < len(response) else b""
            description = entry[0] + (trailer if isinstance(trailer, bytes) else b"")
            items.append((description, entry[1]))
        elif isinstance(entry, bytes) and entry.strip() not in (b")", b""):
            items.append((entry, b""))
    return items


def _flags(description: bytes) -> list[str]:
    match = re.search(rb"FLAGS \(([^)]*)\)", description)
    return match.group(1).decode("utf-8", "replace").split() if match else []


def _number(name: bytes, description: bytes) -> int | None:
    match = re.search(name + rb" (\d+)", description)
    return int(match.group(1)) if match else None


def imap_date(value: date) -> str:
    """Data w formacie wyszukiwania IMAP (na przykład 19-Sep-2026)."""
    months = ("Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec")
    return f"{value.day}-{months[value.month - 1]}-{value.year}"


def adresy_publiczne(host: str, port: int) -> tuple[str, ...]:
    """Adresy z odpowiedzi DNS dla ``host`` — wyłącznie gdy wszystkie są publiczne; inaczej pusto."""
    try:
        infos = socket.getaddrinfo(host, port, type=socket.SOCK_STREAM)
    except (OSError, UnicodeError, ValueError):
        return ()
    addresses = tuple(dict.fromkeys(str(info[4][0]) for info in infos))
    if not all(ipaddress.ip_address(address.split("%")[0]).is_global for address in addresses):
        return ()
    return addresses


def host_publiczny(host: str, port: int) -> bool:
    """Czy ``host`` rozwiązuje się wyłącznie na adresy publiczne (bez pętli zwrotnej i sieci lokalnych)."""
    return bool(adresy_publiczne(host, port))


def sprawdz_serwer(host: str, port: int) -> tuple[str, ...]:
    """Adresy IP serwera poczty o adresie publicznym na porcie poczty; inaczej ``MailError``.

    Serwer skrzynki wskazuje użytkownik, a łączy się z nim maszyna Nexusa — bez tej kontroli
    formularz konta sondowałby usługi na 127.0.0.1 i w sieci wewnętrznej. Kontrola idzie przy
    każdym połączeniu, a klient łączy się z adresami z tej samej odpowiedzi DNS: drugie
    rozwiązanie nazwy (krótki czas życia w DNS) mogłoby wskazać inny adres niż sprawdzony.
    Skrzynki Nexusa łączą się z ``mail.danaco-nexus.pl``, czyli z adresem publicznym — przechodzą
    ją bez wyjątków.
    """
    if port not in PORTY_POCZTY:
        dozwolone = ", ".join(str(numer) for numer in PORTY_POCZTY)
        raise MailError(f"Port {port} nie jest portem poczty (dozwolone: {dozwolone}).")
    adresy = adresy_publiczne(host, port)
    if not adresy:
        raise MailError(
            f"Serwer poczty {host} nie ma publicznego adresu w internecie — Nexus nie łączy się "
            "z siecią lokalną ani z własną maszyną."
        )
    return adresy


def _polacz_z_adresem(
    adresy: tuple[str, ...], port: int, limit: float | None, zrodlo: tuple[str, int] | None = None
) -> socket.socket:
    """Gniazdo TCP do pierwszego osiągalnego adresu z ``adresy`` (kolejno, jak ``create_connection``)."""
    blad: OSError | None = None
    for adres in adresy:
        try:
            return socket.create_connection((adres, port), limit, zrodlo)
        except OSError as wyjatek:
            blad = wyjatek
    raise blad or OSError("Brak adresu serwera poczty.")


#: Porty SMTP, które proxy ruchu wychodzącego przepuszcza (grupa ``smtp`` w ``egress.json`` bramy).
SMTP_PROXY_PORTS = (465, 587)
PROXY_HEADER_LIMIT = 8192


def smtp_proxy(host: str, port: int) -> tuple[str, int] | None:
    """Adres proxy z ``HTTPS_PROXY`` dla serwera SMTP; ``None`` — połączenie bezpośrednie.

    Bezpośrednio idą: porty spoza grupy ``smtp`` proxy, serwery z ``NO_PROXY`` (domeny Nexusa) i procesy
    bez ``HTTPS_PROXY``. Proxy inne niż ``http://`` daje ``MailError`` zamiast cichego obejścia bramy.
    """
    if port not in SMTP_PROXY_PORTS:
        return None
    proxies = urllib.request.getproxies_environment()
    address = proxies.get("https", "")
    if not address or urllib.request.proxy_bypass_environment(host, proxies):
        return None
    url = urllib.parse.urlsplit(address if "://" in address else f"http://{address}")
    if url.scheme != "http" or not url.hostname:
        raise MailError(f"Proxy ruchu wychodzącego {url.scheme}://{url.hostname} nie jest proxy HTTP.")
    return url.hostname, url.port or 80


def _connect_tunnel(proxy: tuple[str, int], host: str, port: int, limit: float | None) -> socket.socket:
    """Gniazdo zestawione przez proxy żądaniem ``CONNECT host:port``; po odpowiedzi 200 płynie SMTP.

    Cel to nazwa serwera: proxy samo rozwiązuje ją i łączy się wyłącznie z adresem publicznym.
    """
    name = f"[{host}]" if ":" in host else host.encode("idna").decode("ascii")
    target = f"{name}:{port}"
    sock = socket.create_connection(proxy, limit)
    try:
        sock.sendall(f"CONNECT {target} HTTP/1.1\r\nHost: {target}\r\n\r\n".encode("ascii"))
        head = b""
        # Bajt po bajcie: na porcie 587 serwer mówi pierwszy, więc powitanie może przyjść tuż za nagłówkiem.
        while not head.endswith(b"\r\n\r\n"):
            byte = sock.recv(1)
            if not byte or len(head) >= PROXY_HEADER_LIMIT:
                raise OSError(f"Proxy ruchu wychodzącego przerwało połączenie z {target}.")
            head += byte
        status_line = head.split(b"\r\n", 1)[0].decode("latin-1")
        parts = status_line.split(" ", 2)
        if len(parts) < 2 or parts[1] != "200":
            raise OSError(f"Proxy ruchu wychodzącego odmówiło połączenia z {target}: {status_line}")
    except BaseException:
        sock.close()
        raise
    return sock


def _smtp_socket(
    host: str, addresses: tuple[str, ...], port: int, limit: float | None, source: tuple[str, int] | None
) -> socket.socket:
    """Gniazdo TCP serwera SMTP: tunelem proxy ruchu wychodzącego albo na adres sprawdzony w DNS."""
    proxy = smtp_proxy(host, port)
    if proxy is None:
        return _polacz_z_adresem(addresses, port, limit, source)
    return _connect_tunnel(proxy, host, port, limit)


def _imap_na_adres(
    host: str, adresy: tuple[str, ...], port: int, context: ssl.SSLContext, timeout: float
) -> imaplib.IMAP4:
    """IMAP połączony ze sprawdzonym adresem; nazwa ``host`` służy weryfikacji certyfikatu.

    Port 143 to połączenie jawne podniesione do TLS (STARTTLS) przed logowaniem, pozostałe — TLS od razu.
    """
    if port == IMAP_STARTTLS:

        class ImapStarttlsNaAdres(imaplib.IMAP4):
            def _create_socket(self, limit: float | None) -> socket.socket:
                return _polacz_z_adresem(adresy, self.port, limit)

        jawne = ImapStarttlsNaAdres(host, port, timeout=timeout)
        try:
            jawne.starttls(ssl_context=context)
        except (OSError, imaplib.IMAP4.error):
            jawne.shutdown()
            raise
        return jawne

    class ImapNaAdres(imaplib.IMAP4_SSL):
        def _create_socket(self, limit: float | None) -> socket.socket:
            gniazdo = _polacz_z_adresem(adresy, self.port, limit)
            return self.ssl_context.wrap_socket(gniazdo, server_hostname=self.host)

    return ImapNaAdres(host, port, ssl_context=context, timeout=timeout)


def _polacz_smtp(config: MailConfig, timeout: float) -> smtplib.SMTP:
    """Połączenie SMTP (TLS albo STARTTLS) z weryfikacją certyfikatu, z adresem sprawdzonym w DNS.

    Na portach 465 i 587 połączenie idzie przez proxy ruchu wychodzącego, gdy proces ma ``HTTPS_PROXY``
    (``smtp_proxy``); kontrola ``sprawdz_serwer`` obowiązuje w obu drogach.
    """
    adresy = sprawdz_serwer(config.smtp_host, config.smtp_port)
    context = ssl.create_default_context()
    if config.smtp_security == "ssl":

        class SmtpSslNaAdres(smtplib.SMTP_SSL):
            def _get_socket(self, host: str, port: int, limit: float) -> socket.socket:
                gniazdo = _smtp_socket(host, adresy, port, limit, self.source_address)
                return self.context.wrap_socket(gniazdo, server_hostname=self._host)

        return SmtpSslNaAdres(config.smtp_host, config.smtp_port, context=context, timeout=timeout)

    class SmtpNaAdres(smtplib.SMTP):
        def _get_socket(self, host: str, port: int, limit: float) -> socket.socket:
            return _smtp_socket(host, adresy, port, limit, self.source_address)

    smtp = SmtpNaAdres(config.smtp_host, config.smtp_port, timeout=timeout)
    smtp.starttls(context=context)
    return smtp


class MailClient:
    """Połączenie IMAP z kontem (menedżer kontekstu)."""

    def __init__(self, config: MailConfig, timeout: float = 30) -> None:
        self.config = config
        self.timeout = timeout
        self.imap: imaplib.IMAP4 | None = None
        self.utf8 = False
        self._folders: list[dict[str, Any]] | None = None

    def __enter__(self) -> MailClient:
        adresy = sprawdz_serwer(self.config.imap_host, self.config.imap_port)
        context = ssl.create_default_context()
        try:
            imap = _imap_na_adres(
                self.config.imap_host, adresy, self.config.imap_port, context, self.timeout
            )
        except (OSError, imaplib.IMAP4.error) as error:
            raise MailError(
                f"Nie można połączyć się z serwerem poczty {self.config.imap_host}: {error}"
            ) from error
        try:
            if self.config.password.isascii() and self.config.login.isascii():
                imap.login(self.config.login, self.config.password)
            else:
                secret = f"\0{self.config.login}\0{self.config.password}".encode()
                imap.authenticate("PLAIN", lambda _challenge: secret)
        except imaplib.IMAP4.error as error:
            imap.shutdown()
            raise MailError("Serwer poczty odrzucił login lub hasło.") from error
        self.imap = imap
        if "UTF8=ACCEPT" in getattr(imap, "capabilities", ()):
            try:
                imap.enable("UTF8=ACCEPT")
                self.utf8 = True
            except imaplib.IMAP4.error:
                self.utf8 = False
        return self

    def __exit__(self, *_exc: object) -> None:
        if self.imap is not None:
            try:
                self.imap.logout()
            except (OSError, imaplib.IMAP4.error):
                pass
            self.imap = None

    # --- pomocnicze ---

    @property
    def _conn(self) -> imaplib.IMAP4:
        if self.imap is None:
            raise MailError("Brak połączenia z serwerem poczty.")
        return self.imap

    def _mailbox(self, name: str) -> str:
        return quote_imap(name if self.utf8 else utf7_encode(name))

    def _ok(self, result: tuple[str, list[Any]], action: str) -> list[Any]:
        status, data = result
        if status != "OK":
            detail = b" ".join(item for item in data if isinstance(item, bytes)).decode("utf-8", "replace")
            raise MailError(f"Poczta: {action} nie powiodło się ({detail or status}).")
        return data

    def _select(self, folder: str, readonly: bool = True) -> int:
        try:
            result, data = self._conn.select(self._mailbox(folder), readonly=readonly)
        except imaplib.IMAP4.error as error:
            raise MailError(f"Nie ma folderu {folder}.") from error
        if result != "OK":
            raise MailError(f"Nie ma folderu {folder}.")
        try:
            return int(data[0])
        except (TypeError, ValueError, IndexError):
            return 0

    # --- foldery ---

    def folders(self, with_counts: bool = False) -> list[dict[str, Any]]:
        """Foldery konta z rolą (Szkice, Wysłane…) i opcjonalnie liczbą wiadomości."""
        if self._folders is None:
            found: list[dict[str, Any]] = []
            for line in self._ok(self._conn.list(), "lista folderów"):
                raw = line[0] + line[1] if isinstance(line, tuple) else line
                if not isinstance(raw, bytes):
                    continue
                match = LIST_LINE.match(raw.strip())
                if not match:
                    continue
                flags = match.group("flags").decode("utf-8", "replace").split()
                if any(flag.lower() == "\\noselect" or flag.lower() == "\\nonexistent" for flag in flags):
                    continue
                name = _unquote(match.group("name"))
                if not self.utf8:
                    name = utf7_decode(name)
                role = next((flag for flag in flags if flag in SPECIAL_USE), None)
                if name.upper() == "INBOX":
                    name, role = "INBOX", "INBOX"
                found.append({"name": name, "role": role})
            for role, names in FALLBACK_NAMES.items():
                if not any(entry["role"] == role for entry in found):
                    candidate = next(
                        (e for e in found if e["role"] is None and e["name"].lower() in names), None
                    )
                    if candidate:
                        candidate["role"] = role
            order = ["INBOX", "\\Drafts", "\\Sent", "\\Archive", "\\Junk", "\\Trash"]
            found.sort(
                key=lambda e: (order.index(e["role"]) if e["role"] in order else 99, e["name"].lower())
            )
            for entry in found:
                entry["label"] = FOLDER_NAMES_PL.get(entry["role"] or "", entry["name"])
            self._folders = found
        if with_counts:
            for entry in self._folders:
                entry.update(self.folder_status(entry["name"]))
        return [dict(entry) for entry in self._folders]

    def folder_status(self, folder: str) -> dict[str, int]:
        """Liczba wiadomości i nieprzeczytanych w folderze."""
        try:
            data = self._ok(self._conn.status(self._mailbox(folder), "(MESSAGES UNSEEN)"), "stan folderu")
        except (MailError, imaplib.IMAP4.error):
            return {"messages": 0, "unseen": 0}
        text = b" ".join(item for item in data if isinstance(item, bytes))
        return {
            "messages": _number(rb"MESSAGES", text) or 0,
            "unseen": _number(rb"UNSEEN", text) or 0,
        }

    def folder_by_role(self, role: str) -> str | None:
        """Nazwa folderu o danej roli (na przykład ``\\Drafts``)."""
        return next((entry["name"] for entry in self.folders() if entry["role"] == role), None)

    # --- wiadomości ---

    def _search(self, criteria: list[str], literal: str | None = None) -> list[int]:
        conn = self._conn
        if literal is not None:
            if self.utf8 or literal.isascii():
                criteria = [*criteria, quote_imap(literal)]
            else:
                conn.literal = literal.encode("utf-8")  # type: ignore[attr-defined]
                criteria = ["CHARSET", "UTF-8", *criteria]
        data = self._ok(conn.uid("SEARCH", *(criteria or ["ALL"])), "wyszukiwanie")
        numbers = b" ".join(item for item in data if isinstance(item, bytes)).split()
        return sorted({int(number) for number in numbers if number.isdigit()})

    def _headers(self, uids: list[int]) -> list[dict[str, Any]]:
        if not uids:
            return []
        data = self._ok(
            self._conn.uid(
                "FETCH",
                ",".join(str(uid) for uid in uids),
                f"(UID FLAGS RFC822.SIZE BODY.PEEK[HEADER.FIELDS ({HEADER_FIELDS})])",
            ),
            "pobranie nagłówków",
        )
        parser = BytesHeaderParser(policy=default_policy)
        result = []
        for description, header_bytes in _fetch_items(data):
            uid = _number(rb"UID", description)
            if uid is None:
                continue
            headers = parser.parsebytes(header_bytes)
            flags = _flags(description)
            content_type = str(headers.get("Content-Type") or "").lower()
            result.append(
                {
                    "uid": uid,
                    "subject": str(headers.get("Subject") or ""),
                    "from": _address_list(headers.get("From")),
                    "to": _address_list(headers.get("To")),
                    "date": _date_iso(headers.get("Date")),
                    "seen": "\\Seen" in flags,
                    "flagged": "\\Flagged" in flags,
                    "answered": "\\Answered" in flags,
                    "has_attachments": content_type.startswith("multipart/mixed"),
                    "size": _number(rb"RFC822.SIZE", description) or 0,
                }
            )
        result.sort(key=lambda item: item["uid"], reverse=True)
        return result

    def list_messages(
        self, folder: str = "INBOX", limit: int = 30, before_uid: int | None = None, unread_only: bool = False
    ) -> dict[str, Any]:
        """Najnowsze wiadomości folderu (stronicowanie: ``before_uid``)."""
        self._select(folder)
        wszystkie = self._search(["UNSEEN"] if unread_only else ["ALL"])
        # ``total`` to rozmiar całej listy (przed kursorem ``before_uid``): interfejs odejmuje od niego
        # liczbę już załadowanych wiadomości, więc przy doładowaniu kolejnej strony nie może maleć.
        uids = wszystkie
        if before_uid is not None:
            uids = [uid for uid in wszystkie if uid < before_uid]
        limit = max(1, min(limit, MAX_LIST))
        page = uids[-limit:]
        return {
            "folder": folder,
            "total": len(wszystkie),
            "messages": self._headers(page),
            "more": len(uids) > len(page),
        }

    def search(
        self,
        folder: str = "INBOX",
        text: str = "",
        sender: str = "",
        since: date | None = None,
        before: date | None = None,
        unread_only: bool = False,
        limit: int = 30,
    ) -> dict[str, Any]:
        """Wyszukiwanie wiadomości (treść, nadawca, zakres dat, nieprzeczytane)."""
        self._select(folder)
        criteria: list[str] = []
        if unread_only:
            criteria.append("UNSEEN")
        if since:
            criteria += ["SINCE", imap_date(since)]
        if before:
            criteria += ["BEFORE", imap_date(before)]
        criteria, literal, nadawca_klienta = kryteria_wyszukiwania(criteria, text, sender, self.utf8)
        uids = self._search(criteria or ["ALL"], literal)
        limit = max(1, min(limit, MAX_LIST))
        if nadawca_klienta:
            # Serwer bez UTF8=ACCEPT przyjmuje tylko jeden literał, a ten zajmuje fraza TEXT:
            # nadawcę spoza ASCII sprawdzamy po stronie klienta, na pobranych nagłówkach From.
            dopasowane: list[dict[str, Any]] = []
            kandydaci = uids[-MAX_FILTR_NADAWCY:]
            for start in range(len(kandydaci), 0, -MAX_LIST):
                paczka = kandydaci[max(0, start - MAX_LIST) : start]
                dopasowane += filtruj_nadawce(self._headers(paczka), nadawca_klienta)
            dopasowane.sort(key=lambda item: item["uid"], reverse=True)
            return {
                "folder": folder,
                "total": len(dopasowane),
                "messages": dopasowane[:limit],
                "more": len(dopasowane) > limit,
            }
        return {
            "folder": folder,
            "total": len(uids),
            "messages": self._headers(uids[-limit:]),
            "more": len(uids) > limit,
        }

    def fetch_raw(self, folder: str, uid: int) -> bytes:
        """Cała wiadomość (bez oznaczania jako przeczytanej)."""
        self._select(folder)
        data = self._ok(self._conn.uid("FETCH", str(uid), "(UID BODY.PEEK[])"), "pobranie wiadomości")
        for _description, content in _fetch_items(data):
            if content:
                return content
        raise MailError(f"Nie ma wiadomości {uid} w folderze {folder}.")

    def read(self, folder: str, uid: int, mark_seen: bool = False) -> dict[str, Any]:
        """Wiadomość z treścią i listą załączników."""
        raw = self.fetch_raw(folder, uid)
        message = parse_message(raw)
        message.update({"uid": uid, "folder": folder, "size": len(raw)})
        if mark_seen:
            self.set_flag(folder, uid, "\\Seen", True)
        return message

    def set_flag(self, folder: str, uid: int, flag: str, value: bool) -> None:
        """Ustawia lub zdejmuje flagę (``\\Seen``, ``\\Flagged``)."""
        if flag not in ("\\Seen", "\\Flagged", "\\Answered"):
            raise MailError("Nieobsługiwana flaga.")
        self._select(folder, readonly=False)
        self._ok(
            self._conn.uid("STORE", str(uid), "+FLAGS" if value else "-FLAGS", f"({flag})"),
            "zmiana flagi",
        )

    def append(self, role: str, message: EmailMessage, flags: str) -> str:
        """Dopisuje wiadomość do folderu o danej roli (Szkice, Wysłane); zwraca nazwę folderu."""
        folder = self.folder_by_role(role)
        if folder is None:
            folder = "Drafts" if role == "\\Drafts" else "Sent"
            try:
                self._conn.create(self._mailbox(folder))
            except imaplib.IMAP4.error:
                pass
            self._folders = None
        self._ok(
            self._conn.append(
                self._mailbox(folder),
                flags,
                imaplib.Time2Internaldate(time.time()),
                message.as_bytes(policy=default_policy.clone(linesep="\r\n")),
            ),
            f"zapis w folderze {folder}",
        )
        return folder


# --- tworzenie i wysyłanie wiadomości ---


def valid_addresses(values: list[str]) -> list[str]:
    result = []
    for value in values:
        for name, address in getaddresses([value]):
            if not re.fullmatch(r"[^@\s<>]+@[^@\s<>]+\.[^@\s<>]+", address or ""):
                raise MailError(f"Nieprawidłowy adres e-mail: {value}")
            result.append(formataddr((name, address)) if name else address)
    return result


@dataclass(slots=True)
class Attachment:
    """Załącznik wiadomości wychodzącej."""

    name: str
    mime: str
    data: bytes


def build_message(
    config: MailConfig,
    to: list[str],
    subject: str,
    body: str,
    cc: list[str] | None = None,
    in_reply_to: str = "",
    references: str = "",
    attachments: list[Attachment] | None = None,
    signature: bool = True,
) -> EmailMessage:
    """Wiadomość gotowa do wysłania lub zapisania jako szkic.

    Gdy konto ma podpis (i ``signature``), wiadomość dostaje część HTML z podpisem,
    a część tekstowa – jego wersję tekstową; podpis stoi przed cytatem odpowiedzi.
    """
    message = EmailMessage()
    message["From"] = config.sender
    if to:
        message["To"] = ", ".join(valid_addresses(to))
    if cc:
        message["Cc"] = ", ".join(valid_addresses(cc))
    # Nagłówek z końcem wiersza to ValueError w EmailMessage (i próba wstrzyknięcia nagłówka).
    message["Subject"] = " ".join(subject.splitlines())
    message["Date"] = format_datetime(datetime.now().astimezone())
    domain = config.address.rsplit("@", 1)[-1] if "@" in config.address else None
    message["Message-ID"] = make_msgid(domain=domain)
    in_reply_to = " ".join(in_reply_to.split())
    if in_reply_to:
        message["In-Reply-To"] = in_reply_to
        message["References"] = " ".join(f"{references} {in_reply_to}".split())
    if signature and config.signature_html:
        text, html = with_signature(body, config.signature_html)
        message.set_content(text)
        message.add_alternative(html, subtype="html")
    else:
        message.set_content(body)
    for attachment in attachments or []:
        maintype, _, subtype = (attachment.mime or "application/octet-stream").partition("/")
        message.add_attachment(
            attachment.data, maintype=maintype, subtype=subtype or "octet-stream", filename=attachment.name
        )
    return message


QUOTE_START = re.compile(r"\n\n[^\n]*napisał\(a\):\n>")


def split_quote(body: str) -> tuple[str, str]:
    """Treść i cytat oryginału (dopisany przez ``quote_body`` lub interfejs)."""
    matches = list(QUOTE_START.finditer(body))
    if not matches:
        return body, ""
    start = matches[-1].start()
    return body[:start], body[start:]


def _html_text(text: str) -> str:
    return html_lib.escape(text).replace("\n", "<br>\n")


def with_signature(body: str, signature_html: str) -> tuple[str, str]:
    """Treść tekstowa i HTML z podpisem wstawionym przed cytatem odpowiedzi."""
    own, quote = split_quote(body)
    own = own.rstrip()
    text = f"{own}\n\n-- \n{html_to_text(signature_html)}{quote}"
    quote_html = ""
    if quote.strip():
        quote_html = (
            '<blockquote style="margin:16px 0 0;padding-left:12px;border-left:3px solid #ccc;color:#555">'
            f"{_html_text(quote.strip())}</blockquote>"
        )
    html = (
        "<!DOCTYPE html><html><body>"
        '<div style="font-family:Aptos,Segoe UI,Arial,sans-serif;font-size:14px">'
        f"{_html_text(own)}</div>{signature_html}{quote_html}</body></html>"
    )
    return text, html


def recipients(message: EmailMessage, bcc: list[str] | None = None) -> list[str]:
    """Adresy wszystkich odbiorców (To, Cc, Bcc)."""
    values = [str(message.get(name) or "") for name in ("To", "Cc")] + list(bcc or [])
    return [address for _name, address in getaddresses(values) if address]


def send_message(
    config: MailConfig, message: EmailMessage, bcc: list[str] | None = None, timeout: float = 30
) -> None:
    """Wysyła wiadomość przez SMTP (TLS albo STARTTLS) z logowaniem."""
    to_addrs = recipients(message, valid_addresses(bcc or []))
    if not to_addrs:
        raise MailError("Wiadomość nie ma odbiorców.")
    try:
        with _polacz_smtp(config, timeout) as smtp:
            smtp.login(config.login, config.password)
            smtp.send_message(message, from_addr=config.address, to_addrs=to_addrs)
    except smtplib.SMTPAuthenticationError as error:
        raise MailError("Serwer SMTP odrzucił login lub hasło.") from error
    except smtplib.SMTPRecipientsRefused as error:
        raise MailError(f"Serwer odrzucił odbiorców: {', '.join(error.recipients)}") from error
    except (smtplib.SMTPException, OSError) as error:
        raise MailError(f"Wysłanie nie powiodło się: {error}") from error


def check_account(config: MailConfig, timeout: float = 20) -> dict[str, Any]:
    """Sprawdza logowanie IMAP i SMTP przed zapisaniem konta.

    Konto zapisane z błędnym hasłem kończy się tym, że moduł Poczta wygląda na zepsuty.
    Lepiej powiedzieć od razu, który z dwóch serwerów odmówił.
    """
    wynik: dict[str, Any] = {"imap": False, "smtp": False, "folders": 0}
    with MailClient(config, timeout=timeout) as klient:
        wynik["imap"] = True
        wynik["folders"] = len(klient.folders())
    try:
        with _polacz_smtp(config, timeout) as smtp:
            smtp.login(config.login, config.password)
    except smtplib.SMTPAuthenticationError as error:
        raise MailError("Serwer wysyłkowy (SMTP) odrzucił login lub hasło.") from error
    except (smtplib.SMTPException, OSError) as error:
        raise MailError(
            f"Nie można połączyć się z serwerem wysyłkowym {config.smtp_host}: {error}"
        ) from error
    wynik["smtp"] = True
    return wynik


def reply_headers(original: dict[str, Any]) -> dict[str, str]:
    """Temat, adresat i nagłówki wątku odpowiedzi na wiadomość ``original`` (z ``parse_message``)."""
    subject = original.get("subject", "")
    if not re.match(r"^\s*(re|odp)\s*:", subject, re.IGNORECASE):
        subject = f"Re: {subject}"
    sender = (original.get("reply_to") or original.get("from") or [{}])[0]
    to = str(Address(sender.get("name", ""), addr_spec=sender["email"])) if sender.get("email") else ""
    return {
        "subject": subject,
        "to": to,
        "in_reply_to": original.get("message_id", ""),
        "references": original.get("references", ""),
    }


def quote_body(original: dict[str, Any]) -> str:
    """Cytat oryginału dopisywany pod odpowiedzią."""
    sender = (original.get("from") or [{}])[0]
    who = sender.get("name") or sender.get("email") or "nadawca"
    when = original.get("date") or ""
    quoted = "\n".join(f"> {line}" for line in (original.get("text") or "").splitlines()[:200])
    return f"\n\n{when} {who} napisał(a):\n{quoted}"


def check(settings: Settings) -> int:
    """Sprawdza logowanie IMAP i SMTP każdego konta (bez wysyłania); zwraca kod wyjścia."""
    try:
        accounts = load_accounts(settings)
    except MailNotConfigured as error:
        print(error, file=sys.stderr)
        return 1
    failed = 0
    for config in accounts:
        try:
            with MailClient(config, settings.poczta_timeout_s) as client:
                folders = client.folders()
            print(f"{config.address}: IMAP zalogowano, folderów: {len(folders)}")
        except MailError as error:
            print(f"{config.address}: IMAP: {error}", file=sys.stderr)
            failed += 1
            continue
        try:
            with _polacz_smtp(config, 30) as smtp:
                smtp.login(config.login, config.password)
            print(f"{config.address}: SMTP {config.smtp_host}:{config.smtp_port} zalogowano")
        except (smtplib.SMTPException, OSError, MailError) as error:
            print(f"{config.address}: SMTP: {error}", file=sys.stderr)
            failed += 1
    return 1 if failed else 0


if __name__ == "__main__":
    from nexus.config import get_settings

    if sys.argv[1:] != ["sprawdz"]:
        print("Użycie: python -m nexus.mail sprawdz", file=sys.stderr)
        sys.exit(2)
    sys.exit(check(get_settings()))

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
