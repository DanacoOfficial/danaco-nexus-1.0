# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           tools/nexus/mail/dispatch_sample.py
# Responsibility:   Implements dispatch_sample.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Próba korespondencji stałej: każda wiadomość z przykładowymi zmiennymi — kontrola treści i wysyłka testowa.

Przykłady zmiennych pochodzą z ``messages.json`` (generator ``build.py``), a wiadomość składa ten
sam kod co w produkcji: ``korespondencja.zbuduj`` i ``poczta_portalu.zloz_wiadomosc``. Temat dostaje
przedrostek „[Próba]”.

    python3 narzedzia/mail/dispatch_sample.py --sprawdz
        kontrola wszystkich wiadomości bez wysyłki; kod 1, gdy któraś ma usterkę
    python3 narzedzia/mail/dispatch_sample.py --do proba@example.com --port 1025
        wysyłka do lokalnego serwera testowego (mailpit) na 127.0.0.1
    python3 narzedzia/mail/dispatch_sample.py --do skrzynka-testowa@… --przez-portal
        wysyłka drogą produkcji — kontem systemowym z konfiguracji środowiska (NEXUS_*),
        uruchamiana na przedsionku przez operatora; opis w dokumentacja/mail/list-control.md

Bez ``--przez-portal`` narzędzie łączy się wyłącznie z serwerem na pętli zwrotnej (127.0.0.1, ::1)
i bez uwierzytelnienia — do mailpit. Innego hosta odrzuca, żeby próba nie wyszła poza serwer.
"""

from __future__ import annotations

import argparse
import html
import ipaddress
import re
import smtplib
import sys
from dataclasses import dataclass, field, replace
from pathlib import Path
from typing import Any

KORZEN = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(KORZEN / "services" / "nexus-api"))

from nexus.portal import correspondence as korespondencja  # noqa: E402 - pakiet backendu po dopisaniu ścieżki
from nexus.portal.correspondence import Wiadomosc  # noqa: E402
from nexus.portal.mail_portal import zloz_wiadomosc  # noqa: E402
from nexus.portal.settings import REPLY_TO_DOMYSLNY, PortalSettings  # noqa: E402

PRZEDROSTEK = "[Próba] "
NADAWCA = "Danaco Nexus <noreply@danaco-nexus.pl>"
#: Zdania, które nie mogą wrócić do korespondencji (lista kontrolna, rozdz. 3).
ZAKAZANE = ("kwotę wybierasz Ty", "węższy zakres", "węższym zakresie", "część usługi wykonaną")
# Resztka szablonu to wstawienie albo znacznik Jinja — nie klamry arkusza stylów w HTML.
_SKLADNIA = re.compile(r"\{\{\s*[A-Za-z_]|\{%-?\s*(?:if|elif|else|endif|for|endfor)\b")
_ODSYLACZ = re.compile(r'href="([^"]+)"')


@dataclass
class Wynik:
    """Wynik kontroli jednej wiadomości."""

    kod: str
    temat: str
    usterki: list[str] = field(default_factory=list)


def ustawienia(firma_adres: str, firma_rejestr: str) -> PortalSettings:
    """Ustawienia portalu dla próby; dane firmy z argumentów (domyślnie przykłady z generatora)."""
    return PortalSettings(
        public_url="https://danaco-nexus.pl",
        mail_sender="dziennik",
        mail_from="",
        mail_konto="",
        mail_konto_plik="",
        contact_attempts=5,
        firma_adres=firma_adres,
        firma_rejestr=firma_rejestr,
    )


def przyklady(kod: str) -> dict[str, Any]:
    """Przykładowe wartości zmiennych wiadomości z ``messages.json``."""
    return {nazwa: opis["przyklad"] for nazwa, opis in korespondencja.metadane()[kod]["zmienne"].items()}


def zbuduj(kod: str, portal: PortalSettings) -> Wiadomosc:
    """Wiadomość z przykładami i przedrostkiem próby w temacie."""
    wiadomosc = korespondencja.zbuduj(kod, portal, **przyklady(kod))
    return replace(wiadomosc, temat=PRZEDROSTEK + wiadomosc.temat)


def sprawdz(wiadomosc: Wiadomosc, portal: PortalSettings) -> list[str]:
    """Usterki treści: resztki składni szablonu, odsyłacze bez https, brak danych firmy, zakazane zdania."""
    usterki: list[str] = []
    czytelne = {"tekst": _czytelny(wiadomosc.tekst), "html": _czytelny(html.unescape(wiadomosc.html))}
    for nazwa, tresc in (("temat", wiadomosc.temat), ("tekst", wiadomosc.tekst), ("html", wiadomosc.html)):
        if _SKLADNIA.search(tresc):
            usterki.append(f"{nazwa}: niewypełniona składnia szablonu")
        for zdanie in ZAKAZANE:
            if zdanie in _czytelny(html.unescape(tresc)):
                usterki.append(f"{nazwa}: zakazane zdanie „{zdanie}”")
    for adres in _ODSYLACZ.findall(wiadomosc.html):
        if not adres.startswith(("https://", "mailto:")):
            usterki.append(f"html: odsyłacz bez https — {adres[:60]}")
    for nazwa, wartosc in (
        ("firma_nazwa", portal.firma_nazwa),
        ("firma_adres", portal.firma_adres),
        ("firma_rejestr", portal.firma_rejestr),
    ):
        if wartosc and any(_czytelny(wartosc) not in tresc for tresc in czytelne.values()):
            usterki.append(f"stopka bez {nazwa}")
    if len(wiadomosc.temat) > 120:
        usterki.append(f"temat ma {len(wiadomosc.temat)} znaków")
    return usterki


def _czytelny(tekst: str) -> str:
    """Tekst do porównań: twarde i wąskie spacje jako zwykłe (typografia wiadomości je wstawia)."""
    return tekst.replace("\u00a0", " ").replace("\u202f", " ")


def host_lokalny(host: str) -> bool:
    try:
        return ipaddress.ip_address(host).is_loopback
    except ValueError:
        return host == "localhost"


def wyslij_smtp(wiadomosci: list[Wiadomosc], odbiorca: str, host: str, port: int) -> None:
    """Wysyłka do lokalnego serwera testowego bez uwierzytelnienia (mailpit)."""
    with smtplib.SMTP(host, port, timeout=15) as polaczenie:
        for wiadomosc in wiadomosci:
            polaczenie.send_message(zloz_wiadomosc(wiadomosc, odbiorca, NADAWCA, REPLY_TO_DOMYSLNY))


def wyslij_przez_portal(wiadomosci: list[Wiadomosc], odbiorca: str) -> None:
    """Wysyłka drogą produkcji: nadawca portalu z konfiguracji środowiska (konto systemowe)."""
    from nexus.config import Settings
    from nexus.portal import mail_portal as poczta_portalu
    from nexus.portal.settings import portal_settings

    settings = Settings()
    portal = portal_settings(settings)
    for wiadomosc in wiadomosci:
        poczta_portalu.wyslij(settings, portal, odbiorca, wiadomosc)


def main(argumenty: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Próba korespondencji stałej Danaco Nexus.")
    parser.add_argument("--sprawdz", action="store_true", help="tylko kontrola treści, bez wysyłki")
    parser.add_argument("--do", default="", help="adres skrzynki testowej")
    parser.add_argument("--host", default="127.0.0.1", help="serwer SMTP na pętli zwrotnej (mailpit)")
    parser.add_argument("--port", type=int, default=1025)
    parser.add_argument("--przez-portal", action="store_true", help="wysyłka kontem systemowym ze środowiska")
    parser.add_argument("--kody", default="", help="wybrane wiadomości, po przecinku (domyślnie wszystkie)")
    wszystkie = korespondencja.metadane()
    parser.add_argument("--firma-adres", default=_przyklad_wspolny("firma_adres"))
    parser.add_argument("--firma-rejestr", default=_przyklad_wspolny("firma_rejestr"))
    opcje = parser.parse_args(argumenty)

    kody = [kod.strip() for kod in opcje.kody.split(",") if kod.strip()] or list(wszystkie)
    nieznane = sorted(set(kody) - set(wszystkie))
    if nieznane:
        parser.error(f"nieznane wiadomości: {', '.join(nieznane)}")
    portal = ustawienia(opcje.firma_adres, opcje.firma_rejestr)
    wiadomosci = [zbuduj(kod, portal) for kod in kody]
    wyniki = [Wynik(w.kod, w.temat, sprawdz(w, portal)) for w in wiadomosci]
    for wynik in wyniki:
        stan = "OK" if not wynik.usterki else "; ".join(wynik.usterki)
        print(f"{wynik.kod:32} {stan}")
    bledne = sum(1 for wynik in wyniki if wynik.usterki)
    print(f"Wiadomości: {len(wyniki)}, z usterkami: {bledne}.")
    if opcje.sprawdz or bledne:
        return 1 if bledne else 0
    if not opcje.do:
        parser.error("podaj --do z adresem skrzynki testowej albo użyj --sprawdz")
    if opcje.przez_portal:
        wyslij_przez_portal(wiadomosci, opcje.do)
    else:
        if not host_lokalny(opcje.host):
            parser.error("bez --przez-portal próba idzie tylko na serwer na pętli zwrotnej (mailpit)")
        wyslij_smtp(wiadomosci, opcje.do, opcje.host, opcje.port)
    print(f"Wysłano {len(wiadomosci)} wiadomości na {opcje.do}.")
    return 0


def _przyklad_wspolny(nazwa: str) -> str:
    """Przykład zmiennej wspólnej z generatora (dane firmy do stopki)."""
    sys.path.insert(0, str(Path(__file__).resolve().parent))
    from content import WSPOLNE

    return str(WSPOLNE[nazwa][1])


if __name__ == "__main__":
    raise SystemExit(main())

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
