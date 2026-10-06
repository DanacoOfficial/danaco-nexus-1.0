"""Wartości zmiennych korespondencji w postaci, jakiej oczekują szablony.

Daty w czasie polskim z miesiącem w dopełniaczu, kwoty ze spacją nierozdzielającą w tysiącach
i przed „zł”, karta jako marka i cztery ostatnie cyfry, urządzenie jako rodzina przeglądarki
i system bez wersji. Zasady: ``tools/poczta/tresci.py`` i projekt korespondencji (rozdz. 5.4).
"""

from __future__ import annotations

import ipaddress
import re
from datetime import datetime
from zoneinfo import ZoneInfo

NBSP = " "
STREFA = ZoneInfo("Europe/Warsaw")
MIESIACE = (
    "stycznia",
    "lutego",
    "marca",
    "kwietnia",
    "maja",
    "czerwca",
    "lipca",
    "sierpnia",
    "września",
    "października",
    "listopada",
    "grudnia",
)
MARKI_KART = {
    "visa": "Visa",
    "mastercard": "Mastercard",
    "amex": "American Express",
    "discover": "Discover",
    "diners": "Diners Club",
    "jcb": "JCB",
    "unionpay": "UnionPay",
    "cartes_bancaires": "Cartes Bancaires",
}
_ADRES = re.compile(r"https?://\S+|mailto:\S+|[^\s@]+@[^\s@]+")


def _lokalnie(wartosc: datetime) -> datetime:
    return wartosc.astimezone(STREFA)


def data(wartosc: datetime) -> str:
    """„5 października 2026”."""
    chwila = _lokalnie(wartosc)
    return f"{chwila.day}{NBSP}{MIESIACE[chwila.month - 1]} {chwila.year}"


def data_krotka(wartosc: datetime) -> str:
    """„5 października” — do tematu, w którym liczy się każdy znak."""
    chwila = _lokalnie(wartosc)
    return f"{chwila.day}{NBSP}{MIESIACE[chwila.month - 1]}"


def data_czas(wartosc: datetime) -> str:
    """„28 września 2026, 14:05” (zegar 24-godzinny)."""
    return f"{data(wartosc)}, {_lokalnie(wartosc):%H:%M}"


def zakres_dat(od: datetime, do: datetime) -> str:
    """„28 września – 28 października 2026”; rok raz, gdy obie daty są w tym samym roku."""
    if _lokalnie(od).year == _lokalnie(do).year:
        return f"{data_krotka(od)} – {data(do)}"
    return f"{data(od)} – {data(do)}"


def kwota(grosze: int, waluta: str = "pln") -> str:
    """„1 990,00 zł” — kwoty Stripe i konfiguracji są w groszach."""
    zlote, reszta = divmod(abs(int(grosze)), 100)
    calosc = f"{zlote:,}".replace(",", NBSP)
    znak = "−" if grosze < 0 else ""
    symbol = "zł" if waluta.lower() == "pln" else waluta.upper()
    return f"{znak}{calosc},{reszta:02d}{NBSP}{symbol}"


def karta(marka: str, koncowka: str) -> str:
    """„Visa •••• 4242”; bez czterech cyfr — pusty tekst (szablon pomija wtedy kartę)."""
    if not koncowka:
        return ""
    nazwa = MARKI_KART.get((marka or "").lower(), (marka or "Karta").capitalize())
    return f"{nazwa}{NBSP}••••{NBSP}{koncowka}"


def liczebnik(liczba: int, jeden: str, kilka: str, wiele: str) -> str:
    """„1 osoba”, „4 osoby”, „5 osób”, „22 osoby” — odmiana liczebnika jak w księdze marki."""
    if liczba == 1:
        forma = jeden
    elif liczba % 10 in (2, 3, 4) and liczba % 100 not in (12, 13, 14):
        forma = kilka
    else:
        forma = wiele
    return f"{liczba}{NBSP}{forma}"


def czas_trwania_minut(minuty: int) -> str:
    """Ważność odsyłacza słownie: „30 minut”, „2 godziny” (po „ważny”)."""
    if minuty >= 60 and minuty % 60 == 0:
        return liczebnik(minuty // 60, "godzinę", "godziny", "godzin")
    return liczebnik(minuty, "minutę", "minuty", "minut")


def procent(udzial: float) -> int:
    """Udział 0–1 jako liczba całkowita procent (szablon dopisuje „ %”)."""
    return max(0, min(100, round(udzial * 100)))


def imie(nazwa: str) -> str:
    """Imię do powitania: nazwa z profilu w mianowniku, bez adresu i bez długich nazw firm."""
    wartosc = (nazwa or "").strip()
    if not wartosc or len(wartosc) > 40 or "@" in wartosc:
        return ""
    return wartosc


def maska_adresu(adres: str) -> str:
    """„a•••@nowa-poczta.example” — pierwszy znak części lokalnej i domena."""
    lokalna, _, domena = (adres or "").partition("@")
    return f"{lokalna[:1]}•••@{domena}" if domena else ""


# --- urządzenie z nagłówka User-Agent -----------------------------------------------------------

_PRZEGLADARKI = (
    ("Electron/", "Nexus Desktop"),
    ("EdgA/", "Edge"),
    ("EdgiOS/", "Edge"),
    ("Edg/", "Edge"),
    ("OPR/", "Opera"),
    ("Opera", "Opera"),
    ("SamsungBrowser/", "Samsung Internet"),
    ("YaBrowser/", "Yandex"),
    ("Vivaldi/", "Vivaldi"),
    ("FxiOS/", "Firefox"),
    ("Firefox/", "Firefox"),
    ("CriOS/", "Chrome"),
    ("Chromium/", "Chrome"),
    ("Chrome/", "Chrome"),
    ("Safari/", "Safari"),
)
# Kolejność ma znaczenie: iPhone i Android podają też „Mac OS X” albo „Linux”.
_SYSTEMY = (
    ("iPhone", "iPhone"),
    ("iPad", "iPad"),
    ("Android", "Android"),
    ("Windows", "Windows"),
    ("CrOS", "ChromeOS"),
    ("Macintosh", "macOS"),
    ("Mac OS X", "macOS"),
    ("Linux", "Linux"),
)
_MIEJSCOWNIK = {
    "iPhone": "iPhonie",
    "iPad": "iPadzie",
    "Android": "Androidzie",
    "Linux": "Linuksie",
}


def rodzina_przegladarki(user_agent: str) -> str:
    """Rodzina przeglądarki bez wersji; nieznana — „przeglądarka”."""
    for znacznik, nazwa in _PRZEGLADARKI:
        if znacznik in (user_agent or ""):
            return nazwa
    return "przeglądarka"


def system_operacyjny(user_agent: str) -> str:
    """System bez wersji; nieznany — pusty tekst."""
    for znacznik, nazwa in _SYSTEMY:
        if znacznik in (user_agent or ""):
            return nazwa
    return ""


def urzadzenie(user_agent: str) -> str:
    """„Firefox na Linuksie”, „Safari na iPhonie”, „Chrome na Windows”."""
    rodzina = rodzina_przegladarki(user_agent)
    system = system_operacyjny(user_agent)
    if not system:
        return rodzina[:1].upper() + rodzina[1:]
    return f"{rodzina} na {_MIEJSCOWNIK.get(system, system)}"


def siec(adres_ip: str) -> str:
    """Sieć adresu do porównań „to samo miejsce”: /24 dla IPv4, /48 dla IPv6."""
    try:
        adres = ipaddress.ip_address((adres_ip or "").strip())
    except ValueError:
        return (adres_ip or "").strip()
    prefiks = 24 if adres.version == 4 else 48
    return str(ipaddress.ip_network(f"{adres}/{prefiks}", strict=False))


# --- typografia wartości -------------------------------------------------------------------------


def typografia(tekst: str) -> str:
    """Spacje nierozdzielające w wartości: po jednoliterowych wyrazach, przed pauzą, między liczbą
    a jednostką, po skrótach — to samo, co generator robi z tekstem stałym szablonów."""
    wynik = re.sub(r"(?<![\w.@/])([aiouwzAIOUWZ])\s+(?=\S|$)", lambda m: m.group(1) + NBSP, tekst)
    wynik = re.sub(r"(?<=\S) +—", NBSP + "—", wynik)
    wynik = re.sub(r"(?<=\d) +(?=[A-Za-zżźćńółęąśŻŹĆŃÓŁĘĄŚ%×])", NBSP, wynik)
    return re.sub(r"\b(rozdz\.|pkt|ust\.|art\.|nr|ok\.|np\.|tzw\.) +", lambda m: m.group(1) + NBSP, wynik)


def do_html(wartosc: object) -> object:
    """Wartość do wersji HTML: typografia w tekście, adresy bez zmian (także w listach i słownikach)."""
    if isinstance(wartosc, str):
        return wartosc if _ADRES.fullmatch(wartosc.strip()) else typografia(wartosc)
    if isinstance(wartosc, list):
        return [do_html(element) for element in wartosc]
    if isinstance(wartosc, dict):
        return {klucz: do_html(element) for klucz, element in wartosc.items()}
    return wartosc


def do_tekstu(wartosc: object) -> object:
    """Wartość do wersji tekstowej i tematu: zwykłe spacje, jak w tekście stałym szablonu."""
    if isinstance(wartosc, str):
        return wartosc.replace(NBSP, " ")
    if isinstance(wartosc, list):
        return [do_tekstu(element) for element in wartosc]
    if isinstance(wartosc, dict):
        return {klucz: do_tekstu(element) for klucz, element in wartosc.items()}
    return wartosc
