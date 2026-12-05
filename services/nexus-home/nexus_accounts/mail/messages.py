# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/nexus_accounts/mail/messages.py
# Responsibility:   Implements messages.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Szablony wiadomości systemowych (Jinja2) i złożenie wiadomości ``multipart/alternative``.

Szablony w ``templates/`` pochodzą z korespondencji stałej Nexusa (``nexus/code/tools/mail``) w jasnym
motywie; ``messages.json`` podaje temat i zamknięty zestaw zmiennych każdej wiadomości. Brak zmiennej
albo zmienna spoza zestawu to błąd, a nie pusty tekst w wysłanej wiadomości (``StrictUndefined``).
"""

from __future__ import annotations

import json
from dataclasses import dataclass
from email.message import EmailMessage
from email.utils import formataddr, formatdate, make_msgid, parseaddr
from functools import lru_cache
from pathlib import Path
from typing import Any

from jinja2 import Environment, FileSystemLoader, StrictUndefined

from nexus_home.config import Settings
from nexus_home.message_format import MIESIACE as MIESIACE
from nexus_home.message_format import NBSP as NBSP
from nexus_home.message_format import STREFA as STREFA
from nexus_home.message_format import data as data
from nexus_home.message_format import data_czas as data_czas
from nexus_home.message_format import kwota as kwota

KATALOG = Path(__file__).with_name("templates")
#: Kod wiadomości (klucz w danych) → nazwa pliku szablonu bez rozszerzenia.
PLIKI_SZABLONOW = {
    "_makra": "_macros",
    "_uklad": "_layout",
    "dostep-konczy-sie": "access-ends",
    "dostep-wyczerpany": "access-exhausted",
    "haslo-zmienione": "password-changed",
    "konto-odblokowane": "account-unlocked",
    "konto-usuniete": "account-deleted",
    "konto-zablokowane": "account-blocked",
    "nowe-logowanie": "new-login",
    "odnowienie-zapowiedz": "renewal-announcement",
    "plan-aktywny": "plan-active",
    "plan-wznowiony": "plan-resumed",
    "platnosc-nieudana": "payment-failed",
    "platnosc-przyjeta": "payment-accepted",
    "potwierdzenie-adresu": "confirmation-address",
    "reset-hasla": "reset-passwords",
    "rezygnacja-przyjeta": "cancellation-accepted",
    "wiadomosc-z-formularza": "message-with-form",
    "zabezpieczenia-zmienione": "safeguards-changed",
    "zmiana-adresu-potwierdz": "change-address-confirm",
    "zmiana-adresu-prosba": "change-address-request",
    "zmiana-adresu-wykonana": "change-address-done",
    "zmiana-dokumentow": "change-documents",
}
#: Obrazy i kroje wiadomości: katalog wersjonowany, serwowany przez stronę Home (``strona/brand/e-mail/v1``).
ZASOBY = "/brand/e-mail/v1"
NAZWA_NADAWCY = "Danaco Nexus"

KOD_POTWIERDZENIE = "potwierdzenie-adresu"
KOD_ODZYSKIWANIE = "reset-hasla"
KOD_HASLO_ZMIENIONE = "haslo-zmienione"
KOD_ZABEZPIECZENIA_ZMIENIONE = "zabezpieczenia-zmienione"
KOD_KONTO_USUNIETE = "konto-usuniete"
KOD_KONTO_ZABLOKOWANE = "konto-zablokowane"
KOD_KONTO_ODBLOKOWANE = "konto-odblokowane"
KOD_ZMIANA_ADRESU_POTWIERDZ = "zmiana-adresu-potwierdz"
KOD_ZMIANA_ADRESU_PROSBA = "zmiana-adresu-prosba"
KOD_ZMIANA_ADRESU_WYKONANA = "zmiana-adresu-wykonana"
KOD_NOWE_LOGOWANIE = "nowe-logowanie"
KOD_FORMULARZ = "wiadomosc-z-formularza"
#: Wiadomości, na które odpowiedź ma iść do autora, a nie na adres pomocy: kod → zmienna z jego adresem.
ODPOWIEDZ_DO_ZMIENNEJ = {KOD_FORMULARZ: "email_nadawcy"}


class BladSzablonu(ValueError):
    """Nieznana wiadomość albo zmienne niezgodne z jej szablonem."""


@dataclass(frozen=True)
class Wiadomosc:
    kod: str
    temat: str
    tekst: str
    html: str


_HTML = Environment(loader=FileSystemLoader(KATALOG), autoescape=True, undefined=StrictUndefined)
_TEKST = Environment(
    loader=FileSystemLoader(KATALOG), autoescape=False, undefined=StrictUndefined, keep_trailing_newline=True
)


@lru_cache
def opisy() -> dict[str, dict[str, Any]]:
    dane = json.loads((KATALOG / "messages.json").read_text(encoding="utf-8"))
    return {pozycja["kod"]: pozycja for pozycja in dane["wiadomosci"]}


def sprawdz_zmienne(kod: str, zmienne: dict[str, Any]) -> None:
    opis = opisy().get(kod)
    if opis is None:
        raise BladSzablonu(f"Nieznana wiadomość: {kod}.")
    wymagane = set(opis["zmienne"])
    brak, nadmiar = sorted(wymagane - set(zmienne)), sorted(set(zmienne) - wymagane)
    if brak or nadmiar:
        raise BladSzablonu(f"Wiadomość {kod}: brak zmiennych {brak}, zbędne {nadmiar}.")


def adres_etapu(settings: Settings) -> str:
    """Początek odsyłaczy z tokenami: adres etapu (``public_url``), bez niego — witryna."""
    return (settings.public_url or settings.poczta_adres_witryny).rstrip("/")


def email_pomocy(settings: Settings) -> str:
    return parseaddr(settings.poczta_odpowiedz_do)[1] or "support@danaco-nexus.pl"


def wspolne(settings: Settings) -> dict[str, str]:
    witryna = settings.poczta_adres_witryny
    return {
        "zasoby": f"{witryna}{ZASOBY}",
        "adres_portalu": witryna,
        "link_regulaminu": f"{settings.poczta_adres_dokumentow}/terms",
        "link_prywatnosci": f"{settings.poczta_adres_dokumentow}/privacy",
        "link_odzyskiwania": f"{adres_etapu(settings)}/recover-password",
        "link_planow": f"{adres_etapu(settings)}/account/plans",
        "email_pomocy": email_pomocy(settings),
        "firma_nazwa": settings.poczta_firma_nazwa,
        "firma_adres": settings.poczta_firma_adres,
        "firma_rejestr": settings.poczta_firma_rejestr,
    }


def zbuduj(kod: str, settings: Settings, zmienne: dict[str, Any]) -> Wiadomosc:
    sprawdz_zmienne(kod, zmienne)
    kontekst = {**wspolne(settings), **zmienne}
    tekst = {
        nazwa: wartosc.replace(NBSP, " ") if isinstance(wartosc, str) else wartosc
        for nazwa, wartosc in kontekst.items()
    }
    return Wiadomosc(
        kod=kod,
        temat=" ".join(_TEKST.from_string(opisy()[kod]["temat"]).render(tekst).split()),
        tekst=_TEKST.get_template(f"{PLIKI_SZABLONOW.get(kod, kod)}.txt").render(tekst),
        html=_HTML.get_template(f"{PLIKI_SZABLONOW.get(kod, kod)}.html").render(kontekst),
    )


def nadawca(settings: Settings, adres_konta: str) -> str:
    """Pole From: ``DANACO_NEXUS_1_HOME_MAIL_SENDER`` albo adres konta SMTP, z nazwą produktu."""
    nazwa, adres = parseaddr(settings.poczta_nadawca or adres_konta)
    return formataddr((nazwa or NAZWA_NADAWCY, adres or adres_konta))


def wiadomosc_email(wiadomosc: Wiadomosc, odbiorca: str, od: str, odpowiedz_do: str) -> EmailMessage:
    """Wiadomość tekst + HTML z nagłówkami poczty automatycznej.

    ``Auto-Submitted`` i ``X-Auto-Response-Suppress`` zatrzymują autoodpowiedzi („poza biurem”),
    a Reply-To kieruje odpowiedź do pomocy zamiast na skrzynkę ``noreply``.
    """
    domena = parseaddr(od)[1].rpartition("@")[2] or "danaco-nexus.pl"
    wynik = EmailMessage()
    wynik["From"] = od
    if odpowiedz_do:
        wynik["Reply-To"] = odpowiedz_do
    wynik["To"] = odbiorca
    wynik["Subject"] = wiadomosc.temat
    wynik["Date"] = formatdate(localtime=True)
    wynik["Message-ID"] = make_msgid(domain=domena)
    wynik["Auto-Submitted"] = "auto-generated"
    wynik["X-Auto-Response-Suppress"] = "All"
    wynik.set_content(wiadomosc.tekst)
    wynik.add_alternative(wiadomosc.html, subtype="html")
    # Po treści: ``set_content`` czyści nagłówki „Content-*”, a ten dotyczy całej wiadomości.
    wynik["Content-Language"] = "pl"
    return wynik


# --- wartości zmiennych ---------------------------------------------------------------------------


def _liczebnik(liczba: int, jeden: str, kilka: str, wiele: str) -> str:
    if liczba == 1:
        forma = jeden
    elif liczba % 10 in (2, 3, 4) and liczba % 100 not in (12, 13, 14):
        forma = kilka
    else:
        forma = wiele
    return f"{liczba}{NBSP}{forma}"


def czas_trwania(minuty: int) -> str:
    """Ważność odsyłacza po „ważny”: „30 minut”, „1 godzinę”, „24 godziny”."""
    if minuty >= 60 and minuty % 60 == 0:
        return _liczebnik(minuty // 60, "godzinę", "godziny", "godzin")
    return _liczebnik(minuty, "minutę", "minuty", "minut")


def imie(nazwa: str) -> str:
    """Imię do powitania: nazwa z profilu, bez adresu i bez długich nazw firm."""
    wartosc = (nazwa or "").strip()
    return "" if not wartosc or len(wartosc) > 40 or "@" in wartosc else wartosc


_PRZEGLADARKI = (
    ("Electron/", "Nexus Desktop"),
    ("EdgA/", "Edge"),
    ("EdgiOS/", "Edge"),
    ("Edg/", "Edge"),
    ("OPR/", "Opera"),
    ("SamsungBrowser/", "Samsung Internet"),
    ("Vivaldi/", "Vivaldi"),
    ("FxiOS/", "Firefox"),
    ("Firefox/", "Firefox"),
    ("CriOS/", "Chrome"),
    ("Chrome/", "Chrome"),
    ("Safari/", "Safari"),
)
# Kolejność ma znaczenie: iPhone i Android podają też „Mac OS X” albo „Linux”.
_SYSTEMY = (
    ("iPhone", "iPhonie"),
    ("iPad", "iPadzie"),
    ("Android", "Androidzie"),
    ("Windows", "Windows"),
    ("CrOS", "ChromeOS"),
    ("Mac OS X", "macOS"),
    ("Linux", "Linuksie"),
)


def urzadzenie(user_agent: str) -> str:
    """„Firefox na Linuksie”, „Safari na iPhonie”; nieznane — „Przeglądarka”."""
    agent = user_agent or ""
    rodzina = next((nazwa for znacznik, nazwa in _PRZEGLADARKI if znacznik in agent), "przeglądarka")
    system = next((nazwa for znacznik, nazwa in _SYSTEMY if znacznik in agent), "")
    return f"{rodzina} na {system}" if system else rodzina[:1].upper() + rodzina[1:]

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
