"""Nazwy skrzynek w domenie Nexusa: walidacja, nazwy zastrzeżone i propozycja z imienia.

Reguły z PLAN-USLUGI-POCZTY rozdz. 4.4: od 3 do 30 znaków ASCII (małe litery, cyfry, kropka,
myślnik), początek i koniec literą albo cyfrą, bez dwóch kropek pod rząd, bez nazw z RFC 2142
i nazw technicznych. Nazwy z członem „nexus” albo „danaco” są zastrzeżone w całości: adres
w rodzaju ``pomoc.nexus@nexus.mail.pl`` wyglądałby jak skrzynka obsługi.

Użytkownik podaje wyłącznie część przed ``@`` — adres zawsze kończy się domeną Nexusa.
Pomyłka z ``nexus.pl`` (domena innej firmy, z działającą pocztą) dostaje osobny komunikat.
"""

from __future__ import annotations

import re
import unicodedata

WZORZEC = re.compile(r"[a-z0-9](?:[a-z0-9.-]{1,28}[a-z0-9])")
#: RFC 2142 i nazwy techniczne serwera; skrzynki systemowe domeny zakłada wdrożenie Stalwarta.
ZASTRZEZONE = frozenset(
    {
        "postmaster",
        "abuse",
        "hostmaster",
        "webmaster",
        "security",
        "noc",
        "info",
        "sales",
        "support",
        "admin",
        "administrator",
        "root",
        "noreply",
        "no-reply",
        "mailer-daemon",
        "dmarc",
        "tlsrpt",
    }
)
ZASTRZEZONE_CZLONY = ("nexus", "danaco")
#: Domena innej firmy, z którą najłatwiej pomylić adres skrzynki (PLAN przeprowadzki W3c pkt 6).
DOMENA_OBCA = "nexus.pl"
_POLSKIE = str.maketrans("ąćęłńóśźżĄĆĘŁŃÓŚŹŻ", "acelnoszzACELNOSZZ")


class BladNazwy(ValueError):
    """Nazwa skrzynki, której nie da się wydać — komunikat trafia do użytkownika bez zmian."""


def bez_polskich_znakow(tekst: str) -> str:
    """Tekst w ASCII: polskie litery zamienione, pozostałe znaki diakrytyczne zdjęte."""
    rozlozony = unicodedata.normalize("NFKD", tekst.translate(_POLSKIE))
    return rozlozony.encode("ascii", "ignore").decode("ascii")


def nazwa_skrzynki(tekst: str, domena: str) -> str:
    """Nazwa przed ``@`` gotowa do wydania albo ``BladNazwy`` z powodem po polsku."""
    wpis = tekst.strip().lower()
    if "@" in wpis:
        nazwa, _, podana = wpis.partition("@")
        if podana == DOMENA_OBCA:
            raise BladNazwy(
                f"Adres skrzynki kończy się na @{domena}, nie na @{DOMENA_OBCA} — to domena innej firmy. "
                "Wpisz tylko część przed znakiem @."
            )
        if podana != domena:
            raise BladNazwy(
                f"Adres skrzynki zawsze kończy się na @{domena}. Wpisz tylko część przed znakiem @."
            )
        wpis = nazwa
    if not wpis:
        raise BladNazwy("Podaj nazwę skrzynki, np. jan.nowak.")
    if not wpis.isascii():
        raise BladNazwy(
            "Nazwa może zawierać tylko litery bez polskich znaków, cyfry, kropki i myślniki "
            f"(np. {bez_polskich_znakow(wpis)})."
        )
    if not 3 <= len(wpis) <= 30:
        raise BladNazwy("Nazwa musi mieć od 3 do 30 znaków.")
    if not WZORZEC.fullmatch(wpis):
        raise BladNazwy(
            "Nazwa może zawierać małe litery, cyfry, kropki i myślniki, a zaczynać się "
            "i kończyć musi literą albo cyfrą."
        )
    if ".." in wpis:
        raise BladNazwy("Nazwa nie może zawierać dwóch kropek pod rząd.")
    if wpis in ZASTRZEZONE or any(czlon in wpis for czlon in ZASTRZEZONE_CZLONY):
        raise BladNazwy("Ta nazwa jest zastrzeżona. Wybierz inną.")
    return wpis


def propozycja(nazwa_wyswietlana: str, email: str, domena: str) -> str:
    """Nazwa w postaci ``imie.nazwisko`` z nazwy konta (albo z adresu e-mail); pusta, gdy się nie da."""
    slowa = re.findall(r"[a-z0-9]+", bez_polskich_znakow(nazwa_wyswietlana).lower())
    if len(slowa) >= 2:
        kandydat = f"{slowa[0]}.{slowa[-1]}"
    elif slowa:
        kandydat = slowa[0]
    else:
        lokalna = bez_polskich_znakow(email.partition("@")[0]).lower()
        kandydat = re.sub(r"[^a-z0-9.-]+", "", lokalna)
    kandydat = re.sub(r"\.{2,}", ".", kandydat)[:30].strip(".-")
    try:
        return nazwa_skrzynki(kandydat, domena)
    except BladNazwy:
        return ""


def alternatywy(nazwa: str, domena: str, ile: int = 8) -> list[str]:
    """Kolejne warianty zajętej nazwy (``jan.nowak2``, ``jan.nowak3``…), wszystkie poprawne."""
    wynik: list[str] = []
    for numer in range(2, 2 + ile):
        przyrostek = str(numer)
        kandydat = f"{nazwa[: 30 - len(przyrostek)].rstrip('.-')}{przyrostek}"
        try:
            wynik.append(nazwa_skrzynki(kandydat, domena))
        except BladNazwy:
            continue
    return wynik
