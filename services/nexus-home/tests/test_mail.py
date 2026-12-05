# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/tests/test_mail.py
# Responsibility:   Implements test_mail.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Poczta systemowa kont: wysyłka przez lokalny serwer SMTP (aiosmtpd, TLS), kolejka, szablony i API."""

from __future__ import annotations

import asyncio
import contextlib
import datetime as dt
import ipaddress
import json
import re
import socket
import ssl
import threading
import time
import uuid
from collections.abc import Iterator
from email import message_from_bytes, policy
from email.message import EmailMessage
from pathlib import Path
from typing import Any

import pytest
from aiosmtpd.controller import Controller
from aiosmtpd.smtp import AuthResult, LoginPassword
from cryptography import x509
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import ec
from cryptography.x509.oid import NameOID
from fastapi.testclient import TestClient
from product_root import product_root
from sqlalchemy import select, update

from nexus_accounts.mail import document_changes as zmiana_dokumentow
from nexus_accounts.mail import messages as wiadomosci
from nexus_accounts.mail import queue as kolejka
from nexus_accounts.mail import smtp
from nexus_home import cli
from nexus_home.api.app import create_app
from nexus_home.config import Settings
from nexus_home.db import Database, utcnow
from nexus_home.models.accounts import PortalUser
from nexus_home.models.mail import (
    STAN_BLAD,
    STAN_CZEKA,
    STAN_PRZETERMINOWANA,
    STAN_WYSLANA,
    WiadomoscPoczty,
)
from nexus_home.models.sync import UsuniecieSync
from nexus_home.payments.model import STATUS_AKTYWNA, Subskrypcja

LOGIN = "noreply@danaco-nexus.pl"
HASLO_SMTP = "haslo-serwera-testowego"
HASLO_KLIENTA = "klient-portalu-2026"
HEADERS = {"X-Nexus-Request": "1"}


# --- lokalny serwer SMTP z TLS ----------------------------------------------------------------------


def _certyfikat(katalog: Path) -> tuple[Path, Path]:
    klucz = ec.generate_private_key(ec.SECP256R1())
    nazwa = x509.Name([x509.NameAttribute(NameOID.COMMON_NAME, "127.0.0.1")])
    teraz = dt.datetime.now(dt.UTC)
    cert = (
        x509.CertificateBuilder()
        .subject_name(nazwa)
        .issuer_name(nazwa)
        .public_key(klucz.public_key())
        .serial_number(x509.random_serial_number())
        .not_valid_before(teraz - dt.timedelta(minutes=1))
        .not_valid_after(teraz + dt.timedelta(days=1))
        .add_extension(
            x509.SubjectAlternativeName([x509.IPAddress(ipaddress.ip_address("127.0.0.1"))]), False
        )
        .add_extension(x509.BasicConstraints(ca=True, path_length=None), True)
        .sign(klucz, hashes.SHA256())
    )
    plik_cert, plik_klucza = katalog / "smtp.pem", katalog / "smtp.key"
    plik_cert.write_bytes(cert.public_bytes(serialization.Encoding.PEM))
    plik_klucza.write_bytes(
        klucz.private_bytes(
            serialization.Encoding.PEM, serialization.PrivateFormat.PKCS8, serialization.NoEncryption()
        )
    )
    return plik_cert, plik_klucza


def _wolny_port() -> int:
    with socket.socket() as gniazdo:
        gniazdo.bind(("127.0.0.1", 0))
        return int(gniazdo.getsockname()[1])


class Skrzynka:
    """Wiadomości przyjęte przez serwer testowy."""

    def __init__(self) -> None:
        self.wiadomosci: list[tuple[str, list[str], EmailMessage]] = []

    async def handle_DATA(self, server: Any, session: Any, envelope: Any) -> str:  # noqa: N802 - API aiosmtpd
        tresc = message_from_bytes(envelope.content, policy=policy.default)
        self.wiadomosci.append((envelope.mail_from, list(envelope.rcpt_tos), tresc))
        return "250 OK"


def _uwierzytelnij(server: Any, session: Any, envelope: Any, mechanism: str, auth_data: Any) -> AuthResult:
    zgodne = (
        isinstance(auth_data, LoginPassword)
        and auth_data.login.decode() == LOGIN
        and auth_data.password.decode() == HASLO_SMTP
    )
    return AuthResult(success=zgodne, handled=False)


class SerwerSmtp:
    def __init__(self, katalog: Path, tryb: str) -> None:
        self.cert, klucz = _certyfikat(katalog)
        kontekst = ssl.create_default_context(ssl.Purpose.CLIENT_AUTH)
        kontekst.load_cert_chain(self.cert, klucz)
        self.port = _wolny_port()
        self.tryb = tryb
        self.skrzynka = Skrzynka()
        opcje: dict[str, Any] = {"authenticator": _uwierzytelnij, "auth_require_tls": True}
        if tryb == "ssl":
            # aiosmtpd uznaje za szyfrowane tylko połączenie po STARTTLS; tu cała sesja idzie w TLS.
            opcje.update(ssl_context=kontekst, auth_require_tls=False)
        else:
            opcje.update(tls_context=kontekst, require_starttls=True)
        self.controller = Controller(self.skrzynka, hostname="127.0.0.1", port=self.port, **opcje)

    def kontekst_klienta(self) -> ssl.SSLContext:
        return ssl.create_default_context(cafile=str(self.cert))

    def plik_konta(self, katalog: Path, haslo: str = HASLO_SMTP) -> Path:
        plik = katalog / "poczta-systemowa.json"
        plik.write_text(
            json.dumps(
                {
                    "login": LOGIN,
                    "password": haslo,
                    "imap_host": "127.0.0.1",
                    "smtp_host": "127.0.0.1",
                    "smtp_port": self.port,
                    "smtp_security": self.tryb,
                }
            ),
            encoding="utf-8",
        )
        return plik


@pytest.fixture(params=["ssl", "starttls"])
def serwer(request: pytest.FixtureRequest, tmp_path: Path) -> Iterator[SerwerSmtp]:
    katalog = tmp_path / "smtp"
    katalog.mkdir()
    serwer_smtp = SerwerSmtp(katalog, request.param)
    serwer_smtp.controller.start()
    yield serwer_smtp
    serwer_smtp.controller.stop()


@pytest.fixture
def serwer_ssl(tmp_path: Path) -> Iterator[SerwerSmtp]:
    katalog = tmp_path / "smtp"
    katalog.mkdir()
    serwer_smtp = SerwerSmtp(katalog, "ssl")
    serwer_smtp.controller.start()
    yield serwer_smtp
    serwer_smtp.controller.stop()


# --- baza i ustawienia -------------------------------------------------------------------------------


@pytest.fixture
def settings(tmp_path: Path) -> Settings:
    return Settings(
        data_dir=tmp_path / "data",
        database_url=f"sqlite+aiosqlite:///{(tmp_path / 'konta.db').as_posix()}",
        cookie_secure=False,
        public_url="https://test.danaco-nexus.pl",
        poczta_plik=tmp_path / "brak-pliku.json",
        poczta_odstep_s=0.2,
    )


def _uruchom(coro: Any) -> Any:
    return asyncio.run(coro)


async def _baza(settings: Settings) -> Database:
    database = Database(settings.database_url)
    await database.create_schema()
    return database


async def _dodaj(settings: Settings, kod: str = "konto-usuniete", **pola: Any) -> uuid.UUID:
    database = await _baza(settings)
    zmienne = pola.pop(
        "zmienne", {"email": "anna@example.com", "imie": "Anna", "czas": "7 października 2026"}
    )
    async with database.session() as session:
        kolejka.zakolejkuj(session, kod, "anna@example.com", zmienne, **pola)
    async with database.session() as session:
        identyfikator = (await session.scalars(select(WiadomoscPoczty.id))).all()[-1]
    await database.close()
    return identyfikator


async def _wiadomosci(settings: Settings) -> list[WiadomoscPoczty]:
    database = Database(settings.database_url)
    async with database.session() as session:
        wynik = list(
            (await session.scalars(select(WiadomoscPoczty).order_by(WiadomoscPoczty.utworzona_at))).all()
        )
    await database.close()
    return wynik


async def _wyslij(settings: Settings, serwer: SerwerSmtp | None = None, **opcje: Any) -> dict[str, int]:
    database = Database(settings.database_url)
    try:
        return await kolejka.wyslij_oczekujace(
            settings, database, kontekst_tls=serwer.kontekst_klienta() if serwer else None, **opcje
        )
    finally:
        await database.close()


# --- kolejka i SMTP ------------------------------------------------------------------------------------


def test_wiadomosc_wychodzi_przez_tls_z_logowaniem(
    serwer: SerwerSmtp, settings: Settings, tmp_path: Path
) -> None:
    settings = settings.model_copy(update={"poczta_plik": serwer.plik_konta(tmp_path)})
    _uruchom(_dodaj(settings))

    assert _uruchom(_wyslij(settings, serwer)) == {STAN_WYSLANA: 1}

    [(koperta, odbiorcy, tresc)] = serwer.skrzynka.wiadomosci
    assert koperta == LOGIN and odbiorcy == ["anna@example.com"]
    assert tresc["From"] == f"Danaco Nexus <{LOGIN}>"
    assert tresc["Reply-To"] == "Pomoc Danaco Nexus <support@danaco-nexus.pl>"
    assert tresc["Subject"] == "Konto w Danaco Nexus zostało usunięte"
    assert tresc["Auto-Submitted"] == "auto-generated"
    assert tresc["Message-ID"].endswith("@danaco-nexus.pl>")
    tekst = tresc.get_body(("plain",)).get_content()
    html = tresc.get_body(("html",)).get_content()
    assert "anna@example.com" in tekst and "Dzień dobry, Anna." in tekst
    assert "prefers-color-scheme" not in html and 'content="light"' in html
    assert "https://danaco-nexus.pl/brand/e-mail/v1/signet.png" in html
    [rekord] = _uruchom(_wiadomosci(settings))
    assert rekord.stan == STAN_WYSLANA and rekord.zmienne == {} and rekord.proby == 1


def test_odrzucone_haslo_smtp_ponawia_z_przerwa_a_po_limicie_konczy_bledem(
    serwer_ssl: SerwerSmtp, settings: Settings, tmp_path: Path
) -> None:
    settings = settings.model_copy(update={"poczta_plik": serwer_ssl.plik_konta(tmp_path, haslo="zle")})
    identyfikator = _uruchom(_dodaj(settings))

    assert _uruchom(_wyslij(settings, serwer_ssl)) == {"ponowienie": 1}
    [rekord] = _uruchom(_wiadomosci(settings))
    assert rekord.stan == STAN_CZEKA and rekord.proby == 1
    assert rekord.ostatni_blad == "serwer SMTP odrzucił login lub hasło"
    assert rekord.nastepna_at > utcnow() + dt.timedelta(seconds=50)
    assert _uruchom(_wyslij(settings, serwer_ssl)) == {}

    async def ostatnia_proba() -> None:
        database = Database(settings.database_url)
        async with database.session() as session:
            await session.execute(
                update(WiadomoscPoczty)
                .where(WiadomoscPoczty.id == identyfikator)
                .values(proby=kolejka.MAKS_PROB - 1, nastepna_at=utcnow())
            )
        await database.close()

    _uruchom(ostatnia_proba())
    assert _uruchom(_wyslij(settings, serwer_ssl)) == {STAN_BLAD: 1}
    [rekord] = _uruchom(_wiadomosci(settings))
    assert rekord.stan == STAN_BLAD and rekord.zmienne == {} and serwer_ssl.skrzynka.wiadomosci == []


def test_niedostepny_serwer_konczy_paczke_bez_zuzycia_prob_kolejnych(
    settings: Settings, tmp_path: Path
) -> None:
    plik = tmp_path / "konto.json"
    plik.write_text(
        json.dumps({"login": LOGIN, "password": "x", "smtp_host": "127.0.0.1", "smtp_port": _wolny_port()}),
        encoding="utf-8",
    )
    settings = settings.model_copy(update={"poczta_plik": plik})
    _uruchom(_dodaj(settings))
    _uruchom(_dodaj(settings))

    assert _uruchom(_wyslij(settings)) == {"ponowienie": 1, "czeka": 1}
    pierwsza, druga = _uruchom(_wiadomosci(settings))
    assert pierwsza.proby == 1 and "ConnectionRefusedError" in pierwsza.ostatni_blad
    assert druga.proby == 0 and druga.stan == STAN_CZEKA


def test_bez_pliku_konta_wiadomosci_czekaja_do_terminu(settings: Settings) -> None:
    _uruchom(_dodaj(settings))
    _uruchom(_dodaj(settings, wazna_do=utcnow() - dt.timedelta(seconds=1)))

    assert _uruchom(_wyslij(settings)) == {STAN_PRZETERMINOWANA: 1, "bez_konfiguracji": 1}
    czeka, przeterminowana = sorted(_uruchom(_wiadomosci(settings)), key=lambda w: w.stan)
    assert czeka.stan == STAN_CZEKA and czeka.proby == 0 and czeka.zmienne
    assert przeterminowana.stan == STAN_PRZETERMINOWANA and przeterminowana.zmienne == {}


def test_dwa_procesy_nie_wysylaja_tej_samej_wiadomosci(
    serwer_ssl: SerwerSmtp, settings: Settings, tmp_path: Path
) -> None:
    settings = settings.model_copy(update={"poczta_plik": serwer_ssl.plik_konta(tmp_path)})
    for _ in range(3):
        _uruchom(_dodaj(settings))

    async def dwa_naraz() -> list[dict[str, int]]:
        return list(await asyncio.gather(_wyslij(settings, serwer_ssl), _wyslij(settings, serwer_ssl)))

    wyniki = _uruchom(dwa_naraz())
    assert sum(wynik.get(STAN_WYSLANA, 0) for wynik in wyniki) == 3
    assert len(serwer_ssl.skrzynka.wiadomosci) == 3


def test_zle_zmienne_nie_trafiaja_do_kolejki(settings: Settings) -> None:
    with pytest.raises(wiadomosci.BladSzablonu, match="brak zmiennych"):
        _uruchom(_dodaj(settings, zmienne={"email": "anna@example.com"}))
    with pytest.raises(wiadomosci.BladSzablonu, match="Nieznana"):
        _uruchom(_dodaj(settings, kod="nie-ma-takiej"))


def test_plik_konta_lista_kont_i_bledy(tmp_path: Path) -> None:
    plik = tmp_path / "konta.json"
    plik.write_text(
        json.dumps(
            {
                "default": "noreply@danaco-nexus.pl",
                "accounts": [
                    {"login": "inne@danaco-nexus.pl", "password": "a", "smtp_host": "h"},
                    {
                        "login": LOGIN,
                        "password": "tajne-b",
                        "imap_host": "mail.danaco-nexus.pl",
                        "smtp_security": "starttls",
                    },
                ],
            }
        ),
        encoding="utf-8",
    )
    konto = smtp.wczytaj_konto(plik)
    assert (konto.login, konto.host, konto.port, konto.bezpieczenstwo) == (
        LOGIN,
        "mail.danaco-nexus.pl",
        587,
        "starttls",
    )
    assert "tajne-b" not in repr(konto)
    for tresc, komunikat in (
        ({"login": LOGIN}, "loginu i hasła"),
        ({"login": LOGIN, "password": "x", "smtp_host": "h", "smtp_security": "brak"}, "smtp_security"),
        ({"login": LOGIN, "password": "x"}, "smtp_host"),
        ({"accounts": []}, "pustą listę"),
    ):
        plik.write_text(json.dumps(tresc), encoding="utf-8")
        with pytest.raises(smtp.BrakKonfiguracji, match=komunikat):
            smtp.wczytaj_konto(plik)
    plik.write_text("{", encoding="utf-8")
    with pytest.raises(smtp.BrakKonfiguracji, match="JSONDecodeError"):
        smtp.wczytaj_konto(plik)
    with pytest.raises(smtp.BrakKonfiguracji, match="brak pliku"):
        smtp.wczytaj_konto(tmp_path / "nie-ma.json")


def test_kontrola_cli_sprawdza_logowanie_i_kolejke(
    serwer_ssl: SerwerSmtp, settings: Settings, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv("SSL_CERT_FILE", str(serwer_ssl.cert))
    monkeypatch.setattr(cli, "get_settings", lambda: settings)
    assert _uruchom(cli._poczta("kontrola"))[1] == 1

    settings = settings.model_copy(update={"poczta_plik": serwer_ssl.plik_konta(tmp_path)})
    monkeypatch.setattr(cli, "get_settings", lambda: settings)
    _uruchom(_dodaj(settings))
    opis, kod = _uruchom(cli._poczta("kontrola"))
    assert kod == 0 and "oczekujące 1" in opis and "logowanie działa" in opis and HASLO_SMTP not in opis
    assert _uruchom(cli._poczta("ponow")) == ("Wiadomości systemowe: {'wyslana': 1}.", 0)


class ProxyConnect:
    """Proxy HTTP z samym ``CONNECT``: zapisuje wiersze żądań, przekazuje bajty do celu albo odmawia."""

    def __init__(self, odmowa: bool = False) -> None:
        self.zadania: list[str] = []
        self.odmowa = odmowa
        self.gniazdo = socket.create_server(("127.0.0.1", 0))
        self.adres = f"http://127.0.0.1:{self.gniazdo.getsockname()[1]}"
        threading.Thread(target=self._przyjmuj, daemon=True).start()

    def _przyjmuj(self) -> None:
        while True:
            try:
                klient, _ = self.gniazdo.accept()
            except OSError:
                return
            threading.Thread(target=self._obsluz, args=(klient,), daemon=True).start()

    def _obsluz(self, klient: socket.socket) -> None:
        naglowek = b""
        while not naglowek.endswith(b"\r\n\r\n"):
            bajt = klient.recv(1)
            if not bajt:
                klient.close()
                return
            naglowek += bajt
        wiersz = naglowek.split(b"\r\n", 1)[0].decode()
        self.zadania.append(wiersz)
        if self.odmowa:
            klient.sendall(b"HTTP/1.1 403 Forbidden\r\n\r\n")
            klient.close()
            return
        host, port = wiersz.split()[1].rsplit(":", 1)
        cel = socket.create_connection((host, int(port)))
        klient.sendall(b"HTTP/1.1 200 Connection established\r\n\r\n")
        for zrodlo, odbiorca in ((klient, cel), (cel, klient)):
            threading.Thread(target=self._przekaz, args=(zrodlo, odbiorca), daemon=True).start()

    @staticmethod
    def _przekaz(zrodlo: socket.socket, odbiorca: socket.socket) -> None:
        try:
            while dane := zrodlo.recv(65536):
                odbiorca.sendall(dane)
        except OSError:
            pass
        finally:
            for gniazdo in (zrodlo, odbiorca):
                with contextlib.suppress(OSError):
                    gniazdo.shutdown(socket.SHUT_RDWR)


@pytest.fixture
def bez_proxy(monkeypatch: pytest.MonkeyPatch) -> pytest.MonkeyPatch:
    for nazwa in ("HTTPS_PROXY", "https_proxy", "NO_PROXY", "no_proxy", "ALL_PROXY", "all_proxy"):
        monkeypatch.delenv(nazwa, raising=False)
    return monkeypatch


def _wiadomosc_proby() -> EmailMessage:
    wiadomosc = EmailMessage()
    wiadomosc["From"], wiadomosc["To"], wiadomosc["Subject"] = LOGIN, "anna@example.com", "Próba"
    wiadomosc.set_content("Treść próby.")
    return wiadomosc


def test_smtp_idzie_tunelem_connect_proxy_z_https_proxy(
    serwer: SerwerSmtp, tmp_path: Path, bez_proxy: pytest.MonkeyPatch
) -> None:
    proxy = ProxyConnect()
    bez_proxy.setenv("HTTPS_PROXY", proxy.adres)
    konto = smtp.wczytaj_konto(serwer.plik_konta(tmp_path))

    smtp.wyslij(konto, _wiadomosc_proby(), 10, serwer.kontekst_klienta())

    proxy.gniazdo.close()
    assert proxy.zadania == [f"CONNECT 127.0.0.1:{serwer.port} HTTP/1.1"]
    assert [odbiorcy for _, odbiorcy, _ in serwer.skrzynka.wiadomosci] == [["anna@example.com"]]


def test_smtp_z_no_proxy_bezposrednio_a_odmowa_proxy_to_blad_poczty(
    serwer_ssl: SerwerSmtp, tmp_path: Path, bez_proxy: pytest.MonkeyPatch
) -> None:
    proxy = ProxyConnect(odmowa=True)
    bez_proxy.setenv("HTTPS_PROXY", proxy.adres)
    konto = smtp.wczytaj_konto(serwer_ssl.plik_konta(tmp_path))

    with pytest.raises(smtp.BladPoczty, match="403"):
        smtp.wyslij(konto, _wiadomosc_proby(), 10, serwer_ssl.kontekst_klienta())
    bez_proxy.setenv("NO_PROXY", "localhost,127.0.0.1")
    smtp.wyslij(konto, _wiadomosc_proby(), 10, serwer_ssl.kontekst_klienta())

    proxy.gniazdo.close()
    assert proxy.zadania == [f"CONNECT 127.0.0.1:{serwer_ssl.port} HTTP/1.1"]
    assert len(serwer_ssl.skrzynka.wiadomosci) == 1
    bez_proxy.setenv("HTTPS_PROXY", "socks5://127.0.0.1:1080")
    bez_proxy.delenv("NO_PROXY")
    with pytest.raises(smtp.BrakKonfiguracji, match="http://host:port"):
        smtp.proxy_for_host("poczta.example.com")


# --- szablony --------------------------------------------------------------------------------------------


@pytest.mark.parametrize("kod", sorted(wiadomosci.opisy()))
def test_szablony_jasne_z_odsylaczami_witryny(kod: str, settings: Settings) -> None:
    przyklady: dict[str, Any] = {
        "email": "anna@example.com",
        "imie": "",
        "link": "https://test.danaco-nexus.pl/new-password#token=abc",
        "waznosc": wiadomosci.czas_trwania(60),
        "czas": wiadomosci.data_czas(dt.datetime(2026, 10, 7, 12, 5, tzinfo=dt.UTC)),
        "adres_ip": "203.0.113.42",
        "urzadzenie": wiadomosci.urzadzenie(""),
        "wylogowano": True,
        "email_obecny": "stary@example.com",
        "nowy_email": "nowy@example.com",
        "nazwa_planu": "Personal Premium",
        "okres": "miesięcznie",
        "kwota": wiadomosci.kwota(10_947),
        "numer_faktury": "NEXUS-2026-0001",
        "do_kiedy": wiadomosci.data(dt.datetime(2026, 11, 7, tzinfo=dt.UTC)),
        "data_odnowienia": wiadomosci.data(dt.datetime(2026, 11, 7, tzinfo=dt.UTC)),
        "opis": "odnowienie planu Personal Premium",
        "wymaga_potwierdzenia": False,
        "email_nadawcy": "ola@example.com",
        "imie_nadawcy": "Ola",
        "temat": "Pytanie o plan",
        "tresc": "Dzień dobry,\nmam pytanie o plan.",
        "zdarzenie": "włączono weryfikację dwuetapową",
        **zmiana_dokumentow.zmienne(
            zmiana_dokumentow.Zapowiedz(dt.date(2026, 11, 1), {"regulamin": "1.4"}, ["Nowy rozdział."]),
            settings,
        ),
    }
    zmienne = {nazwa: przyklady[nazwa] for nazwa in wiadomosci.opisy()[kod]["zmienne"]}
    gotowa = wiadomosci.zbuduj(kod, settings, zmienne)
    if kod != wiadomosci.KOD_FORMULARZ:
        assert "Dzień dobry." in gotowa.tekst
    assert "{{" not in gotowa.html + gotowa.tekst and "{%" not in gotowa.html + gotowa.tekst
    assert "prefers-color-scheme" not in gotowa.html and "light dark" not in gotowa.html
    assert "https://danaco-nexus.pl/terms" in gotowa.tekst
    assert "Danaco Holding Group Sp. z o.o." in gotowa.tekst
    if "czas" in zmienne:
        assert "7 października 2026, 14:05" in gotowa.tekst


def test_obrazy_wiadomosci_leza_w_stronie_home() -> None:
    """Adresy ``/brand/e-mail/v1/*`` z szablonów mają pliki w ``strona/``, bez zależności od Nexusa."""
    katalog = product_root() / "strona" / "brand" / "e-mail" / "v1"
    uzyte: set[str] = set()
    for plik in wiadomosci.KATALOG.glob("*.html"):
        uzyte.update(re.findall(r"\{\{ zasoby \}\}/([\w./-]+)", plik.read_text(encoding="utf-8")))
    assert uzyte
    for sciezka in sorted(uzyte):
        assert (katalog / sciezka).is_file(), sciezka


def test_informacja_o_zmianie_dokumentow_bez_wyprzedzenia_raz_na_konto(settings: Settings) -> None:
    """Nowa wersja obowiązuje od publikacji: dzień obowiązywania może być dzisiejszy albo wcześniejszy."""
    dzis = dt.date(2026, 10, 12)
    z_przyszlosci = zmiana_dokumentow.Zapowiedz(
        dt.date(2026, 10, 13), {"regulamin": "1.4"}, ["Nowy rozdział."]
    )
    with pytest.raises(zmiana_dokumentow.BladZapowiedzi, match="nie może być późniejsza niż 2026-10-12"):
        zmiana_dokumentow.sprawdz(z_przyszlosci, dzis)
    zmiana_dokumentow.sprawdz(
        zmiana_dokumentow.Zapowiedz(dzis, {"regulamin": "1.4"}, ["Nowy rozdział."]), dzis
    )
    with pytest.raises(zmiana_dokumentow.BladZapowiedzi, match="Nieznane dokumenty"):
        zmiana_dokumentow.sprawdz(
            zmiana_dokumentow.Zapowiedz(dt.date(2026, 10, 12), {"cennik": "2"}, ["X"]), dzis
        )
    zapowiedz = zmiana_dokumentow.Zapowiedz(
        dt.date(2026, 10, 12), {"prywatnosc": "1.4", "regulamin": "1.4"}, ["Nowy rozdział.", " "]
    )
    zmiana_dokumentow.sprawdz(zapowiedz, dzis)

    async def przebieg() -> tuple[tuple[int, int], tuple[int, int]]:
        database = await _baza(settings)
        async with database.session() as session:
            session.add_all(
                [
                    PortalUser(email="anna@example.com", password_hash="x", name="Anna"),
                    PortalUser(email="jan@example.com", password_hash="x", active=False),
                    PortalUser(email="gosc@goscie.danaco-nexus.local", password_hash="x"),
                ]
            )
        try:
            pierwsza = await zmiana_dokumentow.zakolejkuj(database, zapowiedz, settings)
            return pierwsza, await zmiana_dokumentow.zakolejkuj(database, zapowiedz, settings)
        finally:
            await database.close()

    assert _uruchom(przebieg()) == ((1, 1), (1, 0))
    [rekord] = _uruchom(_wiadomosci(settings))
    assert rekord.odbiorca == "anna@example.com"
    assert rekord.wazna_do > dt.datetime.now(dt.UTC) + dt.timedelta(days=29)
    gotowa = wiadomosci.zbuduj(rekord.kod, settings, rekord.zmienne)
    assert gotowa.temat == "Zmiany w dokumentach Nexusa od 12 października"
    assert "regulamin 1.4 i polityka prywatności 1.4" in gotowa.tekst
    assert "Zmiany w regulaminie i polityce prywatności" in gotowa.tekst
    assert "Dzień dobry, Anna." in gotowa.tekst
    assert "https://danaco-nexus.pl/terms" in gotowa.tekst and gotowa.tekst.count("  • ") == 1
    assert "14" not in gotowa.tekst
    assert "wyprzedzeniem" not in gotowa.tekst and "wyprzedzeniem" not in gotowa.html


def test_polecenie_zmiana_dokumentow_najpierw_podglad_potem_kolejka(
    settings: Settings, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    monkeypatch.setattr(cli, "get_settings", lambda: settings)
    od = zmiana_dokumentow.dzis().isoformat()
    polecenie = ["zmiana-dokumentow", "--od", od, "--dokument", "regulamin=1.4", "--zmiana", "Nowy rozdział."]
    assert cli.main(polecenie) == 0
    assert "Podgląd" in capsys.readouterr().out and _uruchom(_wiadomosci(settings)) == []
    assert cli.main([*polecenie, "--wyslij"]) == 0
    assert "w kolejce: dodano 0, odbiorców 0" in capsys.readouterr().out
    jutro = (zmiana_dokumentow.dzis() + dt.timedelta(days=1)).isoformat()
    z_przyszlosci = ["zmiana-dokumentow", "--od", jutro, "--dokument", "regulamin=1", "--zmiana", "X"]
    assert cli.main(z_przyszlosci) == 1
    assert "od publikacji" in capsys.readouterr().err


def test_wartosci_zmiennych() -> None:
    assert wiadomosci.czas_trwania(30) == "30\u00a0minut"
    assert wiadomosci.czas_trwania(60) == "1\u00a0godzinę"
    assert wiadomosci.czas_trwania(24 * 60) == "24\u00a0godziny"
    assert wiadomosci.czas_trwania(22) == "22\u00a0minuty"
    assert wiadomosci.czas_trwania(12) == "12\u00a0minut"
    assert wiadomosci.urzadzenie("Mozilla/5.0 (X11; Linux x86_64; rv:140.0) Gecko Firefox/140.0") == (
        "Firefox na Linuksie"
    )
    assert wiadomosci.urzadzenie("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Safari/604.1") == (
        "Safari na iPhonie"
    )
    assert wiadomosci.imie("Jan Kowalski") == "Jan Kowalski"
    assert wiadomosci.imie("jan@example.com") == "" and wiadomosci.imie("x" * 41) == ""
    assert wiadomosci.nadawca(Settings(poczta_nadawca="Konto <konto@danaco-nexus.pl>"), LOGIN) == (
        "Konto <konto@danaco-nexus.pl>"
    )


# --- punkty API --------------------------------------------------------------------------------------------


@pytest.fixture
def client(settings: Settings) -> Iterator[TestClient]:
    with TestClient(create_app(settings, dzienniki=False)) as test_client:
        yield test_client


def zarejestruj(client: TestClient, email: str = "klient@example.com") -> dict[str, Any]:
    odpowiedz = client.post(
        "/api/account/registration",
        json={"email": email, "password": HASLO_KLIENTA, "name": "Jan", "zgoda": True},
        headers=HEADERS,
    )
    assert odpowiedz.status_code == 201, odpowiedz.text
    return odpowiedz.json()


def _token(rekord: WiadomoscPoczty) -> str:
    return str(rekord.zmienne["link"]).split("#token=", 1)[1]


def test_rejestracja_wysyla_potwierdzenie_a_odsylacz_potwierdza_adres(
    client: TestClient, settings: Settings
) -> None:
    zarejestruj(client)
    [rekord] = _uruchom(_wiadomosci(settings))
    assert rekord.kod == "potwierdzenie-adresu" and rekord.odbiorca == "klient@example.com"
    assert rekord.zmienne["link"].startswith("https://test.danaco-nexus.pl/confirm-address#token=")
    assert rekord.zmienne["waznosc"] == "24\u00a0godziny"

    assert client.post("/api/account/confirmation", headers=HEADERS).status_code == 202
    stary, nowy = _uruchom(_wiadomosci(settings))
    odpowiedz = client.post(
        "/api/account/confirmation/address", json={"token": _token(stary)}, headers=HEADERS
    )
    assert odpowiedz.status_code == 422 and "wygasł" in odpowiedz.json()["detail"]

    odpowiedz = client.post(
        "/api/account/confirmation/address", json={"token": _token(nowy)}, headers=HEADERS
    )
    assert odpowiedz.json() == {"ok": True, "email": "klient@example.com"}
    assert client.get("/api/account/me").json()["email_confirmed"] is True
    assert client.post("/api/account/confirmation", headers=HEADERS).status_code == 409


def test_odzyskiwanie_hasla_nie_zdradza_konta_i_ustawia_nowe_haslo(
    client: TestClient, settings: Settings
) -> None:
    zarejestruj(client)
    nieznane = client.post("/api/account/recovery", json={"email": "nikt@example.com"}, headers=HEADERS)
    znane = client.post("/api/account/recovery", json={"email": "Klient@Example.com"}, headers=HEADERS)
    assert nieznane.status_code == znane.status_code == 202 and nieznane.json() == znane.json()
    reset = [rekord for rekord in _uruchom(_wiadomosci(settings)) if rekord.kod == "reset-hasla"]
    assert len(reset) == 1 and reset[0].odbiorca == "klient@example.com"
    assert reset[0].zmienne["link"].startswith("https://test.danaco-nexus.pl/new-password#token=")
    assert reset[0].zmienne["waznosc"] == "1\u00a0godzinę" and reset[0].zmienne["adres_ip"] == "testclient"
    token = _token(reset[0])

    za_krotkie = client.post(
        "/api/account/recovery/password", json={"token": token, "password": "krotkie"}, headers=HEADERS
    )
    assert za_krotkie.status_code == 422 and "za krótkie" in za_krotkie.json()["detail"]
    nowe = client.post(
        "/api/account/recovery/password",
        json={"token": token, "password": "nowe-haslo-klienta-1"},
        headers=HEADERS,
    )
    assert nowe.json() == {"ok": True}
    assert client.get("/api/account/me").status_code == 401
    ponownie = client.post(
        "/api/account/recovery/password",
        json={"token": token, "password": "inne-haslo-klienta-2"},
        headers=HEADERS,
    )
    assert ponownie.status_code == 422
    zmiana = [rekord for rekord in _uruchom(_wiadomosci(settings)) if rekord.kod == "haslo-zmienione"]
    assert len(zmiana) == 1 and zmiana[0].zmienne["wylogowano"] is True
    logowanie = client.post(
        "/api/account/login",
        json={"email": "klient@example.com", "password": "nowe-haslo-klienta-1"},
        headers=HEADERS,
    )
    assert logowanie.status_code == 200


def test_odzyskiwanie_ma_limit_na_adres(client: TestClient) -> None:
    for _ in range(3):
        odpowiedz = client.post(
            "/api/account/recovery", json={"email": "ktos@example.com"}, headers=HEADERS
        )
        assert odpowiedz.status_code == 202
    odpowiedz = client.post("/api/account/recovery", json={"email": "ktos@example.com"}, headers=HEADERS)
    assert odpowiedz.status_code == 429 and "folder spam" in odpowiedz.json()["detail"]
    assert client.post("/api/account/recovery", json={"email": "ktos@example.com"}).status_code == 403


def test_zmiana_hasla_w_panelu_wysyla_powiadomienie(client: TestClient, settings: Settings) -> None:
    zarejestruj(client)
    odpowiedz = client.post(
        "/api/account/password",
        json={"current_password": HASLO_KLIENTA, "new_password": "nowe-haslo-klienta-1"},
        headers={**HEADERS, "User-Agent": "Mozilla/5.0 (Windows NT 10.0) Chrome/140.0 Safari/537.36"},
    )
    assert odpowiedz.status_code == 200
    zmiana = [rekord for rekord in _uruchom(_wiadomosci(settings)) if rekord.kod == "haslo-zmienione"]
    assert zmiana[0].zmienne["wylogowano"] is False and zmiana[0].zmienne["urzadzenie"] == "Chrome na Windows"


async def _konto(settings: Settings, email: str) -> uuid.UUID:
    database = Database(settings.database_url)
    async with database.session() as session:
        konto_id = await session.scalar(select(PortalUser.id).where(PortalUser.email == email))
    await database.close()
    assert konto_id is not None
    return konto_id


def test_usuniecie_konta_wymaga_slowa_i_hasla_i_wysyla_wiadomosc(
    client: TestClient, settings: Settings
) -> None:
    zarejestruj(client)
    konto_id = _uruchom(_konto(settings, "klient@example.com"))
    bez_slowa = client.request(
        "DELETE", "/api/account", json={"password": HASLO_KLIENTA, "potwierdzenie": "tak"}, headers=HEADERS
    )
    assert bez_slowa.status_code == 422 and "USUWAM" in bez_slowa.json()["detail"]
    zle_haslo = client.request(
        "DELETE",
        "/api/account",
        json={"password": "zle-haslo-klienta", "potwierdzenie": "USUWAM"},
        headers=HEADERS,
    )
    assert zle_haslo.status_code == 401

    odpowiedz = client.request(
        "DELETE", "/api/account", json={"password": HASLO_KLIENTA, "potwierdzenie": "usuwam"}, headers=HEADERS
    )
    assert odpowiedz.json() == {"ok": True}
    assert client.get("/api/account/session").json() == {"konto": None}
    usuniete = [rekord for rekord in _uruchom(_wiadomosci(settings)) if rekord.kod == "konto-usuniete"]
    assert usuniete[0].odbiorca == "klient@example.com" and usuniete[0].zmienne["imie"] == "Jan"

    async def stan() -> tuple[PortalUser | None, UsuniecieSync | None]:
        database = Database(settings.database_url)
        async with database.session() as session:
            wynik = (await session.get(PortalUser, konto_id), await session.get(UsuniecieSync, konto_id))
        await database.close()
        return wynik

    konto, sync = _uruchom(stan())
    assert konto is None and sync is not None


def test_usuniecie_konczy_odnawiany_plan_natychmiast_a_bez_stripe_zostawia_konto(
    client: TestClient, settings: Settings
) -> None:
    """Usunięcie konta: bez okresu karencji; odnawiany plan kończy się w Stripe przed usunięciem konta."""
    zarejestruj(client)
    konto_id = _uruchom(_konto(settings, "klient@example.com"))
    usun = {"password": HASLO_KLIENTA, "potwierdzenie": "USUWAM"}

    async def dodaj(*rekordy: Any) -> None:
        database = Database(settings.database_url)
        async with database.session() as session:
            session.add_all(rekordy)
        await database.close()

    async def anuluj_na_koniec() -> None:
        database = Database(settings.database_url)
        async with database.session() as session:
            await session.execute(update(Subskrypcja).values(anuluj_na_koniec=True))
        await database.close()

    _uruchom(
        dodaj(
            Subskrypcja(
                uzytkownik=str(konto_id),
                plan_kod="professional",
                status=STATUS_AKTYWNA,
                okres="miesiac",
                stripe_customer_id="cus_test",
                stripe_subscription_id="sub_test",
            )
        )
    )
    # Bez klienta Stripe (brak klucza) subskrypcji nie da się zakończyć, więc konto zostaje.
    odpowiedz = client.request("DELETE", "/api/account", json=usun, headers=HEADERS)
    assert odpowiedz.status_code in (400, 502, 503), odpowiedz.text
    assert client.get("/api/account/me").status_code == 200

    class StripeKonczacy:
        def __init__(self) -> None:
            self.zakonczone: list[str] = []

        async def pobierz_subskrypcje(self, identyfikator: str) -> dict[str, Any]:
            return {"id": identyfikator, "status": "active"}

        async def anuluj_subskrypcje(self, identyfikator: str) -> dict[str, Any]:
            self.zakonczone.append(identyfikator)
            return {}

    stripe = StripeKonczacy()
    client.app.state.platnosci_klient = stripe  # type: ignore[attr-defined]
    # Także z już złożoną rezygnacją: subskrypcja kończy się teraz, nie z końcem okresu.
    _uruchom(anuluj_na_koniec())
    odpowiedz = client.request("DELETE", "/api/account", json=usun, headers=HEADERS)
    assert odpowiedz.status_code == 200, odpowiedz.text
    assert stripe.zakonczone == ["sub_test"]


def test_proces_roboczy_wysyla_wiadomosc_zaraz_po_rejestracji(
    serwer_ssl: SerwerSmtp, settings: Settings, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv("SSL_CERT_FILE", str(serwer_ssl.cert))
    settings = settings.model_copy(
        update={"poczta_plik": serwer_ssl.plik_konta(tmp_path), "poczta_odstep_s": 60.0}
    )
    with TestClient(create_app(settings, dzienniki=False)) as test_client:
        zarejestruj(test_client)
        koniec = time.monotonic() + 10
        while not serwer_ssl.skrzynka.wiadomosci and time.monotonic() < koniec:
            time.sleep(0.05)
    [(_koperta, odbiorcy, tresc)] = serwer_ssl.skrzynka.wiadomosci
    assert odbiorcy == ["klient@example.com"] and tresc["Subject"] == "Potwierdź adres e-mail w Danaco Nexus"
    assert "https://test.danaco-nexus.pl/confirm-address#token=" in tresc.get_body(("plain",)).get_content()


async def _zakolejkuj_raz_wspolbieznie(settings: Settings, powtorzenia: int) -> list[bool]:
    database = await _baza(settings)
    zmienne = {"email": "anna@example.com", "imie": "Anna", "czas": "7 października 2026"}
    try:
        return list(
            await asyncio.gather(
                *(
                    kolejka.zakolejkuj_raz(
                        database, "zdarzenie-1", "konto-usuniete", "anna@example.com", zmienne
                    )
                    for _ in range(powtorzenia)
                )
            )
        )
    finally:
        await database.close()


def test_zdarzenie_o_tym_samym_kluczu_daje_jedna_wiadomosc(settings: Settings) -> None:
    wyniki = _uruchom(_zakolejkuj_raz_wspolbieznie(settings, 4))

    assert wyniki.count(True) == 1
    [rekord] = _uruchom(_wiadomosci(settings))
    assert rekord.klucz == "zdarzenie-1"


# --- wiadomości dodatkowe (przełącznik, domyślnie wyłączony) ---------------------------------------------


def _zaloguj_z(client: TestClient, agent: str, adres: str) -> None:
    odpowiedz = client.post(
        "/api/account/login",
        json={"email": "klient@example.com", "password": HASLO_KLIENTA},
        headers={**HEADERS, "User-Agent": agent, "X-Forwarded-For": adres},
    )
    assert odpowiedz.status_code == 200, odpowiedz.text


def test_nowe_logowanie_bez_przelacznika_nie_wysyla_nic(client: TestClient, settings: Settings) -> None:
    zarejestruj(client)
    _zaloguj_z(client, "Mozilla/5.0 (Windows NT 10.0) Chrome/140.0 Safari/537.36", "203.0.113.5")
    assert [r.kod for r in _uruchom(_wiadomosci(settings)) if r.kod == "nowe-logowanie"] == []


def test_nowe_logowanie_z_przelacznikiem_pomija_pierwsze_i_zna_urzadzenie(settings: Settings) -> None:
    ustawienia = settings.model_copy(update={"poczta_wiadomosci_dodatkowe": True})
    with TestClient(create_app(ustawienia, dzienniki=False)) as client:
        # Rejestracja zapisuje pierwsze urządzenie i niczego nie wysyła.
        zarejestruj(client)
        assert [r for r in _uruchom(_wiadomosci(ustawienia)) if r.kod == "nowe-logowanie"] == []
        firefox = "Mozilla/5.0 (X11; Linux x86_64) Firefox/140.0"
        _zaloguj_z(client, firefox, "127.0.0.1")
        wyslane = [r for r in _uruchom(_wiadomosci(ustawienia)) if r.kod == "nowe-logowanie"]
        assert len(wyslane) == 1 and wyslane[0].zmienne["urzadzenie"] == "Firefox na Linuksie"
        _zaloguj_z(client, firefox, "127.0.0.1")
        assert len([r for r in _uruchom(_wiadomosci(ustawienia)) if r.kod == "nowe-logowanie"]) == 1

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
