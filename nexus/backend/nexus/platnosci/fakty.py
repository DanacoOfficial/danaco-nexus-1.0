"""Wiążące fakty o planach i kontrola, czy powierzchnie oferty mówią o nich to samo.

Fakty nie są wpisywane drugi raz — wynikają z miejsc, które je egzekwują: katalogu planów
(``plany.py``: zadania naraz, przestrzeń, zakres pracy, okres próbny, skrzynki), cennika
przedłużeń (``kredyty.KWOTY_DOLADOWANIA_GR``), kasy (``uslugi.MIEJSC_MIN``), konta próbnego
(``api/auth.GOSC_DNI``) i konfiguracji serwera (limit pliku, czas zadania). Te same fakty da się
zbudować z odpowiedzi ``GET /api/platnosci/cennik`` (``z_cennika``), więc lista porównuje się też
z cennikiem działającej instalacji — razem z cenami, których w repozytorium nie ma.

Kontrola tekstów sprawdza **fakty, nie brzmienie**: w zdaniach strony produktu, portalu (także
regulaminu i artykułów), aplikacji, cennika i wiadomości szuka liczb z ich znaczeniem — przestrzeni,
zadań naraz, dni próbnych, krotności zakresu, kwot przedłużenia, liczby miejsc i skrzynek, czasu
zadania, liczby planów, nazw planów — i porównuje je z listą. Zdanie przepisane innymi słowami
przechodzi, zdanie z inną liczbą — nie.

    python -m nexus.platnosci.fakty                  # lista faktów (Markdown)
    python -m nexus.platnosci.fakty --json           # to samo jako JSON
    python -m nexus.platnosci.fakty --sprawdz        # kontrola powierzchni w repozytorium
    python -m nexus.platnosci.fakty --sprawdz --cennik cennik.json   # z cenami instalacji
    python -m nexus.platnosci.fakty --zapisz         # docs/platnosci/FAKTY.md

Opis: ``docs/platnosci/README.md`` rozdz. 14.
"""

from __future__ import annotations

import argparse
import ast
import json
import re
import sys
from collections.abc import Iterable, Iterator
from dataclasses import asdict, dataclass, field, fields
from pathlib import Path
from typing import Any

KORZEN = Path(__file__).resolve().parents[3]
PLIK_LISTY = Path("docs/platnosci/FAKTY.md")


# --- lista faktów --------------------------------------------------------------------------------


@dataclass(frozen=True)
class FaktyPlanu:
    """Fakty jednego planu: to, co serwer egzekwuje, i to, co cennik obiecuje."""

    kod: str
    nazwa: str
    zadania_naraz: int
    przestrzen_mb: int
    kredyty_okresowo: int
    skrzynki_poczty: int
    wersjonowanie: bool
    synchronizacja: bool
    okres_probny_dni: int
    probny_przestrzen_mb: int
    probny_kredyty: int
    oplata_za_miejsce: bool
    miejsca_min: int
    # Ceny w groszach — tylko z cennika instalacji (``NEXUS_PLATNOSCI_KWOTY``), w katalogu ich nie ma.
    cena_miesiac_gr: int = 0
    cena_rok_gr: int = 0
    cena_miejsca_miesiac_gr: int = 0
    cena_miejsca_rok_gr: int = 0


@dataclass(frozen=True)
class Fakty:
    """Lista wiążących faktów o planach i o tym, co je otacza (próba, przedłużenia, limity)."""

    plany: tuple[FaktyPlanu, ...]
    plik_mb: int
    bez_planu_przestrzen_mb: int
    bez_planu_zadania_naraz: int
    doladowania_gr: tuple[int, ...]
    konto_probne_dni: int
    limit_zadania_min: int
    limit_badania_min: int
    waluta: str = "pln"
    #: Czy ceny pochodzą z cennika instalacji (bez niego kontrola cen w tekstach jest pomijana).
    ceny_znane: bool = False

    def plan(self, kod: str) -> FaktyPlanu | None:
        return next((plan for plan in self.plany if plan.kod == kod), None)

    @property
    def plan_bazowy(self) -> FaktyPlanu:
        """Najniższy plan cennika — punkt odniesienia dla „zamiast czterech” i krotności zakresu."""
        return self.plany[0]

    @property
    def plany_z_proba(self) -> tuple[FaktyPlanu, ...]:
        return tuple(plan for plan in self.plany if plan.okres_probny_dni > 0)

    def krotnosc(self, plan: FaktyPlanu) -> float:
        """Ile razy zakres pracy planu przewyższa zakres planu bazowego."""
        baza = self.plan_bazowy.kredyty_okresowo
        return plan.kredyty_okresowo / baza if baza else 0.0


# Pola, które zależą od konfiguracji instalacji, a nie od katalogu — porównanie z cennikiem
# bez cen je pomija.
_POLA_CEN = ("cena_miesiac_gr", "cena_rok_gr", "cena_miejsca_miesiac_gr", "cena_miejsca_rok_gr")


def ustawienia_domyslne() -> Any:
    """Limit pliku i czasy zadań z kodu, bez środowiska — lista w repozytorium nie zależy od maszyny."""
    from types import SimpleNamespace

    from nexus.config import Settings

    pola = ("upload_limit_mb", "run_timeout_minutes", "run_timeout_research_minutes")
    return SimpleNamespace(**{pole: Settings.model_fields[pole].default for pole in pola})


def z_katalogu(settings: Any = None) -> Fakty:
    """Fakty z katalogu planów, cennika przedłużeń, kasy, konta próbnego i konfiguracji serwera.

    Moduły czytane są przy każdym wywołaniu (nie przy imporcie), więc test podmieniający
    katalog widzi podmianę — tak sprawdza się, że kontrola łapie sztuczną zmianę przydziału.
    """
    from nexus.api.auth import GOSC_DNI
    from nexus.config import get_settings
    from nexus.platnosci import kredyty, plany, uslugi
    from nexus.platnosci.model import STATUS_BRAK
    from nexus.platnosci.uprawnienia import limity_planu

    ustawienia = settings or get_settings()
    wynik = []
    for pozycja in plany.KATALOG:
        wynik.append(
            FaktyPlanu(
                kod=pozycja.kod,
                nazwa=pozycja.nazwa,
                zadania_naraz=int(pozycja.limity.get("zadania_rownolegle", 1)),
                przestrzen_mb=pozycja.przestrzen_mb,
                kredyty_okresowo=pozycja.kredyty_okresowo,
                skrzynki_poczty=pozycja.skrzynki_poczty,
                wersjonowanie=pozycja.wersjonowanie,
                synchronizacja=pozycja.synchronizacja,
                okres_probny_dni=pozycja.okres_probny_dni,
                probny_przestrzen_mb=pozycja.probny_przestrzen_mb if pozycja.okres_probny_dni > 0 else 0,
                probny_kredyty=pozycja.probny_kredyty if pozycja.okres_probny_dni > 0 else 0,
                oplata_za_miejsce=pozycja.oplata_za_miejsce,
                miejsca_min=uslugi.MIEJSC_MIN if pozycja.oplata_za_miejsce else 1,
            )
        )
    # Konto bez opłaconego planu: plan domyślny w wąskim zakresie (``uprawnienia.limity_planu``).
    bez_planu = limity_planu(plany.PLAN_DOMYSLNY, STATUS_BRAK)
    return Fakty(
        plany=tuple(sorted(wynik, key=lambda plan: plany.KATALOG_WG_KODU[plan.kod].kolejnosc)),
        plik_mb=int(ustawienia.upload_limit_mb),
        bez_planu_przestrzen_mb=bez_planu.przestrzen_mb,
        bez_planu_zadania_naraz=bez_planu.zadania_rownolegle,
        doladowania_gr=tuple(kredyty.KWOTY_DOLADOWANIA_GR),
        konto_probne_dni=GOSC_DNI,
        limit_zadania_min=int(ustawienia.run_timeout_minutes),
        limit_badania_min=int(ustawienia.run_timeout_research_minutes),
    )


def z_cennika(dane: dict[str, Any], reszta: Fakty) -> Fakty:
    """Fakty z odpowiedzi ``GET /api/platnosci/cennik``; czego cennik nie podaje, bierze z ``reszta``."""
    wynik = []
    for plan in dane.get("plany") or []:
        limity = plan.get("limity") or {}
        probny = plan.get("probny") or {}
        wynik.append(
            FaktyPlanu(
                kod=str(plan["kod"]),
                nazwa=str(plan["nazwa"]),
                zadania_naraz=int(limity.get("zadania_rownolegle", 1)),
                przestrzen_mb=int(plan.get("przestrzen_mb") or 0),
                kredyty_okresowo=int(plan.get("kredyty_okresowo") or 0),
                skrzynki_poczty=int(plan.get("skrzynki_poczty") or 0),
                wersjonowanie=bool(plan.get("wersjonowanie")),
                synchronizacja=bool(plan.get("synchronizacja")),
                okres_probny_dni=int(plan.get("okres_probny_dni") or 0),
                probny_przestrzen_mb=int(probny.get("przestrzen_mb") or 0),
                probny_kredyty=int(probny.get("kredyty") or 0),
                oplata_za_miejsce=bool(plan.get("oplata_za_miejsce")),
                miejsca_min=int(plan.get("miejsca_min") or 1),
                cena_miesiac_gr=int(plan.get("cena_miesiac_gr") or 0),
                cena_rok_gr=int(plan.get("cena_rok_gr") or 0),
                cena_miejsca_miesiac_gr=int(plan.get("cena_miejsca_miesiac_gr") or 0),
                cena_miejsca_rok_gr=int(plan.get("cena_miejsca_rok_gr") or 0),
            )
        )
    pliki = {int((plan.get("limity") or {}).get("plik_mb") or 0) for plan in dane.get("plany") or []}
    return Fakty(
        plany=tuple(wynik),
        plik_mb=pliki.pop() if len(pliki) == 1 else reszta.plik_mb,
        bez_planu_przestrzen_mb=reszta.bez_planu_przestrzen_mb,
        bez_planu_zadania_naraz=reszta.bez_planu_zadania_naraz,
        doladowania_gr=tuple(int(kwota) for kwota in dane.get("doladowania_gr") or ()),
        konto_probne_dni=reszta.konto_probne_dni,
        limit_zadania_min=reszta.limit_zadania_min,
        limit_badania_min=reszta.limit_badania_min,
        waluta=str(dane.get("waluta") or reszta.waluta),
        ceny_znane=any(plan.cena_miesiac_gr or plan.cena_rok_gr for plan in wynik),
    )


def porownaj(a: Fakty, b: Fakty, z_cenami: bool = False) -> list[str]:
    """Różnice między dwiema listami faktów (np. katalog i cennik instalacji), po polsku."""
    roznice: list[str] = []
    kody_a, kody_b = [plan.kod for plan in a.plany], [plan.kod for plan in b.plany]
    if kody_a != kody_b:
        roznice.append(f"plany: {kody_a} ≠ {kody_b}")
    for plan_a, plan_b in zip(a.plany, b.plany, strict=False):
        for pole in fields(FaktyPlanu):
            if pole.name in _POLA_CEN and not z_cenami:
                continue
            wartosc_a, wartosc_b = getattr(plan_a, pole.name), getattr(plan_b, pole.name)
            if wartosc_a != wartosc_b:
                roznice.append(f"plan {plan_a.kod}.{pole.name}: {wartosc_a} ≠ {wartosc_b}")
    for pole in (
        "plik_mb",
        "bez_planu_przestrzen_mb",
        "bez_planu_zadania_naraz",
        "doladowania_gr",
        "konto_probne_dni",
        "limit_zadania_min",
        "limit_badania_min",
    ):
        if getattr(a, pole) != getattr(b, pole):
            roznice.append(f"{pole}: {getattr(a, pole)} ≠ {getattr(b, pole)}")
    return roznice


# --- zapis ludzki ---------------------------------------------------------------------------------


def opis_przestrzeni(mb: int) -> str:
    """„100 MB”, „1 GB”, „1,5 GB” — tak, jak mówi o tym człowiek."""
    if mb < 1024:
        return f"{mb} MB"
    gb = mb / 1024
    return f"{gb:.0f} GB" if gb == int(gb) else f"{gb:.1f} GB".replace(".", ",")


def _zl(groszy: int) -> str:
    zlote, grosze = divmod(groszy, 100)
    return f"{zlote} zł" if not grosze else f"{zlote},{grosze:02d} zł"


def _godziny(minuty: int) -> str:
    return f"{minuty // 60} h" if minuty % 60 == 0 else f"{minuty} min"


_SLOWNIE = {
    1: "jedno",
    2: "dwa",
    3: "trzy",
    4: "cztery",
    5: "pięć",
    6: "sześć",
    7: "siedem",
    8: "osiem",
    9: "dziewięć",
    10: "dziesięć",
}


def _zadania_slownie(liczba: int) -> str:
    slowo = _SLOWNIE.get(liczba, str(liczba))
    forma = "zadanie" if liczba == 1 else "zadania" if liczba in (2, 3, 4) else "zadań"
    return f"{slowo} {forma} naraz"


def zdania(f: Fakty) -> list[str]:
    """Zdania z liczbami wygenerowane z listy — wzorzec faktów dla tekstów, nie gotowy tekst."""
    # Zapis „nazwa planu: wartość” — bez odmiany nazw, której generator by nie udźwignął.
    plany = f.plany
    wynik = [
        "Plany: " + ", ".join(plan.nazwa for plan in plany) + f" ({len(plany)}).",
        "Przestrzeń konta: "
        + ", ".join(
            f"{plan.nazwa} {opis_przestrzeni(plan.przestrzen_mb)}"
            + (" na każdą osobę" if plan.oplata_za_miejsce else "")
            for plan in plany
        )
        + ".",
        "Zadania naraz: "
        + ", ".join(f"{plan.nazwa} — {_zadania_slownie(plan.zadania_naraz)}" for plan in plany)
        + ".",
    ]
    for plan in plany[1:]:
        krotnosc = f.krotnosc(plan)
        if krotnosc and krotnosc != 1:
            opis = f"{krotnosc:.0f}" if krotnosc == int(krotnosc) else f"{krotnosc:.1f}".replace(".", ",")
            wynik.append(f"Zakres pracy: {plan.nazwa} — {opis} razy tyle co {f.plan_bazowy.nazwa}.")
    for plan in f.plany_z_proba:
        wynik.append(
            f"Okres próbny: {plan.okres_probny_dni} dni, wyłącznie plan {plan.nazwa}; w tym czasie "
            f"{opis_przestrzeni(plan.probny_przestrzen_mb)} przestrzeni "
            f"zamiast {opis_przestrzeni(plan.przestrzen_mb)}."
        )
    if not f.plany_z_proba:
        wynik.append("Okres próbny: żaden plan go nie ma.")
    skrzynki = [plan for plan in plany if plan.skrzynki_poczty]
    if skrzynki:
        wynik.append(
            "Adresy @nexus.mail.pl (w przygotowaniu): "
            + ", ".join(f"{plan.nazwa} {plan.skrzynki_poczty}" for plan in skrzynki)
            + "."
        )
    for plan in plany:
        if plan.oplata_za_miejsce:
            wynik.append(
                f"{plan.nazwa}: opłata za plan i za każdego użytkownika, co najmniej {plan.miejsca_min}."
            )
    wynik += [
        f"Jeden plik: do {opis_przestrzeni(f.plik_mb)}, jednakowo w każdym planie.",
        f"Konto bez opłaconego planu: {opis_przestrzeni(f.bez_planu_przestrzen_mb)} przestrzeni, "
        f"{_zadania_slownie(f.bez_planu_zadania_naraz)}.",
        "Przedłużenie dostępu wyłącznie kwotami: "
        + ", ".join(str(kwota // 100) for kwota in f.doladowania_gr[:-1])
        + f" albo {f.doladowania_gr[-1] // 100} zł."
        if f.doladowania_gr
        else "Przedłużenia dostępu nie ma.",
        f"Konto próbne (/wyprobuj): {f.konto_probne_dni} dni, potem znika razem z rozmowami i plikami.",
        f"Czas zadania: zwykłe najwyżej {_godziny(f.limit_zadania_min)}, badawcze najwyżej "
        f"{_godziny(f.limit_badania_min)} (konfiguracja serwera).",
    ]
    if f.ceny_znane:
        for plan in plany:
            ceny = [f"{_zl(plan.cena_miesiac_gr)} miesięcznie"] if plan.cena_miesiac_gr else []
            if plan.cena_rok_gr:
                ceny.append(f"{_zl(plan.cena_rok_gr)} rocznie")
            if plan.cena_miejsca_miesiac_gr:
                ceny.append(f"{_zl(plan.cena_miejsca_miesiac_gr)} miesięcznie za każdego użytkownika")
            wynik.append(f"Cena planu {plan.nazwa}: " + (", ".join(ceny) or "brak ceny w cenniku") + ".")
    return wynik


# --- kontrola tekstów -----------------------------------------------------------------------------


@dataclass(frozen=True)
class Rozbieznosc:
    """Twierdzenie tekstu niezgodne z listą faktów."""

    zrodlo: str
    rodzaj: str
    fragment: str
    jest: str
    powinno: str

    def __str__(self) -> str:
        return (
            f"{self.zrodlo}: {self.rodzaj}: jest „{self.jest}”, z faktów wynika „{self.powinno}” "
            f"— „{self.fragment}”"
        )


@dataclass(frozen=True)
class Segment:
    """Kawałek tekstu powierzchni: źródło, treść i — w cenniku — plan, którego dotyczy."""

    zrodlo: str
    tekst: str
    plan: str = ""


_LICZEBNIKI = {
    "jeden": 1,
    "jedna": 1,
    "jedno": 1,
    "jednego": 1,
    "jednej": 1,
    "jednym": 1,
    "jedną": 1,
    "dwa": 2,
    "dwie": 2,
    "dwóch": 2,
    "dwu": 2,
    "dwoma": 2,
    "dwiema": 2,
    "trzy": 3,
    "trzech": 3,
    "trzema": 3,
    "cztery": 4,
    "czterech": 4,
    "czterema": 4,
    "pięć": 5,
    "pięciu": 5,
    "pięcioma": 5,
    "sześć": 6,
    "sześciu": 6,
    "sześcioma": 6,
    "siedem": 7,
    "siedmiu": 7,
    "siedmioma": 7,
    "osiem": 8,
    "ośmiu": 8,
    "ośmioma": 8,
    "dziewięć": 9,
    "dziewięciu": 9,
    "dziesięć": 10,
    "dziesięciu": 10,
    "dziesięcioma": 10,
    "dwanaście": 12,
    "dwunastu": 12,
    "czternaście": 14,
    "czternastu": 14,
    "dwadzieścia": 20,
    "dwudziestu": 20,
    "trzydzieści": 30,
    "trzydziestu": 30,
}
_PRZEDROSTKI = {
    "jedno": 1,
    "dwu": 2,
    "trzy": 3,
    "cztero": 4,
    "pięcio": 5,
    "sześcio": 6,
    "siedmio": 7,
    "ośmio": 8,
    "dziewięcio": 9,
    "dziesięcio": 10,
    "dwunasto": 12,
    "czternasto": 14,
    "dwudziesto": 20,
    "trzydziesto": 30,
}
_SLOWA = "|".join(sorted(_LICZEBNIKI, key=len, reverse=True))
_PRZED = "|".join(sorted(_PRZEDROSTKI, key=len, reverse=True))


def _l(nazwa: str) -> str:
    """Grupa nazwana: liczba cyframi albo liczebnik (bez względu na wielkość liter)."""
    return rf"(?P<{nazwa}>\d+|(?i:{_SLOWA}))"


def _liczba(tekst: str) -> int:
    return int(tekst) if tekst.isdigit() else _LICZEBNIKI[tekst.lower()]


def _wzorzec_planow(f: Fakty) -> str:
    """Nazwy planów we wszystkich przypadkach: „Osobist…”, „Grup…”, „Pro” (wielka litera — nazwa własna)."""
    czesci = []
    for plan in f.plany:
        nazwa = re.escape(plan.nazwa)
        czesci.append(
            rf"{nazwa[:-1]}\w*" if len(plan.nazwa) > 3 and plan.nazwa[-1] in "aeiouy" else rf"{nazwa}\b"
        )
    return "(?:" + "|".join(czesci) + ")"


def _kod_planu(f: Fakty, slowo: str) -> str:
    for plan in f.plany:
        if slowo == plan.nazwa or (len(plan.nazwa) > 3 and slowo.startswith(plan.nazwa[:-1])):
            return plan.kod
    return ""


_ZNAKI_SPACJI = re.compile(r"\\u00a0|\\u202f|&nbsp;|&#160;|[    ]")
# Koniec zdania: kropka, wykrzyknik, pytajnik albo wielokropek — ale nie po skrótach („min. 2”,
# „np. skan”), które w tekstach oferty stoją tuż przed liczbą; do tego komórki tabel i punktory.
_KONIEC_ZDANIA = re.compile(
    r"(?<=[.!?…])(?<![Mm]in\.)(?<!np\.)(?<!ok\.)(?<!tj\.)(?<!tzw\.)(?<!pkt\.)(?<!ust\.)(?<!art\.)"
    r"(?<!nr\.)(?<!rozdz\.)(?<!m\.in\.)\s+|\s+\|\s+|\s+[•·]\s+"
)


def normalizuj(tekst: str) -> str:
    """Twarde spacje jako zwykłe, bez wyróżnień Markdown, jeden odstęp między słowami."""
    tekst = _ZNAKI_SPACJI.sub(" ", tekst).replace("\\n", " ").replace("**", "")
    tekst = re.sub(r"\[([^\]]+)\]\([^)]*\)", r"\1", tekst)
    return re.sub(r"\s+", " ", tekst).strip()


def _zdania(tekst: str) -> list[str]:
    return [zdanie for zdanie in _KONIEC_ZDANIA.split(normalizuj(tekst)) if zdanie]


def _skrot(zdanie: str) -> str:
    return zdanie if len(zdanie) <= 160 else zdanie[:157] + "…"


class _Kontrola:
    """Twierdzenia jednego zdania porównane z listą faktów."""

    def __init__(self, f: Fakty) -> None:
        self.f = f
        plany = _wzorzec_planow(f)
        self.plany = plany
        self.gb = re.compile(r"(?<![\d,.])(?P<n>\d+)(?:[,.](?P<u>\d+))? ?(?P<j>GB|MB)\b")
        # „1 GB w planie Osobistym”, „2 GB na osobę w Grupie” — bez przecinka po drodze
        # („1 GB, a w Pro 2 GB” mówi o dwóch planach).
        self.po_gb_plan = re.compile(rf"^[^.;:,]{{0,25}}?\bw\s+(?:planie\s+)?(?P<p>{plany})")
        self.przed_gb_plan = re.compile(rf"(?P<p>{plany})\s+(?:daje\s+|ma\s+|to\s+)?$")
        self.do_gb_przestrzeni = re.compile(r"\b[Dd]o (?P<n>\d+) GB (?:własnej )?(?:przestrzeni|miejsca)")
        self.zakres_gb = re.compile(r"\b[Oo]d (?P<a>\d+) GB do (?P<b>\d+) GB")
        self.plik_gb = re.compile(r"\b[Pp]lik\w*[^.]{0,30}?\bdo\s+(?P<n>\d+)\s?GB")
        self.najwiekszy_plik = re.compile(r"(?P<n>\d+)\s?GB\b[^.]{0,12}?\bnajwiększ\w*\s+plik")
        L = _l
        self.dni_probne = [
            re.compile(rf"\b{L('n')}[\s-]+dni(?:a|ach)?\s+(?:próbn|bez\s+opłat)", re.I),
            re.compile(rf"\bpierwsz\w+\s+{L('n')}\s+dni", re.I),
            re.compile(rf"\b(?P<p>{_PRZED})dniow\w*\s+okres\w*\s+próbn", re.I),
            re.compile(r"\b(?P<n>\d+)-dniow\w*\s+okres\w*\s+próbn", re.I),
            re.compile(rf"\bokres\w*\s+próbn\w*\s+(?:trwa\s+)?{L('n')}\s+dni", re.I),
        ]
        self.po_dniach = re.compile(rf"\bpo\s+{L('n')}\s+dniach\b", re.I)
        self.konto_probne = re.compile(r"\bkont\w*\s+próbn", re.I)
        self.okres_probny = re.compile(r"\bokres\w*\s+próbn|\bdni\s+próbn|\bpłatn|\bopłat", re.I)
        self.dni_konta = [
            re.compile(rf"\b(?:po|przez|żyje|trwa|ważn\w*|działa)\s+{L('n')}\s+dni", re.I),
            re.compile(rf"\b{L('n')}\s+dni\s+od\s+założenia", re.I),
        ]
        naraz = r"(?:naraz|jednocześnie|równolegle|równocześnie)"
        self.zadania = re.compile(
            rf"\b{L('n')}\s+zada(?:nia|ń|nie)\b(?:\s+[\wąćęłńóśźż]+){{0,3}}?\s+{naraz}", re.I
        )
        self.zamiast = re.compile(rf"\b{L('a')}\s+zada\w*\s+{naraz}\s+zamiast\s+{L('b')}", re.I)
        self.plan_zadania = re.compile(
            rf"(?P<p>{plany})[^.;]{{0,25}}?\b{L('n')}\s+zada(?:nia|ń|nie)\b(?:\s+[\wąćęłńóśźż]+){{0,2}}?\s+{naraz}"
        )
        self.liczba_w_planie = re.compile(rf"\b{L('n')}\s+w\s+(?:planie\s+)?(?P<p>{plany})")
        self.plan_liczba = re.compile(rf"(?P<p>{plany})\s+{L('n')}\b(?!\s*(?:GB|MB|zł|dni|%|h\b|godz))")
        self.kontekst_zadan = re.compile(
            rf"zada\w*[^.]{{0,40}}{naraz}|{naraz}[^.]{{0,40}}zada\w*|zadania naraz", re.I
        )
        self.kontekst_skrzynek = re.compile(r"adres\w*\s+e-mail|skrzyn\w*|@nexus\.mail\.pl", re.I)
        self.krotnosc = [
            re.compile(rf"\b(?P<p>{_PRZED})krotnie\s+(?:większ\w+\s+)?zakres", re.I),
            re.compile(rf"\bzakres\w*(?:\s+pracy)?\s+rośnie\s+(?P<p>{_PRZED})krotnie", re.I),
            re.compile(rf"\b{L('n')}\s*(?:×|x|razy)\s+(?:większ\w+|więcej)\s+(?:zakres\w*|pracy)", re.I),
        ]
        self.lista_kwot = re.compile(r"(?<![\d,])(?P<l>\d+(?:\s*,\s*\d+)+\s*,?\s*(?:albo|lub|i)\s+\d+)\s*zł")
        self.zakres_kwot = re.compile(r"(?<![\d,])(?P<a>\d+)\s*[–-]\s*(?P<b>\d+)\s*zł")
        self.od_kwoty = re.compile(r"\bod\s+(?P<n>\d+)(?:,00)?\s*zł")
        self.kontekst_przedluzen = re.compile(r"doład\w*|przedłuż\w*|kwot\w*", re.I)
        self.liczba_kwot = re.compile(rf"\b{L('n')}\s+(?:stał\w+\s+)?kwot\b", re.I)
        self.dowolna_kwota = re.compile(
            r"kwot\w*\s+(?:wskazan\w*|wybran\w*|podan\w*)\s+przez\s+(?:Użytkownika|Ciebie|klienta)"
            r"|kwotę\s+wybierasz|dowoln\w+\s+kwot",
            re.I,
        )
        self.liczba_planow = re.compile(rf"\b{L('n')}\s+plan(?:y|ów|ami|ach)\b", re.I)
        self.do_adresow = re.compile(rf"\b[Dd]o\s+{L('n')}\s+adres\w*\s+e-mail")
        self.do_zamiast = re.compile(rf"\bdo\s+{L('a')}\s+zamiast\s+{L('b')}", re.I)
        osoby = r"(?:użytkownik\w*|osob\w*|osób|miejsc\w*)"
        self.miejsca = [
            re.compile(rf"{osoby}\W{{0,3}}[^.]{{0,25}}?(?:co najmniej|min\.)\s+{L('n')}", re.I),
            re.compile(rf"(?:co najmniej|min\.)\s+{L('n')}\s+{osoby}", re.I),
        ]
        # Wyraz z wielkiej litery po „plan…” to nazwa planu — chyba że to etykieta („Plan: Pro”).
        self.nazwa_po_planie = re.compile(
            r"\b[Pp]lan(?:ie|u|em|y|ów|ach|ami)?\s+(?P<s>[A-ZŁŚŻŹĆŃÓĘĄ]\w*)(?!\w*:)"
        )
        # Zwykłe zadanie: między „zadanie” a „najwyżej” nie pada „badawcze” (to inny limit).
        self.czas_zadania = re.compile(
            rf"\bzadani\w*(?:(?!badawcz)[^.]){{0,40}}?\b(?:najwyżej|maksymalnie)\s+(?:{L('n')}\s+godzin\w*|(?P<d>dob\w+))",
            re.I,
        )
        self.czas_badania = [
            re.compile(
                rf"\b(?:badawcz\w*|badani\w*)[^.]{{0,30}}?\b(?:do|najwyżej)\s+{L('n')}\s+godzin", re.I
            ),
            re.compile(r"(?P<n>\d+)\s*h\b[^.]{0,12}?\b(?:najdłuższ\w*|maksymaln\w*)[^.]{0,20}?badawcz", re.I),
        ]
        self.cena_okresu = re.compile(
            r"(?<![\d,])(?P<n>\d+)(?:,00)?\s*zł\s+(?:miesięcznie|za\s+miesiąc|rocznie|za\s+rok)"
        )
        self.cena_miejsca = re.compile(
            r"(?<![\d,])(?P<n>\d+)(?:,00)?\s*zł\s+za\s+(?:każdego\s+)?(?:użytkownika|osobę|miejsce)"
        )

    # -- pomocnicze --

    def _plan(self, slowo: str) -> FaktyPlanu | None:
        return self.f.plan(_kod_planu(self.f, slowo))

    def _rozbieznosc(
        self, zrodlo: str, rodzaj: str, zdanie: str, jest: object, powinno: object
    ) -> Rozbieznosc:
        return Rozbieznosc(zrodlo, rodzaj, _skrot(zdanie), str(jest), str(powinno))

    # -- kontrola jednego zdania --

    def zdanie(self, s: Segment, zdanie: str, poprzednie: str) -> Iterator[Rozbieznosc]:
        f = self.f
        plan_segmentu = f.plan(s.plan) if s.plan else None
        kontekst = f"{poprzednie} {zdanie}"
        yield from self._przestrzen(s, zdanie, plan_segmentu)
        yield from self._proba(s, zdanie, plan_segmentu)
        yield from self._zadania(s, zdanie, kontekst, plan_segmentu)
        yield from self._zakres(s, zdanie, plan_segmentu)
        yield from self._przedluzenia(s, zdanie)
        yield from self._reszta(s, zdanie, kontekst, plan_segmentu)

    def _przestrzen(self, s: Segment, zdanie: str, plan_segmentu: FaktyPlanu | None) -> Iterator[Rozbieznosc]:
        f = self.f
        dozwolone = {plan.przestrzen_mb for plan in f.plany} | {f.plik_mb, f.bez_planu_przestrzen_mb}
        dozwolone |= {plan.probny_przestrzen_mb for plan in f.plany_z_proba}
        for m in self.gb.finditer(zdanie):
            if m.group("u"):
                continue  # ułamki („2,8 MB” na makiecie pliku) nie opisują planów
            mb = int(m.group("n")) * (1024 if m.group("j") == "GB" else 1)
            if mb not in dozwolone:
                yield self._rozbieznosc(
                    s.zrodlo,
                    "przestrzeń albo limit pliku",
                    zdanie,
                    m.group(0),
                    " / ".join(opis_przestrzeni(w) for w in sorted(dozwolone)),
                )
                continue
            plan = None
            po = self.po_gb_plan.match(zdanie[m.end() :])
            przed = self.przed_gb_plan.search(zdanie[: m.start()])
            if po:
                plan = self._plan(po.group("p"))
            elif przed:
                plan = self._plan(przed.group("p"))
            if plan is not None and m.group("j") == "GB" and mb != plan.przestrzen_mb:
                yield self._rozbieznosc(
                    s.zrodlo,
                    f"przestrzeń planu {plan.nazwa}",
                    zdanie,
                    m.group(0),
                    opis_przestrzeni(plan.przestrzen_mb),
                )
        for m in self.do_gb_przestrzeni.finditer(zdanie):
            najwieksza = max(plan.przestrzen_mb for plan in f.plany)
            if int(m.group("n")) * 1024 != najwieksza:
                yield self._rozbieznosc(
                    s.zrodlo, "największa przestrzeń planu", zdanie, m.group(0), opis_przestrzeni(najwieksza)
                )
        for m in self.zakres_gb.finditer(zdanie):
            przestrzenie = [plan.przestrzen_mb for plan in f.plany]
            if (int(m.group("a")) * 1024, int(m.group("b")) * 1024) != (min(przestrzenie), max(przestrzenie)):
                yield self._rozbieznosc(
                    s.zrodlo,
                    "rozpiętość przestrzeni planów",
                    zdanie,
                    m.group(0),
                    f"od {opis_przestrzeni(min(przestrzenie))} do {opis_przestrzeni(max(przestrzenie))}",
                )
        for wzorzec in (self.plik_gb, self.najwiekszy_plik):
            for m in wzorzec.finditer(zdanie):
                if int(m.group("n")) * 1024 != f.plik_mb:
                    yield self._rozbieznosc(
                        s.zrodlo, "limit jednego pliku", zdanie, m.group(0), opis_przestrzeni(f.plik_mb)
                    )
        if plan_segmentu is not None:
            # Cennik: zdanie należy do planu, więc przestrzeń bez nazwy planu dotyczy właśnie jego.
            for m in self.gb.finditer(zdanie):
                if m.group("j") == "GB" and "plik" not in zdanie[max(0, m.start() - 20) : m.start()].lower():
                    mb = int(m.group("n")) * 1024
                    if mb != plan_segmentu.przestrzen_mb and not self.po_gb_plan.match(zdanie[m.end() :]):
                        yield self._rozbieznosc(
                            s.zrodlo,
                            f"przestrzeń planu {plan_segmentu.nazwa}",
                            zdanie,
                            m.group(0),
                            opis_przestrzeni(plan_segmentu.przestrzen_mb),
                        )

    def _proba(self, s: Segment, zdanie: str, plan_segmentu: FaktyPlanu | None) -> Iterator[Rozbieznosc]:
        f = self.f
        z_proba = f.plany_z_proba
        dni = {plan.okres_probny_dni for plan in z_proba}
        konto_probne = bool(self.konto_probne.search(zdanie))
        twierdzenia: list[tuple[str, int]] = []
        for wzorzec in self.dni_probne:
            for m in wzorzec.finditer(zdanie):
                grupy = m.groupdict()
                wartosc = _PRZEDROSTKI[grupy["p"].lower()] if grupy.get("p") else _liczba(grupy["n"])
                twierdzenia.append((m.group(0), wartosc))
        if not konto_probne and self.okres_probny.search(zdanie):
            twierdzenia += [(m.group(0), _liczba(m.group("n"))) for m in self.po_dniach.finditer(zdanie)]
        for tekst, wartosc in twierdzenia:
            if wartosc not in dni:
                powinno = " / ".join(f"{d} dni" for d in sorted(dni)) or "brak okresu próbnego"
                yield self._rozbieznosc(s.zrodlo, "okres próbny", zdanie, tekst, powinno)
        if twierdzenia and z_proba:
            nazwy = {plan.kod for plan in z_proba}
            wspomniane = {_kod_planu(f, m.group(0)) for m in re.finditer(self.plany, zdanie)}
            if plan_segmentu is not None:
                wspomniane.add(plan_segmentu.kod)
            bez_proby = wspomniane - nazwy
            if bez_proby and not wspomniane & nazwy and not re.search(r"\bnie\b|\bbez\b", zdanie):
                obce = ", ".join(sorted(f.plan(kod).nazwa for kod in bez_proby if f.plan(kod)))
                yield self._rozbieznosc(
                    s.zrodlo,
                    "okres próbny w planie bez okresu próbnego",
                    zdanie,
                    obce,
                    ", ".join(plan.nazwa for plan in z_proba),
                )
            if len(z_proba) < len(f.plany) and re.search(r"\bwszystk\w+\s+(?:trzy\s+)?plan", zdanie, re.I):
                yield self._rozbieznosc(
                    s.zrodlo,
                    "okres próbny we wszystkich planach",
                    zdanie,
                    "wszystkie plany",
                    ", ".join(plan.nazwa for plan in z_proba),
                )
        if konto_probne:
            for wzorzec in self.dni_konta:
                for m in wzorzec.finditer(zdanie):
                    if _liczba(m.group("n")) != f.konto_probne_dni:
                        yield self._rozbieznosc(
                            s.zrodlo,
                            "czas życia konta próbnego",
                            zdanie,
                            m.group(0),
                            f"{f.konto_probne_dni} dni",
                        )

    def _zadania(
        self, s: Segment, zdanie: str, kontekst: str, plan_segmentu: FaktyPlanu | None
    ) -> Iterator[Rozbieznosc]:
        f = self.f
        dozwolone = {plan.zadania_naraz for plan in f.plany} | {f.bez_planu_zadania_naraz}
        for m in self.zadania.finditer(zdanie):
            wartosc = _liczba(m.group("n"))
            if wartosc not in dozwolone:
                yield self._rozbieznosc(
                    s.zrodlo,
                    "zadania naraz",
                    zdanie,
                    m.group(0),
                    " / ".join(str(w) for w in sorted(dozwolone)),
                )
            elif (
                plan_segmentu is not None
                and wartosc != plan_segmentu.zadania_naraz
                and "zamiast" not in zdanie
            ):
                yield self._rozbieznosc(
                    s.zrodlo,
                    f"zadania naraz w planie {plan_segmentu.nazwa}",
                    zdanie,
                    m.group(0),
                    plan_segmentu.zadania_naraz,
                )
        for m in self.zamiast.finditer(zdanie):
            wyzszy = plan_segmentu if plan_segmentu is not None and plan_segmentu != f.plan_bazowy else None
            oczekiwane_a = {wyzszy.zadania_naraz} if wyzszy else {p.zadania_naraz for p in f.plany[1:]}
            a, b = _liczba(m.group("a")), _liczba(m.group("b"))
            if a not in oczekiwane_a or b != f.plan_bazowy.zadania_naraz:
                yield self._rozbieznosc(
                    s.zrodlo,
                    "zadania naraz (porównanie planów)",
                    zdanie,
                    m.group(0),
                    f"{'/'.join(str(x) for x in sorted(oczekiwane_a))} zamiast {f.plan_bazowy.zadania_naraz}",
                )
        for m in self.plan_zadania.finditer(zdanie):
            plan = self._plan(m.group("p"))
            if plan is not None and _liczba(m.group("n")) != plan.zadania_naraz:
                yield self._rozbieznosc(
                    s.zrodlo, f"zadania naraz w planie {plan.nazwa}", zdanie, m.group(0), plan.zadania_naraz
                )
        zadania = bool(self.kontekst_zadan.search(kontekst))
        skrzynki = bool(self.kontekst_skrzynek.search(kontekst))
        if zadania == skrzynki:
            return  # bez kontekstu (albo z oboma naraz) liczba przy nazwie planu jest niejednoznaczna
        for wzorzec in (self.liczba_w_planie, self.plan_liczba):
            for m in wzorzec.finditer(zdanie):
                plan = self._plan(m.group("p"))
                if plan is None:
                    continue
                wartosc = _liczba(m.group("n"))
                oczekiwane = plan.zadania_naraz if zadania else plan.skrzynki_poczty
                if wartosc != oczekiwane:
                    rodzaj = "zadania naraz" if zadania else "adresy e-mail"
                    yield self._rozbieznosc(
                        s.zrodlo, f"{rodzaj} w planie {plan.nazwa}", zdanie, m.group(0), oczekiwane
                    )

    def _zakres(self, s: Segment, zdanie: str, plan_segmentu: FaktyPlanu | None) -> Iterator[Rozbieznosc]:
        f = self.f
        wyzsze = [plan for plan in f.plany[1:] if plan.kredyty_okresowo != f.plan_bazowy.kredyty_okresowo]
        if plan_segmentu is not None and plan_segmentu in wyzsze:
            wyzsze = [plan_segmentu]
        oczekiwane = {round(f.krotnosc(plan), 2) for plan in wyzsze}
        for wzorzec in self.krotnosc:
            for m in wzorzec.finditer(zdanie):
                grupy = m.groupdict()
                wartosc = _PRZEDROSTKI[grupy["p"].lower()] if grupy.get("p") else _liczba(grupy["n"])
                if wartosc not in oczekiwane:
                    powinno = (
                        " / ".join(f"{w:g} razy" for w in sorted(oczekiwane)) or "brak większego zakresu"
                    )
                    yield self._rozbieznosc(s.zrodlo, "krotność zakresu pracy", zdanie, m.group(0), powinno)

    def _przedluzenia(self, s: Segment, zdanie: str) -> Iterator[Rozbieznosc]:
        f = self.f
        kwoty = [kwota // 100 for kwota in f.doladowania_gr]
        opis = ", ".join(str(k) for k in kwoty[:-1]) + f" albo {kwoty[-1]} zł" if kwoty else "brak"
        for m in self.lista_kwot.finditer(zdanie):
            wartosci = [int(x) for x in re.findall(r"\d+", m.group("l"))]
            if len(wartosci) >= 3 and self.kontekst_przedluzen.search(zdanie) and wartosci != kwoty:
                yield self._rozbieznosc(s.zrodlo, "kwoty przedłużenia", zdanie, m.group(0), opis)
        if not self.kontekst_przedluzen.search(zdanie):
            return
        for m in self.zakres_kwot.finditer(zdanie):
            if kwoty and (int(m.group("a")), int(m.group("b"))) != (min(kwoty), max(kwoty)):
                yield self._rozbieznosc(
                    s.zrodlo, "kwoty przedłużenia", zdanie, m.group(0), f"{min(kwoty)}–{max(kwoty)} zł"
                )
        if re.search(r"doład\w*|przedłuż\w*", zdanie, re.I):
            for m in self.od_kwoty.finditer(zdanie):
                if kwoty and int(m.group("n")) != min(kwoty):
                    yield self._rozbieznosc(
                        s.zrodlo, "najniższa kwota przedłużenia", zdanie, m.group(0), f"od {min(kwoty)} zł"
                    )
        for m in self.liczba_kwot.finditer(zdanie):
            if _liczba(m.group("n")) != len(kwoty):
                yield self._rozbieznosc(s.zrodlo, "liczba kwot przedłużenia", zdanie, m.group(0), len(kwoty))
        for m in self.dowolna_kwota.finditer(zdanie):
            yield self._rozbieznosc(
                s.zrodlo, "kwota przedłużenia do wyboru", zdanie, m.group(0), f"wyłącznie {opis}"
            )

    def _reszta(
        self, s: Segment, zdanie: str, kontekst: str, plan_segmentu: FaktyPlanu | None
    ) -> Iterator[Rozbieznosc]:
        f = self.f
        for m in self.liczba_planow.finditer(zdanie):
            if _liczba(m.group("n")) != len(f.plany):
                yield self._rozbieznosc(s.zrodlo, "liczba planów", zdanie, m.group(0), len(f.plany))
        z_adresami = [plan for plan in f.plany if plan.skrzynki_poczty]
        for m in self.do_adresow.finditer(zdanie):
            oczekiwane = (
                {plan_segmentu.skrzynki_poczty}
                if plan_segmentu
                else {max(p.skrzynki_poczty for p in z_adresami)}
            )
            if _liczba(m.group("n")) not in oczekiwane:
                yield self._rozbieznosc(
                    s.zrodlo, "adresy e-mail w planie", zdanie, m.group(0), "/".join(map(str, oczekiwane))
                )
        if self.kontekst_skrzynek.search(kontekst):
            for m in self.do_zamiast.finditer(zdanie):
                najwiecej = max(plan.skrzynki_poczty for plan in f.plany)
                if (_liczba(m.group("a")), _liczba(m.group("b"))) != (
                    najwiecej,
                    f.plan_bazowy.skrzynki_poczty,
                ):
                    yield self._rozbieznosc(
                        s.zrodlo,
                        "adresy e-mail (porównanie planów)",
                        zdanie,
                        m.group(0),
                        f"do {najwiecej} zamiast {f.plan_bazowy.skrzynki_poczty}",
                    )
        z_miejscami = [plan for plan in f.plany if plan.oplata_za_miejsce]
        if z_miejscami:
            for wzorzec in self.miejsca:
                for m in wzorzec.finditer(zdanie):
                    if _liczba(m.group("n")) != z_miejscami[0].miejsca_min:
                        yield self._rozbieznosc(
                            s.zrodlo,
                            "najmniejsza liczba użytkowników Grupy",
                            zdanie,
                            m.group(0),
                            z_miejscami[0].miejsca_min,
                        )
        for m in self.nazwa_po_planie.finditer(zdanie):
            slowo = m.group("s")
            if _kod_planu(f, slowo) or slowo.startswith(("Tw", "Nexus", "Danaco")):
                continue
            yield self._rozbieznosc(
                s.zrodlo, "nazwa planu", zdanie, m.group(0), ", ".join(plan.nazwa for plan in f.plany)
            )
        for m in self.czas_zadania.finditer(zdanie):
            godziny = 24 if m.group("d") else _liczba(m.group("n"))
            if godziny * 60 != f.limit_zadania_min:
                yield self._rozbieznosc(
                    s.zrodlo, "limit czasu zadania", zdanie, m.group(0), _godziny(f.limit_zadania_min)
                )
        for wzorzec in self.czas_badania:
            for m in wzorzec.finditer(zdanie):
                if _liczba(m.group("n")) * 60 != f.limit_badania_min:
                    yield self._rozbieznosc(
                        s.zrodlo,
                        "limit czasu zadania badawczego",
                        zdanie,
                        m.group(0),
                        _godziny(f.limit_badania_min),
                    )
        if f.ceny_znane:
            ceny = {plan.cena_miesiac_gr for plan in f.plany} | {plan.cena_rok_gr for plan in f.plany}
            miejsca = {plan.cena_miejsca_miesiac_gr for plan in f.plany} | {
                plan.cena_miejsca_rok_gr for plan in f.plany
            }
            for m in self.cena_okresu.finditer(zdanie):
                if int(m.group("n")) * 100 not in ceny - {0}:
                    yield self._rozbieznosc(
                        s.zrodlo,
                        "cena planu",
                        zdanie,
                        m.group(0),
                        " / ".join(_zl(c) for c in sorted(ceny - {0})),
                    )
            for m in self.cena_miejsca.finditer(zdanie):
                if int(m.group("n")) * 100 not in miejsca - {0}:
                    yield self._rozbieznosc(
                        s.zrodlo,
                        "cena za użytkownika",
                        zdanie,
                        m.group(0),
                        " / ".join(_zl(c) for c in sorted(miejsca - {0})),
                    )


def sprawdz_teksty(f: Fakty, segmenty: Iterable[Segment]) -> list[Rozbieznosc]:
    """Rozbieżności tekstów z listą faktów — każde twierdzenie osobno, bez powtórzeń."""
    kontrola = _Kontrola(f)
    wynik: list[Rozbieznosc] = []
    widziane: set[tuple[str, str, str, str]] = set()
    for segment in segmenty:
        poprzednie = ""
        for zdanie in _zdania(segment.tekst):
            for rozbieznosc in kontrola.zdanie(segment, zdanie, poprzednie):
                klucz = (rozbieznosc.zrodlo, rozbieznosc.rodzaj, rozbieznosc.jest, rozbieznosc.powinno)
                if klucz not in widziane:
                    widziane.add(klucz)
                    wynik.append(rozbieznosc)
            poprzednie = zdanie
    return wynik


# --- powierzchnie oferty w repozytorium -----------------------------------------------------------

#: Co jest powierzchnią oferty. Pomijane: testy, pliki generowane (``dane/narzedzia.ts``),
#: projekt dokumentów 1.4 (``tresc-prawna-projekt.ts`` — niepublikowany), panel administratora,
#: szkice portalu, pliki README katalogów treści (nie są publikowane) i ``platnosci/api.ts`` —
#: jego napisy to formy do liczb z serwera („jedno zadanie naraz” dla wartości 1), nie twierdzenia.
POWIERZCHNIE: tuple[tuple[str, tuple[str, ...]], ...] = (
    ("strona produktu", ("frontend/src/landing", "frontend/src/seo.ts")),
    (
        "portal",
        (
            "frontend/src/portal",
            "docs/portal/tresci-blog",
            "docs/portal/tresci-wiedza",
            "docs/portal/tresci-startowe",
        ),
    ),
    (
        "aplikacja",
        (
            "frontend/src/platnosci",
            "frontend/src/shell",
            "frontend/src/demo",
            "frontend/src/components",
            "frontend/src/modules",
            "frontend/src/ui",
            "frontend/src/App.tsx",
            "backend/nexus/platnosci/stany.py",
        ),
    ),
    ("wiadomości", ("backend/nexus/portal/szablony_poczty",)),
)
POMIJANE = re.compile(
    r"(\.test\.|__tests__/|/dane/narzedzia\.ts$|tresc-prawna-projekt\.ts$|PanelAdministratora\.tsx$|/README\.md$"
    r"|/platnosci/api\.ts$)"
)

#: Rozbieżności znane i przypisane decyzji — raportowane, ale nie zatrzymują wydania. Pozycja
#: znika, gdy decyzja zapadnie i tekst albo konfiguracja zostaną poprawione (test pilnuje,
#: żeby wpis nie wisiał, kiedy rozbieżności już nie ma).
ZNANE: tuple[tuple[str, str, str], ...] = (
    # (fragment ścieżki źródła, rodzaj rozbieżności, decyzja i powód)
    (
        "frontend/src/landing/tresc.ts",
        "limit czasu zadania",
        "D07 — tekst mówi „2 godziny” (produkcja: 120 min), domyślne w kodzie 24 h; rozstrzyga właściciel",
    ),
    (
        "frontend/src/portal/tresc-prawna.ts",
        "kwota przedłużenia do wyboru",
        "regulamin 1.3 (§ 1 „Zakres pracy”) mówi o kwocie wskazanej przez Użytkownika; projekt 1.4 "
        "(tresc-prawna-projekt.ts) podaje pięć stałych kwot — czeka na radcę (Z38/S19)",
    ),
)


def znana(rozbieznosc: Rozbieznosc) -> str:
    """Powód z ``ZNANE`` albo pusty napis, gdy rozbieżność jest nowa."""
    for sciezka, rodzaj, powod in ZNANE:
        if sciezka in rozbieznosc.zrodlo and rozbieznosc.rodzaj == rodzaj:
            return powod
    return ""


def _pliki(korzen: Path, sciezka: str) -> Iterator[Path]:
    cel = korzen / sciezka
    if cel.is_file():
        yield cel
    elif cel.is_dir():
        for plik in sorted(cel.rglob("*")):
            if plik.suffix in (".ts", ".tsx", ".md", ".txt", ".py", ".json") and plik.is_file():
                yield plik


def _bez_komentarzy_ts(zrodlo: str) -> str:
    """Kod TS/TSX bez komentarzy; napisy zostają nietknięte (także „//” w adresach)."""
    wynik: list[str] = []
    i, n = 0, len(zrodlo)
    while i < n:
        znak = zrodlo[i]
        if zrodlo.startswith("//", i):
            koniec = zrodlo.find("\n", i)
            i = n if koniec < 0 else koniec
            continue
        if zrodlo.startswith("/*", i):
            koniec = zrodlo.find("*/", i + 2)
            i = n if koniec < 0 else koniec + 2
            continue
        if znak in "\"'`":
            j = i + 1
            while j < n and zrodlo[j] != znak:
                if zrodlo[j] == "\\":
                    j += 2
                    continue
                if znak != "`" and zrodlo[j] == "\n":
                    break
                j += 1
            wynik.append(zrodlo[i : j + 1])
            i = j + 1
            continue
        wynik.append(znak)
        i += 1
    return "".join(wynik)


_NAPISY_TS = (
    re.compile(r'"((?:[^"\\\n]|\\.)*)"'),
    re.compile(r"'((?:[^'\\\n]|\\.)*)'"),
    re.compile(r"`((?:[^`\\]|\\.)*)`", re.S),
    re.compile(r">([^<>{}\"'`=;]*[A-Za-zĄĆĘŁŃÓŚŹŻąćęłńóśźż][^<>{}\"'`=;]*)<"),
)


_PARA_TS = re.compile(r'\{\s*\w+:\s*"((?:[^"\\\n]|\\.)*)",\s*\w+:\s*"((?:[^"\\\n]|\\.)*)",?\s*\}')


def _napisy_ts(zrodlo: str) -> list[str]:
    """Literały napisów i tekst JSX; para w małym obiekcie („liczba” i „podpis”) także razem."""
    kod = _bez_komentarzy_ts(zrodlo)
    napisy = [m.group(1) for wzorzec in _NAPISY_TS for m in wzorzec.finditer(kod) if m.group(1).strip()]
    napisy += [f"{m.group(1)} — {m.group(2)}" for m in _PARA_TS.finditer(kod)]
    return napisy


def _napisy_py(zrodlo: str) -> list[str]:
    """Napisy z kodu Pythona bez docstringów (to opisy dla programisty, nie tekst dla klienta)."""
    drzewo = ast.parse(zrodlo)
    docstringi: set[int] = set()
    for wezel in ast.walk(drzewo):
        if (
            isinstance(wezel, (ast.Module, ast.ClassDef, ast.FunctionDef, ast.AsyncFunctionDef))
            and wezel.body
        ):
            pierwszy = wezel.body[0]
            if isinstance(pierwszy, ast.Expr) and isinstance(pierwszy.value, ast.Constant):
                docstringi.add(id(pierwszy.value))
    return [
        wezel.value
        for wezel in ast.walk(drzewo)
        if isinstance(wezel, ast.Constant) and isinstance(wezel.value, str) and id(wezel) not in docstringi
    ]


def _napisy_wiadomosci(zrodlo: str) -> list[str]:
    """Z metadanych poczty: tematy, zajawki i przykłady zmiennych (opisy zmiennych są wewnętrzne)."""

    def napisy(wartosc: Any) -> list[str]:
        if isinstance(wartosc, str):
            return [wartosc]
        if isinstance(wartosc, list):
            return [napis for element in wartosc for napis in napisy(element)]
        if isinstance(wartosc, dict):
            return [napis for element in wartosc.values() for napis in napisy(element)]
        return []

    dane = json.loads(zrodlo)
    wynik: list[str] = []
    for wiadomosc in dane.get("wiadomosci", []):
        wynik += [wiadomosc.get("temat", ""), wiadomosc.get("preheader", "")]
        for zmienna in (wiadomosc.get("zmienne") or {}).values():
            wynik += napisy(zmienna.get("przyklad"))
    return wynik


def segmenty_pliku(plik: Path, zrodlo_opis: str) -> list[Segment]:
    tekst = plik.read_text(encoding="utf-8")
    if plik.suffix in (".ts", ".tsx"):
        napisy = _napisy_ts(tekst)
    elif plik.suffix == ".py":
        napisy = _napisy_py(tekst)
    elif plik.suffix == ".json":
        napisy = _napisy_wiadomosci(tekst) if plik.name == "wiadomosci.json" else []
    elif plik.suffix == ".txt":
        # Szablon tekstowy poczty: wiersz to jednostka (nagłówek, wiersz tabeli, akapit), bez Jinja.
        napisy = re.sub(r"\{%.*?%\}", " ", tekst).splitlines()
    else:
        # Markdown: akapity łamane w wierszach, więc jednostką jest akapit.
        napisy = re.split(r"\n\s*\n", tekst)
    return [Segment(zrodlo_opis, napis) for napis in napisy if napis.strip()]


def segmenty_katalogu() -> list[Segment]:
    """Zdania katalogu planów — to one idą przez cennik na każdą powierzchnię."""
    from nexus.platnosci import plany

    wynik = []
    for pozycja in plany.KATALOG:
        for tekst in (pozycja.opis, pozycja.znacznik, *pozycja.zawartosc):
            wynik.append(Segment(f"cennik: plan {pozycja.nazwa}", tekst, pozycja.kod))
    return wynik


def segmenty_cennika(dane: dict[str, Any], zrodlo: str = "cennik") -> list[Segment]:
    """Zdania z odpowiedzi ``GET /api/platnosci/cennik`` (opis, znacznik, zawartość planów)."""
    wynik = []
    for plan in dane.get("plany") or []:
        for tekst in (plan.get("opis", ""), plan.get("znacznik", ""), *(plan.get("zawartosc") or [])):
            wynik.append(
                Segment(f"{zrodlo}: plan {plan.get('nazwa', '')}", str(tekst), str(plan.get("kod", "")))
            )
    return wynik


def segmenty_powierzchni(korzen: Path = KORZEN) -> list[Segment]:
    """Wszystkie teksty powierzchni oferty z repozytorium (bez cennika, który daje serwer)."""
    wynik: list[Segment] = []
    for powierzchnia, sciezki in POWIERZCHNIE:
        for sciezka in sciezki:
            for plik in _pliki(korzen, sciezka):
                wzgledna = plik.relative_to(korzen).as_posix()
                if POMIJANE.search("/" + wzgledna):
                    continue
                if plik.suffix in (".html",):
                    continue
                wynik += segmenty_pliku(plik, f"{powierzchnia}: {wzgledna}")
    return wynik


@dataclass
class Wynik:
    """Wynik kontroli: nowe rozbieżności (zatrzymują wydanie) i znane (czekają na decyzję)."""

    nowe: list[Rozbieznosc] = field(default_factory=list)
    znane: list[tuple[Rozbieznosc, str]] = field(default_factory=list)
    zdania: int = 0


def sprawdz_powierzchnie(f: Fakty, korzen: Path = KORZEN, cennik: dict[str, Any] | None = None) -> Wynik:
    """Kontrola powierzchni repozytorium i zdań cennika (z serwera albo z katalogu)."""
    segmenty = segmenty_powierzchni(korzen)
    segmenty += segmenty_cennika(cennik) if cennik is not None else segmenty_katalogu()
    wynik = Wynik(zdania=sum(len(_zdania(segment.tekst)) for segment in segmenty))
    for rozbieznosc in sprawdz_teksty(f, segmenty):
        powod = znana(rozbieznosc)
        if powod:
            wynik.znane.append((rozbieznosc, powod))
        else:
            wynik.nowe.append(rozbieznosc)
    return wynik


# --- lista w Markdown i wiersz poleceń ------------------------------------------------------------


def lista_markdown(f: Fakty) -> str:
    """Lista faktów do przeczytania przez człowieka (``docs/platnosci/FAKTY.md``)."""
    wiersze = [
        "# Wiążące fakty o planach",
        "",
        "Plik generowany: `python -m nexus.platnosci.fakty --zapisz` (katalog `backend/`).",
        "Nie edytuj ręcznie — źródłem są `backend/nexus/platnosci/plany.py`, `kredyty.py`,",
        "`uslugi.py`, `api/auth.py` i konfiguracja serwera. Ceny ustala środowisko",
        "(`NEXUS_PLATNOSCI_KWOTY`) — podaje je `GET /api/platnosci/cennik`. Kontrola tekstów:",
        "`backend/tests/test_spojnosc_oferty.py`; opis: `docs/platnosci/README.md` rozdz. 14.",
        "",
        "## Plany",
        "",
        "| Fakt | " + " | ".join(plan.nazwa for plan in f.plany) + " |",
        "|---|" + "---|" * len(f.plany),
    ]

    def wiersz(nazwa: str, wartosci: Iterable[object]) -> None:
        wiersze.append(f"| {nazwa} | " + " | ".join(str(w) for w in wartosci) + " |")

    wiersz("Kod w katalogu", (f"`{plan.kod}`" for plan in f.plany))
    wiersz("Zadania naraz", (plan.zadania_naraz for plan in f.plany))
    wiersz(
        "Przestrzeń konta",
        (
            opis_przestrzeni(plan.przestrzen_mb) + (" na osobę" if plan.oplata_za_miejsce else "")
            for plan in f.plany
        ),
    )
    wiersz(f"Zakres pracy ({f.plan_bazowy.nazwa} = 1)", (f"{f.krotnosc(plan):g} ×" for plan in f.plany))
    wiersz(
        "Okres próbny", (f"{plan.okres_probny_dni} dni" if plan.okres_probny_dni else "—" for plan in f.plany)
    )
    wiersz(
        "Przestrzeń w okresie próbnym",
        (opis_przestrzeni(plan.probny_przestrzen_mb) if plan.okres_probny_dni else "—" for plan in f.plany),
    )
    wiersz("Adresy @nexus.mail.pl (w przygotowaniu)", (plan.skrzynki_poczty for plan in f.plany))
    wiersz("Wersje plików", ("tak" if plan.wersjonowanie else "nie" for plan in f.plany))
    wiersz("Synchronizacja", ("tak" if plan.synchronizacja else "nie" for plan in f.plany))
    wiersz(
        "Opłata za każdego użytkownika",
        (f"tak, co najmniej {plan.miejsca_min}" if plan.oplata_za_miejsce else "nie" for plan in f.plany),
    )
    wiersze += [
        "",
        "## Wspólne dla planów",
        "",
        "| Fakt | Wartość | Źródło |",
        "|---|---|---|",
        f"| Jeden plik | do {opis_przestrzeni(f.plik_mb)} | "
        "`NEXUS_UPLOAD_LIMIT_MB` (domyślnie w `config.py`) |",
        f"| Konto bez opłaconego planu | {opis_przestrzeni(f.bez_planu_przestrzen_mb)}, "
        f"{f.bez_planu_zadania_naraz} zadania naraz | `uprawnienia.limity_planu` |",
        "| Przedłużenie dostępu | " + ", ".join(str(k // 100) for k in f.doladowania_gr) + " zł "
        "(wyłącznie te kwoty) | `kredyty.KWOTY_DOLADOWANIA_GR` |",
        f"| Konto próbne (`/wyprobuj`) | {f.konto_probne_dni} dni | `api/auth.GOSC_DNI` |",
        f"| Czas zwykłego zadania | najwyżej {_godziny(f.limit_zadania_min)} (domyślnie w kodzie) | "
        "`NEXUS_RUN_TIMEOUT_MINUTES`; produkcja: 120 min — decyzja D07 otwarta |",
        f"| Czas zadania badawczego | najwyżej {_godziny(f.limit_badania_min)} | "
        "`NEXUS_RUN_TIMEOUT_RESEARCH_MINUTES` |",
        "| Ceny planów | z konfiguracji instalacji | `NEXUS_PLATNOSCI_KWOTY` → `GET /api/platnosci/cennik` |",
        "",
        "## Zdania z liczbami",
        "",
        "Wzorzec faktów dla autorów tekstów — liczby i warunki, nie gotowe brzmienie.",
        "",
        *[f"- {zdanie}" for zdanie in zdania(f) if not zdanie.startswith("Czas zadania")],
        "",
        "## Znane rozbieżności (czekają na decyzję)",
        "",
        *[f"- `{sciezka}` — {rodzaj}: {powod}." for sciezka, rodzaj, powod in ZNANE],
        "",
    ]
    return "\n".join(wiersze)


def _wczytaj_cennik(sciezka: str) -> dict[str, Any]:
    return json.loads(Path(sciezka).read_text(encoding="utf-8"))


def main(argumenty: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Wiążące fakty o planach i kontrola powierzchni oferty.")
    parser.add_argument("--json", action="store_true", help="lista faktów jako JSON")
    parser.add_argument("--sprawdz", action="store_true", help="kontrola tekstów powierzchni w repozytorium")
    parser.add_argument(
        "--cennik", default="", help="zapisana odpowiedź GET /api/platnosci/cennik (np. produkcji)"
    )
    parser.add_argument("--zapisz", action="store_true", help=f"zapisuje {PLIK_LISTY}")
    opcje = parser.parse_args(argumenty)

    fakty = z_katalogu()
    cennik = _wczytaj_cennik(opcje.cennik) if opcje.cennik else None
    kod = 0
    if cennik is not None:
        z_serwera = z_cennika(cennik, fakty)
        roznice = porownaj(fakty, z_serwera)
        for roznica in roznice:
            print(f"KATALOG ≠ CENNIK  {roznica}")
        kod = 1 if roznice else 0
        fakty = z_serwera
    if opcje.zapisz:
        (KORZEN / PLIK_LISTY).write_text(lista_markdown(z_katalogu(ustawienia_domyslne())), encoding="utf-8")
        print(f"Zapisano {PLIK_LISTY}.")
        return 0
    if opcje.sprawdz:
        wynik = sprawdz_powierzchnie(fakty, KORZEN, cennik)
        for rozbieznosc in wynik.nowe:
            print(f"BŁĄD   {rozbieznosc}")
        for rozbieznosc, powod in wynik.znane:
            print(f"ZNANA  {rozbieznosc} [{powod}]")
        print(f"Zdań: {wynik.zdania}; rozbieżności nowych: {len(wynik.nowe)}, znanych: {len(wynik.znane)}.")
        return 1 if wynik.nowe or kod else 0
    if opcje.json:
        print(json.dumps({**asdict(fakty), "zdania": zdania(fakty)}, ensure_ascii=False, indent=2))
        return kod
    print(lista_markdown(fakty))
    return kod


if __name__ == "__main__":
    sys.exit(main())
