# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/payments/credits.py
# Responsibility:   Implements credits.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Kredyty konta: cennik pracy w Nexusie i rozliczenie w księdze Nexus Home.

Kredyt jest jednostką pracy, nie pieniądzem. Konto dostaje przydział z planu w Nexus Home, a Nexus
liczy koszt zakończonej pracy według poniższego cennika i zgłasza obciążenie do Home
(``nexus.home.settlement``). Saldo bliskie zeru zatrzymuje kolejne zlecenia, zanim zaczną się liczyć —
inaczej użytkownik dowiadywałby się o braku środków w połowie pracy. Historię zmian salda prowadzi Home.
"""

from __future__ import annotations

import math
import os
import uuid
from collections.abc import Iterable
from dataclasses import dataclass, field
from datetime import datetime, timedelta
from typing import Any

from nexus.config import Settings
from nexus.db import Database
from nexus.home import settlement as rozliczenie

# --- cennik kredytów -------------------------------------------------------------------
#
# To jest **nasz** przelicznik, niezależny od tego, jak rozliczamy się z dostawcą modelu.
# Użytkownik płaci nam za kredyty i zużywa je według poniższych stawek; limity i koszty po
# stronie silnika są sprawą między nami a dostawcą i nigdzie nie wychodzą na wierzch.
#
# Stawki są w kredytach i całkowite, żeby saldo liczyło się dokładnie, bez ułamków groszy.
# Każdą z nich można zmienić zmienną środowiskową bez wydawania nowej wersji.


def stawka(nazwa: str, domyslna: int) -> int:
    """Stawka cennika ze zmiennej środowiskowej (albo wartość domyślna).

    Odczyt przy każdym użyciu, a nie raz przy imporcie: zmiana cennika ma działać po
    restarcie usługi, bez wydawania nowej wersji i bez przeładowywania modułu.
    """
    surowa = os.environ.get(f"DANACO_NEXUS_1_CREDIT_{nazwa}", "")
    try:
        return max(int(surowa), 0) if surowa else domyslna
    except ValueError:
        return domyslna


# Za tysiąc żetonów wysłanych do modelu (treść rozmowy, fragmenty plików, kontekst).
DOMYSLNIE_1K_WEJSCIE = 1
# Za tysiąc żetonów wygenerowanych przez model. Droższe, bo droższe jest też u dostawcy.
DOMYSLNIE_1K_WYJSCIE = 5
# Za tysiąc żetonów zapisanych przez model do pamięci podręcznej (na przykład instrukcja na początku
# rozmowy). Zapis zużywa limit kont silnika jak zwykłe wejście.
DOMYSLNIE_1K_ZAPIS_PAMIECI = 1
# Najmniejsza opłata za przebieg: nawet krótka odpowiedź zajmuje maszynę.
DOMYSLNIE_MINIMUM = 1
# Dopłata za czas pracy narzędzia: kredyt za każde pełne ``KROK`` sekund ponad ``PROG`` sekund.
# Obejmuje każde narzędzie, także dodane w przyszłości — żadne nie zostaje bez ceny.
DOMYSLNIE_CZAS_PROG_S = 10
DOMYSLNIE_CZAS_KROK_S = 10
# Maszyny wirtualne narzędzia ``srodowisko``: kredyty za rozpoczętą minutę pracy w przebiegu.
DOMYSLNIE_MASZYNA_ZA_MINUTE = {"windows": 5, "android": 5, "linux": 2}
#: Operacje ``srodowisko``, które nie korzystają z maszyny (informacja o strefie).
OPERACJE_BEZ_MASZYNY = frozenset({"stan", "wykaz", "instrukcja"})
# Poniżej tej wartości nie przyjmujemy nowego zlecenia.
PROG_ZLECENIA = 1
#: Udział zużycia, od którego dostęp „dobiega końca” (pasek w aplikacji, wiadomość e-mail).
PROG_OSTRZEZENIA = 0.85
#: Pole ``szczegoly`` wpisu za przebieg: najwyższy identyfikator rozliczonego wywołania narzędzia.
KLUCZ_NARZEDZIA_DO = "narzedzia_do_id"

# Narzędzia, których koszt to czas maszyny, a nie żetony. Powiększanie zdjęcia siecią
# Real-ESRGAN na procesorze potrafi liczyć minuty, a w rozmowie zostawia dwa zdania —
# bez tej tabeli byłoby dla użytkownika praktycznie darmowe.
KOSZT_NARZEDZI: dict[str, int] = {
    "upscale_image": 20,
    "enhance_photo": 8,
    "retouch_portrait": 8,
    "remove_background": 6,
    "change_background": 6,
    "erase_objects": 10,
    "transcribe_audio": 15,
    "ocr_documents": 8,
    "enhance_document_scan": 6,
    "index_documents": 5,
    "translate_document": 5,
    "scholar_search": 4,
    "web_search": 2,
    "web_fetch_page": 2,
}


#: Nagłówek odmowy 402 z braku środków: interfejs pokazuje przy nim przejście do dokupienia
#: dostępu i zmiany planu. Inne odmowy 402 (limity planu) go nie mają.
NAGLOWEK_BRAKU_SRODKOW = {"X-Nexus-Odmowa": "brak-srodkow"}
KOMUNIKAT_WYCZERPANY = (
    "Środki na tym koncie się wyczerpały. Dokup dostęp albo przejdź na wyższy plan, a zadania ruszą od razu."
)
KOMUNIKAT_ZA_MALO = (
    "Środki na koncie nie wystarczą na to zadanie. Dokup dostęp albo przejdź na wyższy plan "
    "i uruchom je ponownie."
)
KOMUNIKAT_BEZ_PLANU = "Konto nie ma jeszcze planu z asystentem. Wybierz plan, a zadania ruszą od razu."


class BrakKredytow(Exception):
    """Konto nie ma środków na kolejne zlecenie: wyczerpane albo za małe na jego koszt.

    Komunikat nie mówi o kredytach: jednostka rozliczeniowa jest nasza, nie użytkownika.
    Ma on wiedzieć, że praca stanęła i jak ją wznowić — liczba, której nigdzie nie widział,
    niczego by tu nie wyjaśniła. ``koszt`` podaje się, gdy saldo jest dodatnie, ale mniejsze
    od kosztu zadania — wtedy konto się nie wyczerpało i komunikat nie może tak twierdzić.
    """

    def __init__(self, saldo: int, koszt: int | None = None, *, bez_planu: bool = False) -> None:
        za_malo = koszt is not None and saldo >= PROG_ZLECENIA
        if bez_planu:
            komunikat = KOMUNIKAT_BEZ_PLANU
        else:
            komunikat = KOMUNIKAT_ZA_MALO if za_malo else KOMUNIKAT_WYCZERPANY
        super().__init__(komunikat)
        self.saldo = saldo
        # 402 Payment Required: dalsza praca wymaga doładowania.
        self.status = 402


@dataclass(frozen=True)
class StanKredytow:
    """Saldo konta w postaci przekazywanej do interfejsu."""

    saldo: int
    przydzielone: int
    zuzyte: int

    def mapa(self) -> dict[str, int]:
        return {"saldo": self.saldo, "przydzielone": self.przydzielone, "zuzyte": self.zuzyte}


@dataclass(frozen=True)
class WywolanieNarzedzia:
    """Wywołanie narzędzia do rozliczenia: nazwa, czas pracy i (dla maszyn) operacja i strefa."""

    nazwa: str
    czas_ms: int = 0
    poczatek: datetime | None = None
    argumenty: dict[str, Any] = field(default_factory=dict)


def doplata_czasowa(czas_ms: int) -> int:
    """Kredyty za czas pracy narzędzia ponad próg (pełne kroki)."""
    prog = stawka("TIME_THRESHOLD_S", DOMYSLNIE_CZAS_PROG_S)
    krok = max(stawka("TIME_STEP_S", DOMYSLNIE_CZAS_KROK_S), 1)
    return max(czas_ms // 1000 - prog, 0) // krok


def koszt_maszyn(wywolania: Iterable[WywolanieNarzedzia]) -> int:
    """Minuty maszyn wirtualnych w przebiegu: od pierwszej do ostatniej operacji na strefie."""
    okna: dict[str, tuple[datetime, datetime]] = {}
    for w in wywolania:
        strefa = str(w.argumenty.get("strefa") or "")
        operacja = str(w.argumenty.get("operacja") or "")
        if w.nazwa != "srodowisko" or w.poczatek is None or operacja in OPERACJE_BEZ_MASZYNY:
            continue
        koniec = w.poczatek + timedelta(milliseconds=w.czas_ms)
        od, do = okna.get(strefa, (w.poczatek, koniec))
        okna[strefa] = (min(od, w.poczatek), max(do, koniec))
    suma = 0
    for strefa, (od, do) in okna.items():
        minuty = max(1, math.ceil((do - od).total_seconds() / 60))
        domyslna = DOMYSLNIE_MASZYNA_ZA_MINUTE.get(strefa, max(DOMYSLNIE_MASZYNA_ZA_MINUTE.values()))
        suma += minuty * stawka(f"MACHINE_{strefa.upper()}", domyslna)
    return suma


def koszt_narzedzi(wywolania: Iterable[str | WywolanieNarzedzia]) -> int:
    """Dopłata za narzędzia liczone czasem maszyny, a nie żetonami.

    Narzędzie z tabeli kosztuje swoją stawkę albo dopłatę czasową, wyższą z nich; pozostałe —
    samą dopłatę czasową. Maszyny wirtualne liczą się minutami (``koszt_maszyn``). Sama nazwa
    (bez czasu) to dawny zapis: liczy się wtedy tylko stawka z tabeli.
    """
    lista = [w if isinstance(w, WywolanieNarzedzia) else WywolanieNarzedzia(w) for w in wywolania]
    za_narzedzia = sum(
        max(KOSZT_NARZEDZI.get(w.nazwa, 0), doplata_czasowa(w.czas_ms))
        for w in lista
        if w.nazwa != "srodowisko"
    )
    return za_narzedzia + koszt_maszyn(lista)


def koszt_przebiegu(uzycie: dict[str, Any] | None, narzedzia: Iterable[str | WywolanieNarzedzia] = ()) -> int:
    """Koszt przebiegu w kredytach: żetony modelu plus dopłata za ciężkie narzędzia.

    Brak danych o zużyciu nie może oznaczać pracy za darmo — wtedy liczy się opłata
    minimalna, tak samo jak przy bardzo krótkiej odpowiedzi. Zaokrąglamy w górę do
    pełnego kredytu; ułamki działałyby na naszą niekorzyść przy tysiącach przebiegów.
    """
    dane = uzycie or {}
    wejscie = int(dane.get("input_tokens") or 0) + int(dane.get("cache_read_input_tokens") or 0)
    zapis = int(dane.get("cache_creation_input_tokens") or 0)
    wyjscie = int(dane.get("output_tokens") or 0)
    za_wejscie = wejscie * stawka("1K_INPUT", DOMYSLNIE_1K_WEJSCIE)
    za_zapis = zapis * stawka("1K_WRITE_MEMORY", DOMYSLNIE_1K_ZAPIS_PAMIECI)
    za_wyjscie = wyjscie * stawka("1K_OUTPUT", DOMYSLNIE_1K_WYJSCIE)
    za_zetony = (za_wejscie + za_zapis + za_wyjscie + 999) // 1000
    return max(za_zetony + koszt_narzedzi(narzedzia), stawka("MINIMUM", DOMYSLNIE_MINIMUM))


async def stan(settings: Settings, owner: uuid.UUID) -> StanKredytow:
    """Saldo konta rozliczeniowego przestrzeni ``owner`` (dla członka grupy — założyciela)."""
    wynik = await rozliczenie.pobierz(settings, owner)
    if wynik is None:
        return StanKredytow(rozliczenie.BEZ_LIMITU, 0, 0)
    return StanKredytow(wynik.saldo, wynik.przydzielone, wynik.zuzyte)


async def sprawdz_przed_zleceniem(settings: Settings, owner: uuid.UUID) -> None:
    """Zatrzymuje zlecenie, gdy konto nie ma kredytów (także konto bez planu z asystentem)."""
    wystarczy, saldo, przydzielone = await rozliczenie.przed_zleceniem(settings, owner)
    if not wystarczy:
        raise BrakKredytow(saldo, bez_planu=przydzielone == 0)


async def obciaz(
    settings: Settings,
    database: Database,
    owner: uuid.UUID,
    ile: int,
    run_id: uuid.UUID,
    uzycie: dict[str, Any] | None = None,
    narzedzia_do: int | None = None,
    opis: str = "Praca agenta",
    wznowienie: int = 0,
) -> int | None:
    """Obciąża konto kosztem zakończonego przebiegu (albo jego części przed wznowieniem).

    ``narzedzia_do`` — najwyższy identyfikator wywołania narzędzia objętego tym obciążeniem: wznowiony
    przebieg rozlicza już tylko wywołania o wyższym (``rozliczone_narzedzia``). ``wznowienie`` — numer
    części przebiegu; wchodzi do klucza, bo część po wznowieniu bez nowych narzędzi ma to samo
    ``narzedzia_do`` co poprzednia, a jej praca też musi trafić do Home.
    Zwraca saldo po obciążeniu albo ``None``, gdy zgłoszenie czeka na ponowienie.
    """
    if ile <= 0:
        return (await stan(settings, owner)).saldo
    szczegoly: dict[str, Any] = {"uzycie": uzycie or {}}
    if narzedzia_do is not None:
        szczegoly[KLUCZ_NARZEDZIA_DO] = narzedzia_do
    klucz = f"przebieg:{run_id}:{wznowienie}:{narzedzia_do or 0}"
    return await rozliczenie.obciaz(
        settings, database, owner, klucz, ile, opis, run_id, narzedzia_do, szczegoly
    )


async def rozliczone_narzedzia(database: Database, run_id: uuid.UUID) -> int:
    """Najwyższy identyfikator wywołania narzędzia rozliczonego już w przebiegu (0, gdy żadnego)."""
    return await rozliczenie.rozliczone_narzedzia(database, run_id)


def udzial_zuzycia(stan_konta: StanKredytow) -> float:
    """Jaka część przydziału została zużyta — liczba od 0 do 1, bez wartości bezwzględnych.

    Interfejs pokazuje z tego pasek. Gdy konto nie dostało jeszcze żadnego przydziału,
    nie ma czego dzielić i pasek stoi na zerze zamiast na „pełnym zużyciu”.
    """
    if stan_konta.przydzielone <= 0:
        return 0.0
    return min(1.0, stan_konta.zuzyte / stan_konta.przydzielone)

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
