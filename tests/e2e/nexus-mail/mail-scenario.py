#!/usr/bin/env python3
# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           tests/e2e/nexus-mail/mail-scenario.py
# Responsibility:   Implements mail-scenario.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Scenariusz poczty produkcyjnej Nexus Mail dla testu dymnego wydania i E2E platformy.

Sprawdza to, czego nie widzi test HTTP: nasłuchy poczty hosta (SMTP 25, 465, 587, IMAP 143 i 993, POP3S 995,
ManageSieve 4190), brak otwartego przekaźnika, rejestrację klientów Nexus Mail w Nexus Home i adresy
publiczne za serwerem Caddy.
Gdy istnieje plik konta testowego, dodatkowo wysyła wiadomość i odbiera ją przez IMAP (pełna droga:
uwierzytelnienie hasłem aplikacji, kolejka, doręczenie lokalne).

  mail-scenario.py [--host mail.danaco-nexus.pl] [--dym]

--dym pomija krok z kontem testowym (dym nie zmienia danych). Kod wyjścia: 0 — bez błędów (kroki pominięte
są wymienione), 1 — co najmniej jeden błąd. Moduł można zaimportować: ``uruchom(ustawienia)`` zwraca listę
``(stan, nazwa, szczegoly)``, gdzie stan to ``OK``, ``BLAD`` albo ``POMINIETY``.

Plik konta testowego (``DANACO_NEXUS_1_MAIL_E2E_ACCOUNT``, domyślnie
``$DANACO_NEXUS_1_SECRETS_DIR/nexus-mail/e2e-konto.json``, prawa 0600):
``{"adres": "...", "haslo": "..."}``,
hasło aplikacji skrzynki założonej do prób. Wartości nie są nigdzie wypisywane.
"""

from __future__ import annotations

import argparse
import imaplib
import json
import os
import poplib
import smtplib
import socket
import ssl
import sys
import time
import urllib.error
import urllib.request
import uuid
from dataclasses import dataclass, field
from pathlib import Path

Wynik = tuple[str, str, str]

KONTO_DOMYSLNE = os.path.join(os.environ.get("DANACO_NEXUS_1_SECRETS_DIR", ""), "nexus-mail/e2e-konto.json")
CZAS = 20


@dataclass
class Ustawienia:
    host: str = "mail.danaco-nexus.pl"
    adres_ip: str = "127.0.0.1"
    adres_www: str = "https://poczta.danaco-nexus.pl"
    home: str = "https://danaco-nexus.pl"
    klienci_home: tuple[str, ...] = (
        "nexus-mail-web",
        "nexus-mail-account-center",
        "nexus-mail-admin",
        "nexus-mail-mobile",
    )
    dym: bool = False
    konto: str = field(default_factory=lambda: os.environ.get("DANACO_NEXUS_1_MAIL_E2E_ACCOUNT", KONTO_DOMYSLNE))


def _cel(ustawienia: Ustawienia) -> str:
    """Cel połączeń: pętla zwrotna na hoście, inaczej nazwa hosta poczty (SNI i certyfikat)."""
    return ustawienia.adres_ip if ustawienia.adres_ip.startswith("127.") else ustawienia.host


def _tls(ustawienia: Ustawienia) -> ssl.SSLContext:
    kontekst = ssl.create_default_context()
    # Z samego hosta po 127.0.0.1 certyfikat wystawiony na nazwę hosta poczty nie pasuje do adresu.
    if ustawienia.adres_ip.startswith("127."):
        kontekst.check_hostname = False
        kontekst.verify_mode = ssl.CERT_NONE
    return kontekst


def _krok(wyniki: list[Wynik], nazwa: str, sprawdzenie) -> None:
    try:
        szczegoly = sprawdzenie()
        wyniki.append(("OK", nazwa, str(szczegoly or "")))
    except Exception as blad:  # każdy błąd kroku jest wynikiem, nie przerwaniem scenariusza
        wyniki.append(("BLAD", nazwa, f"{type(blad).__name__}: {blad}"))


def _smtp(ustawienia: Ustawienia, port: int, *, tls_od_razu: bool, starttls: bool):
    kontekst = _tls(ustawienia)
    if tls_od_razu:
        polaczenie = smtplib.SMTP_SSL(_cel(ustawienia), port, context=kontekst, timeout=CZAS)
    else:
        polaczenie = smtplib.SMTP(_cel(ustawienia), port, timeout=CZAS)
    polaczenie.ehlo("scenariusz-poczty.invalid")
    if starttls:
        if not polaczenie.has_extn("starttls"):
            raise RuntimeError("serwer nie oferuje STARTTLS")
        polaczenie.starttls(context=kontekst)
        polaczenie.ehlo("scenariusz-poczty.invalid")
    return polaczenie


def uruchom(ustawienia: Ustawienia) -> list[Wynik]:
    wyniki: list[Wynik] = []
    ip = _cel(ustawienia)

    def smtp_port(port: int, tls_od_razu: bool = False, starttls: bool = False):
        def sprawdz():
            polaczenie = _smtp(ustawienia, port, tls_od_razu=tls_od_razu, starttls=starttls)
            polaczenie.quit()
            return f"port {port}: {'TLS' if tls_od_razu or starttls else 'zwykły'}"

        return sprawdz

    _krok(wyniki, "SMTP 25 (MX, STARTTLS)", smtp_port(25, starttls=True))
    _krok(wyniki, "SMTP 465 (TLS od razu)", smtp_port(465, tls_od_razu=True))
    _krok(wyniki, "SMTP 587 (STARTTLS)", smtp_port(587, starttls=True))

    def przekaznik():
        polaczenie = _smtp(ustawienia, 25, tls_od_razu=False, starttls=True)
        try:
            kod, _ = polaczenie.mail("przekaznik@nexus-mail-test.invalid")
            if kod != 250:
                return f"MAIL FROM odrzucone ({kod})"
            kod, odpowiedz = polaczenie.rcpt("ofiara@example.org")
            if kod < 500 and kod != 454:
                raise RuntimeError(f"RCPT do obcej domeny przyjęty ({kod}) — otwarty przekaźnik")
            return f"RCPT do obcej domeny odrzucony ({kod})"
        finally:
            polaczenie.close()

    _krok(wyniki, "brak otwartego przekaźnika na porcie 25", przekaznik)

    def imap_tls():
        polaczenie = imaplib.IMAP4_SSL(ip, 993, ssl_context=_tls(ustawienia), timeout=CZAS)
        polaczenie.logout()
        return "IMAPS 993 odpowiada"

    _krok(wyniki, "IMAP 993 (TLS od razu)", imap_tls)

    def imap_starttls():
        polaczenie = imaplib.IMAP4(ip, 143, timeout=CZAS)
        try:
            if "STARTTLS" not in polaczenie.capabilities:
                raise RuntimeError("IMAP 143 nie oferuje STARTTLS")
            if "LOGINDISABLED" not in polaczenie.capabilities:
                raise RuntimeError("IMAP 143 pozwala na logowanie przed STARTTLS")
        finally:
            polaczenie.logout()
        return "STARTTLS oferowany, logowanie przed nim wyłączone"

    _krok(wyniki, "IMAP 143 (STARTTLS, bez logowania jawnym tekstem)", imap_starttls)

    def pop3():
        polaczenie = poplib.POP3_SSL(ip, 995, context=_tls(ustawienia), timeout=CZAS)
        powitanie = polaczenie.getwelcome().decode(errors="replace")
        polaczenie.quit()
        if not powitanie.startswith("+OK"):
            raise RuntimeError("POP3S nie przywitał się +OK")
        return "POP3S 995 odpowiada"

    _krok(wyniki, "POP3 995 (TLS od razu)", pop3)

    def managesieve():
        with socket.create_connection((ip, 4190), timeout=CZAS) as gniazdo:
            powitanie = gniazdo.recv(4096).decode(errors="replace")
        if "IMPLEMENTATION" not in powitanie.upper():
            raise RuntimeError("ManageSieve nie przedstawił się")
        if "STARTTLS" not in powitanie.upper():
            raise RuntimeError("ManageSieve nie oferuje STARTTLS")
        return "ManageSieve 4190 oferuje STARTTLS"

    _krok(wyniki, "ManageSieve 4190", managesieve)

    def zadanie(adres: str, *, bez_przekierowan: bool = False) -> tuple[int, str]:
        class BezPrzekierowan(urllib.request.HTTPRedirectHandler):
            def redirect_request(self, *argumenty, **nazwane):  # noqa: ANN002, ANN003
                return None

        otwieracz = urllib.request.build_opener(
            BezPrzekierowan if bez_przekierowan else urllib.request.HTTPRedirectHandler
        )
        try:
            with otwieracz.open(urllib.request.Request(adres, method="GET"), timeout=CZAS) as odpowiedz:
                return odpowiedz.status, odpowiedz.headers.get("location", "")
        except urllib.error.HTTPError as blad:
            return blad.code, blad.headers.get("location", "")

    for sciezka in ("/signed-out", "/ustawienia/signed-out", "/admin/signed-out"):

        def przez_caddy(sciezka: str = sciezka):
            kod, _ = zadanie(ustawienia.adres_www + sciezka)
            if kod != 200:
                raise RuntimeError(f"HTTP {kod}")
            return "200"

        _krok(wyniki, f"Caddy {sciezka}", przez_caddy)

    def jmap():
        kod, _ = zadanie(ustawienia.adres_www + "/.well-known/jmap", bez_przekierowan=True)
        if kod not in (301, 302, 307, 308, 401):
            raise RuntimeError(f"HTTP {kod}")
        return f"HTTP {kod}"

    _krok(wyniki, "Caddy /.well-known/jmap", jmap)

    for klient in ustawienia.klienci_home:

        def rejestracja(klient: str = klient):
            adres = (
                f"{ustawienia.home}/oauth/authorize?response_type=code&client_id={klient}"
                f"&redirect_uri={ustawienia.adres_www}/auth/callback&scope=openid%20nexus.mail"
                "&state=scenariusz&code_challenge=E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM&code_challenge_method=S256"
            )
            kod, _ = zadanie(adres, bez_przekierowan=True)
            if kod == 400:
                raise RuntimeError("Home odrzuca klienta (brak wpisu w DANACO_NEXUS_1_HOME_OIDC_ADDRESSES_CLIENTS)")
            return f"HTTP {kod}"

        _krok(wyniki, f"klient Home {klient}", rejestracja)

    if ustawienia.dym:
        wyniki.append(("POMINIETY", "wysyłka i odbiór wiadomości", "dym nie zmienia danych"))
        return wyniki
    konto = Path(ustawienia.konto)
    if not konto.is_file():
        wyniki.append(("POMINIETY", "wysyłka i odbiór wiadomości", f"brak pliku konta testowego {konto}"))
        return wyniki

    def obieg():
        dane = json.loads(konto.read_text(encoding="utf-8"))
        adres, haslo = str(dane["adres"]), str(dane["haslo"])
        znacznik = uuid.uuid4().hex
        wiadomosc = (
            f"From: {adres}\r\nTo: {adres}\r\nSubject: scenariusz {znacznik}\r\n"
            f"Message-ID: <{znacznik}@scenariusz.invalid>\r\n\r\nObieg próbny.\r\n"
        )
        polaczenie = _smtp(ustawienia, 587, tls_od_razu=False, starttls=True)
        polaczenie.login(adres, haslo)
        polaczenie.sendmail(adres, [adres], wiadomosc)
        polaczenie.quit()
        koniec = time.monotonic() + 60
        while time.monotonic() < koniec:
            odbior = imaplib.IMAP4_SSL(ip, 993, ssl_context=_tls(ustawienia), timeout=CZAS)
            try:
                odbior.login(adres, haslo)
                odbior.select("INBOX")
                _, numery = odbior.search(None, "HEADER", "Message-ID", f"<{znacznik}@scenariusz.invalid>")
                if numery and numery[0]:
                    for numer in numery[0].split():
                        odbior.store(numer, "+FLAGS", "\\Deleted")
                    odbior.expunge()
                    return "wiadomość doręczona i usunięta"
            finally:
                odbior.logout()
            time.sleep(3)
        raise RuntimeError("wiadomość nie dotarła do skrzynki w 60 s")

    _krok(wyniki, "wysyłka i odbiór wiadomości kontem testowym", obieg)
    return wyniki


def main(argumenty: list[str]) -> int:
    parser = argparse.ArgumentParser(
        description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter
    )
    parser.add_argument("--host", default="mail.danaco-nexus.pl")
    parser.add_argument("--adres-ip", default="127.0.0.1")
    parser.add_argument("--dym", action="store_true")
    opcje = parser.parse_args(argumenty)
    wyniki = uruchom(Ustawienia(host=opcje.host, adres_ip=opcje.adres_ip, dym=opcje.dym))
    for stan, nazwa, szczegoly in wyniki:
        print(f"{stan:9} {nazwa}" + (f" — {szczegoly}" if szczegoly else ""))
    return 1 if any(stan == "BLAD" for stan, _, _ in wyniki) else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
